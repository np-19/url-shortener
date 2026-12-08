import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Plus } from 'lucide-react';
import { useAnalytics, type AnalyticsRange } from '../hooks/useAnalytics';
import { EnvironmentDonutPanel } from '../components/analytics/EnvironmentDonutPanel';
import { GeoMapPanel } from '../components/analytics/GeoMapPanel';
import { KpiStrip, type KpiCell } from '../components/analytics/KpiStrip';
import { RangeRefreshBar } from '../components/analytics/RangeRefreshBar';
import { SourcesPanel } from '../components/analytics/SourcesPanel';
import { TopLinksTable } from '../components/analytics/TopLinksTable';
import { TrafficQualityPanel } from '../components/analytics/TrafficQualityPanel';
import { TrafficTimelineChart } from '../components/analytics/TrafficTimelineChart';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { QrCodeDialog, type QrTarget } from '../components/ui/QrCodeDialog';
import { Skeleton } from '../components/ui/Skeleton';

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [qrTarget, setQrTarget] = useState<QrTarget | null>(null);
  const { analytics, loading, isRefreshing, error, refresh } = useAnalytics(range);

  const kpis: KpiCell[] = analytics
    ? [
        {
          label: 'Human clicks',
          value: analytics.humanClicks.toLocaleString(),
          subtext: `${analytics.windowClicks.toLocaleString()} total in range`,
          progressPct:
            analytics.windowClicks > 0
              ? Math.round((analytics.humanClicks / analytics.windowClicks) * 100)
              : 0,
        },
        {
          label: 'Unique visitors',
          value: analytics.uniqueClicks.toLocaleString(),
          subtext: 'Estimated unique people',
          accent: true,
          progressPct:
            analytics.humanClicks > 0
              ? Math.round((analytics.uniqueClicks / analytics.humanClicks) * 100)
              : 0,
        },
        {
          label: 'Bot previews',
          value: analytics.botClicks.toLocaleString(),
          subtext: 'Automated previews & crawlers',
        },
        {
          label: 'Active links',
          value: analytics.activeUrls.toLocaleString(),
          subtext: `${analytics.totalUrls.toLocaleString()} total created`,
          progressPct:
            analytics.totalUrls > 0
              ? Math.round((analytics.activeUrls / analytics.totalUrls) * 100)
              : 0,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#767268]">
            Workspace Insights
          </div>
          <h1 className="font-editorial mt-1 text-[30px] font-medium leading-tight tracking-[-0.02em] text-[#151614]">
            Analytics
          </h1>
          <p className="mt-0.5 text-xs text-[#767268]">
            Audience reach, geographic distribution, traffic sources, and top-performing links.
          </p>
        </div>

        <RangeRefreshBar
          range={range}
          onRangeChange={setRange}
          isRefreshing={isRefreshing}
          onRefresh={() => void refresh()}
        />
      </div>

      {error && (
        <div className="rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Skeleton className="h-80 w-full lg:col-span-8" />
            <Skeleton className="h-80 w-full lg:col-span-4" />
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      ) : !analytics || analytics.totalUrls === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-4 w-4" />}
          title="No analytics data yet"
          description="Create your first short link to start collecting real-time click insights."
          action={
            <Button variant="primary" size="sm" onClick={() => navigate('/')}>
              <Plus className="h-3.5 w-3.5" />
              Shorten a link
            </Button>
          }
        />
      ) : (
        <>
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

          {/* Row 4: Top Performing Links */}
          <TopLinksTable links={analytics.trending} onOpenQr={setQrTarget} />
        </>
      )}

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
