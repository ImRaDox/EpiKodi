import { describe, test, expect } from 'vitest';
import type { Movie } from '../types.ts';
import { normalize, matchesSearch } from './search';

// normalize(text) : le texte en minuscules, sans accents.
// matchesSearch(movie, search) : vrai si le titre affiché du film contient le texte tapé,
//   sans tenir compte des majuscules, des accents ni des espaces autour ; un texte vide garde tout.

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 1,
        parsedTitle: 'troupe d elite',
        parsedYear: 2007,
        tmdbId: 1234,
        title: 'Troupe d\'Élite',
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

describe('normalize', () => {
    test('met le texte en minuscules', () => {
        expect(normalize('CoRaLiNe')).toBe('coraline');
    });

    test('retire les accents', () => {
        expect(normalize('Amélie à Noël')).toBe('amelie a noel');
    });
});

describe('matchesSearch', () => {
    test('un texte vide garde tous les films', () => {
        expect(matchesSearch(makeMovie(), '')).toBe(true);
    });

    test('un texte fait seulement d\'espaces garde tous les films', () => {
        expect(matchesSearch(makeMovie(), '   ')).toBe(true);
    });

    test('trouve un morceau du titre', () => {
        expect(matchesSearch(makeMovie(), 'troupe')).toBe(true);
    });

    test('ne garde pas un film dont le titre ne contient pas le texte', () => {
        expect(matchesSearch(makeMovie(), 'coraline')).toBe(false);
    });

    test('ne tient pas compte des majuscules', () => {
        expect(matchesSearch(makeMovie(), 'TROUPE')).toBe(true);
    });

    test('ne tient pas compte des accents, dans le titre comme dans la recherche', () => {
        expect(matchesSearch(makeMovie(), 'elite')).toBe(true);
        expect(matchesSearch(makeMovie({ title: 'Amelie' }), 'Amélie')).toBe(true);
    });

    test('ignore les espaces autour du texte tapé', () => {
        expect(matchesSearch(makeMovie(), '  troupe  ')).toBe(true);
    });

    test('cherche dans le titre du fichier quand TMDB n\'a pas trouvé le film', () => {
        const film = makeMovie({ title: null, parsedTitle: 'Truc Introuvable' });

        expect(matchesSearch(film, 'introuvable')).toBe(true);
    });

    test('un film sans aucun titre ne correspond à aucune recherche', () => {
        const film = makeMovie({ title: null, parsedTitle: null });

        expect(matchesSearch(film, 'a')).toBe(false);
    });
});