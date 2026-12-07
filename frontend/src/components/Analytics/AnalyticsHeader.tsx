import type { AnalyticsRange } from '../../hooks/useAnalytics';
import { RANGE_OPTIONS } from '../../utils/analyticsFormatters';
import { formatDate } from '../../utils/url';

interface AnalyticsHeaderProps {
  title?: string;
  subtitle?: string;
  lastUpdated: number;
  range: AnalyticsRange;
  onRangeChange: (range: AnalyticsRange) => void;
  onRefresh: () => void;
  refreshing?: boolean;
}

const AnalyticsHeader = ({
  title = 'Analytics',
  subtitle,
  lastUpdated,
  range,
  onRangeChange,
  onRefresh,
  refreshing = false,
}: AnalyticsHeaderProps) => (
  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
    <div>
      <h2 className="text-2xl font-black tracking-tight text-silver-900 sm:text-3xl">{title}</h2>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-silver-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-forest-500" />
          </span>
          Updated{' '}
          {formatDate(lastUpdated, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
        {subtitle && (
          <>
            <span className="text-silver-300">•</span>
            <span className="text-silver-500">{subtitle}</span>
          </>
        )}
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-2.5">
      {/* Range segmented control */}
      <div
        className="inline-flex items-center rounded-xl border border-silver-200 bg-white/90 p-1 shadow-2xs"
        role="tablist"
        aria-label="Analytics time range"
      >
        {RANGE_OPTIONS.map((opt) => {
          const active = opt.value === range;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              title={opt.description}
              onClick={() => onRangeChange(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-forest-500 text-white shadow-2xs'
                  : 'text-silver-500 hover:bg-beige-100/70 hover:text-silver-800'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Refresh button */}
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className={`group inline-flex items-center gap-1.5 rounded-xl border border-silver-200 bg-white px-3.5 py-2 text-xs font-bold text-silver-700 transition-all cursor-pointer ${
          refreshing ? 'cursor-not-allowed opacity-50' : 'hover:bg-beige-50 hover:shadow-2xs'
        }`}
      >
        <svg
          className={`h-3.5 w-3.5 text-silver-500 transition-transform duration-500 ${
            refreshing ? 'animate-spin' : 'group-hover:rotate-180'
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
        <span>{refreshing ? 'Syncing…' : 'Refresh'}</span>
      </button>
    </div>
  </div>
);

export default AnalyticsHeader;
