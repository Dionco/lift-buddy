import { MainLift, matchLogsToDay, Program, Session } from '@/types/training';
import { findDayById } from '@/lib/programCursor';

/**
 * Candito 6-Week Program AMRAP → projected 1RM multipliers.
 *
 * After the Week 5 MR (max-reps) test sets, the lifter projects a new
 * Training Max for each Main Lift as `multiplier × top-set weight`, where the
 * multiplier is keyed by reps achieved at the prescribed percentage. Surfaced
 * inline in the Week-5-complete nudge so the lifter can do the projection
 * without leaving the app.
 *
 * Source: `docs/candito_program_explained.md`.
 */
export const CANDITO_REP_MULTIPLIERS: ReadonlyArray<{ reps: number; mult: number }> = [
  { reps: 1, mult: 1.0 },
  { reps: 2, mult: 1.04 },
  { reps: 3, mult: 1.09 },
  { reps: 4, mult: 1.12 },
  { reps: 5, mult: 1.16 },
  { reps: 6, mult: 1.19 },
  { reps: 7, mult: 1.23 },
];

const TEST_VALID_MS = 21 * 86_400_000;

export interface TestedMax {
  weight: number;
  reps: number;
  /** New Training Max by the table, rounded down to a weight that can be loaded. */
  max: number;
}

/**
 * The new Training Max that follows from a lift's max-rep test (a max-rep slot at
 * 90% or more, in the last three weeks). Null when there is no such test. Past the
 * table's 7 reps the last multiplier holds, which keeps the number on the safe side.
 */
export function testedMax(
  sessions: Session[],
  program: Program,
  lift: MainLift,
  { now, loadingIncrement }: { now: number; loadingIncrement: number },
): TestedMax | null {
  const newestFirst = [...sessions].sort((a, b) => b.startTime - a.startTime);
  for (const session of newestFirst) {
    if (session.startTime < now - TEST_VALID_MS) break;
    const day = session.programDayId ? findDayById(program, session.programDayId)?.day : undefined;
    if (!day) continue;
    const slots = matchLogsToDay(session.exercises, day);
    for (const [i, log] of session.exercises.entries()) {
      const p = slots[i] === null ? undefined : day.exercises[slots[i]].prescription;
      const set = log.sets.find((s) => s.completed && s.reps > 0);
      if (log.exercise.name !== lift || p?.reps !== 'MR' || (p.loadPercentage ?? 0) < 90 || !set) continue;
      const { mult } = CANDITO_REP_MULTIPLIERS[Math.min(set.reps, CANDITO_REP_MULTIPLIERS.length) - 1];
      const max = Math.floor((set.weight * mult) / loadingIncrement) * loadingIncrement;
      return { weight: set.weight, reps: set.reps, max };
    }
  }
  return null;
}
