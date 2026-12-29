import {
  Exercise,
  ExerciseLog,
  MainLift,
  ProgramDay,
  ProgramExercise,
  Session,
  SetLog,
  SetPrescription,
  TrainingMaxes,
  matchLogsToDay,
  parsePrescribedRepsLowerBound,
  resolveLoadBasis,
} from '@/types/training';
import { countsForEstimate, e1rm } from '@/lib/e1rm';
import { calculatePrescribedWeight, loweredTrainingMax, trainingMaxKey } from '@/lib/loadCalc';
import { nextAccessorySuggestion, repRangeBucket } from '@/lib/progressSignal';

/**
 * Everything the workout screen shows, worked out from the active Session, the
 * Day it belongs to and the lifter's history. Pure: the screen renders the
 * result and writes changes to the store.
 */

/** RPE as reps left in the tank, the way the lifter picks it. */
export const RPE_SCALE = [
  { rpe: 6, left: '4 or more left' },
  { rpe: 6.5, left: '3 to 4 left' },
  { rpe: 7, left: '3 left' },
  { rpe: 7.5, left: '2 to 3 left' },
  { rpe: 8, left: '2 left' },
  { rpe: 8.5, left: '1 to 2 left' },
  { rpe: 9, left: '1 left' },
  { rpe: 9.5, left: '0 to 1 left' },
  { rpe: 10, left: 'none left' },
];

export interface SlotSet {
  id: string;
  /** What is in the row: logged or typed in, else what the plan or history suggests. */
  weight: number | null;
  reps: number | null;
  rpe: number;
  done: boolean;
  /** Names the set in titles and for screen readers: "set 2", "max reps", "opener". */
  label: string;
}

export interface WorkoutSlot {
  log: ExerciseLog;
  exercise: Exercise;
  prescription?: SetPrescription;
  plan: string | null;
  lastTime: string | null;
  /** What to try today on an accessory (Double Progression, ADR-0011). */
  aim: string | null;
  note: string | null;
  /** Today's e1RM, on the slot that holds the exercise's best set so far. */
  estimate: { today: number; last: number | null } | null;
  /** Weight the program asks for (% of Training Max). */
  planWeight: number | null;
  isMaxReps: boolean;
  /** Slot whose number of sets follows from this max-rep set. */
  backoffSlot: number | null;
  /** Offer after a max-rep set of fewer than 7 reps. */
  lowerMax: { lift: MainLift; to: number } | null;
  /** Heaviest weight that is still believable; typing more asks for a check. */
  weightCheck: number;
  sets: SlotSet[];
}

/** Candito's Week 2 rule: how many back-off triples a max-rep set earns. */
export function backoffSets(maxReps: number): number {
  if (maxReps >= 10) return 10;
  if (maxReps >= 8) return 8;
  return maxReps === 7 ? 5 : 0;
}

export function formatKg(kg: number): string {
  return String(+kg.toFixed(2));
}

/** "145 kg × 9, RPE 10" */
export function setText({ weight, reps, rpe }: Pick<SetLog, 'weight' | 'reps' | 'rpe'>): string {
  // A no-break space, so a narrow phone never leaves the number alone on a line.
  return `${formatKg(weight)} kg × ${reps}, RPE\u00a0${rpe}`;
}

export function planText(p: SetPrescription, sets = p.sets): string {
  let work: string;
  if (p.reps === 'MR') work = 'Max reps';
  else if (p.reps === '1') work = sets === 1 ? '1 single' : `${sets} singles`;
  else work = `${sets} × ${p.reps.replace('-', '–')}`;
  const load = [
    p.loadPercentage != null && `${p.loadPercentage}%`,
    p.rpeTarget != null && `RPE ${p.rpeTarget}`,
  ].filter(Boolean);
  return [p.label && `${p.label}, `, work, load.length > 0 && ` at ${load.join(', ')}`]
    .filter(Boolean)
    .join('');
}

/** Empty logs for every slot of a Day, ready to fill in. */
export function dayLogs(day: ProgramDay): ExerciseLog[] {
  return day.exercises.map((pe, planIndex) => ({
    id: `slot-${planIndex}`,
    exercise: pe.exercise,
    planIndex,
    sets: Array.from({ length: pe.prescription.sets }, (_, i) => ({
      id: `preset-${Date.now()}-${planIndex}-${i}`,
      weight: 0,
      reps: 0,
      // rpe=0 is the unset sentinel per ADR-0006. Pre-filling
      // prescription.rpeTarget would silently contaminate the Fatigue Signal.
      rpe: 0,
      timestamp: 0,
      completed: false,
    })),
  }));
}

/** "Day 2 — Bench Volume" → "Bench Volume" */
export function dayTitle(day: ProgramDay): string {
  return day.name.replace(/^Day\s*\d+\s*[—-]\s*/, '');
}

/** "Close-Grip Bench" → "Close-grip bench", for in running text. */
export function plainName({ name }: Exercise): string {
  // Names like "RDL" stay as they are.
  return name.replace(/[ -][A-Z](?=[a-z])/g, (letter) => letter.toLowerCase());
}

/** Per key, the exercise with the highest percentage. Exercises with a null key are left out. */
export function heaviestBy<K>(exercises: ProgramExercise[], keyOf: (exercise: Exercise) => K | null): Map<K, ProgramExercise> {
  const heaviest = new Map<K, ProgramExercise>();
  for (const pe of exercises) {
    const key = keyOf(pe.exercise);
    if (key === null) continue;
    const before = heaviest.get(key)?.prescription.loadPercentage ?? -1;
    if ((pe.prescription.loadPercentage ?? 0) > before) heaviest.set(key, pe);
  }
  return heaviest;
}

/** A Day's barbell lifts, each with its heaviest planned set: "Squat", "3 × 5 at 82.5 kg".
 *  Without Training Maxes the weight is a percentage. */
export function dayLines(
  day: ProgramDay,
  trainingMaxes: TrainingMaxes | null,
  loadingIncrement: number,
): { name: string; work: string }[] {
  const heaviest = heaviestBy(day.exercises, (exercise) => (usesBarbell(exercise) ? exercise.id : null));
  return [...heaviest.values()].map(({ exercise, prescription: p }) => {
    const kg = calculatePrescribedWeight(p, exercise, trainingMaxes, loadingIncrement);
    const load = kg !== null ? `${formatKg(kg)} kg` : `${p.loadPercentage ?? 0}%`;
    const reps = p.reps.replace('-', '–');
    let work = `${p.sets} × ${reps} at ${load}`;
    if (p.label) work = `up to ${load}`;
    else if (p.reps === 'MR') work = `${load}, max reps`;
    else if (p.sets === 1) work = `${load} × ${reps}`;
    return { name: plainName(exercise), work };
  });
}

/** What else a Day holds: "2 accessories", or "Rest" when there is nothing at all. */
export function dayExtras(day: ProgramDay): string | null {
  if (day.exercises.length === 0) return 'Rest';
  const extra = day.exercises.filter(({ exercise }) => !usesBarbell(exercise)).length;
  if (extra === 0) return null;
  return `${extra} ${extra === 1 ? 'accessory' : 'accessories'}`;
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Plates on each side of a 20 kg bar, heaviest first. Null when it can't be loaded exactly. */
export function platesPerSide(weight: number): number[] | null {
  let side = (weight - 20) / 2;
  if (side <= 0) return null;
  const plates: number[] = [];
  for (const plate of PLATES) {
    while (side >= plate) {
      plates.push(plate);
      side -= plate;
    }
  }
  return side === 0 ? plates : null;
}

export function usesBarbell(exercise: Exercise): boolean {
  return exercise.isMainLift || (!!exercise.relatedTo && !exercise.name.startsWith('DB '));
}

function bestSet(sets: SetLog[]): SetLog | null {
  return sets
    .filter(countsForEstimate)
    .reduce<SetLog | null>(
      (best, s) => (!best || e1rm(s.weight, s.reps, s.rpe) > e1rm(best.weight, best.reps, best.rpe) ? s : best),
      null,
    );
}

/** The exercise's logged sets in one Session, per slot. */
function loggedSlots(session: Session, exerciseId: string): SetLog[][] {
  return session.exercises
    .filter((e) => e.exercise.id === exerciseId)
    .map((e) => e.sets.filter((s) => s.completed && s.reps > 0))
    .filter((sets) => sets.length > 0);
}

/**
 * The slot of the most recent Session that compares with `reps`: same rep-range
 * bucket (ADR-0008), and the nearest reps when a Session has several, so a heavy
 * single is held against the last single and not against the back-off fives.
 */
function lastSlotNear(sessions: Session[], exerciseId: string, reps: number): SetLog[] {
  for (const session of sessions) {
    const slots = loggedSlots(session, exerciseId).filter(
      (sets) => repRangeBucket(sets[0].reps) === repRangeBucket(reps),
    );
    if (slots.length > 0) {
      return slots.reduce((a, b) =>
        Math.abs(b[0].reps - reps) < Math.abs(a[0].reps - reps) ? b : a,
      );
    }
  }
  return [];
}

function lastSets(sessions: Session[], exerciseId: string): SetLog[] {
  for (const session of sessions) {
    const slots = loggedSlots(session, exerciseId);
    if (slots.length > 0) return slots.flat();
  }
  return [];
}

function lastTimeText(sets: SetLog[], bodyweight: boolean): string | null {
  if (sets.length === 0) return null;
  const sameWeight = sets.every((s) => s.weight === sets[0].weight);
  const reps = sets.map((s) => s.reps).join(', ');
  if (sameWeight && sets[0].weight === 0 && bodyweight) return `Last time ${reps} reps`;
  if (sameWeight) return `Last time ${formatKg(sets[0].weight)} kg × ${reps}`;
  return `Last time ${sets.map((s) => `${formatKg(s.weight)} × ${s.reps}`).join(', ')}`;
}

/**
 * Percentage work and main lifts are held against the last comparable slot.
 * Everything else, dumbbell variations included, follows Double Progression.
 */
function isLoadBased(exercise: Exercise, prescription?: SetPrescription): boolean {
  return exercise.isMainLift || prescription?.loadPercentage != null;
}

export interface WorkoutContext {
  logs: ExerciseLog[];
  day?: ProgramDay;
  sessions: Session[];
  trainingMaxes: TrainingMaxes | null;
  loadingIncrement: number;
}

export function buildSlots({
  logs,
  day,
  sessions,
  trainingMaxes,
  loadingIncrement,
}: WorkoutContext): WorkoutSlot[] {
  const dayIndexes = day ? matchLogsToDay(logs, day) : logs.map(() => null);
  const prescriptions = dayIndexes.map((i) => (i === null ? undefined : day!.exercises[i].prescription));

  // Today's best set per exercise, across all its slots.
  const bestToday = new Map<string, SetLog>();
  logs.forEach((log, i) => {
    if (!isLoadBased(log.exercise, prescriptions[i])) return;
    const soFar = bestToday.get(log.exercise.id);
    const best = bestSet(soFar ? [soFar, ...log.sets] : log.sets);
    if (best) bestToday.set(log.exercise.id, best);
  });

  const isMaxReps = (i: number) => prescriptions[i]?.reps === 'MR';
  const sameExercise = (i: number, test: (k: number) => boolean) =>
    logs.findIndex((l, k) => k !== i && l.exercise.id === logs[i].exercise.id && test(k));

  return logs.map((log, i) => {
    const { exercise } = log;
    const p = prescriptions[i];
    const loadBased = isLoadBased(exercise, p);
    const maxReps = isMaxReps(i);
    // Max-rep sets have no planned reps; compare near what the percentage allows.
    const plannedReps = maxReps
      ? (p!.loadPercentage ?? 0) >= 90 ? 3 : 8
      : p ? parsePrescribedRepsLowerBound(p.reps) : null;

    const last =
      loadBased && plannedReps != null
        ? lastSlotNear(sessions, exercise.id, plannedReps)
        : lastSets(sessions, exercise.id);
    const lastBest = bestSet(last);
    const planWeight = p
      ? calculatePrescribedWeight(p, exercise, trainingMaxes, loadingIncrement)
      : null;

    // ── Accessory progression ──
    const next = !loadBased && p && !exercise.bodyweight ? nextAccessorySuggestion(last, p) : null;
    let aim: string | null = null;
    let aimReps: number | null = null;
    if (next?.kind === 'add-reps') {
      aim = `Aim for ${next.targetReps}.`;
      aimReps = next.targetReps;
    } else if (next?.kind === 'add-load') {
      aim = 'Go heavier.';
    } else if (next?.kind === 'match') {
      aim = 'Do the same again.';
      aimReps = next.reps;
    } else if (next?.kind === 'first-time') {
      aim = p!.rpeTarget != null
        ? `First time. Pick a weight that feels like RPE ${p!.rpeTarget}.`
        : 'First time. Start light.';
    }

    // ── Max reps decide the back-off sets ──
    const backoffSlot = maxReps ? sameExercise(i, (k) => !!prescriptions[k]?.setsFromMaxReps) : -1;
    const maxRepSlot = p?.setsFromMaxReps ? sameExercise(i, isMaxReps) : -1;
    const maxRepSet = logs[maxReps ? i : maxRepSlot]?.sets.find((s) => s.completed);
    const earned = maxRepSet ? backoffSets(maxRepSet.reps) : null;
    let note = p?.notes ?? null;
    let planSets = p?.sets;
    let lowerMax: WorkoutSlot['lowerMax'] = null;
    if (backoffSlot !== -1 && maxRepSet) {
      note = earned
        ? `${maxRepSet.reps} reps, so you do ${earned} back-off sets.`
        : `${maxRepSet.reps} ${maxRepSet.reps === 1 ? 'rep' : 'reps'}, so no back-off sets today.`;
      const lift = resolveLoadBasis(p!, exercise);
      if (!earned && lift && trainingMaxes) {
        const max = trainingMaxes[trainingMaxKey(lift)];
        if (log.maxLowered) note += ` Your training max is now ${formatKg(max)} kg.`;
        else lowerMax = { lift, to: loweredTrainingMax(max) };
      }
    }
    if (maxRepSlot !== -1 && earned !== null) {
      planSets = earned;
      note = earned ? `Rest ${p!.restSeconds} seconds between these.` : 'Skip these today.';
    }

    // ── Rows ──
    const fallbackWeight = planWeight ?? (loadBased ? lastBest?.weight : undefined);
    const sets = log.sets.map((s, n): SlotSet => {
      const before = last[n] ?? last[last.length - 1];
      // 0 means "nothing typed yet" in the store, so a body-weight exercise always
      // starts at 0: any other suggestion could never be taken back to 0.
      const weight = fallbackWeight ?? (exercise.bodyweight ? 0 : before?.weight ?? null);
      const reps = maxReps ? null : aimReps ?? plannedReps ?? before?.reps ?? null;
      return {
        id: s.id,
        weight: s.completed || s.weight > 0 ? s.weight : weight,
        reps: s.completed || s.reps > 0 ? s.reps : reps,
        rpe: s.rpe,
        done: s.completed,
        label:
          log.sets.length > 1 ? `set ${n + 1}` : maxReps ? 'max reps' : p?.label?.toLowerCase() ?? 'set 1',
      };
    });

    const best = bestToday.get(exercise.id);
    const holdsBest = loadBased && !!best && log.sets.includes(best);
    const sameRange =
      holdsBest && lastBest && repRangeBucket(lastBest.reps) === repRangeBucket(best.reps);

    const lift = p ? resolveLoadBasis(p, exercise) : exercise.isMainLift ? (exercise.name as MainLift) : null;
    const max = lift && trainingMaxes ? trainingMaxes[trainingMaxKey(lift)] : 0;
    const lastWeight = Math.max(0, ...last.map((s) => s.weight));

    return {
      log,
      exercise,
      prescription: p,
      plan: p ? planText(p, planSets) : null,
      lastTime:
        loadBased && lastBest
          ? `Last time ${setText(lastBest)}`
          : lastTimeText(last, !!exercise.bodyweight),
      aim,
      note,
      estimate: holdsBest
        ? {
            today: Math.round(e1rm(best.weight, best.reps, best.rpe)),
            last: sameRange ? Math.round(e1rm(lastBest.weight, lastBest.reps, lastBest.rpe)) : null,
          }
        : null,
      planWeight,
      isMaxReps: maxReps,
      backoffSlot: backoffSlot === -1 ? null : backoffSlot,
      lowerMax,
      weightCheck: usesBarbell(exercise) && max > 0 ? max * 1.15 : lastWeight > 0 ? lastWeight * 2 : 400,
      sets,
    };
  });
}

export interface SetRef {
  slot: number;
  set: number;
}

/**
 * The set to do next: the first open one in the exercise the lifter logged last,
 * else the first open one after it, else the first open one of the day.
 */
export function nextSet(slots: WorkoutSlot[]): SetRef | null {
  let from = 0;
  let latest = 0;
  slots.forEach((slot, i) =>
    slot.log.sets.forEach((s) => {
      if (s.completed && s.timestamp >= latest) {
        latest = s.timestamp;
        from = i;
      }
    }),
  );
  for (let k = 0; k < slots.length; k++) {
    const slot = (from + k) % slots.length;
    const set = slots[slot].sets.findIndex((s) => !s.done);
    if (set !== -1) return { slot, set };
  }
  return null;
}
