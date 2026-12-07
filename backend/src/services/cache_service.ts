import { getRedisClient } from "../config/redis.js";
import type { CachedUrl } from "../types/url_types.js";
import { neverExpiresAt } from "../config/constants.js";

export const setCachedUrl = async (
	shortId: string,
	originalUrl: string,
	expiresAt: Date,
	userId?: string
): Promise<void> => {
	try {
		const redisClient = getRedisClient();
		const key = `url:${shortId}`;
		const payload = JSON.stringify({
			originalUrl,
			...(userId ? { userId: String(userId) } : {}),
		});

		if (expiresAt.toISOString() === neverExpiresAt) {
			await redisClient.set(key, payload);
			return;
		}

		const ttl = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
		if (ttl <= 0) {
			// Never cache an already-expired URL
			await redisClient.del(key);
			return;
		}

		await redisClient.set(key, payload, { EX: ttl });
	} catch (err: any) {
		console.warn(`Redis unavailable, skipping cache set for ${shortId}: `, err.message);
	}
};

export const getCachedUrl = async (shortId: string): Promise<CachedUrl | null> => {
	try {
		const redisClient = getRedisClient();
		const key = `url:${shortId}`;
		const rawValue = await redisClient.get(key);
		if (!rawValue) {
			return null;
		}

		if (rawValue.startsWith("{")) {
			try {
				const parsed = JSON.parse(rawValue) as CachedUrl;
				if (parsed && typeof parsed.originalUrl === "string") {
					return parsed;
				}
			} catch {
				// Fall through to legacy plain-string format
			}
		}

		return {
			originalUrl: rawValue,
		};
	} catch (err: any) {
		console.warn(`Redis unavailable, getCachedUrl returning null for ${shortId}: `, err.message);
		return null;
	}
};

