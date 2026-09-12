import { parseIsoDay } from '@/lib/format';
import type { QueryParams } from '@/lib/api';
import type {
  ExportFilters,
  SortOrder,
  TransactionCategory,
  TransactionSortField,
  TransactionStatus,
} from '@/types/api';

export type Filters = {
  q: string;
  dateFrom: string | null;
  dateTo: string | null;
  amountMin: number | null;
  amountMax: number | null;
  category: TransactionCategory[];
  status: TransactionStatus[];
  userId: string[];
  sort: TransactionSortField;
  order: SortOrder;
  page: number;
  limit: number;
};

export const DEFAULT_FILTERS: Filters = {
  q: '',
  dateFrom: null,
  dateTo: null,
  amountMin: null,
  amountMax: null,
  category: [],
  status: [],
  userId: [],
  sort: 'date',
  order: 'desc',
  page: 1,
  limit: 10,
};

const SORT_FIELDS: TransactionSortField[] = [
  'date',
  'amount',
  'category',
  'status',
  'userId',
  'id',
];
const CATEGORIES: TransactionCategory[] = ['Revenue', 'Expense'];
const STATUSES: TransactionStatus[] = ['Paid', 'Pending'];

function parseList<T extends string>(value: string | null, allowed: readonly T[]): T[] {
  if (!value) return [];
  return value
    .split(',')
    .filter((entry): entry is T => (allowed as readonly string[]).includes(entry));
}

function parseIsoDayParam(value: string | null): string | null {
  return value && parseIsoDay(value) ? value : null;
}

function parseNumber(value: string | null): number | null {
  if (value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export function parseFilters(
  searchParams: URLSearchParams,
  defaults: Filters = DEFAULT_FILTERS,
): Filters {
  const sort = searchParams.get('sort');
  const order = searchParams.get('order');
  const page = parseNumber(searchParams.get('page'));
  const limit = parseNumber(searchParams.get('limit'));

  return {
    q: searchParams.get('q') ?? defaults.q,
    dateFrom: parseIsoDayParam(searchParams.get('dateFrom')),
    dateTo: parseIsoDayParam(searchParams.get('dateTo')),
    amountMin: parseNumber(searchParams.get('amountMin')),
    amountMax: parseNumber(searchParams.get('amountMax')),
    category: parseList(searchParams.get('category'), CATEGORIES),
    status: parseList(searchParams.get('status'), STATUSES),
    userId: searchParams.get('userId')?.split(',').filter(Boolean) ?? [],
    sort:
      sort && SORT_FIELDS.includes(sort as TransactionSortField)
        ? (sort as TransactionSortField)
        : defaults.sort,
    order: order === 'asc' || order === 'desc' ? order : defaults.order,
    page: page && Number.isInteger(page) && page >= 1 ? page : defaults.page,
    limit:
      limit && (PAGE_SIZE_OPTIONS as readonly number[]).includes(limit) ? limit : defaults.limit,
  };
}

export function filtersToSearchParams(
  filters: Filters,
  defaults: Filters = DEFAULT_FILTERS,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q !== defaults.q) params.set('q', filters.q);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.amountMin !== null) params.set('amountMin', String(filters.amountMin));
  if (filters.amountMax !== null) params.set('amountMax', String(filters.amountMax));
  if (filters.category.length) params.set('category', filters.category.join(','));
  if (filters.status.length) params.set('status', filters.status.join(','));
  if (filters.userId.length) params.set('userId', filters.userId.join(','));
  if (filters.sort !== defaults.sort) params.set('sort', filters.sort);
  if (filters.order !== defaults.order) params.set('order', filters.order);
  if (filters.page !== defaults.page) params.set('page', String(filters.page));
  if (filters.limit !== defaults.limit) params.set('limit', String(filters.limit));
  return params;
}

export function toApiQuery(filters: Filters): QueryParams {
  return {
    q: filters.q || undefined,
    dateFrom: filters.dateFrom ?? undefined,
    dateTo: filters.dateTo ?? undefined,
    amountMin: filters.amountMin ?? undefined,
    amountMax: filters.amountMax ?? undefined,
    category: filters.category.length ? filters.category.join(',') : undefined,
    status: filters.status.length ? filters.status.join(',') : undefined,
    userId: filters.userId.length ? filters.userId.join(',') : undefined,
    sort: filters.sort,
    order: filters.order,
    page: filters.page,
    limit: filters.limit,
  };
}

export function toExportFilters(filters: Filters): ExportFilters {
  return {
    q: filters.q || undefined,
    dateFrom: filters.dateFrom ?? undefined,
    dateTo: filters.dateTo ?? undefined,
    amountMin: filters.amountMin ?? undefined,
    amountMax: filters.amountMax ?? undefined,
    category: filters.category.length ? filters.category.join(',') : undefined,
    status: filters.status.length ? filters.status.join(',') : undefined,
    userId: filters.userId.length ? filters.userId.join(',') : undefined,
    sort: filters.sort,
    order: filters.order,
  };
}

export function hasActiveFilters(filters: Filters): boolean {
  return (
    filters.q !== '' ||
    filters.dateFrom !== null ||
    filters.dateTo !== null ||
    filters.amountMin !== null ||
    filters.amountMax !== null ||
    filters.category.length > 0 ||
    filters.status.length > 0 ||
    filters.userId.length > 0
  );
}
