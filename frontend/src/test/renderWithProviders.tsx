import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { AuthContext, type AuthContextValue } from '@/features/auth/AuthProvider';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';
import { analystUser } from '@/test/mocks/handlers';
import type { User } from '@/types/api';

export function renderWithProviders(
  ui: React.ReactElement,
  { user = analystUser, route = '/' }: { user?: User; route?: string } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user,
    accessToken: 'test-token',
    status: 'authenticated',
    login: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
  };
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <AuthContext.Provider value={auth}>
          <PreferencesProvider>
            <MemoryRouter
              initialEntries={[route]}
              future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
            >
              {ui}
            </MemoryRouter>
          </PreferencesProvider>
        </AuthContext.Provider>
      </AlertChipsProvider>
    </QueryClientProvider>,
  );
  return { ...view, auth, queryClient };
}
