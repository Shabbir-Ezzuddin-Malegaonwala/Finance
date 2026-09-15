import { isTargetVisible } from '@/features/onboarding/tourPosition';

const TARGET_POLL_INTERVAL_MS = 50;
const TARGET_POLL_TIMEOUT_MS = 1500;
const SCROLL_SETTLE_MS = 80;
const SCROLL_SETTLE_TIMEOUT_MS = 1500;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Waits for a `data-tour` target to exist and have a real, laid-out size (a `hidden md:flex`
 * sidebar still exists in the DOM at mobile widths, just with a zero-size rect). Returns null if
 * it never becomes usable — the caller should skip that step rather than show a broken popover.
 */
export function waitForTourTarget(
  selector: string,
  signal: { cancelled: boolean },
): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const deadline = Date.now() + TARGET_POLL_TIMEOUT_MS;

    function poll() {
      if (signal.cancelled) return resolve(null);
      const el = document.querySelector<HTMLElement>(selector);
      if (el && isTargetVisible(el)) {
        resolve(el);
        return;
      }
      if (Date.now() >= deadline) {
        resolve(null);
        return;
      }
      window.setTimeout(poll, TARGET_POLL_INTERVAL_MS);
    }

    poll();
  });
}

/** Scrolls the target to the center of the viewport and resolves once scrolling has settled. */
export function scrollIntoViewAndSettle(
  el: HTMLElement,
  signal: { cancelled: boolean },
): Promise<void> {
  return new Promise((resolve) => {
    const instant = prefersReducedMotion();
    let settleTimer: number;
    let finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      if (typeof window !== 'undefined') {
        window.clearTimeout(settleTimer);
        window.clearTimeout(hardTimeout);
        window.removeEventListener('scroll', onScroll, true);
      }
      resolve();
    }

    function onScroll() {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(finish, SCROLL_SETTLE_MS);
    }

    const hardTimeout = window.setTimeout(finish, SCROLL_SETTLE_TIMEOUT_MS);

    if (signal.cancelled) {
      finish();
      return;
    }

    if (instant) {
      el.scrollIntoView({ block: 'center', behavior: 'auto' });
      finish();
      return;
    }

    window.addEventListener('scroll', onScroll, true);
    settleTimer = window.setTimeout(finish, SCROLL_SETTLE_MS);
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}
