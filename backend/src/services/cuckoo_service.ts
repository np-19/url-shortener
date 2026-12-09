import { randomUUID } from "crypto";
import { getRedisClient, isRedisReady } from "../config/redis.js";
import {
  cuckooBucketSize,
  cuckooCapacity,
  cuckooExpansion,
  cuckooFilterKey,
  cuckooMaxIterations,
  cuckooRebuildIntervalMs,
} from "../config/constants.js";
import { UrlModel } from "../models/url_model.js";
import { runInBackground } from "../utils/background.js";

const META_KEY = `${cuckooFilterKey}:meta`;
const HYDRATE_LOCK_KEY = `${cuckooFilterKey}:hydrate_lock`;
const REBUILD_LOCK_KEY = `${cuckooFilterKey}:rebuild_lock`;
const HYDRATE_LOCK_TTL_MS = 30_000;
const REBUILD_LOCK_TTL_MS = 120_000;
const TEMP_KEY_SAFETY_TTL_SEC = 300;
const HYDRATE_BATCH_SIZE = 500;
const RETRY_COOLDOWN_MS = 60_000;

// Atomic 1-RTT check: distinguishes "filter missing (Redis flushed)" (-1) from "absent" (0) and "maybe present" (1)
const SAFE_CF_EXISTS_LUA = `
if redis.call('EXISTS', KEYS[1]) == 0 then
  return -1
end
return redis.call('CF.EXISTS', KEYS[1], ARGV[1])
`;

// Atomic lock release: only deletes the lock if the caller still owns the token
const RELEASE_LOCK_LUA = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

// Atomic lock + tempKey TTL refresh for long rebuilds (only succeeds if caller still owns lock)
const REFRESH_LOCK_AND_TEMP_LUA = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
  return 0
end
redis.call('PEXPIRE', KEYS[1], ARGV[2])
redis.call('EXPIRE', KEYS[2], ARGV[3])
return 1
`;

// Atomic lock-verified swap: prevents a stalled worker whose lock expired from overwriting a newer rebuild
const ATOMIC_SWAP_LUA = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
  return 0
end
redis.call('PERSIST', KEYS[2])
redis.call('RENAME', KEYS[2], KEYS[3])
redis.call('SET', KEYS[4], 'hydrated')
return 1
`;

export interface CuckooRebuildResult {
  rebuilt: boolean;
  reason?: string;
  activeCount: number;
  catchUpCount: number;
  durationMs: number;
}

let moduleUnsupported = false;
let hydrated = false;
let needsRebuildOnRecovery = false;
let initPromise: Promise<void> | null = null;
let lastInitFailureAt = 0;
let rebuildTimer: ReturnType<typeof setInterval> | null = null;

const isUnknownCommandError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /unknown command/i.test(msg) && /CF\./i.test(msg);
};

const isItemExistsError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /item exists/i.test(msg);
};

const markModuleUnsupportedOnce = (): void => {
  if (!moduleUnsupported) {
    moduleUnsupported = true;
    hydrated = false;
    console.warn(
      "RedisBloom module (CF.*) not available on this Redis server; Cuckoo filter disabled (failing open to Redis negative cache + MongoDB)."
    );
  }
};

const reserveFilterKey = async (targetKey: string): Promise<boolean> => {
  const redis = getRedisClient();
  try {
    await redis.sendCommand([
      "CF.RESERVE",
      targetKey,
      String(cuckooCapacity),
      "BUCKETSIZE",
      String(cuckooBucketSize),
      "MAXITERATIONS",
      String(cuckooMaxIterations),
      "EXPANSION",
      String(cuckooExpansion),
    ]);
    return true;
  } catch (err) {
    if (isUnknownCommandError(err)) {
      markModuleUnsupportedOnce();
      return false;
    }
    if (isItemExistsError(err)) {
      return true;
    }
    throw err;
  }
};

const insertBatchNX = async (targetKey: string, shortIds: string[]): Promise<void> => {
  if (shortIds.length === 0) return;
  const redis = getRedisClient();
  await redis.sendCommand([
    "CF.INSERTNX",
    targetKey,
    "CAPACITY",
    String(cuckooCapacity),
    "ITEMS",
    ...shortIds,
  ]);
};

const streamQueryIntoFilter = async (
  targetKey: string,
  filter: Record<string, unknown>,
  onBatchFlushed?: (batchesCompleted: number) => Promise<void>
): Promise<number> => {
  const cursor = UrlModel.find(filter, { shortId: 1, _id: 0 }).lean().cursor();
  let batch: string[] = [];
  let total = 0;
  let batchesCompleted = 0;

  for await (const doc of cursor) {
    if (doc?.shortId) {
      batch.push(doc.shortId);
      if (batch.length >= HYDRATE_BATCH_SIZE) {
        await insertBatchNX(targetKey, batch);
        total += batch.length;
        batchesCompleted += 1;
        batch = [];
        if (onBatchFlushed) {
          await onBatchFlushed(batchesCompleted);
        }
      }
    }
  }

  if (batch.length > 0) {
    await insertBatchNX(targetKey, batch);
    total += batch.length;
  }

  return total;
};

const releaseLockSafely = async (lockKey: string, token: string): Promise<void> => {
  try {
    const redis = getRedisClient();
    await redis.eval(RELEASE_LOCK_LUA, {
      keys: [lockKey],
      arguments: [token],
    });
  } catch {
    // Lock will expire automatically via PX TTL
  }
};

const reserveAndHydrate = async (): Promise<void> => {
  if (moduleUnsupported || !isRedisReady()) return;

  const redis = getRedisClient();

  // Fast path: check if another instance already hydrated the shared Redis Cuckoo filter
  const meta = await redis.get(META_KEY);
  if (meta === "hydrated") {
    const keyExists = await redis.exists(cuckooFilterKey);
    if (keyExists) {
      hydrated = true;
      return;
    }
  }

  // Acquire a short distributed lock so concurrent serverless cold starts don't double-hydrate
  const lockToken = randomUUID();
  const lockAcquired = await redis.set(HYDRATE_LOCK_KEY, lockToken, {
    NX: true,
    PX: HYDRATE_LOCK_TTL_MS,
  });

  if (!lockAcquired) {
    // Another instance is actively hydrating; fail open until it finishes
    return;
  }

  try {
    const reserved = await reserveFilterKey(cuckooFilterKey);
    if (!reserved) return;

    const totalHydrated = await streamQueryIntoFilter(cuckooFilterKey, {
      deletedAt: null,
      expiresAt: { $gt: new Date() },
    });

    // Persist hydration sentinel without TTL so volatile-lru never evicts it
    await redis.set(META_KEY, "hydrated");
    hydrated = true;
    console.log(`✓ Redis Cuckoo filter ready (${totalHydrated} active slugs hydrated)`);
  } finally {
    await releaseLockSafely(HYDRATE_LOCK_KEY, lockToken);
  }
};

export const initCuckooFilter = async (): Promise<void> => {
  if (moduleUnsupported || hydrated || !isRedisReady()) return;
  if (Date.now() - lastInitFailureAt < RETRY_COOLDOWN_MS) return;

  if (!initPromise) {
    initPromise = reserveAndHydrate()
      .catch((err) => {
        if (isUnknownCommandError(err)) {
          markModuleUnsupportedOnce();
          return;
        }
        lastInitFailureAt = Date.now();
        console.warn("Redis Cuckoo filter init failed (failing open):", err instanceof Error ? err.message : err);
      })
      .finally(() => {
        initPromise = null;
      });
  }

  await initPromise;
};

/**
 * Race-free periodic rebuild of the shared Redis Cuckoo filter:
 * 1. Builds a fresh temp filter from active MongoDB slugs (reclaiming expired slots & compacting sub-filters).
 * 2. Runs a pre-swap catch-up pass for slugs created during the scan.
 * 3. Atomically swaps tempKey -> cuckooFilterKey via PERSIST + RENAME (zero read downtime).
 * 4. Runs a post-swap tail catch-up pass directly into cuckooFilterKey to close the final-ms swap window.
 */
export const rebuildCuckooFilter = async (): Promise<CuckooRebuildResult> => {
  const startedMs = Date.now();

  if (moduleUnsupported) {
    return {
      rebuilt: false,
      reason: "redisbloom-unsupported",
      activeCount: 0,
      catchUpCount: 0,
      durationMs: Date.now() - startedMs,
    };
  }

  if (!isRedisReady()) {
    return {
      rebuilt: false,
      reason: "redis-unavailable",
      activeCount: 0,
      catchUpCount: 0,
      durationMs: Date.now() - startedMs,
    };
  }

  const redis = getRedisClient();
  const lockToken = randomUUID();
  const lockAcquired = await redis.set(REBUILD_LOCK_KEY, lockToken, {
    NX: true,
    PX: REBUILD_LOCK_TTL_MS,
  });

  if (!lockAcquired) {
    return {
      rebuilt: false,
      reason: "rebuild-already-in-progress",
      activeCount: 0,
      catchUpCount: 0,
      durationMs: Date.now() - startedMs,
    };
  }

  const tempKey = `${cuckooFilterKey}:rebuild:${randomUUID()}`;
  let swapped = false;

  try {
    const reserved = await reserveFilterKey(tempKey);
    if (!reserved) {
      return {
        rebuilt: false,
        reason: "redisbloom-unsupported",
        activeCount: 0,
        catchUpCount: 0,
        durationMs: Date.now() - startedMs,
      };
    }

    // Safety TTL on tempKey so a mid-rebuild process crash never leaks RAM in Redis
    await redis.expire(tempKey, TEMP_KEY_SAFETY_TTL_SEC);

    // Step 1: Full active-slug scan with 5s clock-skew buffer; refresh lock & temp TTL every 10 batches (5,000 docs)
    const rebuildStartedAt = new Date(Date.now() - 5_000);
    const activeCount = await streamQueryIntoFilter(
      tempKey,
      {
        deletedAt: null,
        expiresAt: { $gt: new Date() },
      },
      async (batchesCompleted) => {
        if (batchesCompleted % 10 === 0) {
          const stillOwned = Number(
            await redis.eval(REFRESH_LOCK_AND_TEMP_LUA, {
              keys: [REBUILD_LOCK_KEY, tempKey],
              arguments: [lockToken, String(REBUILD_LOCK_TTL_MS), String(TEMP_KEY_SAFETY_TTL_SEC)],
            })
          );
          if (stillOwned !== 1) {
            throw new Error("Cuckoo rebuild lock lost mid-scan");
          }
        }
      }
    );

    // Step 2: Pre-swap catch-up for links created while scanning (uses createdAt index)
    const swapStartedAt = new Date(Date.now() - 2_000);
    const preSwapCatchUp = await streamQueryIntoFilter(tempKey, {
      createdAt: { $gte: rebuildStartedAt },
      deletedAt: null,
      expiresAt: { $gt: new Date() },
    });

    // Step 3: Atomic lock-verified PERSIST + RENAME + meta update in 1 RTT
    const swapOk = Number(
      await redis.eval(ATOMIC_SWAP_LUA, {
        keys: [REBUILD_LOCK_KEY, tempKey, cuckooFilterKey, META_KEY],
        arguments: [lockToken],
      })
    );

    if (swapOk !== 1) {
      return {
        rebuilt: false,
        reason: "rebuild-lock-lost-before-swap",
        activeCount,
        catchUpCount: preSwapCatchUp,
        durationMs: Date.now() - startedMs,
      };
    }

    swapped = true;
    hydrated = true;
    needsRebuildOnRecovery = false;

    // Step 4: Post-swap tail catch-up closes the exact millisecond window during RENAME
    const postSwapCatchUp = await streamQueryIntoFilter(cuckooFilterKey, {
      createdAt: { $gte: swapStartedAt },
      deletedAt: null,
      expiresAt: { $gt: new Date() },
    });

    const durationMs = Date.now() - startedMs;
    console.log(
      `✓ Redis Cuckoo filter rebuilt atomically (${activeCount} active, ${preSwapCatchUp + postSwapCatchUp} catch-up, ${durationMs}ms)`
    );

    return {
      rebuilt: true,
      activeCount,
      catchUpCount: preSwapCatchUp + postSwapCatchUp,
      durationMs,
    };
  } catch (err) {
    if (isUnknownCommandError(err)) {
      markModuleUnsupportedOnce();
      return {
        rebuilt: false,
        reason: "redisbloom-unsupported",
        activeCount: 0,
        catchUpCount: 0,
        durationMs: Date.now() - startedMs,
      };
    }
    throw err;
  } finally {
    if (!swapped) {
      await redis.del(tempKey).catch(() => {});
    }
    await releaseLockSafely(REBUILD_LOCK_KEY, lockToken);
  }
};

export const startCuckooRebuildScheduler = (): void => {
  if (process.env.VERCEL === "1" || rebuildTimer || moduleUnsupported) return;

  rebuildTimer = setInterval(() => {
    if (moduleUnsupported) {
      stopCuckooRebuildScheduler();
      return;
    }
    void rebuildCuckooFilter().catch((err) => {
      console.warn(
        "Scheduled Cuckoo filter rebuild failed:",
        err instanceof Error ? err.message : err
      );
    });
  }, cuckooRebuildIntervalMs);

  // Do not keep Node alive solely for the rebuild timer during graceful shutdown
  rebuildTimer.unref?.();
};

export const stopCuckooRebuildScheduler = (): void => {
  if (rebuildTimer) {
    clearInterval(rebuildTimer);
    rebuildTimer = null;
  }
};

/**
 * Idempotently inserts a shortId using CF.ADDNX (never CF.ADD) so duplicate
 * fingerprints are never written into the Cuckoo filter.
 */
export const addToCuckoo = async (shortId: string): Promise<void> => {
  if (moduleUnsupported) return;
  if (!isRedisReady()) {
    // A slug was persisted to MongoDB while Redis was down; fail open & rebuild on recovery
    // so persisted Redis filters never serve false negatives for this live link.
    needsRebuildOnRecovery = true;
    hydrated = false;
    return;
  }
  try {
    await initCuckooFilter();
    if (moduleUnsupported) return;
    if (!hydrated) {
      needsRebuildOnRecovery = true;
      return;
    }

    const redis = getRedisClient();
    await redis.sendCommand(["CF.ADDNX", cuckooFilterKey, shortId]);
  } catch (err) {
    if (isUnknownCommandError(err)) {
      markModuleUnsupportedOnce();
      return;
    }
    needsRebuildOnRecovery = true;
    hydrated = false;
    try {
      const redis = getRedisClient();
      await redis.del(META_KEY);
    } catch {
      // Ignore if Redis is unreachable
    }
    console.warn(`Cuckoo CF.ADDNX failed for ${shortId} (marked for rebuild):`, err instanceof Error ? err.message : err);
  }
};

/**
 * Checks whether a shortId might exist in the shared Redis Cuckoo filter.
 * Fails open (returns true) when Redis or RedisBloom is unavailable, still hydrating,
 * dirty after a failed insert, or if Redis was flushed/restarted — guaranteeing
 * zero false negatives for live links.
 */
export const mightExistInCuckoo = async (shortId: string): Promise<boolean> => {
  if (moduleUnsupported || !isRedisReady()) return true;
  if (needsRebuildOnRecovery) {
    runInBackground(() => rebuildCuckooFilter(), "cuckoo-recover-rebuild");
    return true;
  }
  try {
    if (!hydrated) {
      await initCuckooFilter();
      if (moduleUnsupported || !hydrated) return true;
    }

    const redis = getRedisClient();
    const result = Number(
      await redis.eval(SAFE_CF_EXISTS_LUA, {
        keys: [cuckooFilterKey],
        arguments: [shortId],
      })
    );

    if (result === -1) {
      // Redis was restarted or flushed: reset hydration state, re-hydrate in background, and fail open
      hydrated = false;
      runInBackground(() => initCuckooFilter(), "cuckoo-rehydrate");
      return true;
    }

    return result === 1;
  } catch (err) {
    if (isUnknownCommandError(err)) {
      markModuleUnsupportedOnce();
      return true;
    }
    console.warn(
      `Cuckoo CF.EXISTS failed for ${shortId}, failing open:`,
      err instanceof Error ? err.message : err
    );
    return true;
  }
};

/**
 * Removes a shortId from the Cuckoo filter using CF.DEL.
 * CALLER INVARIANT: Only invoke when you have proof the shortId previously existed
 * in MongoDB (e.g. atomic soft-delete succeeded once).
 * Never call on unverified/missing slugs to avoid deleting colliding fingerprints.
 */
export const removeFromCuckoo = async (shortId: string): Promise<void> => {
  if (moduleUnsupported || !isRedisReady() || !hydrated) return;
  try {
    const redis = getRedisClient();
    await redis.sendCommand(["CF.DEL", cuckooFilterKey, shortId]);
  } catch (err) {
    if (isUnknownCommandError(err)) {
      markModuleUnsupportedOnce();
      return;
    }
    console.warn(`Cuckoo CF.DEL failed for ${shortId}:`, err instanceof Error ? err.message : err);
  }
};

export const getCuckooStatus = () => ({
  supported: !moduleUnsupported,
  hydrated,
  key: cuckooFilterKey,
});
