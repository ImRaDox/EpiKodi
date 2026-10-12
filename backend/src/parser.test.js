import { describe, test, expect } from 'vitest';
import { parseFilename } from './parser.js';

// parseFilename(nom) doit renvoyer { title, year }
//   - title : le titre nettoyé (points et underscores remplacés par des espaces)
//   - year  : l'année en nombre, ou null si on n'en trouve pas

describe('parseFilename : cas courants', () => {
  test.each([
    [
      'Tropa.de.Elite.2007.BluRay.1080p.DTS-HD.MA.5.1.AVC.REMUX-FraMeSToR.mkv',
      { title: 'Tropa de Elite', year: 2007 },
    ],
    [
      'I Am Cuba 1964 BluRay.mkv',
      { title: 'I Am Cuba', year: 1964 },
    ],
    [
      'The_Godfather_1972_720p.mp4',
      { title: 'The Godfather', year: 1972 },
    ],
    [
      'Film (2010) [1080p].mkv',
      { title: 'Film', year: 2010 },
    ],
    [
      'Inception.2010.mkv',
      { title: 'Inception', year: 2010 },
    ],
  ])('%s', (nom, attendu) => {
    expect(parseFilename(nom)).toEqual(attendu);
  });
});

describe('parseFilename : le titre contient un nombre', () => {
  test.each([
    // L'année du film est la dernière, pas la première.
    [
      '1917.2019.1080p.BluRay.x264.mkv',
      { title: '1917', year: 2019 },
    ],
    [
      '2001.A.Space.Odyssey.1968.1080p.mkv',
      { title: '2001 A Space Odyssey', year: 1968 },
    ],
    [
      'Blade Runner 2049 (2017).mkv',
      { title: 'Blade Runner 2049', year: 2017 },
    ],
  ])('%s', (nom, attendu) => {
    expect(parseFilename(nom)).toEqual(attendu);
  });
});

describe('parseFilename : cas limites', () => {
  test.each([
    // Pas d'année : on garde tout le titre et year vaut null.
    [
      'Mon Film.mkv',
      { title: 'Mon Film', year: null },
    ],
    // Un nombre plausible mais trop futuriste n'est pas une année de sortie.
    // (Ce test dépend de la règle que tu choisis pour les années valides.)
    [
      'Blade Runner 2049.mkv',
      { title: 'Blade Runner 2049', year: null },
    ],
    // Extension en majuscules.
    [
      'FILM.2010.MKV',
      { title: 'FILM', year: 2010 },
    ],
    // Le scanner renvoie des chemins complets : seul le nom du fichier compte.
    [
      '/Users/toi/films/Inception.2010.1080p.mkv',
      { title: 'Inception', year: 2010 },
    ],
    // Un dossier au nom piégé ne doit pas influencer le résultat.
    [
      '/Users/toi/films/1999/Matrix.1999.mkv',
      { title: 'Matrix', year: 1999 },
    ],
  ])('%s', (nom, attendu) => {
    expect(parseFilename(nom)).toEqual(attendu);
  });
});