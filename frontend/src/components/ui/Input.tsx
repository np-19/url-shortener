import type * as React from 'react';
import { cn } from './cn';

type InputSize = 'sm' | 'md' | 'lg';

type InputProps = Omit<React.ComponentProps<'input'>, 'prefix' | 'size'> & {
  prefix?: React.ReactNode;
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
  error?: boolean;
  mono?: boolean;
  size?: InputSize;
  containerClassName?: string;
};

const SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'h-8',
  md: 'h-10',
  lg: 'h-11',
};

export function Input({
  className,
  containerClassName,
  prefix,
  leadingIcon,
  trailingSlot,
  error = false,
  mono = false,
  size = 'md',
  type = 'text',
  ...props
}: InputProps) {
  return (
    <div
      className={cn(
        'flex w-full items-center overflow-hidden rounded-[5px] border bg-[#FDFCF9] transition-all duration-150',
        SIZE_CLASSES[size],
        error
          ? 'border-[#C5283D] focus-within:border-[#C5283D] focus-within:ring-2 focus-within:ring-[#C5283D]/15'
          : 'border-[#DDD8CE] hover:border-[#C4BEB2] focus-within:border-[#0F6D51] focus-within:ring-2 focus-within:ring-[#0F6D51]/15',
        props.disabled && 'bg-[#EAE6DD]/60 opacity-60 cursor-not-allowed',
        containerClassName
      )}
    >
      {prefix && (
        <span className="flex h-full shrink-0 items-center border-r border-[#EAE5DC] bg-[#EAE6DD]/65 px-2.5 font-mono text-xs text-[#767268] select-none">
          {prefix}
        </span>
      )}
      {leadingIcon && (
        <span className="flex shrink-0 items-center pl-3 text-[#767268]">{leadingIcon}</span>
      )}
      <input
        type={type}
        className={cn(
          'h-full w-full min-w-0 bg-transparent px-3 text-sm text-[#151614] placeholder:text-[#767268]/75 focus:outline-none disabled:cursor-not-allowed',
          mono && 'font-mono text-[13px]',
          leadingIcon && 'pl-2',
          trailingSlot && 'pr-2',
          className
        )}
        {...props}
      />
      {trailingSlot && (
        <span className="flex shrink-0 items-center pr-2.5 text-[#767268]">{trailingSlot}</span>
      )}
    </div>
  );
}
