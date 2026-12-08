export type AnalyticsRange = '24h' | '7d' | '30d' | '90d';
export type BucketGranularity = 'hour' | 'day';
export type DeviceCategory = 'desktop' | 'mobile' | 'tablet' | 'bot';

export interface ClickStreamEvent {
  shortId: string;
  userId?: string;
  timestamp: number;
  country: string;
  referrer: string;
  device: DeviceCategory;
  browser: string;
  os: string;
  isBot: boolean;
  visitorHash: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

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

export interface AnalyticsTimelinePoint {
  bucket: string;
  date: string;
  clicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
}

export interface TrendingLinkItem {
  shortId: string;
  originalUrl: string;
  clicks: number;
  windowClicks: number;
  uniqueClicks: number;
  botClicks: number;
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

export interface OverviewAnalyticsResponse {
  range: AnalyticsRange;
  granularity: BucketGranularity;
  totalUrls: number;
  activeUrls: number;
  totalClicks: number;
  windowClicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
  trending: TrendingLinkItem[];
  clicksTimeline: AnalyticsTimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  pipeline: StreamPipelineMetrics;
  lastUpdated: number;
}

export interface LinkAnalyticsResponse {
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
  clicksTimeline: AnalyticsTimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  pipeline: StreamPipelineMetrics;
  lastUpdated: number;
}
