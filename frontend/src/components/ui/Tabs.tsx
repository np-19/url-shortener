import type * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from './cn';

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  variant = 'segmented',
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & {
  variant?: 'segmented' | 'underline';
}) {
  return (
    <TabsPrimitive.List
      className={cn(
        variant === 'underline'
          ? 'inline-flex items-center gap-1 border-b border-[#EAE5DC] text-[#767268]'
          : 'inline-flex items-center rounded-[5px] border border-[#DDD8CE] bg-[#EAE6DD]/70 p-0.5 text-[#767268]',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  variant = 'segmented',
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> & {
  variant?: 'segmented' | 'underline';
}) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap text-xs font-medium transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6D51]/25 hover:text-[#151614]',
        variant === 'underline'
          ? '-mb-px border-b-2 border-transparent px-2.5 py-1.5 data-[state=active]:border-[#151614] data-[state=active]:text-[#151614]'
          : 'rounded-[4px] px-2.5 py-1 data-[state=active]:bg-[#FDFCF9] data-[state=active]:text-[#151614] data-[state=active]:shadow-[0_1px_2px_rgba(21,22,20,0.08)]',
        className
      )}
      {...props}
    />
  );
}
