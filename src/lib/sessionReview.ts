import {
  Exercise,
  matchLogsToDay,
  parsePrescribedRepsLowerBound,
  Program,
  Session,
  SetLog,
  SetPrescription,
  TrainingMaxes,
} from '@/types/training';
import { countsForEstimate } from '@/lib/e1rm';
import { buildHistoryModel } from '@/lib/historyModel';
import { NOISE_KG } from '@/lib/liftTrend';
import { DayLocation } from '@/lib/programCursor';
import { backoffSets, buildSlots, dayLogs, formatKg, planText } from '@/lib/workoutPlan';

/** What the Session Summary shows per exercise: what was done, held against the plan. Pure. */

export interface ReviewLift {
  top: SetLog;
  /** Null when the top set says nothing about a max. */
  max: string | null;
  isBest: boolean;
  /** A new best by more than noise. The buddy only comes out for this one (ADR-0008). */
  clearBest: boolean;
  /** "2 kg more than last time", "Old best 115 kg" */
  compare: string | null;
}

export interface ReviewExercise {
  exercise: Exercise;
  /** One part per weight, in order: ["155 kg × 5, 3", "150 kg × 4"]. */
  sets: string[];
  /** Main lifts only. */
  lift: ReviewLift | null;
  /** What went differently from the plan: "Skipped", "Extra", "1 set short". */
  different: string | null;
  /** Earned more weight next time (Double Progression, ADR-0011). */
  readyForMore: boolean;
}

interface ReviewContext {
  session: Session;
  sessions: Session[];
  program: Program;
  /** Where the Session's Day is in the program, if it has one. */
  place: DayLocation | null;
  trainingMaxes: TrainingMaxes | null;
  loadingIncrement: number;
}

const doneSets = (sets: SetLog[]) => sets.filter((s) => s.completed);
const countSets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;

/** Sets in a row with the same weight read as one: "155 kg × 5, 4, 4". */
function setsText(sets: SetLog[]): string[] {
  const runs: SetLog[][] = [];
  for (const set of sets) {
    const run = runs[runs.length - 1];
    if (run && run[0].weight === set.weight) run.push(set);
    else runs.push([set]);
  }
  return runs.map((run) => {
    const { weight } = run[0];
    const reps = run.map((s) => s.reps).join(', ');
    if (run.every((s) => s.reps === 0)) return weight > 0 ? `${formatKg(weight)} kg missed` : 'Missed';
    return weight > 0 ? `${formatKg(weight)} kg × ${reps}` : `${reps} reps`;
  });
}

export function reviewSession(context: ReviewContext): ReviewExercise[] {
  const { session, sessions, place } = context;
  const { mainLifts, prs, deltas } = buildHistoryModel([...sessions, session]).get(session.id)!;
  const day = place?.day;
  const slotOf = day ? matchLogsToDay(session.exercises, day) : session.exercises.map(() => null);

  // The logs in the order of the workout, then what was taken out of it.
  const parts = [
    ...session.exercises.map((log, i) => ({ exercise: log.exercise, done: doneSets(log.sets), slot: slotOf[i] })),
    ...(day?.exercises ?? []).flatMap((pe, slot) =>
      slotOf.includes(slot) ? [] : [{ exercise: pe.exercise, done: [] as SetLog[], slot }],
    ),
  ];
  /** A max-rep set decides how many back-off sets the plan asks for. */
  const plannedSets = (p: SetPrescription, exercise: Exercise) => {
    const maxReps =
      p.setsFromMaxReps &&
      parts.find((q) => q.slot !== null && q.exercise.id === exercise.id && day!.exercises[q.slot].prescription.reps === 'MR')
        ?.done[0];
    return maxReps ? backoffSets(maxReps.reps) : p.sets;
  };

  const byExercise = new Map<string, typeof parts>();
  for (const part of parts) byExercise.set(part.exercise.id, [...(byExercise.get(part.exercise.id) ?? []), part]);

  return [...byExercise.values()].flatMap((own): ReviewExercise[] => {
    const { exercise } = own[0];
    const done = own.flatMap((q) => q.done);
    let open = 0;
    let short = 0;
    const planned: string[] = [];
    for (const { done, slot } of own) {
      if (slot === null) continue;
      const p = day!.exercises[slot].prescription;
      const missing = Math.max(0, plannedSets(p, exercise) - done.length);
      const least = parsePrescribedRepsLowerBound(p.reps);
      open += missing;
      // A set without reps already reads as missed.
      if (least !== null) short += done.filter((s) => s.reps > 0 && s.reps < least).length;
      if (missing > 0) planned.push(planText({ sets: missing, reps: p.reps }));
    }
    if (done.length === 0 && open === 0) return [];
    const main = mainLifts.find((l) => l.exercise.id === exercise.id);
    const different =
      done.length === 0 ? 'Skipped'
      : day && own.every((q) => q.slot === null) ? 'Extra'
      : [open > 0 && `${countSets(open)} not done`, short > 0 && `${countSets(short)} short`].filter(Boolean).join(', ') || null;
    return [{
      exercise,
      sets: done.length > 0 ? setsText(done) : planned,
      lift: main ? reviewLift(main, prs.includes(exercise.name), deltas[exercise.name]) : null,
      different,
      readyForMore: done.length > 0 && isReadyForMore(exercise, context),
    }];
  });
}

function reviewLift(
  { top, e1rm, bestBefore }: { top: SetLog; e1rm: number; bestBefore: number | null },
  isBest: boolean,
  delta: number | undefined,
): ReviewLift {
  if (!countsForEstimate(top)) return { top, max: null, isBest: false, clearBest: false, compare: null };
  // A single at RPE 10 isn't an estimate, so 182.5 stays 182.5.
  const max = top.reps === 1 && top.rpe === 10 ? formatKg(e1rm) : String(Math.round(e1rm));
  let compare: string | null = null;
  if (isBest) {
    const before = String(Math.round(bestBefore!));
    if (before !== max) compare = `Old best ${before} kg`;
  } else if (delta !== undefined) {
    compare =
      Math.abs(delta) < NOISE_KG
        ? 'About the same as last time'
        : `${Math.round(Math.abs(delta))} kg ${delta > 0 ? 'more' : 'less'} than last time`;
  }
  return { top, max, isBest, clearBest: isBest && e1rm - bestBefore! >= NOISE_KG, compare };
}

/** The same rule and next Day as the workout goes by, with today counted in. */
function isReadyForMore(
  exercise: Exercise,
  { session, sessions, program, place, trainingMaxes, loadingIncrement }: ReviewContext,
): boolean {
  if (!place) return false;
  const days = program.blocks.flatMap((block) => block.weeks.flatMap((week) => week.days));
  const day = days
    .slice(days.findIndex((d) => d.id === place.day.id) + 1)
    .find((d) => d.exercises.some((pe) => pe.exercise.id === exercise.id));
  if (!day) return false;
  return buildSlots({ logs: dayLogs(day), day, sessions: [session, ...sessions], trainingMaxes, loadingIncrement })
    .some((s) => s.exercise.id === exercise.id && s.aim === 'Go heavier.');
}
