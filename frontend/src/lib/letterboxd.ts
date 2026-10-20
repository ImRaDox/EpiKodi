import type { Movie } from '../types.ts';
import { displayTitle } from './movie.ts';

const BASE_URL = 'https://letterboxd.com';

export function letterboxdUrl(movie: Movie): string {
    if (movie.tmdbId !== null) {
        return `${BASE_URL}/tmdb/${movie.tmdbId}/`;
    }
    
    const title = displayTitle(movie);
    if (!title) {
        return `${BASE_URL}/`;
    }

    return `${BASE_URL}/search/films/${encodeURIComponent(title)}/`;
}