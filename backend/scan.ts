import { scanDirectory } from './src/scanner.ts';

const folderPath = process.argv[2];

if (!folderPath) {
  console.error('Usage: node scan.js <chemin-du-dossier>');
  process.exit(1);
}

try {
  const videos = await scanDirectory(folderPath);
  console.log(videos);
} catch (err) {
  console.error('Error reading directory:', err instanceof Error ? err.message : err);
}

