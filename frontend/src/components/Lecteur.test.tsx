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
