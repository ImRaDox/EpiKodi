import { useState } from "react";

type Props = {
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
    onSynced: () => void;
};

type State =
    | { status: 'idle' }
    | { status: 'syncing' }
    | { status: 'done'; added: number }
    | { status: 'error'; message: string };

function messageNouveaux(n: number): string {
    if (n === 0) {
        return 'Aucun nouveau film';
    }
    if (n === 1) {
        return '1 nouveau film';
    }
    return `${n} nouveaux films`;
}

export function SyncButton({ fetchFn = fetch, onSynced }: Props) {
    const [state, setState] = useState<State>({ status: 'idle' });
    const syncing = state.status === 'syncing';

    async function synchroniser() {
    setState({ status: 'syncing' });
    try {
        const response = await fetchFn('/api/sync', { method: 'POST' });

        if (!response.ok) {
            const body = await response.json().catch(() => null);
            setState({ status: 'error', message: body?.error ?? 'La synchronisation a échoué' });
            return;
        }

        const resume = await response.json();
        setState({ status: 'done', added: resume.identified + resume.unidentified });
        onSynced();
    } catch {
        setState({ status: 'error', message: 'Impossible de joindre le serveur' });
    }
}

    return (
    <div className="sync"> 
    <button type="button" disabled={syncing} onClick={synchroniser}>
        {syncing ? 'Synchronisation…' : 'Actualiser'}
    </button>
    {state.status === 'done' && <p role="status">{messageNouveaux(state.added)}</p>}
    {state.status === 'error' && (
        <p role="alert" className="status status-erreur">
            {state.message}
        </p>
    )}
    </div>
    );
}