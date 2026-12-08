import constants from '../configs/constants';

const EXPIRING_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export type LinkStatus = 'active' | 'expiring' | 'expired';

export const formatDate = (
  dateString: string | number,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
) => new Date(dateString).toLocaleDateString('en-US', options);

export const isNeverExpires = (expiresAt: string) => expiresAt === constants.neverExpiresAt;

export const getLinkStatus = (expiresAt: string): LinkStatus => {
  if (isNeverExpires(expiresAt)) return 'active';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'expired';
  if (diff <= EXPIRING_THRESHOLD_MS) return 'expiring';
  return 'active';
};

export function extractUrlParts(rawUrl: string): { host: string; path: string; initial: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { host: 'destination', path: '', initial: 'L' };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = `${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}${parsed.hash}`;
    const initial = (host[0] ?? 'L').toUpperCase();
    return { host, path, initial };
  } catch {
    const cleaned = trimmed.replace(/^https?:\/\//i, '');
    const slashIdx = cleaned.indexOf('/');
    const host = slashIdx === -1 ? cleaned : cleaned.slice(0, slashIdx);
    const path = slashIdx === -1 ? '' : cleaned.slice(slashIdx);
    const initial = (host[0] ?? 'L').toUpperCase();
    return { host: host || trimmed, path, initial };
  }
}

export function formatRelativeTime(dateString: string | number): string {
  const ts = new Date(dateString).getTime();
  if (Number.isNaN(ts)) return String(dateString);
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 45) return 'just now';
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days <= 60) return `${days}d ago`;
  return formatDate(ts, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatExpiryCountdown(expiresAt: string): string {
  if (isNeverExpires(expiresAt)) return 'Never';
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return expiresAt;
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Expired';
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m left`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h left`;
  const days = Math.round(hrs / 24);
  if (days <= 90) return `${days}d left`;
  return formatDate(target, { month: 'short', day: 'numeric', year: 'numeric' });
}
