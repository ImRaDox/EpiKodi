import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, saveMovie } from './database.ts';
import { buildApp } from './app.ts';

// hasSubtitles
//   Chaque film envoyé par GET /api/movies et GET /api/movies/:id contient `hasSubtitles` :
//   true si un .srt est rangé dans le dossier du film (trouverSrt), false sinon.
//   C'est vérifié à chaque demande (pas enregistré en base) : un .srt ajouté plus tard
//   est pris en compte sans relancer de synchro.
//
// GET /api/movies/:id/subtitles
//   Envoie les sous-titres du film, convertis en WebVTT (srtVersVtt), pour la balise <track>.
//   - id qui n'est pas un entier   -> 400
//   - aucun film avec cet id       -> 404 { error: 'Film introuvable' }
//   - le film n'a pas de .srt      -> 404 { error: 'Pas de sous-titres' }
//   - sinon                        -> 200, Content-Type « text/vtt; charset=utf-8 », le texte WebVTT

const SRT = '1\r\n00:01:42,700 --> 00:01:45,770\r\nNous nous côtoyons chaque jour.\r\n';
const VTT = 'WEBVTT\n\n1\n00:01:42.700 --> 00:01:45.770\nNous nous côtoyons chaque jour.\n';

let dossier: string;
let db: Database.Database;
let app: FastifyInstance;

// Deux films dans deux dossiers : Chungking Express avec un .srt, Hana-bi sans.
beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'epikodi-subtitles-'));

    const chungking = join(dossier, 'chungking');
    const hanabi = join(dossier, 'hanabi');
    mkdirSync(chungking);
    mkdirSync(hanabi);

    writeFileSync(join(chungking, 'Chungking.Express.1994.mp4'), 'film');
    writeFileSync(join(chungking, 'Chungking.Express-fr.srt'), SRT);
    writeFileSync(join(hanabi, 'Hana-bi.1997.mkv'), 'film');

    db = createDatabase(':memory:');
    saveMovie(db, { filePath: join(chungking, 'Chungking.Express.1994.mp4'), parsedTitle: 'Chungking Express', parsedYear: 1994 });
    saveMovie(db, { filePath: join(hanabi, 'Hana-bi.1997.mkv'), parsedTitle: 'Hana-bi', parsedYear: 1997 });
    app = buildApp(db);
});

afterEach(async () => {
    await app.close();
    db.close();
    rmSync(dossier, { recursive: true, force: true });
});

describe('hasSubtitles', () => {
    test('vaut true pour un film qui a un .srt dans son dossier', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1' });

        expect(response.json().hasSubtitles).toBe(true);
    });

    test('vaut false pour un film sans .srt', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/2' });

        expect(response.json().hasSubtitles).toBe(false);
    });

    test('est aussi présent dans la liste des films', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies' });

        const valeurs = response.json().map((film: { hasSubtitles: boolean }) => film.hasSubtitles);
        expect(valeurs).toEqual([true, false]);
    });
});

describe('GET /api/movies/:id/subtitles', () => {
    test('envoie les sous-titres convertis en WebVTT', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1/subtitles' });

        expect(response.statusCode).toBe(200);
        expect(response.body).toBe(VTT);
    });

    test('indique le type WebVTT en UTF-8', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1/subtitles' });

        expect(response.headers['content-type']).toBe('text/vtt; charset=utf-8');
    });

    test('répond 404 quand le film n\'a pas de sous-titres', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/2/subtitles' });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Pas de sous-titres' });
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/999/subtitles' });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/abc/subtitles' });

        expect(response.statusCode).toBe(400);
    });
});
