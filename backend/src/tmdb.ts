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

// TMDB renvoie souvent plusieurs films pour une recherche (« Fallen Angels » 1995 :
// le film de Wong Kar-wai, mais aussi des fiches presque vides qui portent le même nom).
// 1. On garde d'abord les films SORTIS l'année du fichier. Le paramètre `year` de TMDB
//    accepte aussi les ressorties : « Titane » 2021 renvoyait Pacific Rim (2013),
//    ressorti en 2021. Si aucun film n'est sorti cette année-là, on garde tous les résultats.
// 2. Parmi eux, on prend celui qui a le plus de votes : c'est presque toujours le film connu.
//    À égalité, on garde l'ordre de TMDB (le premier gagne).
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
    // L'affiche dans la langue d'origine si on la trouve, sinon l'affiche française de la recherche.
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

// Les acteurs principaux d'un film : les MAX_ACTEURS premiers du générique
// (le champ `order` de TMDB), avec leur rôle et leur photo.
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
