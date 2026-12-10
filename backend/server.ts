import { loadConfig } from './src/config.ts';
import { createDatabase } from './src/database.ts';
import { buildApp } from './src/app.ts';

const config = loadConfig();
const db = createDatabase(config.dbPath);
const app = buildApp(db, { mediaRoot: config.mediaRoot, hostRoot: config.hostRoot, siteDir: config.siteDir });

app.listen({ port: config.port, host: '0.0.0.0' }, (err) => {
    if (err) {
        console.error(err.message);
        db.close();
        process.exit(1);
    }
    console.log(`Server listening on http://0.0.0.0:${config.port}`);
});
