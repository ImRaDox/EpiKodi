import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Movie } from '../types.ts';
import { BoutonVu } from './BoutonVu.tsx';

// <BoutonVu movie={movie} onChange={onChange} fetchFn={fetchFn} />
//   Bouton de la fiche pour marquer un film à la main.
//   - « Marquer comme vu » si le film n'est pas vu, « Marquer comme non vu » sinon
//   - au clic : PUT /api/movies/:id/watched avec { watched: l'inverse de maintenant },
//     puis onChange(id, réponse du serveur) pour que le site se mette à jour
//   - si le serveur répond une erreur : « Impossible d'enregistrer » (role="alert"),
//     et onChange n'est pas appelé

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
        favorite: false,
        progress: null,
        ...overrides,
    };
}

function repondre(status: number, corps: unknown) {
    return vi.fn(async (_url: string, _init?: RequestInit) =>
        new Response(JSON.stringify(corps), { status, headers: { 'content-type': 'application/json' } }),
    );
}

describe('BoutonVu', () => {
    test('propose « Marquer comme vu » pour un film pas vu', () => {
        render(<BoutonVu movie={makeMovie()} />);

        expect(screen.getByRole('button', { name: 'Marquer comme vu' })).toBeInTheDocument();
    });

    test('propose « Marquer comme non vu » pour un film vu', () => {
        render(<BoutonVu movie={makeMovie({ watched: true })} />);

        expect(screen.getByRole('button', { name: 'Marquer comme non vu' })).toBeInTheDocument();
    });

    test('envoie watched: true au serveur et transmet sa réponse', async () => {
        const fetchFn = repondre(200, { watched: true, progress: null });
        const onChange = vi.fn();
        render(<BoutonVu movie={makeMovie()} onChange={onChange} fetchFn={fetchFn} />);

        fireEvent.click(screen.getByRole('button', { name: 'Marquer comme vu' }));

        await waitFor(() => expect(onChange).toHaveBeenCalledWith(7, { watched: true, progress: null }));
        const [url, init] = fetchFn.mock.calls[0];
        expect(url).toBe('/api/movies/7/watched');
        expect(init?.method).toBe('PUT');
        expect(JSON.parse(String(init?.body))).toEqual({ watched: true });
    });

    test('envoie watched: false pour un film vu', async () => {
        const fetchFn = repondre(200, { watched: false, progress: null });
        render(<BoutonVu movie={makeMovie({ watched: true })} fetchFn={fetchFn} />);

        fireEvent.click(screen.getByRole('button', { name: 'Marquer comme non vu' }));

        await waitFor(() => expect(fetchFn).toHaveBeenCalled());
        expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ watched: false });
    });

    test('affiche une erreur quand le serveur refuse', async () => {
        const onChange = vi.fn();
        render(<BoutonVu movie={makeMovie()} onChange={onChange} fetchFn={repondre(500, {})} />);

        fireEvent.click(screen.getByRole('button', { name: 'Marquer comme vu' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Impossible d\'enregistrer');
        expect(onChange).not.toHaveBeenCalled();
    });
});
