import { X } from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import {
  DEFAULT_FILTERS,
  hasActiveFilters,
  type AnalyticsFilters,
} from '@/features/analytics/filters';
import { DateRangeFilter } from '@/components/common/DateRangeFilter';
import { MultiSelectFilter } from '@/features/transactions/MultiSelectFilter';
import { useTransactionUsers } from '@/features/transactions/useTransactions';
import { parseIsoDay, toIsoDay } from '@/lib/format';



export function FilterBar({
  filters,
  onFiltersChange,
}: {
  filters: AnalyticsFilters;
  onFiltersChange: (next: AnalyticsFilters) => void;
}) {
  const usersQuery = useTransactionUsers();

  function applyChange(patch: Partial<AnalyticsFilters>) {
    onFiltersChange({ ...filters, ...patch });
  }

  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="analytics-filters">
      <DateRangeFilter
        dateFrom={filters.dateFrom ? parseIsoDay(filters.dateFrom) : null}
        dateTo={filters.dateTo ? parseIsoDay(filters.dateTo) : null}
        onChange={(range) =>
          applyChange({
            dateFrom: range.from ? toIsoDay(range.from) : null,
            dateTo: range.to ? toIsoDay(range.to) : null,
          })
        }
        testId="analytics-filter-date"
      />

      <MultiSelectFilter
        label="People"
        testId="analytics-filter-user"
        options={(usersQuery.data ?? []).map((user) => ({
          value: user.userId,
          label: user.name,
        }))}
        selected={filters.userId}
        onChange={(values) => applyChange({ userId: values })}
        renderOption={(option) => {
          const user = usersQuery.data?.find((entry) => entry.userId === option.value);
          return (
            <span className="inline-flex items-center gap-2">
              {user ? <Avatar src={user.avatarUrl} name={user.name} size={20} /> : null}
              {option.label}
            </span>
          );
        }}
      />

      {hasActiveFilters(filters) ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1"
          onClick={() => onFiltersChange(DEFAULT_FILTERS)}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
