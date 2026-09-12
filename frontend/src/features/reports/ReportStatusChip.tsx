import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ReportStatus } from '@/types/api';

// Mirrors StatusChip (Paid → primary, Pending → accent); StatusChip itself only accepts
// TransactionStatus, so report statuses get their own label/style map here.
const REPORT_STATUS_STYLES: Record<ReportStatus, { label: string; className: string }> = {
  generating: { label: 'Generating', className: 'bg-accent/20 text-accent' },
  ready: { label: 'Ready', className: 'bg-primary/20 text-primary' },
  failed: { label: 'Failed', className: 'bg-destructive/20 text-destructive' },
};

export function ReportStatusChip({
  status,
  className,
}: {
  status: ReportStatus;
  className?: string;
}) {
  const { label, className: statusClassName } = REPORT_STATUS_STYLES[status];
  return (
    <Badge
      variant="outline"
      data-testid="status-chip"
      data-status={status}
      className={cn('border-transparent px-3 py-1', statusClassName, className)}
    >
      {label}
    </Badge>
  );
}
