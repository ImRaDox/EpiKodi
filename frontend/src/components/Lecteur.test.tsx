import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
