import { useEffect, useRef, useState, type ReactNode } from 'react';
import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subDays } from 'date-fns';
import { parseIsoDay, toIsoDay } from '@/lib/format';
import { CalendarDays, Search, X } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DEFAULT_FILTERS, hasActiveFilters, type Filters } from '@/features/transactions/filters';
import { MultiSelectFilter } from '@/features/transactions/MultiSelectFilter';
import { useDebouncedValue } from '@/features/transactions/useDebouncedValue';
import { useTransactionUsers } from '@/features/transactions/useTransactions';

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
  filters: Filters;
  onChange: (next: Partial<Filters>) => void;
}) {
  const from = filters.dateFrom ? parseIsoDay(filters.dateFrom) : null;
  const to = filters.dateTo ? parseIsoDay(filters.dateTo) : null;
  const range: DateRange | undefined = from ? { from, to: to ?? undefined } : undefined;

  const label = from && to ? `${format(from, 'd MMM')} – ${format(to, 'd MMM')}` : 'Date range';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-11 gap-2 rounded-full border-transparent bg-surface px-4 font-normal text-muted-foreground"
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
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

export function FiltersBar({
  filters,
  onFiltersChange,
  title,
  compact = false,
}: {
  filters: Filters;
  onFiltersChange: (next: Filters) => void;
  title?: ReactNode;
  compact?: boolean;
}) {
  const [searchText, setSearchText] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(searchText, 300);
  const lastAppliedSearch = useRef(filters.q);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const usersQuery = useTransactionUsers();

  useEffect(() => {
    if (debouncedSearch !== filters.q) applyChange({ q: debouncedSearch });
    lastAppliedSearch.current = debouncedSearch;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    if (filters.q !== lastAppliedSearch.current) {
      setSearchText(filters.q);
      lastAppliedSearch.current = filters.q;
    }
  }, [filters.q]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === 'Escape' && target === searchInputRef.current) {
        setSearchText('');
        applyChange({ q: '' });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  function applyChange(patch: Partial<Filters>) {
    onFiltersChange({ ...filters, ...patch, page: 1 });
  }

  function clearAll() {
    setSearchText('');
    onFiltersChange({ ...DEFAULT_FILTERS, limit: filters.limit });
  }

  return (
    <div data-tour="filters" className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        {title}
        <div className="relative">
          <Input
            ref={searchInputRef}
            type="search"
            placeholder="Search for anything…"
            aria-label="Search transactions"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            className="h-11 w-72 rounded-full border-transparent bg-surface pl-5 pr-11 md:w-80"
          />
          <Search
            className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>

        <DateRangeFilter filters={filters} onChange={applyChange} />
      </div>

      {compact ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="decimal"
              aria-label="Minimum amount"
              placeholder="Min $"
              value={filters.amountMin ?? ''}
              onChange={(event) =>
                applyChange({
                  amountMin: event.target.value === '' ? null : Number(event.target.value),
                })
              }
              className="h-10 w-24 rounded-full border-transparent bg-surface"
            />
            <span className="text-muted-foreground">–</span>
            <Input
              type="number"
              inputMode="decimal"
              aria-label="Maximum amount"
              placeholder="Max $"
              value={filters.amountMax ?? ''}
              onChange={(event) =>
                applyChange({
                  amountMax: event.target.value === '' ? null : Number(event.target.value),
                })
              }
              className="h-10 w-24 rounded-full border-transparent bg-surface"
            />
          </div>

          <MultiSelectFilter
            label="Category"
            testId="filter-category"
            options={[
              { value: 'Revenue', label: 'Revenue' },
              { value: 'Expense', label: 'Expense' },
            ]}
            selected={filters.category}
            onChange={(values) => applyChange({ category: values as Filters['category'] })}
          />

          <MultiSelectFilter
            label="Status"
            testId="filter-status"
            options={[
              { value: 'Paid', label: 'Paid' },
              { value: 'Pending', label: 'Pending' },
            ]}
            selected={filters.status}
            onChange={(values) => applyChange({ status: values as Filters['status'] })}
          />

          <MultiSelectFilter
            label="User"
            testId="filter-user"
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
            <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={clearAll}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
