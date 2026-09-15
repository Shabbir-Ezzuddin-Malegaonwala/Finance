import { useState, useRef, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ColumnPicker } from '@/features/export/ColumnPicker';
import { ExportPreview } from '@/features/export/ExportPreview';
import {
  EXPORT_PRESETS,
  defaultFilename,
  loadLastColumns,
  presetColumns,
  sanitizeFilename,
  saveLastColumns,
} from '@/features/export/exportConfig';
import { usePreferences } from '@/features/preferences/usePreferences';
import { ReportHistory } from '@/features/reports/ReportHistory';
import { useCreateReport, useDownloadReport } from '@/features/reports/useReports';
import { toExportFilters, type Filters } from '@/features/transactions/filters';
import type { ExportColumn, Transaction } from '@/types/api';

export function ExportModal({
  open,
  onOpenChange,
  exportOpenTab,
  setExportOpenTab,
  filters,
  filteredTotal,
  grandTotal,
  previewRows,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportOpenTab?: string;
  setExportOpenTab?: (tab: string) => void;
  filters: Filters;
  filteredTotal: number;
  grandTotal: number;
  previewRows: Transaction[];
}) {
  const { defaultExportPreset } = usePreferences();
  const [columns, setColumns] = useState<ExportColumn[]>(
    () => loadLastColumns(defaultExportPreset) ?? presetColumns(defaultExportPreset),
  );
  const [filename, setFilename] = useState(() => defaultFilename(defaultExportPreset));
  const [columnsError, setColumnsError] = useState<string | null>(null);
  const createReport = useCreateReport();
  const downloadReport = useDownloadReport();
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const isGeneratingReport = createReport.isPending || downloadReport.isPending;
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const buildRequest = () => ({
    columns,
    filters: toExportFilters(filters),
    filename: sanitizeFilename(filename) || defaultFilename(defaultExportPreset),
  });

  const requireColumns = () => {
    if (columns.length === 0) {
      setColumnsError('Pick at least one column to export');
      return false;
    }
    setColumnsError(null);
    return true;
  };

  const handleGenerate = async () => {
    if (!requireColumns()) return;
    try {
      abortRef.current = new AbortController();
      const signal = abortRef.current.signal;
      // We check signal.aborted since TanStack mutation async wrapper doesn't take signal cleanly natively.
      const report = await createReport.mutateAsync(buildRequest());
      if (signal.aborted) return;
      saveLastColumns(columns, defaultExportPreset);
      if (report.status === 'failed') {
        pushChip(report.error ?? `Report ${report.filename} failed`, 'error');
        return;
      }
      if (report.status === 'generating') {
        pushChip(`Report ${report.filename} is generating — check History`, 'info');
        return;
      }
      const result = await downloadReport.mutateAsync(report);
      if (signal.aborted) return;
      pushChip(`Exported ${result.rowCount} rows to ${result.filename}`, 'success');
    } catch (caught) {
      const caughtError = caught as { name?: string; code?: string };
      if (caughtError?.name === 'AbortError' || caughtError?.code === 'REQUEST_ABORTED') return;
      pushApiErrorChip(caughtError);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Export CSV</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="configure" value={exportOpenTab} onValueChange={setExportOpenTab}>
          <TabsList>
            <TabsTrigger value="configure">Configure</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="configure" className="mt-4 grid gap-4">
            <div className="flex flex-wrap gap-2">
              {Object.values(EXPORT_PRESETS).map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setColumns(preset.columns);
                    setColumnsError(null);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-foreground">Columns</p>
              <HelpHint
                label="Columns"
                text="Only the ticked columns go into the file; drag chips to set their order."
              />
            </div>
            <ColumnPicker
              selected={columns}
              onChange={(next) => {
                setColumns(next);
                if (next.length > 0) setColumnsError(null);
              }}
            />
            {columnsError ? (
              <p className="text-xs font-medium text-destructive">{columnsError}</p>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="export-filename">File name</Label>
                <HelpHint label="File name" text="Letters, numbers, - and _ only." />
              </div>
              <Input
                id="export-filename"
                value={filename}
                onChange={(event) => setFilename(event.target.value)}
                className="max-w-xs"
              />
            </div>

            <div>
              <p className="pb-2 text-xs text-muted-foreground">Preview</p>
              <ExportPreview columns={columns} rows={previewRows} />
            </div>

            <p className="text-sm text-muted-foreground">
              Exporting {filteredTotal} of {grandTotal} rows · current filters applied
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className="mr-auto text-xs text-muted-foreground">
                Saved to History · downloads automatically when ready
              </p>
              <Button type="button" onClick={handleGenerate} disabled={isGeneratingReport} className="gap-2">
                {isGeneratingReport ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {isGeneratingReport ? 'Generating…' : 'Generate'}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-4 space-y-3">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-foreground">History</p>
              <HelpHint
                label="History"
                text="Every report you generated; download again or delete."
              />
            </div>
            <ReportHistory />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
