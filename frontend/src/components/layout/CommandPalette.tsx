import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  BarChart3,
  Copy,
  Link2,
  List,
  LogIn,
  LogOut,
  Plus,
  Scissors,
  Search,
} from 'lucide-react';
import type { UrlsResponse } from '../../services';
import urlService from '../../services/urlService';
import { useAuthStore } from '../../store/useAuthStore';
import { copyTextWithToast } from '../../utils/clipboard';
import { extractUrlParts } from '../../utils/url';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import { cn } from '../ui/cn';

interface CommandItem {
  id: string;
  section: 'Pages' | 'Actions' | 'Recent Links';
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
  copyUrl?: string;
}

export function CommandPalette({
  open,
  onOpenChange,
  onOpenQuickShorten,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQuickShorten: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const cachedUrls = useMemo(() => {
    if (!isAuthenticated || !open) return [];
    const data = queryClient.getQueryData<InfiniteData<UrlsResponse>>(['my-urls']);
    return data?.pages.flatMap((p) => p.urls).slice(0, 12) ?? [];
  }, [isAuthenticated, open, queryClient]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: 'nav-shorten',
        section: 'Pages',
        label: 'Shorten Workbench',
        subtitle: 'Create a new short link',
        icon: <Scissors className="h-3.5 w-3.5" />,
        onSelect: () => navigate('/'),
      },
      {
        id: 'nav-links',
        section: 'Pages',
        label: 'Links Ledger',
        subtitle: 'Search, filter, and manage links',
        icon: <List className="h-3.5 w-3.5" />,
        onSelect: () => navigate('/my-urls'),
      },
      {
        id: 'nav-analytics',
        section: 'Pages',
        label: 'Workspace Analytics',
        subtitle: 'Traffic timeline, world map, sources & devices',
        icon: <BarChart3 className="h-3.5 w-3.5" />,
        onSelect: () => navigate('/analytics'),
      },
    ];

    if (isAuthenticated) {
      list.push({
        id: 'act-new',
        section: 'Actions',
        label: 'New short link',
        subtitle: 'Open quick link composer',
        shortcut: 'N',
        icon: <Plus className="h-3.5 w-3.5 text-[#0F6D51]" />,
        onSelect: () => onOpenQuickShorten(),
      });
      list.push({
        id: 'act-logout',
        section: 'Actions',
        label: 'Sign out',
        subtitle: 'End current session',
        icon: <LogOut className="h-3.5 w-3.5 text-[#C5283D]" />,
        onSelect: () => {
          logout();
          navigate('/');
        },
      });
    } else {
      list.push({
        id: 'act-login',
        section: 'Actions',
        label: 'Sign in',
        subtitle: 'Access your links & analytics',
        icon: <LogIn className="h-3.5 w-3.5" />,
        onSelect: () => navigate('/login'),
      });
    }

    for (const item of cachedUrls) {
      const shortUrl = urlService.getShortUrl(item.shortId);
      const { host } = extractUrlParts(item.originalUrl);
      list.push({
        id: `link-${item.shortId}`,
        section: 'Recent Links',
        label: `/${item.shortId}`,
        subtitle: `${host} · ${item.clicks.toLocaleString()} clicks`,
        icon: <Link2 className="h-3.5 w-3.5 text-[#0F6D51]" />,
        copyUrl: shortUrl,
        onSelect: () => navigate(`/analytics/${encodeURIComponent(item.shortId)}`),
      });
    }

    return list;
  }, [cachedUrls, isAuthenticated, logout, navigate, onOpenQuickShorten]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, selectedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      onOpenChange(false);
      filtered[selectedIndex].onSelect();
    }
  };

  const sections = useMemo(() => {
    const groups: Array<{ name: string; rows: Array<{ item: CommandItem; index: number }> }> = [];
    filtered.forEach((item, index) => {
      let group = groups.find((g) => g.name === item.section);
      if (!group) {
        group = { name: item.section, rows: [] };
        groups.push(group);
      }
      group.rows.push({ item, index });
    });
    return groups;
  }, [filtered]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="top-[14vh] max-w-lg -translate-x-1/2 translate-y-0 overflow-hidden p-0"
        onKeyDown={handleKeyDown}
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Jump to pages, run actions, or open recent links.
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-[#EAE5DC] bg-[#FDFCF9] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[#767268]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to page, action, or short slug..."
            className="w-full bg-transparent text-sm text-[#151614] placeholder:text-[#767268] focus:outline-none"
          />
          <kbd className="rounded-[3px] border border-[#DDD8CE] bg-[#EAE6DD]/70 px-1.5 py-0.5 font-mono text-[10px] text-[#767268]">
            ESC
          </kbd>
        </div>

        <div className="h-[340px] overflow-y-auto overscroll-contain">
          {filtered.length === 0 ? (
            <div className="flex h-full items-center justify-center px-4 text-center text-xs text-[#767268]">
              No matching commands or links.
            </div>
          ) : (
            <div className="p-1.5 space-y-2">
              {sections.map((group) => (
                <div key={group.name}>
                  <div className="px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
                    {group.name}
                  </div>
                  <div className="space-y-0.5">
                    {group.rows.map(({ item, index }) => {
                      const active = index === selectedIndex;
                      return (
                        <div
                          key={item.id}
                          onMouseMove={() => {
                            if (selectedIndex !== index) setSelectedIndex(index);
                          }}
                          onClick={() => {
                            onOpenChange(false);
                            item.onSelect();
                          }}
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-[4px] px-2.5 py-2 cursor-pointer',
                            active ? 'bg-[#EAE6DD]/85 text-[#151614]' : 'text-[#43413B]'
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[#DDD8CE] bg-[#FDFCF9] text-[#43413B]">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div
                                className={cn(
                                  'truncate text-xs font-medium text-[#151614]',
                                  item.section === 'Recent Links' && 'font-mono'
                                )}
                              >
                                {item.label}
                              </div>
                              {item.subtitle && (
                                <div className="truncate text-[11px] text-[#767268]">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.copyUrl && (
                              <button
                                type="button"
                                aria-label={`Copy ${item.label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void copyTextWithToast(item.copyUrl!);
                                }}
                                className="inline-flex h-6 items-center gap-1 rounded-[3px] border border-[#DDD8CE] bg-[#FDFCF9] px-1.5 font-mono text-[10px] text-[#43413B] hover:border-[#151614] hover:text-[#151614] cursor-pointer"
                              >
                                <Copy className="h-2.5 w-2.5" />
                                Copy
                              </button>
                            )}
                            {item.shortcut && (
                              <kbd className="rounded-[3px] border border-[#DDD8CE] bg-[#FDFCF9] px-1.5 py-0.5 font-mono text-[10px] text-[#767268]">
                                {item.shortcut}
                              </kbd>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#EAE5DC] bg-[#F3F0E9]/70 px-3.5 py-2 text-[11px] text-[#767268]">
          <span>↑↓ navigate · ↵ open</span>
          <span className="font-mono">⌘K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
