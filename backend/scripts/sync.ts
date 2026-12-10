import { loadConfig } from '../src/config.ts';
import { createDatabase, getSetting } from '../src/database.ts';
import { syncLibrary } from '../src/sync.ts';

const config = loadConfig();
const db = createDatabase(config.dbPath);
const racine = process.argv[2] ?? getSetting(db, 'mediaRoot') ?? config.mediaRoot;

if (!racine) {
    console.error('Usage : npm run sync -- <dossier EpiKodi>  (ou le choisir dans les Paramètres du site)');
    db.close();
    process.exit(1);
}

try {
    const resume = await syncLibrary(db, racine);
    console.log(resume);
} catch (err) {
    console.error('Erreur pendant la synchronisation :', err instanceof Error ? err.message : err);
    process.exitCode = 1;
} finally {
    db.close();
}
