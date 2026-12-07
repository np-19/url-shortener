import { useState } from 'react';
import LoadingBar from '../LoadingBar';
import {
  useAnalytics,
  useFlushAnalyticsStream,
  type AnalyticsRange,
} from '../../hooks/useAnalytics';
import { useCopyToast } from '../../hooks/useCopyToast';
import { useToast } from '../../context/ToastContext';
import urlService from '../../services/urlService';
import UrlListEmptyState from '../UrlList/UrlListEmptyState';
import AnalyticsHeader from './AnalyticsHeader';
import StreamPipelineBar from './StreamPipelineBar';
import AnalyticsStatsGrid from './AnalyticsStatsGrid';
import ClicksTimelineChart from './ClicksTimelineChart';
import ClicksBarChart from './ClicksBarChart';
import AnalyticsBreakdownPanels from './AnalyticsBreakdownPanels';
import AnalyticsTrendingPanel from './AnalyticsTrendingPanel';

const AnalyticsDashboard = () => {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const { analytics, loading, isRefreshing, error, refresh } = useAnalytics(range);
  const flushMutation = useFlushAnalyticsStream();
  const { copyText } = useCopyToast();
  const toast = useToast();

  if (loading && !analytics) {
    return <LoadingBar message="Loading analytics..." />;
  }

  if (error && !analytics) {
    return (
      <div className="rounded-xl border border-apple-200 bg-apple-50 px-4 py-3 text-sm font-semibold text-apple-700">
        {error}
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  if (analytics.totalUrls === 0) {
    return (
      <UrlListEmptyState
        title="No URLs yet"
        description="Get started by creating your first shortened URL on the home page."
        showButton={true}
      />
    );
  }

  const copyShortUrl = (shortId: string) => copyText(urlService.getShortUrl(shortId));

  const handleManualFlush = () => {
    flushMutation.mutate(undefined, {
      onSuccess: (res) => {
        if (res.flushedEvents > 0) {
          toast.success(
            `Flushed ${res.flushedEvents} click event${res.flushedEvents === 1 ? '' : 's'} in ${res.batches} batch${res.batches === 1 ? '' : 'es'}`
          );
        } else {
          toast.info('Stream is already caught up — 0 pending events');
        }
      },
      onError: (err) => {
        toast.error(err.message || 'Failed to flush stream');
      },
    });
  };

  return (
    <div className="w-full space-y-5 animate-fadeIn pb-8">
      <AnalyticsHeader
        title="Analytics Overview"
        subtitle="Account-wide traffic, unique visitors & stream telemetry"
        lastUpdated={analytics.lastUpdated}
        range={range}
        onRangeChange={setRange}
        onRefresh={() => void refresh()}
        refreshing={isRefreshing}
      />

      {/* Redis Streams Pipeline Telemetry Strip */}
      <StreamPipelineBar
        pipeline={analytics.pipeline}
        onFlush={handleManualFlush}
        flushing={flushMutation.isPending}
      />

      {/* 4-Card KPI Summary */}
      <AnalyticsStatsGrid analytics={analytics} />

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ClicksTimelineChart
            data={analytics.clicksTimeline}
            granularity={analytics.granularity}
          />
        </div>
        <div className="lg:col-span-1">
          <ClicksBarChart data={analytics.clicksDistribution} />
        </div>
      </div>

      {/* Audience, Referrers/UTMs & Environment Breakdowns */}
      <AnalyticsBreakdownPanels breakdowns={analytics.breakdowns} />

      {/* Top Performing Links Leaderboard with Per-Link Drilldown */}
      <AnalyticsTrendingPanel trending={analytics.trending} onCopy={copyShortUrl} />
    </div>
  );
};

export default AnalyticsDashboard;
