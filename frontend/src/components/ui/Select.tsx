import type * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { ScrollArea } from './ScrollArea';
import { cn } from './cn';

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        'flex h-10 w-full items-center justify-between gap-2 rounded-[5px] border border-[#DDD8CE] bg-[#FDFCF9] px-3 text-sm text-[#151614] transition-colors duration-150 hover:border-[#C4BEB2] focus:border-[#0F6D51] focus:outline-none focus:ring-2 focus:ring-[#0F6D51]/15 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        className
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#767268]" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = 'popper',
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        sideOffset={4}
        className={cn(
          'snipr-enter relative z-50 min-w-[6rem] overflow-hidden rounded-[6px] border border-[#DDD8CE] bg-[#FDFCF9] text-[#151614] shadow-[0_12px_32px_rgba(21,22,20,0.12)]',
          position === 'popper' && 'w-[var(--radix-select-trigger-width)]',
          className
        )}
        {...props}
      >
        <ScrollArea className="max-h-56 w-full" viewportClassName="max-h-56">
          <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
        </ScrollArea>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 text-sm text-[#43413B] outline-none transition-colors data-[highlighted]:bg-[#EAE6DD]/70 data-[highlighted]:text-[#151614] data-[state=checked]:font-medium data-[state=checked]:text-[#151614] data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator>
        <Check className="h-3.5 w-3.5 text-[#0F6D51]" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}
