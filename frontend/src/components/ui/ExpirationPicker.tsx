import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CalendarClock, ChevronDown, Clock } from 'lucide-react';
import { Button } from './Button';
import { Calendar } from './Calendar';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './Dialog';
import { ScrollArea } from './ScrollArea';
import { cn } from './cn';

export type ExpirationPresetId = 'never' | '1h' | '24h' | '7d' | '30d' | '90d' | '1y' | 'custom';

const PRESETS: ReadonlyArray<{ id: Exclude<ExpirationPresetId, 'custom'>; label: string; ms: number }> = [
  { id: 'never', label: 'Never', ms: 0 },
  { id: '1h', label: '1h', ms: 3_600_000 },
  { id: '24h', label: '24h', ms: 86_400_000 },
  { id: '7d', label: '7d', ms: 7 * 86_400_000 },
  { id: '30d', label: '30d', ms: 30 * 86_400_000 },
  { id: '90d', label: '90d', ms: 90 * 86_400_000 },
  { id: '1y', label: '1y', ms: 365 * 86_400_000 },
];

const TIME_SLOTS: ReadonlyArray<{ value: string; hh: number; mm: number; tag?: string }> = (() => {
  const list: Array<{ value: string; hh: number; mm: number; tag?: string }> = [
    { value: '23:59', hh: 23, mm: 59, tag: 'EOD' },
  ];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      list.push({
        value: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        hh: h,
        mm: m,
      });
    }
  }
  return list;
})();

function formatTimeDisplay(hh: number, mm: number, use24h: boolean): string {
  const mStr = String(mm).padStart(2, '0');
  if (use24h) {
    return `${String(hh).padStart(2, '0')}:${mStr}`;
  }
  const ap = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${h12}:${mStr} ${ap}`;
}

function formatRelativeDuration(targetMs: number): string {
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return 'expired';
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `in ${Math.max(1, mins)}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `in ${hrs}h`;
  const days = Math.round(hrs / 24);
  return `in ${days}d`;
}

function parseTimeInput(raw: string): { hh: number; mm: number } | null {
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;
  let hh = Number(match[1]);
  const mm = Number(match[2]);
  const ap = match[3];
  if (mm < 0 || mm > 59) return null;
  if (ap) {
    if (hh < 1 || hh > 12) return null;
    if (ap === 'PM' && hh < 12) hh += 12;
    if (ap === 'AM' && hh === 12) hh = 0;
  } else if (hh < 0 || hh > 23) {
    return null;
  }
  return { hh, mm };
}

export function ExpirationPicker({
  value,
  preset,
  onChange,
}: {
  value: string | null;
  preset: ExpirationPresetId;
  onChange: (nextIso: string | null, nextPreset: ExpirationPresetId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [use24h, setUse24h] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(() => new Date(Date.now() + 7 * 86_400_000));
  const [draftHh, setDraftHh] = useState(23);
  const [draftMm, setDraftMm] = useState(59);
  const [timeInput, setTimeInput] = useState('23:59');
  const [draftPreset, setDraftPreset] = useState<ExpirationPresetId>(preset);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const base = value ? new Date(value) : new Date(Date.now() + 7 * 86_400_000);
      const validBase = Number.isNaN(base.getTime()) ? new Date(Date.now() + 7 * 86_400_000) : base;
      const hh = value ? validBase.getHours() : 23;
      const mm = value ? validBase.getMinutes() : 59;
      setDraftDate(new Date(validBase.getFullYear(), validBase.getMonth(), validBase.getDate()));
      setDraftHh(hh);
      setDraftMm(mm);
      setTimeInput(formatTimeDisplay(hh, mm, use24h));
      setDraftPreset(preset);
    }
    setOpen(nextOpen);
  };

  const composedDraft = useMemo(
    () =>
      new Date(
        draftDate.getFullYear(),
        draftDate.getMonth(),
        draftDate.getDate(),
        draftHh,
        draftMm,
        0,
        0
      ),
    [draftDate, draftHh, draftMm]
  );

  const isDraftValid = draftPreset === 'never' || composedDraft.getTime() > Date.now();
  const isTodaySelected =
    draftDate.getFullYear() === todayStart.getFullYear() &&
    draftDate.getMonth() === todayStart.getMonth() &&
    draftDate.getDate() === todayStart.getDate();

  const applyTime = (hh: number, mm: number, next24h = use24h) => {
    setDraftHh(hh);
    setDraftMm(mm);
    setTimeInput(formatTimeDisplay(hh, mm, next24h));
  };

  const handlePresetClick = (p: (typeof PRESETS)[number]) => {
    if (p.id === 'never') {
      onChange(null, 'never');
      setOpen(false);
      return;
    }
    const target = new Date(Date.now() + p.ms);
    setDraftDate(new Date(target.getFullYear(), target.getMonth(), target.getDate()));
    applyTime(target.getHours(), target.getMinutes());
    setDraftPreset(p.id);
  };

  const committedDate = value ? new Date(value) : null;
  const hasCommitted = Boolean(committedDate && !Number.isNaN(committedDate.getTime()));

  return (
    <>
      <button
        type="button"
        aria-label="Expiration"
        onClick={() => handleOpenChange(true)}
        className={cn(
          'flex h-10 w-full items-center justify-between gap-2 rounded-[5px] border border-[#DDD8CE] bg-[#FDFCF9] px-3 text-left transition-all duration-150 hover:border-[#C4BEB2] focus:border-[#0F6D51] focus:outline-none focus:ring-2 focus:ring-[#0F6D51]/15 cursor-pointer',
          open && 'border-[#0F6D51] ring-2 ring-[#0F6D51]/15'
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#767268]" />
          {hasCommitted && committedDate ? (
            <span className="truncate font-mono text-xs text-[#151614]">
              {format(committedDate, 'MMM d, yyyy')} &middot;{' '}
              {formatTimeDisplay(committedDate.getHours(), committedDate.getMinutes(), use24h)}
            </span>
          ) : (
            <span className="truncate text-sm text-[#151614]">Never expires</span>
          )}
        </span>

        <span className="flex shrink-0 items-center gap-1.5">
          {hasCommitted && committedDate && (
            <span className="rounded-[3px] bg-[#E5F1EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#0B563F]">
              {formatRelativeDuration(committedDate.getTime())}
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-[#767268] transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        </span>
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          hideClose
          className="flex max-h-[calc(100vh-2rem)] w-auto max-w-[calc(100vw-2rem)] flex-col overflow-hidden p-0"
        >
          <DialogTitle className="sr-only">Select expiration date and time</DialogTitle>
          <DialogDescription className="sr-only">
            Choose a quick TTL preset or a custom expiration date and time.
          </DialogDescription>
        {/* Top Quick Preset Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] bg-[#F3F0E9]/80 px-3 py-1.5">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
            Quick TTL
          </span>
          <div className="flex flex-wrap items-center gap-0.5 rounded-[5px] border border-[#DDD8CE] bg-[#EAE6DD]/80 p-0.5">
            {PRESETS.map((p) => {
              const active = draftPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetClick(p)}
                  className={cn(
                    'rounded-[3px] px-2 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_2px_rgba(21,22,20,0.08)]'
                      : 'text-[#767268] hover:text-[#151614]'
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Column Body: Calendar + Scrollable Time Column */}
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col sm:flex-row">
            <div className="p-2.5">
              <Calendar
                mode="single"
                selected={draftPreset === 'never' ? undefined : draftDate}
                month={draftDate}
                onMonthChange={(m) => setDraftDate(m)}
                onSelect={(day) => {
                  if (day) {
                    setDraftDate(day);
                    setDraftPreset('custom');
                  }
                }}
                startMonth={new Date(todayStart.getFullYear(), todayStart.getMonth())}
                endMonth={new Date(todayStart.getFullYear() + 15, 11)}
                disabled={{ before: todayStart }}
              />
            </div>

            <div className="flex w-full flex-col border-t border-[#EAE5DC] bg-[#F8F6F1] sm:w-[158px] sm:border-l sm:border-t-0">
              <div className="space-y-1.5 border-b border-[#EAE5DC] px-2.5 pb-2 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
                    Time
                  </span>
                  <div className="inline-flex rounded-[4px] border border-[#DDD8CE] bg-[#EAE6DD]/70 p-0.5">
                    {[
                      { label: '12h', val: false },
                      { label: '24h', val: true },
                    ].map((mode) => (
                      <button
                        key={mode.label}
                        type="button"
                        onClick={() => {
                          setUse24h(mode.val);
                          setTimeInput(formatTimeDisplay(draftHh, draftMm, mode.val));
                        }}
                        className={cn(
                          'rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-medium cursor-pointer transition-colors',
                          use24h === mode.val
                            ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_1px_rgba(21,22,20,0.06)]'
                            : 'text-[#767268] hover:text-[#151614]'
                        )}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex h-7 items-center gap-1.5 rounded-[4px] border border-[#DDD8CE] bg-[#FDFCF9] px-2 focus-within:border-[#0F6D51]">
                  <Clock className="h-3 w-3 shrink-0 text-[#767268]" />
                  <input
                    type="text"
                    aria-label="Expiration time"
                    value={timeInput}
                    onChange={(e) => {
                      setTimeInput(e.target.value);
                      const parsed = parseTimeInput(e.target.value);
                      if (parsed) {
                        setDraftHh(parsed.hh);
                        setDraftMm(parsed.mm);
                        setDraftPreset('custom');
                      }
                    }}
                    onBlur={() => setTimeInput(formatTimeDisplay(draftHh, draftMm, use24h))}
                    className="w-full bg-transparent font-mono text-xs text-[#151614] focus:outline-none"
                  />
                </div>
              </div>

              <ScrollArea className="h-[160px] sm:h-[180px]">
                <div className="space-y-1 p-2">
                  {TIME_SLOTS.map((slot) => {
                    const isActive = draftHh === slot.hh && draftMm === slot.mm;
                    const slotPast =
                      isTodaySelected &&
                      new Date(
                        draftDate.getFullYear(),
                        draftDate.getMonth(),
                        draftDate.getDate(),
                        slot.hh,
                        slot.mm
                      ).getTime() <= Date.now();

                    return (
                      <button
                        key={slot.value}
                        type="button"
                        disabled={slotPast}
                        onClick={() => {
                          applyTime(slot.hh, slot.mm);
                          setDraftPreset('custom');
                        }}
                        className={cn(
                          'flex h-7 w-full items-center justify-between rounded-[4px] border px-2 font-mono text-[11px] transition-colors cursor-pointer',
                          isActive
                            ? 'border-[#151614] bg-[#151614] text-[#FDFCF9]'
                            : 'border-[#EAE5DC] bg-[#FDFCF9] text-[#43413B] hover:border-[#C4BEB2] hover:bg-[#EAE6DD]/40 hover:text-[#151614]',
                          slotPast && 'opacity-35 cursor-not-allowed hover:bg-[#FDFCF9]'
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />}
                          <span>{formatTimeDisplay(slot.hh, slot.mm, use24h)}</span>
                        </span>
                        {slot.tag && (
                          <span
                            className={cn(
                              'text-[9px] uppercase tracking-[0.04em]',
                              isActive ? 'text-[#FDFCF9]/70' : 'text-[#767268]'
                            )}
                          >
                            {slot.tag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          </div>
        </ScrollArea>

        {/* Footer Preview & Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#EAE5DC] bg-[#FDFCF9] px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                draftPreset === 'never'
                  ? 'bg-[#767268]'
                  : isDraftValid
                    ? 'bg-[#0F6D51]'
                    : 'bg-[#C5283D]'
              )}
            />
            {draftPreset === 'never' ? (
              <span className="text-[#767268]">Never expires</span>
            ) : (
              <span className="truncate font-mono text-[11px] text-[#151614]">
                {format(composedDraft, 'MMM d, yyyy')} &middot;{' '}
                {formatTimeDisplay(draftHh, draftMm, use24h)}
                <span className="ml-1.5 text-[#C7501E]">
                  ({formatRelativeDuration(composedDraft.getTime())})
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange(null, 'never');
                setOpen(false);
              }}
            >
              Clear
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!isDraftValid}
              onClick={() => {
                if (draftPreset === 'never') {
                  onChange(null, 'never');
                } else {
                  onChange(composedDraft.toISOString(), draftPreset);
                }
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
