# Mes choix techniques

Pour chaque choix : ce que j'ai décidé, pourquoi, et ce que j'ai laissé de côté.

## 1. Un site web plutôt qu'un logiciel à installer

**Ce que j'ai choisi :** EpiKodi est un site. Un serveur tourne sur mon ordinateur, et je consulte ma bibliothèque de films dans un navigateur.

**Pourquoi :** je voulais pouvoir parcourir mes films depuis mon téléphone ou un autre ordinateur de la maison, sans rien installer dessus. Et je connais mieux le web que les autres technologies, donc j'avance plus vite.

**Ce que j'ai écarté :** un vrai logiciel comme Kodi, écrit en C++ par exemple. Ça aurait été plus proche de l'original, mais faire l'interface et l'accès depuis le téléphone m'aurait pris beaucoup plus de temps.

## 2. Node.js et TypeScript pour le serveur

**Ce que j'ai choisi :** le serveur tourne avec Node.js et il est écrit en TypeScript, comme le site.

**Pourquoi :** j'ai commencé le projet en JavaScript, puis on m'a conseillé de passer à TypeScript. J'ai suivi ce conseil parce que TypeScript est très utilisé en entreprise et demandé dans beaucoup d'offres : je voulais l'apprendre sur un vrai projet plutôt que dans un exercice.

**Ce que j'ai écarté :** rester en JavaScript, c'était plus simple au départ, mais je serais passé à côté d'un outil que je vais retrouver plus tard.

## 3. Fastify pour l'API

**Ce que j'ai choisi :** Fastify, pour créer les routes de mon serveur (`GET /api/movies`, `POST /api/sync`…).

**Pourquoi :** en cherchant sur internet, Fastify est ressorti comme le plus adapté à TypeScript. Il est aussi plus récent et plus rapide qu'Express, l'outil le plus utilisé pour ce genre de serveur.

**Ce que j'ai écarté :** Express. C'est le plus connu, avec beaucoup de tutoriels, mais il est plus ancien et moins pratique avec TypeScript.

## 4. SQLite pour la base de données

**Ce que j'ai choisi :** SQLite, avec la bibliothèque `better-sqlite3`.

**Pourquoi :** toute la base tient dans un seul fichier (`epikodi.sqlite`), sans serveur de base de données à installer ni à configurer. Pour une bibliothèque de films personnelle, c'est largement suffisant. Et si je veux repartir de zéro, je supprime le fichier et je relance une synchronisation.

**Ce que j'ai écarté :** PostgreSQL ou MySQL. Ce sont des bases plus puissantes, mais il faut installer et faire tourner un serveur à côté, ce qui est inutile pour quelques centaines de films.

## 5. TMDB pour les informations des films

**Ce que j'ai choisi :** l'API de TMDB (The Movie Database). Pendant la synchronisation, le serveur cherche chaque film sur TMDB et récupère son titre, son affiche, son résumé et sa note.

**Pourquoi :** c'est gratuit, très complet, et les informations existent en français. Mon jeton d'accès est rangé dans le fichier `.env`, qui n'est jamais envoyé sur GitHub.

**Contrainte :** TMDB oblige à le citer. C'est pour ça qu'il y a leur logo et une phrase en bas du site.

**Ce que j'ai écarté :** IMDb, plus connu, mais qui ne propose pas d'accès gratuit et simple à ses données pour ce genre de projet.

## 6. Les films non trouvés sur TMDB restent dans la bibliothèque

**Ce que j'ai choisi :** quand TMDB ne trouve pas un film, je l'enregistre quand même, avec le titre et l'année devinés à partir du nom du fichier. Il apparaît dans la grille avec « Pas d'affiche ».

**Pourquoi :** le film est bien sur mon disque, donc il doit apparaître dans ma bibliothèque. Ça évite aussi de redemander ce film à TMDB à chaque synchronisation. Et le bouton Letterboxd lance une recherche avec son titre, ce qui m'aide à l'identifier.

**Ce que j'ai écarté :** ignorer ces films. La bibliothèque aurait été incomplète, sans que je sache lesquels manquent.


## 7. Les tests avec Vitest

**Ce que j'ai choisi :** Vitest pour les tests, sur le serveur comme sur le site. J'écris le test avant le code. Chaque fichier de test est rangé à côté du fichier qu'il teste.

**Pourquoi :** mes tests ne dépendent de rien d'extérieur. Ils n'appellent jamais le vrai TMDB, ne lisent pas mon vrai dossier de films et n'ont pas besoin du serveur. À la place, je donne à mon code de fausses fonctions (`fetchFn`, `scanFn`…) qui répondent ce que je veux. Je peux donc tester les cas difficiles, comme un serveur qui ne répond pas, et tous mes tests passent en quelques secondes.

**Ce que j'ai écarté :** Jest, plus ancien et plus long à configurer avec TypeScript. Vitest fonctionne directement avec Vite, que j'utilise déjà pour le site.

## 8. La vérification automatique avec GitHub Actions

**Ce que j'ai choisi :** à chaque pull request, GitHub Actions installe le projet et lance les vérifications. Pour le serveur : les types et les tests. Pour le site : le lint, les tests et la construction du site.

**Pourquoi :** le code est déjà sur GitHub, donc il n'y a rien à installer ailleurs. Comme ça, je sais qu'une modification ne casse rien avant de la fusionner dans `main`.

**Limite :** je n'ai pas les droits pour rendre cette vérification obligatoire sur le dépôt. Je me suis donc fixé une règle : je ne fusionne une pull request que si la vérification est passée.

**Incident (octobre 2026) :** le budget GitHub Actions de l'organisation Epitech a été épuisé, et les vérifications ne démarraient plus du tout. En attendant, je lance les mêmes commandes sur mon ordinateur avant de fusionner.

## 9. React et Vite pour le site

**Ce que j'ai choisi :** le site est fait avec React, en TypeScript, et lancé avec Vite. Le style est écrit à la main en CSS, sans bibliothèque. Pour vérifier le code, j'utilise Oxlint.

**Pourquoi :** React découpe la page en morceaux réutilisables (une carte de film, la grille, la fenêtre…), et c'est l'outil le plus utilisé pour ce genre d'interface. Vite démarre en un instant et recharge la page dès que je sauvegarde. J'ai choisi Oxlint parce qu'il est très rapide. Et j'ai installé les polices directement dans le projet, pour que le site fonctionne même sans internet.

**Ce que j'ai écarté :** une bibliothèque de style comme Tailwind, inutile pour quelques écrans : j'ai préféré écrire mon CSS moi-même pour l'instant.

## 10. L'organisation du code

**Ce que j'ai choisi :** chaque dossier a un seul rôle.
- Site : `components/` pour les morceaux de la page (carte, grille, fenêtre…), `lib/` pour les petites fonctions sans affichage (le lien Letterboxd, le titre à afficher).
- Serveur : `src/` pour la logique, `scripts/` pour les commandes comme `npm run sync`.
- Les réglages (port, emplacement de la base, dossier de films) sont dans le fichier `.env`, et plus écrits directement dans le code.
- `npm run dev`, à la racine, lance le serveur et le site en même temps.
- Les tests sont tous dans un dossier `tests/`, à côté de `src/`, avec la même organisation à l'intérieur (`tests/components/` pour `src/components/`…).

**Pourquoi :** au début, tous mes fichiers étaient au même endroit et je m'y perdais. Maintenant, je sais tout de suite où chercher. Les réglages dans `.env` me permettront aussi de lancer le projet ailleurs, avec Docker par exemple, sans toucher au code.

**Ce que j'ai changé en route :** au début, chaque test était à côté du fichier qu'il teste. Avec le temps, `src/` contenait autant de tests que de code et je ne voyais plus l'architecture. Je les ai donc regroupés dans `tests/`. Comme l'organisation est la même des deux côtés, je retrouve quand même tout de suite le test d'un fichier.

## 11. La lecture des films : dans le navigateur quand c'est possible, sinon dans VLC

**Ce que j'ai choisi :** je regarde mes films dans mon navigateur, sur Mac comme sur iPhone. Les films déjà compatibles (des MP4 avec une vidéo H.264 et un son AAC) se lisent directement dans le site, et ça marche dans tous les navigateurs. Pour tous les autres, un bouton « Ouvrir dans VLC » envoie le fichier d'origine à VLC, sans le convertir.

**Pourquoi :** j'ai analysé mes films avec `ffprobe`. Sur 12 films, 10 sont des MKV et seulement 2 se lisent tels quels dans un navigateur. Les autres demanderaient de changer leur format, voire de les convertir entièrement, et beaucoup ont des sous-titres en image qu'un navigateur ne sait pas afficher. Certains fichiers dépassent 30 Go, et je n'ai pas la place sur mon disque pour en garder une version convertie. VLC lit tous mes films en qualité d'origine, avec leurs sous-titres et leurs pistes audio, et mon Mac n'a aucun calcul à faire.

**Limites :** il faut quitter le site pour regarder un film dans VLC. Les sous-titres en fichier `.srt` rangés à côté du film ne sont pas chargés automatiquement, et EpiKodi ne sait pas où je me suis arrêté. Sur Mac, VLC ne s'ouvre pas tout seul depuis un lien : il faut passer par un petit fichier de liste de lecture.

**Ce que j'ai écarté :**
- convertir toute ma bibliothèque à l'avance : il faudrait deux fois plus de place sur mon disque ;
- convertir les films pendant la lecture, par petits morceaux (HLS, avec FFmpeg), dès maintenant. C'est ce que font Jellyfin et Plex, mais c'est long à mettre en place. Je le garde pour plus tard, pour lire de plus en plus de films dans le site sans passer par VLC.

## 12. Docker pour lancer EpiKodi

**Ce que j'ai choisi :** une seule image Docker contient le site et le serveur. Le site est construit pendant la création de l'image, et c'est le serveur qui l'envoie, avec l'API, sur un seul port. Mes films sont branchés en lecture seule, et la base est rangée dans un volume pour ne pas être perdue quand le conteneur est recréé. On lance tout avec `docker compose up`.

**Pourquoi :** avant, il fallait installer Node, les dépendances du site et du serveur, puis lancer `npm run dev`. Avec Docker, il suffit d'avoir Docker. J'ai utilisé un Dockerfile en plusieurs étapes : les outils qui servent seulement à construire (Vite, TypeScript, et le compilateur pour SQLite) restent dans des étapes intermédiaires, et l'image finale ne garde que le nécessaire.

**Limites :** la base du conteneur est séparée de celle de mon Mac, parce que le chemin des films n'est pas le même. Il faut donc une synchronisation au premier lancement. Et Docker ne remplace pas `npm run dev` pour coder : je garde les deux.

**Ce que j'ai écarté :** deux conteneurs, un pour le site avec un serveur web comme Nginx et un pour l'API. C'est plus courant dans les gros projets, mais pour moi ça faisait une configuration en plus, alors que mon serveur Fastify savait déjà envoyer des fichiers.

## 13. Le casting dans une table à part

**Ce que j'ai choisi :** pendant la synchronisation, le serveur récupère sur TMDB les 10 premiers acteurs de chaque film (nom, rôle, photo) et les range dans une nouvelle table, `movie_cast`. Chaque ligne est un acteur dans un film, et elle pointe vers le film avec une clé étrangère (`movieId`). La fiche d'un film demande son casting au serveur quand on l'ouvre (`GET /api/movies/:id/cast`).

**Pourquoi :** un film a plusieurs acteurs, ils ne tiennent donc pas dans une colonne de la table des films. Une table à part, c'est la façon normale de ranger une relation « un film, plusieurs acteurs » dans une base. Le casting n'est pas envoyé avec la liste des films : la grille n'en a pas besoin, et ça l'alourdirait pour rien. Les films synchronisés avant l'arrivée du casting le reçoivent à la synchronisation suivante, sans refaire la recherche du film.

**Limites :** un acteur qui joue dans deux de mes films (Tony Leung) est enregistré deux fois. Et si TMDB ne connaît aucun acteur pour un film, la synchronisation le redemande à chaque fois.

**Ce que j'ai écarté :**
- tout le casting en texte dans une colonne de la table des films : impossible ensuite de chercher « tous les films avec cet acteur » ;
- deux tables, une pour les acteurs (chacun une seule fois) et une pour qui joue dans quoi : plus juste, mais plus compliqué que ce dont j'ai besoin aujourd'hui. Je le ferai si j'ajoute une page par acteur.

## 14. La reprise de lecture

**Ce que j'ai choisi :** pendant qu'un film tourne dans le site, le lecteur envoie au serveur où il en est : toutes les 10 secondes, à chaque pause, à la fin du film et quand je ferme le lecteur. Le serveur garde la dernière position dans une table `progress`, une ligne par film. La fiche propose ensuite « Reprendre à 1:12:05 » ou « Recommencer », et la carte du film affiche une petite barre de progression.

**Les règles :** une position dans la première minute ne compte pas (c'était sans doute un essai). À partir de 95 % du film, je suis dans le générique : le film est marqué « vu » et repartira du début. Ces règles sont appliquées par le serveur, pour qu'elles soient les mêmes sur mon Mac et sur mon iPhone.

**Pourquoi :** c'est ce qu'on attend d'un media center comme Kodi ou Netflix. J'ai fait une table à part plutôt que des colonnes dans la table des films : elle s'ajoute toute seule à une base qui existe déjà, et la synchronisation, qui réécrit les infos des films, ne peut pas effacer ma progression.

**Limites :** les films ouverts dans VLC ne sont pas suivis, car VLC lit le fichier sans passer par le site. Il n'y a qu'une seule progression par film, pas une par personne.

**Ce que j'ai écarté :** garder la position dans le navigateur (localStorage). C'est plus simple, mais elle serait perdue en changeant d'appareil : je ne pourrais pas commencer un film sur mon Mac et le finir sur mon iPhone.

## 15. Les favoris dans une table à part

**Ce que j'ai choisi :** je peux mettre un film en favori depuis sa fiche (« Ajouter aux favoris »). Un petit cœur apparaît alors sur sa carte, et je peux n'afficher que mes favoris avec le menu « Afficher ». Le serveur les range dans une nouvelle table, `favorites`, avec une ligne par film mis en favori.

**Pourquoi :** comme pour la progression, une table à part s'ajoute toute seule à une base qui existe déjà, et la synchronisation, qui réécrit les infos des films, ne peut pas effacer mes favoris. J'ai fait seulement des favoris et pas une liste « À voir » : mon dossier de films s'appelle déjà `a_voir`, une deuxième liste aurait fait doublon.

**Limites :** il n'y a qu'une seule liste de favoris, pas une par personne.

**Ce que j'ai écarté :** une colonne `favorite` dans la table des films. Ça marchait aussi, mais ça mélange ce qui vient de TMDB et ce que je choisis moi.

## 16. Le dossier EpiKodi, choisi dans le site

**Ce que j'ai choisi :** mes médias sont rangés dans un seul dossier `EpiKodi`, avec un sous-dossier `films/` (et plus tard `series/` et `musiques/`). Je choisis où il se trouve depuis le site, avec le bouton « Paramètres », et ce choix est enregistré dans la base. La base retient le chemin de chaque film à partir de ce dossier (`films/Titane.2021.mp4`), et plus son chemin complet sur le disque. Quand un film n'est plus dans le dossier, il est caché, pas supprimé.

**Pourquoi :** avant, le dossier était écrit dans le `.env`, et chaque film était enregistré avec son chemin complet (`/Volumes/SSHD/film/a_voir/...`). Pour passer mes films du disque externe au disque de mon Mac, il aurait fallu modifier le fichier, relancer, et j'aurais perdu les films vus, les reprises et les favoris. Maintenant, je copie le dossier, je change le chemin dans le site, et tout est gardé. Cacher plutôt que supprimer, c'est pour la même raison : si je débranche le disque ou si je déplace un film, je ne perds rien.

**Avec Docker :** le conteneur ne voit que les dossiers qu'on lui branche au démarrage. J'ai branché mes disques externes (`/Volumes`) et mon dossier personnel, en lecture seule, sous `/hote`. Je tape le chemin normal de mon Mac, et le serveur le cherche sous `/hote`. Le serveur enlève les `..` du chemin, pour qu'on ne puisse pas sortir de `/hote`.

**Limites :** dans Docker, le conteneur peut lire tout mon dossier personnel et mes disques (sans pouvoir rien y modifier). C'est acceptable chez moi, mais pas sur un serveur partagé. Et un disque branché après le lancement de Docker peut demander de relancer le conteneur.

**Ce que j'ai écarté :**
- garder le dossier dans le `.env` : plus simple, mais il faut modifier un fichier et relancer à chaque changement ;
- un explorateur de dossiers dans le site : plus agréable, mais plus long à faire, et taper le chemin suffit ;
- supprimer les films qui ne sont plus dans le dossier : un disque débranché au mauvais moment aurait effacé toute ma bibliothèque.

## 17. La synchronisation automatique et le ménage dans les Paramètres

**Ce que j'ai choisi :** le bouton « Actualiser » est passé dans la fenêtre « Paramètres », avec le nombre de films, la date de la dernière synchronisation, et un menu pour synchroniser tout seul (jamais, toutes les heures, toutes les 6 heures ou une fois par jour). Quand des films ne sont plus dans le dossier, je peux aussi les supprimer pour de bon, après une confirmation.

**Pourquoi :** comme dans Kodi, je ne veux plus penser à cliquer sur « Actualiser » quand j'ajoute un film. Le serveur regarde toutes les minutes si la dernière synchronisation est plus vieille que l'intervalle choisi, et la date de la dernière est gardée dans la base : ça marche même après un redémarrage, et changer le réglage marche tout de suite. Le bouton et la synchro automatique utilisent la même fonction, pour qu'il n'y en ait jamais deux en même temps. La barre du haut ne garde que ce qui sert tous les jours : chercher, trier, filtrer.

**Limites :** après une synchronisation automatique, les nouveaux films n'apparaissent qu'en rechargeant la page. Et la suppression efface aussi la progression et les favoris de ces films : c'est pour ça qu'elle demande une confirmation.

**Ce que j'ai écarté :** surveiller le dossier pour réagir dès qu'un fichier arrive (`fs.watch`). C'est plus réactif, mais ça marche mal sur un disque externe ou dans Docker, et une vérification régulière suffit pour des films.
