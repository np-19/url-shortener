import { Request, Response, NextFunction } from 'express';
import { connectRedis, getRedisClient, isRedisReady } from '../config/redis.js';
import { ExpressError } from '../utils/expressError.js';
import { rateLimitWindowMs, rateLimitRequests } from '../config/constants.js';

// Atomic sliding-window counter: checks projected count BEFORE incrementing so
// rejected 429 requests do not inflate current/next windows, and sets EXPIRE atomically.
const SLIDING_WINDOW_LUA = `
local currentCount = tonumber(redis.call('GET', KEYS[1]) or '0')
local previousCount = tonumber(redis.call('GET', KEYS[2]) or '0')
local weight = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

local projected = math.ceil(previousCount * weight + currentCount + 1)
if projected > limit then
  return {0, math.ceil(previousCount * weight + currentCount)}
end

local newCount = redis.call('INCR', KEYS[1])
if newCount == 1 then
  redis.call('EXPIRE', KEYS[1], ttl)
end
local effective = math.ceil(previousCount * weight + newCount)
return {1, effective}
`;

let hasLoggedRedisUnavailable = false;

const logRedisUnavailableOnce = (message?: string): void => {
	if (!hasLoggedRedisUnavailable) {
		console.error('Rate limiter disabled because Redis is unavailable:', message);
		hasLoggedRedisUnavailable = true;
	}
};

export interface RateLimiterOptions {
	keyPrefix: string;
	windowMs: number;
	maxRequests: number;
}

export const createRateLimiter = ({ keyPrefix, windowMs, maxRequests }: RateLimiterOptions) => {
	const windowTtlSeconds = Math.ceil((windowMs * 2) / 1000);

	return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
		const currentWindowStart = Math.floor(now / windowMs) * windowMs;
		const clientId = req.ip || req.socket.remoteAddress || 'unknown';
		const currentKey = `${keyPrefix}:${clientId}:${currentWindowStart}`;
		const previousKey = `${keyPrefix}:${clientId}:${currentWindowStart - windowMs}`;
		const weight = (windowMs - (now - currentWindowStart)) / windowMs;

		try {
			const rawResult = (await redisClient.eval(SLIDING_WINDOW_LUA, {
				keys: [currentKey, previousKey],
				arguments: [String(weight), String(maxRequests), String(windowTtlSeconds)],
			})) as [number, number];

			const allowed = Number(rawResult?.[0] ?? 1) === 1;
			const effectiveCount = Number(rawResult?.[1] ?? 0);
			const remaining = Math.max(0, maxRequests - effectiveCount);
			const resetAt = new Date(currentWindowStart + windowMs);

			res.setHeader('X-RateLimit-Limit', String(maxRequests));
			res.setHeader('X-RateLimit-Remaining', String(remaining));
			res.setHeader('X-RateLimit-Reset', String(Math.floor(resetAt.getTime() / 1000)));

			if (!allowed) {
				res.setHeader('Retry-After', String(Math.max(1, Math.ceil((resetAt.getTime() - now) / 1000))));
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
};

export const rateLimiterMiddleware = createRateLimiter({
	keyPrefix: 'rate-limit',
	windowMs: rateLimitWindowMs,
	maxRequests: rateLimitRequests,
});

export const authRateLimiterMiddleware = createRateLimiter({
	keyPrefix: 'rate-limit:auth',
	windowMs: rateLimitWindowMs,
	maxRequests: Math.min(20, rateLimitRequests),
});
