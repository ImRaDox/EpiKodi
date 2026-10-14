import type { Movie } from './types.ts';

export function MovieCard({ movie }: { movie: Movie }) {
    const title = movie.title ?? movie.parsedTitle;
    const year = movie.releaseDate?.slice(0, 4) ?? movie.parsedYear;

    return (
        <article className="card">
            {movie.posterUrl
                ? <img className="poster" src={movie.posterUrl} alt={title ?? ''} />
                : <p className="poster poster-vide">Pas d'affiche</p>}
            <h2>{title}</h2>
            {year && <p className="annee">{year}</p>}
            {movie.rating !== null && <p className="note">★ {movie.rating.toFixed(1)}</p>}
        </article>
    );
}