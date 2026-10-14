import { readdir } from 'node:fs/promises';
import path from 'node:path';

const VIDEO_EXTENSIONS = ['.mp4', '.mkv'];

export async function scanDirectory(dossier: string): Promise<string[]> {
    const resultats: string[] = [];
    const entrees = await readdir(dossier, { withFileTypes: true });

    for (const entree of entrees) {
        const cheminComplet = path.join(dossier, entree.name);

        if (entree.name.startsWith('.')) {
            continue;
        }
        if (entree.isDirectory()) {
            const sousResultats = await scanDirectory(cheminComplet);
            resultats.push(...sousResultats);
        } else if (VIDEO_EXTENSIONS.includes(path.extname(entree.name).toLowerCase())) {
            resultats.push(cheminComplet);
        }
    }
    return resultats;
}
