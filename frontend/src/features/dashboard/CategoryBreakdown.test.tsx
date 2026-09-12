import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryBreakdown } from '@/features/dashboard/CategoryBreakdown';
import { mockBreakdown } from '@/test/mocks/fixtures';
import { renderWithProviders } from '@/test/renderWithProviders';

function renderBreakdown(breakdown = mockBreakdown) {
  return renderWithProviders(<CategoryBreakdown breakdown={breakdown} />);
}

describe('CategoryBreakdown', () => {
  it('shows the category total in the centre, a legend with amounts and the status split', () => {
    renderBreakdown();

    const card = within(screen.getByTestId('dashboard-breakdown'));
    expect(card.getByTestId('donut-total')).toHaveTextContent('$546,408.25');

    const legend = card.getAllByTestId('donut-legend-item');
    expect(legend.map((item) => item.dataset.key)).toEqual(['Revenue', 'Expense']);
    expect(legend[0]).toHaveTextContent('$339,803.25');
    expect(legend[0]).toHaveTextContent('62.2%');
    expect(legend[1]).toHaveTextContent('$206,605.00');

    const statuses = card.getAllByTestId('dashboard-breakdown-status');
    expect(statuses.map((row) => row.dataset.key)).toEqual(['Paid', 'Pending']);
    expect(statuses[0]).toHaveTextContent('$341,105.25');
    expect(statuses[0]).toHaveTextContent('186 txns');
    expect(statuses[1]).toHaveTextContent('$205,303.00');

    expect(card.getByRole('link', { name: 'See analytics' })).toHaveAttribute('href', '/analytics');
  });

  it('shows an empty state when there is nothing to break down', () => {
    renderBreakdown({ byCategory: [], byStatus: [], byUser: [] });

    const card = within(screen.getByTestId('dashboard-breakdown'));
    expect(card.getByTestId('empty-state')).toHaveTextContent('No breakdown yet');
    expect(card.queryByTestId('dashboard-breakdown-status')).not.toBeInTheDocument();
  });
});
