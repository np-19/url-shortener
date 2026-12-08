import type { ReactNode } from 'react';
import { cn } from './cn';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[6px] border border-[#DDD8CE] bg-[#FDFCF9] px-6 py-14 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#EAE5DC] bg-[#F3F0E9] text-[#767268]">
        {icon}
      </div>
      <h3 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#767268] leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
