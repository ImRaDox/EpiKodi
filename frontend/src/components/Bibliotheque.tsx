import { useEffect, useState } from 'react';
import { SyncButton } from './SyncButton.tsx';

type Infos = {
    movies: number;
    hidden: number;
    lastSyncAt: string | null;
};

type Props = {
    onSynced?: () => void;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

function films(n: number): string {
    return `${n} film${n > 1 ? 's' : ''}`;
}

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function Bibliotheque({ onSynced, fetchFn = fetch }: Props) {
    const [infos, setInfos] = useState<Infos | null>(null);
    const [version, setVersion] = useState(0);
    const [confirmation, setConfirmation] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    useEffect(() => {
        let annule = false;
        async function charger() {
            try {
                const response = await fetchFn('/api/library');
                if (response.ok && !annule) {
                    setInfos((await response.json()) as Infos);
                }
            } catch {
            }
        }
        charger();
        return () => {
            annule = true;
        };
    }, [fetchFn, version]);

    async function supprimerCaches() {
        setConfirmation(false);
        try {
            const response = await fetchFn('/api/library/hidden', { method: 'DELETE' });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const { deleted } = (await response.json()) as { deleted: number };
            setMessage(deleted > 1 ? `${films(deleted)} supprimés.` : `${films(deleted)} supprimé.`);
        } catch {
            setMessage('Impossible de supprimer les films.');
        }
        setVersion((v) => v + 1);
    }

    return (
        <section className="parametres-section" aria-labelledby="titre-bibliotheque">
            <h3 id="titre-bibliotheque">Bibliothèque</h3>
            {infos && (
                <p className="parametres-etat">
                    {films(infos.movies)} dans la bibliothèque.{' '}
                    {infos.lastSyncAt
                        ? `Dernière synchronisation le ${FORMAT_DATE.format(new Date(infos.lastSyncAt))}.`
                        : 'Jamais synchronisée.'}
                </p>
            )}
            <SyncButton
                fetchFn={fetchFn}
                onSynced={() => {
                    setVersion((v) => v + 1);
                    onSynced?.();
                }}
            />

            {infos !== null && infos.hidden > 0 && !confirmation && (
                <div className="parametres-caches">
                    <p className="parametres-etat">
                        {infos.hidden > 1
                            ? `${films(infos.hidden)} ne sont plus dans le dossier.`
                            : `${films(infos.hidden)} n'est plus dans le dossier.`}
                    </p>
                    <button type="button" onClick={() => setConfirmation(true)}>
                        Supprimer {infos.hidden > 1 ? 'ces films' : 'ce film'}
                    </button>
                </div>
            )}
            {infos !== null && confirmation && (
                <div className="parametres-caches">
                    <p>
                        Supprimer définitivement {films(infos.hidden)} ? Leur progression et leurs favoris seront perdus,
                        même s'ils reviennent dans le dossier.
                    </p>
                    <div className="fenetre-actions">
                        <button type="button" className="bouton-danger" onClick={supprimerCaches}>
                            Supprimer définitivement
                        </button>
                        <button type="button" onClick={() => setConfirmation(false)}>
                            Annuler
                        </button>
                    </div>
                </div>
            )}
            {message && <p role="status">{message}</p>}
        </section>
    );
}
