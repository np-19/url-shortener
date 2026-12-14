import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

interface BucketDoc {
  _id: mongoose.Types.ObjectId;
  shortId?: string;
  userId?: mongoose.Types.ObjectId;
  granularity: string;
  bucketStart: Date;
  createdAt?: Date;
  totalClicks: number;
  humanClicks: number;
  botClicks: number;
  uniqueClicks: number;
  countries?: Record<string, number>;
  referrers?: Record<string, number>;
  devices?: Record<string, number>;
  browsers?: Record<string, number>;
  os?: Record<string, number>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const hasSingleKeyWithValue = (
  map: Record<string, number> | undefined,
  key: string,
  expected: number
): boolean => {
  if (!map) return false;
  const entries = Object.entries(map);
  return entries.length === 1 && entries[0][0] === key && Number(entries[0][1]) === expected;
};

const isLegacyBackfilledBucket = (doc: BucketDoc, beforeDate: Date | null): boolean => {
  if (doc.granularity !== 'day') return false;
  const total = Number(doc.totalClicks ?? 0);
  if (total <= 0) return false;

  const matchesLegacyShape =
    Number(doc.botClicks ?? 0) === 0 &&
    Number(doc.humanClicks ?? 0) === total &&
    Number(doc.uniqueClicks ?? 0) === total &&
    hasSingleKeyWithValue(doc.countries, 'Unknown', total) &&
    hasSingleKeyWithValue(doc.referrers, 'Direct', total) &&
    hasSingleKeyWithValue(doc.devices, 'desktop', total) &&
    hasSingleKeyWithValue(doc.browsers, 'Other', total) &&
    hasSingleKeyWithValue(doc.os, 'Other', total);

  if (!matchesLegacyShape) return false;

  const bucketStartMs = new Date(doc.bucketStart).getTime();
  if (beforeDate && bucketStartMs < beforeDate.getTime()) {
    return true;
  }

  // Legacy backfill inserted historical daily buckets long after the bucket day ended
  const createdAtMs = doc.createdAt ? new Date(doc.createdAt).getTime() : 0;
  return createdAtMs >= bucketStartMs + DAY_MS;
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  const execute = args.includes('--execute');
  const beforeIdx = args.indexOf('--before');
  let beforeDate: Date | null = null;
  if (beforeIdx !== -1 && args[beforeIdx + 1]) {
    const parsed = new Date(`${args[beforeIdx + 1]}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid --before date: ${args[beforeIdx + 1]} (expected YYYY-MM-DD)`);
    }
    beforeDate = parsed;
  }
  return { execute, beforeDate };
};

const main = async () => {
  const { execute, beforeDate } = parseArgs();
  const uri = process.env.MONGO_URI || process.env.MONGO_URL || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MongoDB connection string (MONGO_URI / MONGO_URL / MONGODB_URI)');
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db!;
  const urlsCol = db.collection('urls');
  const urlBucketsCol = db.collection<BucketDoc>('url_analytics_buckets');
  const userBucketsCol = db.collection<BucketDoc>('user_analytics_buckets');

  const [dayUrlBuckets, dayUserBuckets] = await Promise.all([
    urlBucketsCol.find({ granularity: 'day' }).toArray(),
    userBucketsCol.find({ granularity: 'day' }).toArray(),
  ]);

  const legacyUrlBucketIds = dayUrlBuckets
    .filter((b) => isLegacyBackfilledBucket(b, beforeDate))
    .map((b) => b._id);

  const legacyUserBucketIds = dayUserBuckets
    .filter((b) => isLegacyBackfilledBucket(b, beforeDate))
    .map((b) => b._id);

  const legacyUrlIdSet = new Set(legacyUrlBucketIds.map((id) => id.toHexString()));

  // Compute remaining bucket-backed all-time clicks per shortId
  const remainingClicksByShortId = new Map<string, number>();
  for (const b of dayUrlBuckets) {
    if (legacyUrlIdSet.has(b._id.toHexString())) continue;
    if (!b.shortId) continue;
    remainingClicksByShortId.set(
      b.shortId,
      (remainingClicksByShortId.get(b.shortId) ?? 0) + Number(b.totalClicks ?? 0)
    );
  }

  const urlsWithClicksOrLegacyMap = await urlsCol
    .find(
      { $or: [{ clicks: { $gt: 0 } }, { clicksByDate: { $exists: true } }] },
      { projection: { _id: 1, shortId: 1, clicks: 1, clicksByDate: 1 } }
    )
    .toArray();

  const urlReconcileOps: any[] = [];
  let clicksChangedCount = 0;
  let clicksByDateUnsetCount = 0;

  for (const u of urlsWithClicksOrLegacyMap) {
    const expectedClicks = remainingClicksByShortId.get(u.shortId) ?? 0;
    const currentClicks = Number(u.clicks ?? 0);
    const hasClicksByDate = Object.prototype.hasOwnProperty.call(u, 'clicksByDate');

    const update: Record<string, any> = {};
    if (currentClicks !== expectedClicks) {
      update.$set = { clicks: expectedClicks };
      clicksChangedCount++;
    }
    if (hasClicksByDate) {
      update.$unset = { clicksByDate: '' };
      clicksByDateUnsetCount++;
    }

    if (Object.keys(update).length > 0) {
      urlReconcileOps.push({
        updateOne: {
          filter: { _id: u._id },
          update,
        },
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: execute ? 'EXECUTE' : 'DRY_RUN',
        beforeDate: beforeDate ? beforeDate.toISOString() : null,
        legacyUrlBucketsToDelete: legacyUrlBucketIds.length,
        legacyUserBucketsToDelete: legacyUserBucketIds.length,
        urlsWithClicksToReconcile: clicksChangedCount,
        urlsWithClicksByDateToUnset: clicksByDateUnsetCount,
      },
      null,
      2
    )
  );

  if (execute) {
    if (legacyUrlBucketIds.length > 0) {
      await urlBucketsCol.deleteMany({ _id: { $in: legacyUrlBucketIds } });
    }
    if (legacyUserBucketIds.length > 0) {
      await userBucketsCol.deleteMany({ _id: { $in: legacyUserBucketIds } });
    }
    if (urlReconcileOps.length > 0) {
      await urlsCol.bulkWrite(urlReconcileOps, { ordered: false });
    }
    console.log('Cleanup complete.');
  } else {
    console.log('Dry run only. Re-run with --execute to apply changes.');
  }

  await mongoose.disconnect();
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
