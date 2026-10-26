import { useEffect, useState } from 'react';
import { MovieGrid } from './components/MovieGrid.tsx';
import { MovieModal } from './components/MovieModal.tsx';
import type { Movie } from './types.ts';
import { TmdbAttribution } from './components/TmdbAttribution.tsx';
import { SyncButton } from './components/SyncButton.tsx';

type State =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; movies: Movie[] };

type Props = {
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export default function App({ fetchFn = fetch }: Props) {
    const [state, setState] = useState<State>({ status: 'loading' });
    const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        async function load() {
            try {
                const response = await fetchFn('/api/movies');
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                const movies = (await response.json()) as Movie[];
                setState({ status: 'ready', movies });
            } catch {
                setState({ status: 'error' });
            }
        }
        load();
    }, [fetchFn, version]);

    return (
        <>
            <h1>EpiKodi</h1>
            {state.status === 'loading' && <p className="status">Chargement…</p>}
            {state.status === 'error' && (
                <p role="alert" className="status status-erreur">
                    Impossible de charger la bibliothèque
                </p>
            )}
            {state.status === 'ready' && (
                <MovieGrid movies={state.movies} onSelect={setSelectedMovie} />
            )}
            {selectedMovie && (
                <MovieModal movie={selectedMovie} onClose={() => setSelectedMovie(null)} />
            )}
            <SyncButton fetchFn={fetchFn} onSynced={() => setVersion((v) => v + 1)} />
            <TmdbAttribution/>
        </>
    );
}