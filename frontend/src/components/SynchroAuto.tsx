import { useState } from 'react';

const CHOIX = [
    { heures: 0, libelle: 'Jamais' },
    { heures: 1, libelle: 'Toutes les heures' },
    { heures: 6, libelle: 'Toutes les 6 heures' },
    { heures: 24, libelle: 'Une fois par jour' },
];

type Props = {
    valeur: number;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function SynchroAuto({ valeur, fetchFn = fetch }: Props) {
    const [heures, setHeures] = useState(valeur);
    const [erreur, setErreur] = useState(false);

    async function changer(nouvelles: number) {
        const avant = heures;
        setHeures(nouvelles);
        setErreur(false);
        try {
            const response = await fetchFn('/api/settings/sync-interval', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ hours: nouvelles }),
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
        } catch {
            setHeures(avant);
            setErreur(true);
        }
    }

    return (
        <section className="parametres-section" aria-labelledby="titre-synchro-auto">
            <h3 id="titre-synchro-auto">Synchronisation automatique</h3>
            <label className="parametres-choix">
                <span className="parametres-etat">Synchroniser</span>
                <select value={heures} onChange={(event) => changer(Number(event.target.value))}>
                    {CHOIX.map(({ heures: h, libelle }) => (
                        <option key={h} value={h}>{libelle}</option>
                    ))}
                </select>
            </label>
            <p className="parametres-aide">Le serveur vérifie aussi à son démarrage s'il est l'heure de synchroniser.</p>
            {erreur && <p role="alert" className="status-erreur">Impossible d'enregistrer</p>}
        </section>
    );
}
