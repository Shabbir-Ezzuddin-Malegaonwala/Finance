import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PRESET_PORTRAITS, ProfileCard } from '@/features/personal/ProfileCard';
import { renderWithProviders } from '@/test/renderWithProviders';
import { analystUser } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import type { ProfileUpdate } from '@/types/api';

describe('ProfileCard', () => {
  it('shows the name, email, role and formatted member-since date', () => {
    renderWithProviders(<ProfileCard user={analystUser} />);

    expect(screen.getByTestId('profile-name')).toHaveTextContent('Aarav Mehta');
    expect(screen.getByText('analyst@loopr.finance')).toBeInTheDocument();
    expect(screen.getByText('analyst')).toBeInTheDocument();
    expect(screen.getByText('Mon,1 Jan 2024')).toBeInTheDocument();
  });

  it('PATCHes only the changed display name and pushes the user into auth state', async () => {
    let payload: ProfileUpdate | null = null;
    server.use(
      http.patch('/api/users/me', async ({ request }) => {
        payload = (await request.json()) as ProfileUpdate;
        return HttpResponse.json({ data: { ...analystUser, ...payload } });
      }),
    );
    const { auth } = renderWithProviders(<ProfileCard user={analystUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    const nameInput = screen.getByLabelText('Display name');
    fireEvent.change(nameInput, { target: { value: '  Aarav M.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => expect(payload).toEqual({ name: 'Aarav M.' }));
    await waitFor(() =>
      expect(auth.updateUser).toHaveBeenCalledWith(expect.objectContaining({ name: 'Aarav M.' })),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Profile updated');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sends the chosen preset portrait as avatarUrl', async () => {
    let payload: ProfileUpdate | null = null;
    server.use(
      http.patch('/api/users/me', async ({ request }) => {
        payload = (await request.json()) as ProfileUpdate;
        return HttpResponse.json({ data: { ...analystUser, ...payload } });
      }),
    );
    renderWithProviders(<ProfileCard user={analystUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    fireEvent.click(screen.getByLabelText('Portrait 3'));
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => expect(payload).toEqual({ avatarUrl: PRESET_PORTRAITS[2] }));
  });

  it('rejects a too-short name and a non-https portrait URL inline without submitting', () => {
    let called = false;
    server.use(
      http.patch('/api/users/me', () => {
        called = true;
        return HttpResponse.json({ data: analystUser });
      }),
    );
    renderWithProviders(<ProfileCard user={analystUser} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Custom portrait URL'), {
      target: { value: 'http://insecure.example.com/me.png' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(screen.getByText(/display name must be 2–60 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/portrait must be an https url/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Display name')).toHaveAttribute('aria-invalid', 'true');
    expect(called).toBe(false);
  });
});
