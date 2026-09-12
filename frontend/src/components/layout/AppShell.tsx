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
  '/help': 'Help',
};

const PAGE_SUBTITLES: Record<string, string> = {
  '/': 'Your money at a glance',
  '/transactions': 'Search, filter and export every transaction',
  '/wallet': 'Cash position and who owes what',
  '/analytics': 'Trends, breakdowns and the biggest items',
  '/personal': 'Your profile, password and devices',
  '/messages': 'What needs your attention',
  '/settings': 'How Loopr shows dates, numbers and defaults',
  '/help': 'Answers, glossary and how things work',
};

export function AppShell() {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <Sidebar className="fixed inset-y-0 left-0 hidden md:flex" />
      <div className="flex min-h-screen flex-col md:pl-64">
        <Topbar title={PAGE_TITLES[pathname] ?? 'Loopr'} subtitle={PAGE_SUBTITLES[pathname]} />
        <main className="flex-1 bg-surface p-4 md:rounded-tl-3xl md:p-6">
          <div key={pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
