import { Donut, DonutSkeleton } from '@/features/analytics/Donut';
import type { BreakdownByStatus } from '@/types/api';

export { DonutSkeleton as StatusDonutSkeleton };

export function StatusDonut({ data }: { data: BreakdownByStatus[] }) {
  return (
    <Donut
      title="By status"
      subtitle="Paid vs pending, both categories"
      testId="analytics-status"
      emptyTitle="No status breakdown"
      entries={data.map((row) => ({
        key: row.status,
        label: row.status,
        value: row.total,
        count: row.count,
      }))}
    />
  );
}
