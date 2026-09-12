import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useAuth } from '@/features/auth/useAuth';
import { TOURS, type TourId } from '@/features/onboarding/tourConfig';
import { isTourCompleted, markTourCompleted } from '@/features/onboarding/tourStorage';

type Phase = 'welcome' | 'step' | 'finished';
type TourState = { tourId: TourId; phase: Phase; stepIndex: number };

type TourContextValue = {
  activeTourId: TourId | null;
  startTour: (id: TourId) => void;
  isCompleted: (id: TourId) => boolean;
};

const TourContext = createContext<TourContextValue | null>(null);

export function useTour(): TourContextValue {
  const context = useContext(TourContext);
  if (!context) throw new Error('useTour must be used inside TourProvider');
  return context;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Dims the page and cuts a highlighted hole around the current step's target. */
function TourSpotlight({ target }: { target: string }) {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    const measure = () => setRect(el ? el.getBoundingClientRect() : null);
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    const observer = new ResizeObserver(measure);
    if (el) observer.observe(el);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      observer.disconnect();
    };
  }, [target]);

  if (!rect) return null;
  const pad = 6;
  return (
    <div
      aria-hidden="true"
      data-testid="tour-spotlight"
      className="pointer-events-none fixed rounded-2xl transition-[top,left,width,height] duration-300 motion-reduce:transition-none"
      style={{
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
        boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
      }}
    />
  );
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? 'anonymous';
  const [state, setState] = useState<TourState | null>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef({ getBoundingClientRect: () => new DOMRect() });

  const definition = state ? TOURS[state.tourId] : null;
  const step = definition && state ? (definition.steps[state.stepIndex] ?? null) : null;

  const complete = useCallback(() => {
    setState((current) => {
      if (current) markTourCompleted(userId, current.tourId);
      return null;
    });
  }, [userId]);

  const startTour = useCallback((id: TourId) => {
    const def = TOURS[id];
    setState({ tourId: id, phase: def.welcome ? 'welcome' : 'step', stepIndex: 0 });
  }, []);

  const isCompleted = useCallback((id: TourId) => isTourCompleted(userId, id), [userId]);

  const beginSteps = useCallback(() => {
    setState((current) => (current ? { ...current, phase: 'step' } : current));
  }, []);

  const next = useCallback(() => {
    setState((current) => {
      if (!current) return current;
      const def = TOURS[current.tourId];
      const isLast = current.stepIndex >= def.steps.length - 1;
      if (!isLast) return { ...current, stepIndex: current.stepIndex + 1 };
      markTourCompleted(userId, current.tourId);
      if (def.finish) return { ...current, phase: 'finished' };
      return null;
    });
  }, [userId]);

  const back = useCallback(() => {
    setState((current) =>
      current && current.stepIndex > 0 ? { ...current, stepIndex: current.stepIndex - 1 } : current,
    );
  }, []);

  useEffect(() => {
    if (!step) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    anchorRef.current = { getBoundingClientRect: () => el?.getBoundingClientRect() ?? new DOMRect() };
    el?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    nextButtonRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (state?.phase !== 'step') return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (event.key === 'Escape') {
        event.preventDefault();
        complete();
      } else if (event.key === 'ArrowRight' && !isTyping) {
        next();
      } else if (event.key === 'ArrowLeft' && !isTyping) {
        back();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state?.phase, next, back, complete]);

  const contextValue = useMemo<TourContextValue>(
    () => ({ activeTourId: state?.tourId ?? null, startTour, isCompleted }),
    [state, startTour, isCompleted],
  );

  return (
    <TourContext.Provider value={contextValue}>
      {children}

      {state?.phase === 'welcome' && definition?.welcome ? (
        <Dialog open onOpenChange={(open) => !open && complete()}>
          <DialogContent data-testid="tour-welcome" className="max-w-sm text-center sm:text-center">
            <DialogHeader>
              <DialogTitle>{definition.welcome.title}</DialogTitle>
              <DialogDescription>{definition.welcome.body}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="sm:justify-center">
              <Button type="button" variant="outline" onClick={complete}>
                Skip tour
              </Button>
              <Button type="button" onClick={beginSteps}>
                Start tour
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {state?.phase === 'finished' && definition?.finish ? (
        <Dialog open onOpenChange={(open) => !open && complete()}>
          <DialogContent data-testid="tour-finish" className="max-w-sm text-center sm:text-center">
            <DialogHeader>
              <DialogTitle>{definition.finish.title}</DialogTitle>
              <DialogDescription>{definition.finish.body}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="sm:justify-center">
              <Button type="button" aria-label="Finish" onClick={complete}>
                Finish
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {state?.phase === 'step' && step && definition ? (
        <>
          <TourSpotlight target={step.target} />
          <Popover open modal>
            <PopoverAnchor virtualRef={anchorRef} />
            <PopoverContent
              side={step.placement}
              sideOffset={12}
              collisionPadding={16}
              data-testid="tour-popover"
              className="z-[110] w-72 rounded-2xl"
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                complete();
              }}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                nextButtonRef.current?.focus();
              }}
            >
              <p data-testid="tour-step" className="text-xs font-medium text-muted-foreground">
                {state.stepIndex + 1} of {definition.steps.length}
              </p>
              <h2 className="mt-1 text-base font-semibold text-foreground">{step.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="tour-skip"
                  aria-label="Skip tour"
                  onClick={complete}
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
                    disabled={state.stepIndex === 0}
                    onClick={back}
                  >
                    Back
                  </Button>
                  <Button
                    ref={nextButtonRef}
                    type="button"
                    size="sm"
                    data-testid="tour-next"
                    aria-label="Next"
                    onClick={next}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </>
      ) : null}
    </TourContext.Provider>
  );
}
