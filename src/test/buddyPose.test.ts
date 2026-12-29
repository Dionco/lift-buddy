import { describe, expect, it } from 'vitest';
import { trainPose, workoutPose } from '@/lib/buddyPose';
import { EXERCISES } from '@/data/exerciseLibrary';
import { Session } from '@/types/training';

const NOW = new Date(2026, 11, 29, 18, 0).getTime();
const MIN = 60_000;

/** A workout with one set per entry: reps, and how long ago it was logged (null: not done yet). */
const workout = (...sets: [reps: number, ago: number | null][]): Session => ({
  id: 'now',
  startTime: NOW - 60 * MIN,
  exercises: [{
    id: 'log',
    exercise: EXERCISES.squat,
    sets: sets.map(([reps, ago], i) => ({
      id: `${i}`, weight: 100, reps, rpe: 8, completed: ago !== null, timestamp: ago === null ? 0 : NOW - ago,
    })),
  }],
});

describe('trainPose', () => {
  const ended = (endTime: number): Session => ({ id: 's', startTime: endTime - 60 * MIN, endTime, exercises: [] });

  it('sleeps on a rest day and after a session today, until midnight', () => {
    expect(trainPose([], false, NOW)).toBe('idle');
    expect(trainPose([], true, NOW)).toBe('off');
    expect(trainPose([ended(NOW - MIN)], false, NOW)).toBe('off');
    expect(trainPose([ended(NOW - MIN)], false, NOW + 7 * 60 * MIN)).toBe('idle');
  });

  it('looks the same after one day away as after a month', () => {
    for (const days of [1, 30]) expect(trainPose([ended(NOW - days * 24 * 60 * MIN)], false, NOW)).toBe('idle');
  });
});

describe('workoutPose', () => {
  const upTo3 = (ago: number) => NOW - ago + 3 * MIN; // a rest of three minutes after a set

  it('waits when there is no rest', () => {
    expect(workoutPose(workout([5, MIN]), null, NOW)).toEqual({ pose: 'idle' });
  });

  it('nods after a set, then shows how much of the rest has passed', () => {
    expect(workoutPose(workout([5, 500]), upTo3(500), NOW).pose).toBe('done');
    expect(workoutPose(workout([5, 10 * MIN], [5, 1.5 * MIN], [5, null]), upTo3(1.5 * MIN), NOW)).toEqual({ pose: 'rest', progress: 0.5 });
  });

  it('stays close for the one rest after a missed lift', () => {
    expect(workoutPose(workout([0, 500]), upTo3(500), NOW).pose).toBe('hard');
    expect(workoutPose(workout([0, 5 * MIN], [3, MIN]), upTo3(MIN), NOW).pose).toBe('rest');
  });

  it('gets up when the rest is over, and stops waiting after ten minutes', () => {
    expect(workoutPose(workout([5, 3 * MIN]), NOW, NOW)).toEqual({ pose: 'go' });
    expect(workoutPose(workout([5, 12 * MIN]), NOW - 9 * MIN, NOW)).toEqual({ pose: 'go' });
    expect(workoutPose(workout([5, 13 * MIN]), NOW - 10 * MIN, NOW)).toEqual({ pose: 'idle' });
  });

  it('goes on with the rest when the set before it is cleared', () => {
    const session = workout([0, 6 * MIN], [0, MIN]);
    session.exercises[0].sets[1].completed = false;
    expect(workoutPose(session, upTo3(MIN), NOW)).toEqual({ pose: 'rest', progress: 1 / 3 });
  });

  it('pays no attention to readiness (ADR-0002)', () => {
    const flat = { ...workout([5, MIN]), readiness: { sleep: 3, energy: 1, soreness: 5 } } as Session;
    expect(workoutPose(flat, upTo3(MIN), NOW)).toEqual(workoutPose(workout([5, MIN]), upTo3(MIN), NOW));
    expect(trainPose([{ ...flat, endTime: 1 }], false, NOW)).toBe('idle');
  });
});
