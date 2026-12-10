import Fastify, { type FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { getCastByMovieId, getMovieById, getProgress, isFavorite, listMovies, saveProgress, setFavorite, type Movie } from './database.ts';
import { appliquerRegles, marquerVu } from './progress.ts';
import { syncLibrary, type SyncSummary } from './sync.ts';
import fastifyStatic from '@fastify/static';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { srtVersVtt, trouverSrt } from './subtitles.ts';

export type SyncFn = (db: Database.Database, dossier: string) => Promise<SyncSummary>;

function publicProgress(db: Database.Database, movieId: number) {
    const sauvegarde = getProgress(db, movieId);
    return {
        watched: sauvegarde?.watched ?? false,
        progress: sauvegarde && sauvegarde.position > 0
            ? { position: sauvegarde.position, duration: sauvegarde.duration, updatedAt: sauvegarde.updatedAt }
            : null,
    };
}

async function toPublicMovie(db: Database.Database, { filePath, ...movie }: Movie) {
    const srt = await trouverSrt(filePath);
    return {
        ...movie,
        playableInBrowser: filePath.toLowerCase().endsWith('.mp4'),
        hasSubtitles: srt !== null,
        ...publicProgress(db, movie.id),
        favorite: isFavorite(db, movie.id),
    };
}

function estUnNombrePositif(valeur: unknown): valeur is number {
    return typeof valeur === 'number' && Number.isFinite(valeur) && valeur >= 0;
}

export function buildApp(db: Database.Database,
    { mediaDir = null, syncFn = syncLibrary, siteDir = null }: { mediaDir?: string | null; syncFn?: SyncFn; siteDir?: string | null } = {}): FastifyInstance {

    const app = Fastify();
    app.register(fastifyStatic, siteDir ? { root: siteDir } : { root: '/', serve: false });
    
    let syncEnCours = false;

    app.post('/api/sync', async (request, reply) => {
        if (mediaDir === null) {
            return reply.status(500).send({ error: "MEDIA_DIR n'est pas configuré" });
        }
        if (syncEnCours) {
            return reply.status(409).send({ error: 'Synchronisation déjà en cours' });
        }
        try {
            syncEnCours = true;
            return await syncFn(db, mediaDir);
        } catch (error) {
            console.error(error);
            return reply.status(500).send({ error: 'La synchronisation a échoué' });
        } finally {
            syncEnCours = false;
        }
    });

    app.get('/api/movies', async () => {
        return Promise.all(listMovies(db).map((film) => toPublicMovie(db, film)));
    });

    app.get<{ Params: { id: string } }>('/api/movies/:id', async (request, reply) => {
        const id = Number(request.params.id);

        if (!Number.isInteger(id)) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }

        const film = getMovieById(db, id);
        if (film === null) {
            return reply.status(404).send({ error: 'Film introuvable' });
        }

        return toPublicMovie(db, film);
    });

    app.get<{ Params: { id: string } }>('/api/movies/:id/stream', async (request, reply) => {
        const id = Number(request.params.id);

        if (!Number.isInteger(id)) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }

        const film = getMovieById(db, id);
        if (film === null) {
            return reply.status(404).send({ error: 'Film introuvable' });
        }

        try {
            const stats = await stat(film.filePath);
            if (!stats.isFile()) {
                return reply.status(404).send({ error: 'Fichier introuvable' });
            }
        } catch {
            return reply.status(404).send({ error: 'Fichier introuvable' });
        }

        return reply.sendFile(basename(film.filePath), dirname(film.filePath), {
            etag: false,
            lastModified: false,
            cacheControl: false,
        });
    });

    app.get<{ Params: { id: string } }>('/api/movies/:id/cast', async (request, reply) => {
        const id = Number(request.params.id);

        if (!Number.isInteger(id)) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }

        if (getMovieById(db, id) === null) {
            return reply.status(404).send({ error: 'Film introuvable' });
        }

        return getCastByMovieId(db, id);
    });

    app.put<{ Params: { id: string }; Body: { position?: unknown; duration?: unknown } }>(
        '/api/movies/:id/progress',
        async (request, reply) => {
            const id = Number(request.params.id);

            if (!Number.isInteger(id)) {
                return reply.status(400).send({ error: 'Identifiant invalide' });
            }

            if (getMovieById(db, id) === null) {
                return reply.status(404).send({ error: 'Film introuvable' });
            }

            const { position, duration } = request.body ?? {};
            if (!estUnNombrePositif(position) || !estUnNombrePositif(duration)) {
                return reply.status(400).send({ error: 'position et duration doivent être des nombres de secondes' });
            }

            const dejaVu = getProgress(db, id)?.watched ?? false;
            const regles = appliquerRegles(position, duration, dejaVu);
            saveProgress(db, id, { position: regles.position, duration, watched: regles.watched });

            return publicProgress(db, id);
        },
    );

    app.put<{ Params: { id: string }; Body: { watched?: unknown } }>(
        '/api/movies/:id/watched',
        async (request, reply) => {
            const id = Number(request.params.id);

            if (!Number.isInteger(id)) {
                return reply.status(400).send({ error: 'Identifiant invalide' });
            }

            if (getMovieById(db, id) === null) {
                return reply.status(404).send({ error: 'Film introuvable' });
            }

            const { watched } = request.body ?? {};
            if (typeof watched !== 'boolean') {
                return reply.status(400).send({ error: 'watched doit valoir true ou false' });
            }

            saveProgress(db, id, marquerVu(getProgress(db, id), watched));

            return publicProgress(db, id);
        },
    );

    app.put<{ Params: { id: string }; Body: { favorite?: unknown } }>(
        '/api/movies/:id/favorite',
        async (request, reply) => {
            const id = Number(request.params.id);

            if (!Number.isInteger(id)) {
                return reply.status(400).send({ error: 'Identifiant invalide' });
            }

            if (getMovieById(db, id) === null) {
                return reply.status(404).send({ error: 'Film introuvable' });
            }

            const { favorite } = request.body ?? {};
            if (typeof favorite !== 'boolean') {
                return reply.status(400).send({ error: 'favorite doit valoir true ou false' });
            }

            setFavorite(db, id, favorite);

            return { favorite: isFavorite(db, id) };
        },
    );

    app.get<{ Params: { id: string } }>('/api/movies/:id/subtitles', async (request, reply) => {
        const id = Number(request.params.id);
        
        if (!Number.isInteger(id)) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }
        const film = getMovieById(db, id);
        if (film === null) {
            return reply.status(404).send({ error: 'Film introuvable' });
        }
        const srt = await trouverSrt(film.filePath);
        if (srt === null) {
            return reply.status(404).send({ error: 'Pas de sous-titres' });
        }
        const texte = await readFile(srt, 'utf8');
        return reply.type('text/vtt; charset=utf-8').send(srtVersVtt(texte));
    });
    return app;
}