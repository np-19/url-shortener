import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';

interface GuestHeroProps {
  hostLabel: string;
}

export function GuestHero({ hostLabel }: GuestHeroProps) {
  const navigate = useNavigate();

  return (
    <section className="border-b border-[#DDD8CE] pb-7 pt-2">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#0F6D51]">
            {hostLabel} · Link Infrastructure
          </div>
          <h1 className="font-editorial mt-2 text-[36px] font-medium leading-[1.06] tracking-[-0.025em] text-[#151614] md:text-[48px]">
            Short links built for speed, clarity, and real analytics.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#767268] md:text-[15px]">
            Create memorable custom aliases on <span className="font-mono text-[#151614]">{hostLabel}</span>,
            schedule exact expirations, export print-ready QR codes, and measure human traffic
            without bot noise.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Button variant="primary" size="md" onClick={() => navigate('/register')}>
            Start shortening free
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="md" onClick={() => navigate('/login')}>
            Sign in
          </Button>
        </div>
      </div>
    </section>
  );
}
