import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { getErrorChipText } from '@/lib/errorMessages';
import { cn } from '@/lib/utils';

export type ChipVariant = 'error' | 'info' | 'success';

type Chip = { id: number; message: string; variant: ChipVariant };

type AlertChipsApi = {
  pushChip: (message: string, variant?: ChipVariant) => void;
  pushApiErrorChip: (error: unknown) => void;
};

const AUTO_DISMISS_MS = 6000;
const GENERIC_ERROR_TEXT = 'Something went wrong';

const CHIP_STYLES: Record<ChipVariant, string> = {
  error: 'bg-destructive text-destructive-foreground',
  info: 'border border-border bg-card text-foreground',
  success: 'bg-primary text-primary-foreground',
};

const CHIP_ICONS: Record<ChipVariant, typeof Info> = {
  error: AlertCircle,
  info: Info,
  success: CheckCircle2,
};

const AlertChipsContext = createContext<AlertChipsApi | null>(null);

let nextChipId = 1;

function AlertChip({ chip, onDismiss }: { chip: Chip; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(chip.id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [chip.id, onDismiss]);

  const Icon = CHIP_ICONS[chip.variant];
  return (
    <div
      role={chip.variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto flex items-center gap-2 rounded-full py-2 pl-3 pr-2 text-sm font-medium shadow-lg animate-in fade-in-0 slide-in-from-top-2',
        CHIP_STYLES[chip.variant],
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{chip.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(chip.id)}
        aria-label="Dismiss"
        className="rounded-full p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function AlertChipsProvider({ children }: { children: React.ReactNode }) {
  const [chips, setChips] = useState<Chip[]>([]);

  const dismissChip = useCallback((id: number) => {
    setChips((current) => current.filter((chip) => chip.id !== id));
  }, []);

  const pushChip = useCallback((message: string, variant: ChipVariant = 'info') => {
    setChips((current) => [...current, { id: nextChipId++, message, variant }]);
  }, []);

  const pushApiErrorChip = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.code === 'REQUEST_ABORTED') return;
      pushChip(error instanceof ApiError ? getErrorChipText(error) : GENERIC_ERROR_TEXT, 'error');
    },
    [pushChip],
  );

  const api = useMemo(() => ({ pushChip, pushApiErrorChip }), [pushChip, pushApiErrorChip]);

  return (
    <AlertChipsContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
      >
        {chips.map((chip) => (
          <AlertChip key={chip.id} chip={chip} onDismiss={dismissChip} />
        ))}
      </div>
    </AlertChipsContext.Provider>
  );
}

export function useAlertChips(): AlertChipsApi {
  const api = useContext(AlertChipsContext);
  if (!api) throw new Error('useAlertChips must be used inside AlertChipsProvider');
  return api;
}
