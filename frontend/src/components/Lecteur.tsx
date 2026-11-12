import { useEffect } from 'react';
import type { Movie } from '../types.ts';
import { displayTitle } from '../lib/movie.ts';

type Props = {
    movie: Movie;
    onClose: () => void;
};

export function Lecteur({ movie, onClose }: Props) {
    const title = displayTitle(movie);

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                onClose();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    return (
        <div role="dialog" aria-modal="true" aria-label={title ?? ''} className="lecteur">
            <button type="button" className="lecteur-fermer" aria-label="Fermer" onClick={onClose}>
                ✕
            </button>
            <video src={`/api/movies/${movie.id}/stream`} controls autoPlay>
                {movie.hasSubtitles && (
                    <track kind="subtitles" src={`/api/movies/${movie.id}/subtitles`} label="Sous-titres" default />
                )}
            </video>
        </div>
    );
}