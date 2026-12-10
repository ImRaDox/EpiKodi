import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, getProgress, saveMovie, saveProgress } from './database.ts';
import { buildApp } from './app.ts';

// PUT /api/movies/:id/progress   corps JSON : { position, duration } en secondes
//   Le lecteur l'appelle pendant la lecture. Le serveur applique les règles
//   (appliquerRegles dans progress.ts) puis répond ce que le site doit afficher :
//     { watched, progress }   progress = { position, duration }, ou null s'il n'y a rien à reprendre
//   - id qui n'est pas un entier                -> 400
//   - aucun film avec cet id                    -> 404 { error: 'Film introuvable' }
//   - position ou duration absente, négative,
//     ou pas un nombre                          -> 400
//
// GET /api/movies et GET /api/movies/:id
//   Chaque film contient aussi `watched` (booléen) et `progress` (comme ci-dessus).

const DEUX_HEURES = 7200;

let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
    db = createDatabase(':memory:');
    saveMovie(db, { filePath: '/films/Chungking.Express.1994.mp4', parsedTitle: 'Chungking Express', parsedYear: 1994 });
    saveMovie(db, { filePath: '/films/Hana-bi.1997.mkv', parsedTitle: 'Hana-bi', parsedYear: 1997 });
    app = buildApp(db);
});

afterEach(async () => {
    await app.close();
    db.close();
});

function envoyer(id: string | number, body: unknown) {
    return app.inject({ method: 'PUT', url: `/api/movies/${id}/progress`, payload: body as object });
}

describe('PUT /api/movies/:id/progress', () => {
    test('enregistre la position et la renvoie', async () => {
        const response = await envoyer(1, { position: 4325, duration: DEUX_HEURES });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ watched: false, progress: { position: 4325, duration: DEUX_HEURES, updatedAt: expect.any(String) } });
        expect(getProgress(db, 1)).toMatchObject({ position: 4325, duration: DEUX_HEURES, watched: false });
    });

    test('la première minute ne compte pas : rien à reprendre', async () => {
        const response = await envoyer(1, { position: 30, duration: DEUX_HEURES });

        expect(response.json()).toEqual({ watched: false, progress: null });
    });

    test('à la fin du film, il est vu et il n\'y a plus rien à reprendre', async () => {
        const response = await envoyer(1, { position: 7000, duration: DEUX_HEURES });

        expect(response.json()).toEqual({ watched: true, progress: null });
    });

    test('un film vu le reste quand on le revoit', async () => {
        await envoyer(1, { position: 7000, duration: DEUX_HEURES });

        const response = await envoyer(1, { position: 4325, duration: DEUX_HEURES });

        expect(response.json()).toEqual({ watched: true, progress: { position: 4325, duration: DEUX_HEURES, updatedAt: expect.any(String) } });
    });

    test('recommencer et s\'arrêter tôt efface l\'ancienne position', async () => {
        saveProgress(db, 1, { position: 4325, duration: DEUX_HEURES, watched: false });

        const response = await envoyer(1, { position: 20, duration: DEUX_HEURES });

        expect(response.json()).toEqual({ watched: false, progress: null });
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await envoyer(999, { position: 4325, duration: DEUX_HEURES });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await envoyer('abc', { position: 4325, duration: DEUX_HEURES });

        expect(response.statusCode).toBe(400);
    });

    test.each([
        ['sans position', { duration: DEUX_HEURES }],
        ['sans durée', { position: 4325 }],
        ['avec une position négative', { position: -5, duration: DEUX_HEURES }],
        ['avec du texte', { position: 'beaucoup', duration: DEUX_HEURES }],
    ])('répond 400 %s, sans rien enregistrer', async (_cas, body) => {
        const response = await envoyer(1, body);

        expect(response.statusCode).toBe(400);
        expect(getProgress(db, 1)).toBeNull();
    });
});

describe('la progression dans les films envoyés au site', () => {
    test('un film jamais regardé : pas vu, rien à reprendre', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/1' });

        expect(response.json()).toMatchObject({ watched: false, progress: null });
    });

    test('un film entamé : sa position est dans la fiche et dans la liste', async () => {
        saveProgress(db, 1, { position: 4325, duration: DEUX_HEURES, watched: false });

        const fiche = await app.inject({ method: 'GET', url: '/api/movies/1' });
        const liste = await app.inject({ method: 'GET', url: '/api/movies' });

        expect(fiche.json()).toMatchObject({ watched: false, progress: { position: 4325, duration: DEUX_HEURES } });
        expect(liste.json()[0]).toMatchObject({ progress: { position: 4325, duration: DEUX_HEURES } });
        expect(liste.json()[1]).toMatchObject({ watched: false, progress: null });
    });

    test('un film vu : watched vaut true', async () => {
        saveProgress(db, 2, { position: 0, duration: DEUX_HEURES, watched: true });

        const response = await app.inject({ method: 'GET', url: '/api/movies/2' });

        expect(response.json()).toMatchObject({ watched: true, progress: null });
    });
});
