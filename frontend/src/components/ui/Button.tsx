import type * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6D51]/30 disabled:pointer-events-none disabled:opacity-50 active:translate-y-[0.5px] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[#151614] text-[#FDFCF9] border border-[#151614] shadow-[0_1px_0_rgba(21,22,20,0.16)] hover:bg-[#262824]',
        accent:
          'bg-[#0F6D51] text-[#FDFCF9] border border-[#0F6D51] shadow-[0_1px_0_rgba(15,109,81,0.2)] hover:bg-[#0B563F]',
        secondary:
          'bg-[#FDFCF9] text-[#151614] border border-[#DDD8CE] shadow-[0_1px_0_rgba(21,22,20,0.05)] hover:border-[#C4BEB2] hover:bg-[#F7F4EE]',
        subtle:
          'bg-[#EAE6DD] text-[#151614] border border-transparent hover:bg-[#E1DCD1]',
        ghost:
          'bg-transparent text-[#43413B] hover:bg-[#EAE6DD]/75 hover:text-[#151614]',
        danger:
          'bg-[#FDFCF9] text-[#C5283D] border border-[#DDD8CE] hover:border-[#C5283D]/40 hover:bg-[#FCECEF]/70',
        obsidian:
          'bg-[#262824] text-[#FDFCF9] border border-[#383B35] hover:bg-[#31342F] hover:border-[#494D45]',
      },
      size: {
        sm: 'h-8 px-2.5 text-xs',
        md: 'h-9 px-3.5 text-[13px]',
        lg: 'h-10 px-4 text-sm',
        icon: 'h-8 w-8 p-0',
        'icon-sm': 'h-7 w-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
