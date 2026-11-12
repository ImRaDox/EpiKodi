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
};