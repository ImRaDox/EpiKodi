import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SyncButton } from './SyncButton.tsx';

// <SyncButton fetchFn={fetchFn} onSynced={onSynced} />
//   Bouton « Actualiser » qui lance la synchronisation de la bibliothèque côté serveur.
//
//   - au clic : fetchFn('/api/sync', { method: 'POST' })
//   - pendant la synchronisation : le bouton est désactivé et affiche « Synchronisation… »
//   - succès (réponse 200 avec { identified, unidentified, skipped, failed }) :
//       * appelle onSynced() (App s'en sert pour recharger la liste des films)
//       * affiche un message (role="status") avec le nombre de nouveaux films,
//         c'est-à-dire identified + unidentified :
//           0 → « Aucun nouveau film »
//           1 → « 1 nouveau film »
//           n → « n nouveaux films »
//   - erreur HTTP (409, 500…) : affiche (role="alert") le message `error` envoyé par le serveur,
//       ou « La synchronisation a échoué » si la réponse n'en contient pas ; n'appelle pas onSynced
//   - serveur injoignable (fetchFn échoue) : affiche (role="alert") « Impossible de joindre le serveur »
//   - après un succès ou une erreur, le bouton redevient « Actualiser » et cliquable

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

function reponseJson(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

function resume(identified: number, unidentified: number) {
    return { identified, unidentified, skipped: 5, failed: 0 };
}

describe('SyncButton : avant le clic', () => {
    test('affiche un bouton « Actualiser » cliquable', () => {
        render(<SyncButton fetchFn={vi.fn<FetchFn>()} onSynced={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Actualiser' })).toBeEnabled();
    });

    test('n\'appelle pas le serveur tant qu\'on n\'a pas cliqué', () => {
        const fetchFn = vi.fn<FetchFn>();
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        expect(fetchFn).not.toHaveBeenCalled();
    });
});

describe('SyncButton : pendant la synchronisation', () => {
    test('envoie POST /api/sync', () => {
        const fetchFn = vi.fn<FetchFn>(() => new Promise<Response>(() => {}));
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(fetchFn).toHaveBeenCalledTimes(1);
        expect(fetchFn).toHaveBeenCalledWith('/api/sync', { method: 'POST' });
    });

    test('désactive le bouton et affiche « Synchronisation… »', () => {
        const fetchFn = vi.fn<FetchFn>(() => new Promise<Response>(() => {}));
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(screen.getByRole('button', { name: 'Synchronisation…' })).toBeDisabled();
    });
});

describe('SyncButton : succès', () => {
    test('appelle onSynced et réactive le bouton', async () => {
        const onSynced = vi.fn();
        const fetchFn = vi.fn<FetchFn>(async () => reponseJson(200, resume(2, 1)));
        render(<SyncButton fetchFn={fetchFn} onSynced={onSynced} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByRole('button', { name: 'Actualiser' })).toBeEnabled();
        expect(onSynced).toHaveBeenCalledTimes(1);
    });

    test.each([
        [0, 0, 'Aucun nouveau film'],
        [1, 0, '1 nouveau film'],
        [0, 1, '1 nouveau film'],
        [2, 1, '3 nouveaux films'],
    ])('identified=%i, unidentified=%i → « %s »', async (identified, unidentified, message) => {
        const fetchFn = vi.fn<FetchFn>(async () => reponseJson(200, resume(identified, unidentified)));
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByRole('status')).toHaveTextContent(message);
    });
});

describe('SyncButton : erreurs', () => {
    test('affiche le message d\'erreur envoyé par le serveur', async () => {
        const onSynced = vi.fn();
        const fetchFn = vi.fn<FetchFn>(async () => reponseJson(409, { error: 'Synchronisation déjà en cours' }));
        render(<SyncButton fetchFn={fetchFn} onSynced={onSynced} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Synchronisation déjà en cours');
        expect(onSynced).not.toHaveBeenCalled();
    });

    test('affiche « La synchronisation a échoué » si la réponse d\'erreur n\'a pas de message', async () => {
        const fetchFn = vi.fn<FetchFn>(async () => new Response('Internal Server Error', { status: 500 }));
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('La synchronisation a échoué');
    });

    test('affiche « Impossible de joindre le serveur » si le serveur ne répond pas', async () => {
        const fetchFn = vi.fn<FetchFn>(async () => {
            throw new TypeError('Failed to fetch');
        });
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur');
    });

    test('réactive le bouton après une erreur', async () => {
        const fetchFn = vi.fn<FetchFn>(async () => reponseJson(500, { error: 'La synchronisation a échoué' }));
        render(<SyncButton fetchFn={fetchFn} onSynced={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
        await screen.findByRole('alert');

        expect(screen.getByRole('button', { name: 'Actualiser' })).toBeEnabled();
    });
});
