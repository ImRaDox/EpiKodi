export type Movie = {
    id: number;
    parsedTitle: string | null;
    parsedYear: number | null;
    tmdbId: number | null;
    title: string | null;
    overview: string | null;
    posterUrl: string | null;
    releaseDate: string | null;
    rating: number | null;
    playableInBrowser: boolean;
    hasSubtitles: boolean;
    watched: boolean;
    progress: Progress | null;
};

export type Progress = {
    position: number;
    duration: number;
};

export type ProgressUpdate = Pick<Movie, 'watched' | 'progress'>;

export type CastMember = {
    name: string;
    character: string | null;
    photoUrl: string | null;
};
