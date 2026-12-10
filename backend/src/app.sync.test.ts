import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase } from './database.ts';
import { buildApp, type SyncFn } from './app.ts';
import type { SyncSummary } from './sync.ts';

// buildApp(db, { mediaRoot, syncFn })
//   Deuxième paramètre facultatif (les tests de GET /api/movies appellent toujours buildApp(db)) :
//     - mediaRoot : le dossier EpiKodi par défaut (MEDIA_ROOT), null s'il n'est pas configuré ;
//                   celui choisi dans les Paramètres du site passe avant
//     - syncFn   : la fonction de synchronisation, syncLibrary par défaut ;
//                  les tests passent une fausse fonction, sans disque ni TMDB
//
// POST /api/sync
//   Lance la synchronisation du dossier de films et attend qu'elle soit finie.
//   - succès : 200 avec le résumé renvoyé par syncFn
//              ({ identified, unidentified, skipped, failed })
//   - aucun dossier EpiKodi : 500 { error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' }, sans appeler syncFn
//   - la synchronisation échoue (dossier introuvable, jeton TMDB manquant…) :
//              500 { error: 'La synchronisation a échoué' }
//              (le détail de l'erreur n'est pas envoyé au navigateur)
//   - une synchronisation est déjà en cours : 409 { error: 'Synchronisation déjà en cours' },
//              sans en lancer une deuxième ; une fois la première finie, on peut en relancer une

const RESUME: SyncSummary = { identified: 2, unidentified: 1, skipped: 4, failed: 0 };

let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
    db = createDatabase(':memory:');
});

afterEach(async () => {
    await app.close();
    db.close();
});

describe('POST /api/sync : succès', () => {
    test('synchronise le dossier configuré et répond 200 avec le résumé', async () => {
        const syncFn = vi.fn<SyncFn>(async () => RESUME);
        app = buildApp(db, { mediaRoot: '/films', syncFn });

        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual(RESUME);
        expect(syncFn).toHaveBeenCalledTimes(1);
        expect(syncFn).toHaveBeenCalledWith(db, '/films');
    });
});

describe('POST /api/sync : erreurs', () => {
    test('répond 500 sans synchroniser quand aucun dossier EpiKodi n\'est choisi', async () => {
        const syncFn = vi.fn<SyncFn>(async () => RESUME);
        app = buildApp(db, { mediaRoot: null, syncFn });

        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(500);
        expect(response.json()).toEqual({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
        expect(syncFn).not.toHaveBeenCalled();
    });

    test('sans options, aucun dossier EpiKodi n\'est choisi', async () => {
        app = buildApp(db);

        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(500);
        expect(response.json()).toEqual({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
    });

    test('répond 500 avec un message générique quand la synchronisation échoue', async () => {
        const syncFn = vi.fn<SyncFn>(async () => {
            throw new Error('TMDB_TOKEN manquant : vérifie ton fichier .env');
        });
        app = buildApp(db, { mediaRoot: '/films', syncFn });

        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(500);
        expect(response.json()).toEqual({ error: 'La synchronisation a échoué' });
    });
});

describe('POST /api/sync : une seule à la fois', () => {
    test('répond 409 si une synchronisation est déjà en cours', async () => {
        let terminer: (resume: SyncSummary) => void = () => {};
        const syncFn = vi.fn<SyncFn>(() => new Promise((resolve) => { terminer = resolve; }));
        app = buildApp(db, { mediaRoot: '/films', syncFn });

        const premiere = app.inject({ method: 'POST', url: '/api/sync' });
        await vi.waitFor(() => expect(syncFn).toHaveBeenCalledTimes(1));

        const deuxieme = await app.inject({ method: 'POST', url: '/api/sync' });
        expect(deuxieme.statusCode).toBe(409);
        expect(deuxieme.json()).toEqual({ error: 'Synchronisation déjà en cours' });
        expect(syncFn).toHaveBeenCalledTimes(1);

        terminer(RESUME);
        expect((await premiere).statusCode).toBe(200);
    });

    test('on peut relancer une synchronisation une fois la précédente finie', async () => {
        const syncFn = vi.fn<SyncFn>(async () => RESUME);
        app = buildApp(db, { mediaRoot: '/films', syncFn });

        await app.inject({ method: 'POST', url: '/api/sync' });
        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(200);
        expect(syncFn).toHaveBeenCalledTimes(2);
    });

    test('on peut relancer une synchronisation après un échec', async () => {
        const syncFn = vi.fn<SyncFn>()
            .mockRejectedValueOnce(new Error('dossier introuvable'))
            .mockResolvedValueOnce(RESUME);
        app = buildApp(db, { mediaRoot: '/films', syncFn });

        await app.inject({ method: 'POST', url: '/api/sync' });
        const response = await app.inject({ method: 'POST', url: '/api/sync' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual(RESUME);
    });
});
