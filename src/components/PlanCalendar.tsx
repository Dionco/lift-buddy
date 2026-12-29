import { useMemo, useState } from 'react';
import { buildCalendar, type CalendarDay } from '@/lib/calendar';
import { buildHistoryModel } from '@/lib/historyModel';
import type { PlannedDay, PlannedWeek } from '@/lib/plan';
import { addDays, dayStart } from '@/lib/sameCalendarDay';
import { weekStart } from '@/lib/volume';
import { useTrainingStore } from '@/store/useTrainingStore';
import { MAIN_LIFTS, MainLift } from '@/types/training';
import { MonthGrid, Pager } from './Calendar';
import { SessionSheet } from './SessionSheet';

const format = (date: number, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString('en-GB', options);

/** Each lift has a fixed place, in a week as a column and in a month as a letter. */
const LIFTS: { lift: MainLift; name: string; letter: string }[] = MAIN_LIFTS.map((lift) => ({
  lift,
  name: lift === 'Bench Press' ? 'Bench' : lift,
  letter: lift[0],
}));

interface PlanCalendarProps {
  view: 'week' | 'month';
  weeks: PlannedWeek[];
  today: number;
  onOpenDay: (day: PlannedDay) => void;
}

/** The plan on a calendar: what you did, what is coming and when you rest. */
export function PlanCalendar({ view, weeks, today, onOpenDay }: PlanCalendarProps) {
  const sessions = useTrainingStore((s) => s.sessions);
  const trainingMaxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const calendar = useMemo(
    () => buildCalendar({ weeks, sessions, trainingMaxes, loadingIncrement }),
    [weeks, sessions, trainingMaxes, loadingIncrement],
  );
  // A date in the week or month on screen; null follows today.
  const [chosen, setChosen] = useState<number | null>(null);
  const [openSession, setOpenSession] = useState<string | null>(null);
  const opened = useMemo(() => openSession && buildHistoryModel(sessions).get(openSession), [openSession, sessions]);

  const at = new Date(chosen ?? today);
  const start = view === 'week' ? weekStart(at).getTime() : dayStart(new Date(at.getFullYear(), at.getMonth(), 1));
  const next = view === 'week' ? addDays(start, 7) : dayStart(new Date(at.getFullYear(), at.getMonth() + 1, 1));
  const showsToday = today >= start && today < next;
  const go = (to: number, end: number) => setChosen(today >= to && today < end ? null : to);

  const open = (day: CalendarDay) => {
    if (day.planned) onOpenDay(day.planned);
    else if (day.session) setOpenSession(day.session.id);
  };

  return (
    <section className="mt-5">
      <div className="flex min-h-11 items-center">
        <h2 className="flex-1 whitespace-nowrap text-t24 max-[359px]:text-t17 max-[359px]:font-strong">
          {view === 'week' ? weekTitle(start) : format(start, { month: 'long', year: 'numeric' })}
        </h2>
        {!showsToday && (
          <button type="button" onClick={() => setChosen(null)} className="mr-1 min-h-11 px-2.5 text-t15 font-strong">Today</button>
        )}
        <Pager
          unit={view}
          onPrevious={start > calendar.first ? () => go(view === 'week' ? addDays(start, -7) : previousMonth(start), start) : undefined}
          onNext={next <= calendar.last ? () => go(next, view === 'week' ? addDays(next, 7) : nextMonth(next)) : undefined}
        />
      </div>
      {view === 'week' ? (
        <WeekGrid start={start} today={today} day={calendar.day} onOpen={open} weeks={weeks} inKg={!!trainingMaxes} />
      ) : (
        <>
          <div className="mt-2">
            <MonthGrid month={at}>{(date) => <MonthCell day={calendar.day(date)} isToday={date === today} onOpen={open} />}</MonthGrid>
          </div>
          <Legend />
        </>
      )}
      {opened && <SessionSheet item={opened} onClose={() => setOpenSession(null)} />}
    </section>
  );
}

const previousMonth = (start: number) => dayStart(new Date(new Date(start).getFullYear(), new Date(start).getMonth() - 1, 1));
const nextMonth = (start: number) => dayStart(new Date(new Date(start).getFullYear(), new Date(start).getMonth() + 1, 1));

/** "4 to 10 Jan", "28 Dec to 3 Jan" */
function weekTitle(start: number): string {
  const end = addDays(start, 6);
  const long = { day: 'numeric', month: 'short' } as const;
  const sameMonth = new Date(start).getMonth() === new Date(end).getMonth();
  return `${format(start, sameMonth ? { day: 'numeric' } : long)} to ${format(end, long)}`;
}

/** "Week 4, heavy triples and doubles". After a delay a calendar week can hold two of the program: "Weeks 3 and 4". */
function programWeekText(weeks: PlannedWeek[]): string | null {
  if (weeks.length === 0) return null;
  const [{ week }] = weeks;
  if (weeks.length > 1) return `Weeks ${weeks.map((w) => w.week.weekNumber).join(' and ')}`;
  return [`Week ${week.weekNumber}`, week.summary && week.summary[0].toLowerCase() + week.summary.slice(1)].filter(Boolean).join(', ');
}

/** For screen readers: "Tuesday 29 December, today, planned: Close-grip bench. Bench 82.5, 3 × 5". */
function describe({ date, state, title, lifts }: CalendarDay, isToday: boolean): string {
  const work = LIFTS.flatMap(({ lift, name }) => (lifts[lift] ? `${name} ${lifts[lift].load}, ${lifts[lift].work}` : []));
  const day = [format(date, { weekday: 'long', day: 'numeric', month: 'long' }), isToday && 'today', state].filter(Boolean).join(', ');
  return state === 'rest' ? day : [`${day}: ${title}`, ...work].join('. ');
}

const TILE = { done: 'bg-clay-pale', planned: 'bg-box' };

interface WeekGridProps {
  start: number;
  today: number;
  day: (date: number) => CalendarDay;
  weeks: PlannedWeek[];
  /** Without Training Maxes the planned weights are percentages. */
  inKg: boolean;
  onOpen: (day: CalendarDay) => void;
}

function WeekGrid({ start, today, day, weeks, inKg, onOpen }: WeekGridProps) {
  const columns = 'grid grid-cols-[44px_repeat(3,minmax(0,1fr))] gap-x-1.5';
  const shown = weeks.filter((w) => w.days.some((d) => d.date !== null && d.date >= start && d.date < addDays(start, 7)));
  const testWeek = shown.find((w) => w.testWeek !== null)?.testWeek;
  return (
    <>
      {/* A no-break space keeps the days in place in weeks without a program. */}
      <p className="text-t15 text-soft">{programWeekText(shown) ?? '\u00a0'}</p>
      <div aria-hidden="true" className={`${columns} mt-3 text-center text-t15 text-soft`}>
        <span />
        {LIFTS.map(({ lift, name }) => <span key={lift}>{name}</span>)}
      </div>
      <ol className="mt-1.5 flex flex-col gap-1.5">
        {Array.from({ length: 7 }, (_, i) => day(addDays(start, i))).map((d) => {
          const isToday = d.date === today;
          const date = (
            <span className="flex flex-col items-center justify-center">
              <span className={`text-t14 !leading-tight ${isToday ? 'font-strong text-clay' : 'text-soft'}`}>{format(d.date, { weekday: 'short' })}</span>
              <DateNumber date={d.date} isToday={isToday} quiet={d.state === 'rest' || d.state === 'none'} className="text-t20" />
            </span>
          );
          if (d.state === 'rest' || d.state === 'none') {
            return (
              <li key={d.date} className={`${columns} min-h-[52px]`}>
                {date}
                <span className="col-span-3 flex items-center justify-center text-t15 text-soft">{d.title}</span>
              </li>
            );
          }
          const lifts = LIFTS.filter(({ lift }) => d.lifts[lift]);
          return (
            <li key={d.date}>
              <button
                type="button"
                aria-label={describe(d, isToday)}
                onClick={() => onOpen(d)}
                className={`${columns} min-h-[58px] w-full touch-manipulation text-center active:opacity-80`}
              >
                {date}
                {lifts.length === 0 && (
                  <span className={`col-span-3 flex items-center justify-center rounded-row px-2 text-t15 font-strong ${TILE[d.state]}`}>{d.title}</span>
                )}
                {lifts.length > 0 && LIFTS.map(({ lift }) => {
                  const work = d.lifts[lift];
                  return work ? (
                    <span key={lift} className={`flex flex-col items-center justify-center rounded-row ${TILE[d.state]}`}>
                      <span className="text-t20">{work.load}</span>
                      <span className="text-t14 !leading-tight text-soft">{work.work}</span>
                    </span>
                  ) : <span key={lift} />;
                })}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-t14 text-soft">
        {inKg ? 'The heaviest set of each lift, in kg.' : 'The heaviest set of each lift. A % is of your training max.'}
        {testWeek ? ` The tests in week ${testWeek} will change these weights.` : ''}
      </p>
    </>
  );
}

function DateNumber({ date, isToday, quiet, className }: { date: number; isToday: boolean; quiet: boolean; className: string }) {
  const look = isToday ? 'bg-clay text-white' : quiet ? 'font-normal text-soft' : '';
  return <span className={`grid h-[1.5em] min-w-[1.5em] place-items-center rounded-full !leading-none ${look} ${className}`}>{new Date(date).getDate()}</span>;
}

function MonthCell({ day, isToday, onOpen }: { day: CalendarDay; isToday: boolean; onOpen: (day: CalendarDay) => void }) {
  const quiet = day.state === 'rest' || day.state === 'none';
  const number = <DateNumber date={day.date} isToday={isToday} quiet={quiet} className="text-t15 font-strong" />;
  if (quiet) return <span className="flex h-[54px] flex-col items-center pt-1">{number}</span>;
  const hasLifts = LIFTS.some(({ lift }) => day.lifts[lift]);
  return (
    <button
      type="button"
      aria-label={describe(day, isToday)}
      onClick={() => onOpen(day)}
      className={`flex h-[54px] touch-manipulation flex-col items-center rounded-row pt-1 active:opacity-80 ${TILE[day.state as 'done' | 'planned']}`}
    >
      {number}
      {day.isTestDay || !hasLifts ? (
        <span className="text-t14 font-strong">{day.isTestDay ? 'Test' : 'Extra'}</span>
      ) : (
        <span className="grid w-full grid-cols-3 px-[3px] text-t14 font-strong">
          {LIFTS.map(({ lift, letter }) => <span key={lift}>{day.lifts[lift] && letter}</span>)}
        </span>
      )}
    </button>
  );
}

function Legend() {
  const row = 'flex flex-wrap gap-x-4 gap-y-1';
  return (
    <div className="mt-3 flex flex-col gap-1 text-t14 text-soft">
      <p className={row}>
        {LIFTS.map(({ letter, name }) => <span key={letter}><strong className="font-strong text-ink">{letter}</strong> {name}</span>)}
      </p>
      <p className={row}>
        <span className="flex items-center gap-[7px]"><span className="size-3.5 rounded bg-clay-pale" />Done</span>
        <span className="flex items-center gap-[7px]"><span className="size-3.5 rounded bg-track" />Planned</span>
      </p>
    </div>
  );
}
