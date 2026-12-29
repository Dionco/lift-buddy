import { useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useSwipe } from '@/hooks/useSwipe';
import { buildCalendar, type CalendarDay, type CalendarEntry } from '@/lib/calendar';
import { buildHistoryModel } from '@/lib/historyModel';
import type { PlannedDay, PlannedWeek } from '@/lib/plan';
import { addDays } from '@/lib/sameCalendarDay';
import { weekStart } from '@/lib/volume';
import { dayTitle } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { MAIN_LIFTS, MainLift } from '@/types/training';
import { DateNumber, DayGrid, Pager } from './Calendar';
import { SmallButton } from './kit';
import { SessionSheet } from './SessionSheet';

const format = (date: number, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString('en-GB', options);
const monday = (date: number) => weekStart(new Date(date)).getTime();

/** Each lift has a fixed place, in a week as a column and in a month as a letter. */
const LIFTS: { lift: MainLift; name: string; letter: string }[] = MAIN_LIFTS.map((lift) => ({
  lift,
  name: lift === 'Bench Press' ? 'Bench' : lift,
  letter: lift[0],
}));

/** Month shows at least five weeks, and goes back by five. */
const MONTH = 5 * 7;

interface PlanCalendarProps {
  view: 'week' | 'month';
  weeks: PlannedWeek[];
  today: number;
  /** A date in the week or month on screen; null follows today. */
  at: number | null;
  onAt: (date: number | null) => void;
  /** Shows the week of a date, for a day with more than one workout. */
  onShowWeek: (date: number) => void;
  onOpenDay: (day: PlannedDay) => void;
  onSetMaxes: () => void;
}

/** The plan on a calendar: what you did, what is coming and when you rest. */
export function PlanCalendar({ view, weeks, today, at, onAt, onShowWeek, onOpenDay, onSetMaxes }: PlanCalendarProps) {
  const sessions = useTrainingStore((s) => s.sessions);
  const trainingMaxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const calendar = useMemo(
    () => buildCalendar({ weeks, sessions, today, trainingMaxes, loadingIncrement }),
    [weeks, sessions, today, trainingMaxes, loadingIncrement],
  );
  const [openSession, setOpenSession] = useState<string | null>(null);
  const opened = useMemo(() => openSession && buildHistoryModel(sessions).get(openSession), [openSession, sessions]);
  const heading = useRef<HTMLHeadingElement>(null);

  const page = (date: number) => (view === 'week' ? weekOf(date) : monthOf(date, today, calendar));
  const isOn = (date: number, [from, to]: Period) => date >= from && date < to;
  const [from, to] = page(at ?? today);
  const go = (date: number) => onAt(isOn(today, page(date)) ? null : date);
  const onPrevious = from > calendar.first ? () => go(addDays(from, view === 'week' ? -7 : -MONTH)) : undefined;
  const onNext = to <= calendar.last ? () => go(to) : undefined;
  const swipe = useSwipe(onPrevious, onNext);

  const open = ({ planned, session }: CalendarEntry) => {
    if (planned) onOpenDay(planned);
    else if (session) setOpenSession(session.id);
  };

  return (
    <section className="mt-3">
      <div className="flex min-h-11 flex-wrap items-center">
        <h2
          ref={heading}
          tabIndex={-1}
          aria-live="polite"
          className="flex-1 whitespace-nowrap text-t24 outline-none max-[383px]:text-t20 max-[359px]:text-t17 max-[359px]:font-strong"
        >
          {rangeText(from, addDays(to, -1))}
        </h2>
        {!isOn(today, [from, to]) && (
          <button
            type="button"
            onClick={() => {
              onAt(null);
              // This button goes away, so the focus needs a new place.
              heading.current?.focus({ preventScroll: true });
            }}
            className="mr-1 min-h-11 px-2.5 text-t15 font-strong"
          >
            Today
          </button>
        )}
        <Pager
          labels={view === 'week' ? ['Previous week', 'Next week'] : ['Earlier weeks', 'Later weeks']}
          onPrevious={onPrevious}
          onNext={onNext}
        />
      </div>
      <div {...swipe} className="[touch-action:pan-y_pinch-zoom]">
        {view === 'week' ? (
          <WeekGrid start={from} today={today} day={calendar.day} weeks={weeks} onOpen={open} onSetMaxes={trainingMaxes ? undefined : onSetMaxes} />
        ) : (
          <div className="mt-1">
            <DayGrid from={from} to={to} weekLabel={(date) => <WeekNumbers weeks={weeksIn(weeks, date)} />}>
              {(date) => (
                <MonthCell
                  day={calendar.day(date)}
                  isToday={date === today}
                  onOpen={(entries) => (entries.length > 1 ? onShowWeek(date) : open(entries[0]))}
                />
              )}
            </DayGrid>
            <Legend />
          </div>
        )}
      </div>
      {opened && <SessionSheet item={opened} onClose={() => setOpenSession(null)} />}
    </section>
  );
}

/** From a Monday up to the Monday after the last day. */
type Period = [from: number, to: number];

const weekOf = (date: number): Period => [monday(date), addDays(monday(date), 7)];

/** Month doesn't stop at the end of a calendar month: it runs from last week to the end of the
 *  plan, so everything that is coming is on screen. Before that, it goes back in steps. */
function monthOf(date: number, today: number, { first, last }: { first: number; last: number }): Period {
  let to = addDays(monday(last), 7);
  let from = Math.max(Math.min(addDays(monday(today), -7), addDays(to, -MONTH)), monday(first));
  while (date < from) [from, to] = [addDays(from, -MONTH), from];
  return [from, to];
}

/** "4 to 10 Jan", "28 Dec to 3 Jan" */
function rangeText(first: number, last: number): string {
  const long = { day: 'numeric', month: 'short' } as const;
  const sameMonth = new Date(first).getMonth() === new Date(last).getMonth();
  return `${format(first, sameMonth ? { day: 'numeric' } : long)} to ${format(last, long)}`;
}

/** The program weeks in a calendar week. After a delay there can be two. */
const weeksIn = (weeks: PlannedWeek[], start: number) =>
  weeks.filter((w) => w.days.some((d) => d.date !== null && d.date >= start && d.date < addDays(start, 7)));

/** "Week 4, heavy triples and doubles", or "Weeks 3 and 4". */
function programWeekText(shown: PlannedWeek[]): string | null {
  if (shown.length === 0) return null;
  const [{ week }] = shown;
  if (shown.length > 1) return `Weeks ${shown.map((w) => w.week.weekNumber).join(' and ')}`;
  const summary = week.summary && `, ${week.summary[0].toLowerCase()}${week.summary.slice(1)}`;
  return `Week ${week.weekNumber}${summary ?? ''}`;
}

/** For screen readers: "Tuesday 29 December, today". */
const dateText = (date: number, isToday: boolean) =>
  `${format(date, { weekday: 'long', day: 'numeric', month: 'long' })}${isToday ? ', today' : ''}`;

/** For screen readers: "planned: Close-grip bench. Close-grip bench 82.5, 3 × 5". */
function entryText({ state, title, lifts }: CalendarEntry): string {
  const work = LIFTS.flatMap(({ lift, name }) => {
    const w = lifts[lift];
    return w ? `${w.variation?.name ?? name} ${w.load}, ${w.work}` : [];
  });
  return [`${state}: ${title}`, ...work].join('. ');
}

const TILE = { done: 'bg-clay-pale', planned: 'bg-box' };
/** Around everything that is a test. */
const TEST = 'ring-[1.5px] ring-inset ring-ink';

interface WeekGridProps {
  start: number;
  today: number;
  day: (date: number) => CalendarDay;
  weeks: PlannedWeek[];
  onOpen: (entry: CalendarEntry) => void;
  /** Only without Training Maxes: the planned weights are percentages then. */
  onSetMaxes?: () => void;
}

function WeekGrid({ start, today, day, weeks, onOpen, onSetMaxes }: WeekGridProps) {
  const columns = 'grid grid-cols-[2.75rem_repeat(3,minmax(0,1fr))] gap-x-1.5';
  const shown = weeksIn(weeks, start);
  const testWeek = shown.find((w) => w.testWeek !== null)?.testWeek;
  const end = addDays(start, 7);
  const days = Array.from({ length: 7 }, (_, i) => day(addDays(start, i)));
  const isDone = days.some((d) => d.entries.some((e) => e.state === 'done'));
  // At the end of this week there may be nothing left in it to look forward to.
  const isLeft = days.some((d) => d.date > today && d.entries.some((e) => e.state === 'planned'));
  const next = today >= start && today < end && !isLeft
    ? weeks.flatMap((w) => w.days).find((d) => d.place !== 'past' && d.day.exercises.length > 0 && d.date! >= end)
    : undefined;
  return (
    <>
      {/* A no-break space keeps the days in place in weeks without a program; on the narrowest
          screens there is always room for two lines. */}
      <p className="text-t15 text-soft [text-wrap:pretty] max-[359px]:min-h-[2.8em]">
        {programWeekText(shown) ?? '\u00a0'}
      </p>
      <div aria-hidden="true" className={`${columns} mt-2 text-center text-t15 text-soft`}>
        <span />
        {LIFTS.map(({ lift, name }) => <span key={lift}>{name}</span>)}
      </div>
      <ol className="mt-1.5 flex flex-col gap-1.5">
        {days.map(({ date, entries, isRest }) => {
          const isToday = date === today;
          const quiet = entries.length === 0;
          const dateLabel = (done: boolean) => (
            <span className="flex flex-col items-center justify-center">
              <span className={`flex items-center gap-0.5 text-t14 !leading-tight ${isToday ? 'font-strong text-clay' : 'text-soft'}`}>
                {format(date, { weekday: 'short' })}
                {done && <Check size={13} strokeWidth={3.2} className="-mr-1 text-ink" aria-hidden="true" />}
              </span>
              <DateNumber date={date} isToday={isToday} quiet={quiet} className={quiet ? '!h-[1.3em] text-t17' : 'text-t20'} />
            </span>
          );
          if (quiet) {
            return (
              <li key={date} className={`${columns} min-h-[2.375rem]`} aria-current={isToday ? 'date' : undefined}>
                {dateLabel(false)}
                <span className="col-span-3 flex items-center pl-1.5 text-t15 text-soft">
                  {isRest && 'Rest'}
                  {isToday && <span className="sr-only">, today</span>}
                </span>
              </li>
            );
          }
          return (
            <li key={date} className="flex flex-col gap-1.5" aria-current={isToday ? 'date' : undefined}>
              {entries.map((entry, i) => (
                <button
                  key={entry.session?.id ?? 'planned'}
                  type="button"
                  aria-label={`${dateText(date, isToday)}, ${entryText(entry)}`}
                  onClick={() => onOpen(entry)}
                  className={`${columns} min-h-[3.375rem] w-full touch-manipulation text-center active:opacity-80`}
                >
                  {i === 0 ? dateLabel(entry.state === 'done') : <span />}
                  <WeekTiles entry={entry} />
                </button>
              ))}
            </li>
          );
        })}
      </ol>
      {next && (
        <p className="mt-3 text-t15">
          <span className="text-soft">Next, {format(next.date!, { weekday: 'long', day: 'numeric', month: 'long' })}:</span> {dayTitle(next.day)}
        </p>
      )}
      {onSetMaxes && <SmallButton className="mt-2.5" onClick={onSetMaxes}>Set training maxes to see kg</SmallButton>}
      <p className="mt-3 text-t14 text-soft [text-wrap:pretty]">
        The heaviest set of each lift{onSetMaxes ? '. A % is of your training max' : ', in kg'}.
        {onSetMaxes && isDone && ' Done sets are in kg.'}
        {testWeek ? ` The tests in week ${testWeek} will change these weights.` : ''}
      </p>
    </>
  );
}

/** What a workout is about: a tile in the column of each lift, or its name when it has no main lift. */
function WeekTiles({ entry: { state, title, lifts } }: { entry: CalendarEntry }) {
  if (LIFTS.every(({ lift }) => !lifts[lift])) {
    return <span className={`col-span-3 flex items-center justify-center rounded-row px-2 text-t15 font-strong ${TILE[state]}`}>{title}</span>;
  }
  return LIFTS.map(({ lift }) => {
    const w = lifts[lift];
    if (!w) return <span key={lift} />;
    return (
      <span key={lift} className={`flex flex-col items-center justify-center rounded-row py-1 ${TILE[state]} ${w.isTest ? TEST : ''}`}>
        <span className="text-t20">{w.load}</span>
        <span className="text-t14 !leading-tight text-soft">
          {w.variation && <span className="text-ink">{w.variation.short} </span>}
          <span className="inline-block">{w.work}</span>
        </span>
      </span>
    );
  });
}

/** The program weeks of a row in Month. */
function WeekNumbers({ weeks }: { weeks: PlannedWeek[] }) {
  return (
    <span aria-hidden="true" className="flex flex-col items-center justify-center text-t14">
      {weeks.map(({ week, place }) => (
        <span key={week.id} className={place === 'now' ? 'font-strong text-clay' : 'text-soft'}>{week.weekNumber}</span>
      ))}
    </span>
  );
}

function MonthCell({ day: { date, entries, isRest }, isToday, onOpen }: { day: CalendarDay; isToday: boolean; onOpen: (entries: CalendarEntry[]) => void }) {
  const shape = 'flex min-h-[3.375rem] flex-col items-center pt-1';
  const quiet = entries.length === 0;
  const done = entries.some((e) => e.state === 'done');
  const number = (
    <span className="relative">
      <DateNumber date={date} isToday={isToday} quiet={quiet} withMonth className="text-t15 font-strong" />
      {done && (
        <Check size={10} strokeWidth={4} className="absolute left-full top-1/2 -translate-y-1/2" aria-hidden="true" />
      )}
    </span>
  );
  if (quiet) {
    return (
      <span className={shape} aria-current={isToday ? 'date' : undefined}>
        <span aria-hidden="true">{number}</span>
        <span className="sr-only">{dateText(date, isToday)}{isRest && ', rest'}</span>
      </span>
    );
  }
  const week = entries.find((e) => e.planned)?.planned?.week.weekNumber;
  const isTest = entries.some((e) => LIFTS.some(({ lift }) => e.lifts[lift]?.isTest));
  const hasLift = (lift: MainLift) => entries.some((e) => e.lifts[lift]);
  let word: string | null = null;
  if (entries.some((e) => e.isTestDay)) word = 'Test';
  else if (!LIFTS.some(({ lift }) => hasLift(lift))) word = entries.some((e) => e.planned) ? 'Light' : 'Other';
  return (
    <button
      type="button"
      aria-label={`${dateText(date, isToday)}, ${entries.map(entryText).join('. ')}${week ? `. Week ${week}` : ''}`}
      aria-current={isToday ? 'date' : undefined}
      onClick={() => onOpen(entries)}
      className={`${shape} touch-manipulation rounded-row active:opacity-80 ${TILE[entries[entries.length - 1].state]} ${isTest ? TEST : ''}`}
    >
      {number}
      {word ? (
        <span className="text-t14 font-strong">{word}</span>
      ) : (
        <span className="grid w-full grid-cols-3 px-[3px] text-t14 font-strong">
          {LIFTS.map(({ lift, letter }) => <span key={lift}>{hasLift(lift) && letter}</span>)}
        </span>
      )}
    </button>
  );
}

function Legend() {
  const row = 'flex flex-wrap gap-x-4 gap-y-1';
  const item = 'flex items-center gap-[7px]';
  return (
    <div className="mt-3 flex flex-col gap-1 text-t14 text-soft">
      <p className={row}>
        {LIFTS.map(({ letter, name }) => <span key={letter}><strong className="font-strong text-ink">{letter}</strong> {name}</span>)}
        <span><strong className="font-strong text-ink">Wk</strong> Program week</span>
      </p>
      <p className={row}>
        <span className={item}>
          <span className="grid size-4 place-items-center rounded bg-clay-pale text-ink"><Check size={10} strokeWidth={4} /></span>Done
        </span>
        <span className={item}><span className="size-4 rounded bg-box" />Planned</span>
        <span className={item}><span className={`size-4 rounded bg-box ${TEST}`} />Test</span>
      </p>
    </div>
  );
}
