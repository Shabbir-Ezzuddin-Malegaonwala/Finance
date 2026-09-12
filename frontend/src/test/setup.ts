import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { setAccessToken } from '@/lib/api';
import { server } from '@/test/mocks/server';

// jsdom gaps: recharts' ResponsiveContainer needs ResizeObserver; Radix Select/Popover/DropdownMenu
// need pointer capture + scrollIntoView; floating-ui probes `:modal` / `:popover-open`, which
// jsdom's selector engine evaluates so slowly that a single open stalls for ~30s.
const nativeMatches = Element.prototype.matches;
Element.prototype.matches = function matches(selector: string) {
  if (selector === ':modal' || selector === ':popover-open') return false;
  return nativeMatches.call(this, selector);
};
Element.prototype.scrollIntoView = vi.fn();
Element.prototype.hasPointerCapture = vi.fn(() => false);
Element.prototype.releasePointerCapture = vi.fn();
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
// jsdom has no matchMedia; HelpHint and the tour use it for (hover: none) / reduced-motion checks.
window.matchMedia ??= (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  server.resetHandlers();
  setAccessToken(null);
  window.localStorage.clear();
  cleanup();
});

afterAll(() => server.close());
