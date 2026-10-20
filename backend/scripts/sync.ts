import { loadConfig } from '../src/config.ts';
import { createDatabase } from '../src/database.ts';
import { syncLibrary } from '../src/sync.ts';

const config = loadConfig();
const folderPath = process.argv[2] ?? config.mediaDir;

if (!folderPath) {
    console.error('Usage : npm run sync -- <dossier>  (ou renseigner MEDIA_DIR dans backend/.env)');
    process.exit(1);
}

const db = createDatabase(config.dbPath);

try {
    const resume = await syncLibrary(db, folderPath);
    console.log(resume);
} catch (err) {
    console.error('Erreur pendant la synchronisation :', err instanceof Error ? err.message : err);
    process.exitCode = 1;
} finally {
    db.close();
}
