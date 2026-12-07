import { Link } from 'react-router-dom';
import constants from '../../configs/constants';
import type { TrendingUrl } from '../../hooks/useAnalytics';

interface AnalyticsTrendingItemProps {
  url: TrendingUrl;
  index: number;
  onCopy: (shortId: string) => void;
}

const AnalyticsTrendingItem = ({ url, index, onCopy }: AnalyticsTrendingItemProps) => {
  const badgeClassName =
    index === 0
      ? 'bg-forest-500 text-white'
      : index === 1
        ? 'bg-forest-50 text-forest-600 border border-forest-100'
        : 'bg-silver-50 text-silver-500 border border-silver-100';

  return (
    <div className="group flex flex-col justify-between gap-3 rounded-xl border border-transparent px-3 py-3 transition-all hover:border-silver-200 hover:bg-beige-50/60 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${badgeClassName}`}
        >
          {index + 1}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={`/analytics/${encodeURIComponent(url.shortId)}`}
              className="truncate font-mono text-sm font-bold text-silver-900 transition-colors hover:text-forest-600"
            >
              /{url.shortId}
            </Link>
            <a
              href={`${constants.backendUrl}/${url.shortId}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open short URL in new tab"
              className="text-silver-300 transition-colors hover:text-forest-500"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
            </a>
          </div>
          <div className="truncate text-xs font-medium text-silver-400" title={url.originalUrl}>
            {url.originalUrl}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pl-10 sm:justify-end sm:pl-0">
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span className="rounded-lg bg-forest-50 px-2.5 py-1 font-bold text-forest-600">
            {url.clicks.toLocaleString()} total
          </span>
          <span className="text-silver-500">
            <strong className="font-bold text-emerald-700">{url.uniqueClicks.toLocaleString()}</strong>{' '}
            unique
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCopy(url.shortId)}
            className="rounded-lg border border-silver-200 bg-white p-1.5 text-silver-500 transition-all hover:bg-silver-50 hover:text-silver-800 cursor-pointer"
            title="Copy short link"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          </button>

          <Link
            to={`/analytics/${encodeURIComponent(url.shortId)}`}
            className="inline-flex items-center gap-1 rounded-lg border border-silver-200 bg-white px-2.5 py-1.5 text-xs font-bold text-silver-700 transition-all hover:border-forest-200 hover:bg-forest-50 hover:text-forest-600"
          >
            <span>Inspect</span>
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsTrendingItem;
