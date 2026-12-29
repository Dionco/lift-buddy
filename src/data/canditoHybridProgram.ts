import { Program, ProgramBlock, ProgramDay, ProgramExercise } from '@/types/training';
import { EXERCISES } from './exerciseLibrary';

/**
 * Candito-Hybrid 6-week powerlifting block.
 *
 * Squat & Deadlift programming follows the Candito 6-Week template
 * (`docs/candito_program_explained.md`): hypertrophy → MR10 → linear max OT →
 * heavy acclimation → rep-max test → taper + test.
 *
 * Bench programming follows the 4-day bench specialization from
 * `docs/bench_press_programming_summary.md`:
 *   Day 1 (Mon)  — Wide-grip heavy triples 80-90% + DB bench volume
 *   Day 2 (Tue)  — Close-grip volume 65-75% + triceps & shoulder accessories
 *   Day 3 (Thu)  — 2ct pause singles 88-92% + comp bench volume 60-75%
 *   Day 4 (Sat)  — Progressive heavy comp single 90-97% + bodybuilding accessories
 *
 * All `loadPercentage` values are % of the lifter's user-entered 1RM for the
 * exercise's main-lift basis. RPE-only entries (rpeTarget without
 * loadPercentage) are autoregulated — the lifter picks the load.
 *
 * Schedule: 5 days a week, 2 on, 1 off, 3 on, 1 off (`restDaysAfter`). Started on a
 * Monday that is Mon · Tue · Thu · Fri · Sat.
 */

const pe = (
  exercise: ProgramExercise['exercise'],
  prescription: ProgramExercise['prescription'],
): ProgramExercise => ({ exercise, prescription });

// ─── WEEK 1 ─ Hypertrophy (moderate) ─────────────────────────────────────
const w1: ProgramDay[] = [
  {
    id: 'ch-w1-d1', name: 'Day 1 — Heavy squat + deadlift + bench',
    exercises: [
      pe(EXERCISES.squat,         { sets: 4, reps: '6', loadPercentage: 80 }),
      pe(EXERCISES.deadlift,      { sets: 2, reps: '6', loadPercentage: 80 }),
      pe(EXERCISES.wideGripBench, { sets: 4, reps: '3', loadPercentage: 80 }),
      pe(EXERCISES.dbBench,       { sets: 3, reps: '10-15', rpeTarget: 9, notes: 'Take the last set to RPE 10.' }),
    ],
  },
  {
    id: 'ch-w1-d2', name: 'Day 2 — Close-grip bench', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.closeGripBench, { sets: 4, reps: '5', loadPercentage: 67 }),
      pe(EXERCISES.ohcTricepsExt,  { sets: 3, reps: '8-12', rpeTarget: 9, notes: 'Sets 1 and 2 at RPE 8 to 9. Take set 3 to failure.' }),
      pe(EXERCISES.dbSeatedOhp,    { sets: 3, reps: '8-12', rpeTarget: 9, notes: 'Sets 1 and 2 at RPE 8 to 9. Take set 3 to failure.' }),
    ],
  },
  {
    id: 'ch-w1-d3', name: 'Day 3 — Paused bench + bench volume',
    exercises: [
      pe(EXERCISES.pausedBench, { sets: 3, reps: '1',  loadPercentage: 88, notes: 'Pause for 2 counts on your chest. Work on technique, not on weight.' }),
      pe(EXERCISES.bench,       { sets: 4, reps: '6',  loadPercentage: 65 }),
    ],
  },
  {
    id: 'ch-w1-d4', name: 'Day 4 — Lighter squat + paused deadlift',
    exercises: [
      pe(EXERCISES.squat,         { sets: 4, reps: '8', loadPercentage: 71 }),
      pe(EXERCISES.pausedDeadlift,{ sets: 3, reps: '6', loadPercentage: 65 }),
    ],
  },
  {
    id: 'ch-w1-d5', name: 'Day 5 — Heavy bench single + accessories', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.bench,           { sets: 1, reps: '1', loadPercentage: 90, notes: 'Leave 2 or 3 reps in the tank. Week 1 is for getting used to heavy weight.' }),
      pe(EXERCISES.bench,           { sets: 3, reps: '5', loadPercentage: 75, notes: 'Back-off sets after the heavy single.' }),
      pe(EXERCISES.dbInclineBench,  { sets: 3, reps: '10-12', rpeTarget: 9 }),
      pe(EXERCISES.skullCrushers,   { sets: 3, reps: '8-12', rpeTarget: 9 }),
      pe(EXERCISES.lateralRaise,    { sets: 3, reps: '12-15', rpeTarget: 9 }),
    ],
  },
];

// ─── WEEK 2 ─ Hypertrophy (higher — MR10 + back-off) ─────────────────────
// The number of back-off sets follows from the max-rep set: see `backoffSets`
// in src/lib/workoutPlan.ts.
const MR_BACKOFF_NOTE = 'Stop at RPE 10. Your reps decide how many back-off sets you do.';
const BACKOFF_NOTE = 'The max-rep set decides how many. Rest 60 seconds between them.';
const w2: ProgramDay[] = [
  {
    id: 'ch-w2-d1', name: 'Day 1 — Max-rep squat + max-rep deadlift',
    exercises: [
      pe(EXERCISES.squat,         { sets: 1, reps: 'MR', loadPercentage: 80, notes: MR_BACKOFF_NOTE }),
      pe(EXERCISES.squat,         { sets: 5, reps: '3',  loadPercentage: 80, setsFromMaxReps: true, restSeconds: 60, notes: BACKOFF_NOTE }),
      pe(EXERCISES.deadlift,      { sets: 1, reps: 'MR', loadPercentage: 80, notes: 'Stop at RPE 10. No back-off sets.' }),
      pe(EXERCISES.wideGripBench, { sets: 4, reps: '3',  loadPercentage: 82.5 }),
      pe(EXERCISES.dbBench,       { sets: 3, reps: '10-12', rpeTarget: 9 }),
    ],
  },
  {
    id: 'ch-w2-d2', name: 'Day 2 — Close-grip bench', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.closeGripBench, { sets: 4, reps: '5', loadPercentage: 70 }),
      pe(EXERCISES.ohcTricepsExt,  { sets: 3, reps: '8-12', rpeTarget: 9, notes: 'Sets 1 and 2 at RPE 8 to 9. Take set 3 to failure.' }),
      pe(EXERCISES.dbSeatedOhp,    { sets: 3, reps: '8-12', rpeTarget: 9, notes: 'Sets 1 and 2 at RPE 8 to 9. Take set 3 to failure.' }),
    ],
  },
  {
    id: 'ch-w2-d3', name: 'Day 3 — Paused bench + bench volume',
    exercises: [
      pe(EXERCISES.pausedBench, { sets: 3, reps: '1', loadPercentage: 90 }),
      pe(EXERCISES.bench,       { sets: 4, reps: '6', loadPercentage: 67.5 }),
    ],
  },
  {
    id: 'ch-w2-d4', name: 'Day 4 — Max-rep squat + paused deadlift',
    exercises: [
      pe(EXERCISES.squat,          { sets: 1, reps: 'MR', loadPercentage: 81, notes: MR_BACKOFF_NOTE }),
      pe(EXERCISES.squat,          { sets: 5, reps: '3',  loadPercentage: 81, setsFromMaxReps: true, restSeconds: 60, notes: BACKOFF_NOTE }),
      pe(EXERCISES.pausedDeadlift, { sets: 3, reps: '6',  loadPercentage: 67.5 }),
    ],
  },
  {
    id: 'ch-w2-d5', name: 'Day 5 — Heavy bench single + accessories', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.bench,          { sets: 1, reps: '1', loadPercentage: 92.5 }),
      pe(EXERCISES.bench,          { sets: 3, reps: '5', loadPercentage: 77.5 }),
      pe(EXERCISES.dbInclineBench, { sets: 3, reps: '10-12', rpeTarget: 9 }),
      pe(EXERCISES.skullCrushers,  { sets: 3, reps: '8-12', rpeTarget: 9 }),
      pe(EXERCISES.lateralRaise,   { sets: 3, reps: '12-15', rpeTarget: 9 }),
    ],
  },
];

// ─── WEEK 3 ─ Linear Max OT (Intensification) ────────────────────────────
const w3: ProgramDay[] = [
  {
    id: 'ch-w3-d1', name: 'Day 1 — Heavy squat + deadlift + bench',
    exercises: [
      pe(EXERCISES.squat,         { sets: 3, reps: '4-6', loadPercentage: 87, rpeTarget: 9 }),
      pe(EXERCISES.deadlift,      { sets: 3, reps: '3-6', loadPercentage: 88, rpeTarget: 9 }),
      pe(EXERCISES.wideGripBench, { sets: 4, reps: '3',   loadPercentage: 85 }),
    ],
  },
  {
    id: 'ch-w3-d2', name: 'Day 2 — Close-grip bench', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.closeGripBench, { sets: 3, reps: '5', loadPercentage: 72.5 }),
      pe(EXERCISES.ohcTricepsExt,  { sets: 3, reps: '8-12', rpeTarget: 9 }),
      pe(EXERCISES.dbSeatedOhp,    { sets: 3, reps: '8-12', rpeTarget: 9 }),
    ],
  },
  {
    id: 'ch-w3-d3', name: 'Day 3 — Paused bench + bench volume',
    exercises: [
      pe(EXERCISES.pausedBench, { sets: 3, reps: '1', loadPercentage: 91 }),
      pe(EXERCISES.bench,       { sets: 3, reps: '5', loadPercentage: 72.5 }),
    ],
  },
  {
    id: 'ch-w3-d4', name: 'Day 4 — One heavy squat set + paused deadlift',
    exercises: [
      pe(EXERCISES.squat,          { sets: 1, reps: '4-6', loadPercentage: 88, rpeTarget: 9 }),
      pe(EXERCISES.pausedDeadlift, { sets: 2, reps: '5',   loadPercentage: 72.5 }),
    ],
  },
  {
    id: 'ch-w3-d5', name: 'Day 5 — Heavy bench single + accessories', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.bench,          { sets: 1, reps: '1', loadPercentage: 95 }),
      pe(EXERCISES.bench,          { sets: 3, reps: '3', loadPercentage: 80 }),
      pe(EXERCISES.dbInclineBench, { sets: 3, reps: '10', rpeTarget: 9 }),
      pe(EXERCISES.skullCrushers,  { sets: 3, reps: '8-10', rpeTarget: 9 }),
      pe(EXERCISES.lateralRaise,   { sets: 3, reps: '12', rpeTarget: 9 }),
    ],
  },
];

// ─── WEEK 4 ─ Heavy Acclimation ──────────────────────────────────────────
// Ascending squat triples are modelled as three single-set ProgramExercise
// entries with stepping percentages, so each load shows independently in the
// docket and ActiveWorkout.
const w4: ProgramDay[] = [
  {
    id: 'ch-w4-d1', name: 'Day 1 — Squat triples + heavy deadlift',
    exercises: [
      pe(EXERCISES.squat,         { sets: 1, reps: '3', loadPercentage: 88, notes: 'First of three. The weight goes up each time.' }),
      pe(EXERCISES.squat,         { sets: 1, reps: '3', loadPercentage: 90, notes: 'Second of three.' }),
      pe(EXERCISES.squat,         { sets: 1, reps: '3', loadPercentage: 92, notes: 'Third of three. Stop at RPE 9.' }),
      pe(EXERCISES.deadlift,      { sets: 2, reps: '2', loadPercentage: 90 }),
      pe(EXERCISES.wideGripBench, { sets: 6, reps: '3', loadPercentage: 85 }),
    ],
  },
  {
    id: 'ch-w4-d2', name: 'Day 2 — Close-grip bench', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.closeGripBench, { sets: 3, reps: '5', loadPercentage: 72.5 }),
      pe(EXERCISES.ohcTricepsExt,  { sets: 3, reps: '8-10', rpeTarget: 9 }),
      pe(EXERCISES.dbSeatedOhp,    { sets: 3, reps: '8-10', rpeTarget: 9 }),
    ],
  },
  {
    id: 'ch-w4-d3', name: 'Day 3 — Paused bench + bench volume',
    exercises: [
      pe(EXERCISES.pausedBench, { sets: 3, reps: '1', loadPercentage: 92 }),
      pe(EXERCISES.bench,       { sets: 3, reps: '3', loadPercentage: 80 }),
    ],
  },
  {
    id: 'ch-w4-d4', name: 'Day 4 — Heavy squat doubles + paused deadlift',
    exercises: [
      pe(EXERCISES.squat,          { sets: 2, reps: '2', loadPercentage: 90 }),
      pe(EXERCISES.pausedDeadlift, { sets: 1, reps: '3', loadPercentage: 80 }),
    ],
  },
  {
    id: 'ch-w4-d5', name: 'Day 5 — Heavy bench single + accessories', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.bench,          { sets: 1, reps: '1', loadPercentage: 97 }),
      pe(EXERCISES.bench,          { sets: 5, reps: '3', loadPercentage: 85 }),
      pe(EXERCISES.dbInclineBench, { sets: 3, reps: '8',  rpeTarget: 9 }),
      pe(EXERCISES.skullCrushers,  { sets: 3, reps: '8',  rpeTarget: 9 }),
      pe(EXERCISES.lateralRaise,   { sets: 3, reps: '12', rpeTarget: 9 }),
    ],
  },
];

// ─── WEEK 5 ─ Rep Max Test (Realization) ─────────────────────────────────
// AMRAP sets are `reps: 'MR'` — the lifter goes to RPE 10. Use the projection
// chart in `docs/candito_program_explained.md` to derive new 1RMs after the
// week. Tuesday is intentionally light; Friday is rest.
const w5: ProgramDay[] = [
  {
    id: 'ch-w5-d1', name: 'Day 1 — Squat max-rep test',
    exercises: [
      pe(EXERCISES.squat,          { sets: 1, reps: 'MR', loadPercentage: 95, notes: 'Stop at RPE 10. Your reps set your new training max.' }),
      pe(EXERCISES.pausedDeadlift, { sets: 2, reps: '3',  loadPercentage: 80, notes: 'Keep it light. Save your back for the deadlift test on day 3.' }),
      pe(EXERCISES.wideGripBench,  { sets: 3, reps: '3',  loadPercentage: 80, notes: 'Keep it easy. No record attempts today.' }),
    ],
  },
  {
    id: 'ch-w5-d2', name: 'Day 2 — Light close-grip bench', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.closeGripBench, { sets: 3, reps: '5', loadPercentage: 67 }),
      pe(EXERCISES.ohcTricepsExt,  { sets: 2, reps: '10', rpeTarget: 8 }),
      pe(EXERCISES.dbSeatedOhp,    { sets: 2, reps: '10', rpeTarget: 8 }),
    ],
  },
  {
    id: 'ch-w5-d3', name: 'Day 3 — Deadlift max-rep test',
    exercises: [
      pe(EXERCISES.deadlift, { sets: 1, reps: 'MR', loadPercentage: 95, notes: 'Stop at RPE 10. Your reps set your new training max.' }),
    ],
  },
  {
    id: 'ch-w5-d4', name: 'Day 4 — Rest, or light accessories',
    exercises: [
      pe(EXERCISES.ohcTricepsExt, { sets: 2, reps: '12', rpeTarget: 7, notes: 'Optional. Skip it if you still feel tired.' }),
      pe(EXERCISES.lateralRaise,  { sets: 2, reps: '15', rpeTarget: 7, notes: 'Optional. Skip it if you still feel tired.' }),
    ],
  },
  {
    id: 'ch-w5-d5', name: 'Day 5 — Bench max-rep test', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.bench, { sets: 1, reps: 'MR', loadPercentage: 96, notes: 'Stop at RPE 10. Your reps set your new training max. Nothing else today, so you recover for week 6.' }),
    ],
  },
];

// ─── WEEK 6 ─ Taper + Test Day ───────────────────────────────────────────
// Day 5 of the taper is the test day itself: 3 attempts per lift. Percentages
// reference the lifter's projected 1RMs from Week 5 — the app should prompt
// for new 1RM inputs before computing Week 6 loads.
const w6: ProgramDay[] = [
  {
    id: 'ch-w6-d1', name: 'Day 1 — Squat opener + bench opener',
    exercises: [
      pe(EXERCISES.squat, { sets: 2, reps: '2', loadPercentage: 92, notes: 'Your opening weight for test day. It should feel like RPE 7 to 8.' }),
      pe(EXERCISES.bench, { sets: 2, reps: '2', loadPercentage: 93, notes: 'Your opening weight for test day.' }),
    ],
  },
  {
    id: 'ch-w6-d2', name: 'Day 2 — Deadlift opener + bench singles', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.deadlift, { sets: 2, reps: '2', loadPercentage: 92, notes: 'Your opening weight for test day.' }),
      pe(EXERCISES.bench,    { sets: 3, reps: '1', loadPercentage: 86, notes: 'Speed work. Move the bar fast.' }),
    ],
  },
  {
    id: 'ch-w6-d3', name: 'Day 3 — Light triples',
    exercises: [
      pe(EXERCISES.squat,    { sets: 2, reps: '3', loadPercentage: 75 }),
      pe(EXERCISES.bench,    { sets: 2, reps: '3', loadPercentage: 75 }),
      pe(EXERCISES.deadlift, { sets: 1, reps: '3', loadPercentage: 75 }),
    ],
  },
  {
    id: 'ch-w6-d4', name: 'Day 4 — Rest',
    exercises: [],
  },
  {
    id: 'ch-w6-d5', name: 'Day 5 — Test day', restDaysAfter: 1,
    exercises: [
      pe(EXERCISES.squat,    { sets: 1, reps: '1', loadPercentage: 92,  label: 'Opener', notes: 'Around RPE 7 to 8. Pick a weight you are sure of.' }),
      pe(EXERCISES.squat,    { sets: 1, reps: '1', loadPercentage: 97,  label: 'Second attempt', notes: 'Around RPE 9.' }),
      pe(EXERCISES.squat,    { sets: 1, reps: '1', loadPercentage: 100, rpeTarget: 10, label: 'Third attempt', notes: 'This is your new max.' }),
      pe(EXERCISES.bench,    { sets: 1, reps: '1', loadPercentage: 93,  label: 'Opener', notes: 'Around RPE 7 to 8.' }),
      pe(EXERCISES.bench,    { sets: 1, reps: '1', loadPercentage: 97,  label: 'Second attempt', notes: 'Around RPE 9.' }),
      pe(EXERCISES.bench,    { sets: 1, reps: '1', loadPercentage: 100, rpeTarget: 10, label: 'Third attempt', notes: 'This is your new max.' }),
      pe(EXERCISES.deadlift, { sets: 1, reps: '1', loadPercentage: 92,  label: 'Opener', notes: 'Around RPE 7 to 8.' }),
      pe(EXERCISES.deadlift, { sets: 1, reps: '1', loadPercentage: 97,  label: 'Second attempt', notes: 'Around RPE 9.' }),
      pe(EXERCISES.deadlift, { sets: 1, reps: '1', loadPercentage: 100, rpeTarget: 10, label: 'Third attempt', notes: 'This is your new max.' }),
    ],
  },
];

const blocks: ProgramBlock[] = [
  {
    id: 'ch-b1',
    name: 'Hypertrophy',
    focus: 'Volume',
    weeks: [
      { id: 'ch-b1w1', weekNumber: 1, summary: 'A lot of squat and bench work', days: w1 },
      { id: 'ch-b1w2', weekNumber: 2, summary: 'Max-rep sets on squat and deadlift', days: w2 },
    ],
  },
  {
    id: 'ch-b2',
    name: 'Intensification',
    focus: 'Strength',
    weeks: [
      { id: 'ch-b2w1', weekNumber: 3, summary: 'Heavier squats and deadlifts', days: w3 },
      { id: 'ch-b2w2', weekNumber: 4, summary: 'Heavy triples and doubles', days: w4 },
    ],
  },
  {
    id: 'ch-b3',
    name: 'Realization',
    focus: 'Peaking',
    weeks: [
      { id: 'ch-b3w1', weekNumber: 5, summary: 'Max-rep tests, to find your new maxes', days: w5 },
      { id: 'ch-b3w2', weekNumber: 6, summary: 'Openers, then test day', days: w6 },
    ],
  },
];

export const canditoHybridProgram: Program = {
  id: 'candito-hybrid-v1',
  name: 'Candito Hybrid · 6-Week Powerlifting',
  blocks,
  currentBlockIndex: 0,
  currentWeekIndex: 0,
  currentDayIndex: 0,
};
