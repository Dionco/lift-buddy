import { expect, it } from 'vitest';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { EXERCISES } from '@/data/exerciseLibrary';
import { buildCalendar } from '@/lib/calendar';
import { planWeeks } from '@/lib/plan';
import { Exercise, Session } from '@/types/training';

const at = (date: string, hour = 0) => new Date(`${date}T00:00`).setHours(hour);
const session = (date: string, programDayId: string | undefined, ...logs: [Exercise, [weight: number, reps: number][]][]): Session => ({
  id: date, startTime: at(date, 18), programDayId, workoutName: 'Week 1 · Day 1 — Own work',
  exercises: logs.map(([exercise, sets], i) => ({
    id: `${date}-${i}`, exercise,
    sets: sets.map(([weight, reps], n) => ({ id: `${n}`, weight, reps, rpe: 8, timestamp: 1, completed: true })),
  })),
});
/** The program from Monday 28 December, seen on `now`, with the cursor on `day` of week 1. */
const calendar = (now: string, day: number, sessions: Session[] = [], trainingMaxes: { squat: number; bench: number; deadlift: number } | null = { squat: 170, bench: 115, deadlift: 200 }) => {
  const program = { ...canditoHybridProgram, currentDayIndex: day - 1 };
  const weeks = planWeeks({ program, sessions, programStartedAt: null, now: at(now) });
  return buildCalendar({ weeks, sessions, trainingMaxes, loadingIncrement: 2.5 });
};

it('puts variations with their main lift, and leaves accessories out', () => {
  const { day } = calendar('2026-12-28', 1);
  expect(day(at('2026-12-28'))).toMatchObject({
    state: 'planned', title: 'Heavy squat + deadlift + bench',
    lifts: { Squat: { load: '135', work: '4 × 6' }, 'Bench Press': { load: '92.5', work: '4 × 3' }, Deadlift: { load: '160', work: '2 × 6' } },
  });
  // Paused singles at 88% are heavier than the bench press at 65%.
  expect(day(at('2026-12-31')).lifts).toEqual({ 'Bench Press': { load: '100', work: '3 × 1' } });
});

it('has rest between workouts, and nothing after test day', () => {
  const { day, first, last } = calendar('2026-12-28', 1);
  expect([first, last]).toEqual([at('2026-12-28'), at('2027-02-06')]);
  expect(['2026-12-27', '2026-12-30', '2027-02-05', '2027-02-07'].map((d) => day(at(d)).state)).toEqual(['none', 'rest', 'rest', 'none']);
  expect(day(last)).toMatchObject({ isTestDay: true, lifts: { Squat: { load: '170', work: 'attempts' } } });
});

it('shows what was lifted on a day that is done', () => {
  const { squat, pausedBench, bench, deadlift, lateralRaise } = EXERCISES;
  const done = session('2026-12-28', 'ch-w1-d1',
    [squat, [[140, 6], [140, 6], [130, 6]]], [bench, [[80, 5]]], [pausedBench, [[100, 2], [100, 1]]], [deadlift, [[180, 0]]], [lateralRaise, [[10, 12]]]);
  expect(calendar('2026-12-28', 2, [done]).day(at('2026-12-28'))).toMatchObject({
    state: 'done', title: 'Own work', session: done, planned: { place: 'past' },
    lifts: { Squat: { load: '140', work: '2 × 6' }, 'Bench Press': { load: '100', work: '× 2' } },
  });
});

it('keeps today planned after a workout of your own', () => {
  const own = session('2026-12-28', undefined, [EXERCISES.lateralRaise, [[10, 12]]]);
  expect(calendar('2026-12-28', 1, [own]).day(at('2026-12-28')).state).toBe('planned');
  expect(calendar('2026-12-29', 1, [own]).day(at('2026-12-28'))).toMatchObject({ state: 'done', lifts: {}, planned: undefined });
});

it('gives percentages without training maxes', () => {
  expect(calendar('2026-12-28', 1, [], null).day(at('2026-12-29')).lifts).toEqual({ 'Bench Press': { load: '67%', work: '4 × 5' } });
});
