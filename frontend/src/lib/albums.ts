import type { Morceau } from '../types.ts';

export type Album = { nom: string; morceaux: Morceau[] };

export function grouperParAlbum(morceaux: Morceau[]): Album[] {
    const albums: Album[] = [];
    for (const morceau of morceaux) {
        const nom = morceau.album ?? 'Sans album';
        const album = albums.find((a) => a.nom === nom);
        if (album) {
            album.morceaux.push(morceau);
        } else {
            albums.push({ nom, morceaux: [morceau] });
        }
    }
    return albums;
}
