import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { createDatabase, getCastByMovieId, getMovieByPath, listMovies } from '../src/database.ts';
import { syncLibrary } from '../src/sync.ts';
import type { CastMember, TmdbMovie } from '../src/tmdb.ts';
import type Database from 'better-sqlite3';

const RACINE = '/Volumes/SSHD/EpiKodi';
const INCEPTION = 'films/Inception.2010.1080p.mkv';
const TROPA = 'films/Tropa.de.Elite.2007.mkv';
const INTROUVABLE = 'films/Truc.Introuvable.mkv';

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

function fauxScan(chemins: string[]) {
  return vi.fn(async (_dossier: string) => chemins.map((chemin) => `${RACINE}/${chemin}`));
}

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
  // sans jeton, le vrai getCast échoue tout de suite : jamais d'appel à TMDB
  vi.stubEnv('TMDB_TOKEN', '');
});

afterEach(() => {
  db.close();
  vi.unstubAllEnvs();
});

describe('syncLibrary : nouveaux films', () => {
  test('enregistre un film trouvé par TMDB avec ses informations', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn });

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

    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn });

    expect(searchFn).toHaveBeenCalledWith('Inception', 2010);
  });

  test('enregistre un film que TMDB ne trouve pas, sans infos TMDB', async () => {
    const searchFn = fauxSearch();

    await syncLibrary(db, RACINE, { scanFn: fauxScan([INTROUVABLE]), searchFn });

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

    await syncLibrary(db, RACINE, {
      scanFn: fauxScan([INCEPTION, TROPA, INTROUVABLE]),
      searchFn,
    });

    expect(listMovies(db)).toHaveLength(3);
  });
});

describe('syncLibrary : cache', () => {
  test('ne réinterroge pas TMDB pour un film déjà en base', async () => {
    const scanFn = fauxScan([INCEPTION]);
    await syncLibrary(db, RACINE, { scanFn, searchFn: fauxSearch() });

    const deuxiemeSearch = fauxSearch();
    await syncLibrary(db, RACINE, { scanFn, searchFn: deuxiemeSearch });

    expect(deuxiemeSearch).not.toHaveBeenCalled();
    expect(listMovies(db)).toHaveLength(1);
  });

  test('ne réinterroge pas non plus TMDB pour un film déjà tenté sans succès', async () => {
    const scanFn = fauxScan([INTROUVABLE]);
    await syncLibrary(db, RACINE, { scanFn, searchFn: fauxSearch() });

    const deuxiemeSearch = fauxSearch();
    await syncLibrary(db, RACINE, { scanFn, searchFn: deuxiemeSearch });

    expect(deuxiemeSearch).not.toHaveBeenCalled();
  });

  test('un nouveau film ajouté plus tard est traité, pas les anciens', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch() });

    const searchFn = fauxSearch();
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION, TROPA]), searchFn });

    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn).toHaveBeenCalledWith('Tropa de Elite', 2007);
    expect(listMovies(db)).toHaveLength(2);
  });
});

describe('syncLibrary : résumé renvoyé', () => {
  test('compte les films identifiés, non identifiés et déjà connus', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch() });

    const resume = await syncLibrary(db, RACINE, {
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

    const resume = await syncLibrary(db, RACINE, {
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

    await syncLibrary(db, RACINE, { scanFn: fauxScan([TROPA]), searchFn });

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

describe('syncLibrary : dossier EpiKodi', () => {
  test('scanne le sous-dossier films de la racine', async () => {
    const scanFn = fauxScan([INCEPTION]);

    await syncLibrary(db, RACINE, { scanFn, searchFn: fauxSearch(), castFn: async () => [] });

    expect(scanFn).toHaveBeenCalledWith(`${RACINE}/films`);
  });

  test('enregistre le chemin à partir de la racine, pas le chemin complet', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn: async () => [] });

    expect(listMovies(db).map((film) => film.filePath)).toEqual(['films/Inception.2010.1080p.mkv']);
  });

  test('le même dossier déplacé ailleurs garde les mêmes films', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn: async () => [] });
    const ailleurs = vi.fn(async (_dossier: string) => [`/Users/florian/EpiKodi/${INCEPTION}`]);
    const searchFn = fauxSearch();

    const resume = await syncLibrary(db, '/Users/florian/EpiKodi', { scanFn: ailleurs, searchFn, castFn: async () => [] });

    expect(resume.skipped).toBe(1);
    expect(searchFn).not.toHaveBeenCalled();
    expect(listMovies(db)).toHaveLength(1);
  });

  test('un film qui n\'est plus dans le dossier est caché, et revient s\'il réapparaît', async () => {
    const options = { searchFn: fauxSearch(), castFn: async () => [] };
    await syncLibrary(db, RACINE, { ...options, scanFn: fauxScan([INCEPTION, TROPA]) });

    await syncLibrary(db, RACINE, { ...options, scanFn: fauxScan([INCEPTION]) });
    expect(listMovies(db).map((film) => film.filePath)).toEqual([INCEPTION]);

    await syncLibrary(db, RACINE, { ...options, scanFn: fauxScan([INCEPTION, TROPA]) });
    expect(listMovies(db)).toHaveLength(2);
  });

  test('si le scan échoue (disque débranché), aucun film n\'est caché', async () => {
    const options = { searchFn: fauxSearch(), castFn: async () => [] };
    await syncLibrary(db, RACINE, { ...options, scanFn: fauxScan([INCEPTION]) });
    const debranche = vi.fn(async (_dossier: string): Promise<string[]> => {
      throw new Error('dossier introuvable');
    });

    await expect(syncLibrary(db, RACINE, { ...options, scanFn: debranche })).rejects.toThrow();

    expect(listMovies(db)).toHaveLength(1);
  });
});

describe('syncLibrary : casting', () => {
  const ACTEURS: CastMember[] = [
    { name: 'Leonardo DiCaprio', character: 'Cobb', photoUrl: null },
    { name: 'Elliot Page', character: 'Ariane', photoUrl: null },
  ];

  function fauxCast() {
    return vi.fn(async (_tmdbId: number) => ACTEURS);
  }

  function idDe(chemin: string) {
    const film = getMovieByPath(db, chemin);
    if (film === null) throw new Error(`${chemin} n'est pas en base`);
    return film.id;
  }

  test('enregistre le casting d\'un nouveau film identifié', async () => {
    const castFn = fauxCast();

    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn });

    expect(castFn).toHaveBeenCalledWith(27205);
    expect(getCastByMovieId(db, idDe(INCEPTION))).toEqual(ACTEURS);
  });

  test('ne cherche pas de casting pour un film non identifié', async () => {
    const castFn = fauxCast();

    await syncLibrary(db, RACINE, { scanFn: fauxScan([INTROUVABLE]), searchFn: fauxSearch(), castFn });

    expect(castFn).not.toHaveBeenCalled();
  });

  test('si le casting plante, le film est quand même enregistré et identifié', async () => {
    const castFn = vi.fn(async (_tmdbId: number): Promise<CastMember[]> => {
      throw new Error('réseau coupé');
    });

    const resume = await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn });

    expect(getMovieByPath(db, INCEPTION)).toMatchObject({ tmdbId: 27205 });
    expect(getCastByMovieId(db, idDe(INCEPTION))).toEqual([]);
    expect(resume).toMatchObject({ identified: 1, failed: 0 });
  });

  test('complète le casting d\'un film déjà connu qui n\'en a pas, sans refaire la recherche', async () => {
    const plante = vi.fn(async (_tmdbId: number): Promise<CastMember[]> => {
      throw new Error('réseau coupé');
    });
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn: plante });

    const searchFn = fauxSearch();
    const castFn = fauxCast();
    const resume = await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn, castFn });

    expect(searchFn).not.toHaveBeenCalled();
    expect(castFn).toHaveBeenCalledWith(27205);
    expect(getCastByMovieId(db, idDe(INCEPTION))).toEqual(ACTEURS);
    expect(resume).toMatchObject({ skipped: 1 });
  });

  test('ne redemande pas le casting d\'un film qui l\'a déjà', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn: fauxCast() });

    const castFn = fauxCast();
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INCEPTION]), searchFn: fauxSearch(), castFn });

    expect(castFn).not.toHaveBeenCalled();
  });

  test('ne cherche pas de casting pour un film déjà connu mais non identifié', async () => {
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INTROUVABLE]), searchFn: fauxSearch(), castFn: fauxCast() });

    const castFn = fauxCast();
    await syncLibrary(db, RACINE, { scanFn: fauxScan([INTROUVABLE]), searchFn: fauxSearch(), castFn });

    expect(castFn).not.toHaveBeenCalled();
  });
});
