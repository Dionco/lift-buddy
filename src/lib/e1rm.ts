import { Session, SetLog } from '@/types/training';

/**
 * Estimated 1-Rep Max (e1RM) from a single non-maximal set.
 * See CONTEXT.md → e1RM. Most accurate at 1–5 reps; error grows above 10 reps.
 *
 * `weight / (1.0278 - 0.0278 × (reps + (10 - rpe)))`
 *
 * The scalar formula is the one primitive every other e1RM function in the app
 * is built on — it lives here and nowhere else.
 */
export function e1rm(weight: number, reps: number, rpe: number): number {
  const effectiveReps = reps + (10 - rpe);
  if (effectiveReps <= 0) return weight;
  return weight / (1.0278 - 0.0278 * effectiveReps);
}

/**
 * Whether a set says something about the lifter's max. RPE 6 means "4 or more
 * left", so it has no number of reps behind it, and past 10 reps the error grows.
 * The workout screen, trends and new bests all go by this.
 */
export function countsForEstimate(s: SetLog): boolean {
  return s.completed && s.weight > 0 && s.reps > 0 && s.reps <= 10 && s.rpe > 6;
}

/**
 * The Top Set within a single ExerciseLog: the completed Set with the highest e1RM,
 * preferring sets that count for an estimate. Returns null if no Set is completed
 * (or all are warmups with weight/reps of 0).
 */
export function topSet(sets: SetLog[]): SetLog | null {
  // rpe > 0 is the unset sentinel (ADR-0006): a set with rpe=0 is incomplete
  // by construction and must not enter the top-set comparison — the e1RM
  // formula goes haywire when rpe is below 6.
  const completed = sets.filter(
    (s) => s.completed && s.weight > 0 && s.reps > 0 && s.rpe > 0,
  );
  if (completed.length === 0) return null;
  const counting = completed.filter(countsForEstimate);
  return (counting.length > 0 ? counting : completed).reduce((best, s) =>
    e1rm(s.weight, s.reps, s.rpe) >= e1rm(best.weight, best.reps, best.rpe) ? s : best,
  );
}

/**
 * The e1RM of the Top Set within an ExerciseLog, or 0 if there is no completed Set.
 * The "highest e1RM" rule lives in `topSet` — this is just its e1RM read off.
 */
export function topSetE1rm(sets: SetLog[]): number {
  const top = topSet(sets);
  return top ? e1rm(top.weight, top.reps, top.rpe) : 0;
}

/**
 * Every Set logged for an Exercise in one Session. The same Exercise can fill
 * several slots (top single + back-off), so reading only the first slot can
 * miss the Top Set.
 */
export function setsForExercise(session: Session, exerciseId: string): SetLog[] {
  return session.exercises.filter((e) => e.exercise.id === exerciseId).flatMap((e) => e.sets);
}

/**
 * The most recent Top Set for an Exercise across the lifter's Session history.
 * Sessions are scanned newest-first; the first Session that contains the Exercise
 * with at least one completed Set wins.
 */
export function lastTopSet(sessions: Session[], exerciseId: string): SetLog | null {
  for (const s of sessions) {
    const top = topSet(setsForExercise(s, exerciseId));
    if (top) return top;
  }
  return null;
}

/**
 * Top-set e1RMs for an Exercise across recent Sessions, newest first, capped at `limit`.
 * Sessions without a set that counts for an estimate are skipped.
 * Used by Fatigue Signal and Progress Signal calculations.
 */
export function recentTopSetE1RMs(sessions: Session[], exerciseId: string, limit: number): number[] {
  const out: number[] = [];
  for (const s of sessions) {
    if (out.length >= limit) break;
    const top = topSet(setsForExercise(s, exerciseId));
    if (!top || !countsForEstimate(top)) continue;
    out.push(e1rm(top.weight, top.reps, top.rpe));
  }
  return out;
}

/**
 * The completed sets from the most recent Session that contains this Exercise.
 * Used by the active workout's "PREVIOUS" column on accessory lifts to show
 * what was performed set-by-set last time, so the lifter can match it.
 * Returns an empty array if the exercise has never been logged (with completed
 * sets).
 */
export function lastSessionSets(sessions: Session[], exerciseId: string): SetLog[] {
  for (const s of sessions) {
    const completed = setsForExercise(s, exerciseId).filter(
      (x) => x.completed && x.weight > 0 && x.reps > 0,
    );
    if (completed.length > 0) return completed;
  }
  return [];
}
