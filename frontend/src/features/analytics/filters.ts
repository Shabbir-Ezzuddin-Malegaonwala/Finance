import {
  DEFAULT_FILTERS as DEFAULT_TRANSACTION_FILTERS,
  type Filters as TransactionFilterState,
} from '@/features/transactions/filters';
import { parseIsoDay } from '@/lib/format';
import type { TransactionFilters } from '@/types/api';

/**
 * The analytics page's global filter state: a date range plus a user multi-select.
 * Mirrors `features/transactions/filters.ts` (same URL shape and helper API) so a
 * `/analytics?dateFrom=…&userId=…` URL is interchangeable with `/transactions?…`.
 */
export type AnalyticsFilters = {
  dateFrom: string | null;
  dateTo: string | null;
  userId: string[];
};

export const DEFAULT_FILTERS: AnalyticsFilters = {
  dateFrom: null,
  dateTo: null,
  userId: [],
};

function parseIsoDayParam(value: string | null): string | null {
  return value && parseIsoDay(value) ? value : null;
}

export function parseFilters(searchParams: URLSearchParams): AnalyticsFilters {
  return {
    dateFrom: parseIsoDayParam(searchParams.get('dateFrom')),
    dateTo: parseIsoDayParam(searchParams.get('dateTo')),
    userId: searchParams.get('userId')?.split(',').filter(Boolean) ?? [],
  };
}

export function filtersToSearchParams(filters: AnalyticsFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.userId.length) params.set('userId', filters.userId.join(','));
  return params;
}

/** Query params for every `/analytics/*` endpoint (they share the transactions filter grammar). */
export function toApiQuery(filters: AnalyticsFilters): TransactionFilters {
  return {
    dateFrom: filters.dateFrom ?? undefined,
    dateTo: filters.dateTo ?? undefined,
    userId: filters.userId.length ? filters.userId.join(',') : undefined,
  };
}

/**
 * Widens the analytics view into the transactions `Filters` shape the Export modal
 * (and `/transactions?…` deep links) understand; everything else stays at its default.
 */
export function toTransactionFilters(filters: AnalyticsFilters): TransactionFilterState {
  return {
    ...DEFAULT_TRANSACTION_FILTERS,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    userId: [...filters.userId],
  };
}

export function hasActiveFilters(filters: AnalyticsFilters): boolean {
  return filters.dateFrom !== null || filters.dateTo !== null || filters.userId.length > 0;
}
