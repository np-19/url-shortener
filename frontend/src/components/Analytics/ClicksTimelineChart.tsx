import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BucketGranularity, TimelinePoint } from '../../hooks/useAnalytics';
import {
  formatBucketTick,
  formatBucketTooltipTitle,
} from '../../utils/analyticsFormatters';

interface ClicksTimelineChartProps {
  data: TimelinePoint[];
  granularity: BucketGranularity;
  title?: string;
}

const CustomTooltip = ({
  active,
  payload,
  granularity,
}: {
  active?: boolean;
  payload?: Array<{ payload: TimelinePoint }>;
  granularity: BucketGranularity;
}) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;

  return (
    <div className="min-w-44 rounded-xl border border-silver-200 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur-xs">
      <p className="mb-1.5 border-b border-silver-100 pb-1 text-[11px] font-bold text-silver-900">
        {formatBucketTooltipTitle(point.bucket, granularity)}
      </p>
      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-silver-600">
            <span className="h-2 w-2 rounded-full bg-forest-500" />
            Human Clicks
          </span>
          <span className="font-bold text-silver-900 tabular-nums">{point.humanClicks}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-silver-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Unique Visitors
          </span>
          <span className="font-bold text-emerald-700 tabular-nums">{point.uniqueClicks}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-silver-500">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Bot / Previews
          </span>
          <span className="font-semibold text-amber-700 tabular-nums">{point.botClicks}</span>
        </div>
        {point.links > 0 && (
          <div className="flex items-center justify-between gap-4 border-t border-silver-100 pt-1 text-[11px] text-silver-500">
            <span>Links Created</span>
            <span className="font-bold text-silver-800 tabular-nums">+{point.links}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const ClicksTimelineChart = ({
  data,
  granularity,
  title = 'Traffic & Visitor Timeline',
}: ClicksTimelineChartProps) => {
  const [showUnique, setShowUnique] = useState(true);
  const [showBots, setShowBots] = useState(false);

  return (
    <div className="rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">{title}</h3>
          <p className="text-[11px] font-medium text-silver-400">
            {granularity === 'hour'
              ? 'Hourly continuous buckets (UTC → local time)'
              : 'Continuous zero-filled daily series'}
          </p>
        </div>

        {/* Series toggles */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-forest-200 bg-forest-50 px-2.5 py-1 text-forest-700">
            <span className="h-2 w-2 rounded-full bg-forest-500" />
            Human
          </span>

          <button
            type="button"
            onClick={() => setShowUnique((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-all cursor-pointer ${
              showUnique
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-silver-200 bg-white text-silver-400 hover:text-silver-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${showUnique ? 'bg-emerald-500' : 'bg-silver-300'}`}
            />
            Unique
          </button>

          <button
            type="button"
            onClick={() => setShowBots((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-all cursor-pointer ${
              showBots
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-silver-200 bg-white text-silver-400 hover:text-silver-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${showBots ? 'bg-amber-500' : 'bg-silver-300'}`}
            />
            Bots
          </button>
        </div>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="humanClicksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#1e40af" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#1e40af" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="uniqueClicksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.16} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="botClicksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#f3f4f6" vertical={false} />
            <XAxis
              dataKey="bucket"
              tickFormatter={(val: string) => formatBucketTick(val, granularity)}
              tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={36}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<CustomTooltip granularity={granularity} />} />
            <Area
              type="monotone"
              dataKey="humanClicks"
              stroke="#1e40af"
              strokeWidth={2.2}
              fill="url(#humanClicksGrad)"
              dot={false}
              activeDot={{ r: 4, fill: '#1e40af', stroke: '#fff', strokeWidth: 1.5 }}
            />
            {showUnique && (
              <Area
                type="monotone"
                dataKey="uniqueClicks"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#uniqueClicksGrad)"
                dot={false}
                activeDot={{ r: 4, fill: '#10b981', stroke: '#fff', strokeWidth: 1.5 }}
              />
            )}
            {showBots && (
              <Area
                type="monotone"
                dataKey="botClicks"
                stroke="#f59e0b"
                strokeWidth={1.75}
                strokeDasharray="4 3"
                fill="url(#botClicksGrad)"
                dot={false}
                activeDot={{ r: 3.5, fill: '#f59e0b', stroke: '#fff', strokeWidth: 1.5 }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ClicksTimelineChart;
