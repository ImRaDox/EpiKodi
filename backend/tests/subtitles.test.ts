import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { srtVersVtt, trouverSrt } from '../src/subtitles.ts';

const SRT = '1\n00:01:42,700 --> 00:01:45,770\nNous nous côtoyons chaque jour.\n\n2\n00:01:46,700 --> 00:01:48,740\nOn ne se connaît peut-être pas...\n';

describe('srtVersVtt', () => {
    test('commence par la ligne WEBVTT suivie d\'une ligne vide', () => {
        expect(srtVersVtt(SRT).startsWith('WEBVTT\n\n')).toBe(true);
    });

    test('remplace la virgule des millisecondes par un point', () => {
        const vtt = srtVersVtt(SRT);

        expect(vtt).toContain('00:01:42.700 --> 00:01:45.770');
        expect(vtt).toContain('00:01:46.700 --> 00:01:48.740');
        expect(vtt).not.toContain(',700');
    });

    test('convertit un fichier complet', () => {
        expect(srtVersVtt(SRT)).toBe(
            'WEBVTT\n\n1\n00:01:42.700 --> 00:01:45.770\nNous nous côtoyons chaque jour.\n\n2\n00:01:46.700 --> 00:01:48.740\nOn ne se connaît peut-être pas...\n',
        );
    });

    test('ne touche pas aux virgules du texte des sous-titres', () => {
        const vtt = srtVersVtt('1\n00:00:01,000 --> 00:00:02,000\nBonjour, toi, ça va ?\n');

        expect(vtt).toContain('Bonjour, toi, ça va ?');
    });

    test('remplace les fins de ligne Windows (\\r\\n) par \\n', () => {
        const vtt = srtVersVtt('1\r\n00:00:01,000 --> 00:00:02,000\r\nSalut\r\n');

        expect(vtt).toBe('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nSalut\n');
    });

    test('gère un fichier qui mélange \\r\\n et \\n (comme celui de Chungking Express)', () => {
        const vtt = srtVersVtt('1\r\n00:00:01,000 --> 00:00:02,000\nSalut\r\n');

        expect(vtt).not.toContain('\r');
        expect(vtt).toBe('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nSalut\n');
    });

    test('remplace aussi les \\r seuls par \\n', () => {
        const vtt = srtVersVtt('1\r00:00:01,000 --> 00:00:02,000\rSalut\r');

        expect(vtt).toBe('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nSalut\n');
    });

    test('retire le BOM au début du fichier', () => {
        const vtt = srtVersVtt('﻿1\n00:00:01,000 --> 00:00:02,000\nSalut\n');

        expect(vtt).toBe('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nSalut\n');
    });

    test('un fichier vide donne juste l\'en-tête', () => {
        expect(srtVersVtt('')).toBe('WEBVTT\n\n');
    });
});

describe('trouverSrt', () => {
    let dossier: string;

    beforeEach(() => {
        dossier = mkdtempSync(join(tmpdir(), 'epikodi-srt-'));
        writeFileSync(join(dossier, 'Chungking.Express.1994.mp4'), 'film');
    });

    afterEach(() => {
        rmSync(dossier, { recursive: true, force: true });
    });

    test('renvoie le chemin du .srt qui est à côté du film', async () => {
        writeFileSync(join(dossier, 'Chungking.Express-fr.srt'), 'sous-titres');

        const srt = await trouverSrt(join(dossier, 'Chungking.Express.1994.mp4'));

        expect(srt).toBe(join(dossier, 'Chungking.Express-fr.srt'));
    });

    test('renvoie null quand le dossier n\'a pas de .srt', async () => {
        writeFileSync(join(dossier, 'affiche.jpg'), 'image');

        const srt = await trouverSrt(join(dossier, 'Chungking.Express.1994.mp4'));

        expect(srt).toBeNull();
    });

    test('trouve aussi un .SRT en majuscules', async () => {
        writeFileSync(join(dossier, 'SOUS-TITRES.SRT'), 'sous-titres');

        const srt = await trouverSrt(join(dossier, 'Chungking.Express.1994.mp4'));

        expect(srt).toBe(join(dossier, 'SOUS-TITRES.SRT'));
    });

    test('ne regarde pas dans les sous-dossiers', async () => {
        mkdirSync(join(dossier, 'Subs'));
        writeFileSync(join(dossier, 'Subs', 'FRE.srt'), 'sous-titres');

        const srt = await trouverSrt(join(dossier, 'Chungking.Express.1994.mp4'));

        expect(srt).toBeNull();
    });

    test('renvoie null quand le dossier du film n\'existe pas', async () => {
        const srt = await trouverSrt(join(dossier, 'nexiste-pas', 'film.mp4'));

        expect(srt).toBeNull();
    });
});
