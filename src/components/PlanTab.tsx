import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { usePlan } from '@/hooks/usePlan';
import { calculatePrescribedWeight, trainingMaxKey } from '@/lib/loadCalc';
import { heaviestSets, type PlannedDay, type PlannedWeek } from '@/lib/plan';
import { dayExtras, dayLines, dayTitle, formatKg } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { EXERCISES } from '@/data/exerciseLibrary';
import { MAIN_LIFTS } from '@/types/training';
import { BottomSheet, Choices, Page, Pill, Section, SmallButton, WeekBar } from './kit';
import { PlanCalendar } from './PlanCalendar';
import { PlannedDaySheet } from './PlannedDaySheet';

const format = (date: number, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString('en-GB', options);

export type PlanView = 'week' | 'month' | 'list' | 'lifts';

interface PlanTabProps {
  view: PlanView;
  onView: (view: PlanView) => void;
  onChangeMaxes: () => void;
  /** After a restart: Training Maxes are cleared, so the lifter sets new ones. */
  onRestart: () => void;
  /** To the workout that is next. */
  onTrain: () => void;
}

export function PlanTab({ view, onView, onChangeMaxes, onRestart, onTrain }: PlanTabProps) {
  const program = useTrainingStore((s) => s.program);
  const maxes = useTrainingStore((s) => s.trainingMaxes);
  const restartProgram = useTrainingStore((s) => s.restartProgram);
  const { weeks, today } = usePlan();
  // The date the calendar shows; it stays while you look at another view.
  const [at, setAt] = useState<number | null>(null);
  const [openDay, setOpenDay] = useState<PlannedDay | null>(null);
  const [restarting, setRestarting] = useState(false);

  const now = weeks.findIndex((w) => w.place === 'now');
  const lastDay = weeks[weeks.length - 1]?.days.slice(-1)[0];
  if (now === -1 || !lastDay) {
    return (
      <Page>
        <h1 className="text-t36">Plan</h1>
        <p className="mt-2 text-t17 !leading-normal text-ink-2">You have no program, so nothing is planned.</p>
      </Page>
    );
  }
  const week = (w: PlannedWeek, startOpen: boolean) => (
    <Week key={w.week.id} planned={w} today={today} startOpen={startOpen} onOpenDay={setOpenDay} />
  );

  return (
    <Page>
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-t36">Plan</h1>
        <p className="min-w-0 text-right text-t15 text-soft">
          {dayTitle(lastDay.day)}
          <span className="block font-strong text-ink">
            {format(lastDay.date!, { weekday: 'short', day: 'numeric', month: 'long' })}
          </span>
        </p>
      </div>
      <div className="mt-3">
        <Choices<PlanView>
          label="Show the plan as"
          options={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
            { value: 'list', label: 'List' },
            { value: 'lifts', label: 'Lifts' },
          ]}
          value={view}
          onChange={onView}
        />
      </div>

      {(view === 'week' || view === 'month') && (
        <PlanCalendar
          view={view}
          weeks={weeks}
          today={today}
          at={at}
          onAt={setAt}
          onShowWeek={(date) => {
            setAt(date);
            onView('week');
          }}
          onOpenDay={setOpenDay}
          onSetMaxes={onChangeMaxes}
        />
      )}
      {(view === 'list' || view === 'lifts') && <WeekBar program={program} buddyAway={!!openDay?.session} />}
      {view === 'list' && (
        <>
          <div className="mt-4">{weeks.slice(now).map((w, i) => week(w, i < 2))}</div>
          {now > 0 && (
            <Section title="Earlier weeks" className="mt-9">
              <div className="mt-1">{weeks.slice(0, now).map((w) => week(w, false))}</div>
            </Section>
          )}
        </>
      )}
      {view === 'lifts' && <LiftTable weeks={weeks} />}

      <section className="mt-9 rounded-box bg-box py-3.5 pl-4 pr-2">
        <div className="flex items-center justify-between">
          <h2 className="text-t20">Training maxes</h2>
          <button type="button" onClick={onChangeMaxes} className="min-h-11 px-2.5 text-t15 font-strong">
            {maxes ? 'Change' : 'Set'}
          </button>
        </div>
        {maxes && (
          <dl className="mt-1 flex gap-2">
            {MAIN_LIFTS.map((lift) => (
              <div key={lift} className="flex-1">
                <dt className="text-t15 text-soft">{shortName(lift)}</dt>
                <dd className="whitespace-nowrap text-t24">
                  {formatKg(maxes[trainingMaxKey(lift)])}
                  <span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mr-2 mt-2.5 text-t15 text-soft [text-wrap:pretty]">All planned weights come from these.</p>
      </section>
      <SmallButton className="mt-5" onClick={() => setRestarting(true)}>Restart program</SmallButton>

      {openDay && <PlannedDaySheet planned={openDay} onTrain={onTrain} onClose={() => setOpenDay(null)} />}
      {restarting && (
        <BottomSheet title="Restart the program?" onClose={() => setRestarting(false)}>
          <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2">
            You go back to week 1, day 1, and set new training maxes. Your past sessions stay in History.
          </p>
          <div className="flex flex-col gap-2">
            <Pill onClick={() => setRestarting(false)}>Keep going</Pill>
            <Pill quiet onClick={() => { restartProgram(); onRestart(); }}>Restart from week 1</Pill>
          </div>
        </BottomSheet>
      )}
    </Page>
  );
}

const shortName = (lift: (typeof MAIN_LIFTS)[number]) => (lift === 'Bench Press' ? 'Bench' : lift);

/** "11 to 16 Jan", "28 Dec to 2 Jan" */
function rangeText(days: PlannedDay[]): string | null {
  const dates = days.flatMap((d) => d.date ?? []);
  if (dates.length === 0) return null;
  const [first, last] = [Math.min(...dates), Math.max(...dates)];
  const long = { day: 'numeric', month: 'short' } as const;
  if (first === last) return format(first, long);
  const sameMonth = new Date(first).getMonth() === new Date(last).getMonth();
  return `${format(first, sameMonth ? { day: 'numeric' } : long)} to ${format(last, long)}`;
}

interface WeekProps {
  planned: PlannedWeek;
  today: number;
  startOpen: boolean;
  onOpenDay: (day: PlannedDay) => void;
}

function Week({ planned: { week, days, place, testWeek }, today, startOpen, onOpenDay }: WeekProps) {
  const [open, setOpen] = useState(startOpen);
  const workouts = days.filter((d) => d.day.exercises.length > 0);
  const about = place === 'past' ? `${workouts.filter((d) => d.session).length} of ${workouts.length} workouts done` : week.summary;
  return (
    <section className={`border-t border-line first:border-t-0 ${open ? 'pb-3' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-[68px] w-full items-center gap-3 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-t20">Week {week.weekNumber}</span>
            <span className="text-t14 text-soft">{rangeText(days)}</span>
          </span>
          {about && <span className="block text-t15 text-soft">{about}</span>}
        </span>
        <ChevronDown size={20} strokeWidth={2.2} className={`shrink-0 text-soft transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <>
          {testWeek !== null && (
            <p className="pb-3 text-t15 text-ink-2 [text-wrap:pretty]">The tests in week {testWeek} will change these weights.</p>
          )}
          <ol>
            {days.map((d) => <DayRow key={d.day.id} planned={d} today={today} onOpen={() => onOpenDay(d)} />)}
          </ol>
        </>
      )}
    </section>
  );
}

function DayRow({ planned, today, onOpen }: { planned: PlannedDay; today: number; onOpen: () => void }) {
  const maxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const { day, place, session, date } = planned;
  const past = place === 'past';
  const rest = day.exercises.length === 0;
  const isToday = date === today && !past;
  const extras = dayExtras(day);
  return (
    <li className="border-t border-line">
      <button type="button" onClick={onOpen} className="flex min-h-[68px] w-full items-baseline gap-3 py-2.5 text-left">
        <span className="w-[2.625rem] shrink-0">
          {date !== null && (
            <>
              <span className={`block text-t20 !leading-[1.35] ${past ? 'text-soft' : ''}`}>{new Date(date).getDate()}</span>
              <span className={`block text-t14 ${isToday ? 'font-strong text-clay' : 'text-soft'}`}>
                {isToday ? 'Today' : format(date, { weekday: 'short' })}
              </span>
            </>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-t17 font-strong ${past ? 'text-soft' : ''}`}>{dayTitle(day)}</span>
          {!past && dayLines(day, maxes, loadingIncrement).map(({ name, work }) => (
            <span key={name} className="block text-t15 text-soft">
              {name} <span className="inline-block text-ink">{work}</span>
            </span>
          ))}
          {!past && extras && !(rest && dayTitle(day) === extras) && <span className="block text-t15 text-soft">{extras}</span>}
          {past && !session && !rest && <span className="block text-t15 text-soft">Not done</span>}
        </span>
        {session && (
          <span role="img" aria-label="Done" className="self-center text-soft">
            <Check size={20} strokeWidth={2.4} />
          </span>
        )}
      </button>
    </li>
  );
}

const LIFT_EXERCISE = { Squat: EXERCISES.squat, 'Bench Press': EXERCISES.bench, Deadlift: EXERCISES.deadlift };

function LiftTable({ weeks }: { weeks: PlannedWeek[] }) {
  const maxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const changing = weeks.find((w) => w.testWeek !== null);
  return (
    <section className="mt-7">
      <h2 className="text-t20">Heaviest planned set</h2>
      <p className="mt-0.5 text-t15 text-soft">
        {maxes ? 'In kg, with the reps below it.' : 'In % of your training max, with the reps below it.'}
      </p>
      <table className="mt-2 w-full table-fixed text-left">
        <thead className="text-t15 text-soft">
          <tr>
            <th scope="col" className="w-[22%] py-2 font-normal">Week</th>
            {MAIN_LIFTS.map((lift) => <th key={lift} scope="col" className="font-normal">{shortName(lift)}</th>)}
          </tr>
        </thead>
        <tbody>
          {weeks.map(({ week, place }) => {
            const sets = heaviestSets(week);
            return (
              <tr key={week.id} className={`border-t border-line ${place === 'past' ? 'text-soft' : ''}`}>
                <th scope="row" className={`h-[68px] text-t20 ${place === 'now' ? 'text-clay' : ''}`}>
                  {week.weekNumber}
                  {place === 'now' && <span className="block text-t14 font-strong tracking-normal">Now</span>}
                </th>
                {MAIN_LIFTS.map((lift) => {
                  const p = sets[lift];
                  const kg = p && calculatePrescribedWeight(p, LIFT_EXERCISE[lift], maxes, loadingIncrement);
                  return (
                    <td key={lift}>
                      {p ? (
                        <>
                          <span className="block text-t20">{kg != null ? formatKg(kg) : `${p.loadPercentage}%`}</span>
                          <span className="block text-t14 text-soft">{p.reps === 'MR' ? 'max reps' : `× ${p.reps.replace('-', '–')}`}</span>
                        </>
                      ) : (
                        <span className="text-t15 text-soft">None</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {changing && (
        <p className="mt-3 text-t15 text-soft [text-wrap:pretty]">
          The tests in week {changing.testWeek} give you new training maxes, so the weights of week {changing.week.weekNumber} will still change.
        </p>
      )}
    </section>
  );
}
