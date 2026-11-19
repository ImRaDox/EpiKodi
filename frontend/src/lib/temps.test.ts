import { describe, test, expect } from 'vitest';
import { formatDuree } from './temps.ts';

// formatDuree(secondes)
//   « m:ss » sous une heure, « h:mm:ss » au-delà ; les secondes sont arrondies vers le bas.

describe('formatDuree', () => {
    test('sous une heure : minutes et secondes', () => {
        expect(formatDuree(725)).toBe('12:05');
    });

    test('moins d\'une minute', () => {
        expect(formatDuree(9)).toBe('0:09');
    });

    test('au-delà d\'une heure : heures, minutes et secondes', () => {
        expect(formatDuree(4325)).toBe('1:12:05');
    });

    test('ignore les fractions de seconde', () => {
        expect(formatDuree(4325.9)).toBe('1:12:05');
    });

    test('zéro, et jamais de nombre négatif', () => {
        expect(formatDuree(0)).toBe('0:00');
        expect(formatDuree(-3)).toBe('0:00');
    });
});
