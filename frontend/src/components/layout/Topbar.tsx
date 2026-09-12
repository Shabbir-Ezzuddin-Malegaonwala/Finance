import { useState } from 'react';
import { BookOpen, CircleHelp, Keyboard, LogOut, Menu, RotateCcw, Search } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Avatar } from '@/components/common/Avatar';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { Sidebar } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/useAuth';
import { useTour } from '@/features/onboarding/TourProvider';
import type { TourId } from '@/features/onboarding/tourConfig';

const SHORTCUTS: { keys: string; description: string }[] = [
  { keys: '/', description: 'Focus search' },
  { keys: 'Esc', description: 'Clear search or close a dialog' },
  { keys: '← →', description: 'Move between tour steps' },
];

function KeyboardShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <dl className="space-y-3 text-sm">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.keys} className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">{shortcut.description}</dt>
              <dd>
                <kbd className="rounded-md bg-surface px-2 py-1 font-mono text-xs">
                  {shortcut.keys}
                </kbd>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function Topbar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { user, logout } = useAuth();
  const { pushApiErrorChip } = useAlertChips();
  const navigate = useNavigate();
  const location = useLocation();
  const { startTour } = useTour();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const handleLogout = async () => {
    await logout().catch(pushApiErrorChip);
    navigate('/login', { replace: true });
  };

  const replayTour = () => {
    const tourId: TourId = location.pathname === '/transactions' ? 'transactions' : 'dashboard';
    startTour(tourId);
  };

  return (
    <header className="flex min-h-20 flex-wrap items-center gap-x-4 gap-y-2 bg-background px-4 py-3 md:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label="Open menu"
        onClick={() => setDrawerOpen(true)}
      >
        <Menu className="h-5 w-5" />
      </Button>
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 border-r-0 bg-background p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main navigation</SheetDescription>
          <Sidebar onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle ? <p className="text-xs text-muted-foreground md:text-sm">{subtitle}</p> : null}
      </div>

      <div className="ml-auto flex items-center gap-3 md:gap-5">
        <form
          role="search"
          className="relative hidden sm:block"
          onSubmit={(event) => {
            event.preventDefault();
            const query = new FormData(event.currentTarget).get('q');
            navigate(`/transactions?q=${encodeURIComponent(String(query ?? '').trim())}`);
          }}
        >
          <Input
            type="search"
            name="q"
            placeholder="Search..."
            aria-label="Search transactions"
            className="h-11 w-64 rounded-full border-transparent bg-surface pl-5 pr-11 lg:w-[22rem]"
          />
          <Search
            className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </form>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Help" className="rounded-full">
              <CircleHelp className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52" data-testid="help-menu">
            <DropdownMenuItem onSelect={replayTour}>
              <RotateCcw />
              Replay tour
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/help">
                <BookOpen />
                Help & FAQ
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
              <Keyboard />
              Keyboard shortcuts
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <NotificationsMenu />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              aria-label="Account menu"
              className="h-10 w-10 rounded-[10px] p-0 hover:bg-surface"
            >
              <Avatar
                src={user?.avatarUrl}
                name={user?.name ?? ''}
                size={40}
                className="rounded-[10px]"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onSelect={handleLogout}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </header>
  );
}
