import type { StreamPipelineMetrics } from '../../hooks/useAnalytics';

interface StreamPipelineBarProps {
  pipeline: StreamPipelineMetrics;
  onFlush: () => void;
  flushing?: boolean;
}

const formatRelativeFlush = (timestamp: number | null): string => {
  if (!timestamp) return 'No flushes yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
};

const StreamPipelineBar = ({ pipeline, onFlush, flushing = false }: StreamPipelineBarProps) => {
  const isStreamActive = pipeline.mode === 'redis-streams' && pipeline.redisConnected;

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-silver-200 bg-white/85 px-4 py-3 backdrop-blur-sm shadow-2xs lg:flex-row lg:items-center">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* Mode badge */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-2 w-2 rounded-full ${
              isStreamActive ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="text-xs font-bold text-silver-800">
            {isStreamActive ? 'Redis Streams Pipeline' : 'Direct DB Fallback'}
          </span>
          <span className="rounded-md border border-silver-200 bg-beige-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-silver-500">
            {pipeline.consumerGroup}
          </span>
        </div>

        <div className="hidden h-3.5 w-px bg-silver-200 sm:block" />

        {/* Telemetry chips */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-silver-600">
          <span className="tabular-nums">
            Queue Lag:{' '}
            <strong
              className={
                pipeline.streamLength > 0 ? 'font-bold text-forest-600' : 'font-bold text-silver-800'
              }
            >
              {pipeline.streamLength.toLocaleString()}
            </strong>
          </span>

          <span className="text-silver-300">•</span>

          <span className="tabular-nums">
            Coalesced:{' '}
            <strong className="font-bold text-silver-800">
              {pipeline.eventsProcessed.toLocaleString()}
            </strong>{' '}
            events →{' '}
            <strong className="font-bold text-silver-800">
              {pipeline.batchesFlushed.toLocaleString()}
            </strong>{' '}
            flushes
          </span>

          {pipeline.writeReductionPct > 0 && (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
              −{pipeline.writeReductionPct}% DB trips
            </span>
          )}

          <span className="hidden text-silver-400 xl:inline">
            (Last flush: {formatRelativeFlush(pipeline.lastFlushAt)})
          </span>
        </div>
      </div>

      {/* Action button */}
      <div className="flex items-center justify-between gap-2.5 lg:justify-end">
        <span className="text-[11px] font-medium text-silver-400 xl:hidden">
          Flushed {formatRelativeFlush(pipeline.lastFlushAt)}
        </span>

        <button
          type="button"
          onClick={onFlush}
          disabled={flushing || !isStreamActive}
          title={
            isStreamActive
              ? 'Drain queued Redis Stream events into MongoDB bulkWrite immediately'
              : 'Redis unavailable — writes are going directly to MongoDB'
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-forest-50 px-3 py-1.5 text-xs font-bold text-forest-600 transition-all hover:bg-forest-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <svg
            className={`h-3.5 w-3.5 ${flushing ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
          <span>{flushing ? 'Flushing…' : 'Flush Stream'}</span>
        </button>
      </div>
    </div>
  );
};

export default StreamPipelineBar;
