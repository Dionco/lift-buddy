import { describe, expect, it } from 'vitest';
import { backoffSets, buildSlots, dayExtras, dayLines, nextSet, planText, platesPerSide } from '@/lib/workoutPlan';
import { EXERCISES } from '@/data/exerciseLibrary';
import { Exercise, ExerciseLog, ProgramDay, Session, SetLog, SetPrescription, diffSessionAgainstDay } from '@/types/training';

let n = 0;
const set = (weight: number, reps: number, rpe: number, timestamp = 1): SetLog => ({ id: `s${n++}`, weight, reps, rpe, timestamp, completed: rpe > 0 });
const log = (exercise: Exercise, sets: SetLog[], planIndex?: number): ExerciseLog => ({ id: `l${n++}`, exercise, sets, planIndex });
const day = (...exercises: Array<[Exercise, SetPrescription]>): ProgramDay => ({
  id: 'd', name: 'D', exercises: exercises.map(([exercise, prescription]) => ({ exercise, prescription })),
});
const past = (...exercises: ExerciseLog[]): Session => ({ id: 'p', startTime: 0, endTime: 1, exercises });
const build = (logs: ExerciseLog[], d?: ProgramDay, sessions: Session[] = []) =>
  buildSlots({ logs, day: d, sessions, trainingMaxes: { squat: 180, bench: 120, deadlift: 220 }, loadingIncrement: 2.5 });

const { bench, squat, dbInclineBench, lateralRaise, dips } = EXERCISES;
const benchDay = day([bench, { sets: 1, reps: '1', loadPercentage: 92.5 }], [bench, { sets: 3, reps: '5', loadPercentage: 77.5 }]);

describe('planText', () => {
  it.each<[SetPrescription, string]>([
    [{ sets: 1, reps: '1', loadPercentage: 92.5 }, '1 single at 92.5%'],
    [{ sets: 3, reps: '1', loadPercentage: 88 }, '3 singles at 88%'],
    [{ sets: 3, reps: '5', loadPercentage: 77.5 }, '3 × 5 at 77.5%'],
    [{ sets: 3, reps: '10-12', rpeTarget: 9 }, '3 × 10–12 at RPE 9'],
    [{ sets: 3, reps: '4-6', loadPercentage: 87, rpeTarget: 9 }, '3 × 4–6 at 87%, RPE 9'],
    [{ sets: 1, reps: 'MR', loadPercentage: 80 }, 'Max reps at 80%'],
    [{ sets: 1, reps: '1', loadPercentage: 92, label: 'Opener' }, 'Opener, 1 single at 92%'],
    [{ sets: 2, reps: '12' }, '2 × 12'],
  ])('%o', (p, text) => expect(planText(p)).toBe(text));
});

describe('a day in the plan', () => {
  const maxes = { squat: 180, bench: 120, deadlift: 220 };
  const accessory: SetPrescription = { sets: 3, reps: '10', rpeTarget: 9 };
  const work = (...exercises: Array<[Exercise, SetPrescription]>) =>
    dayLines(day(...exercises), maxes, 2.5).map((l) => `${l.name} ${l.work}`);

  it('gives each barbell lift its heaviest set', () => {
    expect(work(
      [squat, { sets: 1, reps: 'MR', loadPercentage: 80 }],
      [squat, { sets: 5, reps: '3', loadPercentage: 80 }],
      [bench, { sets: 3, reps: '5', loadPercentage: 75 }],
      [bench, { sets: 1, reps: '1', loadPercentage: 90 }],
      [EXERCISES.closeGripBench, { sets: 4, reps: '5', loadPercentage: 70 }],
      [lateralRaise, accessory],
    )).toEqual(['Squat 145 kg, max reps', 'Bench press 107.5 kg × 1', 'Close-grip bench 4 × 5 at 85 kg']);
  });

  it('shows how far the attempts of a test day go', () => {
    expect(work(
      [squat, { sets: 1, reps: '1', loadPercentage: 92, label: 'Opener' }],
      [squat, { sets: 1, reps: '1', loadPercentage: 100, label: 'Third attempt' }],
    )).toEqual(['Squat up to 180 kg']);
  });

  it('gives percentages when there are no training maxes', () => {
    expect(dayLines(day([squat, { sets: 3, reps: '4-6', loadPercentage: 87 }]), null, 2.5)).toEqual([{ name: 'Squat', work: '3 × 4–6 at 87%' }]);
  });

  it('counts the rest of the day', () => {
    expect(dayExtras(day([squat, accessory]))).toBeNull();
    expect(dayExtras(day([squat, accessory], [lateralRaise, accessory]))).toBe('1 accessory');
    expect(dayExtras(day([dbInclineBench, accessory], [lateralRaise, accessory]))).toBe('2 accessories');
    expect(dayExtras(day())).toBe('Rest');
  });
});

it('backoffSets follows the program: 10, 8, 5 or none', () => {
  expect([12, 10, 9, 8, 7, 6, 0].map(backoffSets)).toEqual([10, 10, 8, 8, 5, 0, 0]);
});

it('platesPerSide loads a 20 kg bar, or gives up when it cannot', () => {
  expect(platesPerSide(95)).toEqual([25, 10, 2.5]);
  expect(platesPerSide(182.5)).toEqual([25, 25, 25, 5, 1.25]);
  expect(platesPerSide(20)).toBeNull();
  expect(platesPerSide(96)).toBeNull();
});

describe('buildSlots', () => {
  it('holds a heavy single against the last single, not the back-off fives', () => {
    const slots = build([log(bench, [set(0, 0, 0)], 0), log(bench, [set(0, 0, 0)], 1)], benchDay, [
      past(log(bench, [set(107.5, 1, 8)]), log(bench, [set(90, 5, 8), set(90, 5, 8.5)])),
    ]);
    expect(slots[0]).toMatchObject({ lastTime: 'Last time 107.5 kg × 1, RPE\u00a08', plan: '1 single at 92.5%' });
    expect(slots[0].sets[0]).toMatchObject({ weight: 110, reps: 1 });
    expect(slots[1].lastTime).toBe('Last time 90 kg × 5, RPE\u00a08');
    expect(slots[1].sets[0]).toMatchObject({ weight: 92.5, reps: 5 });
  });

  it('shows one estimated max per lift, on its best set, compared within the rep range', () => {
    const last = past(log(bench, [set(107.5, 1, 8)]));
    const slots = build([log(bench, [set(110, 1, 8)], 0), log(bench, [set(80, 5, 7)], 1)], benchDay, [last]);
    expect(slots[0].estimate).toEqual({ today: 116, last: 114 });
    expect(slots[1].estimate).toBeNull();
    // RPE 6 means "4 or more left", so it gives no estimate.
    expect(build([log(bench, [set(110, 1, 6)], 0)], benchDay)[0].estimate).toBeNull();
  });

  it('gives accessories, dumbbell variations included, a rep goal', () => {
    const d = day([dbInclineBench, { sets: 3, reps: '10-12', rpeTarget: 9 }], [lateralRaise, { sets: 3, reps: '12-15', rpeTarget: 9 }]);
    const sessions = [
      past(log(dbInclineBench, [1, 2, 3].map(() => set(25, 10, 8.5))), log(lateralRaise, [1, 2, 3].map(() => set(10, 15, 9)))),
    ];
    const logs = [0, 1].map((i) => log(d.exercises[i].exercise, [set(0, 0, 0)], i));
    const [incline, raise] = build(logs, d, sessions);
    expect(incline).toMatchObject({ lastTime: 'Last time 25 kg × 10, 10, 10', aim: 'Aim for 11.' });
    expect(incline.sets[0]).toMatchObject({ weight: 25, reps: 11 });
    expect(raise.aim).toBe('Go heavier.');
    expect(raise.sets[0]).toMatchObject({ weight: 10, reps: 12 });
    expect(build(logs, d)[0].aim).toBe('First time. Pick a weight that feels like RPE 9.');
    expect(build(logs, d)[0].sets[0].weight).toBeNull();
  });

  it('starts a body-weight exercise at 0 kg added', () => {
    const [slot] = build([log(dips, [set(0, 0, 0)])], undefined, [past(log(dips, [set(0, 12, 8), set(0, 10, 9)]))]);
    expect(slot.lastTime).toBe('Last time 12, 10 reps');
    expect(slot.sets[0]).toMatchObject({ weight: 0, reps: 12 });
  });
});

describe('nextSet', () => {
  const plan = (a: SetLog[], b: SetLog[]) => nextSet(build([log(squat, a), log(bench, b)]));
  it('stays with the exercise logged last, then moves on, then wraps', () => {
    expect(plan([set(0, 0, 0)], [set(80, 5, 8), set(0, 0, 0)])).toEqual({ slot: 1, set: 1 });
    expect(plan([set(100, 5, 8)], [set(0, 0, 0)])).toEqual({ slot: 1, set: 0 });
    expect(plan([set(0, 0, 0)], [set(80, 5, 8)])).toEqual({ slot: 0, set: 0 });
    expect(plan([set(100, 5, 8)], [set(80, 5, 8)])).toBeNull();
  });
});

it('diffSessionAgainstDay blames the skipped slot, not the next one with the same lift', () => {
  const session = past(log(bench, [set(92.5, 5, 8)], 1));
  const diff = diffSessionAgainstDay(session, benchDay);
  expect(diff.skipped).toEqual([benchDay.exercises[0]]);
  expect(diff.bonus).toEqual([]);
});

it('diffSessionAgainstDay counts a missed lift as missed reps', () => {
  const diff = diffSessionAgainstDay(past(log(bench, [set(110, 0, 10)], 0)), benchDay);
  expect(diff.missedReps).toHaveLength(1);
});
