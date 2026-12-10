import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Movie } from '../../src/types.ts';
import { BoutonFavori } from '../../src/components/BoutonFavori.tsx';

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 7,
        parsedTitle: 'Chungking Express',
        parsedYear: 1994,
        tmdbId: null,
        title: 'Chungking Express',
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        playableInBrowser: true,
        hasSubtitles: false,
        watched: false,
        progress: null,
        favorite: false,
        ...overrides,
    };
}

function repondre(status: number, corps: unknown) {
    return vi.fn(async (_url: string, _init?: RequestInit) =>
        new Response(JSON.stringify(corps), { status, headers: { 'content-type': 'application/json' } }),
    );
}

describe('BoutonFavori', () => {
    test('propose « Ajouter aux favoris » pour un film qui n\'y est pas', () => {
        render(<BoutonFavori movie={makeMovie()} />);

        expect(screen.getByRole('button', { name: 'Ajouter aux favoris' })).toBeInTheDocument();
    });

    test('propose « Retirer des favoris » pour un favori', () => {
        render(<BoutonFavori movie={makeMovie({ favorite: true })} />);

        expect(screen.getByRole('button', { name: 'Retirer des favoris' })).toBeInTheDocument();
    });

    test('envoie favorite: true au serveur et transmet sa réponse', async () => {
        const fetchFn = repondre(200, { favorite: true });
        const onChange = vi.fn();
        render(<BoutonFavori movie={makeMovie()} onChange={onChange} fetchFn={fetchFn} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux favoris' }));

        await waitFor(() => expect(onChange).toHaveBeenCalledWith(7, { favorite: true }));
        const [url, init] = fetchFn.mock.calls[0];
        expect(url).toBe('/api/movies/7/favorite');
        expect(init?.method).toBe('PUT');
        expect(JSON.parse(String(init?.body))).toEqual({ favorite: true });
    });

    test('affiche une erreur quand le serveur refuse', async () => {
        const onChange = vi.fn();
        render(<BoutonFavori movie={makeMovie()} onChange={onChange} fetchFn={repondre(500, {})} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux favoris' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Impossible d\'enregistrer');
        expect(onChange).not.toHaveBeenCalled();
    });
});
