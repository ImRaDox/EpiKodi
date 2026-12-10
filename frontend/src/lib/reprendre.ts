import type { Movie } from '../types.ts';

// Les films commencés mais pas finis, le dernier regardé en premier.
export function aReprendre(movies: Movie[]): Movie[] {
    return movies
        .filter((movie) => movie.progress !== null)
        .sort((a, b) => (b.progress?.updatedAt ?? '').localeCompare(a.progress?.updatedAt ?? ''));
}
