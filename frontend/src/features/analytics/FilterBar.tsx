import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subDays } from 'date-fns';
import { CalendarDays, X } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DEFAULT_FILTERS,
  hasActiveFilters,
  type AnalyticsFilters,
} from '@/features/analytics/filters';
import { MultiSelectFilter } from '@/features/transactions/MultiSelectFilter';
import { useTransactionUsers } from '@/features/transactions/useTransactions';
import { parseIsoDay, toIsoDay } from '@/lib/format';

// Same presets as the transactions FiltersBar so both pages answer the same questions.
const DATE_PRESETS: { label: string; range: () => DateRange }[] = [
  {
    label: 'This month',
    range: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }),
  },
  { label: 'Last 30 days', range: () => ({ from: subDays(new Date(), 30), to: new Date() }) },
  {
    label: 'This year',
    range: () => ({ from: startOfYear(new Date()), to: endOfYear(new Date()) }),
  },
];

function DateRangeFilter({
  filters,
  onChange,
}: {
  filters: AnalyticsFilters;
  onChange: (next: Partial<AnalyticsFilters>) => void;
}) {
  const from = filters.dateFrom ? parseIsoDay(filters.dateFrom) : null;
  const to = filters.dateTo ? parseIsoDay(filters.dateTo) : null;
  const range: DateRange | undefined = from ? { from, to: to ?? undefined } : undefined;

  const label =
    from && to
      ? `${format(from, 'd MMM yyyy')} – ${format(to, 'd MMM yyyy')}`
      : from
        ? `From ${format(from, 'd MMM yyyy')}`
        : 'All time';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          data-testid="analytics-filter-date"
          className="h-11 gap-2 rounded-full border-transparent bg-surface px-4 font-normal text-muted-foreground"
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Date range:</span>
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start">
        <div className="flex flex-wrap gap-2 pb-3">
          {DATE_PRESETS.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const next = preset.range();
                onChange({
                  dateFrom: next.from ? toIsoDay(next.from) : null,
                  dateTo: next.to ? toIsoDay(next.to) : null,
                });
              }}
            >
              {preset.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange({ dateFrom: null, dateTo: null })}
          >
            All
          </Button>
        </div>
        <Calendar
          mode="range"
          selected={range}
          onSelect={(next) =>
            onChange({
              dateFrom: next?.from ? toIsoDay(next.from) : null,
              dateTo: next?.to ? toIsoDay(next.to) : null,
            })
          }
        />
      </PopoverContent>
    </Popover>
  );
}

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
      <DateRangeFilter filters={filters} onChange={applyChange} />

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
