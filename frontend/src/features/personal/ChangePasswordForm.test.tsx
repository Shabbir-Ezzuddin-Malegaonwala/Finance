import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ChangePasswordForm, passwordStrength } from '@/features/personal/ChangePasswordForm';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';
import type { PasswordChange } from '@/types/api';

const fill = (current: string, next: string, confirm: string) => {
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: current } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirm } });
};

describe('passwordStrength', () => {
  it('grades by length and character classes', () => {
    expect(passwordStrength('short').score).toBe(0);
    expect(passwordStrength('lowercase').score).toBe(1);
    expect(passwordStrength('Mixed123').score).toBe(2);
    expect(passwordStrength('Mixed123!longer').score).toBe(3);
  });
});

describe('ChangePasswordForm', () => {
  it('shows an inline mismatch error and does not submit when confirmations differ', () => {
    let called = false;
    server.use(
      http.patch('/api/users/me/password', () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<ChangePasswordForm />);

    fill('Analyst@123', 'NewPass!2024', 'NewPass!2025');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('aria-invalid', 'true');
    expect(called).toBe(false);
  });

  it('shows PASSWORD_INCORRECT inline next to the current password, not as a chip', async () => {
    renderWithProviders(<ChangePasswordForm />);

    fill('wrong-password', 'NewPass!2024', 'NewPass!2024');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    const inline = await screen.findByText('Current password is incorrect');
    expect(inline).toHaveAttribute('id', 'current-password-error');
    expect(screen.getByLabelText('Current password')).toHaveAttribute(
      'aria-describedby',
      'current-password-error',
    );
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });

  it('PATCHes the new password, shows a success chip and clears the form', async () => {
    let payload: PasswordChange | null = null;
    server.use(
      http.patch('/api/users/me/password', async ({ request }) => {
        payload = (await request.json()) as PasswordChange;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<ChangePasswordForm />);

    fill('Analyst@123', 'NewPass!2024', 'NewPass!2024');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() =>
      expect(payload).toEqual({ currentPassword: 'Analyst@123', newPassword: 'NewPass!2024' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Password changed');
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
  });
});
