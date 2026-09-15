import { readStorage, writeStorage } from '@/lib/storage';
import type { ExportColumn, ExportPreset } from '@/types/api';

export const ALL_EXPORT_COLUMNS: ExportColumn[] = [
  'id',
  'date',
  'amount',
  'category',
  'status',
  'userId',
  'userName',
];

export const EXPORT_PRESETS: Record<ExportPreset, { label: string; columns: ExportColumn[] }> = {
  'finance-summary': {
    label: 'Finance summary',
    columns: ['date', 'amount', 'category', 'status'],
  },
  'audit-trail': {
    label: 'Audit trail',
    columns: ['id', 'date', 'userId', 'userName', 'amount', 'status'],
  },
  everything: { label: 'Everything', columns: [...ALL_EXPORT_COLUMNS] },
};

export function presetColumns(preset: ExportPreset): ExportColumn[] {
  return [...EXPORT_PRESETS[preset].columns];
}

const STORAGE_KEY = 'loopr.export.lastColumns';

export function loadLastColumns(currentPreset: string): ExportColumn[] | null {
  const raw = readStorage(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('preset' in parsed) || !('columns' in parsed)) return null;
    const { preset, columns } = parsed as { preset: string; columns: unknown };
    if (preset !== currentPreset || !Array.isArray(columns)) return null;
    const valid = columns.filter((column): column is ExportColumn =>
      ALL_EXPORT_COLUMNS.includes(column),
    );
    return valid.length ? valid : null;
  } catch {
    return null;
  }
}

export function saveLastColumns(columns: ExportColumn[], preset: string): void {
  writeStorage(STORAGE_KEY, JSON.stringify({ preset, columns }));
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^A-Za-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function defaultFilename(prefix = 'transactions'): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}`;
}
