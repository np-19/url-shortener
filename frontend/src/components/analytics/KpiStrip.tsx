import { cn } from '../ui/cn';

export interface KpiCell {
  label: string;
  value: string;
  subtext: string;
  accent?: boolean;
  progressPct?: number;
}

export function KpiStrip({ items }: { items: KpiCell[] }) {
  return (
    <div className="surface-paper grid grid-cols-2 divide-y divide-[#EAE5DC] rounded-[6px] [&>*:nth-child(odd)]:border-r [&>*:nth-child(odd)]:border-[#EAE5DC] lg:grid-cols-4 lg:divide-x lg:divide-y-0 lg:[&>*:nth-child(odd)]:border-r-0">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col justify-between px-4 py-4 md:px-5 md:py-4.5">
          <div>
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
              {item.label}
            </div>
            <div
              className={cn(
                'font-editorial mt-1.5 text-[30px] leading-none font-medium tracking-[-0.02em] tabular-nums md:text-[34px]',
                item.accent ? 'text-[#0F6D51]' : 'text-[#151614]'
              )}
            >
              {item.value}
            </div>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {typeof item.progressPct === 'number' && (
              <div className="h-[3px] w-full overflow-hidden rounded-[1px] bg-[#EAE6DD]">
                <div
                  className={cn('h-full', item.accent ? 'bg-[#0F6D51]' : 'bg-[#151614]')}
                  style={{ width: `${Math.min(100, Math.max(0, item.progressPct))}%` }}
                />
              </div>
            )}
            <div className="text-xs text-[#767268] truncate">{item.subtext}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
