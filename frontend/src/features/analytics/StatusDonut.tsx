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
      helpText="Share of the total."
      entries={[...data]
        .sort((a, b) => Number(b.status === 'Paid') - Number(a.status === 'Paid'))
        .map((row) => ({
          key: row.status,
          label: row.status,
          value: row.total,
          count: row.count,
          color: row.status === 'Paid' ? 'hsl(var(--primary))' : 'hsl(var(--accent))',
        }))}
    />
  );
}
