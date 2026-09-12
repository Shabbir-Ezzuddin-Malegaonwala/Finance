import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { usePreferences } from '@/features/preferences/usePreferences';
import { EXPORT_COLUMN_LABELS, type ExportColumn, type Transaction } from '@/types/api';

const PREVIEW_ROW_COUNT = 3;

export function ExportPreview({ columns, rows }: { columns: ExportColumn[]; rows: Transaction[] }) {
  const { formatCurrency, formatDate } = usePreferences();
  const previewRows = rows.slice(0, PREVIEW_ROW_COUNT);

  const cellValue = (transaction: Transaction, column: ExportColumn): string => {
    switch (column) {
      case 'date':
        return formatDate(transaction.date);
      case 'amount':
        return formatCurrency(transaction.amount);
      default:
        return String(transaction[column]);
    }
  };

  if (columns.length === 0) {
    return <p className="text-xs text-muted-foreground">Pick columns to see a preview.</p>;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow className="bg-surface hover:bg-surface">
            {columns.map((column) => (
              <TableHead key={column} className="text-xs">
                {EXPORT_COLUMN_LABELS[column]}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {previewRows.map((row) => (
            <TableRow key={row.id}>
              {columns.map((column) => (
                <TableCell key={column} className="text-xs">
                  {cellValue(row, column)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
