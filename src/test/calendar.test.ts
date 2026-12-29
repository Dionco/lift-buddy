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
  const { first, last, day: read } = buildCalendar({ weeks, sessions, today: at(now), trainingMaxes, loadingIncrement: 2.5 });
  return { first, last, day: (date: string) => read(at(date)) };
};

it('puts variations with their main lift, by name, and leaves accessories out', () => {
  const { day } = calendar('2026-12-28', 1);
  expect(day('2026-12-28').entries).toMatchObject([{
    state: 'planned', title: 'Heavy squat + deadlift + bench',
    lifts: {
      Squat: { load: '135', work: '4 × 6', variation: undefined },
      'Bench Press': { load: '92.5', work: '4 × 3', variation: { short: 'Wide', name: 'Wide-grip bench' } },
      Deadlift: { load: '160', work: '2 × 6' },
    },
  }]);
  // Paused singles at 88% are heavier than the bench press at 65%.
  expect(day('2026-12-31').entries[0].lifts).toEqual({
    'Bench Press': { load: '100', work: '3 × 1', variation: { short: 'Paused', name: 'Paused bench' }, isTest: false },
  });
});

it('has rest between workouts that are still to come, and says nothing about the past', () => {
  const { day, first, last } = calendar('2026-12-28', 1);
  expect([first, last]).toEqual([at('2026-12-28'), at('2027-02-06')]);
  expect(['2026-12-27', '2026-12-30', '2027-02-05', '2027-02-07'].map((d) => day(d).isRest)).toEqual([false, true, true, false]);
  const later = calendar('2027-01-04', 3, [session('2026-12-28', 'ch-w1-d1'), session('2026-12-29', 'ch-w1-d2')]);
  expect(later.day('2027-01-02')).toEqual({ date: at('2027-01-02'), entries: [], isRest: false });
});

it('marks the max-rep tests and the attempts on test day, and no other max-rep sets', () => {
  const { day } = calendar('2026-12-28', 1);
  const tested = (date: string) => Object.entries(day(date).entries[0].lifts).filter(([, w]) => w.isTest).map(([lift, w]) => `${lift} ${w.work}`);
  expect(tested('2027-01-04')).toEqual([]);
  expect(day('2027-01-04').entries[0].lifts.Squat!.work).toBe('max reps');
  expect(tested('2027-01-25')).toEqual(['Squat max-rep test']);
  expect(tested('2027-02-06')).toEqual(['Squat attempts', 'Bench Press attempts', 'Deadlift attempts']);
  expect(day('2027-02-06').entries[0].isTestDay).toBe(true);
});

it('shows what was lifted on a day that is done', () => {
  const { squat, pausedBench, bench, deadlift, lateralRaise } = EXERCISES;
  const done = session('2026-12-28', 'ch-w1-d1',
    [squat, [[140, 6], [140, 6], [130, 6]]], [bench, [[80, 5]]], [pausedBench, [[100, 2], [100, 1]]], [deadlift, [[180, 0]]], [lateralRaise, [[10, 12]]]);
  const { entries } = calendar('2026-12-28', 2, [done]).day('2026-12-28');
  expect(entries).toMatchObject([{ state: 'done', title: 'Own work', session: done, planned: { place: 'past' } }]);
  expect(entries[0].lifts).toEqual({
    Squat: { load: '140', work: '2 × 6', variation: undefined, isTest: false },
    'Bench Press': { load: '100', work: '× 2', variation: { short: 'Paused', name: 'Paused bench' }, isTest: false },
  });
});

it('keeps a workout of your own and the planned one apart', () => {
  const own = session('2026-12-28', undefined, [EXERCISES.lateralRaise, [[10, 12]]]);
  expect(calendar('2026-12-28', 1, [own]).day('2026-12-28').entries).toMatchObject([
    { state: 'done', session: own, planned: undefined, lifts: {} },
    { state: 'planned', title: 'Heavy squat + deadlift + bench' },
  ]);
  expect(calendar('2026-12-29', 1, [own]).day('2026-12-28').entries).toHaveLength(1);
});

it('gives percentages without training maxes', () => {
  expect(calendar('2026-12-28', 1, [], null).day('2026-12-29').entries[0].lifts['Bench Press']).toMatchObject({ load: '67%', work: '4 × 5' });
});
