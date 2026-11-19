import Database from 'better-sqlite3';
import type { CastMember } from './tmdb.ts';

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

    // Le casting : une ligne par acteur et par film (relation « un film, plusieurs acteurs »).
    // movieId pointe vers movies.id (clé étrangère) ; si un film est supprimé, son casting aussi.
    // La table ne s'appelle pas `cast` : CAST est un mot réservé du SQL.
    db.pragma('foreign_keys = ON');
    db.exec(`CREATE TABLE IF NOT EXISTS movie_cast (
        id INTEGER PRIMARY KEY,
        movieId INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        name TEXT NOT NULL,
        character TEXT,
        photoUrl TEXT
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS movie_cast_movieId ON movie_cast (movieId)');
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

export function getMovieById(db: Database.Database, id: number): Movie | null {
    const film = db.prepare('SELECT * FROM movies WHERE id = ?').get(id) as Movie | undefined;
    return film ?? null;
}

export function listMovies(db: Database.Database): Movie[] {
    return db.prepare('SELECT * FROM movies ORDER BY id').all() as Movie[];
}

// Remplace le casting d'un film par la liste donnée, dans cet ordre.
// Tout se fait dans une transaction : soit tout est enregistré, soit rien.
export function saveCast(db: Database.Database, movieId: number, acteurs: CastMember[]): void {
    const supprimer = db.prepare('DELETE FROM movie_cast WHERE movieId = ?');
    const ajouter = db.prepare(`
        INSERT INTO movie_cast (movieId, position, name, character, photoUrl)
        VALUES (@movieId, @position, @name, @character, @photoUrl)
    `);

    const enregistrer = db.transaction(() => {
        supprimer.run(movieId);
        acteurs.forEach((acteur, position) => {
            ajouter.run({ movieId, position, ...acteur });
        });
    });
    enregistrer();
}

export function getCastByMovieId(db: Database.Database, movieId: number): CastMember[] {
    return db.prepare(`
        SELECT name, character, photoUrl FROM movie_cast
        WHERE movieId = ?
        ORDER BY position
    `).all(movieId) as CastMember[];
}
