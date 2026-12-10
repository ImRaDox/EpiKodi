import { fileURLToPath } from 'node:url';

// Lus dans backend/.env (voir .env.example). Une variable vide compte comme absente.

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
