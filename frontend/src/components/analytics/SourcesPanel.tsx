import { useState } from 'react';
import type { AnalyticsBreakdowns } from '../../hooks/useAnalytics';
import { Tabs, TabsList, TabsTrigger } from '../ui/Tabs';
import { cn } from '../ui/cn';

type SourceTab = 'referrers' | 'utmSources' | 'utmMediums' | 'utmCampaigns';

export function SourcesPanel({ breakdowns }: { breakdowns: AnalyticsBreakdowns }) {
  const [sourceTab, setSourceTab] = useState<SourceTab>('referrers');
  const items = breakdowns[sourceTab].slice(0, 6);

  return (
    <section className="surface-paper rounded-[6px] p-4 sm:p-5">
      <div className="mb-4 flex min-h-[28px] flex-wrap items-center justify-between gap-2">
        <h3 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
          Traffic sources
        </h3>
        <Tabs value={sourceTab} onValueChange={(v) => setSourceTab(v as SourceTab)}>
          <TabsList>
            <TabsTrigger value="referrers" className="px-2 py-0.5 text-[11px]">
              Referrers
            </TabsTrigger>
            <TabsTrigger value="utmSources" className="px-2 py-0.5 text-[11px]">
              Source
            </TabsTrigger>
            <TabsTrigger value="utmMediums" className="px-2 py-0.5 text-[11px]">
              Medium
            </TabsTrigger>
            <TabsTrigger value="utmCampaigns" className="px-2 py-0.5 text-[11px]">
              Campaign
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {items.length === 0 ? (
        <div className="flex h-44 items-center justify-center rounded-[5px] border border-dashed border-[#EAE5DC] bg-[#F3F0E9]/40 text-xs text-[#767268]">
          No referrer or campaign data in this range.
        </div>
      ) : (
        <div className="space-y-1.5">
          {items.map((item, idx) => {
            const isLeader = idx === 0;
            return (
              <div
                key={item.key}
                className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[4px] border border-[#EAE5DC]/70 bg-[#FDFCF9] px-3 py-2 text-xs"
              >
                <div
                  className={cn(
                    'pointer-events-none absolute inset-y-0 left-0',
                    isLeader ? 'bg-[#E5F1EC]' : 'bg-[#EAE6DD]/75'
                  )}
                  style={{ width: `${Math.max(item.percentage, 3)}%` }}
                />
                <span className="relative truncate font-medium text-[#151614]">{item.label}</span>
                <div className="relative flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-[11px]">
                  <span className="font-semibold text-[#151614]">
                    {item.count.toLocaleString()}
                  </span>
                  <span className={cn('w-9 text-right', isLeader ? 'text-[#0B563F]' : 'text-[#767268]')}>
                    {item.percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
