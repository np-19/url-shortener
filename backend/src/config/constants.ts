import dotenv from 'dotenv';
dotenv.config();

const requireEnv = (name: string): string => {
	const value = process.env[name]?.trim();
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}
	return value;
};

const port: number = Number(process.env.PORT || 3000);
const mongoUri: string = requireEnv('MONGO_URI');
const frontendUrl: string = requireEnv('FRONTEND_URL');
const jwtSecret: string = requireEnv('JWT_SECRET');
const jwtRefreshSecret: string = requireEnv('JWT_REFRESH_SECRET');
const jwtAccessExpiresIn: string = String(process.env.JWT_ACCESS_EXPIRES_IN || '1h');
const jwtRefreshExpiresIn: string = String(process.env.JWT_REFRESH_EXPIRES_IN || '7d');
const snowflakeCustomEpoch: number = Number(process.env.SNOWFLAKE_CUSTOM_EPOCH || 1735689600000);
const snowflakeMachineIdBits: number = Number(process.env.SNOWFLAKE_MACHINE_ID_BITS || 4);
const snowflakeSequenceBits: number = Number(process.env.SNOWFLAKE_SEQUENCE_BITS || 18);
const snowflakeMachineId: number = Number(process.env.SNOWFLAKE_MACHINE_ID || 1);
const redisHost: string = String(process.env.REDIS_HOST || 'localhost');
const redisPort: number = Number(process.env.REDIS_PORT) || 6379;
const redisUsername: string = String(process.env.REDIS_USERNAME || 'default');
const redisPassword: string = String(process.env.REDIS_PASSWORD || '');

const cuckooFilterKey: string = String(process.env.CUCKOO_FILTER_KEY || 'cf:urls');
const cuckooCapacity: number = Math.max(1024, Number(process.env.CUCKOO_CAPACITY || 1_000_000));
const cuckooBucketSize: number = Math.max(2, Number(process.env.CUCKOO_BUCKET_SIZE || 4));
const cuckooMaxIterations: number = Math.max(20, Number(process.env.CUCKOO_MAX_ITERATIONS || 500));
const cuckooExpansion: number = Math.max(1, Number(process.env.CUCKOO_EXPANSION || 2));
const cuckooRebuildIntervalMs: number = Math.max(
	60_000,
	Number(process.env.CUCKOO_REBUILD_INTERVAL_MS || 24 * 60 * 60 * 1000)
);

const rateLimitWindowMs: number = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const rateLimitRequests: number = Number(process.env.RATE_LIMIT_REQUESTS || 100);

const trendingTopN: number = Number(process.env.TRENDING_TOP_N || 10);
const neverExpiresAt: string = '9999-12-31T23:59:59.999Z';

const analyticsStreamKey: string = String(process.env.ANALYTICS_STREAM_KEY || 'stream:analytics:clicks');
const analyticsDlqStreamKey: string = String(process.env.ANALYTICS_DLQ_STREAM_KEY || 'stream:analytics:clicks:dlq');
const analyticsConsumerGroup: string = String(process.env.ANALYTICS_CONSUMER_GROUP || 'analytics-workers');
const analyticsBatchSize: number = Math.max(1, Number(process.env.ANALYTICS_BATCH_SIZE || 250));
const analyticsFlushIntervalMs: number = Math.max(500, Number(process.env.ANALYTICS_FLUSH_INTERVAL_MS || 3000));
const analyticsStreamMaxLen: number = Math.max(1000, Number(process.env.ANALYTICS_STREAM_MAXLEN || 10_000));
const analyticsClaimIdleMs: number = Math.max(5000, Number(process.env.ANALYTICS_CLAIM_IDLE_MS || 60_000));
const analyticsVisitorHashSalt: string = String(process.env.ANALYTICS_VISITOR_HASH_SALT || jwtSecret);
const cronSecret: string = String(process.env.CRON_SECRET || '');

export {
	port,
	mongoUri,
	frontendUrl,
	jwtSecret,
	jwtRefreshSecret,
	jwtAccessExpiresIn,
	jwtRefreshExpiresIn,
	snowflakeCustomEpoch,
	snowflakeMachineIdBits,
	snowflakeSequenceBits,
	snowflakeMachineId,
	redisHost,
	redisPort,
	redisUsername,
	redisPassword,
	cuckooFilterKey,
	cuckooCapacity,
	cuckooBucketSize,
	cuckooMaxIterations,
	cuckooExpansion,
	cuckooRebuildIntervalMs,
	rateLimitWindowMs,
	rateLimitRequests,
	trendingTopN,
	neverExpiresAt,
	analyticsStreamKey,
	analyticsDlqStreamKey,
	analyticsConsumerGroup,
	analyticsBatchSize,
	analyticsFlushIntervalMs,
	analyticsStreamMaxLen,
	analyticsClaimIdleMs,
	analyticsVisitorHashSalt,
	cronSecret,
};
