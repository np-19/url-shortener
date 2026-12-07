import { useState } from 'react';
import type { AnalyticsBreakdowns, BreakdownItem } from '../../hooks/useAnalytics';
import { formatCountryLabel } from '../../utils/analyticsFormatters';

interface AnalyticsBreakdownPanelsProps {
  breakdowns: AnalyticsBreakdowns;
}

const BreakdownRows = ({
  items,
  emptyTitle,
  emptyHint,
  renderLabel,
  barColorClass = 'bg-forest-100/80',
}: {
  items: BreakdownItem[];
  emptyTitle: string;
  emptyHint: string;
  renderLabel?: (item: BreakdownItem) => React.ReactNode;
  barColorClass?: string;
}) => {
  if (items.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-silver-200 bg-beige-50/50 px-4 text-center">
        <p className="text-xs font-bold text-silver-600">{emptyTitle}</p>
        <p className="mt-1 max-w-56 text-[11px] text-silver-400">{emptyHint}</p>
      </div>
    );
  }

  const maxCount = Math.max(...items.map((i) => i.count), 1);

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const widthPct = Math.max(6, Math.round((item.count / maxCount) * 100));
        return (
          <div key={item.key} className="group relative overflow-hidden rounded-xl border border-silver-100 bg-beige-50/40 px-3 py-2">
            <div
              className={`pointer-events-none absolute inset-y-0 left-0 rounded-xl transition-all duration-300 ${barColorClass}`}
              style={{ width: `${widthPct}%` }}
            />
            <div className="relative flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0 flex-1 truncate font-semibold text-silver-800">
                {renderLabel ? renderLabel(item) : item.label}
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums">
                <span className="font-bold text-silver-900">{item.count.toLocaleString()}</span>
                <span className="w-11 text-right text-[11px] font-semibold text-silver-500">
                  {item.percentage}%
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const AnalyticsBreakdownPanels = ({ breakdowns }: AnalyticsBreakdownPanelsProps) => {
  const [sourceTab, setSourceTab] = useState<'referrers' | 'utmSources' | 'utmMediums' | 'utmCampaigns'>('referrers');
  const [envTab, setEnvTab] = useState<'devices' | 'browsers' | 'os'>('devices');

  const sourceItems = breakdowns[sourceTab];
  const envItems = breakdowns[envTab];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* 1. Geography Card */}
      <div className="flex flex-col rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b border-silver-100 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">
              Countries
            </h3>
            <p className="text-[11px] text-silver-400">Edge IP geolocation</p>
          </div>
          <span className="rounded-lg bg-beige-100 px-2 py-0.5 text-[10px] font-bold text-silver-600">
            Top {Math.max(breakdowns.countries.length, 0)}
          </span>
        </div>

        <BreakdownRows
          items={breakdowns.countries}
          emptyTitle="No geographic data in window"
          emptyHint="Human visits with country headers appear here automatically."
          renderLabel={(item) => {
            const { flag, name } = formatCountryLabel(item.key);
            return (
              <span className="inline-flex items-center gap-2">
                <span className="text-sm leading-none">{flag}</span>
                <span className="truncate">{name}</span>
              </span>
            );
          }}
        />
      </div>

      {/* 2. Referrers & UTM Attribution Card */}
      <div className="flex flex-col rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-silver-100 pb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">
            Sources & UTMs
          </h3>
          <div className="inline-flex rounded-lg border border-silver-200 bg-beige-50 p-0.5 text-[10px] font-bold">
            {(
              [
                { id: 'referrers', label: 'Referrers' },
                { id: 'utmSources', label: 'Source' },
                { id: 'utmMediums', label: 'Medium' },
                { id: 'utmCampaigns', label: 'Campaign' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceTab(tab.id)}
                className={`rounded-md px-2 py-1 transition-all cursor-pointer ${
                  sourceTab === tab.id
                    ? 'bg-white text-forest-600 shadow-2xs'
                    : 'text-silver-500 hover:text-silver-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <BreakdownRows
          items={sourceItems}
          barColorClass="bg-emerald-100/75"
          emptyTitle={
            sourceTab === 'referrers'
              ? 'No referrer traffic yet'
              : 'No UTM campaign tags recorded'
          }
          emptyHint={
            sourceTab === 'referrers'
              ? 'Clicks from search engines, social links, or direct visits appear here.'
              : 'Append ?utm_source=...&utm_campaign=... to short links to track campaigns.'
          }
          renderLabel={(item) => (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="truncate font-mono text-[11px]">{item.label}</span>
            </span>
          )}
        />
      </div>

      {/* 3. Client Environment Card */}
      <div className="flex flex-col rounded-2xl border border-silver-200 bg-white/85 p-5 backdrop-blur-sm shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-silver-100 pb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-silver-500">
            Client Environment
          </h3>
          <div className="inline-flex rounded-lg border border-silver-200 bg-beige-50 p-0.5 text-[10px] font-bold">
            {(
              [
                { id: 'devices', label: 'Devices' },
                { id: 'browsers', label: 'Browsers' },
                { id: 'os', label: 'OS' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEnvTab(tab.id)}
                className={`rounded-md px-2.5 py-1 transition-all cursor-pointer ${
                  envTab === tab.id
                    ? 'bg-white text-forest-600 shadow-2xs'
                    : 'text-silver-500 hover:text-silver-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <BreakdownRows
          items={envItems}
          barColorClass="bg-indigo-100/75"
          emptyTitle="No client environment data"
          emptyHint="Browser, device form-factor, and OS shares appear as links are clicked."
        />
      </div>
    </div>
  );
};

export default AnalyticsBreakdownPanels;
