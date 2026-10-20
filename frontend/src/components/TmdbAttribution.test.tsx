import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TmdbAttribution } from './TmdbAttribution.tsx';

// <TmdbAttribution />
//   Pied de page qui crédite TMDB, obligatoire pour utiliser leur API
//   (https://developer.themoviedb.org/docs/faq) :
//     - un <footer> (rôle accessible « contentinfo »)
//     - le logo officiel de TMDB, avec le texte alternatif « TMDB »
//     - la phrase exacte exigée par TMDB, en anglais :
//       « This product uses the TMDB API but is not endorsed or certified by TMDB. »
//     - un lien vers https://www.themoviedb.org, ouvert dans un nouvel onglet
//       (target="_blank", rel contenant « noopener »), qui contient le logo

const NOTICE = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';

describe('TmdbAttribution', () => {
    test('est un pied de page', () => {
        render(<TmdbAttribution />);

        expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    test('affiche la phrase exigée par TMDB', () => {
        render(<TmdbAttribution />);

        expect(screen.getByText(NOTICE)).toBeInTheDocument();
    });

    test('affiche le logo de TMDB', () => {
        render(<TmdbAttribution />);

        expect(screen.getByRole('img', { name: 'TMDB' })).toBeInTheDocument();
    });

    test('le logo est un lien vers le site de TMDB, dans un nouvel onglet', () => {
        render(<TmdbAttribution />);

        const lien = screen.getByRole('link', { name: 'TMDB' });
        expect(lien).toHaveAttribute('href', 'https://www.themoviedb.org');
        expect(lien).toHaveAttribute('target', '_blank');
        expect(lien).toHaveAttribute('rel', expect.stringContaining('noopener'));
    });
});
