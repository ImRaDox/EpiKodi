import type { Movie } from '../types.ts';
import { MovieGrid } from './MovieGrid.tsx';
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// <MovieGrid movies={movies} />
//   Affiche la bibliothèque : une carte (MovieCard) par film, dans l'ordre reçu.
//   Quand la liste est vide, affiche « Aucun film dans la bibliothèque » à la place.
//
//   Chaque carte est un <article> : c'est ce qu'on compte dans les tests.

function makeMovie(id: number, title: string): Movie {
    return {
        id,
        parsedTitle: title,
        parsedYear: null,
        tmdbId: null,
        title,
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
    };
}

describe('MovieGrid : avec des films', () => {
    test('affiche une carte par film', () => {
        const movies = [makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite'), makeMovie(3, 'Rashomon')];

        render(<MovieGrid movies={movies} />);

        expect(screen.getAllByRole('article')).toHaveLength(3);
    });

    test('affiche le titre de chaque film', () => {
        const movies = [makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite')];

        render(<MovieGrid movies={movies} />);

        expect(screen.getByText('Inception')).toBeInTheDocument();
        expect(screen.getByText('Tropa de Elite')).toBeInTheDocument();
    });

    test('garde l\'ordre de la liste reçue', () => {
        const movies = [makeMovie(1, 'Zodiac'), makeMovie(2, 'Alien'), makeMovie(3, 'Memento')];

        render(<MovieGrid movies={movies} />);

        const titres = screen.getAllByRole('heading').map((titre) => titre.textContent);
        expect(titres).toEqual(['Zodiac', 'Alien', 'Memento']);
    });

    test('n\'affiche pas le message de bibliothèque vide', () => {
        render(<MovieGrid movies={[makeMovie(1, 'Inception')]} />);

        expect(screen.queryByText('Aucun film dans la bibliothèque')).not.toBeInTheDocument();
    });
});

describe('MovieGrid : sans film', () => {
    test('affiche « Aucun film dans la bibliothèque »', () => {
        render(<MovieGrid movies={[]} />);

        expect(screen.getByText('Aucun film dans la bibliothèque')).toBeInTheDocument();
    });

    test('n\'affiche aucune carte', () => {
        render(<MovieGrid movies={[]} />);

        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});

describe('MovieGrid : sélection', () => {
    test('un clic sur une carte appelle onSelect avec le bon film', () => {
        const onSelect = vi.fn();
        const premier = makeMovie(1, 'Inception');
        const second = makeMovie(2, 'Tropa de Elite');
        render(<MovieGrid movies={[premier, second]} onSelect={onSelect} />);

        fireEvent.click(screen.getByRole('button', { name: 'Tropa de Elite' }));

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith(second);
    });
});