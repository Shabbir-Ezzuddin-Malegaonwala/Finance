import { describe, expect, it } from 'vitest';
import { toDonutSlices } from '@/features/analytics/donutSlices';
import { mockBreakdown } from '@/test/mocks/fixtures';

describe('toDonutSlices', () => {
  it('computes category percentages from the breakdown fixture', () => {
    // 339,803.25 / (339,803.25 + 206,605) = 62.188…%
    const { slices, total, count } = toDonutSlices(
      mockBreakdown.byCategory.map((row) => ({
        key: row.category,
        label: row.category,
        value: row.total,
        count: row.count,
      })),
    );
    expect(total).toBeCloseTo(546408.25, 2);
    expect(count).toBe(300);
    expect(slices.map((slice) => [slice.key, slice.percent])).toEqual([
      ['Revenue', 62.2],
      ['Expense', 37.8],
    ]);
  });

  it('computes status percentages from the breakdown fixture', () => {
    // 341,105.25 / 546,408.25 = 62.427…%
    const { slices } = toDonutSlices(
      mockBreakdown.byStatus.map((row) => ({
        key: row.status,
        label: row.status,
        value: row.total,
        count: row.count,
      })),
    );
    expect(slices.map((slice) => [slice.key, slice.percent])).toEqual([
      ['Paid', 62.4],
      ['Pending', 37.6],
    ]);
  });

  it('rounds so the displayed percentages always sum to 100.0', () => {
    // Naively rounded these are 33.3 + 33.3 + 33.3 = 99.9.
    const { slices } = toDonutSlices([
      { key: 'a', label: 'A', value: 1, count: 1 },
      { key: 'b', label: 'B', value: 1, count: 1 },
      { key: 'c', label: 'C', value: 1, count: 1 },
    ]);
    const sum = slices.reduce((acc, slice) => acc + slice.percent, 0);
    expect(sum).toBeCloseTo(100, 6);
    expect(slices.map((slice) => slice.percent).sort()).toEqual([33.3, 33.3, 33.4]);
  });

  it('returns zero percentages and a zero total for an empty window', () => {
    const { slices, total } = toDonutSlices([
      { key: 'Revenue', label: 'Revenue', value: 0, count: 0 },
      { key: 'Expense', label: 'Expense', value: 0, count: 0 },
    ]);
    expect(total).toBe(0);
    expect(slices.every((slice) => slice.percent === 0)).toBe(true);
    expect(toDonutSlices([]).slices).toEqual([]);
  });
});
