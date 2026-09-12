import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { StatusChip } from '@/components/feedback/StatusChip';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DEFAULT_FILTERS, PAGE_SIZE_OPTIONS, type Filters } from '@/features/transactions/filters';
import { MobileTransactionCard } from '@/features/transactions/MobileTransactionCard';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Transaction, TransactionSortField, TransactionsResponse } from '@/types/api';

const COLUMNS: { field: TransactionSortField; label: string }[] = [
  { field: 'userId', label: 'Name' },
  { field: 'date', label: 'Date' },
  { field: 'amount', label: 'Amount' },
  { field: 'status', label: 'Status' },
];

type AriaSort = 'ascending' | 'descending' | 'none';

function sortStateFor(filters: Filters, field: TransactionSortField): AriaSort {
  if (filters.sort !== field) return 'none';
  return filters.order === 'asc' ? 'ascending' : 'descending';
}

function SortIcon({ state }: { state: AriaSort }) {
  if (state === 'ascending') return <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />;
  if (state === 'descending') return <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />;
  return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden="true" />;
}

export function TransactionsTable({
  response,
  isLoading,
  isError,
  filters,
  onFiltersChange,
  onRetry,
}: {
  response: TransactionsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  filters: Filters;
  onFiltersChange: (next: Filters) => void;
  onRetry: () => void;
}) {
  const toggleSort = (field: TransactionSortField) => {
    const nextOrder = filters.sort === field && filters.order === 'desc' ? 'asc' : 'desc';
    onFiltersChange({ ...filters, sort: field, order: nextOrder, page: 1 });
  };

  if (isError) {
    return (
      <ErrorState
        title="Couldn't load transactions"
        action={{ label: 'Retry', onClick: onRetry }}
      />
    );
  }

  const transactions = response?.data ?? [];
  const meta = response?.meta;
  const isEmpty = !isLoading && transactions.length === 0;

  return (
    <div data-testid="transactions-table" className="space-y-4">
      <div className="hidden overflow-hidden rounded-2xl bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="border-none bg-surface hover:bg-surface [&>th:first-child]:rounded-l-xl [&>th:last-child]:rounded-r-xl">
              {COLUMNS.map((column) => {
                const state = sortStateFor(filters, column.field);
                return (
                  <TableHead key={column.field} aria-sort={state} className="text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => toggleSort(column.field)}
                      className="inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {column.label}
                      <SortIcon state={state} />
                    </button>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: filters.limit }).map((_, index) => (
                  <TableRow key={index}>
                    {COLUMNS.map((column) => (
                      <TableCell key={column.field}>
                        <Skeleton className="h-5 w-24" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : transactions.map((transaction) => (
                  <DesktopRow key={transaction.id} transaction={transaction} />
                ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-3 md:hidden">
        {isLoading
          ? Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))
          : transactions.map((transaction) => (
              <MobileTransactionCard key={transaction.id} transaction={transaction} />
            ))}
      </div>

      {isEmpty ? (
        <EmptyState
          title="No transactions found"
          description="Try adjusting or clearing your filters."
          action={{
            label: 'Clear filters',
            onClick: () => onFiltersChange({ ...DEFAULT_FILTERS, limit: filters.limit }),
          }}
        />
      ) : null}

      {meta && !isEmpty ? (
        <PaginationBar meta={meta} filters={filters} onFiltersChange={onFiltersChange} />
      ) : null}
    </div>
  );
}

function DesktopRow({ transaction }: { transaction: Transaction }) {
  const { formatDate, formatSignedAmount } = usePreferences();
  return (
    <TableRow data-testid="transaction-row">
      <TableCell className="py-5">
        <div className="flex items-center gap-3">
          <Avatar src={transaction.userProfile} name={transaction.userName} size={40} />
          <span className="font-medium text-foreground">{transaction.userName}</span>
        </div>
      </TableCell>
      <TableCell className="py-5 text-muted-foreground">{formatDate(transaction.date)}</TableCell>
      <TableCell
        data-testid="amount"
        className={cn(
          'py-5 font-semibold tabular-nums',
          transaction.category === 'Revenue' ? 'text-primary' : 'text-accent',
        )}
      >
        {formatSignedAmount(transaction.amount, transaction.category)}
      </TableCell>
      <TableCell className="py-5">
        <StatusChip status={transaction.status} />
      </TableCell>
    </TableRow>
  );
}

function PaginationBar({
  meta,
  filters,
  onFiltersChange,
}: {
  meta: NonNullable<TransactionsResponse['meta']>;
  filters: Filters;
  onFiltersChange: (next: Filters) => void;
}) {
  const firstRow = (meta.page - 1) * meta.limit + 1;
  const lastRow = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1">
      <p data-testid="pagination-summary" className="text-sm text-muted-foreground">
        Showing {firstRow}–{lastRow} of {meta.total}
      </p>
      <div className="flex items-center gap-3">
        <Select
          value={String(filters.limit)}
          onValueChange={(value) => onFiltersChange({ ...filters, limit: Number(value), page: 1 })}
        >
          <SelectTrigger className="h-9 w-32 rounded-full border-border bg-surface">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size} / page
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={meta.page <= 1}
            onClick={() => onFiltersChange({ ...filters, page: meta.page - 1 })}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={meta.page >= meta.totalPages}
            onClick={() => onFiltersChange({ ...filters, page: meta.page + 1 })}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
