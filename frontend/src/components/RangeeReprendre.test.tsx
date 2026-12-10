import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { Movie, Progress } from '../types.ts';
import { RangeeReprendre } from './RangeeReprendre.tsx';

// <RangeeReprendre movies={movies} onSelect={onSelect} />
//   La ligne « Reprendre la lecture » en haut de la page (une section nommée par son titre).
//   - montre les cartes des films commencés, le dernier regardé en premier (aReprendre)
//   - n'affiche rien du tout quand aucun film n'est commencé
//   - un clic sur un film appelle onSelect(film), comme dans la grille

function makeMovie(id: number, title: string, progress: Progress | null = null): Movie {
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
        playableInBrowser: true,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress,
    };
}

const HIER = { position: 1800, duration: 7200, updatedAt: '2026-12-09T21:00:00.000Z' };
const AUJOURDHUI = { position: 600, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' };

describe('RangeeReprendre', () => {
    test('montre les films commencés, le dernier regardé en premier', () => {
        render(<RangeeReprendre movies={[
            makeMovie(1, 'Hana-bi', HIER),
            makeMovie(2, 'Titane'),
            makeMovie(3, 'Chungking Express', AUJOURDHUI),
        ]} />);

        const rangee = screen.getByRole('region', { name: 'Reprendre la lecture' });
        const titres = within(rangee).getAllByRole('heading', { level: 2 }).slice(1).map((titre) => titre.textContent);
        expect(titres).toEqual(['Chungking Express', 'Hana-bi']);
    });

    test('n\'affiche rien quand aucun film n\'est commencé', () => {
        const { container } = render(<RangeeReprendre movies={[makeMovie(1, 'Titane')]} />);

        expect(container).toBeEmptyDOMElement();
    });

    test('un clic sur un film appelle onSelect', () => {
        const onSelect = vi.fn();
        const film = makeMovie(3, 'Chungking Express', AUJOURDHUI);
        render(<RangeeReprendre movies={[film]} onSelect={onSelect} />);

        fireEvent.click(screen.getByRole('button', { name: 'Chungking Express' }));

        expect(onSelect).toHaveBeenCalledWith(film);
    });
});
