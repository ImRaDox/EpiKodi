import { describe, test, expect } from 'vitest';
import { adresseFilm, lienVlcIphone, contenuM3u, estIphone } from '../../src/lib/vlc.ts';

describe('adresseFilm', () => {
    test('construit l\'adresse de la route /stream à partir de l\'origine du site', () => {
        expect(adresseFilm(5, 'http://192.168.1.105:5173')).toBe('http://192.168.1.105:5173/api/movies/5/stream');
    });

    test('marche aussi avec localhost', () => {
        expect(adresseFilm(12, 'http://localhost:5173')).toBe('http://localhost:5173/api/movies/12/stream');
    });
});

describe('lienVlcIphone', () => {
    test('demande à VLC de lire l\'adresse, encodée', () => {
        expect(lienVlcIphone('http://192.168.1.105:5173/api/movies/5/stream')).toBe(
            'vlc-x-callback://x-callback-url/stream?url=http%3A%2F%2F192.168.1.105%3A5173%2Fapi%2Fmovies%2F5%2Fstream',
        );
    });
});

describe('contenuM3u', () => {
    test('écrit une liste de lecture avec le titre et l\'adresse', () => {
        expect(contenuM3u('Hana-bi', 'http://localhost:5173/api/movies/3/stream')).toBe(
            '#EXTM3U\n#EXTINF:-1,Hana-bi\nhttp://localhost:5173/api/movies/3/stream\n',
        );
    });

    test('garde les accents et la ponctuation du titre', () => {
        const contenu = contenuM3u('Rashōmon : l\'été', 'http://localhost:5173/api/movies/8/stream');

        expect(contenu).toContain('#EXTINF:-1,Rashōmon : l\'été\n');
    });
});

describe('estIphone', () => {
    test('vrai pour Safari sur iPhone', () => {
        const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
        expect(estIphone(iphone)).toBe(true);
    });

    test('vrai pour un iPad qui se présente comme iPad', () => {
        const ipad = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
        expect(estIphone(ipad)).toBe(true);
    });

    test('faux pour Safari sur Mac', () => {
        const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
        expect(estIphone(mac)).toBe(false);
    });

    test('faux pour Firefox sur Mac', () => {
        const firefox = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0';
        expect(estIphone(firefox)).toBe(false);
    });
});
