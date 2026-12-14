import { Types } from "mongoose";
import { UrlModel } from "../models/url_model.js";
import { neverExpiresAt } from "../config/constants.js";
import {
    getAllTimeBucketClicksByShortIdsDB,
    getAllTimeBucketClicksForShortIdDB,
    getAllTimeBucketClicksForUserDB,
} from "./analytics_dao.js";
import {
    getCachedUserStats,
    setCachedUserStats,
    type CachedUserStats,
} from "../services/cache_service.js";
import type { IUrl } from "../types/mongo_types.js";
import type { CreateUrlRecord } from "../types/url_types.js";

const EXPIRING_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export type UrlStatusFilter = "all" | "active" | "expiring" | "expired";

export interface GetUserUrlsOptions {
    cursor?: string;
    limit?: number;
    search?: string;
    status?: UrlStatusFilter;
}

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getNormalizedUserId = (userId: string): string | Types.ObjectId => {
    return Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : userId;
};

export const saveUrlDB = async (URL: CreateUrlRecord, shortId: string): Promise<IUrl> => {
    const newUrl: IUrl = new UrlModel({ ...URL, shortId, deletedAt: null });
    const savedUrl = await newUrl.save();
    return savedUrl;
};

export const findUrlByShortIdDB = async (shortId: string): Promise<IUrl | null> => {
    const url: IUrl | null = await UrlModel.findOne({ shortId, deletedAt: null });
    if (!url) {
        return null;
    }
    return url;
};

// Intentionally does NOT filter by deletedAt: soft-deleted tombstones keep slugs reserved
// to prevent alias hijacking and historical analytics bucket collisions.
export const isAliasInUseDB = async (shortId: string): Promise<boolean> => {
    const url = await UrlModel.exists({ shortId });
    return url !== null;
};

export const getUrlsByUserIdDB = async (
    userId: string,
    options: GetUserUrlsOptions = {}
): Promise<{ urls: IUrl[]; hasMore: boolean; nextCursor: string | null }> => {
    const safeLimit = Math.min(Math.max(1, options.limit ?? 20), 100);
    const query: Record<string, any> = {
        userId: getNormalizedUserId(userId),
        deletedAt: null,
    };

    if (options.cursor && Types.ObjectId.isValid(options.cursor)) {
        query._id = { $lt: new Types.ObjectId(options.cursor) };
    }

    const now = new Date();
    const expiringCutoff = new Date(now.getTime() + EXPIRING_THRESHOLD_MS);
    if (options.status === "expired") {
        query.expiresAt = { $lte: now };
    } else if (options.status === "expiring") {
        query.expiresAt = { $gt: now, $lte: expiringCutoff };
    } else if (options.status === "active") {
        query.expiresAt = { $gt: expiringCutoff };
    }

    const trimmedSearch = options.search?.trim();
    if (trimmedSearch) {
        const pattern = escapeRegex(trimmedSearch.slice(0, 100));
        query.$or = [
            { shortId: { $regex: pattern, $options: "i" } },
            { originalUrl: { $regex: pattern, $options: "i" } },
        ];
    }

    // Fetch limit + 1 to determine exact hasMore without a separate countDocuments query
    const rows: IUrl[] = await UrlModel.find(query)
        .sort({ _id: -1 })
        .limit(safeLimit + 1)
        .lean<IUrl[]>();

    const hasMore = rows.length > safeLimit;
    const pageRows = hasMore ? rows.slice(0, safeLimit) : rows;
    const nextCursor = hasMore ? String(pageRows[pageRows.length - 1]._id) : null;

    const bucketClicksMap = await getAllTimeBucketClicksByShortIdsDB(
        pageRows.map((row) => row.shortId)
    );
    const urls = pageRows.map((row) => ({
        ...row,
        clicks: bucketClicksMap.get(row.shortId) ?? 0,
    })) as IUrl[];

    return { urls, hasMore, nextCursor };
};

export const updateUrlByShortIdDB = async (
    shortId: string,
    userId: string,
    updates: { originalUrl?: string; expiresAt?: Date }
): Promise<IUrl | null> => {
    const updated = await UrlModel.findOneAndUpdate(
        {
            shortId,
            userId: getNormalizedUserId(userId),
            deletedAt: null,
            expiresAt: { $gt: new Date() },
        },
        { $set: updates },
        { new: true }
    ).lean<IUrl | null>();

    if (!updated) {
        return null;
    }

    const bucketClicks = await getAllTimeBucketClicksForShortIdDB(shortId);
    return { ...updated, clicks: bucketClicks } as IUrl;
};

export const softDeleteUrlByShortIdDB = async (
    shortId: string,
    userId: string
): Promise<IUrl | null> => {
    return UrlModel.findOneAndUpdate(
        {
            shortId,
            userId: getNormalizedUserId(userId),
            deletedAt: null,
        },
        {
            $set: {
                deletedAt: new Date(),
                // Prevent MongoDB's TTL index on expiresAt from hard-deleting the tombstone
                // and freeing the slug for hijacking.
                expiresAt: new Date(neverExpiresAt),
            },
        },
        { new: true }
    );
};

export const getAnalyticsStatsDB = async (
    userId: string
): Promise<CachedUserStats> => {
    const cached = await getCachedUserStats(userId);
    if (cached) {
        return cached;
    }

    const now = new Date();
    const [result, totalClicks] = await Promise.all([
        UrlModel.aggregate([
            { $match: { userId: getNormalizedUserId(userId), deletedAt: null } },
            {
                $group: {
                    _id: null,
                    totalUrls: { $sum: 1 },
                    activeUrls: {
                        $sum: {
                            $cond: [{ $gt: ["$expiresAt", now] }, 1, 0],
                        },
                    },
                },
            },
        ]),
        getAllTimeBucketClicksForUserDB(userId),
    ]);

    const stats: CachedUserStats =
        result.length === 0
            ? { totalUrls: 0, activeUrls: 0, totalClicks }
            : {
                  totalUrls: result[0].totalUrls,
                  activeUrls: result[0].activeUrls,
                  totalClicks,
              };

    await setCachedUserStats(userId, stats);
    return stats;
};

export const findActiveUrlsByShortIdsDB = async (
    userId: string,
    shortIds: string[]
): Promise<IUrl[]> => {
    if (shortIds.length === 0) {
        return [];
    }

    return UrlModel.find({
        userId: getNormalizedUserId(userId),
        shortId: { $in: shortIds },
        deletedAt: null,
    })
        .select({ shortId: 1, originalUrl: 1, createdAt: 1, expiresAt: 1 })
        .lean<IUrl[]>();
};

export const getTopUrlsByUserIdDB = async (userId: string, limit: number = 10): Promise<IUrl[]> => {
    return UrlModel.find({ userId: getNormalizedUserId(userId), deletedAt: null })
        .select({ shortId: 1, clicks: 1, originalUrl: 1, createdAt: 1, expiresAt: 1 })
        .sort({ clicks: -1, _id: -1 })
        .limit(limit)
        .lean<IUrl[]>();
};

export const findUrlsOwnerMapDB = async (shortIds: string[]): Promise<Map<string, string>> => {
    if (shortIds.length === 0) {
        return new Map();
    }

    const docs = await UrlModel.find(
        { shortId: { $in: shortIds } },
        { shortId: 1, userId: 1, _id: 0 }
    ).lean<Array<{ shortId: string; userId?: Types.ObjectId | string }>>();

    const ownerMap = new Map<string, string>();
    for (const doc of docs) {
        if (doc.shortId && doc.userId) {
            ownerMap.set(doc.shortId, String(doc.userId));
        }
    }
    return ownerMap;
};
