import { Request, Response, NextFunction } from 'express';
import { connectRedis, getRedisClient, isRedisReady } from '../config/redis.js';
import { ExpressError } from '../utils/expressError.js';
import { rateLimitWindowMs, rateLimitRequests } from '../config/constants.js';

const KEY_PREFIX = 'rate-limit';
const WINDOW_TTL_SECONDS = Math.ceil((rateLimitWindowMs * 2) / 1000);
let hasLoggedRedisUnavailable = false;

const logRedisUnavailableOnce = (message?: string): void => {
	if (!hasLoggedRedisUnavailable) {
		console.error('Rate limiter disabled because Redis is unavailable:', message);
		hasLoggedRedisUnavailable = true;
	}
};

export const rateLimiterMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	if (!isRedisReady()) {
		try {
			await connectRedis();
		} catch (error: any) {
			logRedisUnavailableOnce(error?.message);
			return next();
		}
	}

	let redisClient;
	try {
		redisClient = getRedisClient();
		hasLoggedRedisUnavailable = false;
	} catch (error: any) {
		logRedisUnavailableOnce(error?.message);
		return next();
	}

	const now = Date.now();
	const currentWindowStart = Math.floor(now / rateLimitWindowMs) * rateLimitWindowMs;
	const clientId = req.ip || req.socket.remoteAddress || 'unknown';
	const currentKey = `${KEY_PREFIX}:${clientId}:${currentWindowStart}`;
	const previousKey = `${KEY_PREFIX}:${clientId}:${currentWindowStart - rateLimitWindowMs}`;

	try {
		const [currentRaw, previousRaw] = await redisClient
			.multi()
			.incr(currentKey)
			.get(previousKey)
			.exec();

		const currentCount = Number(currentRaw ?? 0);
		if (currentCount === 1) {
			await redisClient.expire(currentKey, WINDOW_TTL_SECONDS);
		}

		const previousCount = Number(previousRaw ?? 0);
		const weight = (rateLimitWindowMs - (now - currentWindowStart)) / rateLimitWindowMs;
		const effectiveCount = Math.ceil(previousCount * weight + currentCount);
		const remaining = Math.max(0, rateLimitRequests - effectiveCount);
		const resetAt = new Date(currentWindowStart + rateLimitWindowMs);

		res.setHeader('X-RateLimit-Limit', String(rateLimitRequests));
		res.setHeader('X-RateLimit-Remaining', String(remaining));
		res.setHeader('X-RateLimit-Reset', String(Math.floor(resetAt.getTime() / 1000)));

		if (effectiveCount > rateLimitRequests) {
			res.setHeader('Retry-After', String(Math.ceil((resetAt.getTime() - now) / 1000)));
			throw new ExpressError('Too many requests, please try again later.', 429);
		}

		next();
	} catch (error: any) {
		if (error instanceof ExpressError) {
			throw error;
		}
		console.error('Rate limiter Redis error:', error?.message);
		next();
	}
};
