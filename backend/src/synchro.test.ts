import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import type Database from 'better-sqlite3';
import { createDatabase, getSetting, saveSetting } from './database.ts';
import { AucunDossier, creerSynchro, DejaEnCours, demarrerSynchroAuto, type SyncFn, type Synchro } from './synchro.ts';

// creerSynchro(db, { mediaRoot, hostRoot, syncFn })
//   La synchronisation partagée entre « Actualiser » et la synchro automatique.
//   - aucun dossier EpiKodi                -> erreur AucunDossier, syncFn n'est pas appelée
//   - une synchro déjà en cours            -> erreur DejaEnCours
//   - réussie                              -> le résumé, et lastSyncAt prend la date du jour
//
// demarrerSynchroAuto(db, synchro)
//   Vérifie au démarrage puis toutes les minutes si la dernière synchro est plus vieille que
//   l'intervalle choisi (réglage syncInterval, en heures ; 0 = jamais), et lance synchro.lancer().
//   Après un échec, on attend aussi l'intervalle avant de réessayer.

const RESUME = { identified: 0, unidentified: 0, skipped: 3, failed: 0 };
const UNE_HEURE = 60 * 60 * 1000;

let db: Database.Database;

beforeEach(() => {
    db = createDatabase(':memory:');
});

afterEach(() => {
    vi.useRealTimers();
    db.close();
});

describe('creerSynchro', () => {
    test('synchronise le dossier EpiKodi et retient la date', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-10T11:30:00.000Z'));
        const syncFn = vi.fn<SyncFn>(async () => RESUME);

        const resume = await creerSynchro(db, { mediaRoot: '/Volumes/SSHD/EpiKodi', syncFn }).lancer();

        expect(resume).toEqual(RESUME);
        expect(syncFn).toHaveBeenCalledWith(db, '/Volumes/SSHD/EpiKodi');
        expect(getSetting(db, 'lastSyncAt')).toBe('2026-12-10T11:30:00.000Z');
    });

    test('sans dossier EpiKodi : AucunDossier', async () => {
        const syncFn = vi.fn<SyncFn>(async () => RESUME);

        await expect(creerSynchro(db, { syncFn }).lancer()).rejects.toBeInstanceOf(AucunDossier);
        expect(syncFn).not.toHaveBeenCalled();
    });

    test('une seule synchronisation à la fois', async () => {
        let finir = () => {};
        const syncFn = vi.fn<SyncFn>(async () => RESUME)
            .mockImplementationOnce(() => new Promise((resolve) => { finir = () => resolve(RESUME); }));
        const synchro = creerSynchro(db, { mediaRoot: '/EpiKodi', syncFn });

        const premiere = synchro.lancer();
        await expect(synchro.lancer()).rejects.toBeInstanceOf(DejaEnCours);
        finir();
        await premiere;

        await expect(synchro.lancer()).resolves.toBeDefined();
    });
});

describe('demarrerSynchroAuto', () => {
    function fausseSynchro(): Synchro & { lancer: ReturnType<typeof vi.fn> } {
        return {
            lancer: vi.fn(async () => {
                saveSetting(db, 'lastSyncAt', new Date().toISOString());
                return RESUME;
            }),
        };
    }

    const journal = { log: vi.fn(), error: vi.fn() };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-10T08:00:00.000Z'));
    });

    test('désactivée par défaut : ne synchronise jamais', async () => {
        const synchro = fausseSynchro();

        const arreter = demarrerSynchroAuto(db, synchro, { journal });
        await vi.advanceTimersByTimeAsync(48 * UNE_HEURE);

        expect(synchro.lancer).not.toHaveBeenCalled();
        arreter();
    });

    test('jamais synchronisé : synchronise dès le démarrage', async () => {
        saveSetting(db, 'syncInterval', '6');
        const synchro = fausseSynchro();

        const arreter = demarrerSynchroAuto(db, synchro, { journal });
        await vi.advanceTimersByTimeAsync(0);

        expect(synchro.lancer).toHaveBeenCalledTimes(1);
        arreter();
    });

    test('toutes les 6 heures : attend 6 heures après la dernière synchro', async () => {
        saveSetting(db, 'syncInterval', '6');
        saveSetting(db, 'lastSyncAt', '2026-12-10T07:00:00.000Z');
        const synchro = fausseSynchro();

        const arreter = demarrerSynchroAuto(db, synchro, { journal });
        await vi.advanceTimersByTimeAsync(4 * UNE_HEURE);
        expect(synchro.lancer).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(UNE_HEURE + 60 * 1000);
        expect(synchro.lancer).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(5 * UNE_HEURE);
        expect(synchro.lancer).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(UNE_HEURE);
        expect(synchro.lancer).toHaveBeenCalledTimes(2);
        arreter();
    });

    test('changer le réglage marche sans relancer le serveur', async () => {
        const synchro = fausseSynchro();
        const arreter = demarrerSynchroAuto(db, synchro, { journal });
        await vi.advanceTimersByTimeAsync(UNE_HEURE);
        expect(synchro.lancer).not.toHaveBeenCalled();

        saveSetting(db, 'syncInterval', '1');
        await vi.advanceTimersByTimeAsync(60 * 1000);

        expect(synchro.lancer).toHaveBeenCalledTimes(1);
        arreter();
    });

    test('après un échec, attend l\'intervalle avant de réessayer', async () => {
        saveSetting(db, 'syncInterval', '1');
        const synchro = { lancer: vi.fn(async () => { throw new Error('disque débranché'); }) };

        const arreter = demarrerSynchroAuto(db, synchro, { journal });
        await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
        expect(synchro.lancer).toHaveBeenCalledTimes(1);
        expect(journal.error).toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
        expect(synchro.lancer).toHaveBeenCalledTimes(2);
        arreter();
    });
});
