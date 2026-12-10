import type Database from 'better-sqlite3';
import { getSetting, saveSetting } from './database.ts';
import { cheminServeur, racine } from './dossier.ts';
import { syncLibrary, type SyncSummary } from './sync.ts';

export type SyncFn = (db: Database.Database, dossier: string) => Promise<SyncSummary>;

export class AucunDossier extends Error {}
export class DejaEnCours extends Error {}

export type Synchro = {
    lancer: () => Promise<SyncSummary>;
};

// La synchronisation, partagée entre le bouton « Actualiser » et la synchro automatique :
// une seule à la fois, et la date de la dernière réussie est retenue (réglage lastSyncAt).
export function creerSynchro(
    db: Database.Database,
    { mediaRoot = null, hostRoot = '', syncFn = syncLibrary }: { mediaRoot?: string | null; hostRoot?: string; syncFn?: SyncFn } = {},
): Synchro {
    let enCours = false;

    return {
        async lancer() {
            const dossier = racine(db, mediaRoot);
            if (dossier === null) {
                throw new AucunDossier('Aucun dossier EpiKodi choisi');
            }
            if (enCours) {
                throw new DejaEnCours('Synchronisation déjà en cours');
            }
            enCours = true;
            try {
                const resume = await syncFn(db, cheminServeur(hostRoot, dossier));
                saveSetting(db, 'lastSyncAt', new Date().toISOString());
                return resume;
            } finally {
                enCours = false;
            }
        },
    };
}

// Les choix proposés dans les Paramètres, en heures. 0 : pas de synchro automatique.
export const INTERVALLES = [0, 1, 6, 24];

export function lireIntervalle(db: Database.Database): number {
    const heures = Number(getSetting(db, 'syncInterval') ?? 0);
    return INTERVALLES.includes(heures) ? heures : 0;
}

const UNE_HEURE = 60 * 60 * 1000;

// La synchro automatique : toutes les minutes, on regarde si la dernière synchro est plus
// vieille que l'intervalle choisi. Le réglage est relu à chaque fois : le changer dans le site
// marche tout de suite, sans relancer le serveur. La première vérification a lieu au démarrage.
// Renvoie une fonction pour l'arrêter.
export function demarrerSynchroAuto(
    db: Database.Database,
    synchro: Synchro,
    { verifierToutesLes = 60 * 1000, journal = console }: { verifierToutesLes?: number; journal?: Pick<Console, 'log' | 'error'> } = {},
): () => void {
    let derniereTentative = 0;

    async function verifier() {
        const heures = lireIntervalle(db);
        if (heures === 0) {
            return;
        }
        // Après un échec (disque débranché…), on attend aussi l'intervalle avant de réessayer.
        const derniereReussie = Date.parse(getSetting(db, 'lastSyncAt') ?? '') || 0;
        if (Date.now() - Math.max(derniereTentative, derniereReussie) < heures * UNE_HEURE) {
            return;
        }
        derniereTentative = Date.now();
        try {
            journal.log('Synchronisation automatique :', await synchro.lancer());
        } catch (erreur) {
            if (!(erreur instanceof DejaEnCours)) {
                journal.error('Synchronisation automatique impossible :', erreur instanceof Error ? erreur.message : erreur);
            }
        }
    }

    verifier();
    const minuteur = setInterval(verifier, verifierToutesLes);
    return () => clearInterval(minuteur);
}
