import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Bibliotheque } from './Bibliotheque.tsx';

// <Bibliotheque onSynced={onSynced} fetchFn={fetchFn} />
//   La partie « Bibliothèque » des Paramètres.
//   - GET /api/library : « 16 films dans la bibliothèque. Dernière synchronisation le … »
//     (ou « Jamais synchronisée. »)
//   - le bouton « Actualiser » (SyncButton) ; après une synchro : recharge les infos et appelle onSynced
//   - s'il y a des films cachés : « 3 films ne sont plus dans le dossier. » et « Supprimer ces films »,
//     qui demande une confirmation avant DELETE /api/library/hidden

type Infos = { movies: number; hidden: number; lastSyncAt: string | null };

function serveur(infos: Infos[], reponses: Record<string, unknown> = {}) {
    let appel = 0;
    return vi.fn(async (url: string, _init?: RequestInit) => {
        let corps: unknown;
        if (url === '/api/library') {
            corps = infos[Math.min(appel, infos.length - 1)];
            appel++;
        } else {
            corps = reponses[url] ?? {};
        }
        return new Response(JSON.stringify(corps), { status: 200, headers: { 'content-type': 'application/json' } });
    });
}

describe('Bibliotheque : infos', () => {
    test('affiche le nombre de films et la date de la dernière synchro', async () => {
        render(<Bibliotheque fetchFn={serveur([{ movies: 16, hidden: 0, lastSyncAt: '2026-12-10T11:30:00.000Z' }])} />);

        expect(await screen.findByText(/16 films dans la bibliothèque\. Dernière synchronisation le 10 décembre/)).toBeInTheDocument();
    });

    test('dit quand la bibliothèque n\'a jamais été synchronisée', async () => {
        render(<Bibliotheque fetchFn={serveur([{ movies: 0, hidden: 0, lastSyncAt: null }])} />);

        expect(await screen.findByText('0 film dans la bibliothèque. Jamais synchronisée.')).toBeInTheDocument();
    });

    test('ne propose pas de supprimer quand aucun film n\'est caché', async () => {
        render(<Bibliotheque fetchFn={serveur([{ movies: 16, hidden: 0, lastSyncAt: null }])} />);
        await screen.findByText(/16 films/);

        expect(screen.queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();
    });
});

describe('Bibliotheque : Actualiser', () => {
    test('après la synchro, recharge les infos et prévient la page', async () => {
        const fetchFn = serveur(
            [{ movies: 16, hidden: 0, lastSyncAt: null }, { movies: 17, hidden: 0, lastSyncAt: '2026-12-10T11:30:00.000Z' }],
            { '/api/sync': { identified: 1, unidentified: 0, skipped: 16, failed: 0 } },
        );
        const onSynced = vi.fn();
        render(<Bibliotheque onSynced={onSynced} fetchFn={fetchFn} />);
        await screen.findByText(/16 films/);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByText(/17 films/)).toBeInTheDocument();
        expect(onSynced).toHaveBeenCalledTimes(1);
    });
});

describe('Bibliotheque : films cachés', () => {
    const AVEC_CACHES = { movies: 16, hidden: 3, lastSyncAt: null };
    const SANS_CACHES = { movies: 16, hidden: 0, lastSyncAt: null };

    test('propose de supprimer les films qui ne sont plus dans le dossier', async () => {
        render(<Bibliotheque fetchFn={serveur([AVEC_CACHES])} />);

        expect(await screen.findByText('3 films ne sont plus dans le dossier.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Supprimer ces films' })).toBeInTheDocument();
    });

    test('demande une confirmation, et « Annuler » ne supprime rien', async () => {
        const fetchFn = serveur([AVEC_CACHES]);
        render(<Bibliotheque fetchFn={fetchFn} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Supprimer ces films' }));

        expect(screen.getByText(/Supprimer définitivement 3 films \?/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

        expect(screen.getByRole('button', { name: 'Supprimer ces films' })).toBeInTheDocument();
        expect(fetchFn).not.toHaveBeenCalledWith('/api/library/hidden', expect.anything());
    });

    test('après confirmation, supprime et met les infos à jour', async () => {
        const fetchFn = serveur([AVEC_CACHES, SANS_CACHES], { '/api/library/hidden': { deleted: 3 } });
        render(<Bibliotheque fetchFn={fetchFn} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Supprimer ces films' }));

        fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));

        expect(await screen.findByRole('status')).toHaveTextContent('3 films supprimés.');
        expect(fetchFn).toHaveBeenCalledWith('/api/library/hidden', { method: 'DELETE' });
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Supprimer ces films' })).not.toBeInTheDocument());
    });

    test('au singulier pour un seul film', async () => {
        render(<Bibliotheque fetchFn={serveur([{ movies: 16, hidden: 1, lastSyncAt: null }])} />);

        expect(await screen.findByText('1 film n\'est plus dans le dossier.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Supprimer ce film' })).toBeInTheDocument();
    });
});
