import { describe, test, expect, vi, type Mock } from 'vitest';
import { getCast, searchMovie, type FetchFn } from './tmdb.ts';

// searchMovie(title, year, { fetchFn, token })
//   - interroge GET https://api.themoviedb.org/3/search/movie (en français)
//   - renvoie { id, title, overview, posterUrl, releaseDate, rating } pour le
//     résultat qui a le PLUS DE VOTES (vote_count), ou null s'il n'y a aucun résultat
//     (à égalité de votes, le premier résultat de TMDB gagne)
//   - mais d'abord, si on connaît l'année, on ne garde que les films SORTIS cette année-là
//     (release_date) ; s'il n'y en a aucun, on garde tous les résultats
//   - lève une erreur si TMDB répond avec un code HTTP d'erreur
//
//   Affiche : on préfère celle de la LANGUE D'ORIGINE du film.
//   - deuxième appel : GET https://api.themoviedb.org/3/movie/<id>?language=<original_language>
//     (même en-tête Authorization), dont on garde le poster_path
//   - pas de deuxième appel si le film est français (original_language 'fr') :
//     l'affiche de la recherche est déjà la bonne
//   - si ce deuxième appel échoue (erreur HTTP, réseau) ou ne renvoie pas d'affiche,
//     on garde l'affiche française de la recherche, sans lever d'erreur
//
// Les tests n'appellent JAMAIS la vraie API : on fournit un faux fetch.

const TOKEN_DE_TEST = 'token-de-test';

// Réponse inventée, mais construite comme celles de TMDB.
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

// Réponse inventée de GET /3/movie/<id>?language=<langue d'origine>.
const DETAILS_ORIGINE = { id: 1234, poster_path: '/affiche-originale.jpg' };

// Fabrique un faux fetch qui renvoie `body` à la recherche (/3/search/movie)
// et `details` à la fiche du film (/3/movie/<id>), comme le ferait le vrai.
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

// Récupère l'URL (en objet URL) et les options du premier appel au faux fetch.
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

// Le cas réel qui a posé problème : TMDB renvoyait d'abord une fiche presque vide
// (« Red Wind », quelques votes) avant le vrai film de Wong Kar-wai (des milliers de votes).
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

// Le deuxième cas réel : « Titane » 2021 renvoyait aussi Pacific Rim (2013, beaucoup plus de votes),
// parce que TMDB compte ses ressorties de 2021. Il faut d'abord garder les films sortis en 2021.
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

// getCast(tmdbId, { fetchFn, token })
//   - interroge GET https://api.themoviedb.org/3/movie/<tmdbId>/credits (en français)
//   - renvoie les 10 premiers acteurs du générique (champ `order` de TMDB), sous la forme
//     { name, character, photoUrl } ; photoUrl en taille w185, null s'il n'y a pas de photo ;
//     character vaut null s'il est vide
//   - lève une erreur si TMDB répond avec un code HTTP d'erreur, ou s'il n'y a pas de jeton
describe('getCast', () => {
  // Faux TMDB qui renvoie `body` à toutes les adresses (fauxFetch, plus haut, réserve
  // les adresses /3/movie/... à la fiche du film pour l'affiche en langue d'origine).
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
