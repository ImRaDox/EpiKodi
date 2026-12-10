import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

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