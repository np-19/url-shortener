import { RefreshCw } from 'lucide-react';
import type { AnalyticsRange } from '../../hooks/useAnalytics';
import { RANGE_OPTIONS } from '../../utils/analyticsFormatters';
import { Button } from '../ui/Button';
import { Tabs, TabsList, TabsTrigger } from '../ui/Tabs';

export function RangeRefreshBar({
  range,
  onRangeChange,
  isRefreshing,
  onRefresh,
}: {
  range: AnalyticsRange;
  onRangeChange: (range: AnalyticsRange) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs value={range} onValueChange={(v) => onRangeChange(v as AnalyticsRange)}>
        <TabsList>
          {RANGE_OPTIONS.map((opt) => (
            <TabsTrigger key={opt.value} value={opt.value} className="font-mono text-[11px]">
              {opt.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Button variant="secondary" size="sm" loading={isRefreshing} onClick={onRefresh}>
        <RefreshCw className="h-3.5 w-3.5" />
        Refresh
      </Button>
    </div>
  );
}
