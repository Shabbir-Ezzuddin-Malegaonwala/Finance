import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ColumnPicker } from '@/features/export/ColumnPicker';
import { ExportPreview } from '@/features/export/ExportPreview';
import {
  EXPORT_PRESETS,
  defaultFilename,
  loadLastColumns,
  saveLastColumns,
  sanitizeFilename,
} from '@/features/export/exportConfig';
import { useExport } from '@/features/export/useExport';
import { toExportFilters, type Filters } from '@/features/transactions/filters';
import type { ExportColumn, Transaction } from '@/types/api';

export function ExportModal({
  open,
  onOpenChange,
  filters,
  filteredTotal,
  grandTotal,
  previewRows,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: Filters;
  filteredTotal: number;
  grandTotal: number;
  previewRows: Transaction[];
}) {
  const [columns, setColumns] = useState<ExportColumn[]>(() => loadLastColumns() ?? EXPORT_PRESETS.everything.columns);
  const [filename, setFilename] = useState(defaultFilename);
  const [columnsError, setColumnsError] = useState<string | null>(null);
  const { generate, isGenerating, error } = useExport();
  const { pushChip, pushApiErrorChip } = useAlertChips();

  const handleGenerate = async () => {
    if (columns.length === 0) {
      setColumnsError('Pick at least one column to export');
      return;
    }
    setColumnsError(null);
    try {
      const result = await generate({
        columns,
        filters: toExportFilters(filters),
        filename: sanitizeFilename(filename) || defaultFilename(),
      });
      saveLastColumns(columns);
      pushChip(`Exported ${result.rowCount} rows to ${result.filename}`, 'success');
      onOpenChange(false);
    } catch (caughtError) {
      pushApiErrorChip(caughtError);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Export CSV</DialogTitle>
        </DialogHeader>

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

        <ColumnPicker
          selected={columns}
          onChange={(next) => {
            setColumns(next);
            if (next.length > 0) setColumnsError(null);
          }}
        />
        {columnsError ? <p className="text-xs font-medium text-destructive">{columnsError}</p> : null}

        <div className="space-y-2">
          <Label htmlFor="export-filename">File name</Label>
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

        {error ? <p className="text-xs font-medium text-destructive">Export failed, try again.</p> : null}

        <div className="flex justify-end">
          <Button type="button" onClick={handleGenerate} disabled={isGenerating} className="gap-2">
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {isGenerating ? 'Generating…' : 'Generate'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
