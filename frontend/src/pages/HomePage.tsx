import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Clock,
  Copy,
  Link2,
  QrCode,
} from 'lucide-react';
import constants from '../configs/constants';
import { usePaginatedUrls } from '../hooks/usePaginatedUrls';
import urlService from '../services/urlService';
import { useAuthStore } from '../store/useAuthStore';
import { copyTextWithToast } from '../utils/clipboard';
import { extractUrlParts } from '../utils/url';
import { Button } from '../components/ui/Button';
import { QrCodeDialog, type QrTarget } from '../components/ui/QrCodeDialog';
import { SiteFavicon } from '../components/ui/SiteFavicon';
import { Skeleton } from '../components/ui/Skeleton';
import { ShortenLinkForm } from '../components/url/ShortenLinkForm';
import { GuestHero } from '../components/home/GuestHero';
import { GuestShowcase } from '../components/home/GuestShowcase';

const FEATURES = [
  {
    icon: Link2,
    title: 'Clean Custom Aliases',
    detail: 'Create readable branded slugs with instant availability checks, or auto-generate compact links.',
  },
  {
    icon: Clock,
    title: 'Scheduled Expiration',
    detail: 'Set an exact expiry date and time for campaigns, invites, or time-sensitive shares.',
  },
  {
    icon: BarChart3,
    title: 'Visual Click Analytics',
    detail: 'Track human clicks, unique visitors, geographic reach on a world map, referrers, and devices.',
  },
  {
    icon: QrCode,
    title: 'QR Studio (SVG & PNG)',
    detail: 'Generate customizable, print-ready vector SVG and 1024px PNG QR codes for any link.',
  },
] as const;

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [qrTarget, setQrTarget] = useState<QrTarget | null>(null);

  const { urls, loading: urlsLoading } = usePaginatedUrls(
    'my-urls',
    (cursor) => urlService.getMyUrls(cursor),
    { enabled: isAuthenticated }
  );

  const hostLabel = useMemo(() => {
    try {
      return new URL(constants.backendUrl).host;
    } catch {
      return 'snipr.io';
    }
  }, []);

  const recentLinks = urls.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header: Guest Hero vs Signed-In Compact Workbench Header */}
      {isAuthenticated ? (
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#0F6D51]">
              {hostLabel} · Link Shortener
            </div>
            <h1 className="font-editorial mt-1 text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-[#151614] md:text-[38px]">
              Shorten &amp; measure every link.
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[#767268]">
              Paste a destination URL, add an optional alias or expiration date, and track clicks in
              real time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => navigate('/my-urls')}>
              Links ledger
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <GuestHero hostLabel={hostLabel} />
      )}

      {/* Asymmetric 12-column Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Primary Link Composer */}
        <section className="surface-paper rounded-[6px] p-5 md:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-[#EAE5DC] pb-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#767268]">
              Link Composer
            </span>
            <span className="font-mono text-[11px] text-[#767268]">
              {isAuthenticated ? 'Ready' : 'Sign in to save'}
            </span>
          </div>

          <ShortenLinkForm />
        </section>

        {/* Right: Recent Links (authenticated) or Product Overview (guest) */}
        <aside className="lg:col-span-5">
          {isAuthenticated ? (
            <section className="surface-paper rounded-[6px] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#EAE5DC] px-4 py-3">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#767268]">
                  Recent Links
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/my-urls')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6D51] hover:text-[#0B563F] cursor-pointer"
                >
                  All links
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {urlsLoading ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : recentLinks.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-[#767268]">
                  Your newly shortened links will appear here for quick copy and QR export.
                </div>
              ) : (
                <div className="divide-y divide-[#EAE5DC]">
                  {recentLinks.map((item) => {
                    const shortUrl = urlService.getShortUrl(item.shortId);
                    const { host } = extractUrlParts(item.originalUrl);
                    return (
                      <div
                        key={item.shortId}
                        onClick={() => navigate(`/analytics/${encodeURIComponent(item.shortId)}`)}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[#F3F0E9]/70 cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <SiteFavicon host={host} />
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold text-[#151614] truncate">
                              /{item.shortId}
                            </div>
                            <div className="truncate text-[11px] text-[#767268]">{host}</div>
                          </div>
                        </div>

                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="mr-1.5 font-mono text-[11px] tabular-nums text-[#767268]">
                            {item.clicks.toLocaleString()}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Copy /${item.shortId}`}
                            onClick={() => void copyTextWithToast(shortUrl)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`QR for /${item.shortId}`}
                            onClick={() =>
                              setQrTarget({
                                shortId: item.shortId,
                                shortUrl,
                                originalUrl: item.originalUrl,
                              })
                            }
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <section className="surface-paper rounded-[6px] p-5 space-y-4">
              <div className="border-b border-[#EAE5DC] pb-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#767268]">
                  Included with every link
                </span>
              </div>

              <div className="space-y-3.5">
                {FEATURES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div key={cap.title} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#DDD8CE] bg-[#F3F0E9] text-[#0F6D51]">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#151614]">{cap.title}</div>
                        <div className="mt-0.5 text-[11px] leading-relaxed text-[#767268]">
                          {cap.detail}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 border-t border-[#EAE5DC] pt-3.5">
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  onClick={() => navigate('/register')}
                >
                  Create account
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/login')}
                >
                  Sign in
                </Button>
              </div>
            </section>
          )}
        </aside>
      </div>

      {!isAuthenticated && <GuestShowcase hostLabel={hostLabel} />}

      <QrCodeDialog
        target={qrTarget}
        open={Boolean(qrTarget)}
        onOpenChange={(open) => {
          if (!open) setQrTarget(null);
        }}
      />
    </div>
  );
}
