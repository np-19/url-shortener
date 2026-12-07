import { Types } from 'mongoose';
import { UrlModel } from '../models/url_model.js';
import { UrlAnalyticsBucketModel } from '../models/analytics_bucket_model.js';
import type { BucketGranularity } from '../types/analytics_types.js';

const HOURLY_BUCKET_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days retention for hourly buckets

const toNormalizedObjectId = (id?: string): Types.ObjectId | undefined => {
  if (!id || !Types.ObjectId.isValid(id)) {
    return undefined;
  }
  return new Types.ObjectId(id);
};

// MongoDB $inc uses dot-notation, so keys containing '.' or '$' must be escaped safely
export const encodeBucketMapKey = (rawKey: string): string => {
  return rawKey
    .replace(/%/g, '%25')
    .replace(/\./g, '%2E')
    .replace(/\$/g, '%24');
};

export const decodeBucketMapKey = (encodedKey: string): string => {
  return encodedKey
    .replace(/%24/g, '$')
    .replace(/%2E/g, '.')
    .replace(/%25/g, '%');
};

export interface CoalescedBucketWrite {
  shortId: string;
  userId?: string;
  granularity: BucketGranularity;
  bucketStart: Date;
  totalClicks: number;
  humanClicks: number;
  botClicks: number;
  uniqueClicks: number;
  countries: Map<string, number>;
  referrers: Map<string, number>;
  devices: Map<string, number>;
  browsers: Map<string, number>;
  os: Map<string, number>;
  utmSources: Map<string, number>;
  utmMediums: Map<string, number>;
  utmCampaigns: Map<string, number>;
}

const appendMapIncrements = (
  incTarget: Record<string, number>,
  fieldPrefix: string,
  counters: Map<string, number>
): void => {
  for (const [rawKey, delta] of counters.entries()) {
    if (!rawKey || delta <= 0) continue;
    const safeKey = encodeBucketMapKey(rawKey);
    incTarget[`${fieldPrefix}.${safeKey}`] = (incTarget[`${fieldPrefix}.${safeKey}`] ?? 0) + delta;
  }
};

export const flushCoalescedAnalyticsDB = async (
  urlClickDeltas: Map<string, number>,
  bucketDeltas: Map<string, CoalescedBucketWrite>
): Promise<{ mongoBulkCalls: number; mongoDocOps: number }> => {
  const urlOps: any[] = [];
  for (const [shortId, delta] of urlClickDeltas.entries()) {
    if (delta <= 0) continue;
    urlOps.push({
      updateOne: {
        filter: { shortId },
        update: { $inc: { clicks: delta } },
      },
    });
  }

  const bucketOps: any[] = [];
  for (const bucket of bucketDeltas.values()) {
    const incFields: Record<string, number> = {
      totalClicks: bucket.totalClicks,
      humanClicks: bucket.humanClicks,
      botClicks: bucket.botClicks,
      uniqueClicks: bucket.uniqueClicks,
    };

    appendMapIncrements(incFields, 'countries', bucket.countries);
    appendMapIncrements(incFields, 'referrers', bucket.referrers);
    appendMapIncrements(incFields, 'devices', bucket.devices);
    appendMapIncrements(incFields, 'browsers', bucket.browsers);
    appendMapIncrements(incFields, 'os', bucket.os);
    appendMapIncrements(incFields, 'utmSources', bucket.utmSources);
    appendMapIncrements(incFields, 'utmMediums', bucket.utmMediums);
    appendMapIncrements(incFields, 'utmCampaigns', bucket.utmCampaigns);

    const userObjectId = toNormalizedObjectId(bucket.userId);
    const updateDoc: Record<string, any> = {
      $inc: incFields,
    };

    if (userObjectId) {
      updateDoc.$set = { userId: userObjectId };
    }

    if (bucket.granularity === 'hour') {
      updateDoc.$setOnInsert = {
        expiresAt: new Date(bucket.bucketStart.getTime() + HOURLY_BUCKET_TTL_MS),
      };
    }

    bucketOps.push({
      updateOne: {
        filter: {
          granularity: bucket.granularity,
          shortId: bucket.shortId,
          bucketStart: bucket.bucketStart,
        },
        update: updateDoc,
        upsert: true,
      },
    });
  }

  const writeTasks: Promise<any>[] = [];
  if (urlOps.length > 0) {
    writeTasks.push(UrlModel.bulkWrite(urlOps, { ordered: false }));
  }
  if (bucketOps.length > 0) {
    writeTasks.push(UrlAnalyticsBucketModel.bulkWrite(bucketOps, { ordered: false }));
  }

  if (writeTasks.length > 0) {
    await Promise.all(writeTasks);
  }

  return {
    mongoBulkCalls: writeTasks.length,
    mongoDocOps: urlOps.length + bucketOps.length,
  };
};

export interface LeanAnalyticsBucket {
  shortId: string;
  userId?: Types.ObjectId | string;
  granularity: BucketGranularity;
  bucketStart: Date;
  totalClicks: number;
  humanClicks: number;
  botClicks: number;
  uniqueClicks: number;
  countries?: Record<string, number> | Map<string, number>;
  referrers?: Record<string, number> | Map<string, number>;
  devices?: Record<string, number> | Map<string, number>;
  browsers?: Record<string, number> | Map<string, number>;
  os?: Record<string, number> | Map<string, number>;
  utmSources?: Record<string, number> | Map<string, number>;
  utmMediums?: Record<string, number> | Map<string, number>;
  utmCampaigns?: Record<string, number> | Map<string, number>;
}

export const getAnalyticsBucketsForUserDB = async (
  userId: string,
  granularity: BucketGranularity,
  startDate: Date,
  endDate: Date
): Promise<LeanAnalyticsBucket[]> => {
  const userObjectId = toNormalizedObjectId(userId);
  if (!userObjectId) {
    return [];
  }

  return UrlAnalyticsBucketModel.find({
    granularity,
    userId: userObjectId,
    bucketStart: { $gte: startDate, $lte: endDate },
  })
    .sort({ bucketStart: 1 })
    .lean<LeanAnalyticsBucket[]>();
};

export const getAnalyticsBucketsForShortIdDB = async (
  shortId: string,
  granularity: BucketGranularity,
  startDate: Date,
  endDate: Date
): Promise<LeanAnalyticsBucket[]> => {
  return UrlAnalyticsBucketModel.find({
    granularity,
    shortId,
    bucketStart: { $gte: startDate, $lte: endDate },
  })
    .sort({ bucketStart: 1 })
    .lean<LeanAnalyticsBucket[]>();
};

export const getLinkCreationCountsByBucketDB = async (
  userId: string,
  granularity: BucketGranularity,
  startDate: Date,
  endDate: Date
): Promise<Map<string, number>> => {
  const userObjectId = toNormalizedObjectId(userId);
  if (!userObjectId) {
    return new Map();
  }

  const format = granularity === 'hour' ? '%Y-%m-%dT%H:00:00.000Z' : '%Y-%m-%dT00:00:00.000Z';
  const rows = await UrlModel.aggregate<{ _id: string; count: number }>([
    {
      $match: {
        userId: userObjectId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format,
            date: '$createdAt',
            timezone: 'UTC',
          },
        },
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(row._id, row.count);
  }
  return map;
};

// Track backfilled users in memory so legacy migration checks run at most once per process per user
const backfilledUsers = new Set<string>();

/**
 * Idempotently backfills pre-existing legacy `UrlModel.clicksByDate` (or creation-day `clicks`)
 * into `url_analytics_buckets` using `$setOnInsert`, ensuring existing links show historical data
 * on the redesigned dashboard without ever overwriting or double-counting new stream buckets.
 */
export const ensureLegacyClicksBackfilledDB = async (userId: string): Promise<void> => {
  if (backfilledUsers.has(userId)) {
    return;
  }

  const userObjectId = toNormalizedObjectId(userId);
  if (!userObjectId) {
    return;
  }

  const legacyUrls = await UrlModel.find({
    userId: userObjectId,
    clicks: { $gt: 0 },
  })
    .select({ shortId: 1, userId: 1, clicks: 1, createdAt: 1, clicksByDate: 1 })
    .lean<
      Array<{
        shortId: string;
        userId?: Types.ObjectId;
        clicks: number;
        createdAt: Date;
        clicksByDate?: Record<string, number> | Map<string, number>;
      }>
    >();

  const ops: any[] = [];

  for (const url of legacyUrls) {
    const rawMap =
      url.clicksByDate instanceof Map
        ? Object.fromEntries(url.clicksByDate)
        : url.clicksByDate ?? {};
    const entries = Object.entries(rawMap).filter(([, count]) => Number(count) > 0);

    if (entries.length > 0) {
      for (const [dayStr, rawCount] of entries) {
        const count = Number(rawCount);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dayStr) || count <= 0) continue;
        const bucketStart = new Date(`${dayStr}T00:00:00.000Z`);
        if (Number.isNaN(bucketStart.getTime())) continue;

        ops.push({
          updateOne: {
            filter: {
              granularity: 'day',
              shortId: url.shortId,
              bucketStart,
            },
            update: {
              $setOnInsert: {
                userId: userObjectId,
                totalClicks: count,
                humanClicks: count,
                botClicks: 0,
                uniqueClicks: count,
                countries: { Unknown: count },
                referrers: { Direct: count },
                devices: { desktop: count },
                browsers: { Other: count },
                os: { Other: count },
              },
            },
            upsert: true,
          },
        });
      }
    } else if (url.clicks > 0 && url.createdAt) {
      const dayStr = new Date(url.createdAt).toISOString().slice(0, 10);
      const bucketStart = new Date(`${dayStr}T00:00:00.000Z`);
      ops.push({
        updateOne: {
          filter: {
            granularity: 'day',
            shortId: url.shortId,
            bucketStart,
          },
          update: {
            $setOnInsert: {
              userId: userObjectId,
              totalClicks: url.clicks,
              humanClicks: url.clicks,
              botClicks: 0,
              uniqueClicks: url.clicks,
              countries: { Unknown: url.clicks },
              referrers: { Direct: url.clicks },
              devices: { desktop: url.clicks },
              browsers: { Other: url.clicks },
              os: { Other: url.clicks },
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (ops.length > 0) {
    await UrlAnalyticsBucketModel.bulkWrite(ops, { ordered: false });
  }

  backfilledUsers.add(userId);
};
