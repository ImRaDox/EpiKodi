import { vi, describe, test, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import { createDatabase, saveMovie, getMovieByPath, listMovies, getMovieById, saveCast, getCastByMovieId, getProgress, saveProgress, isFavorite, setFavorite, marquerPresents, getSetting, saveSetting, compterFilms, supprimerFilmsCaches } from './database.ts';
import Sqlite from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// API à écrire dans database.js :
//
//   createDatabase(chemin = ':memory:')  -> renvoie la base, avec la table `movies` créée
//   saveMovie(db, film)                  -> enregistre un film (ou le met à jour s'il existe déjà)
//   getMovieByPath(db, filePath)         -> renvoie le film, ou null s'il n'existe pas
//   listMovies(db)                       -> renvoie tous les films (tableau), dans l'ordre d'ajout
//
// Un film, côté JavaScript, a cette forme (camelCase) :
//   { filePath, parsedTitle, parsedYear, tmdbId, title, overview, posterUrl, releaseDate, rating }
// Dans la table, les colonnes sont en snake_case (file_path, parsed_title, ...).
// C'est à toi de faire la conversion (indice : `SELECT file_path AS filePath, ...`).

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

const TROPA = {
  filePath: '/films/Tropa.de.Elite.2007.mkv',
  parsedTitle: 'Tropa de Elite',
  parsedYear: 2007,
  tmdbId: 1234,
  title: 'Troupe d\'élite',
  overview: 'Un synopsis de test.',
  posterUrl: null,
  releaseDate: '2007-10-12',
  rating: 7.9,
};

// Un film que TMDB n'a pas trouvé : on garde seulement ce que le parser a deviné.
const NON_IDENTIFIE = {
  filePath: '/films/Truc.Introuvable.mkv',
  parsedTitle: 'Truc Introuvable',
  parsedYear: null,
};

let db: Database.Database;

// Avant chaque test : une base neuve, en mémoire, vide.
beforeEach(() => {
  db = createDatabase(':memory:');
});

afterEach(() => {
  db.close();
});

describe('saveMovie / getMovieByPath', () => {
  test('retrouve un film enregistré', () => {
    saveMovie(db, INCEPTION);

    expect(getMovieByPath(db, INCEPTION.filePath)).toMatchObject(INCEPTION);
  });

  test('renvoie null pour un chemin inconnu', () => {
    expect(getMovieByPath(db, '/films/inconnu.mkv')).toBeNull();
  });

  test('un film non identifié est gardé, avec les champs TMDB à null', () => {
    saveMovie(db, NON_IDENTIFIE);

    expect(getMovieByPath(db, NON_IDENTIFIE.filePath)).toMatchObject({
      filePath: NON_IDENTIFIE.filePath,
      parsedTitle: 'Truc Introuvable',
      parsedYear: null,
      tmdbId: null,
      title: null,
      overview: null,
      posterUrl: null,
      releaseDate: null,
      rating: null,
    });
  });

  test('un titre avec une apostrophe ou des guillemets est conservé tel quel', () => {
    const piege = { ...INCEPTION, title: 'L\'été "meurtrier"; DROP TABLE movies;--' };
    saveMovie(db, piege);

    expect(getMovieByPath(db, piege.filePath)?.title).toBe(piege.title);
    expect(listMovies(db)).toHaveLength(1);
  });
});

describe('saveMovie : re-scan', () => {
  test('enregistrer deux fois le même fichier ne crée pas de doublon', () => {
    saveMovie(db, INCEPTION);
    saveMovie(db, INCEPTION);

    expect(listMovies(db)).toHaveLength(1);
  });

  test('enregistrer à nouveau le même fichier met à jour ses infos', () => {
    saveMovie(db, NON_IDENTIFIE);
    // Plus tard, TMDB trouve enfin le film : on complète la même ligne.
    saveMovie(db, { ...NON_IDENTIFIE, tmdbId: 99, title: 'Truc retrouvé', rating: 6.5 });

    const film = getMovieByPath(db, NON_IDENTIFIE.filePath);
    expect(film?.title).toBe('Truc retrouvé');
    expect(film?.tmdbId).toBe(99);
    expect(listMovies(db)).toHaveLength(1);
  });
});

describe('listMovies', () => {
  test('renvoie un tableau vide pour une base vide', () => {
    expect(listMovies(db)).toEqual([]);
  });

  test('renvoie tous les films, dans l\'ordre où ils ont été ajoutés', () => {
    saveMovie(db, TROPA);
    saveMovie(db, INCEPTION);
    saveMovie(db, NON_IDENTIFIE);

    const chemins = listMovies(db).map((film) => film.filePath);

    expect(chemins).toEqual([TROPA.filePath, INCEPTION.filePath, NON_IDENTIFIE.filePath]);
  });
});

describe('getMovieById', () => {
  test('renvoie le film qui a cet id', () => {
    saveMovie(db, { filePath: '/films/A.mkv', parsedTitle: 'A', parsedYear: null });
    saveMovie(db, { filePath: '/films/B.mkv', parsedTitle: 'B', parsedYear: 2001 });
 
    const film = getMovieById(db, 2);
 
    expect(film).toMatchObject({ id: 2, filePath: '/films/B.mkv', parsedTitle: 'B', parsedYear: 2001 });
  });
 
  test('renvoie null quand aucun film n\'a cet id', () => {
    expect(getMovieById(db, 42)).toBeNull();
  });
});

// saveCast(db, movieId, acteurs)  -> remplace le casting du film par cette liste, dans cet ordre
// getCastByMovieId(db, movieId)   -> renvoie le casting du film, dans l'ordre enregistré
//                                    ([] s'il n'y en a pas)
// Un acteur : { name, character, photoUrl } (character et photoUrl peuvent être null)
describe('casting', () => {
  const TONY = { name: 'Tony Leung', character: 'Le matricule 663', photoUrl: 'https://image.tmdb.org/t/p/w185/tony.jpg' };
  const FAYE = { name: 'Faye Wong', character: 'Faye', photoUrl: null };
  const TAKESHI = { name: 'Takeshi Kaneshiro', character: null, photoUrl: null };

  beforeEach(() => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
  });

  test('enregistre le casting d\'un film et le relit dans le même ordre', () => {
    saveCast(db, 1, [TONY, FAYE, TAKESHI]);

    expect(getCastByMovieId(db, 1)).toEqual([TONY, FAYE, TAKESHI]);
  });

  test('renvoie une liste vide pour un film sans casting', () => {
    expect(getCastByMovieId(db, 1)).toEqual([]);
  });

  test('chaque film a son propre casting', () => {
    saveCast(db, 1, [TONY]);
    saveCast(db, 2, [FAYE, TAKESHI]);

    expect(getCastByMovieId(db, 1)).toEqual([TONY]);
    expect(getCastByMovieId(db, 2)).toEqual([FAYE, TAKESHI]);
  });

  test('enregistrer à nouveau remplace l\'ancien casting au lieu de l\'ajouter', () => {
    saveCast(db, 1, [TONY, FAYE]);
    saveCast(db, 1, [TAKESHI]);

    expect(getCastByMovieId(db, 1)).toEqual([TAKESHI]);
  });

  test('refuse un casting pour un film qui n\'existe pas (clé étrangère)', () => {
    expect(() => saveCast(db, 999, [TONY])).toThrow();
    expect(getCastByMovieId(db, 999)).toEqual([]);
  });
});

// saveProgress(db, movieId, { position, duration, watched })  -> enregistre ou remplace
// getProgress(db, movieId)  -> { position, duration, watched } ou null si jamais regardé
// watched est un vrai booléen côté JavaScript (SQLite le range en 0 ou 1).
describe('progression', () => {
  beforeEach(() => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
  });

  test('renvoie null pour un film jamais regardé', () => {
    expect(getProgress(db, 1)).toBeNull();
  });

  test('enregistre la progression et la relit', () => {
    saveProgress(db, 1, { position: 4325.5, duration: 8880, watched: false });

    expect(getProgress(db, 1)).toEqual({ position: 4325.5, duration: 8880, watched: false, updatedAt: expect.any(String) });
  });

  test('watched revient en vrai booléen', () => {
    saveProgress(db, 1, { position: 0, duration: 8880, watched: true });

    expect(getProgress(db, 1)?.watched).toBe(true);
  });

  test('enregistrer à nouveau remplace l\'ancienne progression', () => {
    saveProgress(db, 1, { position: 100, duration: 8880, watched: false });
    saveProgress(db, 1, { position: 2000, duration: 8880, watched: false });

    expect(getProgress(db, 1)).toEqual({ position: 2000, duration: 8880, watched: false, updatedAt: expect.any(String) });
  });

  test('retient la date du dernier enregistrement', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T09:00:00.000Z'));
    saveProgress(db, 1, { position: 100, duration: 8880, watched: false });
    vi.useRealTimers();

    expect(getProgress(db, 1)?.updatedAt).toBe('2026-12-10T09:00:00.000Z');
  });

  test('chaque film a sa propre progression', () => {
    saveProgress(db, 1, { position: 100, duration: 8880, watched: false });

    expect(getProgress(db, 2)).toBeNull();
  });

  test('la synchronisation (saveMovie) n\'efface pas la progression', () => {
    saveProgress(db, 1, { position: 4325, duration: 8880, watched: false });

    saveMovie(db, { ...INCEPTION, title: 'Inception (nouveau titre)' });

    expect(getProgress(db, 1)).toEqual({ position: 4325, duration: 8880, watched: false, updatedAt: expect.any(String) });
  });

  test('refuse une progression pour un film qui n\'existe pas (clé étrangère)', () => {
    expect(() => saveProgress(db, 999, { position: 100, duration: 8880, watched: false })).toThrow();
  });
});

// isFavorite(db, movieId) / setFavorite(db, movieId, favorite)
//   Les favoris, dans une table à part (favorites) : la synchronisation ne les efface pas.
//   Mettre deux fois en favori ne fait rien de plus ; retirer un film qui n'y est pas non plus.
describe('favoris', () => {
  beforeEach(() => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
  });

  test('un film n\'est pas en favori au départ', () => {
    expect(isFavorite(db, 1)).toBe(false);
  });

  test('met un film en favori puis le retire', () => {
    setFavorite(db, 1, true);
    expect(isFavorite(db, 1)).toBe(true);
    expect(isFavorite(db, 2)).toBe(false);

    setFavorite(db, 1, false);
    expect(isFavorite(db, 1)).toBe(false);
  });

  test('mettre deux fois en favori ou retirer un film absent ne plante pas', () => {
    setFavorite(db, 1, true);
    setFavorite(db, 1, true);
    setFavorite(db, 2, false);

    expect(isFavorite(db, 1)).toBe(true);
  });

  test('la synchronisation (saveMovie) n\'efface pas les favoris', () => {
    setFavorite(db, 1, true);

    saveMovie(db, { ...INCEPTION, title: 'Inception (nouveau titre)' });

    expect(isFavorite(db, 1)).toBe(true);
  });

  test('refuse un favori pour un film qui n\'existe pas (clé étrangère)', () => {
    expect(() => setFavorite(db, 999, true)).toThrow();
  });
});

// marquerPresents(db, chemins)
//   Après un scan : les films de `chemins` sont présents, les autres sont cachés.
//   listMovies ne renvoie que les films présents. Un film caché n'est pas supprimé :
//   sa progression et ses favoris restent, et il réapparaît s'il revient dans le dossier.
describe('films présents et cachés', () => {
  beforeEach(() => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
  });

  test('un film absent du scan est caché de la liste', () => {
    marquerPresents(db, [INCEPTION.filePath]);

    expect(listMovies(db).map((film) => film.filePath)).toEqual([INCEPTION.filePath]);
  });

  test('un film caché garde sa progression et ses favoris, et revient avec eux', () => {
    saveProgress(db, 2, { position: 1800, duration: 7200, watched: true });
    setFavorite(db, 2, true);
    marquerPresents(db, [INCEPTION.filePath]);

    marquerPresents(db, [INCEPTION.filePath, TROPA.filePath]);

    expect(listMovies(db)).toHaveLength(2);
    expect(getProgress(db, 2)?.watched).toBe(true);
    expect(isFavorite(db, 2)).toBe(true);
  });

  test('enregistrer à nouveau un film caché le rend présent', () => {
    marquerPresents(db, []);

    saveMovie(db, TROPA);

    expect(listMovies(db).map((film) => film.filePath)).toEqual([TROPA.filePath]);
  });

  test('les films envoyés ne contiennent pas la colonne present', () => {
    expect(listMovies(db)[0]).not.toHaveProperty('present');
    expect(getMovieById(db, 1)).not.toHaveProperty('present');
  });

  test('une base créée avant la colonne present la reçoit à l\'ouverture', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'epikodi-base-'));
    const chemin = join(dossier, 'ancienne.sqlite');
    const ancienne = new Sqlite(chemin);
    ancienne.exec(`CREATE TABLE movies (id INTEGER PRIMARY KEY, filePath TEXT NOT NULL UNIQUE, parsedTitle TEXT,
      parsedYear INTEGER, tmdbId INTEGER, title TEXT, overview TEXT, posterUrl TEXT, releaseDate TEXT, rating REAL)`);
    ancienne.exec(`INSERT INTO movies (filePath, parsedTitle) VALUES ('/films/Vieux.mkv', 'Vieux')`);
    ancienne.close();

    const base = createDatabase(chemin);

    expect(listMovies(base).map((film) => film.parsedTitle)).toEqual(['Vieux']);
    base.close();
    rmSync(dossier, { recursive: true, force: true });
  });
});

// getSetting(db, cle) / saveSetting(db, cle, valeur)
//   Les réglages choisis dans le site (pour l'instant : mediaRoot, le dossier EpiKodi).
describe('réglages', () => {
  test('renvoie null pour un réglage jamais enregistré', () => {
    expect(getSetting(db, 'mediaRoot')).toBeNull();
  });

  test('enregistre un réglage, puis le remplace', () => {
    saveSetting(db, 'mediaRoot', '/Volumes/SSHD/EpiKodi');
    saveSetting(db, 'mediaRoot', '/Users/florian/EpiKodi');

    expect(getSetting(db, 'mediaRoot')).toBe('/Users/florian/EpiKodi');
  });
});

// compterFilms(db)          -> { presents, caches }
// supprimerFilmsCaches(db)  -> supprime pour de bon les films cachés (et leur progression, leurs
//                              favoris, leur casting), renvoie combien ont été supprimés
describe('compter et nettoyer les films cachés', () => {
  test('une base vide : zéro partout', () => {
    expect(compterFilms(db)).toEqual({ presents: 0, caches: 0 });
  });

  test('compte les films présents et cachés', () => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
    marquerPresents(db, [INCEPTION.filePath]);

    expect(compterFilms(db)).toEqual({ presents: 1, caches: 1 });
  });

  test('supprime seulement les films cachés, avec tout ce qui leur appartient', () => {
    saveMovie(db, INCEPTION);
    saveMovie(db, TROPA);
    saveProgress(db, 2, { position: 1800, duration: 7200, watched: true });
    setFavorite(db, 2, true);
    saveCast(db, 2, [{ name: 'Wagner Moura', character: 'Nascimento', photoUrl: null }]);
    marquerPresents(db, [INCEPTION.filePath]);

    expect(supprimerFilmsCaches(db)).toBe(1);

    expect(listMovies(db).map((film) => film.filePath)).toEqual([INCEPTION.filePath]);
    expect(getMovieById(db, 2)).toBeNull();
    expect(getProgress(db, 2)).toBeNull();
    expect(isFavorite(db, 2)).toBe(false);
    expect(getCastByMovieId(db, 2)).toEqual([]);
  });

  test('ne fait rien quand aucun film n\'est caché', () => {
    saveMovie(db, INCEPTION);

    expect(supprimerFilmsCaches(db)).toBe(0);
    expect(listMovies(db)).toHaveLength(1);
  });
});
