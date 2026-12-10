import { loadConfig } from './src/config.ts';
import { createDatabase } from './src/database.ts';
import { buildApp } from './src/app.ts';
import { creerSynchro, demarrerSynchroAuto } from './src/synchro.ts';

const config = loadConfig();
const db = createDatabase(config.dbPath);
// Une seule synchronisation, partagée par le bouton « Actualiser » et la synchro automatique.
const synchro = creerSynchro(db, { mediaRoot: config.mediaRoot, hostRoot: config.hostRoot });
const app = buildApp(db, { mediaRoot: config.mediaRoot, hostRoot: config.hostRoot, siteDir: config.siteDir, synchro });

app.listen({ port: config.port, host: '0.0.0.0' }, (err) => {
    if (err) {
        console.error(err.message);
        db.close();
        process.exit(1);
    }
    console.log(`Server listening on http://0.0.0.0:${config.port}`);
    demarrerSynchroAuto(db, synchro);
});
