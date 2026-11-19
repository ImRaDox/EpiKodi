import { useEffect, useState } from 'react';
import { MovieGrid } from './components/MovieGrid.tsx';
import { MovieModal } from './components/MovieModal.tsx';
import type { Movie, ProgressUpdate } from './types.ts';
import { TmdbAttribution } from './components/TmdbAttribution.tsx';
import { SyncButton } from './components/SyncButton.tsx';
import { SearchBar } from './components/SearchBar.tsx';
import { matchesSearch } from './lib/search.ts';
import { Lecteur } from './components/Lecteur.tsx';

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
    const [lecture, setLecture] = useState<{ movie: Movie; startAt: number } | null>(null);
    const [version, setVersion] = useState(0);
    const [search, setSearch] = useState('');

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

    const visibles = state.status === 'ready' ? state.movies.filter((movie) => matchesSearch(movie, search)) : [];

    function lancerLecture(movie: Movie, startAt: number) {
        setSelectedMovie(null);
        setLecture({ movie, startAt });
    }

    function mettreAJourProgression(movieId: number, etat: ProgressUpdate) {
        setState((precedent) =>
            precedent.status === 'ready'
                ? { ...precedent, movies: precedent.movies.map((film) => (film.id === movieId ? { ...film, ...etat } : film)) }
                : precedent,
        );
    }

    return (
        <>
            <h1>EpiKodi</h1>
            <div className="outils">
                {state.status === 'ready' && <SearchBar value={search} onChange={setSearch} />}
                <SyncButton fetchFn={fetchFn} onSynced={() => setVersion((v) => v + 1)} />
            </div>
            {state.status === 'loading' && <p className="status">Chargement…</p>}
            {state.status === 'error' && (
                <p role="alert" className="status status-erreur">
                    Impossible de charger la bibliothèque
                </p>
            )}
            {state.status === 'ready' && (
                visibles.length === 0 && search.trim() !== ''
                    ? <p className="status">Aucun film ne correspond à « {search.trim()} »</p>
                    : <MovieGrid movies={visibles} onSelect={setSelectedMovie} />
            )}
            {selectedMovie && (
                <MovieModal
                    movie={selectedMovie}
                    onClose={() => setSelectedMovie(null)}
                    onPlay={selectedMovie.playableInBrowser ? lancerLecture : undefined}
                    fetchFn={fetchFn}
                />
            )}
            {lecture && (
                <Lecteur
                    movie={lecture.movie}
                    startAt={lecture.startAt}
                    onClose={() => setLecture(null)}
                    onProgress={mettreAJourProgression}
                    fetchFn={fetchFn}
                />
            )}
            <TmdbAttribution />
        </>
    );
}