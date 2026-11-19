import { useEffect } from 'react';
import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from '../lib/movie.ts';
import { letterboxdUrl } from '../lib/letterboxd.ts';
import { BoutonVlc } from './BoutonVlc.tsx';
import { Casting } from './Casting.tsx';

type Props = {
    movie: Movie;
    onClose: () => void;
    onPlay?: (movie: Movie) => void;
    // pour les tests (transmis au casting)
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function MovieModal({ movie, onClose, onPlay, fetchFn }: Props) {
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
            <button type="button" className="fenetre-fermer" aria-label="Fermer" onClick={onClose}>
                ✕
            </button>

            <div
                className="fenetre-banniere"
                aria-hidden="true"
                style={movie.posterUrl ? { backgroundImage: `url(${movie.posterUrl})` } : undefined}
            />

            <div className="fenetre-entete">
                {movie.posterUrl
                    ? <img className="fenetre-affiche" src={movie.posterUrl} alt={title ?? ''} />
                    : <p className="fenetre-affiche fenetre-affiche-vide">Pas d'affiche</p>}
                <div>
                    <h2 id="titre-fenetre">{title}</h2>
                    <p className="fenetre-infos">
                        {year && <span className="fenetre-annee">{year}</span>}
                        {movie.rating !== null && <span className="fenetre-note">★ {movie.rating.toFixed(1)}</span>}
                    </p>
                </div>
            </div>

            <div className="fenetre-corps">
                <p className="fenetre-resume">{movie.overview ?? 'Pas de résumé disponible.'}</p>
                <div className="fenetre-actions">
                    {onPlay && (
                        <button type="button" className="bouton-principal" onClick={() => onPlay(movie)}>
                            Lancer le film
                        </button>
                    )}
                    <BoutonVlc movie={movie} principal={!onPlay} />
                    <a href={letterboxdUrl(movie)} target="_blank" rel="noopener noreferrer">
                        Voir sur Letterboxd
                    </a>
                </div>
                {/* key : un autre film = un nouveau casting, repris de zéro */}
                <Casting key={movie.id} movieId={movie.id} fetchFn={fetchFn} />
            </div>
        </div>
        </div>
    );
}