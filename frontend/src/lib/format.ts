import { format, parseISO } from 'date-fns';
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

function periodToDate(period: string): Date {
  const segments = period.split('-').map(Number);
  return segments.length === 2
    ? new Date(segments[0]!, segments[1]! - 1, 1)
    : parseISO(period);
}

export function formatTrendPeriod(period: string): string {
  const isMonthOnly = period.split('-').length === 2;
  return format(periodToDate(period), isMonthOnly ? 'MMM' : 'd MMM');
}

export function formatTrendPeriodFull(period: string): string {
  const isMonthOnly = period.split('-').length === 2;
  return format(periodToDate(period), isMonthOnly ? 'MMM yyyy' : 'd MMM yyyy');
}
