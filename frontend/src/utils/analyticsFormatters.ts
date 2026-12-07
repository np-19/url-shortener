import type { AnalyticsRange, BucketGranularity } from '../hooks/useAnalytics';

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

export const countryCodeToFlag = (code: string): string => {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) {
    return '🌐';
  }
  const first = 0x1f1e6 + (upper.charCodeAt(0) - 65);
  const second = 0x1f1e6 + (upper.charCodeAt(1) - 65);
  return String.fromCodePoint(first, second);
};

export const formatCountryLabel = (code: string): { flag: string; name: string } => {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper) || upper === 'UNKNOWN') {
    return { flag: '🌐', name: 'Unknown / Local Network' };
  }

  let name = upper;
  try {
    name = regionDisplayNames?.of(upper) ?? upper;
  } catch {
    name = upper;
  }

  return {
    flag: countryCodeToFlag(upper),
    name,
  };
};

export const formatBucketTick = (bucketIso: string, granularity: BucketGranularity): string => {
  const d = new Date(bucketIso);
  if (Number.isNaN(d.getTime())) {
    return bucketIso;
  }

  if (granularity === 'hour') {
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      hour12: true,
    });
  }

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

export const formatBucketTooltipTitle = (
  bucketIso: string,
  granularity: BucketGranularity
): string => {
  const d = new Date(bucketIso);
  if (Number.isNaN(d.getTime())) {
    return bucketIso;
  }

  if (granularity === 'hour') {
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }

  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string; description: string }> = [
  { value: '24h', label: '24H', description: 'Last 24 hours (hourly)' },
  { value: '7d', label: '7D', description: 'Last 7 days' },
  { value: '30d', label: '30D', description: 'Last 30 days' },
  { value: '90d', label: '90D', description: 'Last 90 days' },
];
