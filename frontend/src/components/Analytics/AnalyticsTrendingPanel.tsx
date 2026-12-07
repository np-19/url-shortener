import type { TrendingUrl } from '../../hooks/useAnalytics';
import AnalyticsEmptyTrends from './AnalyticsEmptyTrends';
import AnalyticsTrendingItem from './AnalyticsTrendingItem';

interface AnalyticsTrendingPanelProps {
  trending: TrendingUrl[];
  onCopy: (shortId: string) => void;
}

const AnalyticsTrendingPanel = ({ trending, onCopy }: AnalyticsTrendingPanelProps) => (
  <div className="rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
    <div className="mb-3 flex items-center justify-between border-b border-silver-100 pb-3">
      <div className="flex items-center gap-2">
        <svg className="h-4 w-4 text-forest-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
          />
        </svg>
        <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">
          Top Performing Links
        </h3>
      </div>
      <span className="text-[11px] font-medium text-silver-400">
        Select any link for full telemetry drilldown
      </span>
    </div>

    {trending.length === 0 ? (
      <AnalyticsEmptyTrends />
    ) : (
      <div className="divide-y divide-silver-100/70">
        {trending.map((url, index) => (
          <AnalyticsTrendingItem key={url.shortId} url={url} index={index} onCopy={onCopy} />
        ))}
      </div>
    )}
  </div>
);

export default AnalyticsTrendingPanel;
