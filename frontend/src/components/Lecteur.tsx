import { useEffect, useRef } from 'react';
import type { Movie, ProgressUpdate } from '../types.ts';
import { displayTitle } from '../lib/movie.ts';

const INTERVALLE = 10;

type Props = {
    movie: Movie;
    startAt?: number;
    onClose: () => void;
    onProgress?: (movieId: number, etat: ProgressUpdate) => void;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function Lecteur({ movie, startAt = 0, onClose, onProgress, fetchFn = fetch }: Props) {
    const title = displayTitle(movie);
    const videoRef = useRef<HTMLVideoElement>(null);

    const onProgressRef = useRef(onProgress);
    useEffect(() => {
        onProgressRef.current = onProgress;
    });

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                onClose();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    useEffect(() => {
        const video = videoRef.current;
        if (video === null) {
            return;
        }
        const movieId = movie.id;
        let derniereEnvoyee = startAt;

        function enregistrer() {
            if (video === null || video.readyState < 1 || !Number.isFinite(video.duration)) {
                return;
            }
            derniereEnvoyee = video.currentTime;

            fetchFn(`/api/movies/${movieId}/progress`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ position: video.currentTime, duration: video.duration }),
                keepalive: true,
            })
                .then((response) => (response.ok ? (response.json() as Promise<ProgressUpdate>) : null))
                .then((etat) => {
                    if (etat !== null) {
                        onProgressRef.current?.(movieId, etat);
                    }
                })
                .catch(() => {
                });
        }

        function surAvancement() {
            if (video !== null && Math.abs(video.currentTime - derniereEnvoyee) >= INTERVALLE) {
                enregistrer();
            }
        }

        video.addEventListener('timeupdate', surAvancement);
        video.addEventListener('pause', enregistrer);
        video.addEventListener('ended', enregistrer);
        return () => {
            video.removeEventListener('timeupdate', surAvancement);
            video.removeEventListener('pause', enregistrer);
            video.removeEventListener('ended', enregistrer);
            enregistrer();
        };
    }, [movie.id, startAt, fetchFn]);

    const debut = startAt > 0 ? `#t=${Math.floor(startAt)}` : '';

    return (
        <div role="dialog" aria-modal="true" aria-label={title ?? ''} className="lecteur">
            <button type="button" className="lecteur-fermer" aria-label="Fermer" onClick={onClose}>
                ✕
            </button>
            <video ref={videoRef} src={`/api/movies/${movie.id}/stream${debut}`} controls autoPlay>
                {movie.hasSubtitles && (
                    <track kind="subtitles" src={`/api/movies/${movie.id}/subtitles`} label="Sous-titres" default />
                )}
            </video>
        </div>
    );
}
