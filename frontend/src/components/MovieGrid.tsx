import type { Movie } from '../types.ts';
import { MovieCard } from './MovieCard.tsx';

type Props = {
    movies: Movie[];
    onSelect?: (movie: Movie) => void;
};

export function MovieGrid({ movies, onSelect }: Props) {
    if (movies.length === 0) {
        return <p className="status">Aucun film dans la bibliothèque</p>;
    }

    return (
        <section className="grille">
            {movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie} onSelect={onSelect} />
            ))}
        </section>
    );
}