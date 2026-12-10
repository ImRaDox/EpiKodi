import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, getSetting, marquerPresents, saveMovie } from './database.ts';
import { buildApp, type SyncFn } from './app.ts';

// GET /api/library          -> { movies, hidden, lastSyncAt }
//   movies     : le nombre de films affichés (présents dans le dossier)
//   hidden     : le nombre de films cachés (qui ne sont plus dans le dossier)
//   lastSyncAt : la date de la dernière synchronisation réussie (texte ISO), ou null
//
// DELETE /api/library/hidden -> { deleted }
//   Supprime pour de bon les films cachés (avec leur progression, leurs favoris, leur casting).
//
// PUT /api/settings/sync-interval   corps JSON : { hours: 0 | 1 | 6 | 24 }
//   La synchro automatique (0 : désactivée). Répond comme GET /api/settings.
//   - autre valeur -> 400, rien n'est enregistré

let db: Database.Database;
let app: FastifyInstance;

const RESUME = { identified: 1, unidentified: 0, skipped: 0, failed: 0 };

beforeEach(() => {
    db = createDatabase(':memory:');
});

afterEach(async () => {
    vi.useRealTimers();
    await app.close();
    db.close();
});

function ajouterFilms() {
    saveMovie(db, { filePath: 'films/Chungking.Express.1994.mp4', parsedTitle: 'Chungking Express', parsedYear: 1994 });
    saveMovie(db, { filePath: 'films/Hana-bi.1997.mkv', parsedTitle: 'Hana-bi', parsedYear: 1997 });
    saveMovie(db, { filePath: 'films/Titane.2021.mp4', parsedTitle: 'Titane', parsedYear: 2021 });
}

describe('GET /api/library', () => {
    test('une bibliothèque jamais synchronisée', async () => {
        app = buildApp(db);

        const response = await app.inject({ method: 'GET', url: '/api/library' });

        expect(response.json()).toEqual({ movies: 0, hidden: 0, lastSyncAt: null });
    });

    test('compte les films affichés et cachés', async () => {
        ajouterFilms();
        marquerPresents(db, ['films/Chungking.Express.1994.mp4']);
        app = buildApp(db);

        const response = await app.inject({ method: 'GET', url: '/api/library' });

        expect(response.json()).toMatchObject({ movies: 1, hidden: 2 });
    });

    test('retient la date de la dernière synchronisation réussie', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-10T11:30:00.000Z'));
        app = buildApp(db, { mediaRoot: '/Volumes/SSHD/EpiKodi', syncFn: vi.fn<SyncFn>(async () => RESUME) });

        await app.inject({ method: 'POST', url: '/api/sync' });
        const response = await app.inject({ method: 'GET', url: '/api/library' });

        expect(response.json()).toMatchObject({ lastSyncAt: '2026-12-10T11:30:00.000Z' });
    });

    test('une synchronisation qui échoue ne change pas la date', async () => {
        app = buildApp(db, {
            mediaRoot: '/Volumes/SSHD/EpiKodi',
            syncFn: vi.fn<SyncFn>(async () => { throw new Error('disque débranché'); }),
        });
        vi.spyOn(console, 'error').mockImplementation(() => {});

        await app.inject({ method: 'POST', url: '/api/sync' });

        expect(getSetting(db, 'lastSyncAt')).toBeNull();
    });
});

describe('DELETE /api/library/hidden', () => {
    test('supprime les films cachés et dit combien', async () => {
        ajouterFilms();
        marquerPresents(db, ['films/Chungking.Express.1994.mp4']);
        app = buildApp(db);

        const response = await app.inject({ method: 'DELETE', url: '/api/library/hidden' });
        const bibliotheque = await app.inject({ method: 'GET', url: '/api/library' });

        expect(response.json()).toEqual({ deleted: 2 });
        expect(bibliotheque.json()).toMatchObject({ movies: 1, hidden: 0 });
    });

    test('ne touche pas aux films affichés', async () => {
        ajouterFilms();
        app = buildApp(db);

        const response = await app.inject({ method: 'DELETE', url: '/api/library/hidden' });
        const liste = await app.inject({ method: 'GET', url: '/api/movies' });

        expect(response.json()).toEqual({ deleted: 0 });
        expect(liste.json()).toHaveLength(3);
    });
});

describe('PUT /api/settings/sync-interval', () => {
    test.each([0, 1, 6, 24])('enregistre %i heure(s)', async (heures) => {
        app = buildApp(db);

        const response = await app.inject({ method: 'PUT', url: '/api/settings/sync-interval', payload: { hours: heures } });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({ syncInterval: heures });
    });

    test.each([
        ['un intervalle non proposé', { hours: 3 }],
        ['du texte', { hours: '6' }],
        ['rien', {}],
    ])('refuse %s', async (_cas, body) => {
        app = buildApp(db);

        const response = await app.inject({ method: 'PUT', url: '/api/settings/sync-interval', payload: body });

        expect(response.statusCode).toBe(400);
        expect(getSetting(db, 'syncInterval')).toBeNull();
    });
});
