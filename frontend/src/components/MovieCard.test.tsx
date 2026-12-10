import type { Movie } from '../types.ts';
import { MovieCard } from './MovieCard.tsx';
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// <MovieCard movie={movie} />
//   Affiche un film sous forme de carte :
//     - le titre : celui de TMDB s'il existe, sinon celui deviné depuis le nom du fichier
//     - l'affiche (une <img>, alt = le titre) ; sans affiche, le texte « Pas d'affiche »
//     - l'année : celle de la date de sortie TMDB (4 premiers caractères), sinon l'année
//       devinée depuis le nom du fichier, sinon rien
//     - la note sur 10, arrondie à une décimale, au format « ★ 8.3 » ; sans note, rien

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

describe('MovieCard : titre', () => {
    test('affiche le titre TMDB', () => {
        render(<MovieCard movie={makeMovie({ title: 'Le Titre TMDB', parsedTitle: 'Titre Fichier' })} />);

        expect(screen.getByText('Le Titre TMDB')).toBeInTheDocument();
        expect(screen.queryByText('Titre Fichier')).not.toBeInTheDocument();
    });

    test('affiche le titre du fichier quand le film n\'est pas identifié', () => {
        render(<MovieCard movie={makeMovie({ title: null, parsedTitle: 'Truc Introuvable' })} />);

        expect(screen.getByText('Truc Introuvable')).toBeInTheDocument();
    });
});

describe('MovieCard : affiche', () => {
    test('affiche l\'image avec le titre comme texte alternatif', () => {
        render(<MovieCard movie={makeMovie()} />);

        const image = screen.getByRole('img', { name: 'Inception' });
        expect(image).toHaveAttribute('src', 'https://image.tmdb.org/t/p/w500/inception.jpg');
    });

    test('sans affiche, montre « Pas d\'affiche » et aucune image', () => {
        render(<MovieCard movie={makeMovie({ posterUrl: null })} />);

        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        expect(screen.getByText('Pas d\'affiche')).toBeInTheDocument();
    });
});

describe('MovieCard : année', () => {
    test('prend l\'année de la date de sortie TMDB', () => {
        render(<MovieCard movie={makeMovie({ releaseDate: '1950-08-25', parsedYear: 1951 })} />);

        expect(screen.getByText('1950')).toBeInTheDocument();
    });

    test('à défaut, prend l\'année devinée depuis le nom du fichier', () => {
        render(<MovieCard movie={makeMovie({ releaseDate: null, parsedYear: 2007 })} />);

        expect(screen.getByText('2007')).toBeInTheDocument();
    });

    test('n\'affiche aucune année quand on n\'en connaît pas', () => {
        render(<MovieCard movie={makeMovie({ releaseDate: null, parsedYear: null })} />);

        expect(screen.queryByText(/^\d{4}$/)).not.toBeInTheDocument();
    });
});

describe('MovieCard : note', () => {
    test('affiche la note avec une étoile', () => {
        render(<MovieCard movie={makeMovie({ rating: 8.3 })} />);

        expect(screen.getByText('★ 8.3')).toBeInTheDocument();
    });

    test('arrondit la note à une décimale', () => {
        render(<MovieCard movie={makeMovie({ rating: 7.862 })} />);

        expect(screen.getByText('★ 7.9')).toBeInTheDocument();
    });

    test('garde une décimale même pour une note ronde', () => {
        render(<MovieCard movie={makeMovie({ rating: 8 })} />);

        expect(screen.getByText('★ 8.0')).toBeInTheDocument();
    });

    test('sans note, n\'affiche pas d\'étoile', () => {
        render(<MovieCard movie={makeMovie({ rating: null })} />);

        expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    });
});

describe('MovieCard : sélection', () => {
    test('le titre est un bouton qui appelle onSelect avec le film', () => {
        const onSelect = vi.fn();
        const film = makeMovie();
        render(<MovieCard movie={film} onSelect={onSelect} />);

        fireEvent.click(screen.getByRole('button', { name: 'Inception' }));

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith(film);
    });

    test('sans onSelect, le titre n\'est pas un bouton', () => {
        render(<MovieCard movie={makeMovie()} />);

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
});

// Reprise de lecture, sur la carte :
//   - film entamé : une barre de progression (role="progressbar", « Déjà regardé »),
//     avec la part regardée en pourcentage, arrondie
//   - film vu : « ✓ Vu » sous l'année
describe('MovieCard : progression', () => {
    test('affiche la part du film déjà regardée', () => {
        render(<MovieCard movie={makeMovie({ progress: { position: 1800, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } })} />);

        expect(screen.getByRole('progressbar', { name: 'Déjà regardé' })).toHaveAttribute('aria-valuenow', '25');
    });

    test('pas de barre pour un film jamais commencé', () => {
        render(<MovieCard movie={makeMovie()} />);

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('affiche « ✓ Vu » pour un film vu', () => {
        render(<MovieCard movie={makeMovie({ watched: true })} />);

        expect(screen.getByText('✓ Vu')).toBeInTheDocument();
    });

    test('n\'affiche pas « Vu » pour un film pas encore vu', () => {
        render(<MovieCard movie={makeMovie()} />);

        expect(screen.queryByText('✓ Vu')).not.toBeInTheDocument();
    });

    test('affiche un cœur pour un favori', () => {
        render(<MovieCard movie={makeMovie({ favorite: true })} />);

        expect(screen.getByRole('img', { name: 'Favori' })).toBeInTheDocument();
    });

    test('n\'affiche pas de cœur pour un film qui n\'est pas en favori', () => {
        render(<MovieCard movie={makeMovie()} />);

        expect(screen.queryByRole('img', { name: 'Favori' })).not.toBeInTheDocument();
    });
});
