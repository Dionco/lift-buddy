import { Exercise, SetLog, Session } from '@/types/training';
import { e1rm, topSet } from '@/lib/e1rm';
import { sessionStats, SessionStats } from '@/lib/sessionStats';

/** Phase words recognised when parsing a Session's workoutName. */
const PHASE_WORDS = new Set([
  'accumulation', 'intensification', 'intensity', 'realization', 'realisation',
  'peaking', 'deload', 'hypertrophy', 'strength', 'volume', 'base', 'taper',
]);

export interface ParsedName {
  phase: string | null;
  week: string | null;
  title: string;
}
/**
 * Split a workoutName like `Accumulation · Week 2 · Day 1 — Squat` into its
 * program phase, week label, and the human title. Names without ` · ` separators
 * (free-form Sessions) keep the whole string as the title.
 */
export function parseWorkoutName(name: string | undefined): ParsedName {
  if (!name) return { phase: null, week: null, title: 'Workout' };
  const segs = name.split('·').map((s) => s.trim()).filter(Boolean);
  if (segs.length <= 1) return { phase: null, week: null, title: name.trim() };
  let phase: string | null = null;
  let week: string | null = null;
  const rest: string[] = [];
  for (const seg of segs) {
    const wk = seg.match(/^week\s+(\d+)$/i);
    if (wk) {
      week = `Wk ${wk[1]}`;
      continue;
    }
    if (!phase && PHASE_WORDS.has(seg.toLowerCase())) {
      phase = seg;
      continue;
    }
    rest.push(seg);
  }
  return { phase, week, title: rest.join(' · ') || segs[segs.length - 1] };
}

// ─── Per-Session derived model ────────────────────────────────────────────────

export interface MainLiftEntry {
  exercise: Exercise;
  top: SetLog;
  e1rm: number;
}
export interface HistSession {
  session: Session;
  stats: SessionStats;
  phase: string | null;
  week: string | null;
  title: string;
  /** Main lifts that set a new all-time-best top-set e1RM in this Session. */
  prs: string[];
  /** Per main lift, top-set e1RM change vs the lifter's previous Session with it. */
  deltas: Record<string, number>;
  /** A main lift was ground out at RPE ≥ 9 yet e1RM went backwards. */
  fatigued: boolean;
  deload: boolean;
  mainLifts: MainLiftEntry[];
}

/** Build the enriched, PR-annotated view of every Session, keyed by Session id. */
export function buildHistoryModel(sessions: Session[]): Map<string, HistSession> {
  const chrono = [...sessions].sort((a, b) => a.startTime - b.startTime);
  const best: Record<string, number> = {};
  const prev: Record<string, number> = {};
  const out = new Map<string, HistSession>();
  for (const session of chrono) {
    const stats = sessionStats(session);
    const { phase, week, title } = parseWorkoutName(session.workoutName);
    const prs: string[] = [];
    const deltas: Record<string, number> = {};
    const mainLifts: MainLiftEntry[] = [];
    let fatigued = false;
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
      const name = exercise.name;
      if (prev[name] != null) deltas[name] = e - prev[name];
      if ((best[name] ?? 0) > 0 && e > best[name]) prs.push(name);
      if (top.rpe >= 9 && (deltas[name] ?? 0) < 0) fatigued = true;
      best[name] = Math.max(best[name] ?? 0, e);
      prev[name] = e;
    }
    const deload =
      /deload/i.test(session.workoutName ?? '') || phase?.toLowerCase() === 'deload';
    out.set(session.id, {
      session, stats, phase, week, title, prs, deltas, fatigued, deload, mainLifts,
    });
  }
  return out;
}
