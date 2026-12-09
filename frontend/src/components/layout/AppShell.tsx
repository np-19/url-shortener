import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Command,
  Keyboard,
  List,
  LogOut,
  Menu,
  Plus,
  Scissors,
  Search,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { Dialog, SheetContent } from '../ui/Dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu';
import { ScrollArea } from '../ui/ScrollArea';
import { cn } from '../ui/cn';
import { QuickShortenDialog } from '../url/QuickShortenDialog';
import { CommandPalette } from './CommandPalette';
import { ShortcutsDialog } from './ShortcutsDialog';

const NAV_ITEMS = [
  { to: '/', label: 'Shorten', icon: Scissors },
  { to: '/my-urls', label: 'Links', icon: List },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
] as const;

function getInitials(name: string | undefined): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [quickShortenOpen, setQuickShortenOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const isAuthRoute = location.pathname === '/login' || location.pathname === '/register';

  const isActiveRoute = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && isAuthenticated) {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isAuthRoute || isEditableElement(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.key.toLowerCase() === 'n' && isAuthenticated && location.pathname !== '/') {
        e.preventDefault();
        setQuickShortenOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthenticated, isAuthRoute, location.pathname]);

  const handleLogout = () => {
    logout();
    setMobileNavOpen(false);
    navigate('/');
  };

  const handleNewLinkClick = () => {
    if (location.pathname === '/') {
      const input = document.getElementById('destination-url');
      input?.focus();
      return;
    }
    setQuickShortenOpen(true);
  };

  const handleOpenQuickShorten = useCallback(() => {
    setQuickShortenOpen(true);
  }, []);

  if (isAuthRoute) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-[#F3F0E9] text-[#151614]">
        <ScrollArea className="h-full w-full">{children}</ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F3F0E9] text-[#151614]">
      {/* Top Architectural Masthead (56px) */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#DDD8CE] bg-[#FDFCF9] px-4 md:px-8">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-2.5">
              {isAuthenticated && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="md:hidden"
                  aria-label="Open navigation"
                  onClick={() => setMobileNavOpen(true)}
                >
                  <Menu className="h-4 w-4" />
                </Button>
              )}

              <Link to="/" aria-label="Snipr Home" className="flex items-center">
                <BrandMark size="md" showWordmark />
              </Link>
            </div>

            {isAuthenticated && (
              <nav aria-label="Primary" className="hidden md:flex items-center gap-1 h-14">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isActiveRoute(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        'relative inline-flex h-14 items-center gap-1.5 px-3 text-[13px] font-medium transition-colors',
                        active ? 'text-[#151614]' : 'text-[#767268] hover:text-[#151614]'
                      )}
                    >
                      <Icon className={cn('h-3.5 w-3.5', active ? 'text-[#0F6D51]' : 'text-[#767268]')} />
                      <span>{item.label}</span>
                      {active && (
                        <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#151614]" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Open command palette"
                className="hidden sm:inline-flex h-8 items-center gap-2 rounded-[5px] border border-[#DDD8CE] bg-[#F3F0E9]/70 px-2.5 text-xs text-[#767268] transition-colors hover:border-[#C4BEB2] hover:text-[#151614] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Jump</span>
                <kbd className="inline-flex items-center gap-0.5 rounded-[3px] border border-[#DDD8CE] bg-[#FDFCF9] px-1 py-0.5 font-mono text-[10px] text-[#767268]">
                  <Command className="h-2.5 w-2.5" />K
                </kbd>
              </button>
            )}

            {isAuthenticated && user ? (
              <>
                <Button variant="primary" size="sm" onClick={handleNewLinkClick}>
                  <Plus className="h-3.5 w-3.5" />
                  New link
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Account menu"
                      className="flex h-8 items-center gap-2 rounded-[5px] border border-[#DDD8CE] bg-[#FDFCF9] px-2 text-xs font-medium text-[#151614] transition-colors hover:border-[#C4BEB2] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6D51]/25"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#151614] font-mono text-[10px] font-medium text-[#FDFCF9]">
                        {getInitials(user.name)}
                      </span>
                      <span className="hidden lg:inline max-w-[110px] truncate">{user.name}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel className="font-normal">
                      <div className="text-xs font-semibold text-[#151614] truncate">{user.name}</div>
                      <div className="text-[11px] text-[#767268] truncate">{user.email}</div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => navigate('/')}>
                      <Scissors className="h-3.5 w-3.5 text-[#767268]" />
                      Shorten link
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate('/my-urls')}>
                      <List className="h-3.5 w-3.5 text-[#767268]" />
                      Links ledger
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate('/analytics')}>
                      <BarChart3 className="h-3.5 w-3.5 text-[#767268]" />
                      Analytics
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
                      <Keyboard className="h-3.5 w-3.5 text-[#767268]" />
                      Shortcuts &amp; host
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={handleLogout}
                      className="text-[#C5283D] data-[highlighted]:text-[#C5283D]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Sign in
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                  Create account
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Content Viewport (Radix ScrollArea, zero native scrollbar) */}
      <ScrollArea className="flex-1 min-h-0">
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </ScrollArea>

      {/* Mobile Navigation Drawer */}
      <Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent>
          <div className="pb-4 border-b border-[#EAE5DC]">
            <BrandMark size="md" showWordmark />
          </div>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setCommandOpen(true);
              }}
              className="flex w-full items-center justify-between rounded-[5px] border border-[#DDD8CE] bg-[#F3F0E9]/80 px-3 py-2 text-xs text-[#767268]"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Jump to link or page...
              </span>
              <span className="font-mono text-[10px]">⌘K</span>
            </button>
          </div>

          <nav className="mt-4 flex flex-1 flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActiveRoute(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileNavOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[5px] px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-[#EAE6DD]/80 text-[#151614] border-l-2 border-[#0F6D51]'
                      : 'text-[#43413B] hover:bg-[#EAE6DD]/40 hover:text-[#151614]'
                  )}
                >
                  <Icon className={cn('h-4 w-4', active ? 'text-[#0F6D51]' : 'text-[#767268]')} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[#EAE5DC] pt-3">
            {isAuthenticated && user ? (
              <div className="space-y-2.5">
                <div className="px-1">
                  <div className="text-xs font-semibold text-[#151614] truncate">{user.name}</div>
                  <div className="text-[11px] text-[#767268] truncate">{user.email}</div>
                </div>
                <Button variant="secondary" size="sm" className="w-full justify-start" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5 text-[#C5283D]" />
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setMobileNavOpen(false);
                    navigate('/login');
                  }}
                >
                  Sign in
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setMobileNavOpen(false);
                    navigate('/register');
                  }}
                >
                  Create account
                </Button>
              </div>
            )}
          </div>
        </SheetContent>
      </Dialog>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onOpenQuickShorten={handleOpenQuickShorten}
      />

      <QuickShortenDialog open={quickShortenOpen} onOpenChange={setQuickShortenOpen} />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
