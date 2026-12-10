import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase } from '../src/database.ts';
import { buildApp } from '../src/app.ts';

let dossier: string;
let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'epikodi-site-'));
    writeFileSync(join(dossier, 'index.html'), '<!doctype html><title>EpiKodi</title><div id="root"></div>');
    mkdirSync(join(dossier, 'assets'));
    writeFileSync(join(dossier, 'assets', 'index-abc123.js'), 'console.log("EpiKodi");');
    db = createDatabase(':memory:');
});

afterEach(async () => {
    await app.close();
    db.close();
    rmSync(dossier, { recursive: true, force: true });
});

describe('avec siteDir : le serveur envoie le site', () => {
    beforeEach(() => {
        app = buildApp(db, { siteDir: dossier });
    });

    test('GET / renvoie la page index.html', async () => {
        const response = await app.inject({ method: 'GET', url: '/' });

        expect(response.statusCode).toBe(200);
        expect(response.headers['content-type']).toContain('text/html');
        expect(response.body).toContain('<div id="root"></div>');
    });

    test('envoie les fichiers du dossier assets avec le bon type', async () => {
        const response = await app.inject({ method: 'GET', url: '/assets/index-abc123.js' });

        expect(response.statusCode).toBe(200);
        expect(response.headers['content-type']).toContain('javascript');
        expect(response.body).toBe('console.log("EpiKodi");');
    });

    test('un fichier qui n\'existe pas répond 404', async () => {
        const response = await app.inject({ method: 'GET', url: '/assets/nexiste-pas.js' });

        expect(response.statusCode).toBe(404);
    });

    test('l\'API marche toujours', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies' });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual([]);
    });
});

describe('sans siteDir : le serveur ne fait que l\'API', () => {
    beforeEach(() => {
        app = buildApp(db);
    });

    test('GET / répond 404', async () => {
        const response = await app.inject({ method: 'GET', url: '/' });

        expect(response.statusCode).toBe(404);
    });

    test('l\'API marche', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/movies' });

        expect(response.statusCode).toBe(200);
    });
});
