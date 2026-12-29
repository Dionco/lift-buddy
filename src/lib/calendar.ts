import { exerciseToMainLift, MAIN_LIFTS, MainLift, ProgramDay, Session, SetLog, TrainingMaxes } from '@/types/training';
import { sessionTitle } from '@/lib/historyModel';
import { calculatePrescribedWeight } from '@/lib/loadCalc';
import type { PlannedDay, PlannedWeek } from '@/lib/plan';
import { dayStart } from '@/lib/sameCalendarDay';
import { dayTitle, formatKg, heaviestBy, usesBarbell } from '@/lib/workoutPlan';

/**
 * What the calendar in Plan shows for a date: what was done, what is planned, or
 * rest. Every barbell exercise counts for the main lift it belongs to, so a paused
 * bench is bench work here. That is about where the work falls in the week, not
 * about progress, where a variation stays a lift of its own (ADR-0009).
 */

export interface LiftWork {
  /** "82.5", or "72.5%" without Training Maxes. */
  load: string;
  /** "3 × 5", "max reps" */
  work: string;
}

export interface CalendarDay {
  date: number;
  /** `none` is a day outside the program. */
  state: 'done' | 'planned' | 'rest' | 'none';
  title: string;
  lifts: Partial<Record<MainLift, LiftWork>>;
  isTestDay: boolean;
  planned?: PlannedDay;
  session?: Session;
}

interface CalendarInput {
  weeks: PlannedWeek[];
  sessions: Session[];
  trainingMaxes: TrainingMaxes | null;
  loadingIncrement: number;
}

/** Three attempts per lift. */
const isTest = (day: ProgramDay | undefined) => !!day?.exercises.some((pe) => pe.prescription.label);

export function buildCalendar({ weeks, sessions, trainingMaxes, loadingIncrement }: CalendarInput) {
  const planned = weeks.flatMap((w) => w.days);
  const ahead = new Map(planned.filter((d) => d.place !== 'past').map((d) => [d.date!, d]));
  const done = new Map<number, Session[]>();
  for (const s of sessions) {
    const date = dayStart(s.startTime);
    done.set(date, [...(done.get(date) ?? []), s]);
  }
  const dates = [...ahead.keys(), ...done.keys()];
  const first = Math.min(...dates);
  const last = Math.max(...dates);

  return {
    /** The first and the last date with a workout. */
    first,
    last,
    day: (date: number): CalendarDay => {
      const next = ahead.get(date);
      const logged = done.get(date);
      if (next && next.day.exercises.length > 0) {
        return {
          date, state: 'planned', title: dayTitle(next.day), planned: next, isTestDay: isTest(next.day),
          lifts: plannedLifts(next.day, trainingMaxes, loadingIncrement),
        };
      }
      if (logged) {
        // Twice on one day is rare: the lifts of both, and the last one to open.
        const session = logged[0];
        const own = planned.find((d) => d.session === session);
        return {
          date, state: 'done', title: sessionTitle(session.workoutName), session, planned: own, isTestDay: isTest(own?.day),
          lifts: loggedLifts(logged),
        };
      }
      const inside = date >= first && date <= last;
      return { date, state: inside ? 'rest' : 'none', title: inside ? 'Rest' : '', planned: next, isTestDay: false, lifts: {} };
    },
  };
}

function plannedLifts(day: ProgramDay, maxes: TrainingMaxes | null, increment: number): CalendarDay['lifts'] {
  const heaviest = heaviestBy(day.exercises, (exercise) => (usesBarbell(exercise) ? exerciseToMainLift(exercise) : null));
  return Object.fromEntries(
    [...heaviest].map(([lift, { exercise, prescription: p }]) => {
      const kg = calculatePrescribedWeight(p, exercise, maxes, increment);
      const load = kg !== null ? formatKg(kg) : `${p.loadPercentage ?? 0}%`;
      let work = `${p.sets} × ${p.reps.replace('-', '–')}`;
      if (p.label) work = 'attempts';
      else if (p.reps === 'MR') work = 'max reps';
      return [lift, { load, work }];
    }),
  );
}

function loggedLifts(sessions: Session[]): CalendarDay['lifts'] {
  const sets = new Map<MainLift, SetLog[]>();
  for (const log of sessions.flatMap((s) => s.exercises)) {
    const lift = usesBarbell(log.exercise) && exerciseToMainLift(log.exercise);
    if (lift) sets.set(lift, [...(sets.get(lift) ?? []), ...log.sets.filter((s) => s.completed && s.reps > 0)]);
  }
  const lifts: CalendarDay['lifts'] = {};
  for (const lift of MAIN_LIFTS) {
    const all = sets.get(lift) ?? [];
    if (all.length === 0) continue;
    const weight = Math.max(...all.map((s) => s.weight));
    const reps = all.filter((s) => s.weight === weight).map((s) => s.reps);
    const same = reps.every((r) => r === reps[0]);
    lifts[lift] = { load: formatKg(weight), work: same ? `${reps.length} × ${reps[0]}` : `× ${Math.max(...reps)}` };
  }
  return lifts;
}
