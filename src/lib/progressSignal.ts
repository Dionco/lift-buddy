import { Exercise, Session, SetLog, SetPrescription } from '@/types/training';
import { recentTopSetE1RMs } from './e1rm';

export type RepRangeBucket = '1-5' | '6-10' | '11+';

export function repRangeBucket(reps: number): RepRangeBucket {
  if (reps <= 5) return '1-5';
  if (reps <= 10) return '6-10';
  return '11+';
}

// ─── Fatigue Signal ────────────────────────────────────────────────────────

export interface FatigueSignal {
  exerciseName: string;
  /** Top-set e1RMs in chronological order (oldest first) — ready for sparkline rendering. */
  e1rms: number[];
  /** Net change from oldest to newest sample. Always negative when this signal fires. */
  delta: number;
}

const FATIGUE_MIN_DECLINE_KG = 1.5;
const FATIGUE_SESSIONS = 3;

/**
 * Per ADR-0008: top-set e1RM declines on a Main Lift across 3+ consecutive sessions.
 *
 * Returns null unless the last three completed sessions for this Exercise show a
 * strict monotone e1RM decline AND the total drop is at least 1.5kg (filters out
 * RPE-jitter noise on otherwise stable e1RMs).
 *
 * The caller decides whether to call this for an Accessory — the rule is well-defined
 * for Main Lifts and heavy variations; on high-rep accessories the underlying e1RMs
 * are noisy and false positives are likely.
 */
export function fatigueSignal(sessions: Session[], exercise: Exercise): FatigueSignal | null {
  const recent = recentTopSetE1RMs(sessions, exercise.id, FATIGUE_SESSIONS);
  if (recent.length < FATIGUE_SESSIONS) return null;
  // recent is newest-first; require strict monotone decline.
  for (let i = 0; i < recent.length - 1; i++) {
    if (!(recent[i] < recent[i + 1])) return null;
  }
  const ordered = recent.slice().reverse();
  const delta = ordered[ordered.length - 1] - ordered[0];
  if (delta > -FATIGUE_MIN_DECLINE_KG) return null;
  return { exerciseName: exercise.name, e1rms: ordered, delta };
}

// ─── Prescriptive nudge for the active session ─────────────────────────────

/**
 * Parse a prescription rep string like "5", "8-12", "8–12" into bounds.
 * Returns null for unparseable inputs (e.g. time-based "60s"). Tolerates both
 * ASCII hyphen and en-dash.
 */
export function parseRepRange(reps: string): { lower: number; upper: number } | null {
  const match = reps.match(/^(\d+)\s*[-–]\s*(\d+)|^(\d+)/);
  if (!match) return null;
  if (match[1] && match[2]) {
    const lower = parseInt(match[1], 10);
    const upper = parseInt(match[2], 10);
    if (!Number.isFinite(lower) || !Number.isFinite(upper)) return null;
    return { lower, upper };
  }
  const n = parseInt(match[3], 10);
  if (!Number.isFinite(n)) return null;
  return { lower: n, upper: n };
}

export type AccessorySuggestion =
  | { kind: 'first-time' }
  | { kind: 'match'; load: number; reps: number; rpe: number }
  | { kind: 'add-reps'; load: number; targetReps: number; rpe: number }
  | { kind: 'add-load'; previousLoad: number; previousReps: number };

/**
 * Per ADR-0011 (strict Double Progression): given last session's logged sets
 * for an accessory and the current Day's prescription, suggest what to aim for
 * today.
 *
 * `add-load` fires only when **all** prescribed-count working sets in the last
 * session hit the top of the rep range AND every set's RPE was at or below the
 * prescription's `rpeTarget` (when one is set). Anything else nudges the lifter
 * to add a rep on each set, or to simply match last session if they're already
 * at the top without earning the load bump.
 *
 * Pure: no Session iteration, no store coupling — caller passes the relevant
 * prevSets (typically from `lastSessionSets`) and the day's prescription.
 */
export function nextAccessorySuggestion(
  prevSets: SetLog[],
  prescription: SetPrescription,
): AccessorySuggestion {
  const completed = prevSets.filter(
    (s) => s.completed && s.weight > 0 && s.reps > 0 && s.rpe > 0,
  );
  if (completed.length === 0) return { kind: 'first-time' };

  const last = completed[completed.length - 1];
  const range = parseRepRange(prescription.reps);
  if (!range) {
    return { kind: 'match', load: last.weight, reps: last.reps, rpe: last.rpe };
  }

  const allAtTop =
    completed.length >= prescription.sets && completed.every((s) => s.reps >= range.upper);
  const rpeWithinTarget =
    prescription.rpeTarget == null
      ? true
      : completed.every((s) => s.rpe <= (prescription.rpeTarget as number));

  if (allAtTop && rpeWithinTarget) {
    return { kind: 'add-load', previousLoad: last.weight, previousReps: last.reps };
  }

  const nextRepTarget = Math.min(last.reps + 1, range.upper);
  if (nextRepTarget > last.reps) {
    return {
      kind: 'add-reps',
      load: last.weight,
      targetReps: nextRepTarget,
      rpe: last.rpe,
    };
  }
  return { kind: 'match', load: last.weight, reps: last.reps, rpe: last.rpe };
}
