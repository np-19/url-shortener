import type * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from './cn';

export const Dialog = DialogPrimitive.Root;

function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn('fixed inset-0 z-50 bg-[#151614]/45', className)}
      {...props}
    />
  );
}

const CLOSE_BTN_CLASS =
  'absolute inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#767268] transition-colors hover:bg-[#EAE6DD] hover:text-[#151614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6D51]/25 cursor-pointer';

export function DialogContent({
  className,
  children,
  hideClose = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { hideClose?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          'snipr-enter fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[6px] border border-[#DDD8CE] bg-[#FDFCF9] p-5 shadow-[0_20px_50px_rgba(21,22,20,0.18)] focus:outline-none',
          className
        )}
        {...props}
      >
        {children}
        {!hideClose && (
          <DialogPrimitive.Close aria-label="Close" className={cn(CLOSE_BTN_CLASS, 'right-3.5 top-3.5')}>
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[#DDD8CE] bg-[#FDFCF9] p-4 shadow-[0_20px_50px_rgba(21,22,20,0.18)] focus:outline-none',
          className
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close aria-label="Close navigation" className={cn(CLOSE_BTN_CLASS, 'right-3 top-3')}>
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col space-y-1 pr-6', className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn('font-editorial text-lg font-semibold tracking-[-0.015em] text-[#151614]', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-xs text-[#767268]', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}
