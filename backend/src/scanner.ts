import { readdir } from 'node:fs/promises';
import path from 'node:path';

const VIDEO_EXTENSIONS = ['.mp4', '.mkv'];
export const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.flac'];

export async function scanDirectory(dossier: string, extensions: string[] = VIDEO_EXTENSIONS): Promise<string[]> {
    const resultats: string[] = [];
    const entrees = await readdir(dossier, { withFileTypes: true });

    for (const entree of entrees) {
        const cheminComplet = path.join(dossier, entree.name);

        if (entree.name.startsWith('.')) {
            continue;
        }
        if (entree.isDirectory()) {
            const sousResultats = await scanDirectory(cheminComplet, extensions);
            resultats.push(...sousResultats);
        } else if (extensions.includes(path.extname(entree.name).toLowerCase())) {
            resultats.push(cheminComplet);
        }
    }
    return resultats;
}
