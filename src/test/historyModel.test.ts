import { describe, expect, it } from 'vitest';
import { buildHistoryModel } from '@/lib/historyModel';
import { EXERCISES } from '@/data/exerciseLibrary';
import { Exercise, Session, SetLog } from '@/types/training';

const DAY = 86_400_000;
const set = (weight: number, reps: number, rpe: number): SetLog => ({
  id: `${weight}-${reps}-${rpe}-${Math.random()}`,
  weight, reps, rpe, timestamp: 0, completed: true,
});
const session = (id: string, day: number, logs: [Exercise, SetLog[]][]): Session => ({
  id,
  startTime: day * DAY,
  endTime: day * DAY + 3_600_000,
  exercises: logs.map(([exercise, sets], i) => ({ id: `${id}-${i}`, exercise, sets })),
} as Session);

describe('buildHistoryModel', () => {
  it('compares a lift with the previous session, not with its own back-off sets', () => {
    const model = buildHistoryModel([
      session('a', 1, [[EXERCISES.squat, [set(145, 8, 7.5)]], [EXERCISES.squat, [set(145, 3, 7.5)]]]),
      session('b', 5, [[EXERCISES.squat, [set(147.5, 8, 7.5)]], [EXERCISES.squat, [set(147.5, 3, 7.5)]]]),
    ]);
    expect(model.get('b')!.deltas.Squat).toBeCloseTo(3.4, 1);
    expect(model.get('b')!.prs).toEqual(['Squat']);
  });

  it('lists a lift once per session, with the best set as its top set', () => {
    const model = buildHistoryModel([
      session('a', 1, [[EXERCISES.bench, [set(90, 5, 8)]], [EXERCISES.bench, [set(110, 1, 8)]]]),
    ]);
    const lifts = model.get('a')!.mainLifts;
    expect(lifts).toHaveLength(1);
    expect(lifts[0].top.weight).toBe(110);
  });

  it('does not call a session fatigued because its back-off sets are lighter', () => {
    const model = buildHistoryModel([
      session('a', 1, [[EXERCISES.squat, [set(140, 5, 8)]]]),
      session('b', 5, [[EXERCISES.squat, [set(150, 5, 9)]], [EXERCISES.squat, [set(120, 5, 9)]]]),
    ]);
    expect(model.get('b')!.fatigued).toBe(false);
  });
});
