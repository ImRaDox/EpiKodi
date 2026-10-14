import path from 'node:path';

const MIN_YEAR = 1888;

export function parseFilename(filename: string): { title: string; year: number | null } {
    const maxYear = new Date().getFullYear() + 1;

    const nom = path.parse(filename).name.replace(/[._]/g, ' ');

    const annees = [...nom.matchAll(/\b(\d{4})\b/g)].filter((match) => {
        const annee = Number(match[1]);
        return annee >= MIN_YEAR && annee <= maxYear;
    });

    const derniere = annees.at(-1);

    const brut = derniere ? nom.slice(0, derniere.index) : nom;

    const title = brut
    .replace(/[\s(\[\-]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

    return { title, year: derniere ? Number(derniere[1]) : null };
}