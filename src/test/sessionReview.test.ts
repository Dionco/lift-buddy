import { describe, expect, it } from 'vitest';
import { canditoHybridProgram as program } from '@/data/canditoHybridProgram';
import { EXERCISES } from '@/data/exerciseLibrary';
import { findDayById } from '@/lib/programCursor';
import { reviewSession } from '@/lib/sessionReview';
import { dayLogs } from '@/lib/workoutPlan';
import { ExerciseLog, Session } from '@/types/training';

type Sets = [weight: number, reps: number, rpe: number][];

/** A Session of a Day as it is before saving: sets that weren't done are still in it, not completed. */
function review(dayId: string, done: Record<number, Sets>, change: (logs: ExerciseLog[]) => ExerciseLog[] = (l) => l) {
  const place = findDayById(program, dayId)!;
  const logs = dayLogs(place.day).map((log, i) => ({
    ...log,
    sets: Array.from({ length: Math.max(log.sets.length, done[i]?.length ?? 0) }, (_, k) => {
      const [weight, reps, rpe] = done[i]?.[k] ?? [0, 0, 0];
      return { id: `${i}-${k}`, weight, reps, rpe, timestamp: 1, completed: !!done[i]?.[k] };
    }),
  }));
  const session: Session = { id: 'now', startTime: 1, endTime: 2, programDayId: dayId, exercises: change(logs) };
  const result = reviewSession({
    session, sessions: [], program, place, trainingMaxes: { squat: 180, bench: 120, deadlift: 220 }, loadingIncrement: 2.5,
  });
  return { ...result, of: (name: string) => result.exercises.find((e) => e.exercise.name === name)! };
}
const times = (n: number, set: Sets[number]): Sets => Array.from({ length: n }, () => set);

describe('reviewSession', () => {
  it('shows what was skipped, not done, short and extra', () => {
    const r = review(
      'ch-w3-d1',
      { 0: [[155, 5, 9], [155, 3, 10]], 1: times(3, [192.5, 3, 9]) },
      (logs) => [...logs, { id: 'x', exercise: EXERCISES.inclineDbCurl, sets: [{ id: 'c', weight: 14, reps: 12, rpe: 8, timestamp: 1, completed: true }] }],
    );
    expect(r.verdict).toBe('1 exercise skipped, 1 set not done, 1 set short of the plan, 1 extra exercise');
    expect(r.of('Squat').sets.map((s) => (s.log ? (s.short ? 'short' : 'done') : 'open'))).toEqual(['done', 'short', 'open']);
    expect(r.of('Wide-Grip Bench')).toMatchObject({ skipped: true, next: null });
    expect(r.of('Incline DB Curl')).toMatchObject({ extra: true });
  });

  it('also shows an exercise that was taken out of the workout', () => {
    const r = review('ch-w3-d1', { 0: times(3, [155, 5, 9]), 1: times(3, [192.5, 3, 9]) }, (logs) => logs.slice(0, 2));
    expect(r.verdict).toBe('1 exercise skipped');
    expect(r.of('Wide-Grip Bench').sets).toHaveLength(4);
  });

  it('counts the back-off sets that the max-rep set asks for', () => {
    const rest = { 2: times(1, [175, 8, 10]), 3: times(4, [97.5, 3, 8]), 4: times(3, [32.5, 12, 9]) };
    expect(review('ch-w2-d1', { 0: [[145, 6, 10]], ...rest }).verdict).toBe('Every planned set done');
    expect(review('ch-w2-d1', { 0: [[145, 8, 10]], 1: times(5, [145, 3, 8]), ...rest }).verdict).toBe('3 sets not done');
  });

  it('says what to do next time', () => {
    const r = review('ch-w3-d5', {
      0: [[115, 1, 9]], 1: times(3, [95, 3, 8]), 2: times(3, [32.5, 10, 9]), 3: times(3, [35, 8, 9.5]), 4: times(3, [12, 11, 9]),
    });
    expect(r.of('Bench Press').next).toEqual({ text: '95 kg, 3 × 3', heavier: false });
    expect(r.of('DB Incline Bench').next).toEqual({ text: 'go heavier than 32.5 kg', heavier: true });
    expect(r.of('Skull Crushers').next?.text).toBe('do the same again');
    expect(r.of('DB Lateral Raise').next?.text).toBe('12 kg, aim for 12 reps');
  });

  it('gives no weight that still depends on a max-rep test or on the choice after a block', () => {
    expect(review('ch-w5-d5', { 0: [[115, 3, 10]] }).of('Bench Press').next?.text).toBe('2 × 2 at 93%');
    expect(review('ch-w2-d4', { 0: [[145, 8, 10]] }).of('Squat').next).toBeNull();
  });

  it('gives no estimated max for a set that is too easy', () => {
    const { lift } = review('ch-w3-d1', { 0: times(3, [100, 5, 6]) }).of('Squat');
    expect(lift).toMatchObject({ max: null, compare: null, isBest: false });
  });
});
