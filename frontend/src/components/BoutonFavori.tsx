import { useState } from 'react';
import type { Movie } from '../types.ts';

type Props = {
    movie: Movie;
    onChange?: (movieId: number, etat: Pick<Movie, 'favorite'>) => void;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function BoutonFavori({ movie, onChange, fetchFn = fetch }: Props) {
    const [enCours, setEnCours] = useState(false);
    const [erreur, setErreur] = useState(false);

    async function basculer() {
        setEnCours(true);
        setErreur(false);
        try {
            const response = await fetchFn(`/api/movies/${movie.id}/favorite`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ favorite: !movie.favorite }),
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            onChange?.(movie.id, (await response.json()) as Pick<Movie, 'favorite'>);
        } catch {
            setErreur(true);
        } finally {
            setEnCours(false);
        }
    }

    return (
        <>
            <button type="button" onClick={basculer} disabled={enCours}>
                <span aria-hidden="true">{movie.favorite ? '♥ ' : '♡ '}</span>
                {movie.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            </button>
            {erreur && <span role="alert" className="erreur-courte">Impossible d'enregistrer</span>}
        </>
    );
}
