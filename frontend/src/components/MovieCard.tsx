import type { Movie } from '../types.ts';
import { displayTitle, displayYear } from '../lib/movie.ts';

type Props = {
    movie: Movie;
    onSelect?: (movie: Movie) => void;
};

export function MovieCard({ movie, onSelect }: Props) {
    const title = displayTitle(movie);
    const year = displayYear(movie);

    return (
        <article className="card">
            {movie.posterUrl
                ? <img className="poster" src={movie.posterUrl} alt={title ?? ''} />
                : <p className="poster poster-vide">Pas d'affiche</p>}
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
            {movie.rating !== null && <p className="note">★ {movie.rating.toFixed(1)}</p>}
        </article>
    );
}