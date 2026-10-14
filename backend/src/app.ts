import Fastify, { type FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { getMovieById, listMovies, type Movie } from './database.ts';

function toPublicMovie({ filePath, ...movie }: Movie) {
    return movie;
}

export function buildApp(db: Database.Database): FastifyInstance {
    const app = Fastify();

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

    return app;
}