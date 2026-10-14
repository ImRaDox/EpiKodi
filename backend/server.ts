import { createDatabase } from './src/database.ts';
import { buildApp } from './src/app.ts';

const port = Number(process.env.PORT ?? 3000);

const db = createDatabase('epikodi.sqlite');
const app = buildApp(db);

try {
    app.listen({ port, host: '0.0.0.0' }, (err) => {
        if (err) {
            console.error(err instanceof Error ? err.message : err);
            db.close();
            process.exit(1);
        }
        console.log(`Server listening on http://0.0.0.0:${port}`);
    });
} catch (err) {
    console.error(err instanceof Error ? err.message : err);
    db.close();
    process.exit(1);
}