// Une durée en secondes, écrite comme sur un lecteur vidéo :
// « 12:05 » sous une heure, « 1:12:05 » au-delà.
export function formatDuree(secondes: number): string {
    const total = Math.max(0, Math.floor(secondes));
    const heures = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const reste = total % 60;
    const deuxChiffres = (n: number) => String(n).padStart(2, '0');

    if (heures > 0) {
        return `${heures}:${deuxChiffres(minutes)}:${deuxChiffres(reste)}`;
    }
    return `${minutes}:${deuxChiffres(reste)}`;
}
