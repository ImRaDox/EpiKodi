import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Movie } from '../types.ts';
import { Lecteur } from './Lecteur.tsx';

// <Lecteur movie={movie} onClose={onClose} />
//   Le lecteur vidéo, en plein écran par-dessus tout le site.
//
//   Contenu :
//     - un dialogue (role="dialog") dont le nom accessible est le titre du film
//     - une balise <video> qui lit /api/movies/<id>/stream,
//       avec les contrôles du navigateur (lecture, pause, barre…) et qui démarre toute seule
//     - un bouton « Fermer »
//     - si le film a des sous-titres (hasSubtitles), une piste <track> dans la <video> :
//         kind="subtitles", src="/api/movies/<id>/subtitles", label="Sous-titres",
//         et l'attribut default (les sous-titres sont affichés dès le début)
//       Pas de langue : le .srt peut être en français ou en anglais. Le menu du navigateur
//       propose juste « Sous-titres » ou « Désactivé ».
//       sans sous-titres : pas de <track> du tout (sinon le navigateur proposerait
//       une piste qui ne marche pas)
//
//   Fermeture, qui appelle onClose :
//     - le bouton « Fermer »
//     - la touche Échap

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 12,
        parsedTitle: 'Chungking Express',
        parsedYear: 1994,
        tmdbId: 11104,
        title: 'Chungking Express',
        overview: null,
        posterUrl: null,
        releaseDate: '1994-07-14',
        rating: 7.9,
        playableInBrowser: true,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
        ...overrides,
    };
}

// <video> n'a pas de rôle accessible : on la retrouve directement dans la page.
function laVideo(): HTMLVideoElement {
    const video = document.querySelector('video');
    if (video === null) {
        throw new Error('Aucune balise <video> dans la page');
    }
    return video;
}

describe('Lecteur : contenu', () => {
    test('est un dialogue nommé d\'après le titre du film', () => {
        render(<Lecteur movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('dialog', { name: 'Chungking Express' })).toBeInTheDocument();
    });

    test('la vidéo lit le fichier du film grâce à son id', () => {
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} />);

        expect(laVideo()).toHaveAttribute('src', '/api/movies/12/stream');
    });

    test('la vidéo a les contrôles du navigateur et démarre toute seule', () => {
        render(<Lecteur movie={makeMovie()} onClose={vi.fn()} />);

        expect(laVideo()).toHaveAttribute('controls');
        expect(laVideo()).toHaveAttribute('autoplay');
    });
});

describe('Lecteur : fermeture', () => {
    test('le bouton « Fermer » appelle onClose', () => {
        const onClose = vi.fn();
        render(<Lecteur movie={makeMovie()} onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('la touche Échap appelle onClose', () => {
        const onClose = vi.fn();
        render(<Lecteur movie={makeMovie()} onClose={onClose} />);

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('une autre touche ne ferme pas le lecteur', () => {
        const onClose = vi.fn();
        render(<Lecteur movie={makeMovie()} onClose={onClose} />);

        fireEvent.keyDown(document, { key: ' ' });

        expect(onClose).not.toHaveBeenCalled();
    });
});

describe('Lecteur : sous-titres', () => {
    function laPiste() {
        return document.querySelector('video track');
    }

    test('ajoute une piste de sous-titres quand le film en a', () => {
        render(<Lecteur movie={makeMovie({ id: 12, hasSubtitles: true })} onClose={vi.fn()} />);

        const piste = laPiste();
        expect(piste).not.toBeNull();
        expect(piste).toHaveAttribute('kind', 'subtitles');
        expect(piste).toHaveAttribute('src', '/api/movies/12/subtitles');
    });

    test('la piste s\'appelle « Sous-titres » et est activée dès le début', () => {
        render(<Lecteur movie={makeMovie({ hasSubtitles: true })} onClose={vi.fn()} />);

        const piste = laPiste();
        expect(piste).toHaveAttribute('label', 'Sous-titres');
        expect(piste).toHaveAttribute('default');
    });

    test('n\'ajoute aucune piste quand le film n\'a pas de sous-titres', () => {
        render(<Lecteur movie={makeMovie({ hasSubtitles: false })} onClose={vi.fn()} />);

        expect(laPiste()).toBeNull();
    });
});

// La reprise de lecture
//   <Lecteur movie={movie} startAt={secondes} onProgress={onProgress} fetchFn={fetchFn} … />
//   - startAt > 0 : l'adresse de la vidéo se termine par « #t=<secondes> » (le navigateur y démarre)
//   - le lecteur envoie PUT /api/movies/<id>/progress { position, duration } :
//       à chaque pause, à la fin du film, à la fermeture du lecteur,
//       et pendant la lecture dès qu'on a avancé d'au moins 10 secondes depuis le dernier envoi
//   - rien n'est envoyé tant que la vidéo n'a pas chargé sa durée (readyState 0)
//   - la réponse du serveur ({ watched, progress }) est transmise à onProgress(movieId, réponse)
//
// jsdom ne lit pas de vraie vidéo : on règle nous-mêmes currentTime, duration et readyState,
// puis on déclenche les événements (pause, timeupdate…).
describe('Lecteur : reprise de lecture', () => {
    const REPONSE = { watched: false, progress: { position: 4325, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } };

    function fauxServeur() {
        return vi.fn(async (_url: string, _init?: RequestInit) =>
            new Response(JSON.stringify(REPONSE), {
                status: 200,
                headers: { 'content-type': 'application/json' },
            }),
        );
    }

    function regler(video: HTMLVideoElement, { currentTime = 0, duration = 7200, readyState = 1 } = {}) {
        Object.defineProperty(video, 'currentTime', { configurable: true, writable: true, value: currentTime });
        Object.defineProperty(video, 'duration', { configurable: true, value: duration });
        Object.defineProperty(video, 'readyState', { configurable: true, value: readyState });
    }

    function envois(fetchFn: ReturnType<typeof fauxServeur>) {
        return fetchFn.mock.calls.filter(([url]) => url.endsWith('/progress'));
    }

    test('sans startAt, la vidéo démarre au début', () => {
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} fetchFn={fauxServeur()} />);

        expect(laVideo()).toHaveAttribute('src', '/api/movies/12/stream');
    });

    test('avec startAt, la vidéo démarre à cette position', () => {
        render(<Lecteur movie={makeMovie({ id: 12 })} startAt={4325.6} onClose={vi.fn()} fetchFn={fauxServeur()} />);

        expect(laVideo()).toHaveAttribute('src', '/api/movies/12/stream#t=4325');
    });

    test('à la pause, envoie la position et la durée au serveur', async () => {
        const fetchFn = fauxServeur();
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 4325, duration: 7200 });

        fireEvent.pause(laVideo());

        await waitFor(() => expect(envois(fetchFn)).toHaveLength(1));
        const [url, init] = envois(fetchFn)[0];
        expect(url).toBe('/api/movies/12/progress');
        expect(init?.method).toBe('PUT');
        expect(JSON.parse(String(init?.body))).toEqual({ position: 4325, duration: 7200 });
    });

    test('transmet la réponse du serveur à onProgress', async () => {
        const onProgress = vi.fn();
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} onProgress={onProgress} fetchFn={fauxServeur()} />);
        regler(laVideo(), { currentTime: 4325 });

        fireEvent.pause(laVideo());

        await waitFor(() => expect(onProgress).toHaveBeenCalledWith(12, REPONSE));
    });

    test('envoie aussi à la fin du film', async () => {
        const fetchFn = fauxServeur();
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 7200, duration: 7200 });

        fireEvent.ended(laVideo());

        await waitFor(() => expect(envois(fetchFn)).toHaveLength(1));
    });

    test('pendant la lecture, n\'envoie qu\'après 10 secondes d\'avancée', async () => {
        const fetchFn = fauxServeur();
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} fetchFn={fetchFn} />);
        const video = laVideo();

        regler(video, { currentTime: 9 });
        fireEvent.timeUpdate(video);
        expect(envois(fetchFn)).toHaveLength(0);

        regler(video, { currentTime: 10 });
        fireEvent.timeUpdate(video);
        await waitFor(() => expect(envois(fetchFn)).toHaveLength(1));

        regler(video, { currentTime: 15 });
        fireEvent.timeUpdate(video);
        regler(video, { currentTime: 20 });
        fireEvent.timeUpdate(video);
        await waitFor(() => expect(envois(fetchFn)).toHaveLength(2));
    });

    test('quand on reprend à une position, compte les 10 secondes à partir de là', () => {
        const fetchFn = fauxServeur();
        render(<Lecteur movie={makeMovie({ id: 12 })} startAt={4325} onClose={vi.fn()} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 4330 });

        fireEvent.timeUpdate(laVideo());

        expect(envois(fetchFn)).toHaveLength(0);
    });

    test('envoie la position quand le lecteur se ferme', async () => {
        const fetchFn = fauxServeur();
        const { unmount } = render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 4325 });

        unmount();

        await waitFor(() => expect(envois(fetchFn)).toHaveLength(1));
    });

    test('n\'envoie rien tant que la vidéo n\'a pas chargé sa durée', () => {
        const fetchFn = fauxServeur();
        const { unmount } = render(<Lecteur movie={makeMovie({ id: 12 })} startAt={4325} onClose={vi.fn()} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 0, duration: Number.NaN, readyState: 0 });

        fireEvent.pause(laVideo());
        unmount();

        expect(envois(fetchFn)).toHaveLength(0);
    });

    test('si le serveur répond une erreur, onProgress n\'est pas appelé', async () => {
        const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) => new Response('', { status: 500 }));
        const onProgress = vi.fn();
        render(<Lecteur movie={makeMovie({ id: 12 })} onClose={vi.fn()} onProgress={onProgress} fetchFn={fetchFn} />);
        regler(laVideo(), { currentTime: 4325 });

        fireEvent.pause(laVideo());

        await waitFor(() => expect(fetchFn).toHaveBeenCalled());
        expect(onProgress).not.toHaveBeenCalled();
    });
});
