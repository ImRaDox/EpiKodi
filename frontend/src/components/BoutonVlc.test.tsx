import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Movie } from '../types.ts';
import { BoutonVlc } from './BoutonVlc.tsx';

// <BoutonVlc movie={movie} principal={...} origine={...} userAgent={...} />
//   Un lien « Ouvrir dans VLC ». Il ne fait rien lui-même : selon l'appareil,
//   son adresse (href) ouvre VLC directement, ou télécharge une liste de lecture pour VLC.
//
//   - sur iPhone/iPad (estIphone(userAgent)) :
//       href = lienVlcIphone(adresseFilm(id, origine))  -> ouvre l'appli VLC, qui lit le film
//   - ailleurs (Mac) :
//       href = 'data:audio/x-mpegurl;charset=utf-8,' + le contenu .m3u encodé (encodeURIComponent)
//       download = '<titre du film>.m3u'
//       -> le navigateur télécharge un fichier .m3u, fabriqué sans appeler le serveur
//   - principal : si vrai, le lien a la classe « bouton-principal » (même style que « Lancer le film »)
//
//   origine et userAgent : pour les tests. Par défaut, window.location.origin
//   et navigator.userAgent (les vraies valeurs du navigateur).

const ORIGINE = 'http://192.168.1.105:5173';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const DEBUT_M3U = 'data:audio/x-mpegurl;charset=utf-8,';

function makeMovie(overrides: Partial<Movie> = {}): Movie {
    return {
        id: 3,
        parsedTitle: 'Hana-bi',
        parsedYear: 1997,
        tmdbId: 5910,
        title: 'Hana-bi',
        overview: null,
        posterUrl: null,
        releaseDate: '1997-10-30',
        rating: 7.6,
        playableInBrowser: false,
        hasSubtitles: false,
        watched: false,
        favorite: false,
        progress: null,
        ...overrides,
    };
}

function leLien() {
    return screen.getByRole('link', { name: 'Ouvrir dans VLC' });
}

describe('BoutonVlc : sur iPhone', () => {
    test('le lien ouvre l\'appli VLC avec l\'adresse du film', () => {
        render(<BoutonVlc movie={makeMovie({ id: 3 })} origine={ORIGINE} userAgent={IPHONE} />);

        expect(leLien()).toHaveAttribute(
            'href',
            'vlc-x-callback://x-callback-url/stream?url=http%3A%2F%2F192.168.1.105%3A5173%2Fapi%2Fmovies%2F3%2Fstream',
        );
    });

    test('ne télécharge rien', () => {
        render(<BoutonVlc movie={makeMovie()} origine={ORIGINE} userAgent={IPHONE} />);

        expect(leLien()).not.toHaveAttribute('download');
    });
});

describe('BoutonVlc : sur Mac', () => {
    test('le lien télécharge une liste de lecture nommée d\'après le film', () => {
        render(<BoutonVlc movie={makeMovie({ title: 'Hana-bi' })} origine={ORIGINE} userAgent={MAC} />);

        expect(leLien()).toHaveAttribute('download', 'Hana-bi.m3u');
    });

    test('la liste de lecture contient le titre et l\'adresse du film', () => {
        render(<BoutonVlc movie={makeMovie({ id: 3, title: 'Hana-bi' })} origine={ORIGINE} userAgent={MAC} />);

        const href = leLien().getAttribute('href') ?? '';
        expect(href.startsWith(DEBUT_M3U)).toBe(true);
        expect(decodeURIComponent(href.slice(DEBUT_M3U.length))).toBe(
            '#EXTM3U\n#EXTINF:-1,Hana-bi\nhttp://192.168.1.105:5173/api/movies/3/stream\n',
        );
    });

    test('utilise le titre du fichier quand le film n\'est pas identifié', () => {
        render(
            <BoutonVlc
                movie={makeMovie({ title: null, parsedTitle: 'Truc Introuvable' })}
                origine={ORIGINE}
                userAgent={MAC}
            />,
        );

        expect(leLien()).toHaveAttribute('download', 'Truc Introuvable.m3u');
    });
});

describe('BoutonVlc : style', () => {
    test('a la classe bouton-principal quand principal est vrai', () => {
        render(<BoutonVlc movie={makeMovie()} principal origine={ORIGINE} userAgent={MAC} />);

        expect(leLien()).toHaveClass('bouton-principal');
    });

    test('n\'a pas cette classe par défaut', () => {
        render(<BoutonVlc movie={makeMovie()} origine={ORIGINE} userAgent={MAC} />);

        expect(leLien()).not.toHaveClass('bouton-principal');
    });
});
