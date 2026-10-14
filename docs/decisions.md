          florian@Florians-MacBook-Pro
 /\_/\    day  mercredi 14 octobre
( o.o )   up  1 day, 12 hours, 33 mins
 > ^ <    pkg  111 (brew), 64 (brew-cask)
          ssd  342.74 GiB / 460.43 GiB (74%) - apfs [Read-only]
          ram  12.99 GiB / 16.00 GiB (81%)
          
                                  
                                  

EpiKodi on  feature/server [!?] 
❯ npm start
npm error code ENOENT
npm error syscall open
npm error path /Users/florian/epitech/EpiKodi/package.json
npm error errno -2
npm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '/Users/florian/epitech/EpiKodi/package.json'
npm error enoent This is related to npm not being able to find a file.
npm error enoent
npm error A complete log of this run can be found in: /Users/florian/.npm/_logs/2026-10-14T09_14_41_947Z-debug-0.log

EpiKodi on  feature/server [!?] 
❯ cd backend

EpiKodi/backend on  feature/server [!?] is 📦 v1.0.0 via  v26.7.0 
❯ npm start 

> backend@1.0.0 start
> node server.ts

Server listening on http://0.0.0.0:3000
^C

EpiKodi/backend on  main is 📦 v1.0.0 via  v26.7.0 took 11m3s 
❯ git switch main                                                                    
Already on 'main'
Your branch is up to date with 'origin/main'.

EpiKodi/backend on  main is 📦 v1.0.0 via  v26.7.0 
❯ >....                                                                                                                                   

- **Décision :** une branche par sujet (`feature/…`, `fix/…`, `ci/…`), une PR, un merge sur `main` avec **Squash and merge** (un commit par PR).
- **Pourquoi :** `main` reste toujours dans un état qui fonctionne, et chaque PR raconte une seule chose. Le squash garde un historique lisible (une ligne par fonctionnalité) et évite qu'un commit intermédiaire cassé atterrisse sur `main`. Le détail des commits reste consultable dans la PR.
- **Écarté :** « Create a merge commit » (historique encombré de commits de fusion) et « Rebase and merge » (garde tous les commits de travail sur `main`).

## 10. Lecture des vidéos : lecture directe, remux, transcodage

- **Décision :** choisir le mode selon le fichier (analyse avec `ffprobe`) : lecture directe (MP4 H.264 + AAC), remux (MKV H.264 + AAC), transcodage audio (AC3/DTS), transcodage vidéo (HEVC/VC-1). Requêtes HTTP Range pour la lecture directe, HLS pour le transcodage.
- **Pourquoi :** environ 80 % de ma bibliothèque est en MKV, donc la compatibilité MKV est dans le MVP.
- **Mesure :** transcodage sur mon Mac à 20× en temps réel sur une scène simple, 7× sur une scène chargée : assez rapide pour du direct.
