import { describe, test, expect } from 'vitest';
import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from './movie.ts';

// displayTitle(movie) : le titre TMDB, sinon le titre deviné depuis le nom du fichier.
// displayYear(movie)  : l'année de la date de sortie TMDB, sinon l'année du nom du fichier.

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 1,
        parsedTitle: 'inception',
        parsedYear: 2010,
        tmdbId: 27205,
        title: 'Inception',
        overview: null,
        posterUrl: null,
        releaseDate: '2010-07-15',
        rating: null,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
        ...overrides,
    };
}

describe('displayTitle', () => {
    test('préfère le titre TMDB', () => {
        expect(displayTitle(makeMovie())).toBe('Inception');
    });

    test('sinon, prend le titre deviné depuis le nom du fichier', () => {
        expect(displayTitle(makeMovie({ title: null }))).toBe('inception');
    });

    test('renvoie null quand aucun titre n\'est connu', () => {
        expect(displayTitle(makeMovie({ title: null, parsedTitle: null }))).toBeNull();
    });
});

describe('displayYear', () => {
    test('prend l\'année de la date de sortie TMDB', () => {
        expect(displayYear(makeMovie({ releaseDate: '1950-08-25', parsedYear: 2010 }))).toBe('1950');
    });

    test('sinon, prend l\'année devinée depuis le nom du fichier, en texte', () => {
        expect(displayYear(makeMovie({ releaseDate: null, parsedYear: 2007 }))).toBe('2007');
    });

    test('renvoie null quand aucune année n\'est connue', () => {
        expect(displayYear(makeMovie({ releaseDate: null, parsedYear: null }))).toBeNull();
    });
});
