import type { Movie } from '../types.ts';
import { aReprendre } from '../lib/reprendre.ts';
import { MovieCard } from './MovieCard.tsx';

type Props = {
    movies: Movie[];
    onSelect?: (movie: Movie) => void;
};

export function RangeeReprendre({ movies, onSelect }: Props) {
    const films = aReprendre(movies);
    if (films.length === 0) {
        return null;
    }

    return (
        <section className="rangee" aria-labelledby="titre-reprendre">
            <h2 id="titre-reprendre" className="rangee-titre">Reprendre la lecture</h2>
            <div className="rangee-films">
                {films.map((movie) => (
                    <MovieCard key={movie.id} movie={movie} onSelect={onSelect} />
                ))}
            </div>
        </section>
    );
}
