export type DonutInput = {
  key: string;
  label: string;
  value: number;
  count: number;
  color?: string;
};

export type DonutSlice = DonutInput & {
  /** Share of the total, 0–100 with one decimal; every slice is 0 when the total is 0. */
  percent: number;
};

type DonutData = { slices: DonutSlice[]; total: number; count: number };

/** Turns breakdown rows into legend-ready slices. Percentages use largest-remainder rounding so they sum to exactly 100.0. */
export function toDonutSlices(entries: DonutInput[]): DonutData {
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  const count = entries.reduce((sum, entry) => sum + entry.count, 0);
  if (total <= 0) {
    return { slices: entries.map((entry) => ({ ...entry, percent: 0 })), total: 0, count };
  }

  // Work in tenths of a percent so the remainder distribution lands on the displayed precision.
  const exact = entries.map((entry) => (entry.value / total) * 1000);
  const floored = exact.map(Math.floor);
  let remaining = 1000 - floored.reduce((sum, tenths) => sum + tenths, 0);
  const byRemainder = exact
    .map((tenths, index) => ({ index, remainder: tenths - Math.floor(tenths) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of byRemainder) {
    if (remaining <= 0) break;
    floored[index] = (floored[index] ?? 0) + 1;
    remaining -= 1;
  }

  return {
    slices: entries.map((entry, index) => ({ ...entry, percent: (floored[index] ?? 0) / 10 })),
    total,
    count,
  };
}
