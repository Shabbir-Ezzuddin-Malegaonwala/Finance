import { useEffect } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { useTour } from '@/features/onboarding/TourProvider';
import type { TourId } from '@/features/onboarding/tourConfig';

/** Starts a tour the first time a signed-in user visits its page, unless already completed. */
export function useAutoStartTour(id: TourId): void {
  const { user } = useAuth();
  const { activeTourId, startTour, isCompleted } = useTour();

  useEffect(() => {
    if (!user || activeTourId || isCompleted(id)) return;
    startTour(id);
    // Only re-evaluate when the signed-in user or the tour changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, id]);
}
