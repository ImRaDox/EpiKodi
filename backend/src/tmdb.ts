export type TmdbMovie = {
    id: number;
    title: string;
    overview: string;
    posterUrl: string | null;
    releaseDate: string;
    rating: number;
};

// pour les tests
export type FetchFn = (
    url: URL,
    init: { headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

type TmdbResult = {
    id: number;
    title: string;
    overview: string;
    poster_path: string | null;
    release_date: string;
    vote_average: number;
    vote_count?: number;
    original_language?: string;
};

function choisirFilm(resultats: TmdbResult[], year: number | null): TmdbResult | null {
    const sortisCetteAnnee = resultats.filter((film) => film.release_date?.startsWith(String(year)));
    const candidats = year !== null && sortisCetteAnnee.length > 0 ? sortisCetteAnnee : resultats;

    let meilleur: TmdbResult | null = null;
    for (const film of candidats) {
        if (meilleur === null || (film.vote_count ?? 0) > (meilleur.vote_count ?? 0)) {
            meilleur = film;
        }
    }
    return meilleur;
}

export async function searchMovie(
    title: string,
    year: number | null,
    // fetchFn et token : pour les tests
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
    const film = choisirFilm(data.results, year);

    if (!film) {
        return null;
    }
    const afficheOriginale = await originalPoster(film, token, fetchFn);
    return {
        id: film.id,
        title: film.title,
        overview: film.overview,
        posterUrl: afficheOriginale ?? (film.poster_path ? `https://image.tmdb.org/t/p/w500${film.poster_path}` : null),
        releaseDate: film.release_date,
        rating: film.vote_average,
    };
}

async function originalPoster(film: TmdbResult, token: string, fetchFn: FetchFn): Promise<string | null> {
    if (film.original_language === 'fr' || !film.original_language) {
        return null;
    }

    try {
        const url = new URL(`https://api.themoviedb.org/3/movie/${film.id}`);
        url.searchParams.set('language', film.original_language);

        const response = await fetchFn(url, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json() as TmdbResult;
        return data.poster_path ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : null;
    } catch {
        return null;
    }
}

export type CastMember = {
    name: string;
    character: string | null;
    photoUrl: string | null;
};

type TmdbCredit = {
    name: string;
    character?: string | null;
    profile_path: string | null;
    order?: number;
};

const MAX_ACTEURS = 10;

export async function getCast(
    tmdbId: number,
    // fetchFn et token : pour les tests
    { fetchFn = fetch, token = process.env.TMDB_TOKEN }: { fetchFn?: FetchFn; token?: string } = {},
): Promise<CastMember[]> {
    if (!token) {
        throw new Error('TMDB_TOKEN manquant : vérifie ton fichier .env');
    }

    const url = new URL(`https://api.themoviedb.org/3/movie/${tmdbId}/credits`);
    url.searchParams.set('language', 'fr-FR');

    const reponse = await fetchFn(url, {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (!reponse.ok) {
        throw new Error(`TMDB a répondu avec le code ${reponse.status}`);
    }

    const data = await reponse.json() as { cast?: TmdbCredit[] };
    const acteurs = [...(data.cast ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return acteurs.slice(0, MAX_ACTEURS).map((acteur) => ({
        name: acteur.name,
        character: acteur.character || null,
        photoUrl: acteur.profile_path ? `https://image.tmdb.org/t/p/w185${acteur.profile_path}` : null,
    }));
}
