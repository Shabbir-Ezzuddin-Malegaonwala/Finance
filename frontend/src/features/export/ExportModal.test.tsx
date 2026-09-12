import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ExportModal } from '@/features/export/ExportModal';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';
import { DEFAULT_FILTERS } from '@/features/transactions/filters';
import { downloadBlob } from '@/lib/download';
import { mockReport, mockReportCsv, mockReports } from '@/test/mocks/fixtures';
import { server } from '@/test/mocks/server';

vi.mock('@/lib/download', () => ({
  downloadBlob: vi.fn(async (_response: Response, fallbackFilename: string) => fallbackFilename),
}));

const downloadBlobMock = vi.mocked(downloadBlob);

function renderModal() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <AuthProvider>
          <PreferencesProvider>
            <TooltipProvider>
              <ExportModal
                open
                onOpenChange={() => {}}
                filters={DEFAULT_FILTERS}
                filteredTotal={0}
                grandTotal={0}
                previewRows={[]}
              />
            </TooltipProvider>
          </PreferencesProvider>
        </AuthProvider>
      </AlertChipsProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

const user = userEvent.setup({ pointerEventsCheck: 0 });

const csvResponse = (filename: string, rowCount: number) =>
  new HttpResponse(mockReportCsv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Row-Count': String(rowCount),
    },
  });

async function openHistory() {
  await user.click(screen.getByRole('tab', { name: 'History' }));
  const history = await screen.findByTestId('reports-history');
  await waitFor(() =>
    expect(within(history).getAllByTestId('report-row').length).toBeGreaterThan(0),
  );
  return history;
}

beforeEach(() => {
  downloadBlobMock.mockClear();
});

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

  it('offers "Configure" and "History" tabs and preselects the preferred preset columns', () => {
    renderModal();

    expect(screen.getByRole('tab', { name: 'Configure' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'History' })).toBeInTheDocument();
    // DEFAULT_PREFERENCES.defaultExportPreset === 'finance-summary' → 4 columns
    expect(screen.getByText(/selected columns · drag to reorder \(4\/7\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText<HTMLInputElement>(/^file name$/i).value).toMatch(
      /^finance-summary-\d{4}-\d{2}-\d{2}$/,
    );
  });

  describe('History tab', () => {
    it('lists reports with a status chip per generating / ready / failed', async () => {
      server.use(
        http.get('/api/reports', () =>
          HttpResponse.json({
            data: [
              ...mockReports,
              mockReport({
                id: 'rpt_000',
                filename: 'broken.csv',
                status: 'failed',
                rowCount: null,
                sizeBytes: null,
                error: 'Report exceeded 16 MB',
              }),
            ],
            meta: { page: 1, limit: 20, total: 3, totalPages: 1 },
          }),
        ),
      );
      renderModal();

      const history = await openHistory();
      const rows = within(history).getAllByTestId('report-row');
      expect(rows).toHaveLength(3);

      expect(within(rows[0]!).getByTestId('status-chip')).toHaveTextContent('Generating');
      expect(within(rows[0]!).getByRole('button', { name: 'Download' })).toBeDisabled();

      expect(within(rows[1]!).getByTestId('status-chip')).toHaveTextContent('Ready');
      expect(rows[1]).toHaveTextContent('transactions-2024.csv');
      expect(rows[1]).toHaveTextContent('300 rows');
      expect(rows[1]).toHaveTextContent('20 KB');
      expect(within(rows[1]!).getByRole('button', { name: 'Download' })).toBeEnabled();

      expect(within(rows[2]!).getByTestId('status-chip')).toHaveTextContent('Failed');
      expect(rows[2]).toHaveTextContent('Report exceeded 16 MB');
    });

    it('Download fetches /reports/:id/download and hands the blob to the download helper', async () => {
      const downloadRequests = vi.fn();
      server.use(
        http.get('/api/reports/:id/download', ({ params }) => {
          downloadRequests(params.id);
          return csvResponse('transactions-2024.csv', 300);
        }),
      );
      renderModal();

      const history = await openHistory();
      const readyRow = within(history).getAllByTestId('report-row')[1]!;
      await user.click(within(readyRow).getByRole('button', { name: 'Download' }));

      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1));
      expect(downloadRequests).toHaveBeenCalledWith('rpt_001');
      expect(downloadBlobMock).toHaveBeenCalledWith(expect.any(Response), 'transactions-2024.csv');
      expect(await screen.findByRole('status')).toHaveTextContent(
        'Downloaded 300 rows to transactions-2024.csv',
      );
    });

    it('Delete asks for confirmation before calling DELETE /reports/:id', async () => {
      const deleteRequests = vi.fn();
      server.use(
        http.delete('/api/reports/:id', ({ params }) => {
          deleteRequests(params.id);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderModal();

      const history = await openHistory();
      const generatingRow = within(history).getAllByTestId('report-row')[0]!;
      await user.click(within(generatingRow).getByRole('button', { name: 'Delete' }));

      const confirm = await screen.findByRole('dialog', { name: /delete report\?/i });
      expect(confirm).toHaveTextContent('pending-revenue.csv');
      expect(deleteRequests).not.toHaveBeenCalled();

      await user.click(within(confirm).getByRole('button', { name: /confirm delete/i }));

      await waitFor(() => expect(deleteRequests).toHaveBeenCalledWith('rpt_002'));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /delete report\?/i })).not.toBeInTheDocument(),
      );
    });

    it('Cancel in the confirm dialog does not delete', async () => {
      const deleteRequests = vi.fn();
      server.use(
        http.delete('/api/reports/:id', () => {
          deleteRequests();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderModal();

      const history = await openHistory();
      await user.click(within(history).getAllByRole('button', { name: 'Delete' })[0]!);
      const confirm = await screen.findByRole('dialog', { name: /delete report\?/i });
      await user.click(within(confirm).getByRole('button', { name: /cancel/i }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /delete report\?/i })).not.toBeInTheDocument(),
      );
      expect(deleteRequests).not.toHaveBeenCalled();
    });
  });

  describe('Generate', () => {
    it('creates the report, downloads it, shows the success chip and invalidates history + notifications', async () => {
      const createRequests = vi.fn();
      const downloadRequests = vi.fn();
      server.use(
        http.post('/api/reports', async ({ request }) => {
          const body = (await request.json()) as { columns: string[]; filename?: string };
          createRequests(body);
          return HttpResponse.json(
            { data: mockReport({ id: 'rpt_new', filename: `${body.filename}.csv`, rowCount: 42 }) },
            { status: 201 },
          );
        }),
        http.get('/api/reports/:id/download', ({ params }) => {
          downloadRequests(params.id);
          return csvResponse('generated.csv', 42);
        }),
      );
      const { queryClient } = renderModal();
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

      await user.click(screen.getByRole('button', { name: 'Generate' }));

      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1));
      expect(createRequests).toHaveBeenCalledWith(
        expect.objectContaining({
          columns: ['date', 'amount', 'category', 'status'],
          filename: expect.stringMatching(/^finance-summary-\d{4}-\d{2}-\d{2}$/),
        }),
      );
      expect(downloadRequests).toHaveBeenCalledWith('rpt_new');
      expect(downloadBlobMock).toHaveBeenCalledWith(
        expect.any(Response),
        expect.stringMatching(/^finance-summary-\d{4}-\d{2}-\d{2}\.csv$/),
      );
      // the Configure tab's dnd-kit live region is also role="status"
      expect(
        await screen.findByText(/exported 42 rows to finance-summary-\d{4}-\d{2}-\d{2}\.csv/i),
      ).toBeInTheDocument();
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['reports'] });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
      // stays open so the new row is reachable in History
      expect(screen.getByRole('dialog', { name: /export csv/i })).toBeInTheDocument();
    });

    it('does not download a failed report and surfaces its error', async () => {
      server.use(
        http.post('/api/reports', () =>
          HttpResponse.json(
            {
              data: mockReport({
                id: 'rpt_failed',
                status: 'failed',
                rowCount: null,
                sizeBytes: null,
                error: 'Report exceeded 16 MB',
              }),
            },
            { status: 201 },
          ),
        ),
      );
      renderModal();

      await user.click(screen.getByRole('button', { name: 'Generate' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Report exceeded 16 MB');
      expect(downloadBlobMock).not.toHaveBeenCalled();
    });

    it('blocks Generate when no columns are selected', () => {
      renderModal();

      fireEvent.click(screen.getByText('Clear'));
      fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

      expect(screen.getByText(/pick at least one column to export/i)).toBeInTheDocument();
    });
  });
});
