import {
  Exercise,
  matchLogsToDay,
  parsePrescribedRepsLowerBound,
  Program,
  ProgramDay,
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

export interface ReviewSet {
  id: string;
  /** Null for a planned set that wasn't done. Only shown, never stored (ADR-0005). */
  log: SetLog | null;
  /** The reps the plan asked for, when there is a plan. */
  planReps: string | null;
  /** Fewer reps than the plan asked for. */
  short: boolean;
  /** The set behind a new best. */
  isBest: boolean;
}

export interface ReviewLift {
  top: SetLog;
  /** Null when the top set says nothing about a max. */
  max: string | null;
  isBest: boolean;
  /** "2 kg more than last time", "Old best 115 kg" */
  compare: string | null;
}

export interface ReviewExercise {
  exercise: Exercise;
  sets: ReviewSet[];
  /** Main lifts only. */
  lift: ReviewLift | null;
  extra: boolean;
  skipped: boolean;
  next: { text: string; heavier: boolean } | null;
}

export interface SessionReview {
  exercises: ReviewExercise[];
  /** "Every planned set done", or what went differently. Null outside a program. */
  verdict: string | null;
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
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function reviewSession(context: ReviewContext): SessionReview {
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

  const exercises = [...byExercise.values()].flatMap((own): ReviewExercise[] => {
    const { exercise } = own[0];
    const main = mainLifts.find((l) => l.exercise.id === exercise.id);
    const isBest = prs.includes(exercise.name);
    const sets = own.flatMap(({ done, slot }): ReviewSet[] => {
      const p = slot === null ? null : day!.exercises[slot].prescription;
      const least = p && parsePrescribedRepsLowerBound(p.reps);
      const open = p ? Math.max(0, plannedSets(p, exercise) - done.length) : 0;
      return [
        ...done.map((log) => ({
          id: log.id,
          log,
          planReps: p?.reps ?? null,
          short: least !== null && log.reps < least,
          isBest: isBest && log === main?.top,
        })),
        ...Array.from({ length: open }, (_, i) => ({
          id: `open-${slot}-${i}`, log: null, planReps: p!.reps, short: false, isBest: false,
        })),
      ];
    });
    if (sets.length === 0) return [];
    const skipped = sets.every((s) => !s.log);
    return [{
      exercise,
      sets,
      lift: main ? reviewLift(main, isBest, deltas[exercise.name]) : null,
      extra: !!day && own.every((q) => q.slot === null),
      skipped,
      next: skipped ? null : nextTime(exercise, sets, context),
    }];
  });

  return { exercises, verdict: day && day.exercises.length > 0 ? verdictText(exercises) : null };
}

function reviewLift(
  { top, e1rm, bestBefore }: { top: SetLog; e1rm: number; bestBefore: number | null },
  isBest: boolean,
  delta: number | undefined,
): ReviewLift {
  if (!countsForEstimate(top)) return { top, max: null, isBest: false, compare: null };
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
  return { top, max, isBest, compare };
}

function verdictText(exercises: ReviewExercise[]): string {
  const skipped = exercises.filter((e) => e.skipped).length;
  const open = exercises.filter((e) => !e.skipped).flatMap((e) => e.sets).filter((s) => !s.log).length;
  const short = exercises.flatMap((e) => e.sets).filter((s) => s.short).length;
  const extra = exercises.filter((e) => e.extra).length;
  const text = [
    skipped > 0 && `${count(skipped, 'exercise')} skipped`,
    open > 0 && `${count(open, 'set')} not done`,
    short > 0 && `${count(short, 'set')} short of the plan`,
    skipped + open + short === 0 && 'every planned set done',
    extra > 0 && count(extra, 'extra exercise'),
  ].filter(Boolean).join(', ');
  return text[0].toUpperCase() + text.slice(1);
}

/** What the program asks the next time this exercise comes up, with today counted in. */
function nextTime(
  exercise: Exercise,
  todaySets: ReviewSet[],
  { session, sessions, program, place, trainingMaxes, loadingIncrement }: ReviewContext,
): ReviewExercise['next'] {
  if (!place) return null;
  const days = program.blocks.flatMap((block, b) => block.weeks.flatMap((week) => week.days.map((day) => ({ day, b }))));
  const today = days.findIndex(({ day }) => day.id === place.day.id);
  const at = days.findIndex(({ day }, i) => i > today && day.exercises.some((pe) => pe.exercise.id === exercise.id));
  if (at === -1) return null;
  const { day, b } = days[at];
  const slots = buildSlots({
    logs: dayLogs(day), day, sessions: [session, ...sessions], trainingMaxes, loadingIncrement,
  }).filter((s) => s.exercise.id === exercise.id);
  // Several slots, such as three triples going up: the heaviest says the most.
  const slot = slots.reduce((a, c) => ((c.planWeight ?? 0) > (a.planWeight ?? 0) ? c : a));
  const { weight, reps } = slot.sets[0];

  // Accessories: Double Progression, the same words as in the workout (ADR-0011).
  if (slot.aim === 'Go heavier.') {
    const heaviest = Math.max(...todaySets.map((s) => s.log?.weight ?? 0));
    return { text: `go heavier than ${formatKg(heaviest)} kg`, heavier: true };
  }
  if (slot.aim?.startsWith('Aim for')) return { text: `${formatKg(weight!)} kg, aim for ${reps} reps`, heavier: false };
  if (slot.aim === 'Do the same again.') return { text: 'do the same again', heavier: false };

  // After the last day of a block the lifter still chooses what comes next (ADR-0004).
  if (slot.aim || b !== place.blockIndex) return null;
  const p = slot.prescription!;
  // Max-rep tests give new Training Maxes, so weights after them aren't known yet.
  const tested = days.slice(today, at).some(({ day }) => isTestDay(day));
  if (tested || !weight) return { text: planText(p), heavier: false };
  const work = planText({ sets: p.sets, reps: p.reps });
  return { text: `${formatKg(weight)} kg, ${p.reps === 'MR' ? work.toLowerCase() : work}`, heavier: false };
}

const isTestDay = (day: ProgramDay) =>
  day.exercises.some(({ prescription: p }) => p.reps === 'MR' && (p.loadPercentage ?? 0) >= 90);
