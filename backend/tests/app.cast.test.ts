import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, saveCast, saveMovie } from '../src/database.ts';
import { buildApp } from '../src/app.ts';

const TONY = { name: 'Tony Leung', character: 'Le matricule 663', photoUrl: 'https://image.tmdb.org/t/p/w185/tony.jpg' };
const FAYE = { name: 'Faye Wong', character: 'Faye', photoUrl: null };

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

describe('GET /api/movies/:id/cast', () => {
    test('renvoie le casting du film, dans l\'ordre', async () => {
        saveCast(db, 1, [TONY, FAYE]);

        const response = await app.inject({ method: 'GET', url: '/api/movies/1/cast' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual([TONY, FAYE]);
    });

    test('renvoie une liste vide pour un film sans casting', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/2/cast' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual([]);
    });

    test('répond 404 quand aucun film n\'a cet id', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/999/cast' });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: 'Film introuvable' });
    });

    test('répond 400 quand l\'id n\'est pas un entier', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies/abc/cast' });

        expect(response.statusCode).toBe(400);
    });

    test('la liste des films ne contient pas le casting', async () => {
        saveCast(db, 1, [TONY]);

        const response = await app.inject({ method: 'GET', url: '/api/movies' });

        expect(response.json()[0]).not.toHaveProperty('cast');
    });
});
