import React from 'react';

export function PaginationBar({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  children,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  children?: React.ReactNode;
}) {
  const firstRow = (page - 1) * limit + 1;
  const lastRow = Math.min(page * limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1">
      <p data-testid="pagination-summary" className="text-sm text-muted-foreground">
        Showing {firstRow}–{lastRow} of {total}
      </p>
      <div className="flex items-center gap-3">
        {children}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
