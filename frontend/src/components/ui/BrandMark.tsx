import { Link2 } from 'lucide-react';
import { cn } from './cn';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  showWordmark?: boolean;
  className?: string;
}

const BOX_SIZE_MAP = {
  sm: 'h-6 w-6 rounded-[5px]',
  md: 'h-7 w-7 rounded-[6px]',
  lg: 'h-9 w-9 rounded-[6px]',
} as const;

const ICON_SIZE_MAP = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
} as const;

export function BrandMark({
  size = 'md',
  inverted = false,
  showWordmark = false,
  className,
}: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center',
          BOX_SIZE_MAP[size],
          inverted ? 'bg-[#FDFCF9] text-[#151614]' : 'bg-[#151614] text-[#FDFCF9]'
        )}
        aria-hidden="true"
      >
        <Link2 className={cn(ICON_SIZE_MAP[size], '-rotate-45')} strokeWidth={2.2} />
      </span>

      {showWordmark && (
        <span
          className={cn(
            'font-editorial text-[19px] font-semibold tracking-[-0.02em] leading-none',
            inverted ? 'text-[#FDFCF9]' : 'text-[#151614]'
          )}
        >
          Snipr
        </span>
      )}
    </span>
  );
}
