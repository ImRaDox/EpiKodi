import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from '../lib/movie.ts';

type Props = {
    movie: Movie;
    onSelect?: (movie: Movie) => void;
};

function ProgressBar({ pourcentage }: { pourcentage: number }) {
    const arrondi = Math.round(Math.min(100, Math.max(0, pourcentage)));
    return (
        <div
            className="card-progression"
            role="progressbar"
            aria-label="Déjà regardé"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={arrondi}
        >
            <span style={{ width: `${arrondi}%` }} />
        </div>
    );
}

export function MovieCard({ movie, onSelect }: Props) {
    const title = displayTitle(movie);
    const year = displayYear(movie);

    return (
        <article className="card">
            {movie.posterUrl
                ? <img className="poster" src={movie.posterUrl} alt={title ?? ''} />
                : <p className="poster poster-vide">Pas d'affiche</p>}
            {movie.favorite && <span className="favori" role="img" aria-label="Favori">♥</span>}
            {movie.progress && movie.progress.duration > 0 && (
                <ProgressBar pourcentage={(movie.progress.position / movie.progress.duration) * 100} />
            )}
            <h2>
                {onSelect ? (
                    <button type="button" className="card-bouton" onClick={() => onSelect(movie)}>
                        {title}
                    </button>
                ) : (
                    title
                )}
            </h2>
            {year && <p className="annee">{year}</p>}
            {movie.watched && <p className="vu">✓ Vu</p>}
            {movie.rating !== null && <p className="note">★ {movie.rating.toFixed(1)}</p>}
        </article>
    );
}