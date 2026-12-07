import type { ReactNode } from 'react';

export interface AnalyticsStatCardProps {
  title: string;
  value: string | number;
  description: string;
  badge?: string;
  iconBackgroundClassName?: string;
  iconClassName?: string;
  icon: ReactNode;
}

const AnalyticsStatCard = ({
  title,
  value,
  description,
  badge,
  iconBackgroundClassName = 'border-silver-200 bg-silver-50',
  iconClassName = 'text-silver-600',
  icon,
}: AnalyticsStatCardProps) => {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-silver-200 bg-white/85 p-4.5 backdrop-blur-sm transition-all duration-200 hover:border-silver-300 hover:shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-silver-500">{title}</p>
          <p className="mt-1 text-2xl font-black tracking-tight text-silver-900 tabular-nums">
            {value}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs ${iconBackgroundClassName} ${iconClassName}`}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-silver-100 pt-2.5">
        <p className="truncate text-xs font-medium text-silver-500" title={description}>
          {description}
        </p>
        {badge && (
          <span className="shrink-0 rounded-full border border-silver-200 bg-beige-50 px-2 py-0.5 text-[10px] font-bold text-silver-700 tabular-nums">
            {badge}
          </span>
        )}
      </div>
    </div>
  );
};

export default AnalyticsStatCard;
