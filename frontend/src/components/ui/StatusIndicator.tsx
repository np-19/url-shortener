import { cn } from './cn';
import type { LinkStatus } from '../../utils/url';

const STATUS_META: Record<LinkStatus, { label: string; dotClass: string; textClass: string }> = {
  active: {
    label: 'Active',
    dotClass: 'bg-[#0F6D51]',
    textClass: 'text-[#0B563F]',
  },
  expiring: {
    label: 'Expiring',
    dotClass: 'bg-[#B8740A]',
    textClass: 'text-[#8A5404]',
  },
  expired: {
    label: 'Expired',
    dotClass: 'bg-[#C5283D]',
    textClass: 'text-[#9E1C2E]',
  },
};

interface StatusIndicatorProps {
  status: LinkStatus;
  className?: string;
}

export function StatusIndicator({ status, className }: StatusIndicatorProps) {
  const meta = STATUS_META[status];

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', meta.textClass, className)}>
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dotClass)} />
      <span>{meta.label}</span>
    </span>
  );
}
