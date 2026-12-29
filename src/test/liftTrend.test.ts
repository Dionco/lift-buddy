import { describe, expect, it } from 'vitest';
import { accessoryRows, liftTrend } from '@/lib/liftTrend';
import { testedMax } from '@/lib/canditoMultipliers';
import { countsForEstimate } from '@/lib/e1rm';
import { EXERCISES } from '@/data/exerciseLibrary';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { Exercise, Session, SetLog } from '@/types/training';

const DAY = 86_400_000;
const NOW = 100 * DAY;
let n = 0;
const set = (weight: number, reps: number, rpe: number): SetLog => ({ id: `s${n++}`, weight, reps, rpe, timestamp: 1, completed: true });
const ago = (days: number, exercise: Exercise, ...sets: SetLog[]): Session => ({
  id: `d${days}`, startTime: NOW - days * DAY, exercises: [{ id: `l${n++}`, exercise, sets }],
});
const { squat, dbInclineBench } = EXERCISES;

it('countsForEstimate leaves out RPE 6 and more than 10 reps', () => {
  expect([set(100, 5, 8), set(100, 10, 9)].every(countsForEstimate)).toBe(true);
  expect([set(100, 5, 6), set(100, 11, 9), set(0, 5, 8), { ...set(100, 5, 8), completed: false }].some(countsForEstimate)).toBe(false);
});

describe('liftTrend', () => {
  const sessions = [
    ago(40, squat, set(130, 5, 8)),
    ago(20, squat, set(140, 5, 8)),
    ago(14, squat, set(125, 8, 9)),
    ago(10, squat, set(142.5, 5, 8)),
    ago(2, squat, set(145, 5, 8)),
  ];

  it('compares only sets in the same rep range, inside the period', () => {
    const trend = liftTrend(sessions, squat.id, { weeks: 4, now: NOW })!;
    expect(trend.range).toBe('1-5');
    expect(trend.points.map((p) => p.set.weight)).toEqual([140, 142.5, 145]);
    expect(trend.change).toBeCloseTo(6, 1);
    expect(liftTrend(sessions, squat.id, { weeks: null, now: NOW })!.points).toHaveLength(4);
  });

  it('says nothing about a change with fewer than three points', () => {
    expect(liftTrend(sessions, squat.id, { weeks: 4, range: '6-10', now: NOW })!.change).toBeNull();
    expect(liftTrend([], squat.id, { weeks: 4, now: NOW })).toBeNull();
  });
});

describe('accessoryRows', () => {
  const row = (before: SetLog, latest: SetLog) =>
    accessoryRows([ago(9, dbInclineBench, before), ago(2, dbInclineBench, latest)], canditoHybridProgram, NOW)[0];

  it('counts more weight or more reps as progress', () => {
    expect(row(set(25, 9, 8), set(25, 10, 9))).toMatchObject({ verdict: '1 more rep', up: true });
    expect(row(set(25, 12, 9), set(27.5, 10, 9))).toMatchObject({ verdict: '2.5 kg heavier', up: true });
    expect(row(set(25, 10, 9), set(25, 10, 9))).toMatchObject({ verdict: 'No change', up: false });
  });
});

describe('testedMax', () => {
  // Week 5: one max-rep set per lift.
  const days = canditoHybridProgram.blocks.flatMap((b) => b.weeks).find((w) => w.weekNumber === 5)!.days;
  const day = days.find((d) => d.exercises.some((pe) => pe.exercise.name === 'Squat' && pe.prescription.reps === 'MR'))!;
  const planIndex = day.exercises.findIndex((pe) => pe.exercise.name === 'Squat' && pe.prescription.reps === 'MR');
  const test = (reps: number, days: number): Session => ({
    id: 't', startTime: NOW - days * DAY, programDayId: day.id,
    exercises: [{ id: 'l', exercise: squat, planIndex, sets: [set(170, reps, 10)] }],
  });
  const max = (session: Session) => testedMax([session], canditoHybridProgram, 'Squat', { now: NOW, loadingIncrement: 2.5 });

  it('multiplies by the table and rounds down to the weight step', () => {
    expect(max(test(3, 2))).toEqual({ weight: 170, reps: 3, max: 185 });
    expect(max(test(12, 2))!.max).toBe(207.5); // past the table: 7 reps
  });

  it('forgets a test after three weeks', () => {
    expect(max(test(3, 30))).toBeNull();
  });
});
