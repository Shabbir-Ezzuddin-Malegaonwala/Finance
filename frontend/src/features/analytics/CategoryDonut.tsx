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
      entries={data.map((row) => ({
        key: row.category,
        label: row.category,
        value: row.total,
        count: row.count,
      }))}
    />
  );
}
