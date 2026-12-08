import { cn } from './cn';
import type { LinkStatus } from '../../utils/url';

const STATUS_META: Record<
  LinkStatus,
  { label: string; dotClass: string; pillClass: string }
> = {
  active: {
    label: 'Active',
    dotClass: 'bg-[#0F6D51]',
    pillClass: 'border-[#0F6D51]/20 bg-[#E5F1EC] text-[#0B563F]',
  },
  expiring: {
    label: 'Expiring',
    dotClass: 'bg-[#B8740A]',
    pillClass: 'border-[#B8740A]/25 bg-[#FEF4E2] text-[#8A5404]',
  },
  expired: {
    label: 'Expired',
    dotClass: 'bg-[#C5283D]',
    pillClass: 'border-[#C5283D]/25 bg-[#FCECEF] text-[#9E1C2E]',
  },
};

interface StatusIndicatorProps {
  status: LinkStatus;
  pill?: boolean;
  className?: string;
}

export function StatusIndicator({ status, pill = false, className }: StatusIndicatorProps) {
  const meta = STATUS_META[status];

  if (pill) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium leading-tight',
          meta.pillClass,
          className
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', meta.dotClass)} />
        <span>{meta.label}</span>
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-[#43413B]', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', meta.dotClass)} />
      <span>{meta.label}</span>
    </span>
  );
}
