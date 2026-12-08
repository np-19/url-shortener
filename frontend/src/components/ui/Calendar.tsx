import type * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker, type DayPickerProps, type DropdownProps } from 'react-day-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './Select';
import { cn } from './cn';

function CalendarDropdown({ options = [], value, onChange, 'aria-label': ariaLabel }: DropdownProps) {
  const stringValue = value !== undefined ? String(value) : '';
  const isNumeric = options.every((opt) => /^\d+$/.test(opt.label));

  return (
    <Select
      value={stringValue}
      onValueChange={(next) => {
        onChange?.({
          target: { value: next },
        } as React.ChangeEvent<HTMLSelectElement>);
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          'h-7 w-auto min-w-[68px] gap-1 px-2 text-xs font-medium',
          isNumeric && 'font-mono tabular-nums min-w-[74px]'
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[60] min-w-[84px]">
        {options.map((opt) => (
          <SelectItem
            key={opt.value}
            value={String(opt.value)}
            disabled={opt.disabled}
            className={cn('text-xs', isNumeric && 'font-mono tabular-nums')}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  fixedWeeks = true,
  captionLayout = 'dropdown',
  startMonth,
  endMonth,
  formatters,
  components,
  ...props
}: DayPickerProps) {
  const currentYear = new Date().getFullYear();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      fixedWeeks={fixedWeeks}
      captionLayout={captionLayout}
      startMonth={startMonth ?? new Date(currentYear - 10, 0)}
      endMonth={endMonth ?? new Date(currentYear + 15, 11)}
      formatters={{
        formatMonthDropdown: (date) => date.toLocaleString('en-US', { month: 'short' }),
        ...formatters,
      }}
      className={cn('p-1 select-none', className)}
      classNames={{
        months: 'relative flex flex-col gap-2',
        month: 'space-y-2',
        month_caption: 'flex h-7 items-center pr-16',
        caption_label: 'text-sm font-medium tracking-[-0.01em] text-[#151614]',
        dropdowns: 'flex items-center gap-1.5',
        nav: 'absolute right-0 top-0 flex items-center gap-1',
        button_previous:
          'inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#DDD8CE] bg-[#FDFCF9] text-[#43413B] hover:bg-[#EAE6DD]/70 hover:text-[#151614] cursor-pointer transition-colors',
        button_next:
          'inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#DDD8CE] bg-[#FDFCF9] text-[#43413B] hover:bg-[#EAE6DD]/70 hover:text-[#151614] cursor-pointer transition-colors',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-9 text-center font-mono text-[11px] font-normal text-[#767268] py-0.5',
        weeks: 'flex flex-col gap-0.5 mt-0.5',
        week: 'flex w-full',
        day: 'h-7 w-9 p-0 text-center text-xs',
        day_button:
          'inline-flex h-7 w-9 items-center justify-center rounded-[4px] font-mono tabular-nums text-xs transition-colors hover:bg-[#EAE6DD]/70 hover:text-[#151614] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6D51]/25',
        selected:
          '[&>button]:bg-[#151614] [&>button]:text-[#FDFCF9] [&>button]:hover:bg-[#262824] [&>button]:hover:text-[#FDFCF9]',
        today: '[&>button]:border [&>button]:border-[#0F6D51] [&>button]:text-[#0F6D51] [&>button]:font-medium',
        outside: 'text-[#767268]/40',
        disabled: 'text-[#767268]/35 [&>button]:cursor-not-allowed [&>button]:hover:bg-transparent',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          ),
        Dropdown: CalendarDropdown,
        ...components,
      }}
      {...props}
    />
  );
}
