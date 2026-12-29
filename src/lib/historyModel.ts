import { Exercise, SetLog, Session } from '@/types/training';
import { countsForEstimate, e1rm, topSet } from '@/lib/e1rm';
import { sessionStats, SessionStats } from '@/lib/sessionStats';

export interface MainLiftEntry {
  exercise: Exercise;
  top: SetLog;
  e1rm: number;
}

export interface HistSession {
  session: Session;
  stats: SessionStats;
  /** "Week 2 · Day 1 — Squat" without its week and day: "Squat". */
  title: string;
  /** Main lifts that set a new all-time-best top-set e1RM in this Session. */
  prs: string[];
  /** Per main lift, top-set e1RM change vs the lifter's previous Session with it. */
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
      mainLifts.push({ exercise, top, e1rm: e });
      if (!countsForEstimate(top)) continue;
      const name = exercise.name;
      if (prev[name] != null) deltas[name] = e - prev[name];
      if ((best[name] ?? 0) > 0 && e > best[name]) prs.push(name);
      best[name] = Math.max(best[name] ?? 0, e);
      prev[name] = e;
    }
    out.set(session.id, {
      session, stats: sessionStats(session), title: sessionTitle(session.workoutName), prs, deltas, mainLifts,
    });
  }
  return out;
}
