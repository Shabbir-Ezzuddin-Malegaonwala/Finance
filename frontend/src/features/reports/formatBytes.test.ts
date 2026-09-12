import { describe, expect, it } from 'vitest';
import { formatBytes } from '@/features/reports/formatBytes';

describe('formatBytes', () => {
  it('renders a dash while the size is unknown', () => {
    expect(formatBytes(null)).toBe('—');
  });

  it('rounds to whole kilobytes and never shows 0 KB for a non-empty file', () => {
    expect(formatBytes(120)).toBe('1 KB');
    expect(formatBytes(6144)).toBe('6 KB');
    expect(formatBytes(20480)).toBe('20 KB');
  });

  it('switches to megabytes with one decimal at 1 MB', () => {
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });
});
