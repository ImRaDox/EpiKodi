# Décisions 

## 1. Application web plutôt que logiciel natif (C++)

- **Décision :** EpiKodi est une application web : un serveur sur le PC, une interface consultée dans un navigateur.
- **Pourquoi :** la bibliothèque doit être accessible depuis un téléphone sans rien installer, et je maîtrise mieux l'écosystème web pour avancer vite sur plusieurs mois.
- **Écarté :** application C++ native (plus proche de Kodi, mais interface et accès réseau beaucoup plus lourds à mettre en place).

## 2. Backend en Node.js

- **Décision :** Node.js (modules ES), un seul langage (JavaScript) du serveur à l'interface.
- **Écarté :** TypeScript pour l'instant, le temps de prendre en main les bases du web.

## 3. Express ou Fastify : à trancher

- **Statut :** non décidé, à choisir avant d'écrire l'API.
- **Pistes :** Express (très répandu, beaucoup de ressources) ou Fastify (plus performant, validation intégrée).

## 4. SQLite avec better-sqlite3

- **Décision :** SQLite via `better-sqlite3`.
- **Pourquoi :** un seul fichier de base, aucun serveur à installer, largement suffisant pour une bibliothèque personnelle. L'API synchrone de better-sqlite3 est simple à lire.
- **Écarté :** PostgreSQL / MySQL (un serveur à installer et administrer pour rien à cette échelle) ; `node:sqlite` (intégré à Node mais plus récent, moins de documentation).

## 5. Métadonnées via TMDB

- **Décision :** API TMDB v3, clé lue depuis un fichier `.env` (jamais commité).
- **Pourquoi :** gratuite, très complète (affiche, synopsis, casting, note), en français.
- **Contrainte :** l'attribution TMDB est obligatoire (voir le README).

## 6. Tests avec Vitest, développement guidé par les tests

- **Décision :** Vitest, un fichier de test à côté de chaque fichier de code. Les tests n'appellent jamais la vraie API TMDB : on injecte un faux `fetch`.
- **Pourquoi :** tests rapides et reproductibles, sans réseau ni clé API. Les dossiers de test sont temporaires (`mkdtemp`) et la base de test est en mémoire.

## 7. Intégration continue avec GitHub Actions

- **Décision :** à chaque PR vers `main`, `npm ci` puis `npm test` dans `backend/`.
- **Pourquoi :** le code est déjà sur GitHub, rien à héberger. `npm ci` installe exactement ce qu'indique `package-lock.json`, donc des résultats reproductibles.
- **Limite :** nous n'avons pas les droits administrateur pour rendre le check obligatoire. Règle d'équipe de remplacement : on ne merge qu'une PR dont la CI est verte.
