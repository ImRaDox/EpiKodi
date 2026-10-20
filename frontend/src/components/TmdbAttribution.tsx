export function TmdbAttribution() {
    return (
        <footer className="tmdb-attribution">
            <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
            <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">
                <img src="/tmdb.svg" alt="TMDB" className="tmdb-logo"/>
            </a>
        </footer>
    );
}
