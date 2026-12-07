import { createHash } from 'crypto';
import type { Request } from 'express';
import { geolocation } from '@vercel/functions';
import { analyticsVisitorHashSalt, frontendUrl } from '../config/constants.js';
import type { ClickStreamEvent, DeviceCategory } from '../types/analytics_types.js';

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|slackbot|whatsapp|discordbot|telegrambot|twitterbot|facebookexternalhit|facebot|linkedinbot|pinterest|embedly|quora link preview|showyoubot|outbrain|vkshare|w3c_validator|skypeuripreview|applebot|googlebot|bingbot|yandex|baiduspider|duckduckbot|ahrefsbot|semrushbot|mj12bot|headlesschrome|phantomjs|prerender|lighthouse|curl\/|wget\/|python-requests|python-httpx|go-http-client|java\/|okhttp|postmanruntime|insomnia/i;

const REFERRER_ALIASES: Record<string, string> = {
  't.co': 'x.com',
  'twitter.com': 'x.com',
  'mobile.twitter.com': 'x.com',
  'lnkd.in': 'linkedin.com',
  'l.linkedin.com': 'linkedin.com',
  'youtu.be': 'youtube.com',
  'm.youtube.com': 'youtube.com',
  'fb.me': 'facebook.com',
  'l.facebook.com': 'facebook.com',
  'lm.facebook.com': 'facebook.com',
  'm.facebook.com': 'facebook.com',
  'l.instagram.com': 'instagram.com',
  'out.reddit.com': 'reddit.com',
  'old.reddit.com': 'reddit.com',
};

const VALID_HOST_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const VALID_UTM_PATTERN = /^[a-z0-9._-]{1,48}$/i;

const getSafeSelfHosts = (): Set<string> => {
  const hosts = new Set<string>(['localhost', '127.0.0.1']);
  try {
    if (frontendUrl && frontendUrl !== 'undefined') {
      hosts.add(new URL(frontendUrl).hostname.toLowerCase().replace(/^www\./, ''));
    }
  } catch {
    // Ignore invalid FRONTEND_URL
  }
  return hosts;
};

const SELF_HOSTS = getSafeSelfHosts();

export const detectBotUserAgent = (userAgent: string): boolean => {
  if (!userAgent || userAgent.trim().length === 0) {
    return false;
  }
  return BOT_UA_PATTERN.test(userAgent);
};

export const parseClientEnvironment = (
  userAgent: string,
  secChUaMobile?: string
): { device: DeviceCategory; browser: string; os: string; isBot: boolean } => {
  const isBot = detectBotUserAgent(userAgent);
  if (isBot) {
    return { device: 'bot', browser: 'Bot', os: 'Bot', isBot: true };
  }

  const ua = userAgent.toLowerCase();

  // Device classification
  let device: DeviceCategory = 'desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    device = 'tablet';
  } else if (
    secChUaMobile === '?1' ||
    /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i.test(ua)
  ) {
    device = 'mobile';
  }

  // Browser classification (order matters because Chromium browsers also contain Chrome & Safari tokens)
  let browser = 'Other';
  if (/edg\/|edga\/|edgios\//i.test(ua)) {
    browser = 'Edge';
  } else if (/opr\/|opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/samsungbrowser\//i.test(ua)) {
    browser = 'Samsung Internet';
  } else if (/firefox\/|fxios\//i.test(ua)) {
    browser = 'Firefox';
  } else if (/chrome\/|crios\/|chromium\//i.test(ua)) {
    browser = 'Chrome';
  } else if (/safari\//i.test(ua)) {
    browser = 'Safari';
  }

  // OS classification (check iOS/Android before macOS/Linux since Android UAs include 'Linux' and iPad UAs may include 'Mac')
  let os = 'Other';
  if (/iphone|ipad|ipod/i.test(ua)) {
    os = 'iOS';
  } else if (/android/i.test(ua)) {
    os = 'Android';
  } else if (/windows nt|windows/i.test(ua)) {
    os = 'Windows';
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = 'macOS';
  } else if (/cros/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/linux|ubuntu|fedora|debian/i.test(ua)) {
    os = 'Linux';
  }

  return { device, browser, os, isBot: false };
};

export const extractCountryCode = (req: Request): string => {
  const candidates: Array<string | undefined> = [
    req.get('x-vercel-ip-country'),
    req.get('cf-ipcountry'),
    req.get('cloudfront-viewer-country'),
    req.get('x-country-code'),
    process.env.NODE_ENV !== 'production' ? req.get('x-debug-country') : undefined,
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const code = raw.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1') {
      return code;
    }
  }

  try {
    const geo = geolocation(req as any);
    if (geo?.country) {
      const code = geo.country.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1') {
        return code;
      }
    }
  } catch {
    // Ignore when not running under Vercel Edge/Functions headers
  }

  return 'Unknown';
};

export const extractNormalizedReferrer = (req: Request): string => {
  const rawRef = req.get('referer') || req.get('referrer');
  if (!rawRef) {
    return 'Direct';
  }

  try {
    const parsed = new URL(rawRef);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host) {
      return 'Direct';
    }

    const requestHost = (req.get('host') || '').split(':')[0].toLowerCase().replace(/^www\./, '');
    if (host === requestHost || SELF_HOSTS.has(host)) {
      return 'Direct';
    }

    const aliased = REFERRER_ALIASES[host] ?? host;
    if (aliased.length <= 64 && VALID_HOST_PATTERN.test(aliased)) {
      return aliased;
    }
    return 'Other';
  } catch {
    return 'Other';
  }
};

const sanitizeUtmValue = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  const cleaned = trimmed.slice(0, 48);
  return VALID_UTM_PATTERN.test(cleaned) ? cleaned : 'other';
};

export const extractUtmParameters = (
  req: Request,
  originalUrl: string
): { utmSource?: string; utmMedium?: string; utmCampaign?: string } => {
  let utmSource = sanitizeUtmValue(req.query.utm_source);
  let utmMedium = sanitizeUtmValue(req.query.utm_medium);
  let utmCampaign = sanitizeUtmValue(req.query.utm_campaign);

  if (!utmSource && !utmMedium && !utmCampaign) {
    try {
      const dest = new URL(originalUrl);
      utmSource = sanitizeUtmValue(dest.searchParams.get('utm_source') ?? undefined);
      utmMedium = sanitizeUtmValue(dest.searchParams.get('utm_medium') ?? undefined);
      utmCampaign = sanitizeUtmValue(dest.searchParams.get('utm_campaign') ?? undefined);
    } catch {
      // Ignore malformed URLs
    }
  }

  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
  };
};

const extractClientIp = (req: Request): string => {
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  return req.ip || req.socket?.remoteAddress || '0.0.0.0';
};

/**
 * Generates an irreversible, daily-rotating visitor digest for privacy-safe
 * HyperLogLog cardinality estimation—raw IP addresses are never persisted.
 */
export const computeDailyVisitorHash = (
  clientIp: string,
  userAgent: string,
  timestampMs: number
): string => {
  const utcDay = new Date(timestampMs).toISOString().slice(0, 10);
  return createHash('sha256')
    .update(`${clientIp}|${userAgent}|${utcDay}|${analyticsVisitorHashSalt}`)
    .digest('hex')
    .slice(0, 24);
};

export const buildClickStreamEvent = (
  req: Request,
  shortId: string,
  originalUrl: string,
  userId?: string
): ClickStreamEvent => {
  const timestamp = Date.now();
  const userAgent = req.get('user-agent') || '';
  const secChUaMobile = req.get('sec-ch-ua-mobile') || undefined;
  const { device, browser, os, isBot } = parseClientEnvironment(userAgent, secChUaMobile);
  const country = extractCountryCode(req);
  const referrer = extractNormalizedReferrer(req);
  const utms = extractUtmParameters(req, originalUrl);
  const clientIp = extractClientIp(req);
  const visitorHash = computeDailyVisitorHash(clientIp, userAgent, timestamp);

  return {
    shortId,
    ...(userId ? { userId } : {}),
    timestamp,
    country,
    referrer,
    device,
    browser,
    os,
    isBot,
    visitorHash,
    ...utms,
  };
};
