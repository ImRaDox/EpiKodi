import Fastify, { type FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { getCastByMovieId, getMovieById, getProgress, getSetting, isFavorite, listMovies, saveProgress, saveSetting, setFavorite, type Movie } from './database.ts';
import { appliquerRegles, marquerVu } from './progress.ts';
import { syncLibrary, type SyncSummary } from './sync.ts';
import fastifyStatic from '@fastify/static';
import { readFile, stat } from 'node:fs/promises';
import path, { basename, dirname } from 'node:path';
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

async function toPublicMovie(db: Database.Database, { filePath, ...movie }: Movie, cheminFichier: (filePath: string) => string) {
    const srt = await trouverSrt(cheminFichier(filePath));
    return {
        ...movie,
        playableInBrowser: filePath.toLowerCase().endsWith('.mp4'),
        hasSubtitles: srt !== null,
        ...publicProgress(db, movie.id),
        favorite: isFavorite(db, movie.id),
    };
}

async function estUnDossier(chemin: string): Promise<boolean> {
    try {
        return (await stat(chemin)).isDirectory();
    } catch {
        return false;
    }
}

function estUnNombrePositif(valeur: unknown): valeur is number {
    return typeof valeur === 'number' && Number.isFinite(valeur) && valeur >= 0;
}

export type AppOptions = {
    mediaRoot?: string | null;
    hostRoot?: string;
    syncFn?: SyncFn;
    siteDir?: string | null;
};

export function buildApp(db: Database.Database,
    { mediaRoot = null, hostRoot = '', syncFn = syncLibrary, siteDir = null }: AppOptions = {}): FastifyInstance {

    // Le dossier EpiKodi : celui choisi dans le site, sinon celui du .env (MEDIA_ROOT).
    function racine(): string | null {
        return getSetting(db, 'mediaRoot') ?? mediaRoot;
    }

    // Un chemin du Mac, tel que le serveur le voit. Dans Docker, les disques du Mac
    // sont montés sous hostRoot (/hote) ; en dehors, hostRoot est vide et rien ne change.
    // path.resolve enlève les « .. » : on ne peut pas sortir de hostRoot.
    function cheminServeur(cheminMac: string): string {
        return path.join(hostRoot, path.resolve('/', cheminMac));
    }

    // Les films sont enregistrés avec leur chemin à partir du dossier EpiKodi (films/…).
    function cheminFichier(filePath: string): string {
        const dossier = racine();
        return dossier === null ? filePath : path.resolve(cheminServeur(dossier), filePath);
    }

    async function reglages() {
        const dossier = racine();
        return {
            mediaRoot: dossier,
            found: dossier !== null && (await estUnDossier(path.join(cheminServeur(dossier), 'films'))),
        };
    }

    const app = Fastify();
    app.register(fastifyStatic, siteDir ? { root: siteDir } : { root: '/', serve: false });
    
    let syncEnCours = false;

    app.post('/api/sync', async (request, reply) => {
        const dossier = racine();
        if (dossier === null) {
            return reply.status(500).send({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
        }
        if (syncEnCours) {
            return reply.status(409).send({ error: 'Synchronisation déjà en cours' });
        }
        try {
            syncEnCours = true;
            return await syncFn(db, cheminServeur(dossier));
        } catch (error) {
            console.error(error);
            return reply.status(500).send({ error: 'La synchronisation a échoué' });
        } finally {
            syncEnCours = false;
        }
    });

    app.get('/api/settings', async () => reglages());

    app.put<{ Body: { mediaRoot?: unknown } }>('/api/settings', async (request, reply) => {
        const { mediaRoot: saisie } = request.body ?? {};
        if (typeof saisie !== 'string' || !saisie.trim().startsWith('/')) {
            return reply.status(400).send({ error: 'Le chemin doit commencer par /' });
        }
        const dossier = path.resolve('/', saisie.trim());

        if (!(await estUnDossier(cheminServeur(dossier)))) {
            return reply.status(400).send({ error: 'Dossier introuvable' });
        }
        if (!(await estUnDossier(path.join(cheminServeur(dossier), 'films')))) {
            return reply.status(400).send({ error: 'Ce dossier ne contient pas de sous-dossier « films »' });
        }

        saveSetting(db, 'mediaRoot', dossier);
        return reglages();
    });

    app.get('/api/movies', async () => {
        return Promise.all(listMovies(db).map((film) => toPublicMovie(db, film, cheminFichier)));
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

        return toPublicMovie(db, film, cheminFichier);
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

        const fichier = cheminFichier(film.filePath);
        try {
            const stats = await stat(fichier);
            if (!stats.isFile()) {
                return reply.status(404).send({ error: 'Fichier introuvable' });
            }
        } catch {
            return reply.status(404).send({ error: 'Fichier introuvable' });
        }

        return reply.sendFile(basename(fichier), dirname(fichier), {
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
        const srt = await trouverSrt(cheminFichier(film.filePath));
        if (srt === null) {
            return reply.status(404).send({ error: 'Pas de sous-titres' });
        }
        const texte = await readFile(srt, 'utf8');
        return reply.type('text/vtt; charset=utf-8').send(srtVersVtt(texte));
    });
    return app;
}