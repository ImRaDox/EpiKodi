import { fileURLToPath } from 'node:url';

// Réglages du serveur, lus dans les variables d'environnement (fichier backend/.env).
//   PORT       port HTTP de l'API (3000 par défaut)
//   DB_PATH    fichier SQLite (par défaut backend/epikodi.sqlite, quel que soit
//              le dossier depuis lequel on lance la commande)
//   MEDIA_ROOT dossier EpiKodi par défaut, tant qu'aucun n'est choisi dans le site (aucun par défaut)
//   HOST_ROOT  dans Docker, l'endroit où les disques du Mac sont montés (/hote) ; vide en dehors
//   SITE_DIR   dossier du site construit, envoyé par le serveur (aucun par défaut : en dev, c'est Vite)
// Une variable vide (`MEDIA_ROOT=`) compte comme absente.

export type Config = {
    port: number;
    dbPath: string;
    mediaRoot: string | null;
    hostRoot: string;
    siteDir: string | null;
};

const DEFAULT_DB_PATH = fileURLToPath(new URL('../epikodi.sqlite', import.meta.url));

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
    const port = Number(env.PORT || 3000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`PORT invalide : ${env.PORT}`);
    }

    return {
        port,
        dbPath: env.DB_PATH || DEFAULT_DB_PATH,
        mediaRoot: env.MEDIA_ROOT || null,
        hostRoot: env.HOST_ROOT || '',
        siteDir: env.SITE_DIR || null,
    };
}
