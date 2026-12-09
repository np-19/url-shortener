import { Types } from 'mongoose';
import { UrlModel } from '../models/url_model.js';
import { UrlAnalyticsBucketModel } from '../models/analytics_bucket_model.js';
import { UserAnalyticsBucketModel } from '../models/user_analytics_bucket_model.js';
import type { BucketGranularity } from '../types/analytics_types.js';

const HOURLY_BUCKET_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days retention for hourly buckets

const toNormalizedObjectId = (id?: string): Types.ObjectId | undefined => {
  if (!id || !Types.ObjectId.isValid(id)) {
    return undefined;
  }
  return new Types.ObjectId(id);
};

// MongoDB $inc uses dot-notation, so keys containing '.' or '$' must be escaped safely
const encodeBucketMapKey = (rawKey: string): string => {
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

    const setOnInsert: Record<string, any> = {};
    if (userObjectId) {
      // Never overwrite ownership on an existing bucket; only set on initial insert
      setOnInsert.userId = userObjectId;
    }

    if (bucket.granularity === 'hour') {
      setOnInsert.expiresAt = new Date(bucket.bucketStart.getTime() + HOURLY_BUCKET_TTL_MS);
    }

    if (Object.keys(setOnInsert).length > 0) {
      updateDoc.$setOnInsert = setOnInsert;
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

  // Coalesce user-level rollup buckets so overview analytics reads <= 30 docs for 30d regardless of link count
  const userRollupMap = new Map<
    string,
    {
      userObjectId: Types.ObjectId;
      granularity: BucketGranularity;
      bucketStart: Date;
      incFields: Record<string, number>;
    }
  >();

  for (const bucket of bucketDeltas.values()) {
    const userObjectId = toNormalizedObjectId(bucket.userId);
    if (!userObjectId) continue;

    const key = `${bucket.granularity}:${userObjectId.toHexString()}:${bucket.bucketStart.getTime()}`;
    let entry = userRollupMap.get(key);
    if (!entry) {
      entry = {
        userObjectId,
        granularity: bucket.granularity,
        bucketStart: bucket.bucketStart,
        incFields: {
          totalClicks: 0,
          humanClicks: 0,
          botClicks: 0,
          uniqueClicks: 0,
        },
      };
      userRollupMap.set(key, entry);
    }

    entry.incFields.totalClicks += bucket.totalClicks;
    entry.incFields.humanClicks += bucket.humanClicks;
    entry.incFields.botClicks += bucket.botClicks;
    entry.incFields.uniqueClicks += bucket.uniqueClicks;

    appendMapIncrements(entry.incFields, 'countries', bucket.countries);
    appendMapIncrements(entry.incFields, 'referrers', bucket.referrers);
    appendMapIncrements(entry.incFields, 'devices', bucket.devices);
    appendMapIncrements(entry.incFields, 'browsers', bucket.browsers);
    appendMapIncrements(entry.incFields, 'os', bucket.os);
    appendMapIncrements(entry.incFields, 'utmSources', bucket.utmSources);
    appendMapIncrements(entry.incFields, 'utmMediums', bucket.utmMediums);
    appendMapIncrements(entry.incFields, 'utmCampaigns', bucket.utmCampaigns);
  }

  const userBucketOps: any[] = [];
  for (const entry of userRollupMap.values()) {
    const updateDoc: Record<string, any> = { $inc: entry.incFields };
    if (entry.granularity === 'hour') {
      updateDoc.$setOnInsert = {
        expiresAt: new Date(entry.bucketStart.getTime() + HOURLY_BUCKET_TTL_MS),
      };
    }
    userBucketOps.push({
      updateOne: {
        filter: {
          granularity: entry.granularity,
          userId: entry.userObjectId,
          bucketStart: entry.bucketStart,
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
  if (userBucketOps.length > 0) {
    writeTasks.push(UserAnalyticsBucketModel.bulkWrite(userBucketOps, { ordered: false }));
  }

  if (writeTasks.length > 0) {
    await Promise.all(writeTasks);
  }

  return {
    mongoBulkCalls: writeTasks.length,
    mongoDocOps: urlOps.length + bucketOps.length + userBucketOps.length,
  };
};

export interface LeanAnalyticsBucket {
  shortId?: string;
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

export const getUserRollupBucketsDB = async (
  userId: string,
  granularity: BucketGranularity,
  startDate: Date,
  endDate: Date
): Promise<LeanAnalyticsBucket[]> => {
  const userObjectId = toNormalizedObjectId(userId);
  if (!userObjectId) {
    return [];
  }

  return UserAnalyticsBucketModel.find({
    granularity,
    userId: userObjectId,
    bucketStart: { $gte: startDate, $lte: endDate },
  })
    .sort({ bucketStart: 1 })
    .lean<LeanAnalyticsBucket[]>();
};

export const getAnalyticsBucketsForShortIdsDB = async (
  shortIds: string[],
  granularity: BucketGranularity,
  startDate: Date,
  endDate: Date
): Promise<LeanAnalyticsBucket[]> => {
  if (shortIds.length === 0) {
    return [];
  }

  return UrlAnalyticsBucketModel.find({
    granularity,
    shortId: { $in: shortIds },
    bucketStart: { $gte: startDate, $lte: endDate },
  })
    .select({ shortId: 1, bucketStart: 1, totalClicks: 1, uniqueClicks: 1, botClicks: 1 })
    .lean<LeanAnalyticsBucket[]>();
};

// Track backfilled users in memory so legacy migration checks run at most once per process per user
const backfilledUsers = new Set<string>();

const buildLegacyBucketOp = (
  shortId: string,
  userObjectId: Types.ObjectId,
  bucketStart: Date,
  count: number
) => ({
  updateOne: {
    filter: { granularity: 'day', shortId, bucketStart },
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

const buildLegacyUserRollupOp = (
  userObjectId: Types.ObjectId,
  bucketStart: Date,
  count: number
) => ({
  updateOne: {
    filter: { granularity: 'day', userId: userObjectId, bucketStart },
    update: {
      $setOnInsert: {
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

/**
 * Idempotently backfills pre-existing legacy `UrlModel.clicksByDate` (or creation-day `clicks`)
 * into both `url_analytics_buckets` and `user_analytics_buckets` using `$setOnInsert`, ensuring
 * existing links show historical data on the dashboard without ever overwriting or double-counting
 * new stream buckets.
 */
export const ensureLegacyClicksBackfilledDB = async (userId: string): Promise<void> => {
  if (backfilledUsers.has(userId)) {
    return;
  }

  const userObjectId = toNormalizedObjectId(userId);
  if (!userObjectId) {
    return;
  }

  // O(1) indexed checks using `{ granularity: 1, userId: 1, bucketStart: 1 }` on both collections
  const [hasUrlBucket, hasUserRollup] = await Promise.all([
    UrlAnalyticsBucketModel.exists({ granularity: 'day', userId: userObjectId }),
    UserAnalyticsBucketModel.exists({ granularity: 'day', userId: userObjectId }),
  ]);
  if (hasUrlBucket && hasUserRollup) {
    backfilledUsers.add(userId);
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

  const urlOps: any[] = [];
  const dailyUserTotals = new Map<number, number>();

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
        if (!hasUrlBucket) {
          urlOps.push(buildLegacyBucketOp(url.shortId, userObjectId, bucketStart, count));
        }
        dailyUserTotals.set(
          bucketStart.getTime(),
          (dailyUserTotals.get(bucketStart.getTime()) ?? 0) + count
        );
      }
    } else if (url.clicks > 0 && url.createdAt) {
      const dayStr = new Date(url.createdAt).toISOString().slice(0, 10);
      const bucketStart = new Date(`${dayStr}T00:00:00.000Z`);
      if (!hasUrlBucket) {
        urlOps.push(buildLegacyBucketOp(url.shortId, userObjectId, bucketStart, url.clicks));
      }
      dailyUserTotals.set(
        bucketStart.getTime(),
        (dailyUserTotals.get(bucketStart.getTime()) ?? 0) + url.clicks
      );
    }
  }

  const userRollupOps: any[] = [];
  if (!hasUserRollup) {
    for (const [ts, count] of dailyUserTotals.entries()) {
      userRollupOps.push(buildLegacyUserRollupOp(userObjectId, new Date(ts), count));
    }
  }

  const writeTasks: Promise<any>[] = [];
  if (urlOps.length > 0) {
    writeTasks.push(UrlAnalyticsBucketModel.bulkWrite(urlOps, { ordered: false }));
  }
  if (userRollupOps.length > 0) {
    writeTasks.push(UserAnalyticsBucketModel.bulkWrite(userRollupOps, { ordered: false }));
  }
  if (writeTasks.length > 0) {
    await Promise.all(writeTasks);
  }

  backfilledUsers.add(userId);
};
