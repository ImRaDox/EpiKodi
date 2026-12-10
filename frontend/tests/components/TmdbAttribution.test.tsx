import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TmdbAttribution } from '../../src/components/TmdbAttribution.tsx';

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
