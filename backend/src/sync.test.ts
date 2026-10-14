import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { createDatabase, getMovieByPath, listMovies } from './database.ts';
import { syncLibrary } from './sync.ts';
import type { TmdbMovie } from './tmdb.ts';
import type Database from 'better-sqlite3';

// syncLibrary(db, dossier, { scanFn, searchFn })
//   Relie les quatre briques : scanner -> parser -> TMDB -> base.
//
//   Pour chaque vidéo trouvée par scanFn(dossier) :
//     - déjà en base (même chemin)      -> on ne fait rien (cache), compté dans `skipped`
//     - nouveau, TMDB le trouve         -> enregistré avec ses infos TMDB, compté dans `identified`
//     - nouveau, TMDB ne trouve rien    -> enregistré avec seulement ce que le parser a deviné,
//                                          compté dans `unidentified`
//     - nouveau, TMDB plante (réseau…)  -> PAS enregistré (il sera retenté au prochain scan),
//                                          compté dans `failed`, et on continue avec les autres
//
//   Renvoie { identified, unidentified, skipped, failed }.
//
// Les tests n'utilisent ni le vrai disque ni le vrai TMDB : scanFn et searchFn sont des faux.

const INCEPTION = '/films/Inception.2010.1080p.mkv';
const TROPA = '/films/Tropa.de.Elite.2007.mkv';
const INTROUVABLE = '/films/Truc.Introuvable.mkv';

// Ce que renvoie searchMovie pour un film trouvé.
const INCEPTION_TMDB: TmdbMovie = {
  id: 27205,
  title: 'Inception',
  overview: 'Un voleur qui s\'infiltre dans les rêves.',
  posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
  releaseDate: '2010-07-15',
  rating: 8.3,
};

const TROPA_TMDB: TmdbMovie = {
  id: 1234,
  title: 'Troupe d\'élite',
  overview: 'Un synopsis de test.',
  posterUrl: null,
  releaseDate: '2007-10-12',
  rating: 7.9,
};

// Faux scanner : renvoie toujours la même liste de chemins.
function fauxScan(chemins: string[]) {
  return vi.fn(async () => chemins);
}

// Faux TMDB : répond selon le titre demandé, null pour les titres inconnus.
function fauxSearch() {
  const reponses: Record<string, TmdbMovie> = {
    Inception: INCEPTION_TMDB,
    'Tropa de Elite': TROPA_TMDB,
  };
  return vi.fn(async (titre: string, _annee: number | null) => reponses[titre] ?? null);
}

let db: Database.Database;

beforeEach(() => {
  db = createDatabase(':memory:');
});

afterEach(() => {
  db.close();
});

describe('syncLibrary : nouveaux films', () => {
  test('enregistre un film trouvé par TMDB avec ses informations', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, '/films', { scanFn: fauxScan([INCEPTION]), searchFn });

    expect(getMovieByPath(db, INCEPTION)).toMatchObject({
      filePath: INCEPTION,
      parsedTitle: 'Inception',
      parsedYear: 2010,
      tmdbId: 27205,
      title: 'Inception',
      overview: 'Un voleur qui s\'infiltre dans les rêves.',
      posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
      releaseDate: '2010-07-15',
      rating: 8.3,
    });
  });

  test('interroge TMDB avec le titre et l\'année déduits du nom de fichier', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, '/films', { scanFn: fauxScan([INCEPTION]), searchFn });

    expect(searchFn).toHaveBeenCalledWith('Inception', 2010);
  });

  test('enregistre un film que TMDB ne trouve pas, sans infos TMDB', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, '/films', { scanFn: fauxScan([INTROUVABLE]), searchFn });

    expect(getMovieByPath(db, INTROUVABLE)).toMatchObject({
      filePath: INTROUVABLE,
      parsedTitle: 'Truc Introuvable',
      parsedYear: null,
      tmdbId: null,
      title: null,
      posterUrl: null,
    });
  });

  test('traite plusieurs films d\'un coup', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, '/films', {
      scanFn: fauxScan([INCEPTION, TROPA, INTROUVABLE]),
      searchFn,
    });

    expect(listMovies(db)).toHaveLength(3);
  });
});

describe('syncLibrary : cache', () => {
  test('ne réinterroge pas TMDB pour un film déjà en base', async () => {
    const scanFn = fauxScan([INCEPTION]);
    await syncLibrary(db, '/films', { scanFn, searchFn: fauxSearch() });

    const deuxiemeSearch = fauxSearch();
    await syncLibrary(db, '/films', { scanFn, searchFn: deuxiemeSearch });

    expect(deuxiemeSearch).not.toHaveBeenCalled();
    expect(listMovies(db)).toHaveLength(1);
  });

  test('ne réinterroge pas non plus TMDB pour un film déjà tenté sans succès', async () => {
    const scanFn = fauxScan([INTROUVABLE]);
    await syncLibrary(db, '/films', { scanFn, searchFn: fauxSearch() });

    const deuxiemeSearch = fauxSearch();
    await syncLibrary(db, '/films', { scanFn, searchFn: deuxiemeSearch });

    expect(deuxiemeSearch).not.toHaveBeenCalled();
  });

  test('un nouveau film ajouté plus tard est traité, pas les anciens', async () => {
    await syncLibrary(db, '/films', { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch() });

    const searchFn = fauxSearch();
    await syncLibrary(db, '/films', { scanFn: fauxScan([INCEPTION, TROPA]), searchFn });

    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn).toHaveBeenCalledWith('Tropa de Elite', 2007);
    expect(listMovies(db)).toHaveLength(2);
  });
});

describe('syncLibrary : résumé renvoyé', () => {
  test('compte les films identifiés, non identifiés et déjà connus', async () => {
    await syncLibrary(db, '/films', { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch() });

    const resume = await syncLibrary(db, '/films', {
      scanFn: fauxScan([INCEPTION, TROPA, INTROUVABLE]),
      searchFn: fauxSearch(),
    });

    expect(resume).toEqual({ identified: 1, unidentified: 1, skipped: 1, failed: 0 });
  });
});

describe('syncLibrary : erreurs', () => {
  test('si TMDB plante sur un film, les autres sont quand même traités', async () => {
    const searchFn = vi.fn(async (titre: string) => {
      if (titre === 'Tropa de Elite') throw new Error('réseau coupé');
      return INCEPTION_TMDB;
    });

    const resume = await syncLibrary(db, '/films', {
      scanFn: fauxScan([TROPA, INCEPTION]),
      searchFn,
    });

    expect(getMovieByPath(db, INCEPTION)).not.toBeNull();
    expect(resume).toMatchObject({ identified: 1, failed: 1 });
  });

  test('un film dont la recherche a planté n\'est pas enregistré (il sera retenté)', async () => {
    const searchFn = vi.fn(async () => {
      throw new Error('réseau coupé');
    });

    await syncLibrary(db, '/films', { scanFn: fauxScan([TROPA]), searchFn });

    expect(getMovieByPath(db, TROPA)).toBeNull();
  });

  test('si le scan échoue (dossier introuvable), l\'erreur remonte', async () => {
    const scanFn = vi.fn(async () => {
      throw new Error('dossier introuvable');
    });

    await expect(
      syncLibrary(db, '/nimporte/quoi', { scanFn, searchFn: fauxSearch() })
    ).rejects.toThrow('dossier introuvable');
  });
});
