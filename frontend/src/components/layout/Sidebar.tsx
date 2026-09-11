import {
  CreditCard,
  LineChart,
  MessageSquare,
  Settings,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { BrandMark } from '@/components/layout/BrandMark';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type SidebarProps = { onNavigate?: () => void; className?: string };

const COMING_SOON_ITEMS: { label: string; icon: LucideIcon }[] = [
  { label: 'Wallet', icon: Wallet },
  { label: 'Analytics', icon: LineChart },
  { label: 'Personal', icon: User },
  { label: 'Message', icon: MessageSquare },
  { label: 'Setting', icon: Settings },
];

const ITEM_BASE =
  'relative flex items-center gap-4 rounded-l-full py-3 pl-6 pr-4 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function DashboardIcon({ active }: { active: boolean }) {
  const shape = active
    ? { fill: 'currentColor' }
    : { fill: 'none', stroke: 'currentColor', strokeWidth: 2 };
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2" {...shape} />
      <rect x="13" y="3" width="8" height="8" rx="2" {...shape} />
      <rect x="3" y="13" width="8" height="8" rx="2" {...shape} />
      <rect x="13" y="13" width="8" height="8" rx="2" {...shape} />
    </svg>
  );
}

export function Sidebar({ onNavigate, className }: SidebarProps) {
  return (
    <aside className={cn('flex h-full w-64 flex-col bg-background', className)}>
      <div className="px-8 pb-10 pt-8">
        <BrandMark />
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-2 pl-2">
        <NavLink
          to="/"
          end
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              ITEM_BASE,
              isActive
                ? 'text-primary after:absolute after:right-0 after:top-1/2 after:h-6 after:w-1 after:-translate-y-1/2 after:rounded-l-full after:bg-accent'
                : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <DashboardIcon active={isActive} />
              Dashboard
            </>
          )}
        </NavLink>
        <NavLink
          to="/transactions"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              ITEM_BASE,
              isActive
                ? 'text-primary after:absolute after:right-0 after:top-1/2 after:h-6 after:w-1 after:-translate-y-1/2 after:rounded-l-full after:bg-accent'
                : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          <CreditCard className="h-5 w-5" aria-hidden="true" />
          Transactions
        </NavLink>
        {COMING_SOON_ITEMS.map(({ label, icon: Icon }) => (
          <Tooltip key={label}>
            <TooltipTrigger asChild>
              <span
                role="link"
                aria-disabled="true"
                tabIndex={0}
                className={cn(ITEM_BASE, 'cursor-not-allowed text-muted-foreground/60')}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {label}
              </span>
            </TooltipTrigger>
            <TooltipContent side="right">Coming soon</TooltipContent>
          </Tooltip>
        ))}
      </nav>
    </aside>
  );
}
