import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { HelpHint } from '@/components/common/HelpHint';
import { renderWithProviders } from '@/test/renderWithProviders';

const user = userEvent.setup({ pointerEventsCheck: 0 });

describe('HelpHint', () => {
  it('is reachable by keyboard and shows its explanation on focus', async () => {
    renderWithProviders(<HelpHint label="Balance" text="What actually is Balance." />);

    const trigger = screen.getByTestId('help-hint');
    expect(trigger).toHaveAttribute('aria-label', 'About Balance');

    await user.tab();
    expect(trigger).toHaveFocus();
    expect(await screen.findByText('What actually is Balance.')).toBeInTheDocument();
  });

  it('opens on click for touch devices without hover support', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        matches: query === '(hover: none)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList;

    renderWithProviders(<HelpHint label="Savings" text="Revenue minus expenses." />);
    await user.click(screen.getByTestId('help-hint'));

    expect(await screen.findByText('Revenue minus expenses.')).toBeInTheDocument();
    window.matchMedia = originalMatchMedia;
  });
});
