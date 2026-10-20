import { useEffect } from 'react';
import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from '../lib/movie.ts';
import { letterboxdUrl } from '../lib/letterboxd.ts';

type Props = {
    movie: Movie;
    onClose: () => void;
    onPlay?: (movie: Movie) => void;
};

export function MovieModal({ movie, onClose, onPlay }: Props) {
    const title = displayTitle(movie);
    const year = displayYear(movie);

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                onClose();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    return (
        <div
            className="fond"
            data-testid="fond"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div role="dialog" aria-modal="true" aria-labelledby="titre-fenetre" className="fenetre">
                {movie.posterUrl
                    ? <img className="fenetre-affiche" src={movie.posterUrl} alt={title ?? ''} />
                    : <p className="fenetre-affiche fenetre-affiche-vide">Pas d'affiche</p>}
                <h2 id="titre-fenetre">{title}</h2>
                {year && <p className="fenetre-annee">{year}</p>}
                {movie.rating !== null && <p className="fenetre-note">★ {movie.rating.toFixed(1)}</p>}
                <p>{movie.overview ?? 'Pas de résumé disponible.'}</p>
                <a href={letterboxdUrl(movie)} target="_blank" rel="noopener noreferrer">
                    Voir sur Letterboxd
                </a>
                {onPlay && (
                    <button type="button" onClick={() => onPlay(movie)}>
                        Lancer le film
                    </button>
                )}
                <button type="button" onClick={onClose}>
                    Fermer
                </button>
            </div>
        </div>
    );
}