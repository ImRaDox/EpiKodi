import Fastify, { type FastifyInstance } from 'fastify';
import type Database from 'better-sqlite3';
import { compterFilms, getCastByMovieId, getMovieById, getProgress, getSetting, isFavorite, listMovies, saveProgress, saveSetting, setFavorite, supprimerFilmsCaches, type Movie } from './database.ts';
import { cheminServeur, racine } from './dossier.ts';
import { AucunDossier, creerSynchro, DejaEnCours, INTERVALLES, lireIntervalle, type SyncFn, type Synchro } from './synchro.ts';
import { appliquerRegles, marquerVu } from './progress.ts';
import fastifyStatic from '@fastify/static';
import { readFile, stat } from 'node:fs/promises';
import path, { basename, dirname } from 'node:path';
import { srtVersVtt, trouverSrt } from './subtitles.ts';
import { listerMorceaux, lirePochette } from './musique.ts';

export type { SyncFn };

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
    synchro?: Synchro;
    siteDir?: string | null;
};

export function buildApp(db: Database.Database,
    { mediaRoot = null, hostRoot = '', syncFn, synchro, siteDir = null }: AppOptions = {}): FastifyInstance {

    const synchronisation = synchro ?? creerSynchro(db, { mediaRoot, hostRoot, syncFn });

    function cheminFichier(filePath: string): string {
        const dossier = racine(db, mediaRoot);
        return dossier === null ? filePath : path.resolve(cheminServeur(hostRoot, dossier), filePath);
    }

    function dossierMusiques(): string | null {
        const dossier = racine(db, mediaRoot);
        return dossier === null ? null : path.join(cheminServeur(hostRoot, dossier), 'musiques');
    }

    async function reglages() {
        const dossier = racine(db, mediaRoot);
        return {
            mediaRoot: dossier,
            found: dossier !== null && (await estUnDossier(path.join(cheminServeur(hostRoot, dossier), 'films'))),
            syncInterval: lireIntervalle(db),
        };
    }

    const app = Fastify();
    app.register(fastifyStatic, siteDir ? { root: siteDir } : { root: '/', serve: false });
    
    app.post('/api/sync', async (request, reply) => {
        try {
            return await synchronisation.lancer();
        } catch (error) {
            if (error instanceof AucunDossier) {
                return reply.status(500).send({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
            }
            if (error instanceof DejaEnCours) {
                return reply.status(409).send({ error: 'Synchronisation déjà en cours' });
            }
            console.error(error);
            return reply.status(500).send({ error: 'La synchronisation a échoué' });
        }
    });

    app.get('/api/library', async () => {
        const { presents, caches } = compterFilms(db);
        return { movies: presents, hidden: caches, lastSyncAt: getSetting(db, 'lastSyncAt') };
    });

    app.delete('/api/library/hidden', async () => {
        return { deleted: supprimerFilmsCaches(db) };
    });

    app.put<{ Body: { hours?: unknown } }>('/api/settings/sync-interval', async (request, reply) => {
        const { hours } = request.body ?? {};
        if (typeof hours !== 'number' || !INTERVALLES.includes(hours)) {
            return reply.status(400).send({ error: `hours doit valoir ${INTERVALLES.join(', ')}` });
        }
        saveSetting(db, 'syncInterval', String(hours));
        return reglages();
    });

    app.get('/api/settings', async () => reglages());

    app.put<{ Body: { mediaRoot?: unknown } }>('/api/settings', async (request, reply) => {
        const { mediaRoot: saisie } = request.body ?? {};
        if (typeof saisie !== 'string' || !saisie.trim().startsWith('/')) {
            return reply.status(400).send({ error: 'Le chemin doit commencer par /' });
        }
        const dossier = path.resolve('/', saisie.trim());

        if (!(await estUnDossier(cheminServeur(hostRoot, dossier)))) {
            return reply.status(400).send({ error: 'Dossier introuvable' });
        }
        if (!(await estUnDossier(path.join(cheminServeur(hostRoot, dossier), 'films')))) {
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

    app.get('/api/musiques', async (request, reply) => {
        const dossier = dossierMusiques();
        if (dossier === null) {
            return reply.status(500).send({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
        }
        try {
            const morceaux = await listerMorceaux(dossier);
            return morceaux.map(({ chemin, ...reste }) => reste);
        }
        catch (error) {
            return []
        }
    });

    app.get<{ Params: { id: string } }>('/api/musiques/:id/stream', async (request, reply) => {
        if (isNaN(Number(request.params.id))) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }
        const dossier = dossierMusiques();
        if (dossier === null) {
            return reply.status(500).send({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
        }
        const morceaux = await listerMorceaux(dossier);
        const morceau = morceaux.find((m) => m.id === Number(request.params.id));
        if (!morceau) {
            return reply.status(404).send({ error: 'Morceau introuvable'});
        }
        return reply.sendFile(basename(morceau.chemin), dirname(morceau.chemin), {
            etag: false,
            lastModified: false,
            cacheControl: false, });
        });
    
    app.get<{ Params: { id: string } }>('/api/musiques/:id/cover', async (request, reply) => {
        if (isNaN(Number(request.params.id))) {
            return reply.status(400).send({ error: 'Identifiant invalide' });
        }
        const dossier = dossierMusiques();
        if (dossier === null) {
            return reply.status(500).send({ error: 'Aucun dossier EpiKodi choisi (voir Paramètres)' });
        }
        const morceaux = await listerMorceaux(dossier);
        const morceau = morceaux.find((m) => m.id === Number(request.params.id));
        if (!morceau) {
            return reply.status(404).send({ error: 'Morceau introuvable'});
        }
        const pochette = await lirePochette(morceau.chemin);
        if (!pochette) {
            return reply.status(404).send({ error: 'Pas de pochette' });
        }
        return reply.type(pochette.format).send(Buffer.from(pochette.data));
    });
    return app;
}