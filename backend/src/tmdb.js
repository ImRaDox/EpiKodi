export async function searchMovie(title, year, { fetchFn = fetch, token = process.env.TMDB_TOKEN } = {}) {

    if (!token) {
		throw new Error('TMDB_TOKEN manquant : vérifie ton fichier .env');
	}

    const url = new URL('https://api.themoviedb.org/3/search/movie');

    url.searchParams.set('query', title);
    url.searchParams.set('language', 'fr-FR');

    if (year) {
        url.searchParams.set('year', year);
    }

    const reponse = await fetchFn(url, {
        headers: { Authorization: `Bearer ${token}` }
    });

	if (!reponse.ok) {
		throw new Error(`TMDB a répondu avec le code ${reponse.status}`);
	}
    
    const data = await reponse.json();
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