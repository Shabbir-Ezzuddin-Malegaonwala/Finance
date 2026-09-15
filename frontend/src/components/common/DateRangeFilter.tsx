import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subDays } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const DATE_PRESETS: { label: string; range: () => DateRange }[] = [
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

export function DateRangeFilter({
  dateFrom,
  dateTo,
  onChange,
  testId,
}: {
  dateFrom?: Date | null;
  dateTo?: Date | null;
  onChange: (range: { from?: Date | null; to?: Date | null }) => void;
  testId?: string;
}) {
  const range: DateRange | undefined = dateFrom ? { from: dateFrom, to: dateTo ?? undefined } : undefined;

  const label =
    dateFrom && dateTo
      ? `${format(dateFrom, 'd MMM yyyy')} – ${format(dateTo, 'd MMM yyyy')}`
      : dateFrom
        ? `From ${format(dateFrom, 'd MMM yyyy')}`
        : 'Date range';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-11 gap-2 rounded-full border-transparent bg-surface px-4 font-normal text-muted-foreground"
          data-testid={testId}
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
                onChange({ from: next.from, to: next.to });
              }}
            >
              {preset.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange({ from: null, to: null })}
          >
            All
          </Button>
        </div>
        <Calendar
          mode="range"
          selected={range}
          onSelect={(next) => onChange({ from: next?.from, to: next?.to })}
        />
      </PopoverContent>
    </Popover>
  );
}
