import path from 'node:path';
import { parseFile } from 'music-metadata';
import { AUDIO_EXTENSIONS, scanDirectory } from './scanner.ts';

export type Morceau = {
    id: number;
    titre: string;
    artiste: string | null;
    album: string | null;
    piste: number | null;
    chemin: string;
};

export async function listerMorceaux(dossierMusiques: string): Promise<Morceau[]> {
    const chemins = await scanDirectory(dossierMusiques, AUDIO_EXTENSIONS);
    const morceaux: Morceau[] = [];
    for (const chemin of chemins) {
        const infos = await parseFile(chemin, { skipCovers: true });
        morceaux.push({
            id: morceaux.length,
            titre: infos.common.title || path.parse(chemin).name,
            artiste: infos.common.artist ?? null,
            album: infos.common.album ?? null,
            piste: infos.common.trackNumber ?? null,
            chemin: chemin,
        });
    }
    morceaux.sort((a, b) => {
        if (a.album !== b.album) {
            return (a.album ?? '').localeCompare(b.album ?? '');
        }
        return (a.piste ?? 0) - (b.piste ?? 0);
    });
    return morceaux.map((morceau, index) => ({ ...morceau, id: index }));
}

export async function lirePochette(chemin: string): Promise<{ format: string; data: Uint8Array } | null> {
    const infos = await parseFile(chemin);
    if (infos.common.picture && infos.common.picture.length > 0) {
        const pochette = infos.common.picture[0];
        return { format: pochette.format, data: pochette.data };
    }
    return null;
}