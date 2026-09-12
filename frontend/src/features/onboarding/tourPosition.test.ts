import { describe, expect, it } from 'vitest';
import { computePopoverPosition, VIEWPORT_MARGIN, type Rect } from '@/features/onboarding/tourPosition';

const VIEWPORT = { width: 1280, height: 800 };
const POPOVER = { width: 288, height: 160 };

function rect(partial: Partial<Rect>): Rect {
  return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, ...partial };
}

describe('computePopoverPosition', () => {
  it('places the popover below the target when there is room', () => {
    const target = rect({ top: 100, bottom: 140, left: 100, right: 200, width: 100, height: 40 });
    const { top, left, placement } = computePopoverPosition(target, POPOVER, VIEWPORT, 'bottom');
    expect(placement).toBe('bottom');
    expect(top).toBe(target.bottom + 12);
    expect(left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
  });

  it('flips above the target when there is no room below', () => {
    const target = rect({
      top: VIEWPORT.height - 50,
      bottom: VIEWPORT.height - 10,
      left: 100,
      right: 200,
      width: 100,
      height: 40,
    });
    const { placement } = computePopoverPosition(target, POPOVER, VIEWPORT, 'bottom');
    expect(placement).toBe('top');
  });

  it('keeps every edge of the popover inside the viewport for a target at the bottom-right corner', () => {
    const target = rect({
      top: VIEWPORT.height - 30,
      bottom: VIEWPORT.height - 5,
      left: VIEWPORT.width - 60,
      right: VIEWPORT.width - 5,
      width: 55,
      height: 25,
    });
    const { top, left } = computePopoverPosition(target, POPOVER, VIEWPORT, 'bottom');

    expect(top).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    expect(left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    expect(top + POPOVER.height).toBeLessThanOrEqual(VIEWPORT.height - VIEWPORT_MARGIN);
    expect(left + POPOVER.width).toBeLessThanOrEqual(VIEWPORT.width - VIEWPORT_MARGIN);
  });

  it('keeps every edge inside the viewport for a target at the top-left corner', () => {
    const target = rect({ top: 0, bottom: 20, left: 0, right: 40, width: 40, height: 20 });
    const { top, left } = computePopoverPosition(target, POPOVER, VIEWPORT, 'top');

    expect(top).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    expect(left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    expect(top + POPOVER.height).toBeLessThanOrEqual(VIEWPORT.height - VIEWPORT_MARGIN);
    expect(left + POPOVER.width).toBeLessThanOrEqual(VIEWPORT.width - VIEWPORT_MARGIN);
  });

  it('falls back to a side placement on a very short viewport with no vertical room', () => {
    const shortViewport = { width: 1280, height: 120 };
    const target = rect({ top: 0, bottom: 120, left: 400, right: 500, width: 100, height: 120 });
    const { placement } = computePopoverPosition(target, POPOVER, shortViewport, 'bottom');
    expect(['left', 'right']).toContain(placement);
  });
});
