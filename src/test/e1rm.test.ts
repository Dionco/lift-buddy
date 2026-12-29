import { describe, it, expect } from 'vitest';
import { e1rm, topSet, topSetE1rm, lastTopSet, recentTopSetE1RMs } from '@/lib/e1rm';
import { Exercise, Session, SetLog } from '@/types/training';

const squat: Exercise = {
  id: 'sq',
  name: 'Squat',
  primaryMuscles: ['Quads', 'Glutes'],
  isMainLift: true,
};

const bench: Exercise = {
  id: 'bp',
  name: 'Bench Press',
  primaryMuscles: ['Chest', 'Front Delts', 'Triceps'],
  isMainLift: true,
};

function set(weight: number, reps: number, rpe: number, completed = true): SetLog {
  return { id: `s-${weight}-${reps}-${rpe}`, weight, reps, rpe, timestamp: 0, completed };
}

function session(startTime: number, exercise: Exercise, sets: SetLog[]): Session {
  return {
    id: `sess-${startTime}`,
    startTime,
    exercises: [{ exercise, sets }],
  };
}

describe('e1rm', () => {
  it('matches the CONTEXT.md formula for a sub-maximal set', () => {
    // 100 / (1.0278 - 0.0278 × (5 + (10 - 8))) = 100 / (1.0278 - 0.0278 × 7)
    expect(e1rm(100, 5, 8)).toBeCloseTo(100 / (1.0278 - 0.0278 * 7), 6);
  });

  it('returns the weight itself at a true 1RM (effective reps ≤ 0)', () => {
    expect(e1rm(200, 1, 10)).toBe(200);
  });

  it('same weight × reps at lower RPE implies a higher max (more reps in reserve)', () => {
    expect(e1rm(100, 5, 7)).toBeGreaterThan(e1rm(100, 5, 9));
  });
});

describe('topSet', () => {
  it('returns null when no completed sets', () => {
    expect(topSet([])).toBeNull();
    expect(topSet([set(0, 0, 7, false)])).toBeNull();
  });

  it('skips warmups with weight or reps of 0', () => {
    expect(topSet([set(0, 5, 7), set(100, 0, 7)])).toBeNull();
  });

  it('skips sets with rpe=0 (the unset sentinel from ADR-0006)', () => {
    // A SetLog whose RPE was never picked must not enter the top-set
    // comparison — the e1RM formula degenerates and the Fatigue Signal would
    // be contaminated by fabricated effort.
    expect(topSet([set(100, 5, 0, true)])).toBeNull();
    // But a valid RPE alongside an rpe=0 set is still found.
    const valid = set(100, 5, 8, true);
    expect(topSet([set(100, 5, 0, true), valid])).toBe(valid);
  });

  it('selects the set with the highest e1RM, not the highest weight', () => {
    const heavyLowEffort = set(150, 3, 7); // RPE 7 → 3 RIR
    const lightHighEffort = set(100, 5, 10); // RPE 10 → 0 RIR
    const top = topSet([heavyLowEffort, lightHighEffort]);
    // 150 / (1.0278 - 0.0278 * (3 + 3)) ≈ 169.5
    // 100 / (1.0278 - 0.0278 * (5 + 0)) ≈ 113.4
    expect(top).toBe(heavyLowEffort);
  });
});

describe('topSetE1rm', () => {
  it('returns 0 when there is no completed set', () => {
    expect(topSetE1rm([])).toBe(0);
    expect(topSetE1rm([set(0, 5, 7), set(100, 0, 7)])).toBe(0);
  });

  it('returns the e1RM of the top set', () => {
    const sets = [set(150, 3, 7), set(100, 5, 10)];
    expect(topSetE1rm(sets)).toBeCloseTo(e1rm(150, 3, 7), 6);
  });
});

describe('lastTopSet', () => {
  it('returns null when the exercise has never been completed', () => {
    const sessions: Session[] = [session(1000, bench, [set(80, 5, 8)])];
    expect(lastTopSet(sessions, squat.id)).toBeNull();
  });

  it('returns the top set from the newest matching session', () => {
    const newer = set(120, 3, 8);
    const older = set(110, 5, 9);
    const sessions: Session[] = [
      session(2000, squat, [newer]),
      session(1000, squat, [older]),
    ];
    expect(lastTopSet(sessions, squat.id)).toBe(newer);
  });

  it('skips sessions where the exercise has only warmup/incomplete sets', () => {
    const real = set(100, 5, 8);
    const sessions: Session[] = [
      session(2000, squat, [set(60, 5, 6, false)]),
      session(1000, squat, [real]),
    ];
    expect(lastTopSet(sessions, squat.id)).toBe(real);
  });
});

describe('recentTopSetE1RMs', () => {
  it('returns empty when exercise was never performed', () => {
    expect(recentTopSetE1RMs([], 'sq', 3)).toEqual([]);
  });

  it('caps at the requested limit, newest first', () => {
    const sessions: Session[] = [
      session(3000, squat, [set(120, 3, 8)]),
      session(2000, squat, [set(115, 3, 8)]),
      session(1000, squat, [set(110, 3, 8)]),
      session(500, squat, [set(105, 3, 8)]),
    ];
    const out = recentTopSetE1RMs(sessions, squat.id, 3);
    expect(out).toHaveLength(3);
    expect(out[0]).toBeGreaterThan(out[1]);
    expect(out[1]).toBeGreaterThan(out[2]);
    // Verify the actual e1RM of the newest sample
    expect(out[0]).toBeCloseTo(e1rm(120, 3, 8), 4);
  });
});

describe('an exercise that fills several slots in one session', () => {
  const s = (weight: number, reps: number): SetLog => ({
    id: `${weight}x${reps}`, weight, reps, rpe: 8, timestamp: 0, completed: true,
  });
  const twoSlots = {
    id: 'two', startTime: 0,
    exercises: [
      { id: 'l1', exercise: { id: 'bench', name: 'Bench Press' }, sets: [s(90, 5)] },
      { id: 'l2', exercise: { id: 'bench', name: 'Bench Press' }, sets: [s(110, 1)] },
    ],
  } as unknown as Session;

  it('finds the top set in any slot', () => {
    expect(lastTopSet([twoSlots], 'bench')?.weight).toBe(110);
    expect(recentTopSetE1RMs([twoSlots], 'bench', 5)[0]).toBeCloseTo(e1rm(110, 1, 8), 5);
  });
});
