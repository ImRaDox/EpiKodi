import { useEffect, useState } from 'react';
import { MovieGrid } from './components/MovieGrid.tsx';
import { MovieModal } from './components/MovieModal.tsx';
import type { Movie } from './types.ts';
import { TmdbAttribution } from './components/TmdbAttribution.tsx';
import { SearchBar } from './components/SearchBar.tsx';
import { matchesSearch } from './lib/search.ts';
import { Lecteur } from './components/Lecteur.tsx';
import { RangeeReprendre } from './components/RangeeReprendre.tsx';
import { Filtres } from './components/Filtres.tsx';
import { Parametres } from './components/Parametres.tsx';
import { filtrer, trier, type Filtre, type Tri } from './lib/tri.ts';
import { Musique } from './components/Musique.tsx';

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
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [lecture, setLecture] = useState<{ movie: Movie; startAt: number } | null>(null);
    const [version, setVersion] = useState(0);
    const [search, setSearch] = useState('');
    const [tri, setTri] = useState<Tri>('ajout');
    const [filtre, setFiltre] = useState<Filtre>('tous');
    const [parametresOuverts, setParametresOuverts] = useState(false);
    const [vue, setVue] = useState<'films' | 'musique'>('films');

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

    const visibles = state.status === 'ready'
        ? trier(filtrer(state.movies.filter((movie) => matchesSearch(movie, search)), filtre), tri)
        : [];
    // retrouvé dans la liste pour avoir toujours la version à jour
    const selectedMovie = state.status === 'ready' ? state.movies.find((movie) => movie.id === selectedId) ?? null : null;

    function lancerLecture(movie: Movie, startAt: number) {
        setSelectedId(null);
        setLecture({ movie, startAt });
    }

    function mettreAJourFilm(movieId: number, etat: Partial<Movie>) {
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
                {vue === 'films' && state.status === 'ready' && <SearchBar value={search} onChange={setSearch} />}
                {vue === 'films' && state.status === 'ready' && (
                    <Filtres tri={tri} onTriChange={setTri} filtre={filtre} onFiltreChange={setFiltre} />
                )}
                <button type="button" className="bouton-parametres" onClick={() => setVue(vue === 'films' ? 'musique' : 'films')}>
                    {vue === 'films' ? 'Musique' : 'Films'}
                </button>
                <button type="button" className="bouton-parametres" onClick={() => setParametresOuverts(true)}>
                    Paramètres
                </button>
            </div>
            {vue === 'films' && state.status === 'loading' && <p className="status">Chargement…</p>}
            {vue === 'films' && state.status === 'error' && (
                <p role="alert" className="status status-erreur">
                    Impossible de charger la bibliothèque
                </p>
            )}
            {vue === 'films' && state.status === 'ready' && search.trim() === '' && (
                <RangeeReprendre movies={state.movies} onSelect={(movie) => setSelectedId(movie.id)} />
            )}
            {vue === 'musique' ? <Musique /> : state.status === 'ready' && (
                visibles.length === 0 && state.movies.length > 0
                    ? <p className="status">
                        {search.trim() !== '' ? `Aucun film ne correspond à « ${search.trim()} »` : 'Aucun film dans cette sélection'}
                      </p>
                    : <MovieGrid movies={visibles} onSelect={(movie) => setSelectedId(movie.id)} />
            )}
            {selectedMovie && (
                <MovieModal
                    movie={selectedMovie}
                    onClose={() => setSelectedId(null)}
                    onPlay={selectedMovie.playableInBrowser ? lancerLecture : undefined}
                    onWatchedChange={mettreAJourFilm}
                    onFavoriteChange={mettreAJourFilm}
                    fetchFn={fetchFn}
                />
            )}
            {lecture && (
                <Lecteur
                    movie={lecture.movie}
                    startAt={lecture.startAt}
                    onClose={() => setLecture(null)}
                    onProgress={mettreAJourFilm}
                    fetchFn={fetchFn}
                />
            )}
            {parametresOuverts && (
                <Parametres
                    onClose={() => setParametresOuverts(false)}
                    onSynced={() => setVersion((v) => v + 1)}
                    fetchFn={fetchFn}
                />
            )}
            {vue === 'films' && <TmdbAttribution />}
        </>
    );
}