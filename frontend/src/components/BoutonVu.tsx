import { useState } from 'react';
import type { Movie, ProgressUpdate } from '../types.ts';

type Props = {
    movie: Movie;
    onChange?: (movieId: number, etat: ProgressUpdate) => void;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function BoutonVu({ movie, onChange, fetchFn = fetch }: Props) {
    const [enCours, setEnCours] = useState(false);
    const [erreur, setErreur] = useState(false);

    async function basculer() {
        setEnCours(true);
        setErreur(false);
        try {
            const response = await fetchFn(`/api/movies/${movie.id}/watched`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ watched: !movie.watched }),
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            onChange?.(movie.id, (await response.json()) as ProgressUpdate);
        } catch {
            setErreur(true);
        } finally {
            setEnCours(false);
        }
    }

    return (
        <>
            <button type="button" onClick={basculer} disabled={enCours}>
                {movie.watched ? 'Marquer comme non vu' : 'Marquer comme vu'}
            </button>
            {erreur && <span role="alert" className="erreur-courte">Impossible d'enregistrer</span>}
        </>
    );
}
