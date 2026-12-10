import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, getProgress, saveMovie, saveProgress } from './database.ts';
import { buildApp } from './app.ts';

// PUT /api/movies/:id/watched   corps JSON : { watched: true } ou { watched: false }
//   Le bouton « Marquer comme vu / non vu » de la fiche. Applique marquerVu (progress.ts)
//   et répond comme la route de progression : { watched, progress }
//   - id qui n'est pas un entier     -> 400
//   - aucun film avec cet id         -> 404 { error: 'Film introuvable' }
//   - watched absent ou pas booléen  -> 400, rien n'est enregistré

const DEUX_HEURES = 7200;

let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
    db = createDatabase(':memory:');
    saveMovie(db, { filePath: '/films/Chungking.Express.1994.mp4', parsedTitle: 'Chungking Express', parsedYear: 1994 });
    app = buildApp(db);
});

afterEach(async () => {
    await app.close();
    db.close();
});

function marquer(id: string | number, body: unknown) {
    return app.inject({ method: 'PUT', url: `/api/movies/${id}/watched`, payload: body as object });
}

describe('PUT /api/movies/:id/watched', () => {
    test('marque vu un film jamais lancé', async () => {
        const response = await marquer(1, { watched: true });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ watched: true, progress: null });
        expect(getProgress(db, 1)?.watched).toBe(true);
    });

    test('marquer vu un film entamé efface la reprise', async () => {
        saveProgress(db, 1, { position: 4325, duration: DEUX_HEURES, watched: false });

        const response = await marquer(1, { watched: true });

        expect(response.json()).toEqual({ watched: true, progress: null });
    });

    test('marquer non vu enlève la marque et garde la reprise', async () => {
        saveProgress(db, 1, { position: 4325, duration: DEUX_HEURES, watched: true });

        const response = await marquer(1, { watched: false });

        expect(response.json()).toEqual({ watched: false, progress: { position: 4325, duration: DEUX_HEURES, updatedAt: expect.any(String) } });
    });

    test('le film envoyé au site n\'est plus vu', async () => {
        saveProgress(db, 1, { position: 0, duration: DEUX_HEURES, watched: true });
        await marquer(1, { watched: false });

        const response = await app.inject({ method: 'GET', url: '/api/movies/1' });

        expect(response.json()).toMatchObject({ watched: false });
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await marquer(999, { watched: true });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await marquer('abc', { watched: true });

        expect(response.statusCode).toBe(400);
    });

    test.each([
        ['sans watched', {}],
        ['avec du texte', { watched: 'oui' }],
        ['avec un nombre', { watched: 1 }],
    ])('répond 400 %s, sans rien enregistrer', async (_cas, body) => {
        const response = await marquer(1, body);

        expect(response.statusCode).toBe(400);
        expect(getProgress(db, 1)).toBeNull();
    });
});
