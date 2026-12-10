import type { Movie } from './types.ts';
import App from './App.tsx';
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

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

function makeMovie(id: number, title: string, playableInBrowser = false): Movie {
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
        playableInBrowser,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
    };
}

// Faux fetch qui répond 200 avec ces films (et un casting vide pour les fiches).
function fauxFetch(movies: Movie[]) {
    return vi.fn(async (url: string) =>
        new Response(JSON.stringify(url.endsWith('/cast') ? [] : movies), {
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

// <App /> : le bouton « Actualiser » est dans les Paramètres. Après une synchronisation réussie,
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

        fireEvent.click(screen.getByRole('button', { name: 'Paramètres' }));
        fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
        await waitFor(() => expect(fetchFn).toHaveBeenCalledWith('/api/sync', { method: 'POST' }));
        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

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

// <App /> : lecture d'un film
//   - dans la fiche, le bouton « Lancer le film » n'apparaît que pour les films
//     lisibles dans le navigateur (playableInBrowser = true, les .mp4)
//   - un clic dessus ferme la fiche et ouvre le lecteur (une <video>) par-dessus le site
//   - fermer le lecteur (bouton « Fermer » ou Échap) ramène à la bibliothèque
describe('App : lecture', () => {
    function laVideo() {
        return document.querySelector('video');
    }

    async function ouvrirFiche(film: Movie) {
        render(<App fetchFn={fauxFetch([film])} />);
        fireEvent.click(await screen.findByRole('button', { name: film.title ?? '' }));
    }

    test('la fiche d\'un film MP4 a le bouton « Lancer le film »', async () => {
        await ouvrirFiche(makeMovie(1, 'Chungking Express', true));

        expect(screen.getByRole('button', { name: 'Lancer le film' })).toBeInTheDocument();
    });

    test('la fiche d\'un film qui n\'est pas un MP4 n\'a pas ce bouton', async () => {
        await ouvrirFiche(makeMovie(1, 'Hana-bi', false));

        expect(screen.queryByRole('button', { name: 'Lancer le film' })).not.toBeInTheDocument();
    });

    test('« Lancer le film » ferme la fiche et ouvre le lecteur du film', async () => {
        await ouvrirFiche(makeMovie(7, 'Chungking Express', true));

        fireEvent.click(screen.getByRole('button', { name: 'Lancer le film' }));

        expect(laVideo()).toHaveAttribute('src', '/api/movies/7/stream');
        expect(screen.getAllByRole('dialog')).toHaveLength(1);
        expect(screen.queryByRole('button', { name: 'Lancer le film' })).not.toBeInTheDocument();
    });

    test('le bouton « Fermer » du lecteur ramène à la bibliothèque', async () => {
        await ouvrirFiche(makeMovie(1, 'Chungking Express', true));
        fireEvent.click(screen.getByRole('button', { name: 'Lancer le film' }));

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

        expect(laVideo()).toBeNull();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Chungking Express' })).toBeInTheDocument();
    });

    test('la touche Échap ferme le lecteur', async () => {
        await ouvrirFiche(makeMovie(1, 'Chungking Express', true));
        fireEvent.click(screen.getByRole('button', { name: 'Lancer le film' }));

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(laVideo()).toBeNull();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

// <App /> : reprise de lecture
//   - un film entamé propose « Reprendre à … » dans sa fiche, et le lecteur démarre à cette position
//   - quand le lecteur enregistre une position, la fiche du film la propose tout de suite
//     (sans recharger la bibliothèque)
describe('App : reprise de lecture', () => {
    function serveur(films: Movie[], reponseProgression: unknown) {
        return vi.fn(async (url: string, _init?: RequestInit) => {
            let corps: unknown = films;
            if (url.endsWith('/cast')) corps = [];
            if (url.endsWith('/progress')) corps = reponseProgression;
            return new Response(JSON.stringify(corps), {
                status: 200,
                headers: { 'content-type': 'application/json' },
            });
        });
    }

    test('« Reprendre à … » lance le lecteur à la position enregistrée', async () => {
        const film = { ...makeMovie(7, 'Chungking Express', true), progress: { position: 4325, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } };
        render(<App fetchFn={serveur([film], null)} />);
        const rangee = await screen.findByRole('region', { name: 'Reprendre la lecture' });
        fireEvent.click(within(rangee).getByRole('button', { name: 'Chungking Express' }));

        fireEvent.click(screen.getByRole('button', { name: 'Reprendre à 1:12:05' }));

        expect(document.querySelector('video')).toHaveAttribute('src', '/api/movies/7/stream#t=4325');
    });

    test('après une pause dans le lecteur, la fiche propose de reprendre à cette position', async () => {
        const film = makeMovie(7, 'Chungking Express', true);
        const fetchFn = serveur([film], { watched: false, progress: { position: 1800, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } });
        render(<App fetchFn={fetchFn} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Chungking Express' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lancer le film' }));

        const video = document.querySelector('video') as HTMLVideoElement;
        Object.defineProperty(video, 'currentTime', { configurable: true, value: 1800 });
        Object.defineProperty(video, 'duration', { configurable: true, value: 7200 });
        Object.defineProperty(video, 'readyState', { configurable: true, value: 1 });
        fireEvent.pause(video);
        await waitFor(() => expect(fetchFn).toHaveBeenCalledWith('/api/movies/7/progress', expect.objectContaining({ method: 'PUT' })));

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
        const rangee = await screen.findByRole('region', { name: 'Reprendre la lecture' });
        fireEvent.click(within(rangee).getByRole('button', { name: 'Chungking Express' }));

        expect(await screen.findByRole('button', { name: 'Reprendre à 30:00' })).toBeInTheDocument();
    });
});

// <App /> : marquer comme vu à la main
//   Après « Marquer comme vu » dans la fiche, la fiche et la carte affichent « Vu »
//   tout de suite, sans recharger la bibliothèque.
describe('App : marquer comme vu', () => {
    test('la fiche et la carte passent à « Vu »', async () => {
        const fetchFn = vi.fn(async (url: string, _init?: RequestInit) => {
            let corps: unknown = [makeMovie(7, 'Chungking Express', true)];
            if (url.endsWith('/cast')) corps = [];
            if (url.endsWith('/watched')) corps = { watched: true, progress: null };
            return new Response(JSON.stringify(corps), { status: 200, headers: { 'content-type': 'application/json' } });
        });
        render(<App fetchFn={fetchFn} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Chungking Express' }));

        fireEvent.click(screen.getByRole('button', { name: 'Marquer comme vu' }));

        expect(await screen.findByRole('button', { name: 'Marquer comme non vu' })).toBeInTheDocument();
        expect(screen.getByText('Vu')).toBeInTheDocument();
        expect(screen.getByText('✓ Vu')).toBeInTheDocument();
        expect(fetchFn.mock.calls.filter(([url]) => url === '/api/movies')).toHaveLength(1);
    });
});

// <App /> : la ligne « Reprendre la lecture »
//   Elle apparaît au-dessus de la grille quand un film est commencé,
//   et disparaît pendant une recherche.
describe('App : ligne « Reprendre la lecture »', () => {
    const ENTAME = { position: 1800, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' };

    test('apparaît quand un film est commencé', async () => {
        render(<App fetchFn={fauxFetch([{ ...makeMovie(1, 'Inception'), progress: ENTAME }, makeMovie(2, 'Titane')])} />);

        const rangee = await screen.findByRole('region', { name: 'Reprendre la lecture' });
        expect(within(rangee).getByText('Inception')).toBeInTheDocument();
        expect(within(rangee).queryByText('Titane')).not.toBeInTheDocument();
    });

    test('n\'apparaît pas quand aucun film n\'est commencé', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Inception')])} />);
        await screen.findByText('Inception');

        expect(screen.queryByRole('region', { name: 'Reprendre la lecture' })).not.toBeInTheDocument();
    });

    test('disparaît pendant une recherche', async () => {
        render(<App fetchFn={fauxFetch([{ ...makeMovie(1, 'Inception'), progress: ENTAME }])} />);
        await screen.findByRole('region', { name: 'Reprendre la lecture' });

        fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un film' }), { target: { value: 'inc' } });

        expect(screen.queryByRole('region', { name: 'Reprendre la lecture' })).not.toBeInTheDocument();
    });
});

// <App /> : tri et filtres
//   Les menus « Trier par » et « Afficher » changent l'ordre et le contenu de la grille.
//   Quand le filtre ne laisse aucun film : « Aucun film dans cette sélection ».
describe('App : tri et filtres', () => {
    function titresDeLaGrille() {
        return screen.getAllByRole('heading', { level: 2 }).map((titre) => titre.textContent);
    }

    test('trie par titre', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Titane'), makeMovie(2, 'Akira')])} />);
        await screen.findByText('Titane');

        fireEvent.change(screen.getByRole('combobox', { name: 'Trier par' }), { target: { value: 'titre' } });

        expect(titresDeLaGrille()).toEqual(['Akira', 'Titane']);
    });

    test('n\'affiche que les films non vus', async () => {
        render(<App fetchFn={fauxFetch([{ ...makeMovie(1, 'Titane'), watched: true }, makeMovie(2, 'Akira')])} />);
        await screen.findByText('Titane');

        fireEvent.change(screen.getByRole('combobox', { name: 'Afficher' }), { target: { value: 'non-vus' } });

        expect(titresDeLaGrille()).toEqual(['Akira']);
    });

    test('prévient quand le filtre ne laisse aucun film', async () => {
        render(<App fetchFn={fauxFetch([makeMovie(1, 'Titane')])} />);
        await screen.findByText('Titane');

        fireEvent.change(screen.getByRole('combobox', { name: 'Afficher' }), { target: { value: 'vus' } });

        expect(screen.getByText('Aucun film dans cette sélection')).toBeInTheDocument();
    });
});

// <App /> : favoris
//   « Ajouter aux favoris » dans la fiche : le cœur apparaît sur la carte tout de suite,
//   et le film apparaît dans le filtre « Favoris ».
describe('App : favoris', () => {
    test('le film passe en favori et apparaît dans le filtre « Favoris »', async () => {
        const fetchFn = vi.fn(async (url: string, _init?: RequestInit) => {
            let corps: unknown = [makeMovie(7, 'Chungking Express'), makeMovie(8, 'Titane')];
            if (url.endsWith('/cast')) corps = [];
            if (url.endsWith('/favorite')) corps = { favorite: true };
            return new Response(JSON.stringify(corps), { status: 200, headers: { 'content-type': 'application/json' } });
        });
        render(<App fetchFn={fetchFn} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Chungking Express' }));

        fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux favoris' }));

        expect(await screen.findByRole('button', { name: 'Retirer des favoris' })).toBeInTheDocument();
        expect(screen.getByRole('img', { name: 'Favori' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Afficher' }), { target: { value: 'favoris' } });

        expect(screen.getByText('Chungking Express')).toBeInTheDocument();
        expect(screen.queryByText('Titane')).not.toBeInTheDocument();
    });
});

// <App /> : paramètres
//   Le bouton « Paramètres » ouvre la fenêtre des paramètres (choix du dossier EpiKodi).
describe('App : paramètres', () => {
    test('le bouton « Paramètres » ouvre et ferme la fenêtre', async () => {
        render(<App fetchFn={fauxFetch([])} />);

        fireEvent.click(screen.getByRole('button', { name: 'Paramètres' }));
        expect(screen.getByRole('dialog', { name: 'Paramètres' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
        expect(screen.queryByRole('dialog', { name: 'Paramètres' })).not.toBeInTheDocument();
        await screen.findByText('Aucun film dans la bibliothèque');
    });
});
