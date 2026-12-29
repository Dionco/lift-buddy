import { MAIN_LIFTS, MainLift, Program, ProgramDay, ProgramWeek, Session, SetPrescription } from '@/types/training';
import { dayStart } from '@/lib/sameCalendarDay';

/**
 * The program as a plan with dates. The dates are worked out every time and never
 * stored: from the cursor on, each Day comes after the one before it, with the
 * program's own days off in between. Train a day later and the rest moves along;
 * nothing is ever late or missed (ADR-0016).
 */

export interface PlannedDay {
  day: ProgramDay;
  week: ProgramWeek;
  blockIndex: number;
  weekIndex: number;
  dayIndex: number;
  /** Against the cursor: before it, on it or after it. */
  place: 'past' | 'next' | 'later';
  /** What the lifter logged for a past Day in this round of the program. Absent when they skipped it. */
  session?: Session;
  /** Midnight of the day it was done or is planned for. Null for a past Day without a Session. */
  date: number | null;
}

export interface PlannedWeek {
  week: ProgramWeek;
  place: 'past' | 'now' | 'later';
  days: PlannedDay[];
  /** Number of the week whose max-rep tests, still to come, change the weights of this one. */
  testWeek: number | null;
}

interface PlanInput {
  program: Program;
  sessions: Session[];
  programStartedAt: number | null;
  now: number;
}

/** In steps of a calendar day, so it also holds when the clocks change. */
function addDays(date: number, days: number): number {
  const d = new Date(date);
  return d.setDate(d.getDate() + days);
}

const isRest = (day: ProgramDay) => day.exercises.length === 0;

/** A max-rep set that gives a new Training Max, by the same rule as `testedMax`. */
const isMaxTest = (p: SetPrescription) => p.reps === 'MR' && (p.loadPercentage ?? 0) >= 90;

export function planWeeks({ program, sessions, programStartedAt, now }: PlanInput): PlannedWeek[] {
  const today = dayStart(now);
  const flat = program.blocks.flatMap((block, blockIndex) =>
    block.weeks.flatMap((week, weekIndex) => week.days.map((day, dayIndex) => ({ day, week, blockIndex, weekIndex, dayIndex }))),
  );
  const cursor = flat.findIndex(
    (d) =>
      d.blockIndex === program.currentBlockIndex &&
      d.weekIndex === program.currentWeekIndex &&
      d.dayIndex === program.currentDayIndex,
  );
  // Newest first, so a Day that was done twice shows the last time.
  const programmed = sessions
    .filter((s) => flat.some((d) => d.day.id === s.programDayId))
    .sort((a, b) => b.startTime - a.startTime);
  const round = programmed.filter((s) => s.startTime >= (programStartedAt ?? 0));

  /** Days from the Day before `i` to `i`: one, plus the days off. Before the first Day comes
   *  the last one of the round before. */
  const step = (i: number) => 1 + (flat[(i - 1 + flat.length) % flat.length].day.restDaysAfter ?? 0);

  // The cursor's Day follows the last Session, past any planned rest day in between.
  let toCursor = cursor === -1 ? 0 : step(cursor);
  for (let i = cursor - 1; i >= 0 && isRest(flat[i].day); i--) toCursor += step(i);

  let date = 0;
  const planned = flat.map((d, i): PlannedDay => {
    if (i < cursor || cursor === -1) {
      const session = round.find((s) => s.programDayId === d.day.id);
      return { ...d, place: 'past', session, date: session ? dayStart(session.startTime) : null };
    }
    if (i > cursor) date = addDays(date, step(i));
    else date = programmed.length > 0 ? addDays(dayStart(programmed[0].startTime), toCursor) : today;
    // A workout can't be in the past, but a rest day can: it is over by itself.
    if (!isRest(d.day)) date = Math.max(date, today);
    return { ...d, place: i === cursor ? 'next' : 'later', date };
  });

  let testWeek: number | null = null;
  return program.blocks
    .flatMap((block) => block.weeks)
    .map((week) => {
      const days = planned.filter((d) => d.week === week);
      const result: PlannedWeek = {
        week,
        days,
        place: days.some((d) => d.place === 'next') ? 'now' : days[0]?.place === 'later' ? 'later' : 'past',
        testWeek,
      };
      const testsAhead = days.some(
        (d) => d.place !== 'past' && d.day.exercises.some((pe) => isMaxTest(pe.prescription)),
      );
      if (testsAhead) testWeek = week.weekNumber;
      return result;
    });
}

/** The heaviest planned set of each main lift in a week. Variations are lifts of their own. */
export function heaviestSets(week: ProgramWeek): Partial<Record<MainLift, SetPrescription>> {
  const heaviest: Partial<Record<MainLift, SetPrescription>> = {};
  for (const { exercise, prescription } of week.days.flatMap((d) => d.exercises)) {
    const lift = MAIN_LIFTS.find((name) => exercise.isMainLift && exercise.name === name);
    if (lift && (prescription.loadPercentage ?? 0) > (heaviest[lift]?.loadPercentage ?? 0)) heaviest[lift] = prescription;
  }
  return heaviest;
}
