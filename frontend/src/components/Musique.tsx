import { useEffect, useState } from 'react';
import type { Morceau } from '../types.ts';
import { grouperParAlbum } from '../lib/albums.ts';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';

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

    const albumEnCours = albums.find((album) => album.morceaux.some((morceau) => morceau.id === enCours));

    const position = albumEnCours ? albumEnCours.morceaux.findIndex((m) => m.id === enCours) : -1;

    const morceauEnCours = albumEnCours?.morceaux[position];

    function suivant() {
        if (!albumEnCours || position === -1) {
            return;
        }
        const suivant = albumEnCours.morceaux[position + 1];
        if (suivant) {
            setEnCours(suivant.id);
        }
    }

    function precedent() {
        if (!albumEnCours || position === -1) {
            return;
        }
        const precedent = albumEnCours.morceaux[position - 1];
        if (precedent) {
            setEnCours(precedent.id);
        }
    }

    return (
        <section className="musique">
            {morceauEnCours && (
                <div
                    className="musique-fond"
                    style={{ backgroundImage: `url(/api/musiques/${morceauEnCours.id}/cover)` }}
                />
            )}
            <div className="musique-navigation">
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
            </div>
            <aside className="musique-lecteur">
                {morceauEnCours && albumEnCours ? (
                    <>
                        <button type="button" className="musique-pochette-bouton"title="Ouvrir l'album"
                        onClick={() => setAlbumOuvert(albumEnCours.nom)}>
    <img className="musique-pochette" src={`/api/musiques/${morceauEnCours.id}/cover`} alt={albumEnCours.nom} />
</button>
                        <h2 className="musique-titre">{morceauEnCours.titre}</h2>
                        <p className="musique-artiste">{morceauEnCours.artiste} — {albumEnCours.nom}</p>
                        <AudioPlayer
                            src={`/api/musiques/${morceauEnCours.id}/stream`}
                            autoPlay
                            showSkipControls
                            showJumpControls={false}
                            onClickNext={suivant}
                            onClickPrevious={precedent}
                            onEnded={suivant}
                            customAdditionalControls={[]}
                        />
                    </>
                ) : (
                    <p className="ipod-sec"></p>
                )}
            </aside>
        </section>
    );
}
