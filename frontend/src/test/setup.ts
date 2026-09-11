import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setAccessToken } from '@/lib/api';
import { server } from '@/test/mocks/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  server.resetHandlers();
  setAccessToken(null);
  window.localStorage.clear();
  cleanup();
});

afterAll(() => server.close());
