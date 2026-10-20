import { describe, test, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.ts';

// loadConfig(env)
//   Lit les réglages dans un objet de variables d'environnement (process.env par défaut).
//   On lui passe un faux objet dans les tests : aucun vrai .env n'est lu.

const BACKEND_DB = fileURLToPath(new URL('../epikodi.sqlite', import.meta.url));

describe('loadConfig : valeurs par défaut', () => {
    test('sans aucune variable, port 3000, base dans backend/, pas de dossier de films', () => {
        expect(loadConfig({})).toEqual({ port: 3000, dbPath: BACKEND_DB, mediaDir: null });
    });

    test('la base par défaut ne dépend pas du dossier courant', () => {
        expect(loadConfig({}).dbPath).toBe(BACKEND_DB);
        expect(BACKEND_DB.endsWith('epikodi.sqlite')).toBe(true);
    });

    test('une variable vide compte comme absente', () => {
        expect(loadConfig({ PORT: '', DB_PATH: '', MEDIA_DIR: '' })).toEqual({
            port: 3000,
            dbPath: BACKEND_DB,
            mediaDir: null,
        });
    });
});

describe('loadConfig : variables renseignées', () => {
    test('lit PORT, DB_PATH et MEDIA_DIR', () => {
        const config = loadConfig({ PORT: '8080', DB_PATH: '/data/films.sqlite', MEDIA_DIR: '/films' });

        expect(config).toEqual({ port: 8080, dbPath: '/data/films.sqlite', mediaDir: '/films' });
    });

    test.each(['abc', '0', '70000', '30.5'])('refuse un PORT invalide (%s)', (port) => {
        expect(() => loadConfig({ PORT: port })).toThrow('PORT invalide');
    });
});
