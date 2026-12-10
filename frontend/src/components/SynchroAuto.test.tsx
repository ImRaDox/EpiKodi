import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SynchroAuto } from './SynchroAuto.tsx';

// <SynchroAuto valeur={heures} fetchFn={fetchFn} />
//   La partie « Synchronisation automatique » des Paramètres : un menu « Synchroniser »
//   (Jamais, Toutes les heures, Toutes les 6 heures, Une fois par jour).
//   Changer le menu enregistre tout de suite : PUT /api/settings/sync-interval avec { hours }.
//   Si le serveur refuse : « Impossible d'enregistrer », et le menu revient à l'ancien choix.

function repondre(status: number) {
    return vi.fn(async (_url: string, _init?: RequestInit) => new Response('{}', { status, headers: { 'content-type': 'application/json' } }));
}

describe('SynchroAuto', () => {
    test('affiche le choix actuel', () => {
        render(<SynchroAuto valeur={6} fetchFn={repondre(200)} />);

        expect(screen.getByRole('combobox', { name: 'Synchroniser' })).toHaveValue('6');
    });

    test('enregistre le nouveau choix', async () => {
        const fetchFn = repondre(200);
        render(<SynchroAuto valeur={0} fetchFn={fetchFn} />);

        fireEvent.change(screen.getByRole('combobox', { name: 'Synchroniser' }), { target: { value: '24' } });

        await waitFor(() => expect(fetchFn).toHaveBeenCalled());
        const [url, init] = fetchFn.mock.calls[0];
        expect(url).toBe('/api/settings/sync-interval');
        expect(init?.method).toBe('PUT');
        expect(JSON.parse(String(init?.body))).toEqual({ hours: 24 });
        expect(screen.getByRole('combobox', { name: 'Synchroniser' })).toHaveValue('24');
    });

    test('revient à l\'ancien choix si le serveur refuse', async () => {
        render(<SynchroAuto valeur={0} fetchFn={repondre(500)} />);

        fireEvent.change(screen.getByRole('combobox', { name: 'Synchroniser' }), { target: { value: '1' } });

        expect(await screen.findByRole('alert')).toHaveTextContent('Impossible d\'enregistrer');
        expect(screen.getByRole('combobox', { name: 'Synchroniser' })).toHaveValue('0');
    });
});
