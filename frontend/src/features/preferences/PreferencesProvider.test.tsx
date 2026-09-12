import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';
import { usePreferences } from '@/features/preferences/usePreferences';
import { analystUser, session } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';

function FormatProbe() {
  const { formatDate, formatCurrency, pageSize } = usePreferences();
  return (
    <span>
      {formatDate('2024-04-20T08:34:12.000Z')}|{formatCurrency(1234.5)}|{pageSize}
    </span>
  );
}

function renderProviders() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <PreferencesProvider>
          <FormatProbe />
        </PreferencesProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('PreferencesProvider', () => {
  it('formats with the defaults when no user is signed in', () => {
    renderProviders();
    expect(screen.getByText('Sat,20 Apr 2024|$1,234.50|10')).toBeInTheDocument();
  });

  it('formats with the signed-in user preferences', async () => {
    server.use(
      http.post('/api/auth/refresh', () => {
        const restored = session('x');
        restored.data.user = {
          ...analystUser,
          preferences: {
            ...analystUser.preferences,
            pageSize: 50,
            dateFormat: 'dd/MM/yyyy',
            numberLocale: 'en-IN',
          },
        };
        return HttpResponse.json(restored);
      }),
    );
    window.localStorage.setItem('loopr.session', '1');

    renderProviders();

    await waitFor(() => expect(screen.getByText('20/04/2024|$1,234.50|50')).toBeInTheDocument());
  });
});
