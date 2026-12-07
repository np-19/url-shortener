import { Request, Response } from "express";
import { createUrlService } from "../services/url_service.js";
import { ExpressError } from "../utils/expressError.js";
import {
  findUrlByShortIdDB,
  getAllUrlsDB,
  getUrlsByUserIdDB,
  isAliasInUseDB,
} from "../dao/url_dao.js";
import { getCachedUrl, setCachedUrl } from "../services/cache_service.js";
import { addToBloom, mightExistInBloom } from "../services/bloom_service.js";
import {
  getLinkAnalytics,
  getOverviewAnalytics,
  parseAnalyticsRange,
} from "../services/analytics_service.js";
import {
  enqueueClickEvent,
  flushAnalyticsStreamNow,
  getStreamPipelineMetrics,
} from "../services/analytics_stream_service.js";
import type { CreateUrlRecord } from "../types/url_types.js";
import { createUrlSchema, type CreateUrlInput } from "../validations/url_val.js";
import { formatZodError } from "../utils/zodError.js";
import { cronSecret, frontendUrl, neverExpiresAt } from "../config/constants.js";
import { isReservedEndpoint } from "../utils/reservedEndpoints.js";
import { runInBackground } from "../utils/background.js";
import { buildClickStreamEvent } from "../utils/clickTelemetry.js";

export const createUrlController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const urlData = createUrlSchema.safeParse(req.body);
  if (!urlData.success) {
    throw new ExpressError(`Validation error: ${formatZodError(urlData.error)}`, 400);
  }

  const { originalUrl, expiresAt, customAlias }: CreateUrlInput = urlData.data;
  const expiresAtDate =
    expiresAt === 0 ? new Date(neverExpiresAt) : new Date(Date.now() + expiresAt * 1000);
  if (expiresAt > 0 && expiresAtDate.getTime() <= Date.now()) {
    throw new ExpressError("Expiration time must be in the future", 400);
  }

  const userId = req.user?.userId;
  const urlToSave: CreateUrlRecord = {
    originalUrl,
    expiresAt: expiresAtDate,
    ...(userId ? { userId } : {}),
  };

  const shortId = await createUrlService(urlToSave, customAlias);

  // Store in cache with TTL + owner userId so cache hits attribute analytics without DB reads
  await setCachedUrl(shortId, urlToSave.originalUrl, urlToSave.expiresAt, userId);

  // Add new shortId to Bloom filter in background (kept alive on Vercel via waitUntil)
  runInBackground(() => addToBloom(shortId), "bloom-add");

  res.status(201).send({ shortId });
};

export const redirectUrlController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { shortId } = req.params;

  // Fast negative check using Bloom filter to avoid unnecessary DB lookups
  const mightExist = await mightExistInBloom(shortId);
  if (!mightExist) {
    res.redirect(`${frontendUrl}/not-found`);
    return;
  }

  const cached = await getCachedUrl(shortId);
  let originalUrl = "";
  let ownerUserId: string | undefined = cached?.userId;

  if (cached) {
    originalUrl = cached.originalUrl;
  } else {
    const url = await findUrlByShortIdDB(shortId);
    if (!url || new Date(url.expiresAt).getTime() <= Date.now()) {
      res.redirect(`${frontendUrl}/not-found`);
      return;
    }

    originalUrl = url.originalUrl;
    ownerUserId = url.userId ? String(url.userId) : undefined;

    // Populate cache asynchronously without delaying the 302 redirect
    runInBackground(
      () => setCachedUrl(shortId, originalUrl, url.expiresAt, ownerUserId),
      "cache-populate"
    );
  }

  // Capture request telemetry synchronously before flushing response, then stream asynchronously
  const clickEvent = buildClickStreamEvent(req, shortId, originalUrl, ownerUserId);
  runInBackground(() => enqueueClickEvent(clickEvent), "analytics-stream-enqueue");

  res.redirect(originalUrl);
};

export const getAllUrlsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const cursor = req.query.cursor as string | undefined;
  const limit = parseInt(req.query.limit as string) || 20;

  const urls = await getAllUrlsDB(cursor, limit);
  const hasMore = urls.length === limit;
  const nextCursor = hasMore ? urls[urls.length - 1]._id : null;

  res.status(200).json({ urls, nextCursor, hasMore });
};

export const getMyUrlsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ExpressError("Unauthorized", 401);
  }

  const cursor = req.query.cursor as string | undefined;
  const limit = parseInt(req.query.limit as string) || 20;

  const urls = await getUrlsByUserIdDB(userId, cursor, limit);
  const hasMore = urls.length === limit;
  const nextCursor = hasMore ? urls[urls.length - 1]._id : null;

  res.status(200).json({ urls, nextCursor, hasMore });
};

export const getAnalyticsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ExpressError("Unauthorized", 401);
  }

  const range = parseAnalyticsRange(req.query.range);
  const analytics = await getOverviewAnalytics(userId, range);
  res.status(200).json(analytics);
};

export const getLinkAnalyticsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ExpressError("Unauthorized", 401);
  }

  const shortId = String(req.params.shortId ?? "").trim();
  if (!shortId) {
    throw new ExpressError("Short ID is required", 400);
  }

  const range = parseAnalyticsRange(req.query.range);
  const analytics = await getLinkAnalytics(userId, shortId, range);
  res.status(200).json(analytics);
};

export const flushAnalyticsStreamController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const authHeader = req.get("authorization") || "";
  const hasValidCronSecret =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  if (!req.user?.userId && !hasValidCronSecret) {
    throw new ExpressError("Unauthorized", 401);
  }

  const result = await flushAnalyticsStreamNow({
    maxBatches: 15,
    includeReclaim: true,
  });
  const pipeline = await getStreamPipelineMetrics();

  res.status(200).json({
    ...result,
    pipeline,
  });
};

export const checkAliasAvailabilityController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const alias = String(req.query.alias ?? "").trim();

  if (!alias) {
    throw new ExpressError("Alias is required", 400);
  }

  if (isReservedEndpoint(alias)) {
    res.status(200).json({
      available: false,
      message: "This alias is reserved and cannot be used",
    });
    return;
  }

  const isInUse = await isAliasInUseDB(alias);

  res.status(200).json({
    available: !isInUse,
    message: isInUse ? "Alias is already in use" : "Alias is available",
  });
};
