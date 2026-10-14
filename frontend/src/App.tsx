import { useEffect, useState } from 'react';
import { MovieGrid } from './MovieGrid.tsx';
import type { Movie } from './types.ts';

type State =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; movies: Movie[] };

export default function App({ fetchFn = fetch }: { fetchFn?: (url: string) => Promise<Response> }) {
    const [state, setState] = useState<State>({ status: 'loading' });

    useEffect(() => {
        async function load() {
            try {
                const response = await fetchFn('/api/movies');
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const movies: Movie[] = await response.json();
                setState({ status: 'ready', movies });
            } catch (error) {
                console.error('Failed to fetch movies:', error);
                setState({ status: 'error' });
            }
        }
        load();
    }, [fetchFn]);

    return (
        <>
            <h1>EpiKodi</h1>
            {state.status === 'loading' && <p>Chargement…</p>}
            {state.status === 'error' && <p role="alert">Impossible de charger la bibliothèque.</p>}
            {state.status === 'ready' && <MovieGrid movies={state.movies} />}
        </>
    );
}