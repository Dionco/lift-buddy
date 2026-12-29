import { describe, expect, it } from 'vitest';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { heaviestSets, planWeeks } from '@/lib/plan';
import { Program, Session } from '@/types/training';

/** Program with the cursor on a week (1 to 6) and day (1 to 5). */
const at = (week: number, day: number): Program => ({
  ...canditoHybridProgram,
  currentBlockIndex: Math.floor((week - 1) / 2),
  currentWeekIndex: (week - 1) % 2,
  currentDayIndex: day - 1,
});
const time = (date: string) => new Date(`${date}T18:00`).getTime();
const did = (day: string, date: string): Session => ({ id: `${day} ${date}`, startTime: time(date), exercises: [], programDayId: `ch-${day}` });
const plan = (program: Program, now: string, sessions: Session[] = [], programStartedAt: number | null = null) =>
  planWeeks({ program, sessions, programStartedAt, now: time(now) });
/** "Tue 29", or null, for the days of a week. */
const dates = (weeks: ReturnType<typeof plan>, week: number) =>
  weeks[week - 1].days.map((d) => d.date && new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }));

describe('planWeeks', () => {
  it('follows the program: 2 days on, 1 off, 3 on, 1 off', () => {
    const weeks = plan(at(1, 1), '2026-12-28');
    expect(dates(weeks, 1)).toEqual(['Mon 28', 'Tue 29', 'Thu 31', 'Fri 1', 'Sat 2']);
    expect(dates(weeks, 2)).toEqual(['Mon 4', 'Tue 5', 'Thu 7', 'Fri 8', 'Sat 9']);
    expect(dates(weeks, 6)[4]).toBe('Sat 6');
  });

  it('keeps the day off after a workout, and never plans a second one today', () => {
    expect(dates(plan(at(3, 2), '2026-12-28', [did('w3-d1', '2026-12-28')]), 3)).toEqual(['Mon 28', 'Tue 29', 'Thu 31', 'Fri 1', 'Sat 2']);
    // Wednesday is a day off: day 3 is still planned for Thursday.
    expect(dates(plan(at(3, 3), '2026-12-30', [did('w3-d2', '2026-12-29')]), 3)).toEqual([null, 'Tue 29', 'Thu 31', 'Fri 1', 'Sat 2']);
  });

  it('moves everything along by as many days as you are later', () => {
    const sessions = [did('w3-d1', '2026-12-28')];
    expect(dates(plan(at(3, 2), '2026-12-30', sessions), 3)).toEqual(['Mon 28', 'Wed 30', 'Fri 1', 'Sat 2', 'Sun 3']);
    expect(dates(plan(at(3, 2), '2027-01-20', sessions), 3)).toEqual(['Mon 28', 'Wed 20', 'Fri 22', 'Sat 23', 'Sun 24']);
  });

  it('lets a planned rest day pass by itself', () => {
    const sessions = [did('w6-d3', '2027-01-21')];
    // On the rest day, a day after it, and when the lifter already moved on from it.
    expect(dates(plan(at(6, 4), '2027-01-22', sessions), 6).slice(3)).toEqual(['Fri 22', 'Sat 23']);
    expect(dates(plan(at(6, 4), '2027-01-24', sessions), 6).slice(3)).toEqual(['Fri 22', 'Sun 24']);
    expect(dates(plan(at(6, 5), '2027-01-21', sessions), 6).slice(4)).toEqual(['Sat 23']);
  });

  it('has a session only on days that were done in this round of the program', () => {
    const sessions = [did('w1-d3', '2026-12-31'), did('w1-d2', '2026-11-03'), did('w1-d1', '2026-11-02')];
    const done = (startedAt: number | null) => plan(at(1, 4), '2027-01-01', sessions, startedAt)[0].days.map((d) => !!d.session);
    expect(done(time('2026-12-28'))).toEqual([false, false, true, false, false]);
    expect(done(null)).toEqual([true, true, true, false, false]);
  });

  it('starts a new round after the day off that follows test day', () => {
    const tested = [did('w6-d5', '2027-01-23')];
    expect(dates(plan(at(1, 1), '2027-01-23', tested, time('2027-01-23') + 1), 1)[0]).toBe('Mon 25');
    expect(dates(plan(at(1, 1), '2027-01-30', tested, time('2027-01-23') + 1), 1)[0]).toBe('Sat 30');
  });

  it('counts whole days when the clocks change', () => {
    expect(dates(plan(at(1, 5), '2027-03-27'), 2)).toEqual(['Mon 29', 'Tue 30', 'Thu 1', 'Fri 2', 'Sat 3']);
  });

  it('knows that the tests of week 5 change week 6, until they are done', () => {
    const testWeeks = (week: number, day: number) => plan(at(week, day), '2026-12-28').map((w) => w.testWeek);
    expect(testWeeks(2, 1)).toEqual([null, null, null, null, null, 5]);
    expect(testWeeks(6, 1)).toEqual([null, null, null, null, null, null]);
  });

  it('says where each week is', () => {
    expect(plan(at(3, 2), '2026-12-28').map((w) => w.place)).toEqual(['past', 'past', 'now', 'later', 'later', 'later']);
  });
});

it('heaviestSets takes the main lifts and leaves out their variations', () => {
  const week = canditoHybridProgram.blocks[1].weeks[1]; // week 4: paused bench at 92%, squat triples up to 92%
  const { Squat, 'Bench Press': bench, Deadlift } = heaviestSets(week);
  expect([Squat, bench, Deadlift].map((p) => [p!.loadPercentage, p!.reps])).toEqual([[92, '3'], [97, '1'], [90, '2']]);
});
