import { cn } from '@/lib/utils';

type ChartTooltipProps = { label: string; value: string; className?: string };

export function ChartTooltip({ label, value, className }: ChartTooltipProps) {
  return (
    <div
      className={cn(
        'min-w-[8.5rem] rounded-2xl bg-[hsl(137_65%_30%)] px-5 py-3 text-white shadow-[0_12px_32px_-8px_hsl(var(--primary)/0.6)]',
        className,
      )}
    >
      <p className="text-xs font-medium text-white/85">{label}</p>
      <p className="text-2xl font-semibold leading-tight">{value}</p>
    </div>
  );
}
