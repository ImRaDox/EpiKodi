import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Aucun test ne doit appeler le vrai réseau. Un composant qui utilise le fetch par défaut
// (sans fetchFn donné par le test, comme le casting dans la fiche) reçoit une liste vide.
beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', {
        status: 200,
        headers: { 'content-type': 'application/json' },
    })));
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});