import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  hasActiveFilters,
  parseFilters,
  toApiQuery,
  toTransactionFilters,
} from '@/features/analytics/filters';
import { DEFAULT_FILTERS as DEFAULT_TRANSACTION_FILTERS } from '@/features/transactions/filters';

describe('parseFilters / filtersToSearchParams round trip', () => {
  it('parses an empty URL into the defaults', () => {
    expect(parseFilters(new URLSearchParams())).toEqual(DEFAULT_FILTERS);
  });

  it('drops malformed dates from a shared URL instead of crashing', () => {
    const filters = parseFilters(new URLSearchParams('dateFrom=foo&dateTo=2024-13-45'));
    expect(filters.dateFrom).toBeNull();
    expect(filters.dateTo).toBeNull();
    expect(parseFilters(new URLSearchParams('dateFrom=2024-03-01')).dateFrom).toBe('2024-03-01');
  });

  it('drops default values when serializing to a URL', () => {
    expect(filtersToSearchParams(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('round-trips a date range and a user multi-select through the URL', () => {
    const filters = {
      dateFrom: '2024-01-01',
      dateTo: '2024-03-31',
      userId: ['user_001', 'user_002'],
    };
    const params = filtersToSearchParams(filters);
    expect(params.toString()).toBe(
      'dateFrom=2024-01-01&dateTo=2024-03-31&userId=user_001%2Cuser_002',
    );
    expect(parseFilters(params)).toEqual(filters);
  });

  it('ignores transactions-only params so a /transactions URL can be pasted onto /analytics', () => {
    const params = new URLSearchParams('q=aarav&page=3&limit=25&sort=amount&userId=user_003');
    expect(parseFilters(params)).toEqual({ dateFrom: null, dateTo: null, userId: ['user_003'] });
  });
});

describe('toApiQuery', () => {
  it('serialises the user multi-select as a comma-separated list and omits unset dates', () => {
    expect(toApiQuery({ ...DEFAULT_FILTERS, userId: ['user_001', 'user_002'] })).toEqual({
      dateFrom: undefined,
      dateTo: undefined,
      userId: 'user_001,user_002',
    });
  });
});

describe('toTransactionFilters', () => {
  it('widens the view into the transactions filter shape the Export modal takes', () => {
    const widened = toTransactionFilters({
      dateFrom: '2024-02-01',
      dateTo: null,
      userId: ['user_002'],
    });
    expect(widened).toEqual({
      ...DEFAULT_TRANSACTION_FILTERS,
      dateFrom: '2024-02-01',
      dateTo: null,
      userId: ['user_002'],
    });
  });
});

describe('hasActiveFilters', () => {
  it('is false for the defaults and true once any dimension is set', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, dateTo: '2024-12-31' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, userId: ['user_001'] })).toBe(true);
  });
});
