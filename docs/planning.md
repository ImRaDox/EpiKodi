# Planning

> Feuille de route vivante, à mettre à jour à la fin de chaque jalon. Le suivi quotidien se fait dans le tableau Kanban GitHub Projects ; ce document donne la vue d'ensemble.
> Dernière mise à jour : 14/10/2026

## Jalons

| # | Jalon | Contenu | Statut | Date cible |
|---|---|---|---|---|
| 1 | Bibliothèque | Scanner, parser, recherche TMDB, base SQLite, synchronisation, CLI | ✅ Terminé | — |
| 2 | Qualité | Tests (Vitest), CI GitHub Actions, TypeScript, décisions documentées | ✅ Terminé | — |
| 3 | API | `GET /api/movies`, `GET /api/movies/:id`, `server.ts` | ✅ Terminé | — |
| 4 | Interface web | Vite + React : grille d'affiches, fiche film, attribution TMDB | ⏳ À faire | à fixer |
| 5 | Lecture | Lecture directe (Range), `ffprobe`, MKV en HLS via FFmpeg | ⏳ À faire | à fixer |
| 6 | Confort | Recherche, filtres, synchronisation depuis l'interface, dossier configurable | ⏳ À faire | à fixer |
| 7 | Comptes | Utilisateurs, authentification, historique de visionnage | ⏳ À faire | à fixer |
| 8 | Finition | Import Letterboxd (CSV), accessibilité, documentation, démonstration | ⏳ À faire | à fixer |

## Risques

| Risque | Parade |
|---|---|
| Le transcodage MKV est lent sur certaines machines | Mesure déjà faite (7× à 20× temps réel sur Mac) ; choisir lecture directe ou remux quand c'est possible |
| Films non reconnus par TMDB (accents, année décalée) | Recherche tolérante prévue (titre sans accents, puis sans année) |
| Bibliothèque accessible à tout le réseau local | Comptes utilisateurs au jalon 7 |
| Dépassement de calendrier | Livrer par tranches verticales utilisables à chaque jalon |

## Questions ouvertes

- Travail seul ou en groupe : répartition des tâches à fixer.
- Dates clés et critères d'évaluation du projet : à renseigner dans le tableau.
