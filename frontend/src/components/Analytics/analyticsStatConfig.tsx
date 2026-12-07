import type { AnalyticsData } from '../../hooks/useAnalytics';
import type { AnalyticsStatCardProps } from './AnalyticsStatCard';

export const getAnalyticsStatConfig = (analytics: AnalyticsData): AnalyticsStatCardProps[] => {
  const uniquePct =
    analytics.humanClicks > 0
      ? Math.min(100, Math.round((analytics.uniqueClicks / analytics.humanClicks) * 100))
      : 0;
  const botPct =
    analytics.windowClicks > 0
      ? Math.round((analytics.botClicks / analytics.windowClicks) * 100)
      : 0;

  return [
    {
      title: `Clicks (${analytics.range.toUpperCase()})`,
      value: analytics.windowClicks.toLocaleString(),
      description: `${analytics.totalClicks.toLocaleString()} all-time redirects`,
      badge: `${analytics.averageClicks} avg/link`,
      iconBackgroundClassName: 'border-forest-100 bg-forest-50',
      iconClassName: 'text-forest-600',
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
          />
        </svg>
      ),
    },
    {
      title: 'Unique Visitors',
      value: analytics.uniqueClicks.toLocaleString(),
      description: 'HyperLogLog deduplicated humans',
      badge: analytics.humanClicks > 0 ? `${uniquePct}% unique` : undefined,
      iconBackgroundClassName: 'border-emerald-100 bg-emerald-50',
      iconClassName: 'text-emerald-600',
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
    },
    {
      title: 'Human vs. Bot Hits',
      value: analytics.humanClicks.toLocaleString(),
      description: `${analytics.botClicks.toLocaleString()} bot / chat-preview hits`,
      badge: analytics.windowClicks > 0 ? `${botPct}% bots` : undefined,
      iconBackgroundClassName: 'border-amber-100 bg-amber-50',
      iconClassName: 'text-amber-600',
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
          />
        </svg>
      ),
    },
    {
      title: 'Active Short Links',
      value: analytics.activeUrls.toLocaleString(),
      description: `${analytics.totalUrls.toLocaleString()} total created links`,
      badge: analytics.topReferrer ? `Top: ${analytics.topReferrer}` : undefined,
      iconBackgroundClassName: 'border-indigo-100 bg-indigo-50',
      iconClassName: 'text-indigo-600',
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
          />
        </svg>
      ),
    },
  ];
};
