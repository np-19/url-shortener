import { getRedisClient } from "../config/redis.js";
import type { CachedUrl } from "../types/url_types.js";
import { neverExpiresAt } from "../config/constants.js";

const MAX_CACHE_TTL_SEC = 6 * 60 * 60; // 6 hours safety cap (prevents permanent zombie keys)
const CACHE_TTL_JITTER_SEC = 300; // 0-5 min jitter to avoid synchronized expiry stampedes
const NEGATIVE_CACHE_TTL_SEC = 60; // 60s negative cache for missing/deleted slugs
const NOT_FOUND_SENTINEL = "__NOT_FOUND__";

export type CacheLookupResult =
	| { status: "hit"; data: CachedUrl }
	| { status: "not_found" }
	| { status: "miss" };

const cacheKey = (shortId: string): string => `url:${shortId}`;

export const setCachedUrl = async (
	shortId: string,
	originalUrl: string,
	expiresAt: Date,
	userId?: string
): Promise<void> => {
	try {
		const redisClient = getRedisClient();
		const key = cacheKey(shortId);
		const payload = JSON.stringify({
			originalUrl,
			...(userId ? { userId: String(userId) } : {}),
		});

		const isPermanent = expiresAt.toISOString() === neverExpiresAt;
		const remainingSec = isPermanent
			? MAX_CACHE_TTL_SEC
			: Math.floor((expiresAt.getTime() - Date.now()) / 1000);

		if (remainingSec <= 0) {
			// Never cache an already-expired URL
			await redisClient.del(key);
			return;
		}

		const jitter = Math.floor(Math.random() * CACHE_TTL_JITTER_SEC);
		const ttl = isPermanent
			? MAX_CACHE_TTL_SEC + jitter
			: Math.min(remainingSec, MAX_CACHE_TTL_SEC + jitter);

		await redisClient.set(key, payload, { EX: Math.max(1, ttl) });
	} catch (err: any) {
		console.warn(`Redis unavailable, skipping cache set for ${shortId}: `, err.message);
	}
};

export const setCachedNotFound = async (shortId: string): Promise<void> => {
	try {
		const redisClient = getRedisClient();
		await redisClient.set(cacheKey(shortId), NOT_FOUND_SENTINEL, {
			EX: NEGATIVE_CACHE_TTL_SEC,
		});
	} catch (err: any) {
		console.warn(`Redis unavailable, skipping negative cache set for ${shortId}: `, err.message);
	}
};

export const deleteCachedUrl = async (shortId: string): Promise<void> => {
	try {
		const redisClient = getRedisClient();
		await redisClient.del(cacheKey(shortId));
	} catch (err: any) {
		console.warn(`Redis unavailable, skipping cache delete for ${shortId}: `, err.message);
	}
};

export const getCachedUrl = async (shortId: string): Promise<CacheLookupResult> => {
	try {
		const redisClient = getRedisClient();
		const rawValue = await redisClient.get(cacheKey(shortId));
		if (!rawValue) {
			return { status: "miss" };
		}

		if (rawValue === NOT_FOUND_SENTINEL) {
			return { status: "not_found" };
		}

		if (rawValue.startsWith("{")) {
			try {
				const parsed = JSON.parse(rawValue) as CachedUrl;
				if (parsed && typeof parsed.originalUrl === "string") {
					return { status: "hit", data: parsed };
				}
			} catch {
				// Fall through to legacy plain-string format
			}
		}

		return {
			status: "hit",
			data: {
				originalUrl: rawValue,
			},
		};
	} catch (err: any) {
		console.warn(`Redis unavailable, getCachedUrl returning miss for ${shortId}: `, err.message);
		return { status: "miss" };
	}
};

// ==================== User Overview Stats Cache (30s TTL) ====================

const USER_STATS_TTL_SEC = 30;
const userStatsKey = (userId: string): string => `analytics:stats:${userId}`;

export interface CachedUserStats {
	totalUrls: number;
	activeUrls: number;
	totalClicks: number;
}

export const getCachedUserStats = async (userId: string): Promise<CachedUserStats | null> => {
	try {
		const redisClient = getRedisClient();
		const raw = await redisClient.get(userStatsKey(userId));
		if (!raw) return null;
		const parsed = JSON.parse(raw) as CachedUserStats;
		if (
			parsed &&
			typeof parsed.totalUrls === "number" &&
			typeof parsed.activeUrls === "number" &&
			typeof parsed.totalClicks === "number"
		) {
			return parsed;
		}
		return null;
	} catch {
		return null;
	}
};

export const setCachedUserStats = async (
	userId: string,
	stats: CachedUserStats
): Promise<void> => {
	try {
		const redisClient = getRedisClient();
		await redisClient.set(userStatsKey(userId), JSON.stringify(stats), {
			EX: USER_STATS_TTL_SEC,
		});
	} catch {
		// Fail open when Redis is unavailable
	}
};

export const invalidateCachedUserStats = async (userId?: string): Promise<void> => {
	if (!userId) return;
	try {
		const redisClient = getRedisClient();
		await redisClient.del(userStatsKey(userId));
	} catch {
		// Best-effort invalidation; 30s TTL bounds staleness
	}
};
