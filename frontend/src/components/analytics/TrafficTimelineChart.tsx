import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart2, TrendingUp } from 'lucide-react';
import type { BucketGranularity, TimelinePoint } from '../../hooks/useAnalytics';
import { formatBucketTick, formatBucketTooltipTitle } from '../../utils/analyticsFormatters';
import { Switch } from '../ui/Switch';
import { cn } from '../ui/cn';

interface TrafficTimelineChartProps {
  timeline: TimelinePoint[];
  granularity: BucketGranularity;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

type ChartMode = 'area' | 'bar';

function CustomChartTooltip({
  active,
  payload,
  label,
  granularity,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  granularity: BucketGranularity;
}) {
  if (!active || !payload || payload.length === 0 || !label) {
    return null;
  }

  return (
    <div className="rounded-[5px] border border-[#2B2D29] bg-[#151614] px-3 py-2 text-xs text-[#FDFCF9] shadow-[0_12px_32px_rgba(21,22,20,0.22)]">
      <div className="mb-1.5 font-mono text-[11px] font-medium text-[#A8A399]">
        {formatBucketTooltipTitle(label, granularity)}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-5">
            <span className="inline-flex items-center gap-1.5 text-[#EAE6DD]">
              <span
                className="h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: entry.color ?? '#FDFCF9' }}
              />
              {entry.name}
            </span>
            <span className="font-mono tabular-nums font-medium text-[#FDFCF9]">
              {(entry.value ?? 0).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrafficTimelineChart({ timeline, granularity }: TrafficTimelineChartProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('area');
  const [showBots, setShowBots] = useState(false);

  const hasData = useMemo(
    () => timeline.some((point) => point.clicks > 0 || point.botClicks > 0),
    [timeline]
  );

  const peakPoint = useMemo(() => {
    let best: TimelinePoint | null = null;
    for (const point of timeline) {
      if (!best || point.humanClicks > best.humanClicks) {
        best = point;
      }
    }
    return best && best.humanClicks > 0 ? best : null;
  }, [timeline]);

  return (
    <section className="surface-paper rounded-[6px] p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
              Traffic over time
            </h2>
            <p className="text-xs text-[#767268]">
              {granularity === 'hour' ? 'Hourly buckets (UTC)' : 'Daily buckets (UTC)'}
            </p>
          </div>

          {peakPoint && (
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#EAE5DC] bg-[#F3F0E9] px-2 py-0.5 font-mono text-[11px] text-[#43413B]">
              <span className="text-[#767268]">Peak</span>
              <span className="font-medium text-[#151614]">
                {peakPoint.humanClicks.toLocaleString()}
              </span>
              <span className="text-[#767268]">
                ({formatBucketTick(peakPoint.bucket, granularity)})
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-xs">
          <div className="flex items-center gap-3 text-[#43413B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[1px] bg-[#151614]" />
              Human
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[1px] bg-[#0F6D51]" />
              Unique
            </span>
            {showBots && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[1px] bg-[#9A958A]" />
                Bots
              </span>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#43413B] cursor-pointer select-none">
            <Switch checked={showBots} onCheckedChange={setShowBots} aria-label="Show bot traffic" />
            <span>Bots</span>
          </label>

          <div className="inline-flex items-center rounded-[5px] border border-[#DDD8CE] bg-[#EAE6DD]/70 p-0.5">
            <button
              type="button"
              aria-label="Area chart"
              onClick={() => setChartMode('area')}
              className={cn(
                'inline-flex h-6 w-7 items-center justify-center rounded-[3px] transition-colors cursor-pointer',
                chartMode === 'area'
                  ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_2px_rgba(21,22,20,0.08)]'
                  : 'text-[#767268] hover:text-[#151614]'
              )}
            >
              <TrendingUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Bar chart"
              onClick={() => setChartMode('bar')}
              className={cn(
                'inline-flex h-6 w-7 items-center justify-center rounded-[3px] transition-colors cursor-pointer',
                chartMode === 'bar'
                  ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_2px_rgba(21,22,20,0.08)]'
                  : 'text-[#767268] hover:text-[#151614]'
              )}
            >
              <BarChart2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="flex h-[240px] items-center justify-center rounded-[5px] border border-dashed border-[#DDD8CE] bg-[#F3F0E9]/50 text-xs text-[#767268]">
          No clicks recorded in this time range.
        </div>
      ) : (
        <div className="h-[268px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={268} minWidth={0}>
            {chartMode === 'area' ? (
              <AreaChart data={timeline} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sniprHumanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#151614" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#151614" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sniprUniqueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F6D51" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="#0F6D51" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#EAE5DC" strokeDasharray="0" />
                <XAxis
                  dataKey="bucket"
                  tickFormatter={(val: string) => formatBucketTick(val, granularity)}
                  tick={{ fontSize: 11, fill: '#767268' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  width={36}
                  tick={{ fontSize: 11, fill: '#767268' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  content={<CustomChartTooltip granularity={granularity} />}
                  cursor={{ stroke: '#C4BEB2', strokeWidth: 1 }}
                />
                <Area
                  type="monotone"
                  dataKey="humanClicks"
                  name="Human"
                  stroke="#151614"
                  strokeWidth={1.75}
                  fill="url(#sniprHumanFill)"
                  activeDot={{ r: 3.5, fill: '#151614', strokeWidth: 0 }}
                />
                <Area
                  type="monotone"
                  dataKey="uniqueClicks"
                  name="Unique"
                  stroke="#0F6D51"
                  strokeWidth={1.75}
                  fill="url(#sniprUniqueFill)"
                  activeDot={{ r: 3.5, fill: '#0F6D51', strokeWidth: 0 }}
                />
                {showBots && (
                  <Area
                    type="monotone"
                    dataKey="botClicks"
                    name="Bots"
                    stroke="#9A958A"
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                    fill="none"
                    activeDot={{ r: 3, fill: '#9A958A', strokeWidth: 0 }}
                  />
                )}
              </AreaChart>
            ) : (
              <BarChart data={timeline} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EAE5DC" strokeDasharray="0" />
                <XAxis
                  dataKey="bucket"
                  tickFormatter={(val: string) => formatBucketTick(val, granularity)}
                  tick={{ fontSize: 11, fill: '#767268' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  width={36}
                  tick={{ fontSize: 11, fill: '#767268' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  content={<CustomChartTooltip granularity={granularity} />}
                  cursor={{ fill: 'rgba(234, 230, 221, 0.45)' }}
                />
                <Bar
                  dataKey="humanClicks"
                  name="Human"
                  fill="#151614"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="uniqueClicks"
                  name="Unique"
                  fill="#0F6D51"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={24}
                />
                {showBots && (
                  <Bar
                    dataKey="botClicks"
                    name="Bots"
                    fill="#9A958A"
                    radius={[2, 2, 0, 0]}
                    maxBarSize={24}
                  />
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
