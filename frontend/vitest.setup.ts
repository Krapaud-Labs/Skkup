import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

const ensureMatchMedia = () => {
  if (typeof window.matchMedia === 'function') return;

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  });
};

// Some suites call vi.unstubAllGlobals(), which can remove this jsdom API.
// Restore only when absent so per-test mocks remain intact.
beforeEach(ensureMatchMedia);

// Démonte les composants rendus après chaque test pour éviter les
// collisions entre plusieurs rendus dans un même fichier de test.
afterEach(() => {
  cleanup();
  ensureMatchMedia();
});
