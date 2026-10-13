# EpiKodi

![CI](https://github.com/EpitechPGE2-2026/G-PRO-300-LIL-3-1-g3internship-31/actions/workflows/ci.yml/badge.svg)

Media center web inspiré de Kodi : scanne un dossier de films, récupère leurs informations sur TMDB et les présente dans une bibliothèque consultable depuis un navigateur.

Périmètre et priorités : [`scope.md`](scope.md). Choix techniques : [`docs/decisions.md`](docs/decisions.md).

## Lancer le projet

```bash
cd backend
npm install
cp .env.example .env    # puis renseigner TMDB_TOKEN dans .env
npm test
```

## TMDB

This product uses the TMDB API but is not endorsed or certified by TMDB.