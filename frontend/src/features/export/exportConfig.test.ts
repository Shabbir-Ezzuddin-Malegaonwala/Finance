import { describe, expect, it } from 'vitest';
import {
  ALL_EXPORT_COLUMNS,
  EXPORT_PRESETS,
  defaultFilename,
  loadLastColumns,
  presetColumns,
  sanitizeFilename,
  saveLastColumns,
} from '@/features/export/exportConfig';

describe('export presets', () => {
  it('defines Finance summary, Audit trail and Everything per the contract', () => {
    expect(EXPORT_PRESETS['finance-summary'].columns).toEqual([
      'date',
      'amount',
      'category',
      'status',
    ]);
    expect(EXPORT_PRESETS['audit-trail'].columns).toEqual([
      'id',
      'date',
      'userId',
      'userName',
      'amount',
      'status',
    ]);
    expect(EXPORT_PRESETS.everything.columns).toEqual(ALL_EXPORT_COLUMNS);
  });

  it('maps the Preferences.defaultExportPreset names onto the presets', () => {
    expect(presetColumns('finance-summary')).toEqual(EXPORT_PRESETS['finance-summary'].columns);
    expect(presetColumns('audit-trail')).toEqual(EXPORT_PRESETS['audit-trail'].columns);
    expect(presetColumns('everything')).toEqual(ALL_EXPORT_COLUMNS);
  });
});

describe('defaultFilename', () => {
  it('prefixes today with "transactions" or the given preset', () => {
    expect(defaultFilename()).toMatch(/^transactions-\d{4}-\d{2}-\d{2}$/);
    expect(defaultFilename('audit-trail')).toMatch(/^audit-trail-\d{4}-\d{2}-\d{2}$/);
  });
});

describe('last column config persistence', () => {
  it('returns null when nothing has been saved', () => {
    expect(loadLastColumns('finance-summary')).toBeNull();
  });

  it('round-trips a saved column order', () => {
    saveLastColumns(['status', 'date', 'amount'], 'finance-summary');
    expect(loadLastColumns('finance-summary')).toEqual(['status', 'date', 'amount']);
  });

  it('ignores corrupted or unknown data', () => {
    window.localStorage.setItem('loopr.export.lastColumns', '{not json');
    expect(loadLastColumns('finance-summary')).toBeNull();

    window.localStorage.setItem('loopr.export.lastColumns', JSON.stringify(['not-a-column']));
    expect(loadLastColumns('finance-summary')).toBeNull();
  });
});

describe('sanitizeFilename', () => {
  it('strips characters outside the allowed set and collapses dashes', () => {
    expect(sanitizeFilename('transactions 2024/Q1!!')).toBe('transactions-2024-Q1');
  });
});
