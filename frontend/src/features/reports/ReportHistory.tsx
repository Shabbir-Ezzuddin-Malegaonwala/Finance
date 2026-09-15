import { useState } from 'react';
import { Download, FileText, Loader2, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PaginationBar } from '@/components/common/PaginationBar';
import { usePreferences } from '@/features/preferences/usePreferences';
import { ReportStatusChip } from '@/features/reports/ReportStatusChip';
import { formatBytes } from '@/features/reports/formatBytes';
import { useDeleteReport, useDownloadReport, useReports } from '@/features/reports/useReports';
import type { Report } from '@/types/api';

const HISTORY_PAGE_SIZE = 20;

function ReportRow({
  report,
  onDownload,
  onDelete,
  isDownloading,
}: {
  report: Report;
  onDownload: (report: Report) => void;
  onDelete: (report: Report) => void;
  isDownloading: boolean;
}) {
  const { formatDate } = usePreferences();
  return (
    <li
      data-testid="report-row"
      className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{report.filename}</p>
        <p className="text-xs text-muted-foreground">
          {formatDate(report.createdAt)} · {report.rowCount ?? '—'} rows ·{' '}
          {formatBytes(report.sizeBytes)}
        </p>
        {report.error ? <p className="text-xs text-destructive">{report.error}</p> : null}
      </div>
      <ReportStatusChip status={report.status} className="justify-self-end" />
      <div className="col-span-2 flex justify-end gap-2 sm:col-span-1">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onDownload(report)}
          disabled={report.status !== 'ready' || isDownloading}
        >
          {isDownloading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Download aria-hidden="true" />
          )}
          Download
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(report)}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </div>
    </li>
  );
}

export function ReportHistory() {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useReports({ page, limit: HISTORY_PAGE_SIZE });
  const download = useDownloadReport();
  const remove = useDeleteReport();
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const [pendingDelete, setPendingDelete] = useState<Report | null>(null);

  const handleDownload = async (report: Report) => {
    try {
      const result = await download.mutateAsync(report);
      pushChip(`Downloaded ${result.rowCount} rows to ${result.filename}`, 'success');
    } catch (caughtError) {
      pushApiErrorChip(caughtError);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await remove.mutateAsync(pendingDelete.id);
      pushChip(`Deleted ${pendingDelete.filename}`, 'success');
      setPendingDelete(null);
    } catch (caughtError) {
      pushApiErrorChip(caughtError);
    }
  };

  if (isPending) {
    return (
      <div data-testid="reports-history" className="space-y-2">
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-14 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div data-testid="reports-history" className="space-y-4">
        <ErrorState
          title="Couldn't load report history"
          action={{ label: 'Retry', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const reports = data?.data ?? [];

  return (
    <div data-testid="reports-history">
      {reports.length === 0 ? (
        <EmptyState
          title="No reports yet"
          description="Generate a report from the Configure tab and it will show up here."
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          className="py-10"
        />
      ) : (
        <ul className="divide-y divide-border">
          {reports.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              onDownload={handleDownload}
              onDelete={setPendingDelete}
              isDownloading={download.isPending && download.variables?.id === report.id}
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete report?"
        description={`${pendingDelete?.filename} will be removed from your history. This can't be undone.`}
        confirmLabel="Confirm delete"
        isPending={remove.isPending}
        onConfirm={handleConfirmDelete}
      />

      {data?.meta && data.meta.totalPages > 1 && reports.length > 0 ? (
        <div className="mt-4">
          <PaginationBar
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            limit={data.meta.limit}
            onPageChange={setPage}
          />
        </div>
      ) : null}
    </div>
  );
}
