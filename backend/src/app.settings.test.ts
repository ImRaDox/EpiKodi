import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, getSetting, saveMovie } from './database.ts';
import { buildApp, type SyncFn } from './app.ts';

// Le dossier EpiKodi : un dossier qui contient un sous-dossier films/.
//
// GET /api/settings   -> { mediaRoot, found, syncInterval }
//   mediaRoot : le dossier choisi dans le site, sinon celui du .env (MEDIA_ROOT), sinon null
//   found     : true si ce dossier et son sous-dossier films/ existent (faux si le disque est débranché)
//   syncInterval : la synchro automatique, en heures (0 : désactivée) — voir app.library.test.ts
//
// PUT /api/settings   corps JSON : { mediaRoot: '/chemin/du/dossier' }
//   Vérifie le dossier puis l'enregistre (table settings) ; répond comme GET.
//   - pas un texte, ou ne commence pas par /   -> 400 'Le chemin doit commencer par /'
//   - le dossier n'existe pas                  -> 400 'Dossier introuvable'
//   - pas de sous-dossier films/               -> 400 'Ce dossier ne contient pas de sous-dossier « films »'
//
// hostRoot : dans Docker, les disques du Mac sont montés sous /hote. On tape le chemin du Mac
//   (/Volumes/SSHD/EpiKodi) et le serveur le cherche sous hostRoot. On ne peut pas en sortir avec « .. ».
//
// Les films sont enregistrés avec leur chemin à partir du dossier EpiKodi (films/…) :
//   le serveur retrouve le fichier en partant du dossier choisi.

let disque: string;
let db: Database.Database;
let app: FastifyInstance;

// Crée un dossier EpiKodi (avec films/ et un faux film) dans le faux disque, et renvoie son chemin.
function creerEpiKodi(chemin: string): string {
    const racine = join(disque, chemin);
    mkdirSync(join(racine, 'films'), { recursive: true });
    writeFileSync(join(racine, 'films', 'film.mp4'), '0123456789');
    return racine;
}

beforeEach(() => {
    disque = mkdtempSync(join(tmpdir(), 'epikodi-reglages-'));
    db = createDatabase(':memory:');
});

afterEach(async () => {
    await app.close();
    db.close();
    rmSync(disque, { recursive: true, force: true });
});

function enregistrer(body: unknown) {
    return app.inject({ method: 'PUT', url: '/api/settings', payload: body as object });
}

describe('GET /api/settings', () => {
    test('sans dossier choisi : mediaRoot null', async () => {
        app = buildApp(db);

        const response = await app.inject({ method: 'GET', url: '/api/settings' });

        expect(response.json()).toEqual({ mediaRoot: null, found: false, syncInterval: 0 });
    });

    test('utilise MEDIA_ROOT tant que rien n\'est choisi dans le site', async () => {
        const racine = creerEpiKodi('EpiKodi');
        app = buildApp(db, { mediaRoot: racine });

        const response = await app.inject({ method: 'GET', url: '/api/settings' });

        expect(response.json()).toEqual({ mediaRoot: racine, found: true, syncInterval: 0 });
    });

    test('found vaut false quand le dossier a disparu (disque débranché)', async () => {
        app = buildApp(db, { mediaRoot: join(disque, 'Disque-debranche/EpiKodi') });

        const response = await app.inject({ method: 'GET', url: '/api/settings' });

        expect(response.json()).toMatchObject({ found: false });
    });
});

describe('PUT /api/settings', () => {
    test('enregistre le dossier et le renvoie', async () => {
        const racine = creerEpiKodi('EpiKodi');
        app = buildApp(db);

        const response = await enregistrer({ mediaRoot: racine });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ mediaRoot: racine, found: true, syncInterval: 0 });
        expect(getSetting(db, 'mediaRoot')).toBe(racine);
    });

    test('le dossier choisi passe avant MEDIA_ROOT', async () => {
        const ancien = creerEpiKodi('ancien/EpiKodi');
        const nouveau = creerEpiKodi('nouveau/EpiKodi');
        app = buildApp(db, { mediaRoot: ancien });

        await enregistrer({ mediaRoot: nouveau });
        const response = await app.inject({ method: 'GET', url: '/api/settings' });

        expect(response.json()).toMatchObject({ mediaRoot: nouveau });
    });

    test('enlève le / de la fin et les espaces autour', async () => {
        const racine = creerEpiKodi('EpiKodi');
        app = buildApp(db);

        const response = await enregistrer({ mediaRoot: `  ${racine}/ ` });

        expect(response.json()).toMatchObject({ mediaRoot: racine });
    });

    test.each([
        ['un chemin relatif', { mediaRoot: 'EpiKodi' }, 'Le chemin doit commencer par /'],
        ['autre chose que du texte', { mediaRoot: 42 }, 'Le chemin doit commencer par /'],
        ['rien', {}, 'Le chemin doit commencer par /'],
    ])('refuse %s', async (_cas, body, message) => {
        app = buildApp(db);

        const response = await enregistrer(body);

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: message });
        expect(getSetting(db, 'mediaRoot')).toBeNull();
    });

    test('refuse un dossier qui n\'existe pas', async () => {
        app = buildApp(db);

        const response = await enregistrer({ mediaRoot: join(disque, 'nulle-part') });

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: 'Dossier introuvable' });
    });

    test('refuse un dossier sans sous-dossier films', async () => {
        mkdirSync(join(disque, 'Vide'));
        app = buildApp(db);

        const response = await enregistrer({ mediaRoot: join(disque, 'Vide') });

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: 'Ce dossier ne contient pas de sous-dossier « films »' });
        expect(getSetting(db, 'mediaRoot')).toBeNull();
    });
});

describe('dans Docker (hostRoot)', () => {
    test('on tape le chemin du Mac, le serveur le cherche sous hostRoot', async () => {
        creerEpiKodi('Volumes/SSHD/EpiKodi');
        app = buildApp(db, { hostRoot: disque });

        const response = await enregistrer({ mediaRoot: '/Volumes/SSHD/EpiKodi' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ mediaRoot: '/Volumes/SSHD/EpiKodi', found: true, syncInterval: 0 });
    });

    test('on ne peut pas sortir de hostRoot avec ..', async () => {
        creerEpiKodi('dehors/EpiKodi');
        const hote = join(disque, 'hote');
        mkdirSync(hote);
        app = buildApp(db, { hostRoot: hote });

        const response = await enregistrer({ mediaRoot: '/../dehors/EpiKodi' });

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: 'Dossier introuvable' });
    });

    test('la synchronisation reçoit le chemin vu par le serveur', async () => {
        creerEpiKodi('Volumes/SSHD/EpiKodi');
        const syncFn = vi.fn<SyncFn>(async () => ({ identified: 0, unidentified: 0, skipped: 0, failed: 0 }));
        app = buildApp(db, { hostRoot: disque, syncFn });
        await enregistrer({ mediaRoot: '/Volumes/SSHD/EpiKodi' });

        await app.inject({ method: 'POST', url: '/api/sync' });

        expect(syncFn).toHaveBeenCalledWith(db, join(disque, 'Volumes/SSHD/EpiKodi'));
    });
});

describe('les fichiers des films, à partir du dossier EpiKodi', () => {
    test('le lecteur retrouve un film enregistré avec un chemin relatif', async () => {
        const racine = creerEpiKodi('EpiKodi');
        saveMovie(db, { filePath: 'films/film.mp4', parsedTitle: 'Film', parsedYear: null });
        app = buildApp(db, { mediaRoot: racine });

        const response = await app.inject({ method: 'GET', url: '/api/movies/1/stream' });

        expect(response.statusCode).toBe(200);
        expect(response.body).toBe('0123456789');
    });

    test('après un déménagement, il suffit de choisir le nouveau dossier', async () => {
        const ancien = creerEpiKodi('SSHD/EpiKodi');
        saveMovie(db, { filePath: 'films/film.mp4', parsedTitle: 'Film', parsedYear: null });
        app = buildApp(db, { mediaRoot: ancien });
        rmSync(ancien, { recursive: true, force: true });
        const nouveau = creerEpiKodi('Users/florian/EpiKodi');

        expect((await app.inject({ method: 'GET', url: '/api/movies/1/stream' })).statusCode).toBe(404);
        await enregistrer({ mediaRoot: nouveau });

        const response = await app.inject({ method: 'GET', url: '/api/movies/1/stream' });
        expect(response.statusCode).toBe(200);
    });
});
