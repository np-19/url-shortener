import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import type { AnalyticsBreakdowns } from '../../hooks/useAnalytics';
import { Tabs, TabsList, TabsTrigger } from '../ui/Tabs';

type EnvTab = 'devices' | 'browsers' | 'os';

const DONUT_COLORS = ['#151614', '#0F6D51', '#C7501E', '#8A8375', '#B8740A', '#C4BEB2'] as const;

export function EnvironmentDonutPanel({ breakdowns }: { breakdowns: AnalyticsBreakdowns }) {
  const [envTab, setEnvTab] = useState<EnvTab>('devices');
  const items = breakdowns[envTab].slice(0, 6);

  return (
    <section className="surface-paper rounded-[6px] p-4 sm:p-5">
      <div className="mb-4 flex min-h-[28px] flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
            Devices &amp; platforms
          </h3>
        </div>
        <Tabs value={envTab} onValueChange={(v) => setEnvTab(v as EnvTab)}>
          <TabsList>
            <TabsTrigger value="devices" className="px-2 py-0.5 text-[11px]">
              Device
            </TabsTrigger>
            <TabsTrigger value="browsers" className="px-2 py-0.5 text-[11px]">
              Browser
            </TabsTrigger>
            <TabsTrigger value="os" className="px-2 py-0.5 text-[11px]">
              OS
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {items.length === 0 ? (
        <div className="flex h-44 items-center justify-center rounded-[5px] border border-dashed border-[#EAE5DC] bg-[#F3F0E9]/40 text-xs text-[#767268]">
          No device or browser data in this range.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="h-[176px] w-full min-w-0 sm:col-span-5">
            <ResponsiveContainer width="100%" height={176} minWidth={0}>
              <PieChart>
                <Pie
                  data={items}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={70}
                  paddingAngle={items.length > 1 ? 2 : 0}
                  strokeWidth={0}
                >
                  {items.map((item, idx) => (
                    <Cell key={item.key} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip
                  formatter={(value) => [Number(value ?? 0).toLocaleString(), 'Clicks']}
                  contentStyle={{
                    borderRadius: '5px',
                    border: '1px solid #2B2D29',
                    backgroundColor: '#151614',
                    color: '#FDFCF9',
                    fontSize: '11px',
                    padding: '6px 10px',
                  }}
                  itemStyle={{ color: '#FDFCF9' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 sm:col-span-7">
            {items.map((item, idx) => {
              const swatch = DONUT_COLORS[idx % DONUT_COLORS.length];
              return (
                <div
                  key={item.key}
                  className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[4px] border border-[#EAE5DC]/70 bg-[#FDFCF9] px-2.5 py-1.5 text-xs"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#EAE6DD]/65"
                    style={{ width: `${Math.max(item.percentage, 3)}%` }}
                  />
                  <div className="relative flex items-center gap-2 min-w-0">
                    <span
                      className="h-2 w-2 shrink-0 rounded-[1px]"
                      style={{ backgroundColor: swatch }}
                    />
                    <span className="truncate font-medium text-[#151614]">{item.label}</span>
                  </div>
                  <div className="relative flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                    <span className="font-semibold text-[#151614]">
                      {item.count.toLocaleString()}
                    </span>
                    <span className="w-9 text-right text-[#767268]">{item.percentage}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
