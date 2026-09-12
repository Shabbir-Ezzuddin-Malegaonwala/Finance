import { describe, expect, it } from 'vitest';
import {
  ALL_EXPORT_COLUMNS,
  EXPORT_PRESETS,
  loadLastColumns,
  sanitizeFilename,
  saveLastColumns,
} from '@/features/export/exportConfig';

describe('export presets', () => {
  it('defines Finance summary, Audit trail and Everything per the contract', () => {
    expect(EXPORT_PRESETS.financeSummary.columns).toEqual(['date', 'amount', 'category', 'status']);
    expect(EXPORT_PRESETS.auditTrail.columns).toEqual([
      'id',
      'date',
      'userId',
      'userName',
      'amount',
      'status',
    ]);
    expect(EXPORT_PRESETS.everything.columns).toEqual(ALL_EXPORT_COLUMNS);
  });
});

describe('last column config persistence', () => {
  it('returns null when nothing has been saved', () => {
    expect(loadLastColumns()).toBeNull();
  });

  it('round-trips a saved column order', () => {
    saveLastColumns(['status', 'date', 'amount']);
    expect(loadLastColumns()).toEqual(['status', 'date', 'amount']);
  });

  it('ignores corrupted or unknown data', () => {
    window.localStorage.setItem('loopr.export.lastColumns', '{not json');
    expect(loadLastColumns()).toBeNull();

    window.localStorage.setItem('loopr.export.lastColumns', JSON.stringify(['not-a-column']));
    expect(loadLastColumns()).toBeNull();
  });
});

describe('sanitizeFilename', () => {
  it('strips characters outside the allowed set and collapses dashes', () => {
    expect(sanitizeFilename('transactions 2024/Q1!!')).toBe('transactions-2024-Q1');
  });
});
