import Database from 'better-sqlite3';

export type Movie = {
    id: number;
    filePath: string;
    parsedTitle: string | null;
    parsedYear: number | null;
    tmdbId: number | null;
    title: string | null;
    overview: string | null;
    posterUrl: string | null;
    releaseDate: string | null;
    rating: number | null;
};

// Ce qu'on fournit pour enregistrer : filePath, parsedTitle et parsedYear sont obligatoires,
// le reste est facultatif (le `?` rend une propriété facultative).
export type NewMovie = {
    filePath: string;
    parsedTitle: string | null;
    parsedYear: number | null;
    tmdbId?: number | null;
    title?: string | null;
    overview?: string | null;
    posterUrl?: string | null;
    releaseDate?: string | null;
    rating?: number | null;
};

export function createDatabase(chemin: string = ':memory:'): Database.Database {
    const db = new Database(chemin);
    db.exec(`CREATE TABLE IF NOT EXISTS movies (
        id INTEGER PRIMARY KEY,
        filePath TEXT NOT NULL UNIQUE,
        parsedTitle TEXT,
        parsedYear INTEGER,
        tmdbId INTEGER,
        title TEXT,
        overview TEXT,
        posterUrl TEXT,
        releaseDate TEXT,
        rating REAL
    )`);
    return db;
}

export function saveMovie(db: Database.Database, film: NewMovie): void {
    const donnees = {
        tmdbId: null,
        title: null,
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        ...film,
    };

    db.prepare(`
        INSERT INTO movies (filePath, parsedTitle, parsedYear, tmdbId, title, overview, posterUrl, releaseDate, rating)
        VALUES (@filePath, @parsedTitle, @parsedYear, @tmdbId, @title, @overview, @posterUrl, @releaseDate, @rating)
        ON CONFLICT(filePath) DO UPDATE SET
            parsedTitle = excluded.parsedTitle,
            parsedYear = excluded.parsedYear,
            tmdbId = excluded.tmdbId,
            title = excluded.title,
            overview = excluded.overview,
            posterUrl = excluded.posterUrl,
            releaseDate = excluded.releaseDate,
            rating = excluded.rating
    `).run(donnees);
}

export function getMovieByPath(db: Database.Database, filePath: string): Movie | null {
    const film = db.prepare('SELECT * FROM movies WHERE filePath = ?').get(filePath) as Movie | undefined;
    return film ?? null;
}

export function listMovies(db: Database.Database): Movie[] {
    return db.prepare('SELECT * FROM movies ORDER BY id').all() as Movie[];
}
