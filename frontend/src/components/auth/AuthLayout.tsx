import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left: Editorial Obsidian Specimen Panel */}
      <aside className="bg-arch-grid relative hidden flex-col justify-between border-r border-[#2A2C28] bg-[#151614] p-10 text-[#FDFCF9] lg:col-span-5 lg:flex">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Snipr Home">
            <BrandMark size="md" inverted showWordmark />
          </Link>
          <span className="rounded-[4px] border border-[#2A2C28] bg-[#1F211E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A8A399]">
            Pressroom v2
          </span>
        </div>

        <div className="my-auto max-w-md space-y-6 py-10">
          <h2 className="font-editorial text-[34px] font-medium leading-[1.15] tracking-[-0.02em] text-[#FDFCF9]">
            Precision routing for links that deserve to be measured.
          </h2>
          <p className="text-sm leading-relaxed text-[#A8A399]">
            Create memorable custom aliases, schedule exact expiration dates, generate print-ready
            QR codes, and explore interactive global click analytics.
          </p>

          {/* Architectural Route Specimen */}
          <div className="rounded-[6px] border border-[#2A2C28] bg-[#1F211E] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#2A2C28] pb-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#10B981]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                Active Link
              </span>
              <span className="font-mono text-[10px] text-[#767268]">Live Tracking</span>
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#767268]">Alias</span>
                <span className="text-[#FDFCF9]">/launch-2026</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#767268]">Target</span>
                <span className="truncate text-[#A8A399]">https://docs.acme.dev/v2/release</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#767268]">Insights</span>
                <span className="text-[#34D399]">Geo Map · Referrers · QR</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#2A2C28] pt-5 font-mono text-[11px] text-[#767268]">
          <span>Custom Aliases · QR Studio</span>
          <span>Real-Time Analytics</span>
        </div>
      </aside>

      {/* Right: Warm Alabaster Form Canvas */}
      <section className="flex flex-col justify-between bg-[#F3F0E9] px-5 py-6 md:px-10 md:py-8 lg:col-span-7">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden">
            <BrandMark size="md" showWordmark />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#43413B] transition-colors hover:text-[#151614] lg:ml-0 ml-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to shortener
          </Link>
        </div>

        <div className="mx-auto my-auto w-full max-w-[410px] py-8">{children}</div>

        <div className="text-center font-mono text-[11px] text-[#767268]">
          Snipr Link Management &amp; Analytics
        </div>
      </section>
    </div>
  );
}
