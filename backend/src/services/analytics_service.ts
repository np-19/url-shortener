import { trendingTopN } from '../config/constants.js';
import {
  decodeBucketMapKey,
  ensureLegacyClicksBackfilledDB,
  getAnalyticsBucketsForShortIdDB,
  getAnalyticsBucketsForUserDB,
  getLinkCreationCountsByBucketDB,
  type LeanAnalyticsBucket,
} from '../dao/analytics_dao.js';
import {
  findUrlByShortIdDB,
  getAnalyticsStatsDB,
  getTopUrlsByUserIdDB,
} from '../dao/url_dao.js';
import type {
  AnalyticsBreakdowns,
  AnalyticsRange,
  AnalyticsTimelinePoint,
  BreakdownItem,
  BucketGranularity,
  LinkAnalyticsResponse,
  OverviewAnalyticsResponse,
  TrendingLinkItem,
} from '../types/analytics_types.js';
import { ExpressError } from '../utils/expressError.js';
import {
  getStreamPipelineMetrics,
  truncateToDayUTC,
  truncateToHourUTC,
} from './analytics_stream_service.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const parseAnalyticsRange = (raw?: unknown): AnalyticsRange => {
  if (raw === '24h' || raw === '7d' || raw === '30d' || raw === '90d') {
    return raw;
  }
  return '30d';
};

interface RangeWindowConfig {
  range: AnalyticsRange;
  granularity: BucketGranularity;
  stepMs: number;
  bucketCount: number;
  startDate: Date;
  endDate: Date;
}

const computeRangeWindow = (range: AnalyticsRange): RangeWindowConfig => {
  const now = Date.now();
  if (range === '24h') {
    const endHour = truncateToHourUTC(now);
    const startHour = new Date(endHour.getTime() - 23 * HOUR_MS);
    return {
      range,
      granularity: 'hour',
      stepMs: HOUR_MS,
      bucketCount: 24,
      startDate: startHour,
      endDate: new Date(endHour.getTime() + HOUR_MS - 1),
    };
  }

  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  const endDay = truncateToDayUTC(now);
  const startDay = new Date(endDay.getTime() - (days - 1) * DAY_MS);

  return {
    range,
    granularity: 'day',
    stepMs: DAY_MS,
    bucketCount: days,
    startDate: startDay,
    endDate: new Date(endDay.getTime() + DAY_MS - 1),
  };
};

const readRawCounterObject = (
  field?: Record<string, number> | Map<string, number>
): Record<string, number> => {
  if (!field) return {};
  if (field instanceof Map) {
    return Object.fromEntries(field);
  }
  return field;
};

const mergeCounterMap = (
  target: Map<string, number>,
  source?: Record<string, number> | Map<string, number>
): void => {
  const obj = readRawCounterObject(source);
  for (const [encodedKey, rawVal] of Object.entries(obj)) {
    const count = Number(rawVal ?? 0);
    if (count <= 0) continue;
    const key = decodeBucketMapKey(encodedKey);
    target.set(key, (target.get(key) ?? 0) + count);
  }
};

const formatBreakdownList = (
  counterMap: Map<string, number>,
  limit = 10,
  labelFormatter?: (key: string) => string
): BreakdownItem[] => {
  let total = 0;
  for (const val of counterMap.values()) {
    total += val;
  }
  if (total === 0) {
    return [];
  }

  return Array.from(counterMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => ({
      key,
      label: labelFormatter ? labelFormatter(key) : key,
      count,
      percentage: Math.round((count / total) * 1000) / 10,
    }));
};

const formatDeviceLabel = (key: string): string => {
  switch (key) {
    case 'desktop':
      return 'Desktop';
    case 'mobile':
      return 'Mobile';
    case 'tablet':
      return 'Tablet';
    case 'bot':
      return 'Bot / Preview';
    default:
      return key;
  }
};

const aggregateBuckets = (
  buckets: LeanAnalyticsBucket[],
  windowCfg: RangeWindowConfig,
  linkCreationMap?: Map<string, number>
): {
  windowClicks: number;
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
  timeline: AnalyticsTimelinePoint[];
  breakdowns: AnalyticsBreakdowns;
  perShortIdWindow: Map<string, { clicks: number; uniqueClicks: number; botClicks: number }>;
} => {
  const timelineMap = new Map<
    string,
    { clicks: number; humanClicks: number; uniqueClicks: number; botClicks: number; links: number }
  >();

  // Pre-seed zero-filled continuous time axis
  for (let i = 0; i < windowCfg.bucketCount; i++) {
    const bucketDate = new Date(windowCfg.startDate.getTime() + i * windowCfg.stepMs);
    const iso = bucketDate.toISOString();
    timelineMap.set(iso, {
      clicks: 0,
      humanClicks: 0,
      uniqueClicks: 0,
      botClicks: 0,
      links: linkCreationMap?.get(iso) ?? 0,
    });
  }

  let windowClicks = 0;
  let humanClicks = 0;
  let uniqueClicks = 0;
  let botClicks = 0;

  const countriesMap = new Map<string, number>();
  const referrersMap = new Map<string, number>();
  const devicesMap = new Map<string, number>();
  const browsersMap = new Map<string, number>();
  const osMap = new Map<string, number>();
  const utmSourcesMap = new Map<string, number>();
  const utmMediumsMap = new Map<string, number>();
  const utmCampaignsMap = new Map<string, number>();

  const perShortIdWindow = new Map<
    string,
    { clicks: number; uniqueClicks: number; botClicks: number }
  >();

  for (const b of buckets) {
    const iso = new Date(b.bucketStart).toISOString();
    const tTotal = Number(b.totalClicks ?? 0);
    const tHuman = Number(b.humanClicks ?? 0);
    const tUnique = Number(b.uniqueClicks ?? 0);
    const tBot = Number(b.botClicks ?? 0);

    windowClicks += tTotal;
    humanClicks += tHuman;
    uniqueClicks += tUnique;
    botClicks += tBot;

    const slot = timelineMap.get(iso);
    if (slot) {
      slot.clicks += tTotal;
      slot.humanClicks += tHuman;
      slot.uniqueClicks += tUnique;
      slot.botClicks += tBot;
    }

    const linkStat = perShortIdWindow.get(b.shortId) ?? {
      clicks: 0,
      uniqueClicks: 0,
      botClicks: 0,
    };
    linkStat.clicks += tTotal;
    linkStat.uniqueClicks += tUnique;
    linkStat.botClicks += tBot;
    perShortIdWindow.set(b.shortId, linkStat);

    mergeCounterMap(countriesMap, b.countries);
    mergeCounterMap(referrersMap, b.referrers);
    mergeCounterMap(devicesMap, b.devices);
    mergeCounterMap(browsersMap, b.browsers);
    mergeCounterMap(osMap, b.os);
    mergeCounterMap(utmSourcesMap, b.utmSources);
    mergeCounterMap(utmMediumsMap, b.utmMediums);
    mergeCounterMap(utmCampaignsMap, b.utmCampaigns);
  }

  const timeline: AnalyticsTimelinePoint[] = Array.from(timelineMap.entries()).map(
    ([iso, data]) => ({
      bucket: iso,
      date: windowCfg.granularity === 'day' ? iso.slice(0, 10) : iso,
      clicks: data.clicks,
      humanClicks: data.humanClicks,
      uniqueClicks: data.uniqueClicks,
      botClicks: data.botClicks,
      links: data.links,
    })
  );

  const breakdowns: AnalyticsBreakdowns = {
    countries: formatBreakdownList(countriesMap, 10),
    referrers: formatBreakdownList(referrersMap, 10),
    devices: formatBreakdownList(devicesMap, 6, formatDeviceLabel),
    browsers: formatBreakdownList(browsersMap, 8),
    os: formatBreakdownList(osMap, 8),
    utmSources: formatBreakdownList(utmSourcesMap, 8),
    utmMediums: formatBreakdownList(utmMediumsMap, 8),
    utmCampaigns: formatBreakdownList(utmCampaignsMap, 8),
  };

  return {
    windowClicks,
    humanClicks,
    uniqueClicks,
    botClicks,
    timeline,
    breakdowns,
    perShortIdWindow,
  };
};

export const getOverviewAnalytics = async (
  userId: string,
  range: AnalyticsRange = '30d'
): Promise<OverviewAnalyticsResponse> => {
  await ensureLegacyClicksBackfilledDB(userId);

  const windowCfg = computeRangeWindow(range);

  const [urlOverview, topUrls, buckets, linkCreationMap, pipeline] = await Promise.all([
    getAnalyticsStatsDB(userId),
    getTopUrlsByUserIdDB(userId, Math.max(trendingTopN, 10)),
    getAnalyticsBucketsForUserDB(
      userId,
      windowCfg.granularity,
      windowCfg.startDate,
      windowCfg.endDate
    ),
    getLinkCreationCountsByBucketDB(
      userId,
      windowCfg.granularity,
      windowCfg.startDate,
      windowCfg.endDate
    ),
    getStreamPipelineMetrics(),
  ]);

  const aggregated = aggregateBuckets(buckets, windowCfg, linkCreationMap);

  const averageClicks =
    urlOverview.totalUrls > 0
      ? Math.round((urlOverview.totalClicks / urlOverview.totalUrls) * 10) / 10
      : 0;

  const trending: TrendingLinkItem[] = topUrls.slice(0, trendingTopN).map((u) => {
    const win = aggregated.perShortIdWindow.get(u.shortId);
    return {
      shortId: u.shortId,
      originalUrl: u.originalUrl,
      clicks: u.clicks,
      windowClicks: win?.clicks ?? 0,
      uniqueClicks: win?.uniqueClicks ?? 0,
      botClicks: win?.botClicks ?? 0,
      createdAt: new Date(u.createdAt).toISOString(),
      expiresAt: new Date(u.expiresAt).toISOString(),
    };
  });

  const clicksDistribution = topUrls.slice(0, 10).map((u) => {
    const win = aggregated.perShortIdWindow.get(u.shortId);
    return {
      shortId: u.shortId,
      clicks: u.clicks,
      uniqueClicks: win?.uniqueClicks ?? 0,
    };
  });

  return {
    range,
    granularity: windowCfg.granularity,
    totalUrls: urlOverview.totalUrls,
    activeUrls: urlOverview.activeUrls,
    totalClicks: urlOverview.totalClicks,
    windowClicks: aggregated.windowClicks,
    humanClicks: aggregated.humanClicks,
    uniqueClicks: aggregated.uniqueClicks,
    botClicks: aggregated.botClicks,
    averageClicks,
    topCountry: aggregated.breakdowns.countries[0]?.key ?? null,
    topReferrer: aggregated.breakdowns.referrers[0]?.label ?? null,
    topDevice: aggregated.breakdowns.devices[0]?.label ?? null,
    trending,
    clicksTimeline: aggregated.timeline,
    clicksDistribution,
    breakdowns: aggregated.breakdowns,
    pipeline,
    lastUpdated: Date.now(),
  };
};

export const getLinkAnalytics = async (
  userId: string,
  shortId: string,
  range: AnalyticsRange = '30d'
): Promise<LinkAnalyticsResponse> => {
  const urlDoc = await findUrlByShortIdDB(shortId);
  if (!urlDoc) {
    throw new ExpressError('Short URL not found', 404);
  }

  if (!urlDoc.userId || String(urlDoc.userId) !== String(userId)) {
    throw new ExpressError('You do not have permission to view analytics for this URL', 403);
  }

  await ensureLegacyClicksBackfilledDB(userId);

  const windowCfg = computeRangeWindow(range);

  const [buckets, pipeline] = await Promise.all([
    getAnalyticsBucketsForShortIdDB(
      shortId,
      windowCfg.granularity,
      windowCfg.startDate,
      windowCfg.endDate
    ),
    getStreamPipelineMetrics(),
  ]);

  const aggregated = aggregateBuckets(buckets, windowCfg);

  let peakBucket: { label: string; clicks: number } | null = null;
  for (const pt of aggregated.timeline) {
    if (pt.clicks > 0 && (!peakBucket || pt.clicks > peakBucket.clicks)) {
      peakBucket = { label: pt.bucket, clicks: pt.clicks };
    }
  }

  const uniqueRatePct =
    aggregated.humanClicks > 0
      ? Math.min(100, Math.round((aggregated.uniqueClicks / aggregated.humanClicks) * 1000) / 10)
      : 0;
  const humanRatePct =
    aggregated.windowClicks > 0
      ? Math.round((aggregated.humanClicks / aggregated.windowClicks) * 1000) / 10
      : 0;

  return {
    range,
    granularity: windowCfg.granularity,
    link: {
      shortId: urlDoc.shortId,
      originalUrl: urlDoc.originalUrl,
      createdAt: new Date(urlDoc.createdAt).toISOString(),
      expiresAt: new Date(urlDoc.expiresAt).toISOString(),
      totalClicksAllTime: urlDoc.clicks,
    },
    windowClicks: aggregated.windowClicks,
    humanClicks: aggregated.humanClicks,
    uniqueClicks: aggregated.uniqueClicks,
    botClicks: aggregated.botClicks,
    uniqueRatePct,
    humanRatePct,
    peakBucket,
    topCountry: aggregated.breakdowns.countries[0]?.key ?? null,
    topReferrer: aggregated.breakdowns.referrers[0]?.label ?? null,
    topDevice: aggregated.breakdowns.devices[0]?.label ?? null,
    clicksTimeline: aggregated.timeline,
    breakdowns: aggregated.breakdowns,
    pipeline,
    lastUpdated: Date.now(),
  };
};
