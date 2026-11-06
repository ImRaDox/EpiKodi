import Fastify, { type FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { getMovieById, listMovies, type Movie } from './database.ts';
import { syncLibrary, type SyncSummary } from './sync.ts';
import fastifyStatic from '@fastify/static';
import { stat } from 'node:fs/promises';
import { basename, dirname } from 'node:path';

export type SyncFn = (db: Database.Database, dossier: string) => Promise<SyncSummary>;

function toPublicMovie({ filePath, ...movie }: Movie) {
    return { ...movie, playableInBrowser: filePath.toLowerCase().endsWith('.mp4') };
}

export function buildApp(db: Database.Database,
    { mediaDir = null, syncFn = syncLibrary }: { mediaDir?: string | null; syncFn?: SyncFn } = {}): FastifyInstance {

    const app = Fastify();
    app.register(fastifyStatic, { root: '/', serve: false });
    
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
        return listMovies(db).map(toPublicMovie);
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

        return toPublicMovie(film);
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

        return reply.sendFile(basename(film.filePath), dirname(film.filePath));
    });

    return app;
}