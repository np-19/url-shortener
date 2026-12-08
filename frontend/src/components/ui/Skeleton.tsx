import { cn } from './cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[5px] bg-[#EAE6DD]', className)} />;
}
