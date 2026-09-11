import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { ExportModal } from '@/features/export/ExportModal';
import { DEFAULT_FILTERS } from '@/features/transactions/filters';

function renderModal() {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <ExportModal
          open
          onOpenChange={() => {}}
          filters={DEFAULT_FILTERS}
          filteredTotal={0}
          grandTotal={0}
          previewRows={[]}
        />
      </AlertChipsProvider>
    </QueryClientProvider>,
  );
}

describe('ExportModal', () => {
  it('titles the dialog "Export CSV"', () => {
    renderModal();
    expect(screen.getByRole('dialog', { name: /export csv/i })).toBeInTheDocument();
  });

  it('blocks Generate and shows an inline error once every column is cleared', () => {
    renderModal();

    fireEvent.click(screen.getByText('Clear'));
    fireEvent.click(screen.getByRole('button', { name: /^generate$/i }));

    expect(screen.getByText(/pick at least one column to export/i)).toBeInTheDocument();
  });
});
