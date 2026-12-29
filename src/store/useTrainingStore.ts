import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Session, Program, ExerciseLog, SetLog, ReadinessCheckIn, ProgramBlock, Exercise, MainLift, MuscleGroup, TrainingMaxes } from '@/types/training';
import { loweredTrainingMax, trainingMaxKey } from '@/lib/loadCalc';
import { computeNextCursor, getCurrentLocation, NextCursorResult } from '@/lib/programCursor';
import { sessionEnd } from '@/lib/sessionStats';
import { EXERCISES } from '@/data/exerciseLibrary';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';

export type AdvanceCursorResult = Pick<NextCursorResult, 'blockBoundaryCrossed' | 'programComplete'>;

/** Input shape accepted by store actions that create exercise logs. The store
 *  assigns the per-log `id` internally — callers don't need to mint one. */
export type ExerciseLogInput = Omit<ExerciseLog, 'id'>;

let logIdCounter = 0;
/** Stable per-log id. Combines time + monotonic counter so multiple logs
 *  created within the same millisecond (e.g. when startSession spreads a
 *  prescribed day) still get distinct ids. */
function newLogId(): string {
  logIdCounter += 1;
  return `log-${Date.now().toString(36)}-${logIdCounter.toString(36)}`;
}

interface TrainingState {
  sessions: Session[];
  program: Program;
  /** When this round of the program began, or null for the first one. Every round has the
   *  same Day ids, so this tells which Sessions belong to the current one (ADR-0016). */
  programStartedAt: number | null;
  activeSession: Session | null;
  /** Three-lift Training Maxes that back loadPercentage-based prescriptions.
   *  Null until the lifter has entered them — UI must prompt before any program
   *  day with loadPercentage can compute weights. Cleared on restartProgram so
   *  the next block can be loaded with fresh Training Maxes (e.g. post-test-day
   *  projected maxes). See ADR-0013 for the lifter-owned model. */
  trainingMaxes: TrainingMaxes | null;
  /** Plate-loading increment used to round prescribed weights (typically 2.5kg,
   *  or 1.25kg with fractional plates). */
  loadingIncrement: number;
  /** Most recent Readiness check-in the lifter submitted, with the wall-clock
   *  time it was logged. Used to suppress the Readiness prompt for repeat
   *  session-starts on the same calendar day — including the cancel-and-restart
   *  case where the prior Session never reached `sessions[]`. */
  lastReadiness: { readiness: ReadinessCheckIn; timestamp: number } | null;
  /** Absolute unix-ms timestamp when the active rest period ends, or null when not resting.
   *  `null` is the canonical "not resting" sentinel; any timestamp (past or future) means
   *  startRest was the most recent transition. Cleared by endRest, finishSession,
   *  cancelSession, and startSession. See ADR-0014. */
  restEndsAt: number | null;
  /** The buddy on the black pill and on Session done (ADR-0015). */
  showBuddy: boolean;

  /** No-op while a session is active: finish or cancel that one first. */
  startSession: (workoutName?: string, programDayId?: string, exercises?: ExerciseLogInput[]) => void;
  setReadiness: (readiness: ReadinessCheckIn) => void;
  addExercise: (exerciseLog: ExerciseLogInput) => void;
  logSet: (exerciseIndex: number, set: SetLog) => void;
  updateSet: (exerciseIndex: number, setIndex: number, set: Partial<SetLog>) => void;
  removeSet: (exerciseIndex: number, setIndex: number) => void;
  removeExercise: (exerciseIndex: number) => void;
  /** Move an exercise within the active session. No-op if from === to,
   *  either index is out of range, or there is no active session. */
  reorderExercises: (fromIndex: number, toIndex: number) => void;
  addSetToExercise: (exerciseIndex: number) => void;
  /** Grow or shrink an exercise to `count` sets. Logged sets are never removed. */
  setSetCount: (exerciseIndex: number, count: number) => void;
  /** Take 2.5% off the Training Max behind a max-rep set that fell short. */
  lowerTrainingMax: (exerciseIndex: number, lift: MainLift) => void;
  /** What the lifter writes on the Session Summary; kept on the active session. */
  setSessionNote: (note: string) => void;
  /** Save the active session to history. */
  finishSession: () => void;
  cancelSession: () => void;
  /** Start a rest period; sets restEndsAt = Date.now() + durationSeconds * 1000.
   *  Idempotent — calling again overwrites the previous timestamp. */
  startRest: (durationSeconds: number) => void;
  /** Move the end of the current rest by some seconds, never to before now. */
  adjustRest: (deltaSeconds: number) => void;
  /** Clear restEndsAt to null: the lifter skips the rest, or dismisses it once
   *  it is over. A rest that ran out stays set until then (ADR-0014). */
  endRest: () => void;
  setTrainingMaxes: (maxes: TrainingMaxes) => void;
  setLoadingIncrement: (increment: number) => void;
  setShowBuddy: (show: boolean) => void;
  /** Reset the program cursor to (0,0,0), clear trainingMaxes so the next
   *  start re-prompts, and note the time in `programStartedAt`. Used at the end
   *  of a 6-week block when restarting with new projected/tested Training Maxes. */
  restartProgram: () => void;
  /**
   * Advance the program cursor by one Day. Walks Day → Week → Block.
   * Returns whether a Block boundary was crossed (so the UI can prompt) and
   * whether the program is now complete (cursor was on the final Day already).
   * Never advances past the end; the caller decides what to do via `setProgramCursor`.
   */
  advanceProgramCursor: () => AdvanceCursorResult;
  /** Explicit cursor jump (used by end-of-block "repeat block" / "jump to" choices). */
  setProgramCursor: (blockIndex: number, weekIndex: number, dayIndex: number) => void;
}

/**
 * Fallback mapping from the legacy single `muscleGroup` value to the new
 * `primaryMuscles` array — used during v1→v2 migration when an Exercise id
 * isn't found in the current `EXERCISES` table (e.g. removed/renamed seed
 * exercises). The known-id path uses the canonical primary/secondary tagging.
 */
const LEGACY_MUSCLE_GROUP_MAP: Record<string, MuscleGroup[]> = {
  Quads: ['Quads'],
  Glutes: ['Glutes'],
  Chest: ['Chest'],
  Triceps: ['Triceps'],
  Back: ['Lats', 'Upper Back'],
  Hamstrings: ['Hamstrings'],
  Shoulders: ['Front Delts', 'Side Delts'],
  Biceps: ['Biceps'],
  Core: ['Core'],
  'Posterior Chain': ['Glutes', 'Hamstrings', 'Spinal Erectors'],
};

type LegacyExercise = {
  id?: string;
  name?: string;
  muscleGroup?: string;
  primaryMuscles?: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  isMainLift?: boolean;
  relatedTo?: string;
};

function migrateExercise(legacy: LegacyExercise): Exercise {
  // Already migrated — round-trip safe.
  if (Array.isArray(legacy.primaryMuscles) && legacy.primaryMuscles.length > 0) {
    const { muscleGroup: _drop, ...rest } = legacy;
    void _drop;
    return rest as Exercise;
  }
  const id = legacy.id ?? '';
  const canonical = Object.values(EXERCISES).find((e) => e.id === id);
  if (canonical) {
    return {
      ...canonical,
      // Preserve any non-canonical fields the user might have on a custom copy.
      id,
      name: legacy.name ?? canonical.name,
    };
  }
  const fallback = legacy.muscleGroup ? LEGACY_MUSCLE_GROUP_MAP[legacy.muscleGroup] : undefined;
  const { muscleGroup: _drop, ...rest } = legacy;
  void _drop;
  return {
    ...(rest as Omit<LegacyExercise, 'muscleGroup'>),
    id,
    name: legacy.name ?? id,
    isMainLift: !!legacy.isMainLift,
    primaryMuscles: fallback ?? ['Core'],
  } as Exercise;
}

/**
 * Migrate persisted state across schema versions.
 *
 * Versions:
 *  - 0 (or undefined): pre-Week-layer. ProgramBlock had `weekNumber: number` and `days: ProgramDay[]`.
 *    Program lacked `currentWeekIndex`. We wrap each old block's `days` into a single Week.
 *  - 1: post-Week-layer. ProgramBlock has `weeks: ProgramWeek[]`; Program has `currentWeekIndex`.
 *  - 2: Exercise.muscleGroup (single) replaced by primaryMuscles[] + secondaryMuscles[]?.
 *    Walks every Exercise reachable from sessions and program and rewrites the shape.
 *  - 3 to 12: described at each step below.
 */
export function migrate(persistedState: unknown, version: number): TrainingState {
  const state = persistedState as Partial<TrainingState> & { program?: unknown };
  if (version < 1 && state.program && typeof state.program === 'object') {
    const oldProgram = state.program as {
      id?: string;
      name?: string;
      blocks?: Array<{ id: string; name: string; weekNumber?: number; focus: string; days: unknown[] }>;
      currentBlockIndex?: number;
      currentDayIndex?: number;
    };
    const migratedBlocks: ProgramBlock[] = (oldProgram.blocks ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      focus: b.focus,
      weeks: [
        {
          id: `${b.id}w1`,
          weekNumber: b.weekNumber ?? 1,
          days: (b.days ?? []) as ProgramBlock['weeks'][number]['days'],
        },
      ],
    }));
    state.program = {
      id: oldProgram.id ?? 'prog1',
      name: oldProgram.name ?? 'Program',
      blocks: migratedBlocks,
      currentBlockIndex: oldProgram.currentBlockIndex ?? 0,
      currentWeekIndex: 0,
      currentDayIndex: oldProgram.currentDayIndex ?? 0,
    } as Program;
  }
  if (version < 2) {
    if (Array.isArray(state.sessions)) {
      for (const session of state.sessions) {
        for (const log of session.exercises ?? []) {
          log.exercise = migrateExercise(log.exercise as unknown as LegacyExercise);
        }
      }
    }
    if (state.program && typeof state.program === 'object') {
      const program = state.program as Program;
      for (const block of program.blocks ?? []) {
        for (const week of block.weeks ?? []) {
          for (const day of week.days ?? []) {
            for (const pe of day.exercises ?? []) {
              pe.exercise = migrateExercise(pe.exercise as unknown as LegacyExercise);
            }
          }
        }
      }
    }
    if ((state as { activeSession?: Session | null }).activeSession) {
      const active = (state as { activeSession: Session }).activeSession;
      for (const log of active.exercises ?? []) {
        log.exercise = migrateExercise(log.exercise as unknown as LegacyExercise);
      }
    }
  }
  if (version < 3) {
    // No-op: v3 used to refresh demo seed sessions, but seeds are gone (v7
    // strips them). Kept as a numbered slot so the version sequence is dense.
  }
  if (version < 4) {
    // v4: enforce the newest-first Session-order convention. `finishSession`
    // prepends new Sessions, but the v0–v3 seed/migration left `sessions`
    // oldest-first. The order-sensitive lib functions (`fatigueSignal`,
    // `recentTopSetE1RMs`, `lastTopSet`, `mainLiftProgressSignal`) all assume
    // newest-first — an oldest-first array silently fed them the wrong end of
    // history, so fatigue/progress read the lifter's first weeks, not the last.
    if (Array.isArray(state.sessions)) {
      state.sessions = [...state.sessions].sort((a, b) => b.startTime - a.startTime);
    }
  }
  if (version < 5) {
    // v5: replace the legacy 2-block sample program with the 6-week Candito
    // Hybrid + add the trainingMaxes / loadingIncrement fields. The old program
    // has no loadPercentage prescriptions so no Training Maxes prompt is needed
    // for sessions logged against it — but the cursor resets to the start of
    // the new program. Past sessions remain intact; their programDayIds simply
    // won't resolve against the new program (Day-vs-Session diff degrades to
    // "all bonus", which is the documented behaviour after a program swap).
    state.program = canditoHybridProgram;
    // Field was briefly named userMaxes during initial implementation; rename
    // landed before any user ran v5, so we transparently move the value into
    // trainingMaxes if it happens to exist on a persisted-but-unshipped store.
    const s = state as TrainingState & {
      userMaxes?: unknown;
      trainingMaxes?: unknown;
      loadingIncrement?: unknown;
    };
    if (s.trainingMaxes === undefined) {
      s.trainingMaxes = s.userMaxes !== undefined ? s.userMaxes : null;
    }
    delete s.userMaxes;
    if (typeof s.loadingIncrement !== 'number') s.loadingIncrement = 2.5;
  }
  if (version < 6) {
    // v6: introduce `lastReadiness` so a same-day cancel+restart doesn't
    // re-prompt the Readiness check. Existing persisted stores get null —
    // the next submission populates it.
    const s = state as TrainingState & { lastReadiness?: unknown };
    if (s.lastReadiness === undefined) s.lastReadiness = null;
  }
  if (version < 7) {
    // v7: strip seeded/demo sessions so the app starts empty for real use.
    // Only user-logged sessions (id starts with "session-", produced by
    // startSession) are kept; everything else (legacy s1..s5, gen-*, generator
    // output from older v3 migrations) is dropped.
    if (Array.isArray(state.sessions)) {
      state.sessions = state.sessions.filter((s) => s.id.startsWith('session-'));
    }
  }
  if (version < 8) {
    // v8: stable per-log id on ExerciseLog so React keys identify logs (not
    // slots) during reorder. Backfill any persisted log that lacks one.
    const stamp = (logs: { id?: string }[] | undefined) => {
      if (!Array.isArray(logs)) return;
      for (const log of logs) {
        if (typeof log.id !== 'string' || log.id.length === 0) {
          log.id = newLogId();
        }
      }
    };
    if (Array.isArray(state.sessions)) {
      for (const s of state.sessions) stamp(s.exercises);
    }
    if (state.activeSession) stamp(state.activeSession.exercises);
  }
  if (version < 9) {
    // v9: introduce `restEndsAt` per ADR-0014 (rest timer moves from
    // ActiveWorkout's component-local state into the store so a future
    // Live Activity bridge can observe it from a tree-root subscriber).
    // Also drop the never-read `restTimerDuration` field — `suggestRest`
    // is the actual per-rest duration source.
    const s = state as TrainingState & {
      restEndsAt?: unknown;
      restTimerDuration?: unknown;
    };
    if (s.restEndsAt === undefined) s.restEndsAt = null;
    delete s.restTimerDuration;
  }
  if (version < 10) {
    // v10: ticking a set used to store it as `completed: false`. A tick did
    // stamp `timestamp`; an untouched set still has 0, or its `set-<added at>`
    // time. Deleting sets could also leave holes or half-filled sets behind.
    // shortcut: a set un-ticked on purpose looks the same and comes back as done.
    const wasTicked = (s: SetLog) =>
      s.timestamp - Number(s.id?.match(/^set-(\d+)$/)?.[1] ?? 0) > 100 &&
      s.weight > 0 && s.reps > 0 && s.rpe > 0;
    const repair = (session: Session) => {
      for (const log of session.exercises ?? []) {
        log.sets = (log.sets ?? [])
          .filter((s) => s && s.weight >= 0 && s.reps >= 0)
          .map((s) => ({ ...s, completed: s.completed || wasTicked(s) }));
      }
    };
    state.sessions?.forEach(repair);
    if (state.activeSession) repair(state.activeSession);
  }
  if (version < 12) {
    // v11, v12: the program itself is persisted, so new fields and rewritten notes in
    // the template only reach existing lifters if we copy them in. The lifter
    // can't edit the program; only the cursor is theirs.
    const p = state.program as Program | undefined;
    if (p?.id === canditoHybridProgram.id) {
      state.program = {
        ...canditoHybridProgram,
        currentBlockIndex: p.currentBlockIndex,
        currentWeekIndex: p.currentWeekIndex,
        currentDayIndex: p.currentDayIndex,
      };
      // v12: introduce `programStartedAt`. A round of the program ends with a Session
      // on its last Day, so this one started after the latest of those, unless the
      // lifter is still on that Day.
      const lastDay = canditoHybridProgram.blocks.at(-1)!.weeks.at(-1)!.days.at(-1)!;
      const ended = (state.sessions ?? []).filter((s) => s.programDayId === lastDay.id).map((s) => s.startTime);
      const onLastDay = getCurrentLocation(state.program as Program)?.day.id === lastDay.id;
      state.programStartedAt = ended.length > 0 && !onLastDay ? Math.max(...ended) + 1 : null;
    }
  }
  return state as TrainingState;
}

export const useTrainingStore = create<TrainingState>()(
  persist(
    (set, get) => ({
      sessions: [],
      program: canditoHybridProgram,
      programStartedAt: null,
      activeSession: null,
      trainingMaxes: null,
      loadingIncrement: 2.5,
      lastReadiness: null,
      restEndsAt: null,
      showBuddy: true,

      startSession: (workoutName, programDayId, exercises) => {
        if (get().activeSession) return;
        const stamped: ExerciseLog[] = (exercises ?? []).map((log) => ({
          ...log,
          id: newLogId(),
        }));
        const session: Session = {
          id: `session-${Date.now()}`,
          startTime: Date.now(),
          exercises: stamped,
          workoutName,
          programDayId,
        };
        set({ activeSession: session, restEndsAt: null });
      },

      setReadiness: (readiness) => {
        const { activeSession } = get();
        // Always record the submission on the global "last readiness" slot,
        // even if there's no active session yet — so a same-day cancel +
        // restart can replay it without re-prompting the lifter.
        set({ lastReadiness: { readiness, timestamp: Date.now() } });
        if (activeSession) {
          set({ activeSession: { ...activeSession, readiness } });
        }
      },

      addExercise: (exerciseLog) => {
        const { activeSession } = get();
        if (activeSession) {
          set({
            activeSession: {
              ...activeSession,
              exercises: [
                ...activeSession.exercises,
                { ...exerciseLog, id: newLogId() },
              ],
            },
          });
        }
      },

      logSet: (exerciseIndex, setData) => {
        const { activeSession } = get();
        if (!activeSession) return;
        const exercises = [...activeSession.exercises];
        exercises[exerciseIndex] = {
          ...exercises[exerciseIndex],
          sets: [...exercises[exerciseIndex].sets, setData],
        };
        set({ activeSession: { ...activeSession, exercises } });
      },

      updateSet: (exerciseIndex, setIndex, updates) => {
        const { activeSession } = get();
        if (!activeSession?.exercises[exerciseIndex]?.sets[setIndex]) return;
        const exercises = [...activeSession.exercises];
        const sets = [...exercises[exerciseIndex].sets];
        sets[setIndex] = { ...sets[setIndex], ...updates };
        exercises[exerciseIndex] = { ...exercises[exerciseIndex], sets };
        set({ activeSession: { ...activeSession, exercises } });
      },

      removeSet: (exerciseIndex, setIndex) => {
        const { activeSession } = get();
        if (!activeSession) return;
        const exercises = [...activeSession.exercises];
        exercises[exerciseIndex] = {
          ...exercises[exerciseIndex],
          sets: exercises[exerciseIndex].sets.filter((_, i) => i !== setIndex),
        };
        set({ activeSession: { ...activeSession, exercises } });
      },

      removeExercise: (exerciseIndex) => {
        const { activeSession } = get();
        if (!activeSession) return;
        const exercises = activeSession.exercises.filter((_, i) => i !== exerciseIndex);
        set({ activeSession: { ...activeSession, exercises } });
      },

      reorderExercises: (fromIndex, toIndex) => {
        const { activeSession } = get();
        if (!activeSession) return;
        if (fromIndex === toIndex) return;
        const len = activeSession.exercises.length;
        if (fromIndex < 0 || fromIndex >= len) return;
        if (toIndex < 0 || toIndex >= len) return;
        const next = activeSession.exercises.slice();
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        set({ activeSession: { ...activeSession, exercises: next } });
      },

      addSetToExercise: (exerciseIndex) => {
        const { activeSession } = get();
        if (!activeSession) return;
        const exercises = [...activeSession.exercises];
        const lastSet = exercises[exerciseIndex].sets[exercises[exerciseIndex].sets.length - 1];
        const newSet: SetLog = {
          id: `set-${Date.now()}`,
          weight: lastSet?.weight || 0,
          reps: lastSet?.reps || 0,
          // rpe=0 is the unset sentinel per ADR-0006. The lifter must pick an
          // RPE before the set can be marked complete.
          rpe: 0,
          timestamp: 0,
          completed: false,
        };
        exercises[exerciseIndex] = {
          ...exercises[exerciseIndex],
          sets: [...exercises[exerciseIndex].sets, newSet],
        };
        set({ activeSession: { ...activeSession, exercises } });
      },

      setSetCount: (exerciseIndex, count) => {
        const { activeSession } = get();
        const log = activeSession?.exercises[exerciseIndex];
        if (!log) return;
        const lastLogged = log.sets.map((s) => s.completed).lastIndexOf(true);
        const sets = log.sets.slice(0, Math.max(count, lastLogged + 1));
        const stamp = Date.now();
        for (let i = sets.length; i < count; i++) {
          sets.push({ id: `set-${stamp}-${i}`, weight: 0, reps: 0, rpe: 0, timestamp: 0, completed: false });
        }
        const exercises = activeSession.exercises.map((e, i) => (i === exerciseIndex ? { ...log, sets } : e));
        set({ activeSession: { ...activeSession, exercises } });
      },

      lowerTrainingMax: (exerciseIndex, lift) => {
        const { activeSession, trainingMaxes } = get();
        const log = activeSession?.exercises[exerciseIndex];
        if (!log || !trainingMaxes || log.maxLowered) return;
        const key = trainingMaxKey(lift);
        set({
          trainingMaxes: { ...trainingMaxes, [key]: loweredTrainingMax(trainingMaxes[key]) },
          activeSession: {
            ...activeSession,
            exercises: activeSession.exercises.map((e, i) =>
              i === exerciseIndex ? { ...log, maxLowered: true } : e,
            ),
          },
        });
      },

      setSessionNote: (note) => {
        const { activeSession } = get();
        if (activeSession) set({ activeSession: { ...activeSession, note } });
      },

      finishSession: () => {
        const { activeSession, sessions } = get();
        if (!activeSession) return;
        // Normalise per ADR-0005 + ADR-0006: keep only the sets the lifter
        // logged (a set with a weight typed in but no RPE is still a plan), then
        // drop any ExerciseLog whose sets[] is now empty so the Day-vs-Session
        // diff catches it as Prescribed-but-Skipped.
        const cleanedExercises: ExerciseLog[] = [];
        for (const log of activeSession.exercises) {
          const realSets = log.sets.filter((s) => s.completed);
          if (realSets.length === 0) continue;
          cleanedExercises.push({ ...log, sets: realSets });
        }
        const finished: Session = {
          ...activeSession,
          exercises: cleanedExercises,
          endTime: sessionEnd(activeSession),
          note: activeSession.note?.trim() || undefined,
        };
        set({
          sessions: [finished, ...sessions],
          activeSession: null,
          restEndsAt: null,
        });
      },

      cancelSession: () => set({ activeSession: null, restEndsAt: null }),

      startRest: (durationSeconds) =>
        set({ restEndsAt: Date.now() + durationSeconds * 1000 }),

      adjustRest: (deltaSeconds) => {
        const { restEndsAt } = get();
        if (restEndsAt === null) return;
        set({ restEndsAt: Math.max(Date.now(), restEndsAt + deltaSeconds * 1000) });
      },

      endRest: () => set({ restEndsAt: null }),

      setTrainingMaxes: (maxes) => set({ trainingMaxes: maxes }),

      setLoadingIncrement: (increment) => set({ loadingIncrement: increment }),

      setShowBuddy: (show) => set({ showBuddy: show }),

      restartProgram: () => {
        const { program } = get();
        set({
          program: {
            ...program,
            currentBlockIndex: 0,
            currentWeekIndex: 0,
            currentDayIndex: 0,
          },
          trainingMaxes: null,
          programStartedAt: Date.now(),
        });
      },

      advanceProgramCursor: () => {
        const { program } = get();
        const result = computeNextCursor(program);
        if (result.next) {
          set({
            program: {
              ...program,
              currentBlockIndex: result.next.blockIndex,
              currentWeekIndex: result.next.weekIndex,
              currentDayIndex: result.next.dayIndex,
            },
          });
        }
        return {
          blockBoundaryCrossed: result.blockBoundaryCrossed,
          programComplete: result.programComplete,
        };
      },

      setProgramCursor: (blockIndex, weekIndex, dayIndex) => {
        const { program } = get();
        set({
          program: {
            ...program,
            currentBlockIndex: blockIndex,
            currentWeekIndex: weekIndex,
            currentDayIndex: dayIndex,
          },
        });
      },
    }),
    {
      name: 'training-store',
      version: 12,
      migrate: (persistedState, version) => {
        try {
          // Migrations rewrite history in place, so keep the original.
          localStorage.setItem(
            `training-store-v${version}`,
            JSON.stringify({ state: persistedState, version }),
          );
        } catch {
          // No room for a copy. Upgrading still beats not loading the data.
        }
        return migrate(persistedState, version);
      },
    }
  )
);
