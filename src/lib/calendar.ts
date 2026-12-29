import { Exercise, exerciseToMainLift, MainLift, ProgramDay, Session, TrainingMaxes } from '@/types/training';
import { sessionTitle } from '@/lib/historyModel';
import { calculatePrescribedWeight } from '@/lib/loadCalc';
import { isMaxTest, type PlannedDay, type PlannedWeek } from '@/lib/plan';
import { dayStart } from '@/lib/sameCalendarDay';
import { dayTitle, formatKg, heaviestBy, plainName, usesBarbell } from '@/lib/workoutPlan';

/**
 * What the calendar in Plan shows for a date: what was done, what is planned, or
 * rest. Every barbell exercise counts for the main lift it belongs to, so a paused
 * bench is bench work here, under its own name. That is about where the work falls
 * in the week, not about progress, where a variation stays a lift of its own (ADR-0009).
 */

export interface LiftWork {
  /** "82.5", or "72.5%" without Training Maxes. */
  load: string;
  /** "3 × 5", "max reps" */
  work: string;
  /** Only when the exercise is not the main lift itself: "Paused" for on the calendar, "Paused bench" in full. */
  variation?: { short: string; name: string };
  /** A max-rep test or an attempt. */
  isTest: boolean;
}

/** One workout on a date. */
export interface CalendarEntry {
  state: 'done' | 'planned';
  title: string;
  lifts: Partial<Record<MainLift, LiftWork>>;
  /** Three attempts per lift. */
  isTestDay: boolean;
  /** Absent for a workout of your own. */
  planned?: PlannedDay;
  session?: Session;
}

export interface CalendarDay {
  date: number;
  /** What was done comes first, then what is still planned. */
  entries: CalendarEntry[];
  /** A day off that is still to come. For an empty day in the past the app doesn't know why, so it says nothing. */
  isRest: boolean;
}

interface CalendarInput {
  weeks: PlannedWeek[];
  sessions: Session[];
  today: number;
  trainingMaxes: TrainingMaxes | null;
  loadingIncrement: number;
}

const isTestDay = (day: ProgramDay | undefined) => !!day?.exercises.some((pe) => pe.prescription.label);

/** The main lifts that are tested on this Day. */
const testedLifts = (day: ProgramDay | undefined) =>
  new Set(
    day?.exercises
      .filter(({ prescription: p }) => p.label || isMaxTest(p))
      .map(({ exercise }) => exerciseToMainLift(exercise)),
  );

const barbellLift = (exercise: Exercise) => (usesBarbell(exercise) ? exerciseToMainLift(exercise) : null);

function variationOf(exercise: Exercise): LiftWork['variation'] {
  if (exercise.isMainLift) return undefined;
  const name = plainName(exercise);
  return { name, short: name.replace(/([ -]grip)? (squat|bench press|bench|deadlift)$/i, '') };
}

export function buildCalendar({ weeks, sessions, today, trainingMaxes, loadingIncrement }: CalendarInput) {
  const days = weeks.flatMap((w) => w.days);
  const ahead = new Map(days.filter((d) => d.place !== 'past' && d.day.exercises.length > 0).map((d) => [d.date!, d]));
  const done = new Map<number, Session[]>();
  for (const s of [...sessions].sort((a, b) => a.startTime - b.startTime)) {
    const date = dayStart(s.startTime);
    done.set(date, [...(done.get(date) ?? []), s]);
  }
  const dates = [today, ...ahead.keys(), ...done.keys()];
  const last = Math.max(...dates);

  const doneEntry = (session: Session): CalendarEntry => {
    const planned = days.find((d) => d.session === session);
    return {
      state: 'done', title: sessionTitle(session.workoutName), session, planned,
      isTestDay: isTestDay(planned?.day),
      lifts: loggedLifts(session, testedLifts(planned?.day)),
    };
  };
  const plannedEntry = (planned: PlannedDay): CalendarEntry => ({
    state: 'planned', title: dayTitle(planned.day), planned,
    isTestDay: isTestDay(planned.day),
    lifts: plannedLifts(planned.day, trainingMaxes, loadingIncrement),
  });

  return {
    /** The first and the last date with a workout; today counts as one. */
    first: Math.min(...dates),
    last,
    day: (date: number): CalendarDay => {
      const next = ahead.get(date);
      const entries = [...(done.get(date) ?? []).map(doneEntry), ...(next ? [plannedEntry(next)] : [])];
      return { date, entries, isRest: entries.length === 0 && date >= today && date <= last };
    },
  };
}

function plannedLifts(day: ProgramDay, maxes: TrainingMaxes | null, increment: number): CalendarEntry['lifts'] {
  return Object.fromEntries(
    [...heaviestBy(day.exercises, barbellLift)].map(([lift, { exercise, prescription: p }]) => {
      const kg = calculatePrescribedWeight(p, exercise, maxes, increment);
      const load = kg !== null ? formatKg(kg) : `${p.loadPercentage ?? 0}%`;
      let work = `${p.sets} × ${p.reps.replace('-', '–')}`;
      if (p.label) work = 'attempts';
      else if (isMaxTest(p)) work = 'max-rep test';
      else if (p.reps === 'MR') work = 'max reps';
      return [lift, { load, work, variation: variationOf(exercise), isTest: !!p.label || isMaxTest(p) }];
    }),
  );
}

function loggedLifts(session: Session, tested: Set<MainLift | null>): CalendarEntry['lifts'] {
  const heaviest = new Map<MainLift, { exercise: Exercise; weight: number; reps: number[] }>();
  for (const { exercise, sets } of session.exercises) {
    const lift = barbellLift(exercise);
    const good = sets.filter((s) => s.completed && s.reps > 0);
    if (!lift || good.length === 0) continue;
    const weight = Math.max(...good.map((s) => s.weight));
    if (weight <= (heaviest.get(lift)?.weight ?? -1)) continue;
    heaviest.set(lift, { exercise, weight, reps: good.filter((s) => s.weight === weight).map((s) => s.reps) });
  }
  return Object.fromEntries(
    [...heaviest].map(([lift, { exercise, weight, reps }]) => {
      const same = reps.every((r) => r === reps[0]);
      const work = same ? `${reps.length} × ${reps[0]}` : `× ${Math.max(...reps)}`;
      return [lift, { load: formatKg(weight), work, variation: variationOf(exercise), isTest: tested.has(lift) }];
    }),
  );
}
