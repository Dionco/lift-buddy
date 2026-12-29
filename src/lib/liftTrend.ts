import { Exercise, Program, Session, SetLog } from '@/types/training';
import { countsForEstimate, e1rm, setsForExercise, topSet } from '@/lib/e1rm';
import { nextAccessorySuggestion, RepRangeBucket, repRangeBucket } from '@/lib/progressSignal';
import { formatKg, usesBarbell } from '@/lib/workoutPlan';

const DAY = 86_400_000;

export interface LiftPoint {
  sessionId: string;
  time: number;
  /** e1RM of the Session's Top Set. */
  max: number;
  set: SetLog;
}

/** A lift's Top Set per Session, oldest first, for sets that count for an estimate. */
export function liftPoints(sessions: Session[], exerciseId: string): LiftPoint[] {
  return sessions
    .flatMap((s) => {
      const set = topSet(setsForExercise(s, exerciseId));
      return set && countsForEstimate(set)
        ? [{ sessionId: s.id, time: s.startTime, max: e1rm(set.weight, set.reps, set.rpe), set }]
        : [];
    })
    .sort((a, b) => a.time - b.time);
}

export interface LiftTrend {
  range: RepRangeBucket;
  /** Points inside the period, all in `range`. */
  points: LiftPoint[];
  /** The newest point of all, also when it is older than the period. */
  latest: LiftPoint;
  /** The highest point in `range`, over the whole history. */
  best: LiftPoint;
  /** First to last inside the period, in kg. Null when there are too few points to say. */
  change: number | null;
}

/** A half-point of RPE moves an estimate by about 2 kg, so less than that is noise. */
export const NOISE_KG = 2;

/**
 * How a lift moved over a period. Compares only within one rep range (ADR-0008):
 * the one asked for, or that of the newest Top Set.
 */
export function liftTrend(
  sessions: Session[],
  exerciseId: string,
  { weeks, range, now = Date.now() }: { weeks: number | null; range?: RepRangeBucket; now?: number },
): LiftTrend | null {
  const all = liftPoints(sessions, exerciseId);
  if (all.length === 0) return null;
  const bucket = range ?? repRangeBucket(all[all.length - 1].set.reps);
  const same = all.filter((p) => repRangeBucket(p.set.reps) === bucket);
  if (same.length === 0) return null;
  const points = weeks === null ? same : same.filter((p) => p.time >= now - weeks * 7 * DAY);
  return {
    range: bucket,
    points,
    latest: same[same.length - 1],
    best: same.reduce((a, b) => (b.max > a.max ? b : a)),
    change: points.length < 3 ? null : points[points.length - 1].max - points[0].max,
  };
}

export interface AccessoryRow {
  exercise: Exercise;
  /** "25 kg × 10, was × 9" */
  detail: string;
  verdict: string;
  up: boolean;
}

/** Heaviest set, and of those the one with the most reps (Double Progression, ADR-0011). */
function bestAccessorySet(sets: SetLog[]): SetLog {
  return sets.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a));
}

/** What the program asks for next time this exercise comes up, from the cursor on. */
function nextPrescription(program: Program, exerciseId: string) {
  const blocks = program.blocks.slice(program.currentBlockIndex);
  const days = blocks.flatMap((b, i) =>
    b.weeks.slice(i === 0 ? program.currentWeekIndex : 0).flatMap((w) => w.days),
  );
  return days.flatMap((d) => d.exercises).find((pe) => pe.exercise.id === exerciseId)?.prescription;
}

/** The accessories of the last weeks, each held against the time before. Newest first. */
export function accessoryRows(sessions: Session[], program: Program, now = Date.now()): AccessoryRow[] {
  const seen = new Map<string, { exercise: Exercise; last: number; done: SetLog[][] }>();
  for (const session of [...sessions].sort((a, b) => b.startTime - a.startTime)) {
    for (const { exercise } of session.exercises) {
      if (usesBarbell(exercise)) continue;
      const entry = seen.get(exercise.id) ?? { exercise, last: session.startTime, done: [] };
      seen.set(exercise.id, entry);
      if (entry.done.length === 2) continue;
      const sets = setsForExercise(session, exercise.id).filter((s) => s.completed && s.reps > 0);
      if (sets.length > 0) entry.done.push(sets);
    }
  }
  return [...seen.values()]
    .filter(({ last, done }) => done.length === 2 && last >= now - 28 * DAY)
    .map(({ exercise, done: [latest, before] }) => {
      const now = bestAccessorySet(latest);
      const was = bestAccessorySet(before);
      const load = (kg: number) => (kg === 0 && exercise.bodyweight ? '' : `${formatKg(kg)} kg × `);
      const reps = now.reps - was.reps;
      const kg = +(now.weight - was.weight).toFixed(2);
      const detail = `${load(now.weight)}${now.reps}${load(now.weight) ? '' : ' reps'}`;
      const p = nextPrescription(program, exercise.id);
      if (p && !exercise.bodyweight && nextAccessorySuggestion(latest, p)?.kind === 'add-load') {
        return { exercise, detail: `${detail} on every set`, verdict: 'Ready for more', up: true };
      }
      if (kg !== 0) {
        return {
          exercise,
          detail: `${detail}, was ${formatKg(was.weight)} × ${was.reps}`,
          verdict: `${formatKg(Math.abs(kg))} kg ${kg > 0 ? 'heavier' : 'lighter'}`,
          up: kg > 0,
        };
      }
      if (reps !== 0) {
        return {
          exercise,
          detail: `${detail}, was ${load(now.weight) ? '× ' : ''}${was.reps}`,
          verdict: `${Math.abs(reps)} ${reps > 0 ? 'more' : 'fewer'} ${Math.abs(reps) === 1 ? 'rep' : 'reps'}`,
          up: reps > 0,
        };
      }
      return { exercise, detail: `${detail}, same as last time`, verdict: 'No change', up: false };
    });
}
