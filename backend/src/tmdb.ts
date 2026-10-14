export type TmdbMovie = {
    id: number;
    title: string;
    overview: string;
    posterUrl: string | null;
    releaseDate: string;
    rating: number;
};

// Le strict nécessaire de fetch : le vrai fetch convient, et un faux fetch de test aussi.
export type FetchFn = (
    url: URL,
    init: { headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

// Un résultat tel que renvoyé par TMDB (seulement les champs utilisés).
type TmdbResult = {
    id: number;
    title: string;
    overview: string;
    poster_path: string | null;
    release_date: string;
    vote_average: number;
};

export async function searchMovie(
    title: string,
    year: number | null,
    { fetchFn = fetch, token = process.env.TMDB_TOKEN }: { fetchFn?: FetchFn; token?: string } = {},
): Promise<TmdbMovie | null> {

    if (!token) {
		throw new Error('TMDB_TOKEN manquant : vérifie ton fichier .env');
	}

    const url = new URL('https://api.themoviedb.org/3/search/movie');

    url.searchParams.set('query', title);
    url.searchParams.set('language', 'fr-FR');

    if (year) {
        url.searchParams.set('year', String(year));
    }

    const reponse = await fetchFn(url, {
        headers: { Authorization: `Bearer ${token}` }
    });

	if (!reponse.ok) {
		throw new Error(`TMDB a répondu avec le code ${reponse.status}`);
	}
    
    const data = await reponse.json() as { results: TmdbResult[] };
    const film = data.results[0];

    if (!film) {
        return null;
    }
    return {
        id: film.id,
        title: film.title,
        overview: film.overview,
        posterUrl: film.poster_path ? `https://image.tmdb.org/t/p/w500${film.poster_path}` : null,
        releaseDate: film.release_date,
        rating: film.vote_average,
    };
}