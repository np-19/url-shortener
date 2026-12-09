import { timingSafeEqual } from "crypto";
import { Request, Response } from "express";
import { createUrlService } from "../services/url_service.js";
import { ExpressError } from "../utils/expressError.js";
import {
  findUrlByShortIdDB,
  getUrlsByUserIdDB,
  isAliasInUseDB,
  softDeleteUrlByShortIdDB,
  updateUrlByShortIdDB,
  type UrlStatusFilter,
} from "../dao/url_dao.js";
import {
  deleteCachedUrl,
  getCachedUrl,
  invalidateCachedUserStats,
  setCachedNotFound,
  setCachedUrl,
} from "../services/cache_service.js";
import {
  addToCuckoo,
  getCuckooStatus,
  mightExistInCuckoo,
  rebuildCuckooFilter,
  removeFromCuckoo,
} from "../services/cuckoo_service.js";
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
import {
  createUrlSchema,
  updateUrlSchema,
  type CreateUrlInput,
  type UpdateUrlInput,
} from "../validations/url_val.js";
import { formatZodError } from "../utils/zodError.js";
import { cronSecret, frontendUrl, neverExpiresAt } from "../config/constants.js";
import { isReservedEndpoint } from "../utils/reservedEndpoints.js";
import { runInBackground } from "../utils/background.js";
import { buildClickStreamEvent } from "../utils/clickTelemetry.js";

const assertNotSelfRedirect = (targetUrl: string, req: Request): void => {
  try {
    const parsedTarget = new URL(targetUrl);
    const targetHost = parsedTarget.host.toLowerCase();
    const requestHost = (req.get("host") || "").toLowerCase();

    if (requestHost && targetHost === requestHost) {
      throw new ExpressError("Destination URL cannot point to this shortener domain", 400);
    }

    if (frontendUrl) {
      try {
        const frontendHost = new URL(frontendUrl).host.toLowerCase();
        if (frontendHost && targetHost === frontendHost) {
          throw new ExpressError("Destination URL cannot point to this application domain", 400);
        }
      } catch (err) {
        if (err instanceof ExpressError) throw err;
      }
    }
  } catch (err) {
    if (err instanceof ExpressError) throw err;
    throw new ExpressError("Invalid destination URL", 400);
  }
};

export const createUrlController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const urlData = createUrlSchema.safeParse(req.body);
  if (!urlData.success) {
    throw new ExpressError(`Validation error: ${formatZodError(urlData.error)}`, 400);
  }

  const { originalUrl, expiresAt, customAlias }: CreateUrlInput = urlData.data;
  assertNotSelfRedirect(originalUrl, req);

  const expiresAtDate =
    expiresAt === 0 ? new Date(neverExpiresAt) : new Date(Date.now() + expiresAt * 1000);
  if (
    !Number.isFinite(expiresAtDate.getTime()) ||
    (expiresAt > 0 && expiresAtDate.getTime() <= Date.now())
  ) {
    throw new ExpressError("Expiration time must be a valid future date", 400);
  }

  const userId = req.user?.userId;
  const urlToSave: CreateUrlRecord = {
    originalUrl,
    expiresAt: expiresAtDate,
    ...(userId ? { userId } : {}),
  };

  const shortId = await createUrlService(urlToSave, customAlias);

  // Store in cache with bounded safety TTL + owner userId so cache hits attribute analytics without DB reads
  await setCachedUrl(shortId, urlToSave.originalUrl, urlToSave.expiresAt, userId);
  runInBackground(() => invalidateCachedUserStats(userId), "stats-cache-invalidate");

  // Register slug in shared Redis Cuckoo filter (idempotent CF.ADDNX);
  // awaited on write path so immediate cache-miss redirects never see a false negative.
  await addToCuckoo(shortId);

  res.status(201).send({ shortId });
};

export const updateUrlController = async (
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

  const parsed = updateUrlSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ExpressError(`Validation error: ${formatZodError(parsed.error)}`, 400);
  }

  const { originalUrl, expiresAt }: UpdateUrlInput = parsed.data;
  const updates: { originalUrl?: string; expiresAt?: Date } = {};

  if (originalUrl !== undefined) {
    assertNotSelfRedirect(originalUrl, req);
    updates.originalUrl = originalUrl;
  }

  if (expiresAt !== undefined) {
    const expiresAtDate =
      expiresAt === 0 ? new Date(neverExpiresAt) : new Date(Date.now() + expiresAt * 1000);
    if (
      !Number.isFinite(expiresAtDate.getTime()) ||
      (expiresAt > 0 && expiresAtDate.getTime() <= Date.now())
    ) {
      throw new ExpressError("Expiration time must be a valid future date", 400);
    }
    updates.expiresAt = expiresAtDate;
  }

  const updated = await updateUrlByShortIdDB(shortId, userId, updates);
  if (!updated) {
    throw new ExpressError("Link not found or already expired", 404);
  }

  // Invalidate Redis cache AFTER MongoDB write succeeds so next redirect reads fresh data
  await deleteCachedUrl(shortId);
  if (updates.expiresAt !== undefined) {
    runInBackground(() => invalidateCachedUserStats(userId), "stats-cache-invalidate");
  }

  res.status(200).json({ url: updated });
};

export const deleteUrlController = async (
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

  const deleted = await softDeleteUrlByShortIdDB(shortId, userId);
  if (!deleted) {
    throw new ExpressError("Link not found", 404);
  }

  // Remove live cache entry, write short negative-cache tombstone, and remove from Cuckoo filter.
  // Safe to call CF.DEL here because softDeleteUrlByShortIdDB guarantees at-most-once deletion.
  await deleteCachedUrl(shortId);
  await setCachedNotFound(shortId);
  runInBackground(() => invalidateCachedUserStats(userId), "stats-cache-invalidate");
  runInBackground(() => removeFromCuckoo(shortId), "cuckoo-del");

  res.status(200).json({ deleted: true, shortId });
};

const buildNotFoundRedirectUrl = (shortId: string, reason: "missing" | "expired"): string => {
  const base = frontendUrl.replace(/\/$/, "");
  const params = new URLSearchParams({ slug: shortId, reason });
  return `${base}/not-found?${params.toString()}`;
};

export const redirectUrlController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { shortId } = req.params;

  // Prevent browser/CDN caching so edits, deletions, and click analytics always stay accurate
  res.setHeader("Cache-Control", "no-store");

  const cacheResult = await getCachedUrl(shortId);
  if (cacheResult.status === "not_found") {
    res.redirect(302, buildNotFoundRedirectUrl(shortId, "missing"));
    return;
  }

  let originalUrl = "";
  let ownerUserId: string | undefined;

  if (cacheResult.status === "hit") {
    originalUrl = cacheResult.data.originalUrl;
    ownerUserId = cacheResult.data.userId;
  } else {
    // Only check Cuckoo filter on cache miss so hot redirects stay at 1 Redis RTT
    const mightExist = await mightExistInCuckoo(shortId);
    if (!mightExist) {
      runInBackground(() => setCachedNotFound(shortId), "cache-negative");
      res.redirect(302, buildNotFoundRedirectUrl(shortId, "missing"));
      return;
    }

    const url = await findUrlByShortIdDB(shortId);
    if (!url || url.deletedAt) {
      // Never call CF.DEL here: concurrent reads on a false-positive miss
      // could trigger duplicate CF.DEL and corrupt a colliding live fingerprint.
      runInBackground(() => setCachedNotFound(shortId), "cache-negative");
      res.redirect(302, buildNotFoundRedirectUrl(shortId, "missing"));
      return;
    }

    if (new Date(url.expiresAt).getTime() <= Date.now()) {
      runInBackground(() => setCachedNotFound(shortId), "cache-negative");
      res.redirect(302, buildNotFoundRedirectUrl(shortId, "expired"));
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

  res.redirect(302, originalUrl);
};

export const getMyUrlsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ExpressError("Unauthorized", 401);
  }

  const cursor = typeof req.query.cursor === "string" ? req.query.cursor.trim() : undefined;
  const parsedLimit = parseInt(String(req.query.limit ?? ""), 10);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 20;
  const search = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
  const rawStatus = typeof req.query.status === "string" ? req.query.status.trim().toLowerCase() : "all";
  const status: UrlStatusFilter =
    rawStatus === "active" || rawStatus === "expiring" || rawStatus === "expired"
      ? rawStatus
      : "all";

  const { urls, nextCursor, hasMore } = await getUrlsByUserIdDB(userId, {
    cursor,
    limit,
    search,
    status,
  });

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

export const hasValidCronSecretHeader = (authHeader: string, expectedSecret: string = cronSecret): boolean => {
  if (!expectedSecret) {
    return false;
  }
  const expectedHeader = `Bearer ${expectedSecret}`;
  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
};

export const flushAnalyticsStreamController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const authHeader = req.get("authorization") || "";
  if (!hasValidCronSecretHeader(authHeader)) {
    throw new ExpressError("Forbidden", 403);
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

export const rebuildCuckooFilterController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const authHeader = req.get("authorization") || "";
  if (!hasValidCronSecretHeader(authHeader)) {
    throw new ExpressError("Forbidden", 403);
  }

  const result = await rebuildCuckooFilter();
  res.status(200).json({
    ...result,
    status: getCuckooStatus(),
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
