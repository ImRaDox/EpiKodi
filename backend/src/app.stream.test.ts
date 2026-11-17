import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, saveMovie } from './database.ts';
import { buildApp } from './app.ts';

// GET /api/movies/:id/stream
//   Envoie le fichier vidéo du film. L'envoi lui-même est fait par le plugin
//   @fastify/static (reply.sendFile), qui sait envoyer des morceaux (« Range ») :
//   c'est indispensable pour que Safari accepte de lire la vidéo.
//
//   - id qui n'est pas un entier          -> 400
//   - aucun film avec cet id              -> 404 { error: 'Film introuvable' }
//   - film en base mais fichier supprimé  -> 404 { error: 'Fichier introuvable' }
//   - sinon                               -> le fichier (200 entier, 206 pour un morceau)
//   - sans en-têtes de cache (ETag, Last-Modified, Cache-Control) : sinon Firefox, quand on
//     avance dans le film, demande « ce morceau, seulement s'il a changé » et reçoit un
//     304 sans données, et la lecture se bloque (bug trouvé en novembre 2026)

// Un faux film de 10 octets : « 0123456789 ».
// Chaque caractère vaut un octet, donc bytes=2-5 doit renvoyer « 2345 ».
const CONTENU = '0123456789';

let dossier: string;
let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'epikodi-stream-'));
    writeFileSync(join(dossier, 'film.mp4'), CONTENU);
    db = createDatabase(':memory:');
    saveMovie(db, { filePath: join(dossier, 'film.mp4'), parsedTitle: 'Film', parsedYear: null });
    app = buildApp(db);
});

afterEach(async () => {
    await app.close();
    db.close();
    rmSync(dossier, { recursive: true, force: true });
});

describe('GET /api/movies/:id/stream', () => {
    test('envoie tout le fichier, en vidéo MP4', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1/stream' });

        expect(response.statusCode).toBe(200);
        expect(response.body).toBe('0123456789');
        expect(response.headers['content-type']).toContain('video/mp4');
    });

    test('envoie seulement un morceau quand on le demande (206)', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/api/movies/1/stream',
            headers: { range: 'bytes=2-5' },
        });

        expect(response.statusCode).toBe(206);
        expect(response.body).toBe('2345');
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/abc/stream' });

        expect(response.statusCode).toBe(400);
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/999/stream' });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 404 quand le fichier a été supprimé du disque', async () => {
        rmSync(join(dossier, 'film.mp4'));

        const response = await app.inject({ method: 'GET', url: '/api/movies/1/stream' });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Fichier introuvable' });
    });
});

describe('GET /api/movies/:id/stream : pas de cache', () => {
    test('n\'envoie ni ETag, ni Last-Modified, ni Cache-Control', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1/stream' });

        expect(response.headers).not.toHaveProperty('etag');
        expect(response.headers).not.toHaveProperty('last-modified');
        expect(response.headers).not.toHaveProperty('cache-control');
    });

    test('envoie quand même le morceau quand le navigateur demande « seulement s\'il a changé »', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/api/movies/1/stream',
            headers: {
                range: 'bytes=2-5',
                'if-modified-since': new Date(Date.now() + 86_400_000).toUTCString(),
            },
        });

        expect(response.statusCode).toBe(206);
        expect(response.body).toBe('2345');
    });
});
