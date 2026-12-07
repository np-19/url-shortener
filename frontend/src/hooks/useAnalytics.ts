import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../services/apiClient';

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d';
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
  links: number;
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

export interface DistributionItem {
  shortId: string;
  clicks: number;
  uniqueClicks?: number;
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

export interface AnalyticsData {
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
  averageClicks: number;
  topCountry: string | null;
  topReferrer: string | null;
  topDevice: string | null;
  clicksTimeline: TimelinePoint[];
  clicksDistribution: DistributionItem[];
  breakdowns: AnalyticsBreakdowns;
  pipeline: StreamPipelineMetrics;
  lastUpdated: number;
}

export interface LinkAnalyticsData {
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
  topCountry: string | null;
  topReferrer: string | null;
  topDevice: string | null;
  clicksTimeline: TimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  pipeline: StreamPipelineMetrics;
  lastUpdated: number;
}

export interface FlushStreamResponse {
  flushedEvents: number;
  batches: number;
  mongoOps: number;
  pipeline: StreamPipelineMetrics;
}

export const useAnalytics = (range: AnalyticsRange = '30d') => {
  const query = useQuery<AnalyticsData, Error>({
    queryKey: ['analytics', 'overview', range],
    queryFn: async () => {
      const response = await apiClient.get('/analytics', { params: { range } });
      return response.data as AnalyticsData;
    },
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
    error: query.error instanceof Error ? query.error.message : '',
    refresh: query.refetch,
  };
};

export const useLinkAnalytics = (shortId: string | undefined, range: AnalyticsRange = '30d') => {
  const query = useQuery<LinkAnalyticsData, Error>({
    queryKey: ['analytics', 'link', shortId, range],
    enabled: Boolean(shortId),
    queryFn: async () => {
      const response = await apiClient.get(`/analytics/${encodeURIComponent(shortId!)}`, {
        params: { range },
      });
      return response.data as LinkAnalyticsData;
    },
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
    error: query.error instanceof Error ? query.error.message : '',
    refresh: query.refetch,
  };
};

export const useFlushAnalyticsStream = () => {
  const queryClient = useQueryClient();

  return useMutation<FlushStreamResponse, Error>({
    mutationFn: async () => {
      const response = await apiClient.post('/analytics/flush');
      return response.data as FlushStreamResponse;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};
