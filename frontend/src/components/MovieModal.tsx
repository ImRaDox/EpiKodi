import { useEffect } from 'react';
import type { Movie, ProgressUpdate } from '../types.ts';
import { displayTitle, displayYear } from '../lib/movie.ts';
import { letterboxdUrl } from '../lib/letterboxd.ts';
import { BoutonVlc } from './BoutonVlc.tsx';
import { Casting } from './Casting.tsx';
import { formatDuree } from '../lib/temps.ts';
import { BoutonVu } from './BoutonVu.tsx';
import { BoutonFavori } from './BoutonFavori.tsx';

type Props = {
    movie: Movie;
    onClose: () => void;
    onPlay?: (movie: Movie, startAt: number) => void;
    onWatchedChange?: (movieId: number, etat: ProgressUpdate) => void;
    onFavoriteChange?: (movieId: number, etat: Pick<Movie, 'favorite'>) => void;
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function MovieModal({ movie, onClose, onPlay, onWatchedChange, onFavoriteChange, fetchFn }: Props) {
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
                        {movie.watched && <span className="fenetre-vu">Vu</span>}
                    </p>
                </div>
            </div>

            <div className="fenetre-corps">
                <p className="fenetre-resume">{movie.overview ?? 'Pas de résumé disponible.'}</p>
                <div className="fenetre-actions">
                    {onPlay && movie.progress && (
                        <>
                            <button type="button" className="bouton-principal" onClick={() => onPlay(movie, movie.progress?.position ?? 0)}>
                                Reprendre à {formatDuree(movie.progress.position)}
                            </button>
                            <button type="button" onClick={() => onPlay(movie, 0)}>
                                Recommencer
                            </button>
                        </>
                    )}
                    {onPlay && !movie.progress && (
                        <button type="button" className="bouton-principal" onClick={() => onPlay(movie, 0)}>
                            Lancer le film
                        </button>
                    )}
                    <BoutonVlc movie={movie} principal={!onPlay} />
                </div>
                <div className="fenetre-secondaires">
                    <BoutonVu movie={movie} onChange={onWatchedChange} fetchFn={fetchFn} />
                    <BoutonFavori movie={movie} onChange={onFavoriteChange} fetchFn={fetchFn} />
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