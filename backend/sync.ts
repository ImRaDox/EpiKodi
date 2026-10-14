import { createDatabase } from './src/database.ts';
import { syncLibrary } from './src/sync.ts';

const folderPath = process.argv[2];

if (!folderPath) {
    console.error('Usage: node sync.js <folderPath>');
    process.exit(1);
}

const db = createDatabase('epikodi.sqlite');

try {
    const resume = await syncLibrary(db, folderPath);
    console.log(resume);
} catch (err) {
    console.error('Erreur pendant la synchronisation :', err instanceof Error ? err.message : err);
    process.exitCode = 1;
} finally {
    db.close();
}