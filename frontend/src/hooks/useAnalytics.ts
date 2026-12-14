import axios from 'axios';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import apiClient from '../services/apiClient';
import { apiErrorSchema } from '../schemas/apiSchemas';

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response) {
    const parsed = apiErrorSchema.safeParse(error.response.data);
    if (parsed.success && (parsed.data.message || parsed.data.error)) {
      return parsed.data.message || parsed.data.error || fallback;
    }
  }
  return error instanceof Error ? error.message : fallback;
};

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d' | 'all';
export type BucketGranularity = 'hour' | 'day';

export interface BreakdownItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
}

export interface AnalyticsBreakdowns {
  countries: BreakdownItem[];
  referrers: BreakdownItem[];
  devices: BreakdownItem[];
  browsers: BreakdownItem[];
  os: BreakdownItem[];
  utmSources: BreakdownItem[];
  utmMediums: BreakdownItem[];
  utmCampaigns: BreakdownItem[];
}

export interface TimelinePoint {
  bucket: string;
  date: string;
  clicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
}

export interface TrendingUrl {
  shortId: string;
  clicks: number;
  windowClicks: number;
  uniqueClicks: number;
  botClicks: number;
  originalUrl: string;
  createdAt: string;
  expiresAt: string;
}

export interface StreamPipelineMetrics {
  mode: 'redis-streams' | 'direct-fallback';
  redisConnected: boolean;
  workerRunning: boolean;
  streamKey: string;
  consumerGroup: string;
  streamLength: number;
  pendingCount: number;
  dlqLength: number;
  eventsEnqueued: number;
  eventsProcessed: number;
  batchesFlushed: number;
  mongoBulkOps: number;
  fallbackDirectWrites: number;
  reclaimedEntries: number;
  writeReductionPct: number;
  lastBatchEvents: number;
  lastBatchOps: number;
  lastFlushAt: number | null;
  flushIntervalMs: number;
  batchSize: number;
}

interface AnalyticsData {
  range: AnalyticsRange;
  granularity: BucketGranularity;
  trending: TrendingUrl[];
  totalUrls: number;
  activeUrls: number;
  totalClicks: number;
  windowClicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
  clicksTimeline: TimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  lastUpdated: number;
}

interface LinkAnalyticsData {
  range: AnalyticsRange;
  granularity: BucketGranularity;
  link: {
    shortId: string;
    originalUrl: string;
    createdAt: string;
    expiresAt: string;
    totalClicksAllTime: number;
  };
  windowClicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
  uniqueRatePct: number;
  humanRatePct: number;
  peakBucket: { label: string; clicks: number } | null;
  clicksTimeline: TimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  lastUpdated: number;
}

export const useAnalytics = (range: AnalyticsRange = '30d') => {
  const query = useQuery<AnalyticsData, Error>({
    queryKey: ['analytics', 'overview', range],
    queryFn: async () => (await apiClient.get('/analytics', { params: { range } })).data as AnalyticsData,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    gcTime: 5 * 60_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: false,
  });

  return {
    analytics: query.data ?? null,
    loading: query.isLoading,
    isRefreshing: query.isFetching && !query.isLoading,
    error: query.error ? extractErrorMessage(query.error, 'Failed to load analytics') : '',
    refresh: query.refetch,
  };
};

export const useLinkAnalytics = (shortId: string | undefined, range: AnalyticsRange = '30d') => {
  const query = useQuery<LinkAnalyticsData, Error>({
    queryKey: ['analytics', 'link', shortId, range],
    enabled: Boolean(shortId),
    queryFn: async () =>
      (await apiClient.get(`/analytics/${encodeURIComponent(shortId!)}`, { params: { range } }))
        .data as LinkAnalyticsData,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    gcTime: 5 * 60_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: false,
  });

  return {
    analytics: query.data ?? null,
    loading: query.isLoading,
    isRefreshing: query.isFetching && !query.isLoading,
    error: query.error ? extractErrorMessage(query.error, 'Failed to load link analytics') : '',
    refresh: query.refetch,
  };
};
