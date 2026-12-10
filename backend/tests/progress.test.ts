import { describe, test, expect } from 'vitest';
import { appliquerRegles, DEBUT_IGNORE, FIN_DU_FILM, marquerVu } from '../src/progress.ts';

const DEUX_HEURES = 7200;

describe('appliquerRegles', () => {
    test('les seuils valent 1 minute et 95 %', () => {
        expect(DEBUT_IGNORE).toBe(60);
        expect(FIN_DU_FILM).toBe(0.95);
    });

    test('garde la position au milieu du film', () => {
        expect(appliquerRegles(4325, DEUX_HEURES, false)).toEqual({ position: 4325, watched: false });
    });

    test('ignore la première minute', () => {
        expect(appliquerRegles(59, DEUX_HEURES, false)).toEqual({ position: 0, watched: false });
    });

    test('garde la position à partir d\'une minute pile', () => {
        expect(appliquerRegles(60, DEUX_HEURES, false)).toEqual({ position: 60, watched: false });
    });

    test('à 95 % du film, il est vu et repart du début', () => {
        expect(appliquerRegles(DEUX_HEURES * 0.95, DEUX_HEURES, false)).toEqual({ position: 0, watched: true });
    });

    test('juste avant 95 %, on garde la position', () => {
        expect(appliquerRegles(6839, DEUX_HEURES, false)).toEqual({ position: 6839, watched: false });
    });

    test('un film déjà vu le reste, même revu depuis le début', () => {
        expect(appliquerRegles(30, DEUX_HEURES, true)).toEqual({ position: 0, watched: true });
        expect(appliquerRegles(4325, DEUX_HEURES, true)).toEqual({ position: 4325, watched: true });
    });

    test('sans durée connue, on ne peut pas dire si le film est fini', () => {
        expect(appliquerRegles(4325, 0, false)).toEqual({ position: 4325, watched: false });
    });
});

describe('marquerVu', () => {
    test('marquer vu remet la position à 0', () => {
        expect(marquerVu({ position: 4325, duration: DEUX_HEURES, watched: false }, true))
            .toEqual({ position: 0, duration: DEUX_HEURES, watched: true });
    });

    test('marquer non vu garde la position de reprise', () => {
        expect(marquerVu({ position: 4325, duration: DEUX_HEURES, watched: true }, false))
            .toEqual({ position: 4325, duration: DEUX_HEURES, watched: false });
    });

    test('un film jamais lancé peut être marqué vu', () => {
        expect(marquerVu(null, true)).toEqual({ position: 0, duration: 0, watched: true });
    });
});
