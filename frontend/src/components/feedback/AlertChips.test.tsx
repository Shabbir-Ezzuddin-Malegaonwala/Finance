import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlertChipsProvider, useAlertChips } from '@/components/feedback/AlertChips';
import { ApiError } from '@/lib/api';

function ChipTriggers() {
  const { pushChip, pushApiErrorChip } = useAlertChips();
  return (
    <>
      <button type="button" onClick={() => pushChip('Exported 300 rows', 'success')}>
        push
      </button>
      <button
        type="button"
        onClick={() => pushApiErrorChip(new ApiError({ code: 'RATE_LIMITED', message: 'x' }))}
      >
        push-error
      </button>
    </>
  );
}

describe('AlertChips', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders a pushed chip and auto-dismisses it after 6s', () => {
    render(
      <AlertChipsProvider>
        <ChipTriggers />
      </AlertChipsProvider>,
    );

    fireEvent.click(screen.getByText('push'));
    expect(screen.getByRole('status')).toHaveTextContent('Exported 300 rows');

    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('dismisses a chip when its close button is clicked', () => {
    render(
      <AlertChipsProvider>
        <ChipTriggers />
      </AlertChipsProvider>,
    );

    fireEvent.click(screen.getByText('push'));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('maps an ApiError to its chip text', () => {
    render(
      <AlertChipsProvider>
        <ChipTriggers />
      </AlertChipsProvider>,
    );

    fireEvent.click(screen.getByText('push-error'));
    expect(screen.getByRole('status')).toHaveTextContent('Too many attempts, wait a minute');
  });
});
