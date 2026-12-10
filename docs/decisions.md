# Mes choix techniques

## 1. Un site web
Un serveur tourne sur mon Mac et je regarde ma bibliothèque dans le navigateur, depuis n'importe quel appareil de la maison.
Pas un vrai logiciel comme Kodi : trop long à faire, surtout pour le téléphone.

## 2. Node.js et TypeScript
J'ai commencé en JavaScript puis je suis passé à TypeScript, parce qu'il est très demandé en entreprise et que je voulais l'apprendre sur un vrai projet.

## 3. Fastify
Pour les routes de l'API. Plus récent et plus rapide qu'Express, et mieux fait pour TypeScript.

## 4. SQLite
Toute la base tient dans un fichier, rien à installer. Pour quelques centaines de films, PostgreSQL ou MySQL ne servent à rien.

## 5. TMDB
Pour le titre, l'affiche, le résumé, la note et le casting. Gratuit, complet, et en français. Le jeton reste dans `.env`, jamais sur GitHub. TMDB demande d'être cité, d'où le logo en bas du site.
IMDb n'a pas d'accès gratuit simple.

## 6. Les films non trouvés restent affichés
Si TMDB ne trouve pas un film, je le garde avec le titre deviné depuis le nom du fichier. Il est sur mon disque, donc il doit être dans ma bibliothèque.

## 7. Les tests avec Vitest
J'écris le test avant le code. Les tests n'appellent jamais le vrai TMDB ni mon vrai disque : je passe de fausses fonctions (`fetchFn`, `scanFn`…), donc tout passe en quelques secondes.
Jest était plus long à configurer avec TypeScript.

## 8. GitHub Actions
À chaque pull request : types et tests pour le serveur, lint, tests et build pour le site. Je ne merge que si c'est vert.
En octobre, le budget Actions de l'organisation Epitech était épuisé : je lançais les vérifications à la main.

## 9. React et Vite
React pour découper la page en composants, Vite parce qu'il démarre et recharge instantanément, Oxlint parce qu'il est rapide. Le CSS est écrit à la main, pas besoin de Tailwind pour quelques écrans.

## 10. L'organisation du code
Un rôle par dossier : `components/` et `lib/` pour le site, `src/` et `scripts/` pour le serveur, les réglages dans `.env`. `npm run dev` lance tout.
Au début, les tests étaient à côté des fichiers testés. Je les ai regroupés dans `tests/` (même organisation que `src/`) parce que je ne voyais plus l'architecture.

## 11. La lecture : dans le site si possible, sinon VLC
Les MP4 compatibles se lisent dans le site, avec leurs sous-titres `.srt`. Les autres s'ouvrent dans VLC, sans conversion.
Sur mes 12 films, seuls 2 passaient tels quels dans un navigateur, et certains font plus de 30 Go : tout convertir prendrait trop de place. Convertir pendant la lecture (comme Plex) viendra peut-être plus tard.

## 12. Docker
Une seule image avec le site et le serveur, sur un seul port. Les disques sont branchés en lecture seule, la base est dans un volume. `docker compose up` et c'est lancé.
Deux conteneurs (Nginx + API), c'était de la configuration en plus pour rien.

## 13. Le casting
Une table `movie_cast` à part, puisqu'un film a plusieurs acteurs. Un acteur dans deux films est enregistré deux fois : ça ira tant que je n'ai pas de page par acteur.

## 14. La reprise de lecture
Le lecteur envoie sa position régulièrement, le serveur la garde dans une table `progress`. La première minute ne compte pas, et à 95 % le film est marqué vu.
Dans la base et pas dans le navigateur, pour reprendre sur l'iPhone un film commencé sur le Mac. Les films ouverts dans VLC ne sont pas suivis.

## 15. Les favoris
Une table `favorites` à part, pour que la synchro ne les efface jamais. Pas de liste « À voir » : tout mon dossier de films en est déjà une.

## 16. Le dossier EpiKodi
Tous mes médias sont dans un dossier `EpiKodi` (`films/`, puis `musiques/`…), choisi dans les Paramètres du site. La base garde les chemins à partir de ce dossier, donc je peux le déplacer sans rien perdre. Un film qui disparaît est caché, pas supprimé.
Dans Docker, mes disques sont branchés en lecture seule sous `/hote`.

## 17. Les Paramètres et la synchro automatique
« Actualiser » est passé dans les Paramètres, avec le nombre de films, la dernière synchro et un menu pour synchroniser tout seul. On peut aussi supprimer les films cachés, avec une confirmation.
Surveiller le dossier en continu marche mal sur un disque externe : une vérification toutes les minutes suffit.
