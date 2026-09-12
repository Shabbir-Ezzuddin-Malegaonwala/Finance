import { addDays, format, getISODay, isValid, parse, parseISO } from 'date-fns';
import type { TransactionCategory } from '@/types/api';

const usdFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatCurrency(amount: number) {
  return usdFormatter.format(amount);
}

export function formatDate(iso: string) {
  return format(parseISO(iso), 'EEE, d MMM yyyy');
}

export function formatSignedAmount(amount: number, category: TransactionCategory) {
  return `${category === 'Revenue' ? '+' : '-'}${usdFormatter.format(amount)}`;
}

type TrendPeriod = { start: Date; kind: 'month' | 'week' | 'day' };

const WEEK_PERIOD = /^(\d{4})-W(\d{2})$/;

function parseTrendPeriod(period: string): TrendPeriod | null {
  const week = WEEK_PERIOD.exec(period);
  if (week) {
    const jan4 = new Date(Number(week[1]), 0, 4);
    const start = addDays(jan4, (Number(week[2]) - 1) * 7 - (getISODay(jan4) - 1));
    return { start, kind: 'week' };
  }
  if (/^\d{4}-\d{2}$/.test(period))
    return { start: parse(period, 'yyyy-MM', new Date()), kind: 'month' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(period))
    return { start: parseIsoDay(period) ?? new Date(NaN), kind: 'day' };
  return null;
}

const PERIOD_LABELS: Record<TrendPeriod['kind'], { short: string; full: string }> = {
  month: { short: 'MMM', full: 'MMM yyyy' },
  week: { short: 'd MMM', full: "'Week of' d MMM yyyy" },
  day: { short: 'd MMM', full: 'EEE, d MMM yyyy' },
};

export function formatTrendPeriod(period: string): string {
  const parsed = parseTrendPeriod(period);
  return parsed && isValid(parsed.start)
    ? format(parsed.start, PERIOD_LABELS[parsed.kind].short)
    : period;
}

export function formatTrendPeriodFull(period: string): string {
  const parsed = parseTrendPeriod(period);
  return parsed && isValid(parsed.start)
    ? format(parsed.start, PERIOD_LABELS[parsed.kind].full)
    : period;
}

export function parseIsoDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = parse(value, 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? parsed : null;
}

export function toIsoDay(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}
