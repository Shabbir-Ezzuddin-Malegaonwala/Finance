import { useState } from 'react';
import { Laptop, MonitorSmartphone, Smartphone } from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  useRevokeSession,
  useSessions,
  useSignOutElsewhere,
} from '@/features/personal/usePersonal';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { Session } from '@/types/api';

// Order matters: Edge/Opera embed "Chrome", Chrome embeds "Safari", iOS embeds "Mac OS X".
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
];

export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? 'Unknown device';
}

const isMobile = (userAgent: string | null) => /iPhone|iPad|Android/.test(userAgent ?? '');

function SessionRow({ session, onRevoke }: { session: Session; onRevoke: () => void }) {
  const { formatDate } = usePreferences();
  const DeviceIcon = isMobile(session.userAgent) ? Smartphone : Laptop;

  return (
    <li
      data-testid="session-row"
      data-current={session.current || undefined}
      className={cn(
        'flex flex-wrap items-center gap-4 rounded-xl border border-border px-4 py-3',
        session.current && 'border-primary/40 bg-primary/5',
      )}
    >
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-muted-foreground">
        <DeviceIcon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{describeDevice(session.userAgent)}</p>
          {session.current ? <Badge data-testid="session-current">This device</Badge> : null}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {session.ip ?? 'Unknown IP'} · Created {formatDate(session.createdAt)} · Last used{' '}
          {formatDate(session.lastUsedAt)}
        </p>
      </div>
      {session.current ? null : (
        <Button type="button" variant="outline" size="sm" onClick={onRevoke}>
          Revoke
        </Button>
      )}
    </li>
  );
}

export function SessionsList() {
  const sessionsQuery = useSessions();
  const revokeSession = useRevokeSession();
  const signOutElsewhere = useSignOutElsewhere();
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const [pendingRevoke, setPendingRevoke] = useState<Session | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const sessions = sessionsQuery.data ?? [];
  const otherCount = sessions.filter((session) => !session.current).length;

  return (
    <section data-testid="sessions-list" className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-semibold">Active sessions</h2>
            <HelpHint
              label="Active sessions"
              text="Every device signed in to your account. Revoke one to sign it out immediately."
            />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Devices currently signed in to your account.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={otherCount === 0}
          onClick={() => setConfirmSignOut(true)}
        >
          <MonitorSmartphone aria-hidden="true" />
          Sign out everywhere else
        </Button>
      </div>

      <div className="mt-5">
        {sessionsQuery.isError ? (
          <ErrorState
            title="Couldn't load your sessions"
            action={{ label: 'Retry', onClick: () => sessionsQuery.refetch() }}
          />
        ) : sessionsQuery.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : (
          <>
            {sessions.length > 0 ? (
              <ul className="space-y-3">
                {sessions.map((session) => (
                  <SessionRow
                    key={session.familyId}
                    session={session}
                    onRevoke={() => setPendingRevoke(session)}
                  />
                ))}
              </ul>
            ) : null}
            {otherCount === 0 ? (
              <EmptyState
                title="No other active sessions"
                description="Only this device is signed in right now."
                className="py-10"
              />
            ) : null}
          </>
        )}
      </div>

      <ConfirmDialog
        open={pendingRevoke !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRevoke(null);
        }}
        title="Revoke this session?"
        description={`${describeDevice(pendingRevoke?.userAgent ?? null)} will be signed out immediately.`}
        confirmLabel="Revoke session"
        isPending={revokeSession.isPending}
        onConfirm={() => {
          if (!pendingRevoke) return;
          revokeSession.mutate(pendingRevoke.familyId, {
            onSuccess: () => pushChip('Session revoked', 'success'),
            onError: pushApiErrorChip,
            onSettled: () => setPendingRevoke(null),
          });
        }}
      />

      <ConfirmDialog
        open={confirmSignOut}
        onOpenChange={setConfirmSignOut}
        title="Sign out everywhere else?"
        description={`${otherCount} other ${otherCount === 1 ? 'session' : 'sessions'} will be signed out. This device stays signed in.`}
        confirmLabel="Sign out other sessions"
        isPending={signOutElsewhere.isPending}
        onConfirm={() =>
          signOutElsewhere.mutate(undefined, {
            onSuccess: () => pushChip('Signed out everywhere else', 'success'),
            onError: pushApiErrorChip,
            onSettled: () => setConfirmSignOut(false),
          })
        }
      />
    </section>
  );
}
