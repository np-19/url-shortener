import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DistributionItem } from '../../hooks/useAnalytics';

interface ClicksBarChartProps {
  data: DistributionItem[];
}

const COLORS = [
  '#1e40af',
  '#2563eb',
  '#3b82f6',
  '#60a5fa',
  '#93c5fd',
  '#bfdbfe',
  '#dbeafe',
  '#e0e7ff',
  '#eef2ff',
  '#f1f5f9',
];

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ value: number; payload: DistributionItem }>;
}) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-silver-200 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur-xs">
      <p className="mb-1 font-mono text-xs font-bold text-silver-900">/{item.shortId}</p>
      <p className="text-xs text-silver-600">
        All-Time Clicks: <span className="font-bold text-forest-600">{item.clicks}</span>
      </p>
      {typeof item.uniqueClicks === 'number' && (
        <p className="text-xs text-silver-600">
          Window Unique: <span className="font-bold text-emerald-600">{item.uniqueClicks}</span>
        </p>
      )}
      <p className="mt-1 text-[10px] font-semibold text-forest-500">Click bar for link details →</p>
    </div>
  );
};

const ClicksBarChart = ({ data }: ClicksBarChartProps) => {
  const navigate = useNavigate();

  return (
    <div className="rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">
            Top Links Distribution
          </h3>
          <p className="text-[11px] font-medium text-silver-400">
            Click any bar to inspect per-link telemetry
          </p>
        </div>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#f3f4f6" vertical={false} />
            <XAxis
              dataKey="shortId"
              tickFormatter={(v: string) => `/${v.length > 6 ? v.slice(0, 6) + '…' : v}`}
              tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              interval={0}
              minTickGap={16}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(30, 64, 175, 0.04)' }} />
            <Bar
              dataKey="clicks"
              radius={[6, 6, 0, 0]}
              maxBarSize={42}
              className="cursor-pointer"
              onClick={(entry) => {
                const payload = (entry as { payload?: DistributionItem })?.payload;
                if (payload?.shortId) {
                  navigate(`/analytics/${encodeURIComponent(String(payload.shortId))}`);
                }
              }}
            >
              {data.map((_, index) => (
                <Cell key={index} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ClicksBarChart;
