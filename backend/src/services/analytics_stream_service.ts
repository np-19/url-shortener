import { randomUUID } from 'crypto';
import {
  analyticsBatchSize,
  analyticsClaimIdleMs,
  analyticsConsumerGroup,
  analyticsDlqStreamKey,
  analyticsFlushIntervalMs,
  analyticsStreamKey,
  analyticsStreamMaxLen,
} from '../config/constants.js';
import { connectRedis, getRedisClient, isRedisReady } from '../config/redis.js';
import {
  flushCoalescedAnalyticsDB,
  type CoalescedBucketWrite,
} from '../dao/analytics_dao.js';
import { findUrlsOwnerMapDB } from '../dao/url_dao.js';
import type {
  BucketGranularity,
  ClickStreamEvent,
  DeviceCategory,
  StreamPipelineMetrics,
} from '../types/analytics_types.js';

const PIPELINE_STATS_HASH_KEY = `${analyticsStreamKey}:stats`;
const HLL_DAY_TTL_SECONDS = 48 * 3600; // 48 hours
const HLL_HOUR_TTL_SECONDS = 6 * 3600; // 6 hours
const DLQ_MAX_LEN = 1000;
const RECLAIM_INTERVAL_MS = 30_000;
const VERCEL_OPPORTUNISTIC_FLUSH_MS = 4_000;

const CONSUMER_NAME = `worker-${process.pid}-${randomUUID().slice(0, 8)}`;

let consumerGroupEnsured = false;
let workerTimer: NodeJS.Timeout | null = null;
let isFlushing = false;
let lastReclaimCheckAt = 0;
let lastOpportunisticFlushAt = 0;

// In-memory fallback counters when Redis is unreachable
const localFallbackStats = {
  eventsEnqueued: 0,
  eventsProcessed: 0,
  batchesFlushed: 0,
  mongoBulkOps: 0,
  fallbackDirectWrites: 0,
  reclaimedEntries: 0,
  lastBatchEvents: 0,
  lastBatchOps: 0,
  lastFlushAt: 0,
};

export const truncateToHourUTC = (timestampMs: number): Date => {
  const d = new Date(timestampMs);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), 0, 0, 0));
};

export const truncateToDayUTC = (timestampMs: number): Date => {
  const d = new Date(timestampMs);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

const serializeStreamEvent = (event: ClickStreamEvent): Record<string, string> => {
  const record: Record<string, string> = {
    shortId: event.shortId,
    ts: String(event.timestamp),
    country: event.country,
    referrer: event.referrer,
    device: event.device,
    browser: event.browser,
    os: event.os,
    isBot: event.isBot ? '1' : '0',
    vh: event.visitorHash,
  };
  if (event.userId) record.userId = event.userId;
  if (event.utmSource) record.us = event.utmSource;
  if (event.utmMedium) record.um = event.utmMedium;
  if (event.utmCampaign) record.uc = event.utmCampaign;
  return record;
};

const VALID_DEVICES = new Set<DeviceCategory>(['desktop', 'mobile', 'tablet', 'bot']);

const deserializeStreamEvent = (raw: Record<string, string>): ClickStreamEvent | null => {
  const shortId = raw.shortId?.trim();
  const timestamp = Number(raw.ts);
  if (!shortId || !Number.isFinite(timestamp) || timestamp <= 0) {
    return null;
  }

  const rawDevice = raw.device as DeviceCategory;
  const device: DeviceCategory = VALID_DEVICES.has(rawDevice) ? rawDevice : 'desktop';

  return {
    shortId,
    ...(raw.userId ? { userId: raw.userId } : {}),
    timestamp,
    country: raw.country || 'Unknown',
    referrer: raw.referrer || 'Direct',
    device,
    browser: raw.browser || 'Other',
    os: raw.os || 'Other',
    isBot: raw.isBot === '1',
    visitorHash: raw.vh || 'anon',
    ...(raw.us ? { utmSource: raw.us } : {}),
    ...(raw.um ? { utmMedium: raw.um } : {}),
    ...(raw.uc ? { utmCampaign: raw.uc } : {}),
  };
};

const ensureAnalyticsConsumerGroup = async (): Promise<boolean> => {
  if (!isRedisReady()) {
    await connectRedis();
  }
  if (!isRedisReady()) {
    return false;
  }

  if (consumerGroupEnsured) {
    return true;
  }

  try {
    const redis = getRedisClient();
    await redis.xGroupCreate(analyticsStreamKey, analyticsConsumerGroup, '0', {
      MKSTREAM: true,
    });
    consumerGroupEnsured = true;
    return true;
  } catch (err: any) {
    const msg = String(err?.message ?? '');
    if (msg.includes('BUSYGROUP')) {
      consumerGroupEnsured = true;
      return true;
    }
    console.warn('Failed to initialize Redis Streams consumer group:', msg);
    return false;
  }
};

const incrementMapCounter = (map: Map<string, number>, key: string | undefined, amount = 1): void => {
  if (!key || amount <= 0) return;
  map.set(key, (map.get(key) ?? 0) + amount);
};

const getOrCreateCoalescedBucket = (
  buckets: Map<string, CoalescedBucketWrite>,
  granularity: BucketGranularity,
  shortId: string,
  bucketStart: Date,
  userId?: string
): CoalescedBucketWrite => {
  const key = `${granularity}|${shortId}|${bucketStart.toISOString()}`;
  let existing = buckets.get(key);
  if (!existing) {
    existing = {
      shortId,
      ...(userId ? { userId } : {}),
      granularity,
      bucketStart,
      totalClicks: 0,
      humanClicks: 0,
      botClicks: 0,
      uniqueClicks: 0,
      countries: new Map(),
      referrers: new Map(),
      devices: new Map(),
      browsers: new Map(),
      os: new Map(),
      utmSources: new Map(),
      utmMediums: new Map(),
      utmCampaigns: new Map(),
    };
    buckets.set(key, existing);
  } else if (!existing.userId && userId) {
    existing.userId = userId;
  }
  return existing;
};

/**
 * Evaluates unique visitors across a batch using pipelined Redis HyperLogLog (`PFADD`)
 * in a single round-trip. Falls back to in-batch Set deduplication if Redis is down.
 */
const evaluateBatchUniqueness = async (
  events: ClickStreamEvent[]
): Promise<{ uniqueDayFlags: boolean[]; uniqueHourFlags: boolean[] }> => {
  const uniqueDayFlags = new Array<boolean>(events.length).fill(false);
  const uniqueHourFlags = new Array<boolean>(events.length).fill(false);

  if (isRedisReady()) {
    try {
      const redis = getRedisClient();
      const pipeline = redis.multi();
      const humanIndices: number[] = [];
      const seenTtlKeys = new Set<string>();

      events.forEach((ev, idx) => {
        if (ev.isBot) return;
        humanIndices.push(idx);

        const dayKey = `hll:uv:d:${ev.shortId}:${new Date(ev.timestamp).toISOString().slice(0, 10)}`;
        const hourKey = `hll:uv:h:${ev.shortId}:${new Date(ev.timestamp).toISOString().slice(0, 13)}`;

        pipeline.pfAdd(dayKey, ev.visitorHash);
        if (!seenTtlKeys.has(dayKey)) {
          pipeline.expire(dayKey, HLL_DAY_TTL_SECONDS);
          seenTtlKeys.add(dayKey);
        }

        pipeline.pfAdd(hourKey, ev.visitorHash);
        if (!seenTtlKeys.has(hourKey)) {
          pipeline.expire(hourKey, HLL_HOUR_TTL_SECONDS);
          seenTtlKeys.add(hourKey);
        }
      });

      if (humanIndices.length === 0) {
        return { uniqueDayFlags, uniqueHourFlags };
      }

      // Track exact reply offsets since conditional EXPIRE commands are interleaved
      const replies = await pipeline.exec();
      let cursor = 0;
      const replaySeenTtl = new Set<string>();

      for (const idx of humanIndices) {
        const ev = events[idx];
        const dayKey = `hll:uv:d:${ev.shortId}:${new Date(ev.timestamp).toISOString().slice(0, 10)}`;
        const hourKey = `hll:uv:h:${ev.shortId}:${new Date(ev.timestamp).toISOString().slice(0, 13)}`;

        const dayAdded = Number(replies[cursor++] ?? 0) === 1;
        if (!replaySeenTtl.has(dayKey)) {
          cursor++; // skip EXPIRE reply
          replaySeenTtl.add(dayKey);
        }

        const hourAdded = Number(replies[cursor++] ?? 0) === 1;
        if (!replaySeenTtl.has(hourKey)) {
          cursor++; // skip EXPIRE reply
          replaySeenTtl.add(hourKey);
        }

        uniqueDayFlags[idx] = dayAdded;
        uniqueHourFlags[idx] = hourAdded;
      }

      return { uniqueDayFlags, uniqueHourFlags };
    } catch (err: any) {
      console.warn('HyperLogLog pipeline failed, falling back to batch-level dedup:', err?.message);
    }
  }

  // Fallback when Redis is unavailable: deduplicate within the current batch
  const seenDay = new Set<string>();
  const seenHour = new Set<string>();
  events.forEach((ev, idx) => {
    if (ev.isBot) return;
    const dayToken = `${ev.shortId}|${new Date(ev.timestamp).toISOString().slice(0, 10)}|${ev.visitorHash}`;
    const hourToken = `${ev.shortId}|${new Date(ev.timestamp).toISOString().slice(0, 13)}|${ev.visitorHash}`;
    if (!seenDay.has(dayToken)) {
      seenDay.add(dayToken);
      uniqueDayFlags[idx] = true;
    }
    if (!seenHour.has(hourToken)) {
      seenHour.add(hourToken);
      uniqueHourFlags[idx] = true;
    }
  });

  return { uniqueDayFlags, uniqueHourFlags };
};

/**
 * Coalesces N raw click events in memory into unique `Url` increments and
 * `(granularity, shortId, bucketStart)` rollup documents, executing at most 2 MongoDB `bulkWrite`s.
 */
const coalesceAndPersistEvents = async (
  events: ClickStreamEvent[]
): Promise<{ mongoBulkCalls: number; mongoDocOps: number }> => {
  if (events.length === 0) {
    return { mongoBulkCalls: 0, mongoDocOps: 0 };
  }

  // Resolve any missing userId owners in a single batched DB lookup
  const missingOwnerShortIds = Array.from(
    new Set(events.filter((e) => !e.userId).map((e) => e.shortId))
  );
  const ownerMap =
    missingOwnerShortIds.length > 0
      ? await findUrlsOwnerMapDB(missingOwnerShortIds)
      : new Map<string, string>();

  const { uniqueDayFlags, uniqueHourFlags } = await evaluateBatchUniqueness(events);

  const urlClickDeltas = new Map<string, number>();
  const bucketDeltas = new Map<string, CoalescedBucketWrite>();

  events.forEach((ev, idx) => {
    const resolvedUserId = ev.userId ?? ownerMap.get(ev.shortId);
    urlClickDeltas.set(ev.shortId, (urlClickDeltas.get(ev.shortId) ?? 0) + 1);

    const dayBucket = getOrCreateCoalescedBucket(
      bucketDeltas,
      'day',
      ev.shortId,
      truncateToDayUTC(ev.timestamp),
      resolvedUserId
    );
    const hourBucket = getOrCreateCoalescedBucket(
      bucketDeltas,
      'hour',
      ev.shortId,
      truncateToHourUTC(ev.timestamp),
      resolvedUserId
    );

    const targets: Array<{ bucket: CoalescedBucketWrite; isUnique: boolean }> = [
      { bucket: dayBucket, isUnique: uniqueDayFlags[idx] },
      { bucket: hourBucket, isUnique: uniqueHourFlags[idx] },
    ];

    for (const { bucket, isUnique } of targets) {
      bucket.totalClicks += 1;
      if (ev.isBot) {
        bucket.botClicks += 1;
      } else {
        bucket.humanClicks += 1;
        if (isUnique) {
          bucket.uniqueClicks += 1;
        }
      }

      // Attribute dimensional charts to human clicks when !isBot, while still tracking device='bot' / browser='Bot'
      if (!ev.isBot) {
        incrementMapCounter(bucket.countries, ev.country);
        incrementMapCounter(bucket.referrers, ev.referrer);
        incrementMapCounter(bucket.utmSources, ev.utmSource);
        incrementMapCounter(bucket.utmMediums, ev.utmMedium);
        incrementMapCounter(bucket.utmCampaigns, ev.utmCampaign);
      }
      incrementMapCounter(bucket.devices, ev.device);
      incrementMapCounter(bucket.browsers, ev.browser);
      incrementMapCounter(bucket.os, ev.os);
    }
  });

  return flushCoalescedAnalyticsDB(urlClickDeltas, bucketDeltas);
};

/**
 * Producer entry point called inside `runInBackground()` on `GET /:shortId`.
 * Enqueues a compact event into Redis Streams (`XADD ... MAXLEN ~`), falling back
 * gracefully to direct MongoDB persistence if Redis is unreachable.
 */
export const enqueueClickEvent = async (event: ClickStreamEvent): Promise<void> => {
  if (isRedisReady()) {
    try {
      const redis = getRedisClient();
      const pipeline = redis.multi();
      pipeline.xAdd(analyticsStreamKey, '*', serializeStreamEvent(event), {
        TRIM: {
          strategy: 'MAXLEN',
          strategyModifier: '~',
          threshold: analyticsStreamMaxLen,
        },
      });
      pipeline.hIncrBy(PIPELINE_STATS_HASH_KEY, 'eventsEnqueued', 1);
      await pipeline.exec();

      localFallbackStats.eventsEnqueued += 1;

      // On Vercel serverless (no persistent timer loop), opportunistically drain a batch inside waitUntil
      if (
        process.env.VERCEL === '1' &&
        Date.now() - lastOpportunisticFlushAt >= VERCEL_OPPORTUNISTIC_FLUSH_MS
      ) {
        lastOpportunisticFlushAt = Date.now();
        await flushAnalyticsStreamNow({ maxBatches: 2, includeReclaim: false });
      }
      return;
    } catch (err: any) {
      console.warn('Redis Stream XADD failed, degrading gracefully to direct DB write:', err?.message);
    }
  }

  // Graceful fallback when Redis is down
  localFallbackStats.fallbackDirectWrites += 1;
  localFallbackStats.eventsEnqueued += 1;
  const { mongoDocOps } = await coalesceAndPersistEvents([event]);
  localFallbackStats.eventsProcessed += 1;
  localFallbackStats.batchesFlushed += 1;
  localFallbackStats.mongoBulkOps += mongoDocOps;
  localFallbackStats.lastBatchEvents = 1;
  localFallbackStats.lastBatchOps = mongoDocOps;
  localFallbackStats.lastFlushAt = Date.now();
};

/**
 * Drains pending and new click events from Redis Streams via `XAUTOCLAIM` + `XREADGROUP`,
 * coalesces them in memory into MongoDB `bulkWrite`s, and calls variadic `XACK` strictly
 * AFTER MongoDB persistence succeeds (at-least-once delivery).
 */
export const flushAnalyticsStreamNow = async (options?: {
  maxBatches?: number;
  includeReclaim?: boolean;
}): Promise<{ flushedEvents: number; batches: number; mongoOps: number }> => {
  if (isFlushing) {
    return { flushedEvents: 0, batches: 0, mongoOps: 0 };
  }

  const ready = await ensureAnalyticsConsumerGroup();
  if (!ready || !isRedisReady()) {
    return { flushedEvents: 0, batches: 0, mongoOps: 0 };
  }

  isFlushing = true;
  let totalFlushedEvents = 0;
  let totalBatches = 0;
  let totalMongoOps = 0;

  try {
    const redis = getRedisClient();
    const maxBatches = options?.maxBatches ?? 5;
    const shouldReclaim =
      options?.includeReclaim ?? Date.now() - lastReclaimCheckAt >= RECLAIM_INTERVAL_MS;

    // 1. Crash recovery: reclaim idle unacknowledged PEL entries from dead consumers via XAUTOCLAIM
    if (shouldReclaim) {
      lastReclaimCheckAt = Date.now();
      try {
        const claimed = await redis.xAutoClaim(
          analyticsStreamKey,
          analyticsConsumerGroup,
          CONSUMER_NAME,
          analyticsClaimIdleMs,
          '0-0',
          { COUNT: analyticsBatchSize }
        );

        const validClaimed = (claimed?.messages ?? []).filter(
          (m): m is { id: string; message: Record<string, string> } => m !== null && !!m.id
        );

        if (validClaimed.length > 0) {
          const result = await processRawStreamBatch(validClaimed, true);
          totalFlushedEvents += result.processedEvents;
          totalBatches += 1;
          totalMongoOps += result.mongoDocOps;
        }
      } catch (err: any) {
        console.warn('XAUTOCLAIM check skipped:', err?.message);
      }
    }

    // 2. Drain fresh stream batches using non-blocking XREADGROUP (never blocks the shared cache socket)
    for (let i = 0; i < maxBatches; i++) {
      const response = await redis.xReadGroup(
        analyticsConsumerGroup,
        CONSUMER_NAME,
        [{ key: analyticsStreamKey, id: '>' }],
        { COUNT: analyticsBatchSize }
      );

      const streamEntries = response?.[0]?.messages ?? [];
      if (streamEntries.length === 0) {
        break;
      }

      const result = await processRawStreamBatch(
        streamEntries as Array<{ id: string; message: Record<string, string> }>,
        false
      );
      totalFlushedEvents += result.processedEvents;
      totalBatches += 1;
      totalMongoOps += result.mongoDocOps;

      if (streamEntries.length < analyticsBatchSize) {
        break;
      }
    }
  } catch (err: any) {
    const msg = String(err?.message ?? '');
    if (msg.includes('NOGROUP')) {
      consumerGroupEnsured = false;
    }
    console.error('Analytics stream batch flush error:', msg);
  } finally {
    isFlushing = false;
  }

  return {
    flushedEvents: totalFlushedEvents,
    batches: totalBatches,
    mongoOps: totalMongoOps,
  };
};

const processRawStreamBatch = async (
  rawMessages: Array<{ id: string; message: Record<string, string> }>,
  isReclaimed: boolean
): Promise<{ processedEvents: number; mongoDocOps: number }> => {
  const redis = getRedisClient();
  const validEvents: ClickStreamEvent[] = [];
  const allMessageIds: string[] = [];
  const corruptEntries: Array<{ id: string; raw: Record<string, string> }> = [];

  for (const item of rawMessages) {
    allMessageIds.push(item.id);
    const parsed = deserializeStreamEvent(item.message);
    if (parsed) {
      validEvents.push(parsed);
    } else {
      corruptEntries.push({ id: item.id, raw: item.message });
    }
  }

  // Route unparseable poison messages to capped Dead-Letter Stream so they never block PEL
  if (corruptEntries.length > 0) {
    try {
      const dlqPipe = redis.multi();
      for (const corrupt of corruptEntries) {
        dlqPipe.xAdd(
          analyticsDlqStreamKey,
          '*',
          { originalId: corrupt.id, payload: JSON.stringify(corrupt.raw).slice(0, 500) },
          { TRIM: { strategy: 'MAXLEN', strategyModifier: '~', threshold: DLQ_MAX_LEN } }
        );
      }
      await dlqPipe.exec();
    } catch {
      // Best-effort DLQ write
    }
  }

  // 1. Persist coalesced batch to MongoDB FIRST
  const { mongoDocOps } = await coalesceAndPersistEvents(validEvents);

  // 2. Variadic XACK strictly AFTER MongoDB bulkWrite succeeds (at-least-once guarantee)
  const now = Date.now();
  const ackPipe = redis.multi();
  ackPipe.xAck(analyticsStreamKey, analyticsConsumerGroup, allMessageIds);
  ackPipe.hIncrBy(PIPELINE_STATS_HASH_KEY, 'eventsProcessed', allMessageIds.length);
  ackPipe.hIncrBy(PIPELINE_STATS_HASH_KEY, 'batchesFlushed', 1);
  ackPipe.hIncrBy(PIPELINE_STATS_HASH_KEY, 'mongoBulkOps', mongoDocOps);
  if (isReclaimed) {
    ackPipe.hIncrBy(PIPELINE_STATS_HASH_KEY, 'reclaimedEntries', validEvents.length);
  }
  ackPipe.hSet(PIPELINE_STATS_HASH_KEY, {
    lastFlushAt: String(now),
    lastBatchEvents: String(validEvents.length),
    lastBatchOps: String(mongoDocOps),
  });
  await ackPipe.exec();

  localFallbackStats.eventsProcessed += allMessageIds.length;
  localFallbackStats.batchesFlushed += 1;
  localFallbackStats.mongoBulkOps += mongoDocOps;
  localFallbackStats.lastBatchEvents = validEvents.length;
  localFallbackStats.lastBatchOps = mongoDocOps;
  localFallbackStats.lastFlushAt = now;
  if (isReclaimed) {
    localFallbackStats.reclaimedEntries += validEvents.length;
  }

  return {
    processedEvents: validEvents.length,
    mongoDocOps,
  };
};

export const startAnalyticsStreamWorker = (): void => {
  if (workerTimer || process.env.VERCEL === '1') {
    return;
  }

  void ensureAnalyticsConsumerGroup();

  workerTimer = setInterval(() => {
    void flushAnalyticsStreamNow({ maxBatches: 10 });
  }, analyticsFlushIntervalMs);

  // Allow Node process to exit cleanly if shutdown is requested
  if (typeof workerTimer.unref === 'function') {
    workerTimer.unref();
  }

  console.log(
    `✓ Redis Streams analytics worker started (stream=${analyticsStreamKey}, group=${analyticsConsumerGroup}, interval=${analyticsFlushIntervalMs}ms)`
  );
};

export const stopAnalyticsStreamWorker = async (): Promise<void> => {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
  await flushAnalyticsStreamNow({ maxBatches: 20, includeReclaim: false });
};

/**
 * Computes write reduction % comparing naive per-click writes (3 writes/click across Url + day + hour,
 * or 1 HTTP DB round-trip/click) against actual MongoDB bulkWrite batch operations.
 * We compare `eventsProcessed` raw click events vs `batchesFlushed` bulkWrite flushes
 * (1 flush round-trip instead of N individual `findOneAndUpdate` round-trips).
 */
export const getStreamPipelineMetrics = async (): Promise<StreamPipelineMetrics> => {
  const redisConnected = isRedisReady();
  let pendingCount = 0;
  let dlqLength = 0;

  let eventsEnqueued = localFallbackStats.eventsEnqueued;
  let eventsProcessed = localFallbackStats.eventsProcessed;
  let batchesFlushed = localFallbackStats.batchesFlushed;
  let mongoBulkOps = localFallbackStats.mongoBulkOps;
  let reclaimedEntries = localFallbackStats.reclaimedEntries;
  let lastBatchEvents = localFallbackStats.lastBatchEvents;
  let lastBatchOps = localFallbackStats.lastBatchOps;
  let lastFlushAt: number | null = localFallbackStats.lastFlushAt || null;

  if (redisConnected) {
    try {
      await ensureAnalyticsConsumerGroup();
      const redis = getRedisClient();
      const [dlqLen, statsHash, pendingSummary] = await Promise.all([
        redis.xLen(analyticsDlqStreamKey).catch(() => 0),
        redis.hGetAll(PIPELINE_STATS_HASH_KEY).catch(() => ({} as Record<string, string>)),
        redis.xPending(analyticsStreamKey, analyticsConsumerGroup).catch(() => null),
      ]);

      dlqLength = Number(dlqLen ?? 0);
      pendingCount = Number(pendingSummary?.pending ?? 0);

      if (statsHash && Object.keys(statsHash).length > 0) {
        eventsEnqueued = Number(statsHash.eventsEnqueued ?? eventsEnqueued);
        eventsProcessed = Number(statsHash.eventsProcessed ?? eventsProcessed);
        batchesFlushed = Number(statsHash.batchesFlushed ?? batchesFlushed);
        mongoBulkOps = Number(statsHash.mongoBulkOps ?? mongoBulkOps);
        reclaimedEntries = Number(statsHash.reclaimedEntries ?? reclaimedEntries);
        lastBatchEvents = Number(statsHash.lastBatchEvents ?? lastBatchEvents);
        lastBatchOps = Number(statsHash.lastBatchOps ?? lastBatchOps);
        const parsedLastFlush = Number(statsHash.lastFlushAt ?? 0);
        if (parsedLastFlush > 0) {
          lastFlushAt = parsedLastFlush;
        }
      }
    } catch (err: any) {
      console.warn('Failed to read Redis stream metrics:', err?.message);
    }
  }

  // Unprocessed backlog = enqueued - processed (clamped >= pending PEL entries)
  const effectiveLag = redisConnected
    ? Math.max(0, eventsEnqueued - eventsProcessed, pendingCount)
    : 0;

  // Compare raw click events against actual batch flush DB trips (`batchesFlushed`)
  const writeReductionPct =
    eventsProcessed > 0 && batchesFlushed > 0 && eventsProcessed > batchesFlushed
      ? Math.round(((eventsProcessed - batchesFlushed) / eventsProcessed) * 1000) / 10
      : 0;

  return {
    mode: redisConnected ? 'redis-streams' : 'direct-fallback',
    redisConnected,
    workerRunning: Boolean(workerTimer) || process.env.VERCEL === '1',
    streamKey: analyticsStreamKey,
    consumerGroup: analyticsConsumerGroup,
    streamLength: effectiveLag,
    pendingCount,
    dlqLength,
    eventsEnqueued,
    eventsProcessed,
    batchesFlushed,
    mongoBulkOps,
    fallbackDirectWrites: localFallbackStats.fallbackDirectWrites,
    reclaimedEntries,
    writeReductionPct,
    lastBatchEvents,
    lastBatchOps,
    lastFlushAt,
    flushIntervalMs: analyticsFlushIntervalMs,
    batchSize: analyticsBatchSize,
  };
};
