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
    <section className="ipod">
        {albumSelectionne ? (
            <div>
                <div className="ipod-tete">
                    <button className="ipod-retour" type="button" onClick={() => setAlbumOuvert(null)}>
                        {'<'} Albums
                    </button>
                    <span>{albumSelectionne.nom}</span>
                </div>
                <ul className="ipod-liste">
                    {albumSelectionne.morceaux.map((morceau) => (
                        <li key={morceau.id}>
                            <button
                                type="button"
                                className={morceau.id === enCours ? 'ipod-ligne actif' : 'ipod-ligne'}
                                onClick={() => setEnCours(morceau.id)}
                            >
                                <span className="ipod-numero">{morceau.piste ?? '-'}</span>
                                {morceau.titre}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        ) : (
            <ul className="ipod-liste">
                {albums.map((album) => (
                    <li key={album.nom}>
                        <button type="button" className="ipod-ligne" onClick={() => setAlbumOuvert(album.nom)}>
                            <img className="ipod-mini" src={`/api/musiques/${album.morceaux[0].id}/cover`} alt="" />
                            <span>
                                {album.nom}
                                <span className="ipod-sec">{album.morceaux[0].artiste}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        )}
        {enCours !== null && <audio autoPlay src={`/api/musiques/${enCours}/stream`} />}
    </section>
);
}