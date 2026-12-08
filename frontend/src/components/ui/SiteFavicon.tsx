import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { cn } from './cn';

function isPublicFaviconHost(host: string): boolean {
  const lower = host.trim().toLowerCase();
  if (!lower || !lower.includes('.')) return false;
  if (lower === 'localhost' || lower.endsWith('.local')) return false;
  if (lower === 'example.com' || lower.endsWith('.example.com')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) return false;
  return true;
}

export function SiteFavicon({
  host,
  className,
}: {
  host: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const canFetch = !failed && isPublicFaviconHost(host);
  const src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;

  return (
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-[#DDD8CE] bg-white text-[#767268] shadow-[0_1px_0_rgba(21,22,20,0.04)]',
        !canFetch && 'bg-[#F3F0E9] shadow-none',
        className
      )}
    >
      {canFetch ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-[18px] w-[18px] rounded-[2px] object-contain"
        />
      ) : (
        <Link2 className="h-3.5 w-3.5" />
      )}
    </span>
  );
}
