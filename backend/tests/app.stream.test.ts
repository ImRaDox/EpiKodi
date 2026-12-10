import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, saveMovie } from '../src/database.ts';
import { buildApp } from '../src/app.ts';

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
