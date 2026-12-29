import { Fragment, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays } from '@/lib/sameCalendarDay';

/** The parts that the calendars of Plan and History share. */

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface PagerProps {
  /** What the buttons do, for screen readers: "Previous month". */
  labels: [previous: string, next: string];
  /** Left out when there is nothing further that way. */
  onPrevious?: () => void;
  onNext?: () => void;
}

export function Pager({ labels, onPrevious, onNext }: PagerProps) {
  // Not `disabled`: a button that switches off under your finger would lose the focus.
  const button = 'grid size-11 touch-manipulation place-items-center aria-disabled:text-faint';
  return (
    <span className="-mr-3 flex">
      <button type="button" aria-label={labels[0]} aria-disabled={!onPrevious} onClick={onPrevious} className={button}>
        <ChevronLeft size={20} strokeWidth={2.2} />
      </button>
      <button type="button" aria-label={labels[1]} aria-disabled={!onNext} onClick={onNext} className={button}>
        <ChevronRight size={20} strokeWidth={2.2} />
      </button>
    </span>
  );
}

interface DayGridProps {
  /** Midnight of the first day, and of the day after the last one. */
  from: number;
  to: number;
  /** Adds a narrow column in front, filled per row from the date of its Monday. */
  weekLabel?: (monday: number) => ReactNode;
  /** Draws one day, from its midnight. */
  children: (date: number) => ReactNode;
}

/** Days in columns from Monday to Sunday. */
export function DayGrid({ from, to, weekLabel, children }: DayGridProps) {
  const blanks = (new Date(from).getDay() + 6) % 7;
  const dates: number[] = [];
  for (let date = from; date < to; date = addDays(date, 1)) dates.push(date);
  return (
    <div
      className={`grid text-center text-t15 ${
        weekLabel ? 'grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] gap-x-[3px] gap-y-1.5 max-[389px]:-mx-2' : 'grid-cols-7 gap-1.5'
      }`}
    >
      {weekLabel && <span aria-hidden="true" className="text-t14 text-soft">Wk</span>}
      {WEEKDAYS.map((d) => <span key={d} aria-hidden="true" className="text-t14 text-soft">{d}</span>)}
      {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
      {dates.map((date, i) => (
        <Fragment key={date}>
          {weekLabel && (i + blanks) % 7 === 0 && weekLabel(date)}
          {children(date)}
        </Fragment>
      ))}
    </div>
  );
}

interface DateNumberProps {
  date: number;
  isToday: boolean;
  /** Nothing happens on this day. */
  quiet?: boolean;
  /** The day itself is solid clay, so today turns around: a white circle. */
  onClay?: boolean;
  /** "1 Jan" on the first of a month. */
  withMonth?: boolean;
  className?: string;
}

/** The number of a day. Today has a circle around it. */
export function DateNumber({ date, isToday, quiet, onClay, withMonth, className = '' }: DateNumberProps) {
  const d = new Date(date);
  const look = isToday ? (onClay ? 'bg-white text-clay' : 'bg-clay text-white') : quiet ? 'font-normal text-soft' : '';
  return (
    <span className={`grid h-[1.5em] min-w-[1.5em] place-items-center whitespace-nowrap rounded-full !leading-none ${look} ${className}`}>
      {withMonth && d.getDate() === 1 ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : d.getDate()}
    </span>
  );
}
