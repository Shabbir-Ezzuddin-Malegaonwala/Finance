import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ColumnPicker } from '@/features/export/ColumnPicker';
import type { ExportColumn } from '@/types/api';

function renderPicker(selected: ExportColumn[]) {
  const onChange = vi.fn();
  render(<ColumnPicker selected={selected} onChange={onChange} />);
  return onChange;
}

describe('ColumnPicker', () => {
  it('renders selected chips in the given order, not preset column order', () => {
    renderPicker(['status', 'date', 'id']);
    const chipLabels = screen
      .getAllByRole('button', { name: /^Remove /i })
      .map((button) => button.getAttribute('aria-label')?.replace('Remove ', ''));
    expect(chipLabels).toEqual(['Status', 'Date', 'ID']);
  });

  it('shows a prompt instead of chips when nothing is selected', () => {
    renderPicker([]);
    expect(screen.getByText(/pick at least one column/i)).toBeInTheDocument();
  });

  it('appends a newly checked column to the end of the selection', () => {
    const onChange = renderPicker(['date']);
    fireEvent.click(screen.getByLabelText('Amount'));
    expect(onChange).toHaveBeenCalledWith(['date', 'amount']);
  });

  it('"Select all" and "Clear" replace the whole selection', () => {
    const onChange = renderPicker(['date']);
    fireEvent.click(screen.getByText('Select all'));
    expect(onChange).toHaveBeenCalledWith([
      'id',
      'date',
      'amount',
      'category',
      'status',
      'userId',
      'userName',
    ]);

    fireEvent.click(screen.getByText('Clear'));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
