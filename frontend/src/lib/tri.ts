import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from './movie.ts';

export type Tri = 'ajout' | 'titre' | 'annee-recente' | 'annee-ancienne' | 'note';
export type Filtre = 'tous' | 'non-vus' | 'vus' | 'en-cours' | 'favoris';

export const TRIS: { valeur: Tri; libelle: string }[] = [
    { valeur: 'ajout', libelle: 'Ordre d\'ajout' },
    { valeur: 'titre', libelle: 'Titre (A → Z)' },
    { valeur: 'annee-recente', libelle: 'Année (récents d\'abord)' },
    { valeur: 'annee-ancienne', libelle: 'Année (anciens d\'abord)' },
    { valeur: 'note', libelle: 'Note TMDB' },
];

export const FILTRES: { valeur: Filtre; libelle: string }[] = [
    { valeur: 'tous', libelle: 'Tous les films' },
    { valeur: 'non-vus', libelle: 'Non vus' },
    { valeur: 'vus', libelle: 'Vus' },
    { valeur: 'en-cours', libelle: 'En cours' },
    { valeur: 'favoris', libelle: 'Favoris' },
];

export function filtrer(movies: Movie[], filtre: Filtre): Movie[] {
    switch (filtre) {
        case 'non-vus':
            return movies.filter((movie) => !movie.watched);
        case 'vus':
            return movies.filter((movie) => movie.watched);
        case 'en-cours':
            return movies.filter((movie) => movie.progress !== null);
        case 'favoris':
            return movies.filter((movie) => movie.favorite);
        case 'tous':
            return movies;
    }
}

// Compare deux valeurs qui peuvent manquer : les films sans valeur vont toujours à la fin.
function manquantsALaFin<T>(a: T | null, b: T | null, comparer: (a: T, b: T) => number): number {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return comparer(a, b);
}

function annee(movie: Movie): number | null {
    const texte = displayYear(movie);
    return texte === null ? null : Number(texte);
}

export function trier(movies: Movie[], tri: Tri): Movie[] {
    const copie = [...movies];
    switch (tri) {
        case 'titre':
            return copie.sort((a, b) =>
                manquantsALaFin(displayTitle(a), displayTitle(b), (x, y) => x.localeCompare(y, 'fr', { sensitivity: 'base' })));
        case 'annee-recente':
            return copie.sort((a, b) => manquantsALaFin(annee(a), annee(b), (x, y) => y - x));
        case 'annee-ancienne':
            return copie.sort((a, b) => manquantsALaFin(annee(a), annee(b), (x, y) => x - y));
        case 'note':
            return copie.sort((a, b) => manquantsALaFin(a.rating, b.rating, (x, y) => y - x));
        case 'ajout':
            return copie.sort((a, b) => a.id - b.id);
    }
}
