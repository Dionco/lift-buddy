export type MuscleGroup =
  // Lower
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Adductors'
  | 'Calves'
  | 'Spinal Erectors'
  // Upper push
  | 'Chest'
  | 'Front Delts'
  | 'Side Delts'
  | 'Triceps'
  // Upper pull
  | 'Lats'
  | 'Upper Back'
  | 'Traps'
  | 'Rear Delts'
  | 'Biceps'
  | 'Forearms'
  // Midsection
  | 'Core';

export type MuscleRegion = 'Lower' | 'Push' | 'Pull' | 'Core';

/**
 * Region grouping used purely for UI sorting/sectioning of muscle filter chips
 * and Progress-tab bars. Not part of the volume math; volume is per-muscle.
 */
export const MUSCLE_REGION: Record<MuscleGroup, MuscleRegion> = {
  Quads: 'Lower',
  Hamstrings: 'Lower',
  Glutes: 'Lower',
  Adductors: 'Lower',
  Calves: 'Lower',
  'Spinal Erectors': 'Lower',
  Chest: 'Push',
  'Front Delts': 'Push',
  'Side Delts': 'Push',
  Triceps: 'Push',
  Lats: 'Pull',
  'Upper Back': 'Pull',
  Traps: 'Pull',
  'Rear Delts': 'Pull',
  Biceps: 'Pull',
  Forearms: 'Pull',
  Core: 'Core',
};

export const MUSCLE_REGION_ORDER: readonly MuscleRegion[] = ['Lower', 'Push', 'Pull', 'Core'];

export const MAIN_LIFTS = ['Squat', 'Bench Press', 'Deadlift'] as const;
export type MainLift = typeof MAIN_LIFTS[number];

export interface Exercise {
  id: string;
  name: string;
  /** Muscles this exercise primarily trains. Each contributes 1.0 working set
   *  toward weekly volume per logged working set. Ordered by emphasis. */
  primaryMuscles: MuscleGroup[];
  /** Muscles trained as stabilisers / secondary movers. Displayed but does NOT
   *  count toward weekly volume — keeps MEV/MAV/MRV bands meaningful. */
  secondaryMuscles?: MuscleGroup[];
  isMainLift: boolean;
  relatedTo?: MainLift;
  /** Done with body weight, so 0 kg is a real load (weight = what is added). */
  bodyweight?: boolean;
  /** Optional illustrative image URL (from free-exercise-db, Unlicense). */
  imageUrl?: string;
}

export interface SetLog {
  id: string;
  weight: number;
  reps: number;
  rpe: number;
  timestamp: number;
  completed: boolean;
}

export interface ExerciseLog {
  /** Stable per-log identity, assigned on creation. Used as React key so DOM
   *  nodes track logs across reorders rather than being reused by array slot.
   *  Per-log (not per-exercise) because the same exercise can appear twice
   *  in one day (e.g. ascending triples + back-off). */
  id: string;
  exercise: Exercise;
  sets: SetLog[];
  /** Index in the Day's `exercises` this log was created for. A Day can hold
   *  the same exercise several times, so the id alone can't tell which slot a
   *  log belongs to once the lifter skips or moves one. Absent on Bonus
   *  Exercises and on Sessions from before this field existed (see ADR-0012). */
  planIndex?: number;
  /** The lifter took the offer to lower their Training Max after this max-rep
   *  set, so it isn't offered twice. */
  maxLowered?: boolean;
}

export interface ReadinessCheckIn {
  sleep: number; // hours, 0-12
  energy: number; // 1-5
  soreness: number; // 1-5
}

export interface Session {
  id: string;
  startTime: number;
  endTime?: number;
  exercises: ExerciseLog[];
  readiness?: ReadinessCheckIn;
  note?: string;
  programDayId?: string;
  workoutName?: string;
}

export interface SetPrescription {
  sets: number;
  reps: string; // e.g. "5", "8-12", "MR" (max reps to RPE 10)
  rpeTarget?: number;
  /** Percentage of the load basis Training Max (0-100). When set, the app
   *  derives a prescribed weight from the lifter's TrainingMaxes. */
  loadPercentage?: number;
  /** Which main-lift Training Max the percentage is computed against. Defaults
   *  to the exercise itself if it's a main lift, or its `relatedTo` if it's a
   *  variant. */
  loadBasis?: MainLift;
  /** What this slot is called when "set 1" says too little, e.g. "Opener". */
  label?: string;
  /** Fixed rest between the sets of this slot. Without it, `suggestRest` decides. */
  restSeconds?: number;
  /** Back-off sets whose number follows from the reps of the max-rep set of the
   *  same exercise on this Day (`backoffSets`). `sets` is only the starting guess. */
  setsFromMaxReps?: boolean;
  /** Free-form coach-note tied to this prescription (e.g. MR back-off rule).
   *  Surfaced in the Day Focus sheet so the lifter sees the protocol up-front. */
  notes?: string;
}

/** Three-lift Training Max input that drives all loadPercentage-based
 *  prescriptions. Owned by the lifter, not the program (see ADR-0013). */
export interface TrainingMaxes {
  squat: number;
  bench: number;
  deadlift: number;
}

/** Map an Exercise to the MainLift its 1RM should be computed against.
 *  Returns null for accessories (e.g. lateral raise) that don't have a basis. */
export function exerciseToMainLift(exercise: Exercise): MainLift | null {
  if (exercise.isMainLift) {
    const name = exercise.name;
    if (name === 'Squat' || name === 'Bench Press' || name === 'Deadlift') return name;
  }
  if (exercise.relatedTo) return exercise.relatedTo;
  return null;
}

/** Resolve the 1RM that backs a prescription's percentage. Honours explicit
 *  loadBasis, falls back to the exercise's main-lift mapping. */
export function resolveLoadBasis(
  prescription: SetPrescription,
  exercise: Exercise,
): MainLift | null {
  if (prescription.loadBasis) return prescription.loadBasis;
  return exerciseToMainLift(exercise);
}

export interface ProgramExercise {
  exercise: Exercise;
  prescription: SetPrescription;
}

export interface ProgramDay {
  id: string;
  name: string;
  exercises: ProgramExercise[];
  /** Days off between this Day and the next one. The Plan tab gets its dates from it. */
  restDaysAfter?: number;
}

export interface ProgramWeek {
  id: string;
  weekNumber: number;
  /** What this week is about, in a few words. */
  summary?: string;
  days: ProgramDay[];
}

export interface ProgramBlock {
  id: string;
  name: string;
  focus: string;
  weeks: ProgramWeek[];
}

export interface Program {
  id: string;
  name: string;
  blocks: ProgramBlock[];
  currentBlockIndex: number;
  currentWeekIndex: number;
  currentDayIndex: number;
}

/**
 * Parse the lower bound of a prescription rep string like "5" or "8-12".
 * Returns null if unparseable (e.g. time-based "60s").
 */
export function parsePrescribedRepsLowerBound(reps: string): number | null {
  const match = reps.match(/^(\d+)/);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  return Number.isFinite(n) ? n : null;
}

export interface SessionDayDiff {
  /** Exercises in the Day's prescription that have no matching ExerciseLog in the Session. */
  skipped: ProgramExercise[];
  /** ExerciseLogs in the Session that aren't in the Day's prescription. */
  bonus: ExerciseLog[];
  /** Completed sets where reps fell short of the prescription's lower bound. */
  missedReps: Array<{
    exercise: Exercise;
    setLog: SetLog;
    prescribedReps: string;
  }>;
}

/**
 * For each log, the index of the Day slot it belongs to, or null for a Bonus
 * Exercise. Logs carry their own `planIndex`; Sessions from before that field
 * fall back to claiming slots in order (ADR-0012).
 */
export function matchLogsToDay(logs: ExerciseLog[], day: ProgramDay): Array<number | null> {
  if (logs.some((l) => l.planIndex != null)) {
    return logs.map((l) =>
      l.planIndex != null && day.exercises[l.planIndex]?.exercise.id === l.exercise.id
        ? l.planIndex
        : null,
    );
  }
  const claimed = new Set<number>();
  return logs.map((l) => {
    const i = day.exercises.findIndex((pe, k) => !claimed.has(k) && pe.exercise.id === l.exercise.id);
    if (i === -1) return null;
    claimed.add(i);
    return i;
  });
}

/**
 * Compare a Session against the Day it was performed for. Pure — no store coupling.
 * "Skipped" means absent from the Session entirely. We never fabricate placeholder sets.
 *
 * Slots are paired by `matchLogsToDay`, so a Day that prescribes the same
 * exercise multiple times (ascending triples, MR + back-off, test-day attempts)
 * diffs correctly. Unmatched prescriptions become `skipped`, unmatched logs
 * become `bonus`.
 */
export function diffSessionAgainstDay(session: Session, day: ProgramDay): SessionDayDiff {
  const logToPe = matchLogsToDay(session.exercises, day);
  const peToLogIdx = day.exercises.map((_, peIdx) => logToPe.indexOf(peIdx));

  const skipped: ProgramExercise[] = [];
  day.exercises.forEach((pe, peIdx) => {
    if (peToLogIdx[peIdx] === -1) skipped.push(pe);
  });

  const bonus: ExerciseLog[] = [];
  session.exercises.forEach((log, logIdx) => {
    if (logToPe[logIdx] === null) bonus.push(log);
  });

  const missedReps: SessionDayDiff['missedReps'] = [];
  day.exercises.forEach((pe, peIdx) => {
    const logIdx = peToLogIdx[peIdx];
    if (logIdx === -1) return;
    const log = session.exercises[logIdx];
    const lowerBound = parsePrescribedRepsLowerBound(pe.prescription.reps);
    if (lowerBound === null) return;
    for (const setLog of log.sets) {
      if (!setLog.completed) continue;
      if (setLog.reps < lowerBound) {
        missedReps.push({
          exercise: log.exercise,
          setLog,
          prescribedReps: pe.prescription.reps,
        });
      }
    }
  });

  return { skipped, bonus, missedReps };
}
