import { scanDirectory } from './scanner.ts';
import { parseFilename } from './parser.ts';
import { getCast, searchMovie, type CastMember, type TmdbMovie } from './tmdb.ts';
import { getCastByMovieId, getMovieByPath, saveCast, saveMovie } from './database.ts';
import type Database from 'better-sqlite3';

export type SyncOptions = {
    // pour les tests
    scanFn?: (dossier: string) => Promise<string[]>;
    // pour les tests
    searchFn?: (title: string, year: number | null) => Promise<TmdbMovie | null>;
    // pour les tests
    castFn?: (tmdbId: number) => Promise<CastMember[]>;
};

export type SyncSummary = { identified: number; unidentified: number; skipped: number; failed: number };

// Va chercher le casting sur TMDB et l'enregistre. Si TMDB plante, le film reste
// dans la bibliothèque sans casting : il sera retenté à la prochaine synchronisation.
async function enregistrerCasting(
    db: Database.Database,
    movieId: number,
    tmdbId: number,
    castFn: (tmdbId: number) => Promise<CastMember[]>,
): Promise<void> {
    try {
        saveCast(db, movieId, await castFn(tmdbId));
    } catch {
        // pas de casting pour l'instant
    }
}

export async function syncLibrary(
    db: Database.Database,
    dossier: string,
    { scanFn = scanDirectory, searchFn = searchMovie, castFn = getCast }: SyncOptions = {},
): Promise<SyncSummary> {
    const resume: SyncSummary = { identified: 0, unidentified: 0, skipped: 0, failed: 0 };
    const chemins = await scanFn(dossier);

    for (const filePath of chemins) {
        const existingMovie = getMovieByPath(db, filePath);
        if (existingMovie) {
            // Film déjà connu mais sans casting (synchronisé avant l'ajout du casting,
            // ou TMDB avait planté) : on complète seulement le casting.
            if (existingMovie.tmdbId !== null && getCastByMovieId(db, existingMovie.id).length === 0) {
                await enregistrerCasting(db, existingMovie.id, existingMovie.tmdbId, castFn);
            }
            resume.skipped++;
            continue;
        }

        const { title, year } = parseFilename(filePath);

        let film;
        try {
            film = await searchFn(title, year);
        } catch {
            resume.failed++;
            continue;
        }

        if (film === null) {
            saveMovie(db, { filePath, parsedTitle: title, parsedYear: year });
            resume.unidentified++;
        } else {
            saveMovie(db, {
                filePath,
                parsedTitle: title,
                parsedYear: year,
                tmdbId: film.id,
                title: film.title,
                overview: film.overview,
                posterUrl: film.posterUrl,
                releaseDate: film.releaseDate,
                rating: film.rating,
            });
            const enregistre = getMovieByPath(db, filePath);
            if (enregistre) {
                await enregistrerCasting(db, enregistre.id, film.id, castFn);
            }
            resume.identified++;
        }
    }

    return resume;
}