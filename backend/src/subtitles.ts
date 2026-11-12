import { dirname } from 'path';
import { readdir } from 'fs/promises';
import { join } from 'path';

export function srtVersVtt(srt: string): string {
    const vtt = srt
        .replace(/^\uFEFF/, '')
        .replace(/\r\n?/g, '\n')
        .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
        return 'WEBVTT\n\n' + vtt;
}

export async function trouverSrt(cheminDuFilm: string): Promise<string | null> {
    const dossier = dirname(cheminDuFilm);
    try {
        const fichiers = await readdir(dossier);
        for (const fichier of fichiers) {
            if (fichier.toLowerCase().endsWith('.srt')) {
                return join(dossier, fichier);
            }
        }
        return null;
    } catch {
        return null;
    }
}