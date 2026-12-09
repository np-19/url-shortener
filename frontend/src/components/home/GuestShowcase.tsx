import { useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Clock, QrCode, ShieldCheck } from 'lucide-react';
import { Button } from '../ui/Button';

const SPARKLINE_BARS = [24, 38, 31, 52, 46, 68, 61, 84, 73, 92, 79, 96, 88, 100];

const SAMPLE_REFERRERS = [
  { host: 'github.com', share: '44%', count: '5,491' },
  { host: 'x.com', share: '29%', count: '3,619' },
  { host: 'linkedin.com', share: '18%', count: '2,246' },
  { host: 'Direct', share: '9%', count: '1,124' },
];

const CAPABILITIES = [
  {
    icon: BarChart3,
    title: 'Human vs. bot separation',
    detail:
      'Slack, WhatsApp, Discord, and crawler previews are filtered out so your click numbers reflect real visitors.',
  },
  {
    icon: Clock,
    title: 'Exact link lifecycle control',
    detail:
      'Edit destinations at any time with instant cache invalidation, set custom expirations, or soft-delete without slug hijacking.',
  },
  {
    icon: QrCode,
    title: 'Print-ready QR Studio',
    detail:
      'Customize colors, corner styles, and error correction, then download crisp vector SVG or 1024px PNG files.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for high-throughput redirects',
    detail:
      'Redis cache-aside reads, negative caching, and asynchronous stream-batched analytics keep redirects fast under load.',
  },
];

interface GuestShowcaseProps {
  hostLabel: string;
}

export function GuestShowcase({ hostLabel }: GuestShowcaseProps) {
  const navigate = useNavigate();

  return (
    <section className="space-y-6 border-t border-[#DDD8CE] pt-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#767268]">
            Inside the workspace
          </div>
          <h2 className="font-editorial mt-1 text-[26px] font-medium leading-tight tracking-[-0.02em] text-[#151614] md:text-[30px]">
            Everything you get after signing in.
          </h2>
        </div>
        <button
          type="button"
          onClick={() => navigate('/register')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6D51] hover:text-[#0B563F] cursor-pointer"
        >
          Create a free account
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Editorial Analytics Preview */}
        <div className="surface-paper rounded-[6px] p-5 md:p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between border-b border-[#EAE5DC] pb-3">
            <div className="font-mono text-xs font-semibold text-[#151614]">
              {hostLabel}/launch-notes
            </div>
            <span className="font-mono text-[11px] text-[#767268]">Last 14 days · Preview</span>
          </div>

          <div className="grid grid-cols-3 gap-4 border-b border-[#EAE5DC] pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
                Total Clicks
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#151614]">
                12,480
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
                Unique Visitors
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#151614]">
                9,140
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
                Human Share
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#0F6D51]">
                94.2%
              </div>
            </div>
          </div>

          {/* Minimalist bar timeline preview */}
          <div>
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
              <span>Daily click cadence</span>
              <span>Peak · 1,420 / day</span>
            </div>
            <div className="flex h-24 items-end gap-1.5 rounded-[4px] border border-[#EAE5DC] bg-[#F8F6F1] p-3">
              {SPARKLINE_BARS.map((height, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-[2px] bg-[#0F6D51]/80 transition-colors hover:bg-[#0F6D51]"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </div>

          {/* Referrer breakdown preview */}
          <div className="space-y-2 pt-1">
            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
              Top referrers
            </div>
            <div className="divide-y divide-[#EAE5DC] border-t border-[#EAE5DC]">
              {SAMPLE_REFERRERS.map((ref) => (
                <div
                  key={ref.host}
                  className="flex items-center justify-between py-2 font-mono text-xs"
                >
                  <span className="text-[#151614]">{ref.host}</span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-[#767268]">{ref.share}</span>
                    <span className="w-12 text-right font-medium text-[#151614]">{ref.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Capabilities Ledger */}
        <div className="surface-paper rounded-[6px] p-5 md:p-6 lg:col-span-5 space-y-5">
          <div className="border-b border-[#EAE5DC] pb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#767268]">
            Why Snipr
          </div>

          <div className="divide-y divide-[#EAE5DC]">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#0F6D51]" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#151614]">{item.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#767268]">{item.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#EAE5DC] pt-4">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => navigate('/register')}
            >
              Get started with {hostLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
