import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { isSamePreferences, SettingsPage } from '@/features/settings/SettingsPage';
import { analystUser, apiError } from '@/test/mocks/handlers';
import { renderWithProviders } from '@/test/renderWithProviders';
import { server } from '@/test/mocks/server';
import { DEFAULT_PREFERENCES, type Preferences } from '@/types/api';

const savedPreferences: Preferences = {
  ...DEFAULT_PREFERENCES,
  pageSize: 25,
  defaultGranularity: 'week',
};

function renderSettings() {
  return renderWithProviders(<SettingsPage />, {
    user: { ...analystUser, preferences: savedPreferences },
  });
}

async function renderLoaded() {
  server.use(
    http.get('/api/users/me/preferences', () => HttpResponse.json({ data: savedPreferences })),
  );
  const view = renderSettings();
  await screen.findByTestId('settings-form');
  return view;
}

const combobox = (name: string) => screen.getByRole('combobox', { name });

async function choose(name: string, optionLabel: string) {
  fireEvent.keyDown(combobox(name), { key: 'ArrowDown' });
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionLabel }));
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
}

const saveButton = () => screen.getByRole('button', { name: 'Save preferences' });
const resetButton = () => screen.getByRole('button', { name: 'Reset to defaults' });

describe('isSamePreferences', () => {
  it('compares every preference key by value', () => {
    expect(isSamePreferences(DEFAULT_PREFERENCES, { ...DEFAULT_PREFERENCES })).toBe(true);
    expect(isSamePreferences(DEFAULT_PREFERENCES, { ...DEFAULT_PREFERENCES, pageSize: 25 })).toBe(
      false,
    );
  });
});

describe('SettingsPage', () => {
  it('renders the saved preferences from GET /users/me/preferences with Save disabled', async () => {
    await renderLoaded();

    expect(combobox('Rows per page')).toHaveTextContent('25 rows per page');
    expect(combobox('Date format')).toHaveTextContent('Sat,20 Apr 2024');
    expect(combobox('Number locale')).toHaveTextContent('English (US)');
    expect(combobox('Trend granularity')).toHaveTextContent('Weekly');
    expect(combobox('Export preset')).toHaveTextContent('Finance summary');
    expect(combobox('Email digest')).toHaveTextContent('Off');

    expect(screen.getByTestId('settings-preview-date')).toHaveTextContent('Sat,20 Apr 2024');
    expect(screen.getByTestId('settings-preview-amount')).toHaveTextContent('$12,345.67');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText('Everything is saved.')).toBeInTheDocument();
  });

  it('updates the live preview immediately from the unsaved selection', async () => {
    await renderLoaded();

    await choose('Date format', '20/04/2024');
    expect(screen.getByTestId('settings-preview-date')).toHaveTextContent('20/04/2024');

    await choose('Number locale', 'German (Germany)');
    expect(screen.getByTestId('settings-preview-amount')).toHaveTextContent('12.345,67');

    expect(saveButton()).toBeEnabled();
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('PUTs the full preferences payload, shows a success chip and pushes them app-wide', async () => {
    let payload: Preferences | null = null;
    server.use(
      http.put('/api/users/me/preferences', async ({ request }) => {
        payload = (await request.json()) as Preferences;
        return HttpResponse.json({ data: payload });
      }),
    );
    const { auth, queryClient } = await renderLoaded();

    await choose('Date format', '2024-04-20');
    await choose('Email digest', 'Weekly');
    fireEvent.click(saveButton());

    const expected: Preferences = {
      ...savedPreferences,
      dateFormat: 'yyyy-MM-dd',
      emailDigest: 'weekly',
    };
    await waitFor(() => expect(payload).toEqual(expected));
    expect(await screen.findByRole('status')).toHaveTextContent('Preferences saved');
    expect(auth.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: analystUser.id, preferences: expected }),
    );
    expect(queryClient.getQueryData(['users', 'preferences'])).toEqual(expected);
    expect(saveButton()).toBeDisabled();
    expect(combobox('Date format')).toHaveTextContent('2024-04-20');
  });

  it('shows an error chip and keeps the draft when the PUT fails', async () => {
    server.use(
      http.put('/api/users/me/preferences', () =>
        apiError({ code: 'DB_UNAVAILABLE', message: 'down' }, 503),
      ),
    );
    const { auth } = await renderLoaded();

    await choose('Trend granularity', 'Daily');
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(combobox('Trend granularity')).toHaveTextContent('Daily');
    expect(saveButton()).toBeEnabled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('Reset to defaults reverts the form client-side without calling the API', async () => {
    let putCalls = 0;
    server.use(
      http.put('/api/users/me/preferences', () => {
        putCalls += 1;
        return HttpResponse.json({ data: DEFAULT_PREFERENCES });
      }),
    );
    await renderLoaded();

    await choose('Date format', 'Apr 20, 2024');
    fireEvent.click(resetButton());

    expect(combobox('Date format')).toHaveTextContent('Sat,20 Apr 2024');
    expect(combobox('Rows per page')).toHaveTextContent('10 rows per page');
    expect(combobox('Trend granularity')).toHaveTextContent('Monthly');
    expect(screen.getByTestId('settings-preview-date')).toHaveTextContent('Sat,20 Apr 2024');
    // Defaults differ from what is saved (pageSize 25, weekly), so Save is still required.
    expect(saveButton()).toBeEnabled();
    expect(putCalls).toBe(0);
  });

  it('shows a skeleton while the preferences are loading', async () => {
    server.use(
      http.get('/api/users/me/preferences', async () => {
        await delay(50);
        return HttpResponse.json({ data: savedPreferences });
      }),
    );
    renderSettings();

    expect(screen.getByTestId('settings-skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('settings-form')).toBeNull();

    expect(await screen.findByTestId('settings-form')).toBeInTheDocument();
    expect(screen.queryByTestId('settings-skeleton')).toBeNull();
  });

  it('shows an error state with a working Retry when the fetch fails', async () => {
    let attempts = 0;
    server.use(
      http.get('/api/users/me/preferences', () => {
        attempts += 1;
        return attempts === 1
          ? apiError({ code: 'DB_UNAVAILABLE', message: 'down' }, 503)
          : HttpResponse.json({ data: savedPreferences });
      }),
    );
    renderSettings();

    const errorState = await screen.findByTestId('error-state');
    expect(errorState).toHaveTextContent("Couldn't load your preferences");
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByTestId('settings-form')).toBeInTheDocument();
    expect(combobox('Rows per page')).toHaveTextContent('25 rows per page');
  });
});
