import { createClient, type RedisClientType } from 'redis';
import { redisHost, redisPort, redisUsername, redisPassword } from './constants.js';
import { ExpressError } from '../utils/expressError.js';

type RedisClient = RedisClientType;

let redisClient: RedisClient | null = null;
let redisConnectionPromise: Promise<void> | null = null;
let lastRedisFailureAt = 0;
const REDIS_RETRY_COOLDOWN_MS = 30_000;

const destroyClientQuietly = (client: RedisClient | null): void => {
	if (!client) return;
	try {
		client.destroy();
	} catch {
		// Ignore cleanup errors on already-closed sockets
	}
};

export const connectRedis = async (): Promise<void> => {
	if (isRedisReady()) return;
	if (redisConnectionPromise) return redisConnectionPromise;
	if (Date.now() - lastRedisFailureAt < REDIS_RETRY_COOLDOWN_MS) return;

	// Clean up any stale/disconnected client before creating a fresh one
	if (redisClient) {
		const stale = redisClient;
		redisClient = null;
		destroyClientQuietly(stale);
	}

	const client = createClient({
		...(redisPassword ? { username: redisUsername, password: redisPassword } : {}),
		socket: {
			host: redisHost,
			port: redisPort,
			connectTimeout: 5000,
			reconnectStrategy: (retries) => (retries >= 2 ? false : Math.min(retries * 100, 1000)),
		},
	});

	client.on('error', (error) => console.error('Redis connection error:', error));
	client.on('connect', () => console.log('Redis connected successfully'));
	client.on('end', () => {
		if (redisClient === client) {
			redisClient = null;
			lastRedisFailureAt = Date.now();
		}
	});

	const connectionPromise = client
		.connect()
		.then(() => {
			redisClient = client;
			lastRedisFailureAt = 0;
		})
		.catch((error) => {
			lastRedisFailureAt = Date.now();
			destroyClientQuietly(client);
			console.warn('Redis unavailable. Continuing without Redis:', error.message);
		})
		.finally(() => {
			redisConnectionPromise = null;
		});

	redisConnectionPromise = connectionPromise;
	return connectionPromise;
};

export const isRedisReady = (): boolean => {
	return !!redisClient && redisClient.isOpen && redisClient.isReady;
};

export const getRedisClient = (): RedisClient => {
	if (!isRedisReady()) {
		throw new ExpressError('Redis unavailable.', 502);
	}
	return redisClient as RedisClient;
};

export const disconnectRedis = async (): Promise<void> => {
	const client = redisClient;
	redisClient = null;
	redisConnectionPromise = null;
	lastRedisFailureAt = 0;
	if (client?.isOpen) {
		try {
			await client.close();
		} catch {
			destroyClientQuietly(client);
		}
	}
};