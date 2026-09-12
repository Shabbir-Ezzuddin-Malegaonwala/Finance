import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/transactions': 'Transactions',
  '/wallet': 'Wallet',
  '/analytics': 'Analytics',
  '/personal': 'Personal',
  '/messages': 'Messages',
  '/settings': 'Settings',
};

export function AppShell() {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <Sidebar className="fixed inset-y-0 left-0 hidden md:flex" />
      <div className="flex min-h-screen flex-col md:pl-64">
        <Topbar title={PAGE_TITLES[pathname] ?? 'Loopr'} />
        <main className="flex-1 bg-surface p-4 md:rounded-tl-3xl md:p-6">
          <div key={pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
