import path from 'node:path';
import type Database from 'better-sqlite3';
import { getSetting } from './database.ts';

// celui choisi dans le site, sinon MEDIA_ROOT
export function racine(db: Database.Database, mediaRoot: string | null): string | null {
    return getSetting(db, 'mediaRoot') ?? mediaRoot;
}

// Dans Docker, les disques du Mac sont montés sous hostRoot (/hote).
// path.resolve enlève les « .. » pour qu'on ne puisse pas en sortir.
export function cheminServeur(hostRoot: string, cheminMac: string): string {
    return path.join(hostRoot, path.resolve('/', cheminMac));
}
