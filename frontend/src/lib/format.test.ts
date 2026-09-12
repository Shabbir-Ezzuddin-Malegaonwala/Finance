import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDate,
  formatSignedAmount,
  formatTrendPeriod,
  formatTrendPeriodFull,
} from '@/lib/format';

describe('formatCurrency / formatSignedAmount', () => {
  it('formats a plain amount as USD', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('signs Revenue positive and Expense negative', () => {
    expect(formatSignedAmount(80.09, 'Revenue')).toBe('+$80.09');
    expect(formatSignedAmount(7.03, 'Expense')).toBe('-$7.03');
  });
});

describe('formatDate', () => {
  it('renders the contract date shape', () => {
    expect(formatDate('2024-04-20T08:34:12.000Z')).toBe('Sat, 20 Apr 2024');
  });
});

describe('formatTrendPeriod', () => {
  it('renders a month period as the short month name', () => {
    expect(formatTrendPeriod('2024-04')).toBe('Apr');
    expect(formatTrendPeriod('2024-11')).toBe('Nov');
  });

  it('renders a day period as "d MMM"', () => {
    expect(formatTrendPeriod('2024-02-12')).toBe('12 Feb');
  });

  it('renders an ISO week period as the Monday that starts it', () => {
    expect(formatTrendPeriod('2024-W01')).toBe('1 Jan');
    expect(formatTrendPeriod('2024-W05')).toBe('29 Jan');
    expect(formatTrendPeriod('2024-W52')).toBe('23 Dec');
  });

  it('never throws on an unknown period shape and echoes it instead', () => {
    expect(formatTrendPeriod('garbage')).toBe('garbage');
    expect(formatTrendPeriodFull('2024-13-99')).toBe('2024-13-99');
  });
});

describe('formatTrendPeriodFull', () => {
  it('includes the year for a month period', () => {
    expect(formatTrendPeriodFull('2024-04')).toBe('Apr 2024');
  });

  it('includes the weekday and year for a day period', () => {
    expect(formatTrendPeriodFull('2024-02-12')).toBe('Mon, 12 Feb 2024');
  });

  it('labels a week period by its start date', () => {
    expect(formatTrendPeriodFull('2024-W05')).toBe('Week of 29 Jan 2024');
  });
});
