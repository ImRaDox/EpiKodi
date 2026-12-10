import { useEffect, useState, type FormEvent } from 'react';
import { Bibliotheque } from './Bibliotheque.tsx';
import { SynchroAuto } from './SynchroAuto.tsx';

type Reglages = {
    mediaRoot: string | null;
    found: boolean;
    syncInterval: number;
};

type Message = { type: 'ok' | 'erreur'; texte: string };

type Props = {
    onClose: () => void;
    // appelé après « Actualiser », pour recharger la bibliothèque
    onSynced?: () => void;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function Parametres({ onClose, onSynced, fetchFn = fetch }: Props) {
    const [reglages, setReglages] = useState<Reglages | null>(null);
    const [saisie, setSaisie] = useState('');
    const [message, setMessage] = useState<Message | null>(null);
    const [enCours, setEnCours] = useState(false);

    useEffect(() => {
        let annule = false;
        async function charger() {
            try {
                const response = await fetchFn('/api/settings');
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                const data = (await response.json()) as Reglages;
                if (!annule) {
                    setReglages(data);
                    setSaisie(data.mediaRoot ?? '');
                }
            } catch {
                if (!annule) {
                    setMessage({ type: 'erreur', texte: 'Impossible de lire les paramètres' });
                }
            }
        }
        charger();
        return () => {
            annule = true;
        };
    }, [fetchFn]);

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                onClose();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    async function enregistrer(event: FormEvent) {
        event.preventDefault();
        setEnCours(true);
        setMessage(null);
        try {
            const response = await fetchFn('/api/settings', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ mediaRoot: saisie }),
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                setMessage({ type: 'erreur', texte: data?.error ?? 'Impossible d\'enregistrer' });
                return;
            }
            setReglages(data as Reglages);
            setMessage({ type: 'ok', texte: 'Enregistré. Clique sur « Actualiser » ci-dessous pour charger les films de ce dossier.' });
        } catch {
            setMessage({ type: 'erreur', texte: 'Impossible de joindre le serveur' });
        } finally {
            setEnCours(false);
        }
    }

    return (
        <div
            className="fond"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div role="dialog" aria-modal="true" aria-labelledby="titre-parametres" className="fenetre fenetre-parametres">
                <button type="button" className="fenetre-fermer" aria-label="Fermer" onClick={onClose}>
                    ✕
                </button>
                <div className="fenetre-corps">
                    <h2 id="titre-parametres">Paramètres</h2>
                    <form onSubmit={enregistrer}>
                        <label htmlFor="dossier-epikodi">Dossier EpiKodi</label>
                        <p className="parametres-aide">Le dossier qui contient le sous-dossier «&nbsp;films&nbsp;».</p>
                        <input
                            id="dossier-epikodi"
                            type="text"
                            className="recherche"
                            placeholder="/Volumes/SSHD/EpiKodi"
                            value={saisie}
                            onChange={(event) => setSaisie(event.target.value)}
                            spellCheck={false}
                            autoComplete="off"
                        />
                        {reglages && <EtatDossier reglages={reglages} />}
                        <div className="fenetre-actions">
                            <button type="submit" className="bouton-principal" disabled={enCours}>
                                Enregistrer
                            </button>
                        </div>
                    </form>
                    {message?.type === 'ok' && <p role="status">{message.texte}</p>}
                    {message?.type === 'erreur' && <p role="alert" className="status-erreur">{message.texte}</p>}
                    <Bibliotheque onSynced={onSynced} fetchFn={fetchFn} />
                    {reglages && <SynchroAuto valeur={reglages.syncInterval ?? 0} fetchFn={fetchFn} />}
                </div>
            </div>
        </div>
    );
}

function EtatDossier({ reglages }: { reglages: Reglages }) {
    if (reglages.mediaRoot === null) {
        return <p className="parametres-etat">Aucun dossier choisi pour l'instant.</p>;
    }
    if (reglages.found) {
        return <p className="parametres-etat">✓ Dossier trouvé</p>;
    }
    return <p className="parametres-etat status-erreur">Dossier introuvable : le disque est peut-être débranché.</p>;
}
