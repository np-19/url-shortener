import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, ExternalLink, Pencil, QrCode, Trash2 } from 'lucide-react';
import { useLinkAnalytics, type AnalyticsRange } from '../hooks/useAnalytics';
import urlService from '../services/urlService';
import { formatBucketTooltipTitle } from '../utils/analyticsFormatters';
import { copyTextWithToast } from '../utils/clipboard';
import { formatDate, getLinkStatus, isNeverExpires } from '../utils/url';
import { EnvironmentDonutPanel } from '../components/analytics/EnvironmentDonutPanel';
import { GeoMapPanel } from '../components/analytics/GeoMapPanel';
import { KpiStrip, type KpiCell } from '../components/analytics/KpiStrip';
import { RangeRefreshBar } from '../components/analytics/RangeRefreshBar';
import { SourcesPanel } from '../components/analytics/SourcesPanel';
import { TrafficQualityPanel } from '../components/analytics/TrafficQualityPanel';
import { TrafficTimelineChart } from '../components/analytics/TrafficTimelineChart';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { QrCodeDialog } from '../components/ui/QrCodeDialog';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { EditLinkDialog } from '../components/url/EditLinkDialog';
import { DeleteLinkDialog } from '../components/url/DeleteLinkDialog';

export default function LinkAnalyticsPage() {
  const { shortId } = useParams<{ shortId: string }>();
  const navigate = useNavigate();
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [qrOpen, setQrOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const { analytics, loading, isRefreshing, error, refresh } = useLinkAnalytics(shortId, range);
  const shortUrl = shortId ? urlService.getShortUrl(shortId) : '';

  const handleCopy = async () => {
    const ok = await copyTextWithToast(shortUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const kpis: KpiCell[] = analytics
    ? [
        {
          label: 'Human clicks',
          value: analytics.humanClicks.toLocaleString(),
          subtext: `${analytics.humanRatePct}% of ${analytics.windowClicks.toLocaleString()} clicks in range`,
          progressPct: analytics.humanRatePct,
        },
        {
          label: 'Unique visitors',
          value: analytics.uniqueClicks.toLocaleString(),
          subtext: `${analytics.uniqueRatePct}% unique ratio`,
          accent: true,
          progressPct: analytics.uniqueRatePct,
        },
        {
          label: 'Bot previews',
          value: analytics.botClicks.toLocaleString(),
          subtext: 'Automated previews & crawlers',
        },
        {
          label: 'All-time clicks',
          value: analytics.link.totalClicksAllTime.toLocaleString(),
          subtext: analytics.peakBucket
            ? `Peak: ${analytics.peakBucket.clicks.toLocaleString()} (${formatBucketTooltipTitle(analytics.peakBucket.label, analytics.granularity)})`
            : 'Cumulative total',
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="ghost"
          size="sm"
          className="self-start px-2"
          onClick={() => navigate('/analytics')}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All analytics
        </Button>

        <RangeRefreshBar
          range={range}
          onRangeChange={setRange}
          isRefreshing={isRefreshing}
          onRefresh={() => void refresh()}
        />
      </div>

      {error && (
        <EmptyState
          icon={<ArrowLeft className="h-4 w-4" />}
          title="Unable to load link analytics"
          description={error}
          action={
            <Button variant="primary" size="sm" onClick={() => navigate('/my-urls')}>
              Back to Links
            </Button>
          }
        />
      )}

      {loading && !error ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : analytics ? (
        <>
          {/* Deep Obsidian Link Identity Header */}
          <div className="surface-obsidian bg-arch-grid flex flex-col gap-4 rounded-[6px] p-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-mono text-xl font-semibold tracking-[-0.015em] text-[#FDFCF9]">
                  /{analytics.link.shortId}
                </h1>
                <StatusIndicator status={getLinkStatus(analytics.link.expiresAt)} pill />
              </div>

              <p className="truncate text-xs text-[#A8A399]">{analytics.link.originalUrl}</p>

              <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-[11px] text-[#767268]">
                <span>Created {formatDate(analytics.link.createdAt)}</span>
                <span>&middot;</span>
                <span>
                  {isNeverExpires(analytics.link.expiresAt)
                    ? 'Never expires'
                    : `Expires ${formatDate(analytics.link.expiresAt)}`}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="accent" size="sm" onClick={() => void handleCopy()}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button variant="obsidian" size="sm" onClick={() => setQrOpen(true)}>
                <QrCode className="h-3.5 w-3.5" />
                QR Studio
              </Button>
              <Button
                variant="obsidian"
                size="sm"
                onClick={() => window.open(shortUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open
              </Button>
              {getLinkStatus(analytics.link.expiresAt) !== 'expired' && (
                <Button variant="obsidian" size="sm" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
              )}
              <Button
                variant="obsidian"
                size="sm"
                className="hover:border-[#C5283D]/60 hover:text-[#FCA5A5]"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </div>

          <KpiStrip items={kpis} />

          {/* Row 1: Traffic Over Time + Audience Quality Donut */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <TrafficTimelineChart
                timeline={analytics.clicksTimeline}
                granularity={analytics.granularity}
              />
            </div>
            <div className="lg:col-span-4">
              <TrafficQualityPanel
                humanClicks={analytics.humanClicks}
                uniqueClicks={analytics.uniqueClicks}
                botClicks={analytics.botClicks}
                windowClicks={analytics.windowClicks}
              />
            </div>
          </div>

          {/* Row 2: Interactive World Map + Top Countries */}
          <GeoMapPanel countries={analytics.breakdowns.countries} />

          {/* Row 3: Traffic Sources + Devices & Platforms Donut */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SourcesPanel breakdowns={analytics.breakdowns} />
            <EnvironmentDonutPanel breakdowns={analytics.breakdowns} />
          </div>

          <QrCodeDialog
            target={{
              shortId: analytics.link.shortId,
              shortUrl,
              originalUrl: analytics.link.originalUrl,
            }}
            open={qrOpen}
            onOpenChange={setQrOpen}
          />

          <EditLinkDialog
            target={{
              shortId: analytics.link.shortId,
              originalUrl: analytics.link.originalUrl,
              expiresAt: analytics.link.expiresAt,
            }}
            open={editOpen}
            onOpenChange={setEditOpen}
          />

          <DeleteLinkDialog
            target={{
              shortId: analytics.link.shortId,
              originalUrl: analytics.link.originalUrl,
              clicks: analytics.link.totalClicksAllTime,
            }}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={() => navigate('/my-urls', { replace: true })}
          />
        </>
      ) : null}
    </div>
  );
}
