import type { Movie } from '../types.ts';

// TMDB d'abord, sinon ce qu'on a deviné depuis le nom du fichier
export function displayTitle(movie: Movie): string | null {
    return movie.title ?? movie.parsedTitle;
}

export function displayYear(movie: Movie): string | null {
    const year = movie.releaseDate?.slice(0, 4) ?? movie.parsedYear;
    return year === null ? null : String(year);
}
