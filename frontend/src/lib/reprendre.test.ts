import { describe, test, expect } from 'vitest';
import type { Movie, Progress } from '../types.ts';
import { aReprendre } from './reprendre.ts';

// aReprendre(movies)
//   Les films de la ligne « Reprendre la lecture » : ceux qui ont une position de reprise
//   (progress pas null), le dernier regardé (updatedAt le plus récent) en premier.

function makeMovie(id: number, progress: Progress | null): Movie {
    return {
        id,
        parsedTitle: `Film ${id}`,
        parsedYear: null,
        tmdbId: null,
        title: null,
        overview: null,
        posterUrl: null,
        releaseDate: null,
        rating: null,
        playableInBrowser: true,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress,
    };
}

function entame(updatedAt: string): Progress {
    return { position: 1800, duration: 7200, updatedAt };
}

describe('aReprendre', () => {
    test('garde seulement les films commencés', () => {
        const films = [makeMovie(1, null), makeMovie(2, entame('2026-12-10T09:00:00.000Z')), makeMovie(3, null)];

        expect(aReprendre(films).map((film) => film.id)).toEqual([2]);
    });

    test('met le dernier regardé en premier', () => {
        const films = [
            makeMovie(1, entame('2026-12-01T20:00:00.000Z')),
            makeMovie(2, entame('2026-12-09T21:30:00.000Z')),
            makeMovie(3, entame('2026-12-05T18:00:00.000Z')),
        ];

        expect(aReprendre(films).map((film) => film.id)).toEqual([2, 3, 1]);
    });

    test('ne modifie pas la liste reçue', () => {
        const films = [makeMovie(1, entame('2026-12-01T20:00:00.000Z')), makeMovie(2, entame('2026-12-09T21:30:00.000Z'))];

        aReprendre(films);

        expect(films.map((film) => film.id)).toEqual([1, 2]);
    });

    test('renvoie une liste vide quand rien n\'est commencé', () => {
        expect(aReprendre([makeMovie(1, null)])).toEqual([]);
    });
});
