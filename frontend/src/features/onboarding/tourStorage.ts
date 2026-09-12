import { readStorage, writeStorage } from '@/lib/storage';
import type { TourId } from '@/features/onboarding/tourConfig';

function tourStorageKey(userId: string, tourId: TourId): string {
  return `loopr.tour.${userId}.${tourId}`;
}

export function isTourCompleted(userId: string, tourId: TourId): boolean {
  return readStorage(tourStorageKey(userId, tourId)) === '1';
}

export function markTourCompleted(userId: string, tourId: TourId): void {
  writeStorage(tourStorageKey(userId, tourId), '1');
}
