import { useEffect, useState } from 'react';
import type { Morceau } from '../types.ts';
import { grouperParAlbum } from '../lib/albums.ts';

export function Musique() {
    const [albumOuvert, setAlbumOuvert] = useState<string | null>(null);
    const [enCours, setEnCours] = useState<number | null>(null);
    const [morceaux, setMorceaux] = useState<Morceau[]>([]);

    useEffect(() => {
        let annule = false;

        async function charger() {
            const reponse = await fetch('/api/musiques');
            if (!reponse.ok) {
                return;
            }
            const data = (await reponse.json()) as Morceau[];
            if (!annule) {
                setMorceaux(data);
            }
        }

        charger();
        return () => {
            annule = true;
        };
    }, []);

    const albums = grouperParAlbum(morceaux);

    const albumSelectionne = albums.find((album) => album.nom === albumOuvert);

    return (
    <section className="musique">
        {albumSelectionne ? (
            <div className="album">
                {<button type="button" onClick={() => setAlbumOuvert(null)}>Retour</button>}
                {<img src={`/api/musiques/${albumSelectionne.morceaux[0].id}/cover`} alt={albumSelectionne.nom} />}
                {albumSelectionne.morceaux.map((morceau) => (
                    <button key={morceau.id} type="button" onClick={() => setEnCours(morceau.id)}>
                        {morceau.titre}
                    </button>
                ))}
            </div>
        ) : (
            albums.map((album) => (
                <button key={album.nom} type="button" className="album" onClick={() => setAlbumOuvert(album.nom)}>
                    <img src={`/api/musiques/${album.morceaux[0].id}/cover`} alt={album.nom} />
                </button>
            ))
        )}
        {enCours !== null && <audio autoPlay src={`/api/musiques/${enCours}/stream`} />}
    </section>
);
}