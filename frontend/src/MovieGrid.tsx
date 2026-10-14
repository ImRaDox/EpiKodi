import type { Movie } from './types.ts';
import { MovieCard } from './MovieCard.tsx';

export function MovieGrid({ movies }: { movies: Movie[] }) {
    if (movies.length === 0) {
        return <p className="status">Aucun film dans la bibliothèque</p>;
    }

    return (
        <section className="grille">
            {movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
            ))}
        </section>
    );
}