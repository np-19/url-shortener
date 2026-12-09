import { createHash } from 'crypto';
import { createRequire } from 'module';
import { isIP } from 'net';
import path from 'path';
import type { Request } from 'express';
import { geolocation } from '@vercel/functions';
import { analyticsVisitorHashSalt, frontendUrl } from '../config/constants.js';
import type { ClickStreamEvent, DeviceCategory } from '../types/analytics_types.js';

type GeoIpModule = { lookup: (ip: string) => { country?: string } | null };
let geoipModule: GeoIpModule | null | undefined;

const getGeoIp = (): GeoIpModule | null => {
  if (geoipModule !== undefined) return geoipModule;
  // On Vercel, x-vercel-ip-country / geolocation() resolves country at the edge and .dat files aren't bundled
  if (process.env.VERCEL === '1') {
    geoipModule = null;
    return null;
  }
  try {
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    geoipModule = req('geoip-country') as GeoIpModule;
  } catch {
    geoipModule = null;
  }
  return geoipModule;
};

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

const BROWSER_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/edg\/|edga\/|edgios\//i, 'Edge'],
  [/opr\/|opera/i, 'Opera'],
  [/samsungbrowser\//i, 'Samsung Internet'],
  [/firefox\/|fxios\//i, 'Firefox'],
  [/chrome\/|crios\/|chromium\//i, 'Chrome'],
  [/safari\//i, 'Safari'],
];

const OS_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/iphone|ipad|ipod/i, 'iOS'],
  [/android/i, 'Android'],
  [/windows nt|windows/i, 'Windows'],
  [/mac os x|macintosh/i, 'macOS'],
  [/cros/i, 'ChromeOS'],
  [/linux|ubuntu|fedora|debian/i, 'Linux'],
];

const VALID_HOST_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const VALID_UTM_PATTERN = /^[a-z0-9._-]{1,48}$/i;

const SELF_HOSTS = (() => {
  const hosts = new Set<string>(['localhost', '127.0.0.1']);
  try {
    if (frontendUrl && frontendUrl !== 'undefined') {
      hosts.add(new URL(frontendUrl).hostname.toLowerCase().replace(/^www\./, ''));
    }
  } catch {
    // Ignore invalid FRONTEND_URL
  }
  return hosts;
})();

const matchRule = (ua: string, rules: ReadonlyArray<readonly [RegExp, string]>): string => {
  for (const [pattern, label] of rules) {
    if (pattern.test(ua)) return label;
  }
  return 'Other';
};

const parseClientEnvironment = (
  userAgent: string,
  secChUaMobile?: string
): { device: DeviceCategory; browser: string; os: string; isBot: boolean } => {
  if (userAgent.trim().length > 0 && BOT_UA_PATTERN.test(userAgent)) {
    return { device: 'bot', browser: 'Bot', os: 'Bot', isBot: true };
  }

  const ua = userAgent.toLowerCase();
  let device: DeviceCategory = 'desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    device = 'tablet';
  } else if (
    secChUaMobile === '?1' ||
    /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i.test(ua)
  ) {
    device = 'mobile';
  }

  return {
    device,
    browser: matchRule(ua, BROWSER_RULES),
    os: matchRule(ua, OS_RULES),
    isBot: false,
  };
};

const normalizeCountryCode = (raw?: string | null): string | null => {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1' ? code : null;
};

const extractClientIp = (req: Request): string => {
  // Rely on Express's `trust proxy` setting (req.ip) rather than raw x-forwarded-for[0],
  // which is trivially spoofable by clients.
  const rawIp = (req.ip || req.socket?.remoteAddress || '0.0.0.0').trim();
  const normalized = rawIp.replace(/^::ffff:/i, '');
  return normalized.length <= 45 && isIP(normalized) !== 0 ? normalized : '0.0.0.0';
};

const isPrivateOrLoopbackIp = (ip: string): boolean => {
  if (!ip || ip === '0.0.0.0' || ip === '::1' || ip === '::') return true;
  if (ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) {
    return true;
  }
  const match172 = ip.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  const lower = ip.toLowerCase();
  return lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd');
};

const extractCountryCode = (req: Request, clientIp: string): string => {
  const candidates = [
    process.env.VERCEL === '1' ? req.get('x-vercel-ip-country') : undefined,
    process.env.NODE_ENV !== 'production' ? req.get('x-debug-country') : undefined,
  ];

  for (const raw of candidates) {
    const code = normalizeCountryCode(raw);
    if (code) return code;
  }

  if (process.env.VERCEL === '1') {
    try {
      const geo = geolocation(req as any);
      const code = normalizeCountryCode(geo?.country);
      if (code) return code;
    } catch {
      // Ignore when not running under Vercel Edge/Functions headers
    }
  }

  if (clientIp.length <= 45 && isIP(clientIp) !== 0 && !isPrivateOrLoopbackIp(clientIp)) {
    try {
      const match = getGeoIp()?.lookup(clientIp);
      const code = normalizeCountryCode(match?.country);
      if (code) return code;
    } catch {
      // Ignore malformed IP or lookup errors
    }
  }

  return 'Unknown';
};

const extractNormalizedReferrer = (req: Request): string => {
  const rawRef = req.get('referer') || req.get('referrer');
  if (!rawRef) return 'Direct';

  try {
    const host = new URL(rawRef).hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return 'Direct';

    const requestHost = (req.get('host') || '').split(':')[0].toLowerCase().replace(/^www\./, '');
    if (host === requestHost || SELF_HOSTS.has(host)) return 'Direct';

    const aliased = REFERRER_ALIASES[host] ?? host;
    return aliased.length <= 64 && VALID_HOST_PATTERN.test(aliased) ? aliased : 'Other';
  } catch {
    return 'Other';
  }
};

const sanitizeUtmValue = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().toLowerCase().slice(0, 48);
  if (!trimmed) return undefined;
  return VALID_UTM_PATTERN.test(trimmed) ? trimmed : 'other';
};

const extractUtmParameters = (
  req: Request,
  originalUrl: string
): { utmSource?: string; utmMedium?: string; utmCampaign?: string } => {
  let utmSource = sanitizeUtmValue(req.query.utm_source);
  let utmMedium = sanitizeUtmValue(req.query.utm_medium);
  let utmCampaign = sanitizeUtmValue(req.query.utm_campaign);

  if (!utmSource && !utmMedium && !utmCampaign) {
    try {
      const dest = new URL(originalUrl);
      utmSource = sanitizeUtmValue(dest.searchParams.get('utm_source'));
      utmMedium = sanitizeUtmValue(dest.searchParams.get('utm_medium'));
      utmCampaign = sanitizeUtmValue(dest.searchParams.get('utm_campaign'));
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

const computeDailyVisitorHash = (clientIp: string, userAgent: string, timestampMs: number): string => {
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
  const clientIp = extractClientIp(req);
  const userAgent = req.get('user-agent') || '';
  const { device, browser, os, isBot } = parseClientEnvironment(
    userAgent,
    req.get('sec-ch-ua-mobile') || undefined
  );

  return {
    shortId,
    ...(userId ? { userId } : {}),
    timestamp,
    country: extractCountryCode(req, clientIp),
    referrer: extractNormalizedReferrer(req),
    device,
    browser,
    os,
    isBot,
    visitorHash: computeDailyVisitorHash(clientIp, userAgent, timestamp),
    ...extractUtmParameters(req, originalUrl),
  };
};
