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
  return { names: result.map((e) => e.exercise.name), of: (name: string) => result.find((e) => e.exercise.name === name)! };
}
const times = (n: number, set: Sets[number]): Sets => Array.from({ length: n }, () => set);

describe('reviewSession', () => {
  it('shows what was skipped, not done, short and extra', () => {
    const r = review(
      'ch-w3-d1',
      { 0: [[155, 5, 9], [150, 3, 10]], 1: times(3, [192.5, 3, 9]) },
      (logs) => [...logs, { id: 'x', exercise: EXERCISES.inclineDbCurl, sets: [{ id: 'c', weight: 14, reps: 12, rpe: 8, timestamp: 1, completed: true }] }],
    );
    expect(r.of('Squat')).toMatchObject({ sets: ['155 kg × 5', '150 kg × 3'], different: '1 set not done, 1 set short' });
    expect(r.of('Deadlift')).toMatchObject({ sets: ['192.5 kg × 3, 3, 3'], different: null });
    expect(r.of('Wide-Grip Bench')).toMatchObject({ sets: ['4 × 3'], different: 'Skipped', lift: null });
    expect(r.of('Incline DB Curl').different).toBe('Extra');
  });

  it('also shows an exercise that was taken out of the workout', () => {
    const r = review('ch-w3-d1', { 0: times(3, [155, 5, 9]), 1: times(3, [192.5, 3, 9]) }, (logs) => logs.slice(0, 2));
    expect(r.names).toEqual(['Squat', 'Deadlift', 'Wide-Grip Bench']);
    expect(r.of('Wide-Grip Bench').different).toBe('Skipped');
  });

  it('counts the back-off sets that the max-rep set asks for', () => {
    expect(review('ch-w2-d1', { 0: [[145, 6, 10]] }).of('Squat').different).toBeNull();
    expect(review('ch-w2-d1', { 0: [[145, 8, 10]], 1: times(5, [145, 3, 8]) }).of('Squat').different).toBe('3 sets not done');
  });

  it('says a missed attempt was missed', () => {
    const r = review('ch-w6-d5', { 6: [[205, 1, 8]], 7: [[215, 1, 9.5]], 8: [[222.5, 0, 10]] });
    expect(r.of('Deadlift').sets).toEqual(['205 kg × 1', '215 kg × 1', '222.5 kg missed']);
    expect(r.of('Deadlift').different).toBeNull();
  });

  it('says when an accessory has earned more weight', () => {
    const r = review('ch-w3-d5', { 0: [[115, 1, 9]], 1: times(3, [95, 3, 8]), 2: times(3, [32.5, 10, 9]), 4: times(3, [12, 11, 9]) });
    expect(r.of('DB Incline Bench').readyForMore).toBe(true);
    expect(r.of('DB Lateral Raise').readyForMore).toBe(false);
    expect(r.of('Bench Press').readyForMore).toBe(false);
  });

  it('gives no estimated max for a set that is too easy', () => {
    const { lift } = review('ch-w3-d1', { 0: times(3, [100, 5, 6]) }).of('Squat');
    expect(lift).toMatchObject({ max: null, compare: null, isBest: false });
  });
});
