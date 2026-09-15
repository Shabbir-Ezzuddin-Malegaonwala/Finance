import { Donut, DonutSkeleton } from '@/features/analytics/Donut';
import type { BreakdownByCategory } from '@/types/api';

export { DonutSkeleton as CategoryDonutSkeleton };

export function CategoryDonut({ data }: { data: BreakdownByCategory[] }) {
  return (
    <Donut
      title="By category"
      subtitle="Revenue vs expenses, all statuses"
      testId="analytics-category"
      emptyTitle="No category breakdown"
      helpText="Share of the total."
      entries={[...data]
        .sort((a, b) => Number(b.category === 'Revenue') - Number(a.category === 'Revenue'))
        .map((row) => ({
          key: row.category,
          label: row.category,
          value: row.total,
          count: row.count,
          color: row.category === 'Revenue' ? 'hsl(var(--primary))' : 'hsl(var(--accent))',
        }))}
    />
  );
}
