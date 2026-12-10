import { describe, test, expect, vi, type Mock } from 'vitest';
import { getCast, searchMovie, type FetchFn } from '../src/tmdb.ts';

const TOKEN_DE_TEST = 'token-de-test';

const REPONSE = {
  page: 1,
  results: [
    {
      id: 1234,
      title: 'Troupe d\'élite',
      original_title: 'Tropa de Elite',
      original_language: 'pt',
      overview: 'Un synopsis de test.',
      poster_path: '/affiche.jpg',
      release_date: '2007-10-12',
      vote_average: 7.9,
      vote_count: 1500,
    },
    {
      id: 5678,
      title: 'Un autre film',
      original_title: 'Another Movie',
      original_language: 'en',
      overview: 'Un autre synopsis.',
      poster_path: '/autre.jpg',
      release_date: '2010-01-01',
      vote_average: 5.1,
      vote_count: 12,
    },
  ],
  total_pages: 1,
  total_results: 2,
};

const DETAILS_ORIGINE = { id: 1234, poster_path: '/affiche-originale.jpg' };

function fauxFetch(
  body: unknown,
  { ok = true, status = 200, details = DETAILS_ORIGINE as unknown, detailsOk = true } = {},
) {
  return vi.fn<FetchFn>(async (url) => {
    if (url.pathname.startsWith('/3/movie/')) {
      return { ok: detailsOk, status: detailsOk ? 200 : 500, json: async () => details };
    }
    return { ok, status, json: async () => body };
  });
}

function premierAppel(fetchFn: Mock<FetchFn>) {
  const [url, options] = fetchFn.mock.calls[0];
  return { url: new URL(String(url)), options };
}

describe('searchMovie : résultat', () => {
  test('renvoie les infos du résultat qui a le plus de votes', async () => {
    const fetchFn = fauxFetch(REPONSE);

    const film = await searchMovie('Tropa de Elite', 2007, {
      fetchFn,
      token: TOKEN_DE_TEST,
    });

    expect(film).toEqual({
      id: 1234,
      title: 'Troupe d\'élite',
      overview: 'Un synopsis de test.',
      posterUrl: 'https://image.tmdb.org/t/p/w500/affiche-originale.jpg',
      releaseDate: '2007-10-12',
      rating: 7.9,
    });
  });

  test('renvoie null quand TMDB ne trouve rien', async () => {
    const fetchFn = fauxFetch({ page: 1, results: [], total_results: 0 });

    const film = await searchMovie('Film Inexistant', 1999, {
      fetchFn,
      token: TOKEN_DE_TEST,
    });

    expect(film).toBeNull();
  });

  test('posterUrl vaut null si le film n\'a aucune affiche', async () => {
    const sansAffiche = {
      results: [{ ...REPONSE.results[0], poster_path: null }],
    };
    const fetchFn = fauxFetch(sansAffiche, { details: { id: 1234, poster_path: null } });

    const film = await searchMovie('Tropa de Elite', 2007, {
      fetchFn,
      token: TOKEN_DE_TEST,
    });

    expect(film?.posterUrl).toBeNull();
  });
});

describe('searchMovie : la requête envoyée', () => {
  test('appelle la route de recherche avec le titre, l\'année et la langue', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    const { url } = premierAppel(fetchFn);
    expect(url.origin).toBe('https://api.themoviedb.org');
    expect(url.pathname).toBe('/3/search/movie');
    expect(url.searchParams.get('query')).toBe('Tropa de Elite');
    expect(url.searchParams.get('year')).toBe('2007');
    expect(url.searchParams.get('language')).toBe('fr-FR');
  });

  test('envoie le token dans l\'en-tête Authorization', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    const { options } = premierAppel(fetchFn);
    expect(options.headers.Authorization).toBe(`Bearer ${TOKEN_DE_TEST}`);
  });

  test('n\'envoie pas de paramètre year quand l\'année est inconnue', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await searchMovie('Mon Film', null, { fetchFn, token: TOKEN_DE_TEST });

    const { url } = premierAppel(fetchFn);
    expect(url.searchParams.has('year')).toBe(false);
  });

  test('encode correctement les caractères spéciaux du titre', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await searchMovie('Amélie & Cie ?', 2001, { fetchFn, token: TOKEN_DE_TEST });

    const { url } = premierAppel(fetchFn);
    expect(url.searchParams.get('query')).toBe('Amélie & Cie ?');
  });
});

describe('searchMovie : erreurs', () => {
  test('lève une erreur si TMDB répond avec une erreur HTTP', async () => {
    const fetchFn = fauxFetch({ status_message: 'Invalid API key' }, { ok: false, status: 401 });

    await expect(
      searchMovie('Tropa de Elite', 2007, { fetchFn, token: 'mauvais-token' })
    ).rejects.toThrow();
  });

  test('lève une erreur si aucun token n\'est fourni', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await expect(
      searchMovie('Tropa de Elite', 2007, { fetchFn, token: undefined })
    ).rejects.toThrow();
  });
});

describe('searchMovie : choisir le bon film parmi plusieurs', () => {
  const FICHE_OBSCURE = {
    id: 1325180,
    title: 'Red Wind',
    overview: '',
    poster_path: '/obscur.jpg',
    release_date: '1995-01-01',
    vote_average: 0,
    vote_count: 1,
  };
  const VRAI_FILM = {
    id: 11220,
    title: 'Les Anges déchus',
    overview: 'Un tueur à gages et son associée…',
    poster_path: '/anges.jpg',
    release_date: '1995-09-06',
    vote_average: 7.6,
    vote_count: 2100,
  };

  test('prend le film qui a le plus de votes, même s\'il n\'est pas le premier', async () => {
    const fetchFn = fauxFetch({ results: [FICHE_OBSCURE, VRAI_FILM] });

    const film = await searchMovie('Fallen Angels', 1995, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(11220);
    expect(film?.title).toBe('Les Anges déchus');
  });

  test('à égalité de votes, garde le premier résultat de TMDB', async () => {
    const fetchFn = fauxFetch({
      results: [
        { ...VRAI_FILM, id: 1, vote_count: 50 },
        { ...VRAI_FILM, id: 2, vote_count: 50 },
      ],
    });

    const film = await searchMovie('Fallen Angels', 1995, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(1);
  });

  test('un résultat sans vote_count compte comme 0 vote', async () => {
    const { vote_count: _sansVotes, ...sansVoteCount } = FICHE_OBSCURE;
    const fetchFn = fauxFetch({ results: [sansVoteCount, VRAI_FILM] });

    const film = await searchMovie('Fallen Angels', 1995, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(11220);
  });

  test('avec un seul résultat, c\'est lui qui est choisi', async () => {
    const fetchFn = fauxFetch({ results: [FICHE_OBSCURE] });

    const film = await searchMovie('Red Wind', 1995, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(1325180);
  });
});

describe('searchMovie : l\'année de sortie passe avant les votes', () => {
  const TITANE = {
    id: 760104,
    title: 'Titane',
    overview: 'Une jeune femme et une voiture…',
    poster_path: '/titane.jpg',
    release_date: '2021-07-14',
    vote_average: 6.5,
    vote_count: 2000,
  };
  const PACIFIC_RIM = {
    id: 68726,
    title: 'Pacific Rim',
    overview: 'Des robots géants contre des monstres.',
    poster_path: '/pacific-rim.jpg',
    release_date: '2013-07-11',
    vote_average: 6.9,
    vote_count: 13000,
  };

  test('prend le film sorti l\'année demandée, même s\'il a moins de votes', async () => {
    const fetchFn = fauxFetch({ results: [PACIFIC_RIM, TITANE] });

    const film = await searchMovie('Titane', 2021, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(760104);
  });

  test('parmi les films sortis l\'année demandée, prend celui qui a le plus de votes', async () => {
    const autreFilm2021 = { ...TITANE, id: 999, title: 'Titane (court métrage)', vote_count: 3 };
    const fetchFn = fauxFetch({ results: [autreFilm2021, PACIFIC_RIM, TITANE] });

    const film = await searchMovie('Titane', 2021, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(760104);
  });

  test('si aucun film n\'est sorti l\'année demandée, prend le plus voté de tous', async () => {
    const fetchFn = fauxFetch({ results: [TITANE, PACIFIC_RIM] });

    const film = await searchMovie('Titane', 2019, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(68726);
  });

  test('sans année connue, prend le plus voté de tous', async () => {
    const fetchFn = fauxFetch({ results: [TITANE, PACIFIC_RIM] });

    const film = await searchMovie('Titane', null, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(68726);
  });

  test('un résultat sans date de sortie ne fait pas planter le choix', async () => {
    const sansDate = { ...PACIFIC_RIM, release_date: '' };
    const fetchFn = fauxFetch({ results: [sansDate, TITANE] });

    const film = await searchMovie('Titane', 2021, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.id).toBe(760104);
  });
});

describe('searchMovie : affiche en langue d\'origine', () => {
  test('demande la fiche du film dans sa langue d\'origine, avec le token', async () => {
    const fetchFn = fauxFetch(REPONSE);

    await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    expect(fetchFn).toHaveBeenCalledTimes(2);
    const [url, options] = fetchFn.mock.calls[1];
    expect(url.origin).toBe('https://api.themoviedb.org');
    expect(url.pathname).toBe('/3/movie/1234');
    expect(url.searchParams.get('language')).toBe('pt');
    expect(options.headers.Authorization).toBe(`Bearer ${TOKEN_DE_TEST}`);
  });

  test('garde le titre et le synopsis français de la recherche', async () => {
    const fetchFn = fauxFetch(REPONSE, {
      details: { id: 1234, title: 'Tropa de Elite', overview: 'Sinopse em português.', poster_path: '/affiche-originale.jpg' },
    });

    const film = await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.title).toBe('Troupe d\'élite');
    expect(film?.overview).toBe('Un synopsis de test.');
  });

  test('ne fait pas de deuxième appel pour un film français', async () => {
    const filmFrancais = { results: [{ ...REPONSE.results[0], original_language: 'fr' }] };
    const fetchFn = fauxFetch(filmFrancais);

    const film = await searchMovie('La Haine', 1995, { fetchFn, token: TOKEN_DE_TEST });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(film?.posterUrl).toBe('https://image.tmdb.org/t/p/w500/affiche.jpg');
  });

  test('ne fait pas de deuxième appel quand TMDB ne trouve rien', async () => {
    const fetchFn = fauxFetch({ page: 1, results: [], total_results: 0 });

    await searchMovie('Film Inexistant', 1999, { fetchFn, token: TOKEN_DE_TEST });

    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test('garde l\'affiche française si le film n\'a pas d\'affiche dans sa langue', async () => {
    const fetchFn = fauxFetch(REPONSE, { details: { id: 1234, poster_path: null } });

    const film = await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.posterUrl).toBe('https://image.tmdb.org/t/p/w500/affiche.jpg');
  });

  test('garde l\'affiche française si la fiche répond une erreur HTTP', async () => {
    const fetchFn = fauxFetch(REPONSE, { detailsOk: false });

    const film = await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.posterUrl).toBe('https://image.tmdb.org/t/p/w500/affiche.jpg');
  });

  test('garde l\'affiche française si la fiche est injoignable', async () => {
    const fetchFn = vi.fn<FetchFn>(async (url) => {
      if (url.pathname.startsWith('/3/movie/')) {
        throw new TypeError('fetch failed');
      }
      return { ok: true, status: 200, json: async () => REPONSE };
    });

    const film = await searchMovie('Tropa de Elite', 2007, { fetchFn, token: TOKEN_DE_TEST });

    expect(film?.posterUrl).toBe('https://image.tmdb.org/t/p/w500/affiche.jpg');
  });
});

describe('getCast', () => {
  // Contrairement à fauxFetch, répond `body` à toutes les adresses.
  function fauxCredits(body: unknown, { ok = true, status = 200 } = {}) {
    return vi.fn<FetchFn>(async () => ({ ok, status, json: async () => body }));
  }

  function acteur(order: number, extra: Record<string, unknown> = {}) {
    return { name: `Acteur ${order}`, character: `Rôle ${order}`, profile_path: `/photo${order}.jpg`, order, ...extra };
  }

  test('appelle la route des crédits du film, en français, avec le jeton', async () => {
    const fetchFn = fauxCredits({ cast: [] });

    await getCast(11104, { fetchFn, token: TOKEN_DE_TEST });

    const { url, options } = premierAppel(fetchFn);
    expect(url.origin).toBe('https://api.themoviedb.org');
    expect(url.pathname).toBe('/3/movie/11104/credits');
    expect(url.searchParams.get('language')).toBe('fr-FR');
    expect(options.headers.Authorization).toBe(`Bearer ${TOKEN_DE_TEST}`);
  });

  test('renvoie le nom, le rôle et la photo de chaque acteur', async () => {
    const fetchFn = fauxCredits({
      cast: [{ name: 'Tony Leung', character: 'Le matricule 663', profile_path: '/tony.jpg', order: 0 }],
    });

    const casting = await getCast(11104, { fetchFn, token: TOKEN_DE_TEST });

    expect(casting).toEqual([
      { name: 'Tony Leung', character: 'Le matricule 663', photoUrl: 'https://image.tmdb.org/t/p/w185/tony.jpg' },
    ]);
  });

  test('range les acteurs dans l\'ordre du générique', async () => {
    const fetchFn = fauxCredits({ cast: [acteur(2), acteur(0), acteur(1)] });

    const casting = await getCast(1, { fetchFn, token: TOKEN_DE_TEST });

    expect(casting.map((a) => a.name)).toEqual(['Acteur 0', 'Acteur 1', 'Acteur 2']);
  });

  test('ne garde que les 10 premiers', async () => {
    const quinze = Array.from({ length: 15 }, (_, i) => acteur(i));
    const fetchFn = fauxCredits({ cast: quinze });

    const casting = await getCast(1, { fetchFn, token: TOKEN_DE_TEST });

    expect(casting).toHaveLength(10);
    expect(casting.at(-1)?.name).toBe('Acteur 9');
  });

  test('photoUrl vaut null sans photo, character vaut null s\'il est vide', async () => {
    const fetchFn = fauxCredits({ cast: [acteur(0, { profile_path: null, character: '' })] });

    const [premier] = await getCast(1, { fetchFn, token: TOKEN_DE_TEST });

    expect(premier.photoUrl).toBeNull();
    expect(premier.character).toBeNull();
  });

  test('renvoie une liste vide quand TMDB ne connaît aucun acteur', async () => {
    expect(await getCast(1, { fetchFn: fauxCredits({ cast: [] }), token: TOKEN_DE_TEST })).toEqual([]);
    expect(await getCast(1, { fetchFn: fauxCredits({}), token: TOKEN_DE_TEST })).toEqual([]);
  });

  test('lève une erreur si TMDB répond avec une erreur HTTP', async () => {
    const fetchFn = fauxCredits({}, { ok: false, status: 404 });

    await expect(getCast(1, { fetchFn, token: TOKEN_DE_TEST })).rejects.toThrow();
  });

  test('lève une erreur si aucun jeton n\'est fourni', async () => {
    await expect(getCast(1, { fetchFn: fauxCredits({ cast: [] }), token: undefined })).rejects.toThrow();
  });
});
