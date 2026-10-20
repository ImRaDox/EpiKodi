# Contribuer à EpiKodi

Règles de travail. Les raisons des choix techniques sont dans [`docs/decisions.md`](docs/decisions.md).

## Installation

Version de Node : celle de [`.nvmrc`](.nvmrc) (Node 24).

```bash
cd backend
npm install
cp .env.example .env   # puis renseigner TMDB_TOKEN et MEDIA_DIR (ne jamais le commiter)
npm test
npm run typecheck
npm run sync           # synchronise MEDIA_DIR avec TMDB (ou : npm run sync -- <dossier>)
npm start              # API sur http://localhost:3000

cd ../frontend
npm install
npm test
npm run lint
npm run dev            # site sur http://localhost:5173
```

Pour lancer le serveur et le site ensemble, dans un seul terminal, depuis la racine du dépôt :

```bash
npm install            # une seule fois, installe l'outil qui lance les deux
npm run dev            # API (port 3000) + site (http://localhost:5173) ; Ctrl + C arrête les deux
npm run sync           # raccourci vers la synchronisation du backend
```

## Workflow Git

1. Partir d'un `main` à jour : `git switch main && git pull`.
2. Créer **une branche par sujet** : `feature/<sujet>`, `fix/<sujet>`, `docs/<sujet>`, `ci/<sujet>`, `chore/<sujet>`.
3. Commiter par petites étapes, en ajoutant **explicitement** les fichiers (`git add <fichiers>`, jamais `git add .`).
4. Pousser la branche et ouvrir une **pull request** vers `main`.
5. Attendre la **CI verte** (tests + vérification des types) avant de fusionner : nous n'avons pas les droits pour rendre ce contrôle obligatoire, c'est donc une règle d'équipe.
6. Fusionner avec **Squash and merge**, puis supprimer la branche.

On ne pousse jamais directement sur `main`, et on n'utilise jamais `git push --force`.

## Messages de commit

Format : `type: description courte, à l'impératif ou au présent`.

| Type | Usage |
|---|---|
| `feat` | nouvelle fonctionnalité |
| `fix` | correction de bug |
| `test` | ajout ou modification de tests |
| `refactor` | changement interne sans effet visible |
| `docs` | documentation |
| `ci` | pipeline GitHub Actions |
| `chore` | maintenance, dépendances, configuration |

Exemple : `feat: ajoute la route GET /api/movies/:id`.

## Développement guidé par les tests (TDD)

1. Écrire d'abord le test, le voir échouer (rouge).
2. Écrire le plus petit code qui le fait passer (vert).
3. Nettoyer si besoin, tests toujours verts.

Les tests n'utilisent jamais le vrai réseau (TMDB), le vrai disque de films ni la vraie base : on injecte des faux (`fetchFn`, `scanFn`, `searchFn`) et on utilise une base SQLite en mémoire.

## Règles de code

- TypeScript strict : pas de `any`, pas de `@ts-ignore`.
- Colonnes SQL et propriétés JavaScript en camelCase.
- Requêtes SQL toujours paramétrées (`?` ou `@nom`), jamais de valeurs insérées avec `${}`.
- L'API ne révèle jamais `filePath` (chemin du fichier sur le disque).

## Secrets

Le jeton TMDB vit uniquement dans `backend/.env`, ignoré par Git. Il ne doit apparaître ni dans un commit, ni dans une issue, ni dans un message.
