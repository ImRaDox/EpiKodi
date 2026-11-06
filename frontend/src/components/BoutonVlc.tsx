import type { Movie } from '../types.ts';
import { displayTitle } from '../lib/movie.ts';
import { adresseFilm, contenuM3u, estIphone, lienVlcIphone } from '../lib/vlc.ts';

type Props = {
    movie: Movie;
    principal?: boolean;
    // pour les tests
    origine?: string;
    userAgent?: string;
};

export function BoutonVlc({
    movie,
    principal = false,
    origine = window.location.origin,
    userAgent = navigator.userAgent,
}: Props) {
    const titre = displayTitle(movie) ?? 'Film';
    const adresse = adresseFilm(movie.id, origine);
    const classe = principal ? 'bouton-principal' : undefined;

    if (estIphone(userAgent)) {
        return (
            <a href={lienVlcIphone(adresse)} className={classe}>
                Ouvrir dans VLC
            </a>
        );
    }

    return (
        <a
            href={`data:audio/x-mpegurl;charset=utf-8,${encodeURIComponent(contenuM3u(titre, adresse))}`}
            download={`${titre}.m3u`}
            className={classe}
        >
            Ouvrir dans VLC
        </a>
    );
}