import type { SavedProgress } from './database.ts';

// Les règles de la reprise de lecture : à partir de la position où le lecteur est arrivé,
// décide ce qu'on retient. Le serveur les applique à chaque enregistrement, pour qu'elles
// soient les mêmes partout (Mac, iPhone…).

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

// Quand on marque un film à la main, avec le bouton de la fiche.
//   vu     : la reprise repart au début, comme quand on finit le film
//   non vu : on enlève juste la marque, la position de reprise est gardée
export function marquerVu(actuel: SavedProgress | null, watched: boolean): SavedProgress {
    return {
        position: watched ? 0 : (actuel?.position ?? 0),
        duration: actuel?.duration ?? 0,
        watched,
    };
}
