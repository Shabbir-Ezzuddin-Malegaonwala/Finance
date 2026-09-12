import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { describeDevice, SessionsList } from '@/features/personal/SessionsList';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mockSessions } from '@/test/mocks/fixtures';
import { server } from '@/test/mocks/server';

const renderList = async () => {
  const view = renderWithProviders(<SessionsList />);
  await screen.findAllByTestId('session-row');
  return view;
};

describe('describeDevice', () => {
  it('extracts browser and OS from common user agents', () => {
    expect(describeDevice(mockSessions[0]!.userAgent)).toBe('Chrome on Windows');
    expect(describeDevice(mockSessions[1]!.userAgent)).toBe('Safari on iOS');
    expect(describeDevice('Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/130.0')).toBe(
      'Firefox on Linux',
    );
    expect(
      describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36 Edg/131.0'),
    ).toBe('Edge on Windows');
    expect(describeDevice(null)).toBe('Unknown device');
  });
});

describe('SessionsList', () => {
  it('lists every session and marks the current one with a badge and no Revoke button', async () => {
    await renderList();

    const rows = screen.getAllByTestId('session-row');
    expect(rows).toHaveLength(2);

    const current = screen.getByTestId('session-current');
    expect(current).toHaveTextContent('This device');
    const currentRow = rows.find((row) => row.contains(current))!;
    expect(within(currentRow).queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(within(currentRow).getByText('Chrome on Windows')).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(1);
  });

  it('revokes the chosen session after confirmation and refetches the list', async () => {
    const deleted: string[] = [];
    let fetches = 0;
    server.use(
      http.get('/api/auth/sessions', () => {
        fetches += 1;
        return HttpResponse.json({ data: fetches === 1 ? mockSessions : [mockSessions[0]] });
      }),
      http.delete('/api/auth/sessions/:familyId', ({ params }) => {
        deleted.push(String(params.familyId));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revoke session' }));

    await waitFor(() => expect(deleted).toEqual(['fam_other']));
    await waitFor(() => expect(screen.getAllByTestId('session-row')).toHaveLength(1));
    expect(screen.getByTestId('empty-state')).toHaveTextContent('No other active sessions');
    expect(screen.getByRole('button', { name: 'Sign out everywhere else' })).toBeDisabled();
  });

  it('signs out everywhere else via DELETE /auth/sessions after confirmation', async () => {
    let deleteCalls = 0;
    server.use(
      http.delete('/api/auth/sessions', () => {
        deleteCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere else' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out other sessions' }));

    await waitFor(() => expect(deleteCalls).toBe(1));
    expect(await screen.findByText('Signed out everywhere else')).toBeInTheDocument();
  });

  it('shows an error state with a working Retry', async () => {
    let attempts = 0;
    server.use(
      http.get('/api/auth/sessions', () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({ code: 'DB_UNAVAILABLE', message: 'down' }, { status: 503 })
          : HttpResponse.json({ data: mockSessions });
      }),
    );
    renderWithProviders(<SessionsList />);

    expect(await screen.findByTestId('error-state')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findAllByTestId('session-row')).toHaveLength(2);
  });
});
