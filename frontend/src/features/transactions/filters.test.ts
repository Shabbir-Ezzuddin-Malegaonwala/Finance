import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  parseFilters,
  toApiQuery,
  toExportFilters,
} from '@/features/transactions/filters';
import type { TransactionCategory } from '@/types/api';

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

  it('round-trips a filter set with multi-select values through the URL', () => {
    const filters = {
      ...DEFAULT_FILTERS,
      q: 'aarav',
      category: ['Revenue', 'Expense'] as TransactionCategory[],
      status: ['Paid'] as ('Paid' | 'Pending')[],
      userId: ['user_001', 'user_002'],
      sort: 'amount' as const,
      order: 'asc' as const,
      page: 3,
      limit: 25,
    };

    const params = filtersToSearchParams(filters);
    expect(parseFilters(params)).toEqual(filters);
  });

  it('ignores unknown sort fields and out-of-range page/limit values', () => {
    const params = new URLSearchParams({ sort: 'nope', page: '0', limit: '-5' });
    const parsed = parseFilters(params);
    expect(parsed.sort).toBe(DEFAULT_FILTERS.sort);
    expect(parsed.page).toBe(DEFAULT_FILTERS.page);
    expect(parsed.limit).toBe(DEFAULT_FILTERS.limit);
  });

  it('takes the page size from the given defaults and omits it from the URL when unchanged', () => {
    const defaults = { ...DEFAULT_FILTERS, limit: 25 as const };
    expect(parseFilters(new URLSearchParams(), defaults).limit).toBe(25);
    expect(parseFilters(new URLSearchParams({ limit: '50' }), defaults).limit).toBe(50);
    expect(filtersToSearchParams({ ...DEFAULT_FILTERS, limit: 25 }, defaults).toString()).toBe('');
    expect(filtersToSearchParams(DEFAULT_FILTERS, defaults).toString()).toBe('limit=10');
  });
});

describe('toApiQuery', () => {
  it('serialises multi-select filters as comma-separated lists', () => {
    const query = toApiQuery({
      ...DEFAULT_FILTERS,
      category: ['Revenue', 'Expense'],
      status: ['Paid'],
      userId: ['user_001', 'user_002'],
    });

    expect(query).toMatchObject({
      category: 'Revenue,Expense',
      status: 'Paid',
      userId: 'user_001,user_002',
      page: 1,
      limit: 10,
      sort: 'date',
      order: 'desc',
    });
  });

  it('omits empty search and unset amount bounds', () => {
    const query = toApiQuery(DEFAULT_FILTERS);
    expect(query.q).toBeUndefined();
    expect(query.amountMin).toBeUndefined();
    expect(query.amountMax).toBeUndefined();
  });
});

describe('toExportFilters', () => {
  it('mirrors toApiQuery but excludes page and limit', () => {
    const filters = {
      ...DEFAULT_FILTERS,
      category: ['Revenue'] as TransactionCategory[],
      amountMin: 10,
    };
    const exportFilters = toExportFilters(filters);
    expect(exportFilters).toEqual({
      q: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      amountMin: 10,
      amountMax: undefined,
      category: 'Revenue',
      status: undefined,
      userId: undefined,
      sort: 'date',
      order: 'desc',
    });
  });
});
