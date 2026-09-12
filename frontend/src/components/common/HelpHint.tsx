import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** True on devices without hover (touch), where a Tooltip can't be triggered. */
function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(hover: none)');
    setCoarse(query.matches);
    const onChange = (event: MediaQueryListEvent) => setCoarse(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return coarse;
}

const TRIGGER_CLASS =
  'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** A plain-language explanation of what a card or field means, for non-technical users. */
export function HelpHint({ label, text, className }: { label: string; text: string; className?: string }) {
  const coarse = useCoarsePointer();
  const trigger = (
    <button
      type="button"
      data-testid="help-hint"
      aria-label={`About ${label}`}
      className={cn(TRIGGER_CLASS, className)}
    >
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );

  if (coarse) {
    return (
      <Popover>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent className="w-64 p-3 text-sm">{text}</PopoverContent>
      </Popover>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent className="max-w-64">{text}</TooltipContent>
    </Tooltip>
  );
}
