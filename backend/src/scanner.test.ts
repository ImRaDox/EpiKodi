import { test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scanDirectory } from './scanner.ts';

let dossierTest: string;

// Avant chaque test : un dossier temporaire vide, hors de ton projet.
beforeEach(async () => {
  dossierTest = await mkdtemp(path.join(tmpdir(), 'epikodi-'));
});

// Après chaque test : on supprime tout.
afterEach(async () => {
  await rm(dossierTest, { recursive: true, force: true });
});

// Crée de faux fichiers vides (et leurs sous-dossiers) dans le dossier de test.
async function creerFichiers(fichiers: string[]) {
  for (const relatif of fichiers) {
    const complet = path.join(dossierTest, relatif);
    await mkdir(path.dirname(complet), { recursive: true });
    await writeFile(complet, '');
  }
}

test('trouve les vidéos, sous-dossiers compris, et ignore le reste', async () => {
  await creerFichiers(['film1.mp4', 'notes.txt', 'sous-dossier/film2.mkv']);

  const resultat = await scanDirectory(dossierTest);

  expect(resultat.sort()).toEqual(
    [
      path.join(dossierTest, 'film1.mp4'),
      path.join(dossierTest, 'sous-dossier', 'film2.mkv'),
    ].sort()
  );
});

test('trouve les vidéos dans des sous-dossiers imbriqués', async () => {
  await creerFichiers(['a/b/c/film.mkv']);

  const resultat = await scanDirectory(dossierTest);

  expect(resultat).toEqual([path.join(dossierTest, 'a', 'b', 'c', 'film.mkv')]);
});

test('renvoie un tableau vide si le dossier ne contient aucune vidéo', async () => {
  await creerFichiers(['notes.txt', 'image.jpg']);

  const resultat = await scanDirectory(dossierTest);

  expect(resultat).toEqual([]);
});

test('détecte les extensions en majuscules', async () => {
  await creerFichiers(['FILM.MKV']);

  const resultat = await scanDirectory(dossierTest);

  expect(resultat).toEqual([path.join(dossierTest, 'FILM.MKV')]);
});

test('ignore les fichiers cachés créés par macOS (._)', async () => {
  await creerFichiers(['film.mkv', '._film.mkv']);

  const resultat = await scanDirectory(dossierTest);

  expect(resultat).toEqual([path.join(dossierTest, 'film.mkv')]);
});

test('lève une erreur si le dossier n\'existe pas', async () => {
  await expect(scanDirectory(path.join(dossierTest, 'inexistant'))).rejects.toThrow();
});