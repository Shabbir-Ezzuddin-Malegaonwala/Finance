import { addDays, format, getISODay, isValid, parse, parseISO } from 'date-fns';
import type { DateFormatPattern, NumberLocale, TransactionCategory } from '@/types/api';

export const DATE_FORMAT_PATTERNS = [
  'EEE,d MMM yyyy',
  'dd/MM/yyyy',
  'yyyy-MM-dd',
  'MMM d, yyyy',
] as const satisfies readonly DateFormatPattern[];

export const NUMBER_LOCALES: Record<NumberLocale, string> = {
  'en-US': 'English (US)',
  'en-IN': 'English (India)',
  'en-GB': 'English (UK)',
  'de-DE': 'German (Germany)',
};

const currencyFormatters = new Map<NumberLocale, Intl.NumberFormat>();

function currencyFormatter(locale: NumberLocale) {
  let formatter = currencyFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
    currencyFormatters.set(locale, formatter);
  }
  return formatter;
}

export function formatCurrency(amount: number, locale: NumberLocale = 'en-US') {
  return currencyFormatter(locale).format(amount);
}

export function formatDate(iso: string, pattern: DateFormatPattern = 'EEE,d MMM yyyy') {
  return format(parseISO(iso), pattern);
}

export function formatAxisCurrency(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  return abs >= 1000 ? `${sign}$${Math.round(abs / 1000)}k` : `${sign}$${Math.round(abs)}`;
}

export function deltaPercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function formatSignedAmount(
  amount: number,
  category: TransactionCategory,
  locale: NumberLocale = 'en-US',
) {
  return `${category === 'Revenue' ? '+' : '-'}${currencyFormatter(locale).format(amount)}`;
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
