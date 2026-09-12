import { useState } from 'react';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Avatar } from '@/components/common/Avatar';
import { Sidebar } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/useAuth';

export function Topbar({ title }: { title: string }) {
  const { user, logout } = useAuth();
  const { pushApiErrorChip } = useAlertChips();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout().catch(pushApiErrorChip);
    navigate('/login', { replace: true });
  };

  return (
    <header className="flex h-20 items-center gap-4 bg-background px-4 md:px-8">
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

      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>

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
            placeholder="Search transactions…"
            aria-label="Search transactions"
            className="h-11 w-64 rounded-full border-transparent bg-surface pl-5 pr-11 lg:w-[22rem]"
          />
          <Search
            className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </form>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications (coming soon)"
          disabled
          className="relative rounded-full disabled:opacity-100"
        >
          <Bell className="h-5 w-5" />
          <span
            aria-hidden="true"
            className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background"
          />
        </Button>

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
    </header>
  );
}
