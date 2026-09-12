import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useAutoStartTour } from '@/features/onboarding/useAutoStartTour';
import { useTour } from '@/features/onboarding/TourProvider';
import { renderWithProviders } from '@/test/renderWithProviders';

const user = userEvent.setup({ pointerEventsCheck: 0 });
const TOUR_USER_KEY = 'loopr.tour.usr_analyst.dashboard';

function DashboardHarness({ hideSidebar = false }: { hideSidebar?: boolean } = {}) {
  useAutoStartTour('dashboard');
  return (
    <div>
      <div data-tour="stat-cards">stat cards</div>
      <div data-tour="overview">overview</div>
      <div data-tour="recent">recent</div>
      <div data-tour="breakdown">breakdown</div>
      <div data-tour="transactions">transactions</div>
      <div data-tour="sidebar" style={hideSidebar ? { display: 'none' } : undefined}>
        sidebar
      </div>
      <div data-tour="bell">bell</div>
    </div>
  );
}

function ReplayButton() {
  const { startTour } = useTour();
  return (
    <button type="button" onClick={() => startTour('dashboard')}>
      Replay tour
    </button>
  );
}

async function completeAllSteps() {
  await user.click(await screen.findByRole('button', { name: 'Start tour' }));
  for (let step = 1; step <= 7; step += 1) {
    expect(await screen.findByTestId('tour-step')).toHaveTextContent(`${step} of 7`);
    await user.click(screen.getByTestId('tour-next'));
  }
}

describe('TourProvider', () => {
  it('auto-starts the dashboard tour only when it has not been completed', async () => {
    renderWithProviders(<DashboardHarness />);
    expect(await screen.findByTestId('tour-welcome')).toBeInTheDocument();
  });

  it('does not auto-start once the tour is marked completed for that user', async () => {
    window.localStorage.setItem(TOUR_USER_KEY, '1');
    renderWithProviders(<DashboardHarness />);
    await waitFor(() => expect(screen.queryByTestId('tour-welcome')).not.toBeInTheDocument());
  });

  it('moves through steps with Next and Back and skips on demand', async () => {
    renderWithProviders(<DashboardHarness />);
    await user.click(await screen.findByRole('button', { name: 'Start tour' }));

    expect(await screen.findByTestId('tour-step')).toHaveTextContent('1 of 7');
    expect(screen.getByTestId('tour-back')).toBeDisabled();

    await user.click(screen.getByTestId('tour-next'));
    expect(await screen.findByTestId('tour-step')).toHaveTextContent('2 of 7');
    expect(screen.getByTestId('tour-back')).not.toBeDisabled();

    await user.click(screen.getByTestId('tour-back'));
    expect(await screen.findByTestId('tour-step')).toHaveTextContent('1 of 7');

    await user.click(screen.getByTestId('tour-skip'));
    await waitFor(() => expect(screen.queryByTestId('tour-popover')).not.toBeInTheDocument());
    expect(window.localStorage.getItem(TOUR_USER_KEY)).toBe('1');
  });

  it('persists completion per user after finishing every step', async () => {
    renderWithProviders(<DashboardHarness />);
    await completeAllSteps();

    expect(await screen.findByTestId('tour-finish')).toBeInTheDocument();
    expect(window.localStorage.getItem(TOUR_USER_KEY)).toBe('1');

    await user.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(screen.queryByTestId('tour-finish')).not.toBeInTheDocument());
  });

  it('scrolls each step target into view before showing its popover', async () => {
    const scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scrollIntoView);

    renderWithProviders(<DashboardHarness />);
    await user.click(await screen.findByRole('button', { name: 'Start tour' }));

    expect(await screen.findByTestId('tour-step')).toHaveTextContent('1 of 7');
    expect(scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center', behavior: 'smooth' }),
    );
    expect(scrollIntoView.mock.instances[0]).toHaveTextContent('stat cards');
  });

  it(
    'skips a step automatically when its target is hidden at this breakpoint',
    async () => {
      renderWithProviders(<DashboardHarness hideSidebar />);
      await user.click(await screen.findByRole('button', { name: 'Start tour' }));

      for (let step = 1; step <= 4; step += 1) {
        expect(await screen.findByTestId('tour-step')).toHaveTextContent(`${step} of 7`);
        await user.click(screen.getByTestId('tour-next'));
      }
      // Step 6 (sidebar) is hidden — the engine should skip straight from 5 to 7, after it gives
      // up waiting for the target to become visible.
      expect(await screen.findByTestId('tour-step')).toHaveTextContent('5 of 7');
      await user.click(screen.getByTestId('tour-next'));
      expect(await screen.findByTestId('tour-step', {}, { timeout: 3000 })).toHaveTextContent(
        '7 of 7',
      );
    },
    10000,
  );

  it('replays a completed tour from the beginning', async () => {
    window.localStorage.setItem(TOUR_USER_KEY, '1');
    renderWithProviders(
      <>
        <DashboardHarness />
        <ReplayButton />
      </>,
    );
    expect(screen.queryByTestId('tour-welcome')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Replay tour' }));
    expect(await screen.findByTestId('tour-welcome')).toBeInTheDocument();
  });
});
