import { describe, test, expect, vi, type Mock } from 'vitest';
import { searchMovie, type FetchFn } from './tmdb.ts';

// searchMovie(title, year, { fetchFn, token })
//   - interroge GET https://api.themoviedb.org/3/search/movie
//   - renvoie { id, title, overview, posterUrl, releaseDate, rating } pour le
//     PREMIER résultat, ou null s'il n'y a aucun résultat
//   - lève une erreur si TMDB répond avec un code HTTP d'erreur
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
      overview: 'Un synopsis de test.',
      poster_path: '/affiche.jpg',
      release_date: '2007-10-12',
      vote_average: 7.9,
    },
    {
      id: 5678,
      title: 'Un autre film',
      original_title: 'Another Movie',
      overview: 'Un autre synopsis.',
      poster_path: '/autre.jpg',
      release_date: '2010-01-01',
      vote_average: 5.1,
    },
  ],
  total_pages: 1,
  total_results: 2,
};

// Fabrique un faux fetch qui renvoie `body`, comme le ferait le vrai.
function fauxFetch(body: unknown, { ok = true, status = 200 } = {}) {
  return vi.fn<FetchFn>(async () => ({
    ok,
    status,
    json: async () => body,
  }));
}

// Récupère l'URL (en objet URL) et les options du premier appel au faux fetch.
function premierAppel(fetchFn: Mock<FetchFn>) {
  const [url, options] = fetchFn.mock.calls[0];
  return { url: new URL(String(url)), options };
}

describe('searchMovie : résultat', () => {
  test('renvoie les infos du premier résultat', async () => {
    const fetchFn = fauxFetch(REPONSE);

    const film = await searchMovie('Tropa de Elite', 2007, {
      fetchFn,
      token: TOKEN_DE_TEST,
    });

    expect(film).toEqual({
      id: 1234,
      title: 'Troupe d\'élite',
      overview: 'Un synopsis de test.',
      posterUrl: 'https://image.tmdb.org/t/p/w500/affiche.jpg',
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

  test('posterUrl vaut null si le film n\'a pas d\'affiche', async () => {
    const sansAffiche = {
      results: [{ ...REPONSE.results[0], poster_path: null }],
    };
    const fetchFn = fauxFetch(sansAffiche);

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