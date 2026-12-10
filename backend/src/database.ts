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
        rating REAL,
        present INTEGER NOT NULL DEFAULT 1
    )`);
    // Une base créée avant la colonne `present` la reçoit ici.
    const colonnes = db.prepare('PRAGMA table_info(movies)').all() as { name: string }[];
    if (!colonnes.some((colonne) => colonne.name === 'present')) {
        db.exec('ALTER TABLE movies ADD COLUMN present INTEGER NOT NULL DEFAULT 1');
    }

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

    // La reprise de lecture : au plus une ligne par film (movieId est la clé), créée la
    // première fois qu'on le regarde dans le site. Une table à part, pour que la
    // synchronisation, qui réécrit les infos des films, n'efface jamais la progression.
    db.exec(`CREATE TABLE IF NOT EXISTS progress (
        movieId INTEGER PRIMARY KEY REFERENCES movies(id) ON DELETE CASCADE,
        position REAL NOT NULL,
        duration REAL NOT NULL,
        watched INTEGER NOT NULL,
        updatedAt TEXT NOT NULL
    )`);

    // Les favoris : une ligne par film mis en favori. Une table à part, comme la progression,
    // pour que la synchronisation ne puisse pas les effacer.
    // Les réglages choisis dans le site (le dossier EpiKodi), sous forme clé / valeur.
    db.exec(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )`);

    db.exec(`CREATE TABLE IF NOT EXISTS favorites (
        movieId INTEGER PRIMARY KEY REFERENCES movies(id) ON DELETE CASCADE,
        addedAt TEXT NOT NULL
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
            rating = excluded.rating,
            present = 1
    `).run(donnees);
}

const COLONNES = 'id, filePath, parsedTitle, parsedYear, tmdbId, title, overview, posterUrl, releaseDate, rating';

export function getMovieByPath(db: Database.Database, filePath: string): Movie | null {
    const film = db.prepare(`SELECT ${COLONNES} FROM movies WHERE filePath = ?`).get(filePath) as Movie | undefined;
    return film ?? null;
}

export function getMovieById(db: Database.Database, id: number): Movie | null {
    const film = db.prepare(`SELECT ${COLONNES} FROM movies WHERE id = ?`).get(id) as Movie | undefined;
    return film ?? null;
}

// Seulement les films présents dans le dossier : ceux qui n'y sont plus sont cachés, pas supprimés.
export function listMovies(db: Database.Database): Movie[] {
    return db.prepare(`SELECT ${COLONNES} FROM movies WHERE present = 1 ORDER BY id`).all() as Movie[];
}

// Après un scan : les films trouvés sont présents, tous les autres sont cachés.
// Leur progression, leur statut « vu » et leurs favoris restent en base : s'ils reviennent, tout revient.
export function marquerPresents(db: Database.Database, chemins: string[]): void {
    const toutCacher = db.prepare('UPDATE movies SET present = 0');
    const montrer = db.prepare('UPDATE movies SET present = 1 WHERE filePath = ?');
    db.transaction(() => {
        toutCacher.run();
        for (const chemin of chemins) {
            montrer.run(chemin);
        }
    })();
}

// Le nombre de films affichés (présents dans le dossier) et cachés (qui n'y sont plus).
export function compterFilms(db: Database.Database): { presents: number; caches: number } {
    const ligne = db.prepare('SELECT SUM(present = 1) AS presents, SUM(present = 0) AS caches FROM movies').get() as
        { presents: number | null; caches: number | null };
    return { presents: ligne.presents ?? 0, caches: ligne.caches ?? 0 };
}

// Supprime pour de bon les films cachés. Leur casting, leur progression et leurs favoris
// partent avec eux (ON DELETE CASCADE). Renvoie le nombre de films supprimés.
export function supprimerFilmsCaches(db: Database.Database): number {
    return db.prepare('DELETE FROM movies WHERE present = 0').run().changes;
}

export function getSetting(db: Database.Database, key: string): string | null {
    const ligne = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
    return ligne?.value ?? null;
}

export function saveSetting(db: Database.Database, key: string, value: string): void {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .run(key, value);
}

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

export type SavedProgress = {
    position: number;
    duration: number;
    watched: boolean;
};

// updatedAt : date du dernier enregistrement (texte ISO), pour la ligne « Reprendre la lecture ».
export function getProgress(db: Database.Database, movieId: number): (SavedProgress & { updatedAt: string }) | null {
    const ligne = db.prepare('SELECT position, duration, watched, updatedAt FROM progress WHERE movieId = ?').get(movieId) as
        | { position: number; duration: number; watched: number; updatedAt: string }
        | undefined;
    if (ligne === undefined) {
        return null;
    }
    return { position: ligne.position, duration: ligne.duration, watched: ligne.watched === 1, updatedAt: ligne.updatedAt };
}

export function saveProgress(db: Database.Database, movieId: number, progression: SavedProgress): void {
    db.prepare(`
        INSERT INTO progress (movieId, position, duration, watched, updatedAt)
        VALUES (@movieId, @position, @duration, @watched, @updatedAt)
        ON CONFLICT(movieId) DO UPDATE SET
            position = excluded.position,
            duration = excluded.duration,
            watched = excluded.watched,
            updatedAt = excluded.updatedAt
    `).run({
        movieId,
        position: progression.position,
        duration: progression.duration,
        watched: progression.watched ? 1 : 0,
        updatedAt: new Date().toISOString(),
    });
}

export function isFavorite(db: Database.Database, movieId: number): boolean {
    return db.prepare('SELECT 1 FROM favorites WHERE movieId = ?').get(movieId) !== undefined;
}

export function setFavorite(db: Database.Database, movieId: number, favorite: boolean): void {
    if (favorite) {
        db.prepare('INSERT OR IGNORE INTO favorites (movieId, addedAt) VALUES (?, ?)').run(movieId, new Date().toISOString());
    } else {
        db.prepare('DELETE FROM favorites WHERE movieId = ?').run(movieId);
    }
}
