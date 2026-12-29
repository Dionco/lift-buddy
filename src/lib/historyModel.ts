import { Exercise, SetLog, Session } from '@/types/training';
import { countsForEstimate, e1rm, topSet } from '@/lib/e1rm';
import { NOISE_KG } from '@/lib/liftTrend';
import { repRangeBucket } from '@/lib/progressSignal';
import { sessionStats, SessionStats } from '@/lib/sessionStats';

export interface MainLiftEntry {
  exercise: Exercise;
  top: SetLog;
  e1rm: number;
  /** The best e1RM before this Session, or null when there was none. */
  bestBefore: number | null;
}

/** A new best by more than noise. The buddy only comes out for this one (ADR-0008). */
export function isClearBest({ top, e1rm, bestBefore }: MainLiftEntry): boolean {
  return countsForEstimate(top) && bestBefore !== null && e1rm - bestBefore >= NOISE_KG;
}

export interface HistSession {
  session: Session;
  stats: SessionStats;
  /** "Week 2 · Day 1 — Squat" without its week and day: "Squat". */
  title: string;
  /** Main lifts that set a new all-time-best top-set e1RM in this Session. */
  prs: string[];
  /** Per main lift, top-set e1RM change vs the last Session with a top set in the same
   *  rep range (ADR-0008): a single is never held against a set of six. */
  deltas: Record<string, number>;
  mainLifts: MainLiftEntry[];
}

/** The part of a workoutName that says what the session was. */
export function sessionTitle(name: string | undefined): string {
  const parts = (name ?? '').split(' · ').filter((part) => !/^\s*week\s+\d+\s*$/i.test(part));
  return parts[parts.length - 1]?.replace(/^\s*Day\s*\d+\s*[—-]\s*/, '').trim() || 'Workout';
}

/** Build the enriched, PR-annotated view of every Session, keyed by Session id. */
export function buildHistoryModel(sessions: Session[]): Map<string, HistSession> {
  const chrono = [...sessions].sort((a, b) => a.startTime - b.startTime);
  const best: Record<string, number> = {};
  const prev: Record<string, number> = {};
  const out = new Map<string, HistSession>();
  for (const session of chrono) {
    const prs: string[] = [];
    const deltas: Record<string, number> = {};
    const mainLifts: MainLiftEntry[] = [];
    // One Exercise can fill several slots in a Session (top single + back-off,
    // MR set + back-off). Judge the lift on all of them together, so a lighter
    // back-off slot is never compared with the top set from the same Session.
    const setsByLift = new Map<string, { exercise: Exercise; sets: SetLog[] }>();
    for (const log of session.exercises) {
      if (!log.exercise.isMainLift) continue;
      const entry = setsByLift.get(log.exercise.id) ?? { exercise: log.exercise, sets: [] };
      entry.sets.push(...log.sets);
      setsByLift.set(log.exercise.id, entry);
    }
    for (const { exercise, sets } of setsByLift.values()) {
      const top = topSet(sets);
      if (!top) continue;
      const e = e1rm(top.weight, top.reps, top.rpe);
      mainLifts.push({ exercise, top, e1rm: e, bestBefore: best[exercise.name] ?? null });
      if (!countsForEstimate(top)) continue;
      const name = exercise.name;
      const range = `${name} ${repRangeBucket(top.reps)}`;
      if (prev[range] != null) deltas[name] = e - prev[range];
      if ((best[name] ?? 0) > 0 && e > best[name]) prs.push(name);
      best[name] = Math.max(best[name] ?? 0, e);
      prev[range] = e;
    }
    out.set(session.id, {
      session, stats: sessionStats(session), title: sessionTitle(session.workoutName), prs, deltas, mainLifts,
    });
  }
  return out;
}
