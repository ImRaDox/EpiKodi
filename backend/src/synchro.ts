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

// une seule à la fois, que ce soit « Actualiser » ou la synchro automatique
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

// en heures, 0 = désactivée
export const INTERVALLES = [0, 1, 6, 24];

export function lireIntervalle(db: Database.Database): number {
    const heures = Number(getSetting(db, 'syncInterval') ?? 0);
    return INTERVALLES.includes(heures) ? heures : 0;
}

const UNE_HEURE = 60 * 60 * 1000;

// Vérifie toutes les minutes. Le réglage est relu à chaque fois : pas besoin de redémarrer.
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
        // après un échec aussi, on attend l'intervalle avant de réessayer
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
