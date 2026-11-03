import type { Movie } from '../types.ts';
import { displayTitle } from './movie.ts';

export function normalize(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function matchesSearch(movie: Movie, search: string): boolean {
    const query = normalize(search.trim());
    if (query === '') {
        return true;
    }
    const title = displayTitle(movie) ?? '';
    return normalize(title).includes(query);
}