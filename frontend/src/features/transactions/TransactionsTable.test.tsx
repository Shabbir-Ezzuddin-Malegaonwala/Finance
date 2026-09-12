import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_FILTERS } from '@/features/transactions/filters';
import { TransactionsTable } from '@/features/transactions/TransactionsTable';
import { formatSignedAmount } from '@/lib/format';
import { mockTransaction, mockTransactionsResponse } from '@/test/mocks/handlers';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('TransactionsTable', () => {
  it('shows the empty state with a working Clear filters action when there are no rows', () => {
    const onFiltersChange = vi.fn();
    renderWithProviders(
      <TransactionsTable
        response={{ data: [], meta: mockTransactionsResponse({ total: 0, totalPages: 0 }).meta }}
        isLoading={false}
        isError={false}
        filters={{ ...DEFAULT_FILTERS, q: 'nothing matches' }}
        onFiltersChange={onFiltersChange}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(onFiltersChange).toHaveBeenCalledWith(DEFAULT_FILTERS);
  });

  it('marks the active sort column with aria-sort and toggles order on click', () => {
    const onFiltersChange = vi.fn();
    renderWithProviders(
      <TransactionsTable
        response={mockTransactionsResponse()}
        isLoading={false}
        isError={false}
        filters={DEFAULT_FILTERS}
        onFiltersChange={onFiltersChange}
        onRetry={vi.fn()}
      />,
    );

    const dateHeader = screen.getByRole('columnheader', { name: /date/i });
    expect(dateHeader).toHaveAttribute('aria-sort', 'descending');

    fireEvent.click(screen.getByRole('button', { name: /^date/i }));
    expect(onFiltersChange).toHaveBeenCalledWith({
      ...DEFAULT_FILTERS,
      sort: 'date',
      order: 'asc',
    });

    const amountHeader = screen.getByRole('columnheader', { name: /amount/i });
    expect(amountHeader).toHaveAttribute('aria-sort', 'none');
  });

  it('shows a retry action on error', () => {
    const onRetry = vi.fn();
    renderWithProviders(
      <TransactionsTable
        response={undefined}
        isLoading={false}
        isError
        filters={DEFAULT_FILTERS}
        onFiltersChange={vi.fn()}
        onRetry={onRetry}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders one row per transaction with a colored, signed amount', () => {
    renderWithProviders(
      <TransactionsTable
        response={mockTransactionsResponse({ total: 1, totalPages: 1 })}
        isLoading={false}
        isError={false}
        filters={DEFAULT_FILTERS}
        onFiltersChange={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    const transaction = mockTransaction();
    expect(screen.getAllByTestId('transaction-row')).toHaveLength(1);
    expect(screen.getAllByTestId('amount')[0]).toHaveTextContent(
      formatSignedAmount(transaction.amount, transaction.category),
    );
  });
});
