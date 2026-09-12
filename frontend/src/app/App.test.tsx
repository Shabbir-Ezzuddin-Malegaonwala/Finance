import { render, screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { apiError } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';

describe('App shell', () => {
  it('redirects to /login and shows the sign-in form when no session can be restored', async () => {
    server.use(
      http.post('/api/auth/refresh', () =>
        apiError({ code: 'AUTH_REFRESH_INVALID', message: 'no cookie' }, 401),
      ),
    );
    window.history.pushState({}, '', '/transactions');

    render(<App />);

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it('restores the session and renders the dashboard shell', async () => {
    window.localStorage.setItem('loopr.session', '1');
    // Dashboard's first-run tour would otherwise auto-open and hide the shell from assistive tech.
    window.localStorage.setItem('loopr.tour.usr_analyst.dashboard', '1');
    window.history.pushState({}, '', '/');

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /account menu/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /transactions/i })).toHaveAttribute(
      'href',
      '/transactions',
    );
  });
});
