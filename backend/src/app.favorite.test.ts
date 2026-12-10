import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, isFavorite, saveMovie, setFavorite } from './database.ts';
import { buildApp } from './app.ts';

// PUT /api/movies/:id/favorite   corps JSON : { favorite: true } ou { favorite: false }
//   Le bouton « Ajouter aux favoris / Retirer des favoris » de la fiche.
//   Répond { favorite } : l'état enregistré.
//   - id qui n'est pas un entier       -> 400
//   - aucun film avec cet id           -> 404 { error: 'Film introuvable' }
//   - favorite absent ou pas booléen   -> 400, rien n'est enregistré
//
// GET /api/movies et GET /api/movies/:id
//   Chaque film contient aussi `favorite` (booléen).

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
    return app.inject({ method: 'PUT', url: `/api/movies/${id}/favorite`, payload: body as object });
}

describe('PUT /api/movies/:id/favorite', () => {
    test('met un film en favori', async () => {
        const response = await envoyer(1, { favorite: true });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ favorite: true });
        expect(isFavorite(db, 1)).toBe(true);
    });

    test('retire un film des favoris', async () => {
        setFavorite(db, 1, true);

        const response = await envoyer(1, { favorite: false });

        expect(response.json()).toEqual({ favorite: false });
        expect(isFavorite(db, 1)).toBe(false);
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await envoyer(999, { favorite: true });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await envoyer('abc', { favorite: true });

        expect(response.statusCode).toBe(400);
    });

    test.each([
        ['sans favorite', {}],
        ['avec du texte', { favorite: 'oui' }],
    ])('répond 400 %s, sans rien enregistrer', async (_cas, body) => {
        const response = await envoyer(1, body);

        expect(response.statusCode).toBe(400);
        expect(isFavorite(db, 1)).toBe(false);
    });
});

describe('les favoris dans les films envoyés au site', () => {
    test('chaque film dit s\'il est en favori, dans la liste et dans la fiche', async () => {
        setFavorite(db, 2, true);

        const liste = await app.inject({ method: 'GET', url: '/api/movies' });
        const fiche = await app.inject({ method: 'GET', url: '/api/movies/2' });

        expect(liste.json().map((film: { favorite: boolean }) => film.favorite)).toEqual([false, true]);
        expect(fiche.json()).toMatchObject({ favorite: true });
    });
});
