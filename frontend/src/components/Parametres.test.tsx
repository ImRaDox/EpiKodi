import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Parametres } from './Parametres.tsx';

// <Parametres onClose={onClose} fetchFn={fetchFn} />
//   Fenêtre « Paramètres » (dialogue) pour choisir le dossier EpiKodi.
//   - à l'ouverture : GET /api/settings, le champ « Dossier EpiKodi » est rempli avec mediaRoot,
//     et l'état est affiché : « ✓ Dossier trouvé », « Dossier introuvable : … » ou
//     « Aucun dossier choisi pour l'instant. »
//   - « Enregistrer » : PUT /api/settings avec { mediaRoot: le texte du champ }
//       succès -> « Enregistré. Clique sur « Actualiser »… » (role="status")
//       refus  -> le message d'erreur du serveur (role="alert")
//   - en dessous : la partie « Bibliothèque » (avec « Actualiser ») et la partie
//     « Synchronisation automatique » (voir Bibliotheque.test.tsx et SynchroAuto.test.tsx)
//   - « Fermer » et la touche Échap appellent onClose

type Reponse = { status?: number; corps: unknown };

function serveur(lecture: Reponse, ecriture: Reponse = { corps: {} }) {
    return vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/library') {
            return new Response(JSON.stringify({ movies: 0, hidden: 0, lastSyncAt: null }), { status: 200 });
        }
        const { status = 200, corps } = init?.method === 'PUT' ? ecriture : lecture;
        return new Response(JSON.stringify(corps), { status, headers: { 'content-type': 'application/json' } });
    });
}

describe('Parametres : affichage', () => {
    test('est un dialogue « Paramètres » qui affiche le dossier actuel', async () => {
        render(<Parametres onClose={vi.fn()} fetchFn={serveur({ corps: { mediaRoot: '/Volumes/SSHD/EpiKodi', found: true, syncInterval: 0 } })} />);

        expect(screen.getByRole('dialog', { name: 'Paramètres' })).toBeInTheDocument();
        expect(await screen.findByText('✓ Dossier trouvé')).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Dossier EpiKodi' })).toHaveValue('/Volumes/SSHD/EpiKodi');
    });

    test('prévient quand le dossier est introuvable', async () => {
        render(<Parametres onClose={vi.fn()} fetchFn={serveur({ corps: { mediaRoot: '/Volumes/SSHD/EpiKodi', found: false, syncInterval: 0 } })} />);

        expect(await screen.findByText(/Dossier introuvable/)).toBeInTheDocument();
    });

    test('dit quand aucun dossier n\'est choisi', async () => {
        render(<Parametres onClose={vi.fn()} fetchFn={serveur({ corps: { mediaRoot: null, found: false, syncInterval: 0 } })} />);

        expect(await screen.findByText('Aucun dossier choisi pour l\'instant.')).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Dossier EpiKodi' })).toHaveValue('');
    });
});

describe('Parametres : enregistrer', () => {
    test('envoie le chemin tapé et confirme', async () => {
        const fetchFn = serveur(
            { corps: { mediaRoot: null, found: false, syncInterval: 0 } },
            { corps: { mediaRoot: '/Users/florian/EpiKodi', found: true, syncInterval: 0 } },
        );
        render(<Parametres onClose={vi.fn()} fetchFn={fetchFn} />);
        await screen.findByText('Aucun dossier choisi pour l\'instant.');

        fireEvent.change(screen.getByRole('textbox', { name: 'Dossier EpiKodi' }), { target: { value: '/Users/florian/EpiKodi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

        expect(await screen.findByRole('status')).toHaveTextContent('Enregistré');
        expect(screen.getByText('✓ Dossier trouvé')).toBeInTheDocument();
        const [url, init] = fetchFn.mock.calls.find(([, options]) => options?.method === 'PUT')!;
        expect(url).toBe('/api/settings');
        expect(init?.method).toBe('PUT');
        expect(JSON.parse(String(init?.body))).toEqual({ mediaRoot: '/Users/florian/EpiKodi' });
    });

    test('affiche le refus du serveur', async () => {
        const fetchFn = serveur(
            { corps: { mediaRoot: null, found: false, syncInterval: 0 } },
            { status: 400, corps: { error: 'Ce dossier ne contient pas de sous-dossier « films »' } },
        );
        render(<Parametres onClose={vi.fn()} fetchFn={fetchFn} />);
        await screen.findByText('Aucun dossier choisi pour l\'instant.');

        fireEvent.change(screen.getByRole('textbox', { name: 'Dossier EpiKodi' }), { target: { value: '/Users/florian' } });
        fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Ce dossier ne contient pas de sous-dossier « films »');
    });
});

describe('Parametres : fermeture', () => {
    test('le bouton « Fermer » et la touche Échap appellent onClose', async () => {
        const onClose = vi.fn();
        render(<Parametres onClose={onClose} fetchFn={serveur({ corps: { mediaRoot: null, found: false, syncInterval: 0 } })} />);
        await screen.findByText('Aucun dossier choisi pour l\'instant.');

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
        fireEvent.keyDown(document, { key: 'Escape' });

        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    });
});

describe('Parametres : bibliothèque et synchro automatique', () => {
    test('contient « Actualiser » et le menu de synchro automatique', async () => {
        render(<Parametres onClose={vi.fn()} fetchFn={serveur({ corps: { mediaRoot: null, found: false, syncInterval: 6 } })} />);

        expect(screen.getByRole('button', { name: 'Actualiser' })).toBeInTheDocument();
        expect(await screen.findByRole('combobox', { name: 'Synchroniser' })).toHaveValue('6');
    });
});
