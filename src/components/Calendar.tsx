import { Fragment, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { dayStart } from '@/lib/sameCalendarDay';

/** The parts that the calendars of Plan and History share. */

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface PagerProps {
  unit: 'week' | 'month';
  /** Left out when there is nothing further that way. */
  onPrevious?: () => void;
  onNext?: () => void;
}

export function Pager({ unit, onPrevious, onNext }: PagerProps) {
  const button = 'grid size-11 touch-manipulation place-items-center disabled:text-faint';
  return (
    <span className="-mr-3 flex">
      <button type="button" aria-label={`Previous ${unit}`} disabled={!onPrevious} onClick={onPrevious} className={button}>
        <ChevronLeft size={20} strokeWidth={2.2} />
      </button>
      <button type="button" aria-label={`Next ${unit}`} disabled={!onNext} onClick={onNext} className={button}>
        <ChevronRight size={20} strokeWidth={2.2} />
      </button>
    </span>
  );
}

/** A month from Monday to Sunday. `children` draws one day, from its midnight. */
export function MonthGrid({ month, children }: { month: Date; children: (date: number) => ReactNode }) {
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const blanks = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  return (
    <div className="grid grid-cols-7 gap-1.5 text-center text-t15">
      {WEEKDAYS.map((d) => <span key={d} className="text-t14 text-soft">{d}</span>)}
      {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
      {Array.from({ length: days }, (_, i) => <Fragment key={i}>{children(dayStart(new Date(y, m, i + 1)))}</Fragment>)}
    </div>
  );
}
