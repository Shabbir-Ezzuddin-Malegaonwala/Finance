import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import type { TourStepPlacement } from '@/features/onboarding/tourConfig';
import { prefersReducedMotion } from '@/features/onboarding/tourScroll';
import {
  MOBILE_BREAKPOINT,
  computePopoverPosition,
  type Rect,
} from '@/features/onboarding/tourPosition';
import { cn } from '@/lib/utils';

const SPOTLIGHT_PAD = 6;
const OFFSCREEN = { top: -9999, left: -9999 };

function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

function useViewportSize() {
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        setSize({ width: window.innerWidth, height: window.innerHeight }),
      );
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return size;
}

/** Re-measures a target's rect on scroll/resize (rAF-throttled) so the highlight tracks it live. */
function useTrackedRect(target: HTMLElement) {
  const [rect, setRect] = useState<Rect>(() => rectOf(target));
  useEffect(() => {
    let frame = 0;
    const measure = () => setRect(rectOf(target));
    const onScrollOrResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      observer.disconnect();
    };
  }, [target]);
  return rect;
}

/** Traps Tab/Shift+Tab between the popover's own buttons — the rest of the page has no dialog. */
function useFocusTrap(containerRef: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Tab') return;
      const container = containerRef.current;
      const focusable = container?.querySelectorAll<HTMLElement>('button:not(:disabled)');
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [containerRef]);
}

export function TourStepPopover({
  target,
  placement,
  title,
  body,
  stepIndex,
  totalSteps,
  onNext,
  onBack,
  onSkip,
}: {
  target: HTMLElement;
  placement: TourStepPlacement;
  title: string;
  body: string;
  stepIndex: number;
  totalSteps: number;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const viewport = useViewportSize();
  const targetRect = useTrackedRect(target);
  const isBottomSheet = viewport.width < MOBILE_BREAKPOINT;
  const [style, setStyle] = useState<{ top: number; left: number }>(OFFSCREEN);

  useFocusTrap(popoverRef);

  // Two-pass: measure the popover's real rendered size, then place it — avoids guessing a fixed
  // height per step (copy length varies) and keeps the whole box inside the viewport.
  useLayoutEffect(() => {
    if (isBottomSheet) return;
    const popoverEl = popoverRef.current;
    if (!popoverEl) return;
    const size = { width: popoverEl.offsetWidth, height: popoverEl.offsetHeight };
    setStyle(computePopoverPosition(targetRect, size, viewport, placement));
  }, [targetRect, viewport, placement, isBottomSheet]);

  useEffect(() => {
    nextButtonRef.current?.focus();
  }, [stepIndex]);

  const reduceMotion = prefersReducedMotion();

  return createPortal(
    <>
      {/* Blocks clicks on the rest of the page. It never calls preventDefault, so wheel/touch
          scroll still reaches the page — the tour scrolls the target for the user, but nothing
          stops them scrolling further themselves. */}
      <div aria-hidden="true" data-testid="tour-blocker" className="fixed inset-0 z-[100]" />
      <div
        aria-hidden="true"
        data-testid="tour-spotlight"
        className={cn(
          'pointer-events-none fixed rounded-2xl',
          !reduceMotion && 'transition-[top,left,width,height] duration-300',
        )}
        style={{
          top: targetRect.top - SPOTLIGHT_PAD,
          left: targetRect.left - SPOTLIGHT_PAD,
          width: targetRect.width + SPOTLIGHT_PAD * 2,
          height: targetRect.height + SPOTLIGHT_PAD * 2,
          boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
        }}
      />
      <div
        ref={popoverRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="tour-popover"
        tabIndex={-1}
        className={cn(
          'fixed z-[110] w-72 max-w-[calc(100vw-2rem)] rounded-2xl border bg-popover p-4 text-popover-foreground shadow-xl',
          isBottomSheet && 'inset-x-0 bottom-0 w-full max-w-none rounded-b-none',
        )}
        style={isBottomSheet ? undefined : style}
      >
        <p data-testid="tour-step" className="text-xs font-medium text-muted-foreground">
          {stepIndex + 1} of {totalSteps}
        </p>
        <h2 className="mt-1 text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="tour-skip"
            aria-label="Skip tour"
            onClick={onSkip}
          >
            Skip tour
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="tour-back"
              aria-label="Back"
              disabled={stepIndex === 0}
              onClick={onBack}
            >
              Back
            </Button>
            <Button
              ref={nextButtonRef}
              type="button"
              size="sm"
              data-testid="tour-next"
              aria-label="Next"
              onClick={onNext}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
