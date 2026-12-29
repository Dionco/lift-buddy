import { describe, it, expect, beforeEach } from 'vitest';
import { useTrainingStore, ExerciseLogInput, migrate } from '@/store/useTrainingStore';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { Exercise, ExerciseLog, SetLog } from '@/types/training';

const squat: Exercise = {
  id: 'sq',
  name: 'Squat',
  primaryMuscles: ['Quads', 'Glutes'],
  isMainLift: true,
};
const legPress: Exercise = {
  id: 'lp',
  name: 'Leg Press',
  primaryMuscles: ['Quads', 'Glutes'],
  isMainLift: false,
};

function placeholder(weight = 0, reps = 0): SetLog {
  return { id: `ph-${weight}-${reps}`, weight, reps, rpe: 8, timestamp: 0, completed: false };
}
function logged(weight: number, reps: number, rpe = 8): SetLog {
  return { id: `lg-${weight}-${reps}`, weight, reps, rpe, timestamp: 1, completed: true };
}

beforeEach(() => {
  // Reset only the volatile slices the tests touch; leave seed sessions intact.
  useTrainingStore.setState({ activeSession: null });
});

describe('finishSession normalisation (ADR-0005 + ADR-0006)', () => {
  it('drops placeholder zero-weight sets and keeps logged ones', () => {
    const sessionsBefore = useTrainingStore.getState().sessions.length;
    const exercises: ExerciseLog[] = [
      {
        exercise: squat,
        sets: [logged(100, 5), logged(100, 5), placeholder()],
      },
    ];
    useTrainingStore.getState().startSession('Test', 'day-1', exercises);
    useTrainingStore.getState().finishSession();

    const sessions = useTrainingStore.getState().sessions;
    expect(sessions.length).toBe(sessionsBefore + 1);
    const saved = sessions[0];
    expect(saved.exercises).toHaveLength(1);
    expect(saved.exercises[0].sets).toHaveLength(2);
    expect(saved.exercises[0].sets.every((s) => s.completed)).toBe(true);
  });

  it('drops ExerciseLogs whose sets are all placeholders (swap-out case)', () => {
    // ADR-0005 example: lifter swaps Squat for Leg Press. Squat row is left
    // untouched (all placeholder), Leg Press gets real sets.
    const exercises: ExerciseLog[] = [
      { exercise: squat, sets: [placeholder(), placeholder(), placeholder()] },
      { exercise: legPress, sets: [logged(200, 8), logged(200, 8), logged(200, 8)] },
    ];
    useTrainingStore.getState().startSession('Test', 'day-1', exercises);
    useTrainingStore.getState().finishSession();

    const saved = useTrainingStore.getState().sessions[0];
    expect(saved.exercises.map((e) => e.exercise.id)).toEqual(['lp']);
  });

  it('drops placeholders where weight was entered but reps were not', () => {
    const exercises: ExerciseLog[] = [
      {
        exercise: squat,
        // Lifter typed weight then walked away — reps still 0, completed false.
        sets: [logged(100, 5), { ...placeholder(100, 0) }],
      },
    ];
    useTrainingStore.getState().startSession('Test', 'day-1', exercises);
    useTrainingStore.getState().finishSession();

    const saved = useTrainingStore.getState().sessions[0];
    expect(saved.exercises[0].sets).toHaveLength(1);
  });
});

describe('finishSession with sets that were filled in but never rated', () => {
  it('does not save them', () => {
    const typed = { ...placeholder(100, 5) };
    useTrainingStore.getState().startSession('Test', 'day-1', [{ exercise: squat, sets: [logged(100, 5), typed] }]);
    useTrainingStore.getState().finishSession();
    expect(useTrainingStore.getState().sessions[0].exercises[0].sets).toHaveLength(1);
  });
});

describe('v10 migration', () => {
  it('refreshes the program text and keeps the cursor', () => {
    const old = {
      program: { ...canditoHybridProgram, blocks: [], currentBlockIndex: 1, currentWeekIndex: 0, currentDayIndex: 3 },
      sessions: [],
    };
    const { program } = migrate(old, 9);
    expect(program.blocks).toBe(canditoHybridProgram.blocks);
    expect([program.currentBlockIndex, program.currentWeekIndex, program.currentDayIndex]).toEqual([1, 0, 3]);
  });
});

describe('ExerciseLog.id (stable per-log identity)', () => {
  it('startSession assigns a unique id to every input log', () => {
    const exercises: ExerciseLogInput[] = [
      { exercise: squat, sets: [placeholder()] },
      { exercise: legPress, sets: [placeholder()] },
      { exercise: squat, sets: [placeholder()] }, // duplicate exercise on purpose
    ];
    useTrainingStore.getState().startSession('Test', 'day-1', exercises);
    const logs = useTrainingStore.getState().activeSession!.exercises;
    expect(logs).toHaveLength(3);
    expect(logs.every((l) => typeof l.id === 'string' && l.id.length > 0)).toBe(true);
    const ids = new Set(logs.map((l) => l.id));
    expect(ids.size).toBe(3); // all unique, even for the duplicate exercise
  });

  it('addExercise assigns an id to the inserted log', () => {
    useTrainingStore.getState().startSession('Test', 'day-1', [
      { exercise: squat, sets: [placeholder()] },
    ]);
    useTrainingStore.getState().addExercise({ exercise: legPress, sets: [] });
    const logs = useTrainingStore.getState().activeSession!.exercises;
    expect(logs).toHaveLength(2);
    expect(typeof logs[1].id).toBe('string');
    expect(logs[1].id.length).toBeGreaterThan(0);
    expect(logs[1].id).not.toBe(logs[0].id);
  });

  it('v8 migration backfills ids on persisted logs that lack them', () => {
    // Simulate v7 persisted state: ExerciseLog with no `id` field.
    const v7State = {
      sessions: [
        {
          id: 'session-1',
          startTime: 1,
          endTime: 2,
          exercises: [
            { exercise: squat, sets: [logged(100, 5)] },
            { exercise: legPress, sets: [logged(200, 8)] },
          ],
        },
      ],
      activeSession: {
        id: 'session-2',
        startTime: 3,
        exercises: [{ exercise: squat, sets: [placeholder()] }],
      },
      program: useTrainingStore.getState().program,
      restTimerDuration: 120,
      trainingMaxes: null,
      loadingIncrement: 2.5,
      lastReadiness: null,
    };

    // Pull the migrate function out of the persist config and run it.
    const migrated = (useTrainingStore.persist.getOptions().migrate as
      | ((state: unknown, version: number) => unknown)
      | undefined)?.(v7State, 7) as typeof v7State;

    expect(migrated).toBeTruthy();
    expect(migrated.sessions[0].exercises.every((l: ExerciseLog) => typeof l.id === 'string' && l.id.length > 0)).toBe(true);
    expect(migrated.activeSession!.exercises.every((l: ExerciseLog) => typeof l.id === 'string' && l.id.length > 0)).toBe(true);

    const allIds = [
      ...migrated.sessions[0].exercises.map((l: ExerciseLog) => l.id),
      ...migrated.activeSession!.exercises.map((l: ExerciseLog) => l.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length); // all unique
  });
});

describe('reorderExercises', () => {
  function setupThree() {
    useTrainingStore.getState().startSession('Test', 'day-1', [
      { exercise: squat, sets: [placeholder()] },
      { exercise: legPress, sets: [placeholder()] },
      { exercise: squat, sets: [placeholder()] },
    ]);
    return useTrainingStore.getState().activeSession!.exercises.map((l) => l.id);
  }

  it('moves first to last', () => {
    const [idA, idB, idC] = setupThree();
    useTrainingStore.getState().reorderExercises(0, 2);
    const after = useTrainingStore.getState().activeSession!.exercises.map((l) => l.id);
    expect(after).toEqual([idB, idC, idA]);
  });

  it('moves last to first', () => {
    const [idA, idB, idC] = setupThree();
    useTrainingStore.getState().reorderExercises(2, 0);
    const after = useTrainingStore.getState().activeSession!.exercises.map((l) => l.id);
    expect(after).toEqual([idC, idA, idB]);
  });

  it('moves middle to adjacent', () => {
    const [idA, idB, idC] = setupThree();
    useTrainingStore.getState().reorderExercises(1, 2);
    const after = useTrainingStore.getState().activeSession!.exercises.map((l) => l.id);
    expect(after).toEqual([idA, idC, idB]);
  });

  it('is a no-op when from === to', () => {
    const before = setupThree();
    useTrainingStore.getState().reorderExercises(1, 1);
    const after = useTrainingStore.getState().activeSession!.exercises.map((l) => l.id);
    expect(after).toEqual(before);
  });

  it('is a no-op when either index is out of range', () => {
    const before = setupThree();
    useTrainingStore.getState().reorderExercises(-1, 2);
    expect(useTrainingStore.getState().activeSession!.exercises.map((l) => l.id)).toEqual(before);
    useTrainingStore.getState().reorderExercises(0, 99);
    expect(useTrainingStore.getState().activeSession!.exercises.map((l) => l.id)).toEqual(before);
  });

  it('is a no-op when there is no active session', () => {
    useTrainingStore.setState({ activeSession: null });
    useTrainingStore.getState().reorderExercises(0, 1);
    expect(useTrainingStore.getState().activeSession).toBeNull();
  });

  it('order persists through finishSession', () => {
    const [idA, idB, idC] = setupThree();
    // Mark all sets done so the logs aren't dropped by ADR-0005 normalisation.
    const exercises = useTrainingStore.getState().activeSession!.exercises;
    exercises.forEach((_, exIdx) => {
      useTrainingStore.getState().updateSet(exIdx, 0, {
        weight: 100, reps: 5, rpe: 8, completed: true, timestamp: Date.now(),
      });
    });
    useTrainingStore.getState().reorderExercises(0, 2);
    useTrainingStore.getState().finishSession();
    const saved = useTrainingStore.getState().sessions[0];
    expect(saved.exercises.map((l) => l.id)).toEqual([idB, idC, idA]);
  });
});

describe('session safety', () => {
  const start = () =>
    useTrainingStore.getState().startSession('Test', undefined, [{ exercise: squat, sets: [placeholder()] }]);

  it('startSession never replaces a session that is still open', () => {
    start();
    useTrainingStore.getState().updateSet(0, 0, logged(100, 5));
    useTrainingStore.getState().startSession('Other');
    expect(useTrainingStore.getState().activeSession!.exercises[0].sets[0].weight).toBe(100);
  });

  it('updateSet ignores a set that does not exist', () => {
    start();
    useTrainingStore.getState().updateSet(0, 2, { weight: 100 });
    expect(useTrainingStore.getState().activeSession!.exercises[0].sets).toHaveLength(1);
  });

  it('a session finished long after its last set ends at that set', () => {
    start();
    const lastSet = Date.now() - 5 * 60 * 60 * 1000;
    useTrainingStore.setState((s) => ({ activeSession: { ...s.activeSession!, startTime: lastSet - 1000 } }));
    useTrainingStore.getState().updateSet(0, 0, { ...logged(100, 5), timestamp: lastSet });
    useTrainingStore.getState().finishSession();
    expect(useTrainingStore.getState().sessions[0].endTime).toBe(lastSet);
  });
});

describe('v10 migration (sets ticked but stored as not completed)', () => {
  it('restores ticked sets and leaves untouched ones alone', () => {
    const added = 1_780_000_000_000;
    const set = (patch: Partial<SetLog>): SetLog => ({
      id: 'preset-1-0', weight: 100, reps: 5, rpe: 8, timestamp: added, completed: false, ...patch,
    });
    const sets = [
      set({}), // ticked
      set({ completed: true }), // saved with Log set
      set({ timestamp: 0 }), // filled in, never ticked
      set({ id: `set-${added}`, timestamp: added + 1 }), // added, never touched
      set({ id: `set-${added}`, timestamp: added + 60_000 }), // added, then ticked
      set({ rpe: 0 }), // no RPE: could not have been ticked
      null, // hole left by a deleted set
    ];
    const session = { id: 'session-1', startTime: 1, exercises: [{ id: 'l', exercise: squat, sets }] };
    const migrated = migrate({ sessions: [structuredClone(session)], activeSession: session }, 9);
    const expected = [true, true, false, false, true, false];
    expect(migrated.sessions[0].exercises[0].sets.map((s) => s.completed)).toEqual(expected);
    expect(migrated.activeSession!.exercises[0].sets.map((s) => s.completed)).toEqual(expected);
  });
});

describe('migration to v12', () => {
  const lastDay = canditoHybridProgram.blocks[2].weeks[1].days[4];
  const session = (id: string, startTime: number, programDayId: string) => ({ id: `session-${id}`, startTime, exercises: [], programDayId });
  const old = (cursor: [number, number, number], ...sessions: ReturnType<typeof session>[]) => {
    const program = structuredClone(canditoHybridProgram);
    program.blocks[0].weeks[0].days[0].name = 'Day 1 — Heavy Lower + Bench D1';
    [program.currentBlockIndex, program.currentWeekIndex, program.currentDayIndex] = cursor;
    return migrate({ ...useTrainingStore.getState(), program, sessions, programStartedAt: undefined }, 11);
  };

  it('brings the new workout names, and keeps the place in the program', () => {
    const { program, programStartedAt } = old([1, 0, 2]);
    expect(program.blocks[0].weeks[0].days[0].name).toBe('Day 1 — Heavy squat + deadlift + bench');
    expect([program.currentBlockIndex, program.currentWeekIndex, program.currentDayIndex]).toEqual([1, 0, 2]);
    expect(programStartedAt).toBeNull();
  });

  it('starts this round after the last test day, unless you are still on it', () => {
    const tested = session('t', 5000, lastDay.id);
    expect(old([0, 0, 2], session('n', 9000, 'ch-w1-d1'), tested).programStartedAt).toBe(5001);
    expect(old([2, 1, 4], tested).programStartedAt).toBeNull();
  });
});
