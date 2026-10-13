import Database from 'better-sqlite3';

export function createDatabase(chemin = ':memory:') {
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

export function saveMovie(db, film) {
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

export function getMovieByPath(db, filePath) {
    const film = db.prepare('SELECT * FROM movies WHERE filePath = ?').get(filePath);
    return film ?? null;
}

export function listMovies(db) {
    return db.prepare('SELECT * FROM movies ORDER BY id').all();
}