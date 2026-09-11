import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { TransactionStatus } from '@/types/api';

const STATUS_STYLES: Record<TransactionStatus, string> = {
  Paid: 'bg-primary/20 text-primary',
  Pending: 'bg-accent/20 text-accent',
};

export function StatusChip({
  status,
  className,
}: {
  status: TransactionStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      data-testid="status-chip"
      className={cn('border-transparent px-3 py-1', STATUS_STYLES[status], className)}
    >
      {status}
    </Badge>
  );
}
