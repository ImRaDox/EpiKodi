import { describe, test, expect } from 'vitest';
import type { Movie } from '../types.ts';
import { letterboxdUrl } from './letterboxd.ts';

// letterboxdUrl(movie)
//   Renvoie l'adresse Letterboxd à ouvrir pour ce film.
//     - film identifié (tmdbId connu) : https://letterboxd.com/tmdb/<tmdbId>/
//       (Letterboxd redirige vers la page du film)
//     - sinon : une recherche Letterboxd sur le titre, https://letterboxd.com/search/films/<titre>/
//       avec le titre TMDB s'il existe, sinon celui deviné depuis le nom du fichier,
//       encodé pour une adresse web (espaces, accents, & ...)
//     - sans aucun titre : la page d'accueil https://letterboxd.com/

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 1,
        parsedTitle: 'Inception',
        parsedYear: 2010,
        tmdbId: 27205,
        title: 'Inception',
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
        ...overrides,
    };
}

describe('letterboxdUrl : film identifié', () => {
    test('utilise l\'identifiant TMDB', () => {
        expect(letterboxdUrl(makeMovie({ tmdbId: 27205 }))).toBe('https://letterboxd.com/tmdb/27205/');
    });

    test('l\'identifiant TMDB passe avant le titre', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: 548, title: 'Rashōmon' }));

        expect(url).toBe('https://letterboxd.com/tmdb/548/');
    });
});

describe('letterboxdUrl : film non identifié', () => {
    test('cherche le titre TMDB quand il existe', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: null, title: 'Inception', parsedTitle: 'inception 1080p' }));

        expect(url).toBe('https://letterboxd.com/search/films/Inception/');
    });

    test('à défaut, cherche le titre deviné depuis le nom du fichier', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: null, title: null, parsedTitle: 'Truc Introuvable' }));

        expect(url).toBe('https://letterboxd.com/search/films/Truc%20Introuvable/');
    });

    test('encode les accents', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: null, title: null, parsedTitle: 'Rashômon' }));

        expect(url).toBe('https://letterboxd.com/search/films/Rash%C3%B4mon/');
    });

    test('encode les caractères spéciaux', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: null, title: 'Tom & Jerry', parsedTitle: null }));

        expect(url).toBe('https://letterboxd.com/search/films/Tom%20%26%20Jerry/');
    });

    test('renvoie la page d\'accueil quand on ne connaît aucun titre', () => {
        const url = letterboxdUrl(makeMovie({ tmdbId: null, title: null, parsedTitle: null }));

        expect(url).toBe('https://letterboxd.com/');
    });
});
