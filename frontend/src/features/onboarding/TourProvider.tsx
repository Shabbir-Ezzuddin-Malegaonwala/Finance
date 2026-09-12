import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
import { useAuth } from '@/features/auth/useAuth';
import { TOURS, type TourId } from '@/features/onboarding/tourConfig';
import { isTourCompleted, markTourCompleted } from '@/features/onboarding/tourStorage';
import { scrollIntoViewAndSettle, waitForTourTarget } from '@/features/onboarding/tourScroll';
import { TourStepPopover } from '@/features/onboarding/TourStepPopover';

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

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? 'anonymous';
  const [state, setState] = useState<TourState | null>(null);
  const [activeTarget, setActiveTarget] = useState<HTMLElement | null>(null);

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

  // Locates the step's target (retrying briefly — it may still be loading), scrolls it into view
  // and waits for the scroll to settle before showing the popover. A target that never becomes
  // usable (not rendered, or `hidden` at this breakpoint, e.g. the sidebar on mobile) is skipped
  // automatically instead of leaving a popover anchored to nothing.
  useEffect(() => {
    setActiveTarget(null);
    if (!step) return;
    const signal = { cancelled: false };
    void (async () => {
      const el = await waitForTourTarget(`[data-tour="${step.target}"]`, signal);
      if (signal.cancelled) return;
      if (!el) {
        next();
        return;
      }
      await scrollIntoViewAndSettle(el, signal);
      if (signal.cancelled) return;
      setActiveTarget(el);
    })();
    return () => {
      signal.cancelled = true;
    };
  }, [step, next]);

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

      {state?.phase === 'step' && step && definition && activeTarget ? (
        <TourStepPopover
          target={activeTarget}
          placement={step.placement}
          title={step.title}
          body={step.body}
          stepIndex={state.stepIndex}
          totalSteps={definition.steps.length}
          onNext={next}
          onBack={back}
          onSkip={complete}
        />
      ) : null}
    </TourContext.Provider>
  );
}
