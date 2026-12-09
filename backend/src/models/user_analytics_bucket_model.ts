import mongoose, { Schema, Document, Types } from 'mongoose';
import type { BucketGranularity } from '../types/analytics_types.js';

interface IUserAnalyticsBucket extends Document {
  userId: Types.ObjectId;
  granularity: BucketGranularity;
  bucketStart: Date;
  expiresAt?: Date;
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
  createdAt: Date;
  updatedAt: Date;
}

const counterMapField = {
  type: Map,
  of: Number,
  default: {},
};

const userAnalyticsBucketSchema = new Schema<IUserAnalyticsBucket>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    granularity: {
      type: String,
      enum: ['hour', 'day'],
      required: true,
    },
    bucketStart: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: false,
    },
    totalClicks: {
      type: Number,
      default: 0,
    },
    humanClicks: {
      type: Number,
      default: 0,
    },
    botClicks: {
      type: Number,
      default: 0,
    },
    uniqueClicks: {
      type: Number,
      default: 0,
    },
    countries: counterMapField,
    referrers: counterMapField,
    devices: counterMapField,
    browsers: counterMapField,
    os: counterMapField,
    utmSources: counterMapField,
    utmMediums: counterMapField,
    utmCampaigns: counterMapField,
  },
  {
    timestamps: true,
    collection: 'user_analytics_buckets',
  }
);

// Conflict-free atomic upsert key & O(window) overview range query index (<= 30 docs for 30d regardless of link count)
userAnalyticsBucketSchema.index(
  { granularity: 1, userId: 1, bucketStart: 1 },
  { unique: true }
);

// Auto-expire hourly rollup buckets after 7 days; daily buckets persist indefinitely
userAnalyticsBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const UserAnalyticsBucketModel = mongoose.model<IUserAnalyticsBucket>(
  'UserAnalyticsBucket',
  userAnalyticsBucketSchema
);
