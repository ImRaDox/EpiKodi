import type { Movie } from '../types.ts';

export function aReprendre(movies: Movie[]): Movie[] {
    return movies
        .filter((movie) => movie.progress !== null)
        .sort((a, b) => (b.progress?.updatedAt ?? '').localeCompare(a.progress?.updatedAt ?? ''));
}
