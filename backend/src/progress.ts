import type { SavedProgress } from './database.ts';

// appliquées par le serveur, pour être les mêmes sur tous les appareils

export const DEBUT_IGNORE = 60;

export const FIN_DU_FILM = 0.95;

export type Progression = {
    position: number;
    watched: boolean;
};

export function appliquerRegles(position: number, duration: number, dejaVu: boolean): Progression {
    if (duration > 0 && position >= duration * FIN_DU_FILM) {
        return { position: 0, watched: true };
    }
    if (position < DEBUT_IGNORE) {
        return { position: 0, watched: dejaVu };
    }
    return { position, watched: dejaVu };
}

// vu : la reprise repart au début / non vu : on garde la position
export function marquerVu(actuel: SavedProgress | null, watched: boolean): SavedProgress {
    return {
        position: watched ? 0 : (actuel?.position ?? 0),
        duration: actuel?.duration ?? 0,
        watched,
    };
}
