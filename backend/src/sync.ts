import { scanDirectory } from './scanner.ts';
import { parseFilename } from './parser.ts';
import { searchMovie, type TmdbMovie } from './tmdb.ts';
import { getMovieByPath, saveMovie } from './database.ts';
import type Database from 'better-sqlite3';

export type SyncOptions = {
    // pour les tests
    scanFn?: (dossier: string) => Promise<string[]>;
    // pour les tests
    searchFn?: (title: string, year: number | null) => Promise<TmdbMovie | null>;
};

export type SyncSummary = { identified: number; unidentified: number; skipped: number; failed: number };

export async function syncLibrary(
    db: Database.Database,
    dossier: string,
    { scanFn = scanDirectory, searchFn = searchMovie }: SyncOptions = {},
): Promise<SyncSummary> {
    const resume: SyncSummary = { identified: 0, unidentified: 0, skipped: 0, failed: 0 };
    const chemins = await scanFn(dossier);

    for (const filePath of chemins) {
        const existingMovie = getMovieByPath(db, filePath);
        if (existingMovie) {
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
            resume.identified++;
        }
    }

    return resume;
}