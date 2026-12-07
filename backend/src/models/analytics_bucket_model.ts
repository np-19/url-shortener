import mongoose, { Schema, Document, Types } from 'mongoose';
import type { BucketGranularity } from '../types/analytics_types.js';

export interface IUrlAnalyticsBucket extends Document {
  shortId: string;
  userId?: Types.ObjectId;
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

const urlAnalyticsBucketSchema = new Schema<IUrlAnalyticsBucket>(
  {
    shortId: {
      type: String,
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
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
    collection: 'url_analytics_buckets',
  }
);

// Conflict-free atomic upsert key for bulkWrite
urlAnalyticsBucketSchema.index(
  { granularity: 1, shortId: 1, bucketStart: 1 },
  { unique: true }
);

// Fast account-wide dashboard range queries
urlAnalyticsBucketSchema.index({ granularity: 1, userId: 1, bucketStart: 1 });

// Auto-expire hourly buckets after 7 days; daily buckets omit expiresAt and persist indefinitely
urlAnalyticsBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const UrlAnalyticsBucketModel = mongoose.model<IUrlAnalyticsBucket>(
  'UrlAnalyticsBucket',
  urlAnalyticsBucketSchema
);
