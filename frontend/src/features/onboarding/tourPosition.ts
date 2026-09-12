import type { TourStepPlacement } from '@/features/onboarding/tourConfig';

export type Rect = { top: number; left: number; right: number; bottom: number; width: number; height: number };
export type Size = { width: number; height: number };

export const TOUR_GAP = 12;
export const VIEWPORT_MARGIN = 16;
/** Below this width the anchored popover can't reliably fit; use a bottom sheet instead. */
export const MOBILE_BREAKPOINT = 640;

const PLACEMENT_FALLBACK_ORDER: TourStepPlacement[] = ['bottom', 'top', 'right', 'left'];

function fitsPlacement(
  placement: TourStepPlacement,
  target: Rect,
  popover: Size,
  viewport: Size,
): boolean {
  switch (placement) {
    case 'bottom':
      return target.bottom + TOUR_GAP + popover.height <= viewport.height - VIEWPORT_MARGIN;
    case 'top':
      return target.top - TOUR_GAP - popover.height >= VIEWPORT_MARGIN;
    case 'right':
      return target.right + TOUR_GAP + popover.width <= viewport.width - VIEWPORT_MARGIN;
    case 'left':
      return target.left - TOUR_GAP - popover.width >= VIEWPORT_MARGIN;
    default:
      return false;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Picks a placement that fits the viewport (preferred side first, then bottom/top/right/left) and
 * returns coordinates clamped inside the viewport so the popover is always fully reachable.
 */
export function computePopoverPosition(
  target: Rect,
  popover: Size,
  viewport: Size,
  preferred: TourStepPlacement,
): { top: number; left: number; placement: TourStepPlacement } {
  const order = [preferred, ...PLACEMENT_FALLBACK_ORDER.filter((side) => side !== preferred)];
  const placement = order.find((side) => fitsPlacement(side, target, popover, viewport)) ?? 'bottom';

  let top: number;
  let left: number;
  if (placement === 'bottom' || placement === 'top') {
    top = placement === 'bottom' ? target.bottom + TOUR_GAP : target.top - TOUR_GAP - popover.height;
    left = target.left + target.width / 2 - popover.width / 2;
  } else {
    left = placement === 'right' ? target.right + TOUR_GAP : target.left - TOUR_GAP - popover.width;
    top = target.top + target.height / 2 - popover.height / 2;
  }

  return {
    top: clamp(top, VIEWPORT_MARGIN, viewport.height - popover.height - VIEWPORT_MARGIN),
    left: clamp(left, VIEWPORT_MARGIN, viewport.width - popover.width - VIEWPORT_MARGIN),
    placement,
  };
}

/**
 * A target that's `hidden` at this breakpoint (e.g. the sidebar collapses under `md:`) still
 * exists in the DOM, just with `display: none` — it can't be highlighted or scrolled to.
 */
export function isTargetVisible(el: Element): boolean {
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}
