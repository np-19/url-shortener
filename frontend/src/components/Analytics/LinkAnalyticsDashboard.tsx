import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadingBar from '../LoadingBar';
import {
  useFlushAnalyticsStream,
  useLinkAnalytics,
  type AnalyticsRange,
} from '../../hooks/useAnalytics';
import { useCopyToast } from '../../hooks/useCopyToast';
import { useToast } from '../../context/ToastContext';
import urlService from '../../services/urlService';
import { formatBucketTooltipTitle, formatCountryLabel } from '../../utils/analyticsFormatters';
import { formatDate, isExpired, isNeverExpires } from '../../utils/url';
import AnalyticsHeader from './AnalyticsHeader';
import StreamPipelineBar from './StreamPipelineBar';
import AnalyticsStatCard from './AnalyticsStatCard';
import ClicksTimelineChart from './ClicksTimelineChart';
import AnalyticsBreakdownPanels from './AnalyticsBreakdownPanels';

const LinkAnalyticsDashboard = () => {
  const { shortId } = useParams<{ shortId: string }>();
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const { analytics, loading, isRefreshing, error, refresh } = useLinkAnalytics(shortId, range);
  const flushMutation = useFlushAnalyticsStream();
  const { copyText } = useCopyToast();
  const toast = useToast();

  if (loading && !analytics) {
    return <LoadingBar message={`Loading telemetry for /${shortId ?? ''}...`} />;
  }

  if (error && !analytics) {
    return (
      <div className="space-y-4">
        <Link
          to="/analytics"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-600 hover:text-forest-800"
        >
          ← Back to Analytics Overview
        </Link>
        <div className="rounded-2xl border border-apple-200 bg-apple-50 p-5 text-sm font-semibold text-apple-700">
          {error}
        </div>
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const fullShortUrl = urlService.getShortUrl(analytics.link.shortId);
  const expired = isExpired(analytics.link.expiresAt);
  const neverExp = isNeverExpires(analytics.link.expiresAt);

  const handleManualFlush = () => {
    flushMutation.mutate(undefined, {
      onSuccess: (res) => {
        if (res.flushedEvents > 0) {
          toast.success(
            `Flushed ${res.flushedEvents} click event${res.flushedEvents === 1 ? '' : 's'} to MongoDB`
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

  const topCountryFormatted = analytics.topCountry
    ? formatCountryLabel(analytics.topCountry)
    : null;

  return (
    <div className="w-full space-y-5 animate-fadeIn pb-8">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-silver-500">
          <Link
            to="/analytics"
            className="inline-flex items-center gap-1 rounded-lg border border-silver-200 bg-white px-2.5 py-1 text-silver-700 transition-all hover:border-forest-200 hover:bg-forest-50 hover:text-forest-600"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>All Analytics</span>
          </Link>
          <span className="text-silver-300">/</span>
          <Link to="/my-urls" className="hover:text-forest-600 transition-colors">
            My URLs
          </Link>
          <span className="text-silver-300">/</span>
          <span className="font-mono text-forest-600">/{analytics.link.shortId}</span>
        </div>
      </div>

      {/* Header with Range Selector */}
      <AnalyticsHeader
        title={`/${analytics.link.shortId}`}
        subtitle="Dedicated per-link telemetry & audience breakdown"
        lastUpdated={analytics.lastUpdated}
        range={range}
        onRangeChange={setRange}
        onRefresh={() => void refresh()}
        refreshing={isRefreshing}
      />

      {/* Link Identity Hero Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-silver-200 bg-white/90 p-5 backdrop-blur-sm shadow-xs lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                expired
                  ? 'border-apple-200 bg-apple-50 text-apple-600'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${expired ? 'bg-apple-500' : 'bg-emerald-500'}`}
              />
              {expired ? 'Expired' : 'Active Link'}
            </span>

            <span className="text-xs font-medium text-silver-400">
              Created {formatDate(analytics.link.createdAt)}
            </span>

            <span className="text-silver-300">•</span>

            <span className="text-xs font-semibold text-silver-500">
              {neverExp
                ? 'Never Expires'
                : expired
                  ? `Expired ${formatDate(analytics.link.expiresAt)}`
                  : `Expires ${formatDate(analytics.link.expiresAt)}`}
            </span>
          </div>

          <p className="truncate font-mono text-sm font-bold text-forest-600">{fullShortUrl}</p>
          <p
            className="break-all text-xs font-medium text-silver-500 line-clamp-2"
            title={analytics.link.originalUrl}
          >
            Destination: <span className="text-silver-700">{analytics.link.originalUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => copyText(fullShortUrl)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-silver-200 bg-white px-3.5 py-2 text-xs font-bold text-silver-700 transition-all hover:bg-beige-50 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            <span>Copy Link</span>
          </button>

          {!expired && (
            <a
              href={fullShortUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-500 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-all hover:bg-forest-600"
            >
              <span>Test Redirect</span>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
            </a>
          )}
        </div>
      </div>

      {/* Redis Streams Pipeline Bar */}
      <StreamPipelineBar
        pipeline={analytics.pipeline}
        onFlush={handleManualFlush}
        flushing={flushMutation.isPending}
      />

      {/* 4 Per-Link KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsStatCard
          title={`Clicks (${analytics.range.toUpperCase()})`}
          value={analytics.windowClicks.toLocaleString()}
          description={`${analytics.link.totalClicksAllTime.toLocaleString()} all-time clicks`}
          badge={
            analytics.peakBucket
              ? `Peak: ${analytics.peakBucket.clicks}`
              : undefined
          }
          iconBackgroundClassName="border-forest-100 bg-forest-50"
          iconClassName="text-forest-600"
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
              />
            </svg>
          }
        />

        <AnalyticsStatCard
          title="Unique Visitors"
          value={analytics.uniqueClicks.toLocaleString()}
          description={
            analytics.peakBucket
              ? `Peak ${formatBucketTooltipTitle(analytics.peakBucket.label, analytics.granularity)}`
              : 'HyperLogLog deduplicated visitors'
          }
          badge={analytics.humanClicks > 0 ? `${analytics.uniqueRatePct}% unique` : undefined}
          iconBackgroundClassName="border-emerald-100 bg-emerald-50"
          iconClassName="text-emerald-600"
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          }
        />

        <AnalyticsStatCard
          title="Human Clicks"
          value={analytics.humanClicks.toLocaleString()}
          description={`${analytics.botClicks.toLocaleString()} bot / unfurl hits filtered`}
          badge={analytics.windowClicks > 0 ? `${analytics.humanRatePct}% human` : undefined}
          iconBackgroundClassName="border-amber-100 bg-amber-50"
          iconClassName="text-amber-600"
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
          }
        />

        <AnalyticsStatCard
          title="Top Audience Driver"
          value={analytics.topReferrer ?? 'No traffic yet'}
          description={
            topCountryFormatted
              ? `${topCountryFormatted.flag} ${topCountryFormatted.name}`
              : 'Waiting for first click'
          }
          badge={analytics.topDevice ?? undefined}
          iconBackgroundClassName="border-indigo-100 bg-indigo-50"
          iconClassName="text-indigo-600"
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          }
        />
      </div>

      {/* Full-Width Per-Link Timeline */}
      <ClicksTimelineChart
        data={analytics.clicksTimeline}
        granularity={analytics.granularity}
        title={`Link Traffic Timeline (/${analytics.link.shortId})`}
      />

      {/* Per-Link Dimensional Breakdowns */}
      <AnalyticsBreakdownPanels breakdowns={analytics.breakdowns} />
    </div>
  );
};

export default LinkAnalyticsDashboard;
