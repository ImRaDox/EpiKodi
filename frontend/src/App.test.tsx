import type { Movie } from './types.ts';
import App from './App.tsx';
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// <App fetchFn={fetchFn} />
//   Page principale. Au démarrage, elle charge la bibliothèque avec fetchFn('/api/movies')
//   (par défaut le vrai fetch du navigateur ; les tests passent un faux).
//
//   Trois états :
//     - chargement : affiche « Chargement… » tant que la réponse n'est pas arrivée
//     - succès     : affiche la grille des films (MovieGrid), « Chargement… » disparaît
//     - erreur     : affiche « Impossible de charger la bibliothèque » (role="alert")
//                    quand le serveur répond une erreur HTTP ou ne répond pas du tout
//
//   Le titre « EpiKodi » est toujours affiché.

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
    };
}

// Faux fetch qui répond 200 avec ces films.
function fauxFetch(movies: Movie[]) {
    return vi.fn(async (_url: string) =>
        new Response(JSON.stringify(movies), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }),
    );
}

describe('App : chargement', () => {
    test('affiche « Chargement… » tant que la réponse n\'est pas arrivée', () => {
        // Une promesse qui ne se résout jamais : la réponse n'arrive pas.
        const fetchFn = vi.fn((_url: string) => new Promise<Response>(() => {}));

        render(<App fetchFn={fetchFn} />);

        expect(screen.getByText('Chargement…')).toBeInTheDocument();
    });

    test('interroge l\'API une seule fois, sur /api/movies', async () => {
        const fetchFn = fauxFetch([makeMovie(1, 'Inception')]);

        render(<App fetchFn={fetchFn} />);
        await screen.findByText('Inception');

        expect(fetchFn).toHaveBeenCalledTimes(1);
        expect(fetchFn).toHaveBeenCalledWith('/api/movies');
    });

    test('affiche toujours le titre EpiKodi', () => {
        const fetchFn = vi.fn((_url: string) => new Promise<Response>(() => {}));

        render(<App fetchFn={fetchFn} />);

        expect(screen.getByRole('heading', { name: 'EpiKodi' })).toBeInTheDocument();
    });
});

describe('App : succès', () => {
    test('affiche les films reçus', async () => {
        const fetchFn = fauxFetch([makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite')]);

        render(<App fetchFn={fetchFn} />);

        expect(await screen.findByText('Inception')).toBeInTheDocument();
        expect(screen.getByText('Tropa de Elite')).toBeInTheDocument();
    });

    test('fait disparaître « Chargement… » une fois les films arrivés', async () => {
        const fetchFn = fauxFetch([makeMovie(1, 'Inception')]);

        render(<App fetchFn={fetchFn} />);
        await screen.findByText('Inception');

        expect(screen.queryByText('Chargement…')).not.toBeInTheDocument();
    });

    test('affiche le message de bibliothèque vide quand l\'API renvoie une liste vide', async () => {
        const fetchFn = fauxFetch([]);

        render(<App fetchFn={fetchFn} />);

        expect(await screen.findByText('Aucun film dans la bibliothèque')).toBeInTheDocument();
    });
});

describe('App : erreurs', () => {
    test('affiche une erreur quand le serveur répond une erreur HTTP', async () => {
        const fetchFn = vi.fn(async (_url: string) => new Response('', { status: 500 }));

        render(<App fetchFn={fetchFn} />);

        const alerte = await screen.findByRole('alert');
        expect(alerte).toHaveTextContent('Impossible de charger la bibliothèque');
        expect(screen.queryByText('Chargement…')).not.toBeInTheDocument();
    });

    test('affiche une erreur quand le serveur est injoignable', async () => {
        const fetchFn = vi.fn(async (_url: string): Promise<Response> => {
            throw new Error('réseau coupé');
        });

        render(<App fetchFn={fetchFn} />);

        const alerte = await screen.findByRole('alert');
        expect(alerte).toHaveTextContent('Impossible de charger la bibliothèque');
    });
});

describe('App : fenêtre d\'un film', () => {
    test('n\'affiche aucune fenêtre au départ', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        await screen.findByText('Inception');

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('un clic sur un film ouvre sa fenêtre', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite')])} />);

        fireEvent.click(await screen.findByRole('button', { name: 'Tropa de Elite' }));

        expect(screen.getByRole('dialog', { name: 'Tropa de Elite' })).toBeInTheDocument();
        expect(screen.queryByRole('dialog', { name: 'Inception' })).not.toBeInTheDocument();
    });

    test('le bouton « Fermer » ferme la fenêtre', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Inception' }));

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('la touche Échap ferme la fenêtre', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Inception' }));

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('App : attribution TMDB', () => {
    test('affiche le pied de page TMDB pendant le chargement', () => {
        render(<App fetchFn={() => new Promise<Response>(() => {})} />);

        expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    test('affiche le pied de page TMDB une fois les films chargés', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        await screen.findByText('Inception');

        expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });
});

// <App /> affiche le bouton « Actualiser » (SyncButton). Après une synchronisation réussie,
// la liste des films est rechargée (nouvel appel à GET /api/movies) et les nouveaux films apparaissent.

describe('App : synchronisation', () => {
    test('après « Actualiser », recharge la liste et affiche les nouveaux films', async () => {
        let films = [makeMovie(1, 'Inception')];
        const fetchFn = vi.fn(async (url: string, _init?: RequestInit) => {
            if (url === '/api/sync') {
                films = [...films, makeMovie(2, 'Tropa de Elite')];
                return new Response(JSON.stringify({ identified: 1, unidentified: 0, skipped: 1, failed: 0 }), {
                    status: 200,
                    headers: { 'content-type': 'application/json' },
                });
            }
            return new Response(JSON.stringify(films), {
                status: 200,
                headers: { 'content-type': 'application/json' },
            });
        });
        render(<App fetchFn={fetchFn} />);
        await screen.findByText('Inception');

        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));

        expect(await screen.findByText('Tropa de Elite')).toBeInTheDocument();
        expect(fetchFn).toHaveBeenCalledWith('/api/sync', { method: 'POST' });
        expect(fetchFn.mock.calls.filter(([url]) => url === '/api/movies')).toHaveLength(2);
    });
});

// <App /> affiche une barre de recherche au-dessus de la grille, une fois les films chargés.
// Taper du texte ne garde que les films dont le titre le contient (matchesSearch).
// Si aucun film ne correspond, un message remplace la grille.

describe('App : recherche', () => {
    test('affiche la barre de recherche une fois les films chargés', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);

        expect(await screen.findByRole('searchbox', { name: 'Rechercher un film' })).toBeInTheDocument();
    });

    test('ne garde que les films dont le titre contient le texte tapé', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite')])} />);
        await screen.findByText('Inception');

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tropa' } });

        expect(screen.getByText('Tropa de Elite')).toBeInTheDocument();
        expect(screen.queryByText('Inception')).not.toBeInTheDocument();
    });

    test('affiche un message quand aucun film ne correspond', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        await screen.findByText('Inception');

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xyz' } });

        expect(screen.getByText('Aucun film ne correspond à « xyz »')).toBeInTheDocument();
        expect(screen.queryByText('Inception')).not.toBeInTheDocument();
    });

    test('vider la recherche affiche de nouveau tous les films', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception'), makeMovie(2, 'Tropa de Elite')])} />);
        await screen.findByText('Inception');
        const recherche = screen.getByRole('searchbox');

        fireEvent.change(recherche, { target: { value: 'tropa' } });
        fireEvent.change(recherche, { target: { value: '' } });

        expect(screen.getByText('Inception')).toBeInTheDocument();
        expect(screen.getByText('Tropa de Elite')).toBeInTheDocument();
    });
});