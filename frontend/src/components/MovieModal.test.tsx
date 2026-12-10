import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Movie } from '../types.ts';
import { MovieModal } from './MovieModal.tsx';

// <MovieModal movie={movie} onClose={onClose} onPlay={onPlay} />
//   Petite fenêtre (dialogue) qui s'affiche par-dessus la bibliothèque.
//
//   Contenu :
//     - un dialogue (role="dialog") dont le nom accessible est le titre du film
//     - l'affiche (ou « Pas d'affiche »), le titre, l'année, la note « ★ 8.3 »
//     - le synopsis, ou « Pas de résumé disponible. » s'il n'y en a pas
//     - un lien « Voir sur Letterboxd » (nouvel onglet) vers letterboxdUrl(movie)
//     - un bouton « Lancer le film » : seulement si onPlay est fourni
//       (App ne le fournit que pour les films lisibles dans le navigateur, les MP4)
//     - un lien « Ouvrir dans VLC » (BoutonVlc), pour TOUS les films :
//       c'est le bouton principal (classe bouton-principal) quand il n'y a pas « Lancer le film »
//
//   Fermeture, qui appelle onClose :
//     - le bouton « Fermer »
//     - la touche Échap
//     - un clic sur le fond sombre autour de la fenêtre (data-testid="fond")
//     - mais PAS un clic à l'intérieur de la fenêtre

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 1,
        parsedTitle: 'Inception',
        parsedYear: 2010,
        tmdbId: 27205,
        title: 'Inception',
        overview: 'Un voleur qui s\'infiltre dans les rêves.',
        posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
        releaseDate: '2010-07-15',
        rating: 8.3,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
        ...overrides,
    };
}

describe('MovieModal : contenu', () => {
    test('est un dialogue nommé d\'après le titre du film', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('dialog', { name: 'Inception' })).toBeInTheDocument();
    });

    test('affiche le titre du fichier quand le film n\'est pas identifié', () => {
        render(<MovieModal movie={makeMovie({ title: null, parsedTitle: 'Truc Introuvable' })} onClose={vi.fn()} />);

        expect(screen.getByRole('dialog', { name: 'Truc Introuvable' })).toBeInTheDocument();
    });

    test('affiche l\'affiche, l\'année, la note et le synopsis', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('img', { name: 'Inception' })).toHaveAttribute(
            'src',
            'https://image.tmdb.org/t/p/w500/inception.jpg',
        );
        expect(screen.getByText('2010')).toBeInTheDocument();
        expect(screen.getByText('★ 8.3')).toBeInTheDocument();
        expect(screen.getByText('Un voleur qui s\'infiltre dans les rêves.')).toBeInTheDocument();
    });

    test('sans affiche, montre « Pas d\'affiche »', () => {
        render(<MovieModal movie={makeMovie({ posterUrl: null })} onClose={vi.fn()} />);

        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        expect(screen.getByText('Pas d\'affiche')).toBeInTheDocument();
    });

    test('sans synopsis, montre « Pas de résumé disponible. »', () => {
        render(<MovieModal movie={makeMovie({ overview: null })} onClose={vi.fn()} />);

        expect(screen.getByText('Pas de résumé disponible.')).toBeInTheDocument();
    });

    test('sans note, n\'affiche pas d\'étoile', () => {
        render(<MovieModal movie={makeMovie({ rating: null })} onClose={vi.fn()} />);

        expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    });
});

describe('MovieModal : Letterboxd', () => {
    test('propose un lien vers la page Letterboxd du film', () => {
        render(<MovieModal movie={makeMovie({ tmdbId: 27205 })} onClose={vi.fn()} />);

        const lien = screen.getByRole('link', { name: 'Voir sur Letterboxd' });
        expect(lien).toHaveAttribute('href', 'https://letterboxd.com/tmdb/27205/');
    });

    test('ouvre le lien dans un nouvel onglet, sans donner accès à la page d\'origine', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        const lien = screen.getByRole('link', { name: 'Voir sur Letterboxd' });
        expect(lien).toHaveAttribute('target', '_blank');
        expect(lien).toHaveAttribute('rel', expect.stringContaining('noopener'));
    });

    test('pour un film non identifié, le lien mène à une recherche', () => {
        render(<MovieModal movie={makeMovie({ tmdbId: null, title: null, parsedTitle: 'Truc Introuvable' })} onClose={vi.fn()} />);

        const lien = screen.getByRole('link', { name: 'Voir sur Letterboxd' });
        expect(lien).toHaveAttribute('href', 'https://letterboxd.com/search/films/Truc%20Introuvable/');
    });
});

describe('MovieModal : lecture', () => {
    test('affiche « Lancer le film » quand onPlay est fourni', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} onPlay={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Lancer le film' })).toBeInTheDocument();
    });

    test('appelle onPlay avec le film quand on clique dessus', () => {
        const onPlay = vi.fn();
        const film = makeMovie();
        render(<MovieModal movie={film} onClose={vi.fn()} onPlay={onPlay} />);

        fireEvent.click(screen.getByRole('button', { name: 'Lancer le film' }));

        expect(onPlay).toHaveBeenCalledTimes(1);
        expect(onPlay).toHaveBeenCalledWith(film, 0);
    });

    test('sans onPlay, n\'affiche pas le bouton', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.queryByRole('button', { name: 'Lancer le film' })).not.toBeInTheDocument();
    });
});

describe('MovieModal : fermeture', () => {
    test('le bouton « Fermer » appelle onClose', () => {
        const onClose = vi.fn();
        render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('la touche Échap appelle onClose', () => {
        const onClose = vi.fn();
        render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('les autres touches ne ferment pas la fenêtre', () => {
        const onClose = vi.fn();
        render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        fireEvent.keyDown(document, { key: 'Enter' });

        expect(onClose).not.toHaveBeenCalled();
    });

    test('un clic sur le fond appelle onClose', () => {
        const onClose = vi.fn();
        render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        fireEvent.click(screen.getByTestId('fond'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('un clic à l\'intérieur de la fenêtre ne la ferme pas', () => {
        const onClose = vi.fn();
        render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        fireEvent.click(screen.getByRole('dialog'));

        expect(onClose).not.toHaveBeenCalled();
    });

    test('ne réagit plus à Échap une fois retirée de la page', () => {
        const onClose = vi.fn();
        const { unmount } = render(<MovieModal movie={makeMovie()} onClose={onClose} />);

        unmount();
        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).not.toHaveBeenCalled();
    });

    test('le bouton « Fermer » est une croix', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Fermer' })).toHaveTextContent('✕');
    });
});

describe('MovieModal : bannière', () => {
    test('le fond flou tiré de l\'affiche est décoratif : une seule image est annoncée', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getAllByRole('img')).toHaveLength(1);
    });
});

describe('MovieModal : VLC', () => {
    test('affiche « Ouvrir dans VLC » pour un film sans « Lancer le film »', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('link', { name: 'Ouvrir dans VLC' })).toBeInTheDocument();
    });

    test('sans « Lancer le film », VLC est le bouton principal', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('link', { name: 'Ouvrir dans VLC' })).toHaveClass('bouton-principal');
    });

    test('avec « Lancer le film », VLC est aussi proposé, mais pas en bouton principal', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} onPlay={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Lancer le film' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ouvrir dans VLC' })).not.toHaveClass('bouton-principal');
    });

    test('le lien VLC vise le fichier de ce film', () => {
        render(<MovieModal movie={makeMovie({ id: 42 })} onClose={vi.fn()} />);

        const href = screen.getByRole('link', { name: 'Ouvrir dans VLC' }).getAttribute('href') ?? '';
        expect(decodeURIComponent(href)).toContain('/api/movies/42/stream');
    });
});

describe('MovieModal : casting', () => {
    test('affiche le casting du film dans la fiche', async () => {
        const fetchFn = vi.fn(async (_url: string) =>
            new Response(JSON.stringify([{ name: 'Tony Leung', character: 'Le matricule 663', photoUrl: null }]), {
                status: 200,
                headers: { 'content-type': 'application/json' },
            }),
        );

        render(<MovieModal movie={makeMovie({ id: 13 })} onClose={vi.fn()} fetchFn={fetchFn} />);

        expect(await screen.findByRole('region', { name: 'Casting' })).toBeInTheDocument();
        expect(screen.getByText('Tony Leung')).toBeInTheDocument();
        expect(fetchFn).toHaveBeenCalledWith('/api/movies/13/cast');
    });
});

// Reprise de lecture, dans la fiche (seulement quand onPlay est fourni) :
//   - film avec une progression : « Reprendre à 1:12:05 » (onPlay(film, position))
//     et « Recommencer » (onPlay(film, 0)), à la place de « Lancer le film »
//   - film vu : « Vu » à côté de l'année et de la note
describe('MovieModal : reprise de lecture', () => {
    const ENTAME = { progress: { position: 4325, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } };

    test('propose de reprendre là où on s\'était arrêté', () => {
        const onPlay = vi.fn();
        const film = makeMovie(ENTAME);
        render(<MovieModal movie={film} onClose={vi.fn()} onPlay={onPlay} />);

        fireEvent.click(screen.getByRole('button', { name: 'Reprendre à 1:12:05' }));

        expect(onPlay).toHaveBeenCalledWith(film, 4325);
    });

    test('propose aussi de recommencer depuis le début', () => {
        const onPlay = vi.fn();
        const film = makeMovie(ENTAME);
        render(<MovieModal movie={film} onClose={vi.fn()} onPlay={onPlay} />);

        fireEvent.click(screen.getByRole('button', { name: 'Recommencer' }));

        expect(onPlay).toHaveBeenCalledWith(film, 0);
    });

    test('n\'affiche plus « Lancer le film » quand on peut reprendre', () => {
        render(<MovieModal movie={makeMovie(ENTAME)} onClose={vi.fn()} onPlay={vi.fn()} />);

        expect(screen.queryByRole('button', { name: 'Lancer le film' })).not.toBeInTheDocument();
    });

    test('sans onPlay (film à ouvrir dans VLC), ne propose pas de reprendre', () => {
        render(<MovieModal movie={makeMovie(ENTAME)} onClose={vi.fn()} />);

        expect(screen.queryByRole('button', { name: /Reprendre/ })).not.toBeInTheDocument();
    });

    test('affiche « Vu » pour un film vu', () => {
        render(<MovieModal movie={makeMovie({ watched: true })} onClose={vi.fn()} />);

        expect(screen.getByText('Vu')).toBeInTheDocument();
    });

    test('propose d\'ajouter le film aux favoris', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Ajouter aux favoris' })).toBeInTheDocument();
    });

    test('propose de marquer le film comme vu', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Marquer comme vu' })).toBeInTheDocument();
    });

    test('n\'affiche pas « Vu » pour un film pas encore vu', () => {
        render(<MovieModal movie={makeMovie()} onClose={vi.fn()} />);

        expect(screen.queryByText('Vu')).not.toBeInTheDocument();
    });
});
