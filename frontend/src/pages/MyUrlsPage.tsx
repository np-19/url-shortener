import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { flexRender } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getSortedRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import type { SortingState } from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePaginatedUrls } from '../hooks/usePaginatedUrls';
import urlService, { type UrlItem } from '../services/urlService';
import { copyTextWithToast } from '../utils/clipboard';
import {
  extractUrlParts,
  formatDate,
  formatExpiryCountdown,
  formatRelativeTime,
  getLinkStatus,
  isNeverExpires,
  type LinkStatus,
} from '../utils/url';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { QrCodeDialog, type QrTarget } from '../components/ui/QrCodeDialog';
import { ScrollArea } from '../components/ui/ScrollArea';
import { SiteFavicon } from '../components/ui/SiteFavicon';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/Tabs';
import { IconTooltipButton } from '../components/ui/Tooltip';
import { cn } from '../components/ui/cn';
import { QuickShortenDialog } from '../components/url/QuickShortenDialog';
import { EditLinkDialog, type EditLinkTarget } from '../components/url/EditLinkDialog';
import { DeleteLinkDialog, type DeleteLinkTarget } from '../components/url/DeleteLinkDialog';

type StatusFilter = 'all' | LinkStatus;

const columnHelper = legacyCreateColumnHelper<UrlItem>();

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export default function MyUrlsPage() {
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const { urls, loading, loadingMore, isRefreshing, error, hasMore, refresh, loadMore } =
    usePaginatedUrls(
      ['my-urls', debouncedSearch, statusFilter],
      (cursor) =>
        urlService.getMyUrls(cursor, {
          q: debouncedSearch || undefined,
          status: statusFilter,
        })
    );
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [qrTarget, setQrTarget] = useState<QrTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteLinkTarget | null>(null);
  const [quickShortenOpen, setQuickShortenOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  const summary = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let totalClicks = 0;
    for (const item of urls) {
      totalClicks += item.clicks;
      const status = getLinkStatus(item.expiresAt);
      if (status === 'active') active++;
      else if (status === 'expiring') expiring++;
      else expired++;
    }
    return { total: urls.length, active, expiring, expired, totalClicks };
  }, [urls]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return urls.filter((item) => {
      const status = getLinkStatus(item.expiresAt);
      if (statusFilter !== 'all' && status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.shortId.toLowerCase().includes(q) ||
        item.originalUrl.toLowerCase().includes(q)
      );
    });
  }, [urls, searchQuery, statusFilter]);

  const maxClicks = useMemo(
    () => filteredData.reduce((max, item) => Math.max(max, item.clicks), 1),
    [filteredData]
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor('shortId', {
        header: 'Link & Destination',
        enableSorting: false,
        cell: (info) => {
          const item = info.row.original;
          const shortUrl = urlService.getShortUrl(item.shortId);
          const { host, path } = extractUrlParts(item.originalUrl);
          return (
            <div className="flex items-center gap-3 min-w-0 max-w-[360px]">
              <SiteFavicon host={host} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-[#151614] truncate">
                    /{item.shortId}
                  </span>
                  <button
                    type="button"
                    aria-label={`Copy /${item.shortId}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void copyTextWithToast(shortUrl);
                    }}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex h-5 w-5 items-center justify-center rounded-[3px] text-[#767268] hover:bg-[#EAE6DD] hover:text-[#151614] transition-opacity cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="mt-0.5 truncate text-xs text-[#767268]">
                  <span className="font-medium text-[#43413B]">{host}</span>
                  {path}
                </div>
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: 'status',
        header: 'Status',
        cell: (info) => <StatusIndicator status={getLinkStatus(info.row.original.expiresAt)} />,
      }),
      columnHelper.accessor('clicks', {
        header: 'Clicks',
        cell: (info) => {
          const val = info.getValue();
          const pct = Math.round((val / maxClicks) * 100);
          return (
            <div className="inline-flex flex-col items-end gap-1">
              <span className="font-mono text-xs font-semibold tabular-nums text-[#151614]">
                {val.toLocaleString()}
              </span>
              <span className="h-[2px] w-12 overflow-hidden rounded-[1px] bg-[#EAE6DD]">
                <span
                  className="block h-full bg-[#0F6D51]"
                  style={{ width: `${val > 0 ? Math.max(pct, 6) : 0}%` }}
                />
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor('createdAt', {
        header: 'Created',
        sortFn: (rowA, rowB) =>
          new Date(rowA.original.createdAt).getTime() - new Date(rowB.original.createdAt).getTime(),
        cell: (info) => (
          <span
            title={formatDate(info.getValue())}
            className="font-mono text-xs tabular-nums text-[#767268]"
          >
            {formatRelativeTime(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor('expiresAt', {
        header: 'Expires',
        sortFn: (rowA, rowB) => {
          const aNever = isNeverExpires(rowA.original.expiresAt);
          const bNever = isNeverExpires(rowB.original.expiresAt);
          if (aNever && bNever) return 0;
          if (aNever) return 1;
          if (bNever) return -1;
          return (
            new Date(rowA.original.expiresAt).getTime() -
            new Date(rowB.original.expiresAt).getTime()
          );
        },
        cell: (info) => {
          const value = info.getValue();
          const status = getLinkStatus(value);
          return (
            <span
              className={cn(
                'font-mono text-xs tabular-nums',
                status === 'expired'
                  ? 'text-[#C5283D]'
                  : status === 'expiring'
                    ? 'text-[#B8740A] font-medium'
                    : 'text-[#767268]'
              )}
            >
              {formatExpiryCountdown(value)}
            </span>
          );
        },
      }),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: (info) => {
          const item = info.row.original;
          const shortUrl = urlService.getShortUrl(item.shortId);
          return (
            <div
              className="flex items-center justify-end gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <IconTooltipButton
                label="Copy link"
                icon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => void copyTextWithToast(shortUrl)}
              />
              <IconTooltipButton
                label="QR Studio"
                icon={<QrCode className="h-3.5 w-3.5" />}
                onClick={() =>
                  setQrTarget({
                    shortId: item.shortId,
                    shortUrl,
                    originalUrl: item.originalUrl,
                  })
                }
              />
              <IconTooltipButton
                label="Open destination"
                icon={<ExternalLink className="h-3.5 w-3.5" />}
                onClick={() => window.open(shortUrl, '_blank', 'noopener,noreferrer')}
              />
              <IconTooltipButton
                label="Analytics"
                icon={<BarChart3 className="h-3.5 w-3.5" />}
                onClick={() => navigate(`/analytics/${encodeURIComponent(item.shortId)}`)}
              />
              {getLinkStatus(item.expiresAt) !== 'expired' && (
                <IconTooltipButton
                  label="Edit link"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() =>
                    setEditTarget({
                      shortId: item.shortId,
                      originalUrl: item.originalUrl,
                      expiresAt: item.expiresAt,
                    })
                  }
                />
              )}
              <IconTooltipButton
                label="Delete link"
                icon={<Trash2 className="h-3.5 w-3.5" />}
                className="hover:text-[#C5283D] hover:bg-[#FCECEF]/80"
                onClick={() =>
                  setDeleteTarget({
                    shortId: item.shortId,
                    originalUrl: item.originalUrl,
                    clicks: item.clicks,
                  })
                }
              />
            </div>
          );
        },
      }),
    ],
    [maxClicks, navigate]
  );

  const table = useLegacyTable({
    data: filteredData,
    columns: columns as LegacyColumnDef<UrlItem>[],
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const sortedRows = table.getRowModel().rows;

  useEffect(() => {
    if (focusedIndex >= sortedRows.length) {
      setFocusedIndex(Math.max(0, sortedRows.length - 1));
    }
  }, [focusedIndex, sortedRows.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (quickShortenOpen || Boolean(qrTarget) || Boolean(editTarget) || Boolean(deleteTarget)) {
        return;
      }

      if (e.key === '/' && !isEditableTarget(e.target)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
        return;
      }

      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey || sortedRows.length === 0) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(sortedRows.length - 1, prev + 1));
      } else if (key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(0, prev - 1));
      } else if (key === 'c') {
        const activeRow = sortedRows[focusedIndex];
        if (activeRow) {
          e.preventDefault();
          void copyTextWithToast(urlService.getShortUrl(activeRow.original.shortId));
        }
      } else if (key === 'q') {
        const activeRow = sortedRows[focusedIndex];
        if (activeRow) {
          e.preventDefault();
          setQrTarget({
            shortId: activeRow.original.shortId,
            shortUrl: urlService.getShortUrl(activeRow.original.shortId),
            originalUrl: activeRow.original.originalUrl,
          });
        }
      } else if (e.key === 'Enter') {
        const activeRow = sortedRows[focusedIndex];
        if (activeRow) {
          e.preventDefault();
          navigate(`/analytics/${encodeURIComponent(activeRow.original.shortId)}`);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, editTarget, focusedIndex, navigate, qrTarget, quickShortenOpen, sortedRows]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#767268]">
            <span>Links Ledger</span>
            {urls.length > 0 && (
              <>
                <span>·</span>
                <span className="text-[#151614]">{summary.total} loaded</span>
                <span>·</span>
                <span className="text-[#0F6D51]">{summary.active} active</span>
                <span>·</span>
                <span>{summary.totalClicks.toLocaleString()} clicks</span>
              </>
            )}
          </div>
          <h1 className="font-editorial mt-1 text-[30px] font-medium leading-tight tracking-[-0.02em] text-[#151614]">
            Links
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refresh()}
            loading={isRefreshing}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={() => setQuickShortenOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New link
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
          {error}
        </div>
      )}

      {/* Ledger Surface */}
      <div className="surface-paper rounded-[6px] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#EAE5DC] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 items-center gap-3">
            <Input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search slug or destination... (press /)"
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              trailingSlot={
                searchQuery ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="text-[#767268] hover:text-[#151614] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null
              }
              size="sm"
              containerClassName="sm:max-w-xs"
              className="text-xs"
            />

            <span className="hidden xl:inline-flex items-center gap-1.5 font-mono text-[10px] text-[#767268]">
              <span>J/K select</span>
              <span>·</span>
              <span>C copy</span>
              <span>·</span>
              <span>Q QR</span>
              <span>·</span>
              <span>↵ analytics</span>
            </span>
          </div>

          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <TabsList>
              <TabsTrigger value="all">
                All{statusFilter === 'all' ? ` (${summary.total})` : ''}
              </TabsTrigger>
              <TabsTrigger value="active">
                Active{statusFilter === 'all' || statusFilter === 'active' ? ` (${summary.active})` : ''}
              </TabsTrigger>
              <TabsTrigger value="expiring">
                Expiring{statusFilter === 'all' || statusFilter === 'expiring' ? ` (${summary.expiring})` : ''}
              </TabsTrigger>
              <TabsTrigger value="expired">
                Expired{statusFilter === 'all' || statusFilter === 'expired' ? ` (${summary.expired})` : ''}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : urls.length === 0 ? (
          <EmptyState
            className="border-0 rounded-none"
            icon={<Link2 className="h-4 w-4" />}
            title="No links yet"
            description="Mint your first shortened link to start tracking clicks, referrers, and geo reach."
            action={
              <Button variant="primary" size="sm" onClick={() => setQuickShortenOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Shorten a link
              </Button>
            }
          />
        ) : filteredData.length === 0 ? (
          <EmptyState
            className="border-0 rounded-none"
            icon={<Search className="h-4 w-4" />}
            title="No matching links"
            description="Adjust your search query or status filter to see more links."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="hidden md:block">
              <ScrollArea orientation="horizontal" className="w-full">
                <table className="w-full min-w-[740px] border-collapse text-left">
                  <thead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr
                        key={headerGroup.id}
                        className="border-b border-[#EAE5DC] bg-[#F3F0E9]/60"
                      >
                        {headerGroup.headers.map((header) => {
                          const canSort = header.column.getCanSort();
                          const sorted = header.column.getIsSorted();
                          const isNumeric = header.id === 'clicks';
                          return (
                            <th
                              key={header.id}
                              className={cn(
                                'px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]',
                                isNumeric && 'text-right'
                              )}
                            >
                              {canSort ? (
                                <button
                                  type="button"
                                  onClick={header.column.getToggleSortingHandler()}
                                  className={cn(
                                    'inline-flex items-center gap-1 uppercase tracking-[0.06em] hover:text-[#151614] cursor-pointer',
                                    isNumeric && 'flex-row-reverse'
                                  )}
                                >
                                  {flexRender(header.column.columnDef.header, header.getContext())}
                                  {sorted === 'asc' ? (
                                    <ArrowUp className="h-3 w-3 text-[#0F6D51]" />
                                  ) : sorted === 'desc' ? (
                                    <ArrowDown className="h-3 w-3 text-[#0F6D51]" />
                                  ) : (
                                    <ArrowUpDown className="h-3 w-3 opacity-50" />
                                  )}
                                </button>
                              ) : (
                                flexRender(header.column.columnDef.header, header.getContext())
                              )}
                            </th>
                          );
                        })}
                      </tr>
                    ))}
                  </thead>
                  <tbody className="divide-y divide-[#EAE5DC]">
                    {sortedRows.map((row, idx) => {
                      const isSelected = idx === focusedIndex;
                      return (
                        <tr
                          key={row.id}
                          onMouseEnter={() => setFocusedIndex(idx)}
                          onClick={() =>
                            navigate(`/analytics/${encodeURIComponent(row.original.shortId)}`)
                          }
                          className={cn(
                            'group transition-colors cursor-pointer',
                            isSelected ? 'bg-[#F3F0E9]/85' : 'hover:bg-[#F3F0E9]/60'
                          )}
                        >
                          {row.getVisibleCells().map((cell) => (
                            <td
                              key={cell.id}
                              className={cn(
                                'px-4 py-3 align-middle',
                                cell.column.id === 'clicks' && 'text-right'
                              )}
                            >
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ScrollArea>
            </div>

            {/* Mobile Stacked Ledger Cards */}
            <div className="divide-y divide-[#EAE5DC] md:hidden">
              {sortedRows.map((row) => {
                const item = row.original;
                const shortUrl = urlService.getShortUrl(item.shortId);
                const { host, path } = extractUrlParts(item.originalUrl);
                return (
                  <div
                    key={row.id}
                    onClick={() =>
                      navigate(`/analytics/${encodeURIComponent(item.shortId)}`)
                    }
                    className="p-3.5 space-y-2.5 active:bg-[#F3F0E9]/70 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SiteFavicon host={host} />
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#151614] truncate">
                            /{item.shortId}
                          </div>
                          <div className="truncate text-[11px] text-[#767268]">
                            {host}
                            {path}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={getLinkStatus(item.expiresAt)} />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3 font-mono text-[11px] text-[#767268]">
                        <span className="font-semibold text-[#151614]">
                          {item.clicks.toLocaleString()} clicks
                        </span>
                        <span>{formatRelativeTime(item.createdAt)}</span>
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <IconTooltipButton
                          label="Copy"
                          icon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => void copyTextWithToast(shortUrl)}
                        />
                        <IconTooltipButton
                          label="QR Studio"
                          icon={<QrCode className="h-3.5 w-3.5" />}
                          onClick={() =>
                            setQrTarget({
                              shortId: item.shortId,
                              shortUrl,
                              originalUrl: item.originalUrl,
                            })
                          }
                        />
                        <IconTooltipButton
                          label="Open"
                          icon={<ExternalLink className="h-3.5 w-3.5" />}
                          onClick={() => window.open(shortUrl, '_blank', 'noopener,noreferrer')}
                        />
                        {getLinkStatus(item.expiresAt) !== 'expired' && (
                          <IconTooltipButton
                            label="Edit"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() =>
                              setEditTarget({
                                shortId: item.shortId,
                                originalUrl: item.originalUrl,
                                expiresAt: item.expiresAt,
                              })
                            }
                          />
                        )}
                        <IconTooltipButton
                          label="Delete"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          className="hover:text-[#C5283D] hover:bg-[#FCECEF]/80"
                          onClick={() =>
                            setDeleteTarget({
                              shortId: item.shortId,
                              originalUrl: item.originalUrl,
                              clicks: item.clicks,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Footer */}
        {urls.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-[#EAE5DC] bg-[#F3F0E9]/40 px-4 py-2.5 text-xs text-[#767268] sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono tabular-nums">
              Showing {filteredData.length} of {urls.length} loaded links
            </span>
            {hasMore && (
              <Button
                variant="secondary"
                size="sm"
                loading={loadingMore}
                onClick={() => void loadMore()}
              >
                Load more
              </Button>
            )}
          </div>
        )}
      </div>

      <QrCodeDialog
        target={qrTarget}
        open={Boolean(qrTarget)}
        onOpenChange={(open) => {
          if (!open) setQrTarget(null);
        }}
      />

      <QuickShortenDialog open={quickShortenOpen} onOpenChange={setQuickShortenOpen} />

      <EditLinkDialog
        target={editTarget}
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      />

      <DeleteLinkDialog
        target={deleteTarget}
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
