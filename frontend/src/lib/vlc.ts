export function adresseFilm(id: number, origine: string): string {
    return `${origine}/api/movies/${id}/stream`;
}

export function lienVlcIphone(adresse: string): string {
    return `vlc-x-callback://x-callback-url/stream?url=${encodeURIComponent(adresse)}`;
}

export function contenuM3u(titre: string, adresse: string): string {
    return `#EXTM3U\n#EXTINF:-1,${titre}\n${adresse}\n`;
}

export function estIphone(userAgent: string): boolean {
    return /iPhone|iPad|iPod/i.test(userAgent);
}