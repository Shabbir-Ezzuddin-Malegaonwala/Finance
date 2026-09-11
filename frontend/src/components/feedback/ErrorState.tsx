import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { StateAction } from '@/components/feedback/EmptyState';
import { cn } from '@/lib/utils';

type ErrorStateProps = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: StateAction;
  className?: string;
};

export function ErrorState({ title, description, icon, action, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid="error-state"
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 py-16 text-center',
        className,
      )}
    >
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-destructive/15 text-destructive">
        {icon ?? <AlertTriangle className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action ? (
        <Button variant="outline" size="sm" className="mt-2" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
