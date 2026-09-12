import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { useAuth } from '@/features/auth/useAuth';
import { server } from '@/test/mocks/server';

function StatusProbe() {
  const { status } = useAuth();
  return <span>status:{status}</span>;
}

function renderProvider() {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusProbe />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('AuthProvider session restore gating', () => {
  it('skips the boot-time refresh call when no prior session flag is set', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ data: { accessToken: 'x', expiresIn: 900, user: null } });
      }),
    );

    renderProvider();

    await waitFor(() => expect(screen.getByText('status:unauthenticated')).toBeInTheDocument());
    expect(refreshCalls).toBe(0);
  });

  it('attempts the boot-time refresh when a prior session flag is set', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({
          data: {
            accessToken: 'x',
            expiresIn: 900,
            user: { id: '1', email: 'a@b.com', name: 'A', avatarUrl: '', role: 'analyst' },
          },
        });
      }),
    );
    window.localStorage.setItem('loopr.session', '1');

    renderProvider();

    await waitFor(() => expect(screen.getByText('status:authenticated')).toBeInTheDocument());
    expect(refreshCalls).toBe(1);
  });
});
