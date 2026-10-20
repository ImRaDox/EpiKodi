# Décisions techniques

> Une ligne de contexte, la décision, l'alternative écartée et pourquoi. À compléter à chaque choix important.
> Dernière mise à jour : 20/10/2026

## 1. Application web plutôt que logiciel natif (C++)

- **Décision :** EpiKodi est une application web : un serveur sur le PC, une interface consultée dans un navigateur.
- **Pourquoi :** la bibliothèque doit être accessible depuis un téléphone sans rien installer, et je maîtrise mieux l'écosystème web pour avancer vite sur plusieurs mois.
- **Écarté :** application C++ native (plus proche de Kodi, mais interface et accès réseau beaucoup plus lourds à mettre en place).

## 2. Backend en Node.js avec TypeScript

- **Décision :** Node.js (modules ES) en TypeScript. Node exécute directement les fichiers `.ts` (il ignore les types), et `tsc` ne sert qu'à vérifier les types, en local et dans la CI.
- **Pourquoi :** le projet dure plusieurs mois et manipule des objets qui circulent partout (film, réponse TMDB, ligne de la base). Les types détectent les fautes de nom de propriété avant l'exécution : nous en avons eu un exemple réel (`film.poster_path` au lieu de `film.posterUrl`).
- **Écarté :** JavaScript seul (plus rapide au début, mais ces erreurs ne seraient détectées que par les tests, ou pas du tout).

## 3. Serveur API avec Fastify

- **Décision :** Fastify pour exposer l'API HTTP.
- **Pourquoi :** types TypeScript natifs, `app.inject` pour tester sans réseau ni port (comme les autres tests), plugins mûrs (fichiers statiques, CORS…), bonnes performances pour le streaming.
- **Écarté :**

| Option | Raison du refus |
|---|---|
| Next.js | Pensé pour le rendu de pages et le serverless ; peu adapté à un serveur durable qui scanne, synchronise, lance FFmpeg et streame. |
| NestJS | Repose sur les décorateurs, incompatibles avec l'exécution directe de TypeScript (`erasableSyntaxOnly`) ; trop lourd pour ce projet. |
| Express | Très répandu mais pas de types natifs, validation et tests moins directs. |
| Hono | Alternative crédible (légère, typée) ; Fastify retenu pour son écosystème de plugins. |

## 4. SQLite avec better-sqlite3

- **Décision :** SQLite via `better-sqlite3`.
- **Pourquoi :** un seul fichier de base, aucun serveur à installer, largement suffisant pour une bibliothèque personnelle. L'API synchrone de better-sqlite3 est simple à lire.

## 5. Les films non identifiés restent en base

- **Décision :** si TMDB ne trouve rien, le film est quand même enregistré avec les champs TMDB à `null`.
- **Pourquoi :** évite de réinterroger TMDB à chaque scan et permet de les afficher (titre deviné depuis le nom du fichier).

## 6. Métadonnées via TMDB

- **Décision :** API TMDB v3, clé lue depuis un fichier `.env` (jamais commité).
- **Pourquoi :** gratuite, très complète (affiche, synopsis, casting, note), en français.
- **Contrainte :** l'attribution TMDB est obligatoire (voir le README).

## 7. Tests avec Vitest, développement guidé par les tests

- **Décision :** Vitest, un fichier de test à côté de chaque fichier de code. Les tests n'appellent jamais la vraie API TMDB : on injecte un faux `fetch`.
- **Pourquoi :** tests rapides et reproductibles, sans réseau ni clé API. Les dossiers de test sont temporaires (`mkdtemp`) et la base de test est en mémoire. Un test à côté de son fichier se met à jour en même temps que lui, et ses imports restent courts.
- **Écarté :** un dossier `tests/` séparé (chaque test loin de son code, imports en `../../src/...`).

## 8. Intégration continue avec GitHub Actions

- **Décision :** à chaque PR vers `main`, deux jobs : `backend` (`npm ci`, vérification des types, tests) et `frontend` (`npm ci`, lint, tests, build).
- **Pourquoi :** le code est déjà sur GitHub, rien à héberger. `npm ci` installe exactement ce qu'indique `package-lock.json`, donc des résultats reproductibles.
- **Limite :** nous n'avons pas les droits administrateur pour rendre le check obligatoire. Règle d'équipe de remplacement : on ne merge qu'une PR dont la CI est verte.
- **Incident (20/10/2026) :** le budget GitHub Actions de l'organisation EpitechPGE2-2026 est épuisé : les jobs ne démarrent plus (« The job was not started because an Actions budget is preventing further use »). Seuls les administrateurs de l'organisation peuvent le relever. En attendant, règle de remplacement : avant de merger, on lance en local les mêmes commandes que la CI (`backend` : `npm ci`, `npm run typecheck`, `npm test` ; `frontend` : `npm ci`, `npm run lint`, `npm test`, `npm run build`) et on colle le résumé en commentaire de la PR. Au retour du budget, on vérifie que les deux jobs repassent au vert sur `main`.

## 9. Une branche par fonctionnalité, fusion par pull request

- **Décision :** une branche par sujet (`feature/…`, `fix/…`, `ci/…`), une PR, un merge sur `main` avec **Squash and merge** (un commit par PR).
- **Pourquoi :** `main` reste toujours dans un état qui fonctionne, et chaque PR raconte une seule chose. Le squash garde un historique lisible (une ligne par fonctionnalité) et évite qu'un commit intermédiaire cassé atterrisse sur `main`. Le détail des commits reste consultable dans la PR.
- **Écarté :** « Create a merge commit » (historique encombré de commits de fusion) et « Rebase and merge » (garde tous les commits de travail sur `main`).

## 10. Frontend : Vite, React, TypeScript, CSS simple

- **Décision :** Vite + React + TypeScript, lint avec Oxlint, CSS écrit à la main (variables CSS, sans framework), polices Barlow installées dans le projet (`@fontsource`).
- **Pourquoi :** React est l'outil le plus documenté pour une interface interactive ; Vite démarre instantanément et sait rediriger `/api` vers le backend. Oxlint vérifie le code en quelques millisecondes. Polices locales : le serveur doit fonctionner sans Internet.
- **Écarté :** ESLint (plus lent, plus de configuration) ; Tailwind ou une bibliothèque de composants (une dépendance de plus pour une interface de quelques écrans) ; Google Fonts (dépend d'Internet).

## 11. Organisation du code

- **Décision :** `frontend/src/components/` pour les morceaux d'écran, `frontend/src/lib/` pour les fonctions sans affichage, `backend/src/` pour la logique, `backend/scripts/` pour les commandes (`npm run sync`). Les réglages (`PORT`, `DB_PATH`, `MEDIA_DIR`) sont lus dans l'environnement par `backend/src/config.ts`.
- **Pourquoi :** chaque dossier a un seul rôle ; les réglages ne sont plus écrits en dur, ce qui permet de lancer le projet ailleurs (Docker) sans toucher au code.
