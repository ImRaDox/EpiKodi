import { describe, test, expect } from 'vitest';
import type { Movie } from '../types.ts';
import { filtrer, trier, TRIS, FILTRES } from './tri.ts';

// filtrer(movies, filtre)
//   'tous' -> tout, 'non-vus' -> watched false, 'vus' -> watched true,
//   'en-cours' -> les films qui ont une position de reprise (progress pas null)
//   'favoris'  -> les films en favori
//
// trier(movies, tri)   renvoie une nouvelle liste, sans toucher à celle reçue
//   'ajout'          -> par id (l'ordre où les films sont arrivés dans la base)
//   'titre'          -> titre affiché, A → Z, sans tenir compte des accents ni des majuscules
//   'annee-recente'  -> année affichée, la plus récente d'abord
//   'annee-ancienne' -> année affichée, la plus ancienne d'abord
//   'note'           -> note TMDB, la meilleure d'abord
//   Les films sans titre, sans année ou sans note vont toujours à la fin.

function makeMovie(id: number, overrides: Partial<Movie> = {}): Movie {
    return {
        id,
        parsedTitle: null,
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
        progress: null,
        ...overrides,
    };
}

const ids = (movies: Movie[]) => movies.map((movie) => movie.id);

describe('filtrer', () => {
    const films = [
        makeMovie(1),
        makeMovie(2, { watched: true }),
        makeMovie(3, { progress: { position: 1800, duration: 7200, updatedAt: '2026-12-10T09:00:00.000Z' } }),
        makeMovie(4, { favorite: true }),
    ];

    test.each([
        ['tous', [1, 2, 3, 4]],
        ['non-vus', [1, 3, 4]],
        ['vus', [2]],
        ['en-cours', [3]],
        ['favoris', [4]],
    ] as const)('%s', (filtre, attendus) => {
        expect(ids(filtrer(films, filtre))).toEqual(attendus);
    });
});

describe('trier', () => {
    test('par titre, sans tenir compte des accents ni des majuscules', () => {
        const films = [
            makeMovie(1, { title: 'Titane' }),
            makeMovie(2, { title: 'les Anges déchus' }),
            makeMovie(3, { title: 'Été 85' }),
            makeMovie(4, { title: 'Chungking Express' }),
        ];

        expect(ids(trier(films, 'titre'))).toEqual([4, 3, 2, 1]);
    });

    test('par titre, utilise le titre du fichier quand TMDB n\'en a pas', () => {
        const films = [makeMovie(1, { title: 'Titane' }), makeMovie(2, { parsedTitle: 'Akira' })];

        expect(ids(trier(films, 'titre'))).toEqual([2, 1]);
    });

    test('par année, dans les deux sens, les films sans année à la fin', () => {
        const films = [
            makeMovie(1, { releaseDate: '1994-07-14' }),
            makeMovie(2),
            makeMovie(3, { releaseDate: '2021-07-14' }),
            makeMovie(4, { parsedYear: 1997 }),
        ];

        expect(ids(trier(films, 'annee-recente'))).toEqual([3, 4, 1, 2]);
        expect(ids(trier(films, 'annee-ancienne'))).toEqual([1, 4, 3, 2]);
    });

    test('par note, la meilleure d\'abord, les films sans note à la fin', () => {
        const films = [makeMovie(1, { rating: 7.1 }), makeMovie(2), makeMovie(3, { rating: 8.4 })];

        expect(ids(trier(films, 'note'))).toEqual([3, 1, 2]);
    });

    test('par ordre d\'ajout', () => {
        const films = [makeMovie(3), makeMovie(1), makeMovie(2)];

        expect(ids(trier(films, 'ajout'))).toEqual([1, 2, 3]);
    });

    test('ne modifie pas la liste reçue', () => {
        const films = [makeMovie(2, { title: 'B' }), makeMovie(1, { title: 'A' })];

        trier(films, 'titre');

        expect(ids(films)).toEqual([2, 1]);
    });
});

describe('les choix proposés', () => {
    test('le premier tri et le premier filtre sont ceux par défaut', () => {
        expect(TRIS[0].valeur).toBe('ajout');
        expect(FILTRES[0].valeur).toBe('tous');
    });
});
