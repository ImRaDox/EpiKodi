import path from 'node:path';
import type Database from 'better-sqlite3';
import { getSetting } from './database.ts';

// Le dossier EpiKodi : celui choisi dans le site, sinon celui du .env (MEDIA_ROOT).
export function racine(db: Database.Database, mediaRoot: string | null): string | null {
    return getSetting(db, 'mediaRoot') ?? mediaRoot;
}

// Un chemin du Mac, tel que le serveur le voit. Dans Docker, les disques du Mac
// sont montés sous hostRoot (/hote) ; en dehors, hostRoot est vide et rien ne change.
// path.resolve enlève les « .. » : on ne peut pas sortir de hostRoot.
export function cheminServeur(hostRoot: string, cheminMac: string): string {
    return path.join(hostRoot, path.resolve('/', cheminMac));
}
