import type { Movie } from '../types.ts';

// Titre à afficher : celui de TMDB, sinon celui deviné depuis le nom du fichier.
export function displayTitle(movie: Movie): string | null {
    return movie.title ?? movie.parsedTitle;
}

// Année à afficher : celle de la date de sortie TMDB, sinon celle devinée
// depuis le nom du fichier. Toujours du texte, pour l'affichage.
export function displayYear(movie: Movie): string | null {
    const year = movie.releaseDate?.slice(0, 4) ?? movie.parsedYear;
    return year === null ? null : String(year);
}
