import { describe, test, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { CastMember } from '../../src/types.ts';
import { Casting } from '../../src/components/Casting.tsx';

const TONY: CastMember = { name: 'Tony Leung', character: 'Le matricule 663', photoUrl: 'https://image.tmdb.org/t/p/w185/tony.jpg' };
const FAYE: CastMember = { name: 'Faye Wong', character: 'Faye', photoUrl: null };
const TAKESHI: CastMember = { name: 'Takeshi Kaneshiro', character: null, photoUrl: null };

function fauxFetch(acteurs: CastMember[]) {
    return vi.fn(async (_url: string) =>
        new Response(JSON.stringify(acteurs), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }),
    );
}

describe('Casting', () => {
    test('demande le casting du film au serveur', async () => {
        const fetchFn = fauxFetch([TONY]);

        render(<Casting movieId={13} fetchFn={fetchFn} />);
        await screen.findByText('Tony Leung');

        expect(fetchFn).toHaveBeenCalledWith('/api/movies/13/cast');
    });

    test('affiche une section « Casting » avec le nom et le rôle de chaque acteur, dans l\'ordre', async () => {
        render(<Casting movieId={13} fetchFn={fauxFetch([TONY, FAYE])} />);

        const section = await screen.findByRole('region', { name: 'Casting' });
        const noms = [...section.querySelectorAll('.acteur-nom')].map((el) => el.textContent);
        expect(noms).toEqual(['Tony Leung', 'Faye Wong']);
        expect(screen.getByText('Le matricule 663')).toBeInTheDocument();
        expect(screen.getByText('Faye')).toBeInTheDocument();
    });

    test('affiche la photo de l\'acteur quand il en a une', async () => {
        render(<Casting movieId={13} fetchFn={fauxFetch([TONY])} />);

        const section = await screen.findByRole('region', { name: 'Casting' });
        expect(section.querySelector('img')).toHaveAttribute('src', 'https://image.tmdb.org/t/p/w185/tony.jpg');
    });

    test('affiche l\'initiale du nom quand l\'acteur n\'a pas de photo', async () => {
        render(<Casting movieId={13} fetchFn={fauxFetch([FAYE])} />);

        const section = await screen.findByRole('region', { name: 'Casting' });
        expect(section.querySelector('img')).toBeNull();
        expect(section.querySelector('.acteur-photo-vide')).toHaveTextContent('F');
    });

    test('n\'affiche pas de rôle quand il est inconnu', async () => {
        render(<Casting movieId={13} fetchFn={fauxFetch([TAKESHI])} />);

        const section = await screen.findByRole('region', { name: 'Casting' });
        expect(section.querySelector('.acteur-role')).toBeNull();
    });

    test('n\'affiche rien quand le film n\'a pas de casting', async () => {
        const fetchFn = fauxFetch([]);

        render(<Casting movieId={13} fetchFn={fetchFn} />);
        await waitFor(() => expect(fetchFn).toHaveBeenCalled());

        expect(screen.queryByRole('region', { name: 'Casting' })).not.toBeInTheDocument();
    });

    test('n\'affiche rien quand le serveur répond une erreur', async () => {
        const fetchFn = vi.fn(async (_url: string) => new Response('', { status: 500 }));

        render(<Casting movieId={13} fetchFn={fetchFn} />);
        await waitFor(() => expect(fetchFn).toHaveBeenCalled());

        expect(screen.queryByRole('region', { name: 'Casting' })).not.toBeInTheDocument();
    });

    test('n\'affiche rien quand le serveur est injoignable', async () => {
        const fetchFn = vi.fn(async (_url: string): Promise<Response> => {
            throw new Error('réseau coupé');
        });

        render(<Casting movieId={13} fetchFn={fetchFn} />);
        await waitFor(() => expect(fetchFn).toHaveBeenCalled());

        expect(screen.queryByRole('region', { name: 'Casting' })).not.toBeInTheDocument();
    });
});
