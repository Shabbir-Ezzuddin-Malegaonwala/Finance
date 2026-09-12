import {
  CircleHelp,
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
import { cn } from '@/lib/utils';

type SidebarProps = { onNavigate?: () => void; className?: string };

const NAV_ITEMS: { to: string; label: string; icon: LucideIcon; testId: string }[] = [
  { to: '/transactions', label: 'Transactions', icon: CreditCard, testId: 'nav-transactions' },
  { to: '/wallet', label: 'Wallet', icon: Wallet, testId: 'nav-wallet' },
  { to: '/analytics', label: 'Analytics', icon: LineChart, testId: 'nav-analytics' },
  { to: '/personal', label: 'Personal', icon: User, testId: 'nav-personal' },
  { to: '/messages', label: 'Message', icon: MessageSquare, testId: 'nav-messages' },
  { to: '/settings', label: 'Setting', icon: Settings, testId: 'nav-settings' },
  { to: '/help', label: 'Help', icon: CircleHelp, testId: 'nav-help' },
];

const ITEM_BASE =
  'relative flex items-center gap-4 rounded-l-full py-3 pl-6 pr-4 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const itemClassName = ({ isActive }: { isActive: boolean }) =>
  cn(
    ITEM_BASE,
    isActive
      ? 'text-primary after:absolute after:right-0 after:top-1/2 after:h-6 after:w-1 after:-translate-y-1/2 after:rounded-l-full after:bg-accent'
      : 'text-muted-foreground hover:text-foreground',
  );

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
    <aside data-tour="sidebar" className={cn('flex h-full w-64 flex-col bg-background', className)}>
      <div className="px-8 pb-10 pt-8">
        <BrandMark />
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-2 pl-2">
        <NavLink
          to="/"
          end
          onClick={onNavigate}
          data-testid="nav-dashboard"
          className={itemClassName}
        >
          {({ isActive }) => (
            <>
              <DashboardIcon active={isActive} />
              Dashboard
            </>
          )}
        </NavLink>
        {NAV_ITEMS.map(({ to, label, icon: Icon, testId }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            data-testid={testId}
            className={itemClassName}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
