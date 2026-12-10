import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { createDatabase, saveMovie } from './database.ts';
import { buildApp } from './app.ts';

// buildApp(db)
//   Construit le serveur Fastify SANS le lancer (il n'écoute sur aucun port).
//   C'est ce qui permet de le tester : app.inject(...) simule une requête HTTP
//   et renvoie la réponse, sans réseau.
//
// GET /api/movies
//   - répond 200 avec la liste de tous les films de la base, en JSON,
//     dans l'ordre où ils ont été ajoutés
//   - chaque film contient ses informations (id, titre, synopsis, affiche…)
//     MAIS PAS le champ `filePath` : le chemin du fichier sur ton disque
//     n'a pas à être révélé au navigateur (la lecture se fera plus tard par l'id).
//   - chaque film contient `playableInBrowser` : true si le fichier est un .mp4
//     (le navigateur sait le lire), false sinon (il faudra passer par VLC).
//   - chaque film contient `hasSubtitles` : true si un .srt est rangé à côté du fichier
//     (voir app.subtitles.test.ts). Ici les chemins /films/... n'existent pas : toujours false.

const INCEPTION = {
  filePath: '/films/Inception.2010.1080p.mkv',
  parsedTitle: 'Inception',
  parsedYear: 2010,
  tmdbId: 27205,
  title: 'Inception',
  overview: 'Un voleur qui s\'infiltre dans les rêves.',
  posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
  releaseDate: '2010-07-15',
  rating: 8.3,
};

const NON_IDENTIFIE = {
  filePath: '/films/Truc.Introuvable.mkv',
  parsedTitle: 'Truc Introuvable',
  parsedYear: null,
};

let db: Database.Database;
let app: FastifyInstance;

beforeEach(() => {
  db = createDatabase(':memory:');
  app = buildApp(db);
});

afterEach(async () => {
  await app.close();
  db.close();
});

describe('GET /api/movies', () => {
  test('répond 200 avec un tableau vide quand la base est vide', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  test('répond en JSON', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    expect(response.headers['content-type']).toContain('application/json');
  });

  test('renvoie les informations des films enregistrés', async () => {
    saveMovie(db, INCEPTION);

    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    expect(response.json()).toEqual([
      {
        id: 1,
        parsedTitle: 'Inception',
        parsedYear: 2010,
        tmdbId: 27205,
        title: 'Inception',
        overview: 'Un voleur qui s\'infiltre dans les rêves.',
        posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
        releaseDate: '2010-07-15',
        rating: 8.3,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        progress: null,
        favorite: false,
      },
    ]);
  });

  test('ne révèle jamais le chemin du fichier sur le disque', async () => {
    saveMovie(db, INCEPTION);
    saveMovie(db, NON_IDENTIFIE);

    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    for (const film of response.json()) {
      expect(film).not.toHaveProperty('filePath');
    }
    expect(response.body).not.toContain('/films/');
  });

  test('renvoie aussi les films non identifiés, avec les champs TMDB à null', async () => {
    saveMovie(db, NON_IDENTIFIE);

    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    expect(response.json()).toEqual([
      {
        id: 1,
        parsedTitle: 'Truc Introuvable',
        parsedYear: null,
        tmdbId: null,
        title: null,
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        progress: null,
        favorite: false,
      },
    ]);
  });

  test('renvoie les films dans l\'ordre où ils ont été ajoutés', async () => {
    saveMovie(db, NON_IDENTIFIE);
    saveMovie(db, INCEPTION);

    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    const titres = response.json().map((film: { parsedTitle: string }) => film.parsedTitle);
    expect(titres).toEqual(['Truc Introuvable', 'Inception']);
  });
});

// GET /api/movies/:id
//   - id d'un film existant        -> 200 + le film (sans `filePath`, comme la liste)
//   - id valide mais inconnu       -> 404 + { error: 'Film introuvable' }
//   - id qui n'est pas un entier   -> 400 + { error: ... } (la requête est mal formée)
describe('GET /api/movies/:id', () => {
  test('renvoie le film demandé avec ses informations', async () => {
    saveMovie(db, NON_IDENTIFIE);
    saveMovie(db, INCEPTION);

    const response = await app.inject({ method: 'GET', url: '/api/movies/2' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: 2,
      parsedTitle: 'Inception',
      parsedYear: 2010,
      tmdbId: 27205,
      title: 'Inception',
      overview: 'Un voleur qui s\'infiltre dans les rêves.',
      posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
      releaseDate: '2010-07-15',
      rating: 8.3,
      playableInBrowser: false,
      hasSubtitles: false,
      watched: false,
      progress: null,
      favorite: false,
    });
  });

  test('ne révèle pas le chemin du fichier', async () => {
    saveMovie(db, INCEPTION);

    const response = await app.inject({ method: 'GET', url: '/api/movies/1' });

    expect(response.json()).not.toHaveProperty('filePath');
    expect(response.body).not.toContain('/films/');
  });

  test('répond 404 quand aucun film n\'a cet id', async () => {
    saveMovie(db, INCEPTION);

    const response = await app.inject({ method: 'GET', url: '/api/movies/999' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'Film introuvable' });
  });

  test('répond 400 quand l\'id n\'est pas un nombre entier', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/movies/abc' });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toHaveProperty('error');
  });

  test('répond 400 pour un nombre à virgule', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/movies/1.5' });

    expect(response.statusCode).toBe(400);
  });
});

// playableInBrowser
//   Calculé à partir de l'extension du fichier (que le navigateur ne voit jamais) :
//   - « .mp4 » à la fin, en minuscules ou en majuscules -> true
//   - n'importe quelle autre extension                  -> false
describe('playableInBrowser', () => {
  async function filmEnvoye(filePath: string) {
    saveMovie(db, { filePath, parsedTitle: 'Film', parsedYear: null });
    const response = await app.inject({ method: 'GET', url: '/api/movies/1' });
    return response.json();
  }

  test('vaut true pour un fichier .mp4', async () => {
    const film = await filmEnvoye('/films/Chungking.Express.1994.mp4');

    expect(film.playableInBrowser).toBe(true);
  });

  test('vaut true même si l\'extension est en majuscules', async () => {
    const film = await filmEnvoye('/films/Titane.2021.MP4');

    expect(film.playableInBrowser).toBe(true);
  });

  test('vaut false pour un fichier .mkv', async () => {
    const film = await filmEnvoye('/films/Paris.Texas.1984.mkv');

    expect(film.playableInBrowser).toBe(false);
  });

  test('vaut false quand « mp4 » est dans le nom mais pas à la fin', async () => {
    const film = await filmEnvoye('/films/Film.mp4.version.mkv');

    expect(film.playableInBrowser).toBe(false);
  });

  test('est aussi présent dans la liste des films', async () => {
    saveMovie(db, { filePath: '/films/Lawrence.1962.mp4', parsedTitle: 'Lawrence', parsedYear: 1962 });
    saveMovie(db, { filePath: '/films/Hana-bi.1997.mkv', parsedTitle: 'Hana-bi', parsedYear: 1997 });

    const response = await app.inject({ method: 'GET', url: '/api/movies' });

    const lisibles = response.json().map((film: { playableInBrowser: boolean }) => film.playableInBrowser);
    expect(lisibles).toEqual([true, false]);
  });

  test('ne révèle toujours pas le chemin du fichier', async () => {
    const film = await filmEnvoye('/films/Chungking.Express.1994.mp4');

    expect(film).not.toHaveProperty('filePath');
  });
});
