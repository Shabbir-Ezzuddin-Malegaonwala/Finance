import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDate, formatSignedAmount, formatTrendPeriod, formatTrendPeriodFull } from '@/lib/format';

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

  it('renders a week or day period as "d MMM"', () => {
    expect(formatTrendPeriod('2024-02-12')).toBe('12 Feb');
  });
});

describe('formatTrendPeriodFull', () => {
  it('includes the year for a month period', () => {
    expect(formatTrendPeriodFull('2024-04')).toBe('Apr 2024');
  });

  it('includes the year for a week or day period', () => {
    expect(formatTrendPeriodFull('2024-02-12')).toBe('12 Feb 2024');
  });
});
