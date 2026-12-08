import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

interface TrafficQualityPanelProps {
  humanClicks: number;
  uniqueClicks: number;
  botClicks: number;
  windowClicks: number;
}

export function TrafficQualityPanel({
  humanClicks,
  uniqueClicks,
  botClicks,
  windowClicks,
}: TrafficQualityPanelProps) {
  const total = Math.max(windowClicks, humanClicks + botClicks);
  const humanPct = total > 0 ? Math.round((humanClicks / total) * 100) : 0;
  const botPct = total > 0 ? Math.max(0, 100 - humanPct) : 0;
  const uniquePct = humanClicks > 0 ? Math.min(100, Math.round((uniqueClicks / humanClicks) * 100)) : 0;

  const pieData =
    total > 0
      ? [
          { name: 'Human visitors', value: humanClicks, color: '#0F6D51' },
          { name: 'Automated bots', value: botClicks, color: '#D4CEC0' },
        ]
      : [{ name: 'No traffic', value: 1, color: '#EAE6DD' }];

  return (
    <section className="surface-paper flex h-full flex-col justify-between rounded-[6px] p-5">
      <div>
        <h2 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
          Audience quality
        </h2>
        <p className="text-xs text-[#767268]">Human clicks vs. automated previews</p>
      </div>

      {/* Centered Donut */}
      <div className="relative my-3 h-[168px] w-full min-w-0">
        <ResponsiveContainer width="100%" height={168} minWidth={0}>
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={total > 0 && botClicks > 0 ? 2 : 0}
              strokeWidth={0}
              startAngle={90}
              endAngle={-270}
            >
              {pieData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            {total > 0 && (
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
            )}
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-editorial text-[28px] font-medium leading-none tabular-nums text-[#151614]">
            {humanPct}%
          </span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
            Human
          </span>
        </div>
      </div>

      {/* Breakdown Rows */}
      <div className="space-y-2.5 border-t border-[#EAE5DC] pt-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[#43413B]">
            <span className="h-2 w-2 rounded-[1px] bg-[#0F6D51]" />
            Human clicks
          </span>
          <span className="font-mono tabular-nums font-semibold text-[#151614]">
            {humanClicks.toLocaleString()}{' '}
            <span className="font-normal text-[#767268]">({humanPct}%)</span>
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[#43413B]">
            <span className="h-2 w-2 rounded-[1px] bg-[#D4CEC0]" />
            Bot previews
          </span>
          <span className="font-mono tabular-nums font-medium text-[#767268]">
            {botClicks.toLocaleString()} ({botPct}%)
          </span>
        </div>

        <div className="pt-1">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-[#767268]">Unique visitor ratio</span>
            <span className="font-mono font-medium tabular-nums text-[#0F6D51]">{uniquePct}%</span>
          </div>
          <div className="h-[4px] w-full overflow-hidden rounded-[2px] bg-[#EAE6DD]">
            <div className="h-full bg-[#0F6D51]" style={{ width: `${uniquePct}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}
