import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SessionSummary } from '@/components/SessionSummary';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { EXERCISES } from '@/data/exerciseLibrary';
import { useTrainingStore } from '@/store/useTrainingStore';
import { ExerciseLog, Session } from '@/types/training';
import { shareBest } from '@/lib/shareBest';

// The picture itself needs a real browser: jsdom has no canvas.
vi.mock('@/lib/shareBest', () => ({ shareBest: vi.fn() }));

const store = () => useTrainingStore.getState();
const cursor = () => {
  const { currentBlockIndex, currentWeekIndex, currentDayIndex } = store().program;
  return [currentBlockIndex, currentWeekIndex, currentDayIndex];
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const single = (exercise: ExerciseLog['exercise'], weight: number, rpe = 8): ExerciseLog => ({
  id: exercise.id, exercise, sets: [{ id: exercise.id, weight, reps: 1, rpe, timestamp: 1, completed: true }],
});

/** Finish a session of the Day at [block, week, day]; the cursor stands there too unless told otherwise. */
function finish(at: [number, number, number] | null, exercises: ExerciseLog[] = [], cursorAt = at ?? [0, 0, 0]) {
  const [b, w, d] = cursorAt;
  const day = at && canditoHybridProgram.blocks[at[0]].weeks[at[1]].days[at[2]];
  const session: Session = { id: 'now', startTime: Date.now() - 3_600_000, endTime: Date.now(), programDayId: day?.id, exercises };
  useTrainingStore.setState({
    activeSession: session,
    program: { ...canditoHybridProgram, currentBlockIndex: b, currentWeekIndex: w, currentDayIndex: d },
  });
  const handlers = { onBack: vi.fn(), onClose: vi.fn(), onProgramComplete: vi.fn() };
  render(<SessionSummary session={session} {...handlers} />);
  return handlers;
}

beforeEach(() => {
  useTrainingStore.setState({ sessions: [], showBuddy: true, loadingIncrement: 2.5, trainingMaxes: { squat: 180, bench: 120, deadlift: 220 } });
});

describe('SessionSummary', () => {
  it('saves a workout outside the program, with its note', () => {
    const { onClose } = finish(null);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: ' Felt good ' } });
    tap('Save session');
    expect(store().sessions).toMatchObject([{ id: 'now', note: 'Felt good' }]);
    expect(store().activeSession).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });

  it('moves on to the day after the one you did', () => {
    finish([0, 0, 1]);
    tap('Save session');
    expect(cursor()).toEqual([0, 0, 2]);
  });

  it('stays on the day when asked', () => {
    finish([0, 0, 1]);
    tap('Save, and do this day again');
    expect(store().sessions).toHaveLength(1);
    expect(cursor()).toEqual([0, 0, 1]);
  });

  it('asks what is next after the last day of a block, before it saves', () => {
    finish([0, 1, 4]);
    tap('Save session');
    expect(store().sessions).toHaveLength(0);
    tap(/^Take an easy week first/);
    expect(store().sessions).toHaveLength(1);
    expect(cursor()).toEqual([0, 1, 0]);
  });

  it('starts the program again after test day, with the heaviest singles as new maxes', () => {
    const last = canditoHybridProgram.blocks.length - 1;
    const { onProgramComplete } = finish([last, 1, 4], [single(EXERCISES.squat, 186, 10), single(EXERCISES.bench, 122.5, 10)]);
    tap('Save and start again');
    expect(cursor()).toEqual([0, 0, 0]);
    expect(onProgramComplete).toHaveBeenCalledWith({ squat: 185, bench: 122.5 });
  });

  it('shows a new best', () => {
    useTrainingStore.setState({
      sessions: [{ id: 'old', startTime: 1, endTime: 2, exercises: [single(EXERCISES.bench, 105)] }],
    });
    finish(null, [single(EXERCISES.bench, 110)]);
    expect(screen.getByRole('heading', { name: 'Bench Press, new best' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Plates on each side: 25, 20 kg' })).toBeInTheDocument();
  });

  describe('the buddy', () => {
    const buddies = () => document.querySelectorAll('.buddy').length;
    const before = (...exercises: ExerciseLog[]) =>
      useTrainingStore.setState({ sessions: [{ id: 'old', startTime: 1, endTime: 2, exercises }] });

    it('comes out once, also with two new bests', () => {
      before(single(EXERCISES.squat, 140), single(EXERCISES.bench, 105));
      finish(null, [single(EXERCISES.squat, 150), single(EXERCISES.bench, 110)]);
      expect(screen.getAllByRole('heading', { name: /new best/ })).toHaveLength(2);
      expect(buddies()).toBe(1);
    });

    it('stays away for a new best of less than 2 kg, and without one', () => {
      before(single(EXERCISES.squat, 141), single(EXERCISES.bench, 105));
      finish(null, [single(EXERCISES.squat, 142.5), single(EXERCISES.bench, 100)]);
      expect(screen.getByRole('heading', { name: 'Squat, new best' })).toBeInTheDocument();
      expect(buddies()).toBe(0);
    });

    it('is in every picture of a clear new best, also when another lift has it on the page', async () => {
      before(single(EXERCISES.squat, 140), single(EXERCISES.bench, 105), single(EXERCISES.deadlift, 180));
      finish(null, [single(EXERCISES.squat, 150), single(EXERCISES.bench, 110), single(EXERCISES.deadlift, 180)]);
      expect(screen.getAllByRole('button', { name: /^Share/ })).toHaveLength(2);
      let inPicture: number | undefined;
      vi.mocked(shareBest).mockImplementationOnce(async (bar) => { inPicture = bar.querySelectorAll('.buddy, .bumper').length; });
      tap('Share your new best, Bench Press');
      expect(shareBest).toHaveBeenCalledWith(expect.anything(), { lift: 'Bench Press', weight: 110, reps: 1 });
      expect(inPicture).toBe(2);
      await waitFor(() => expect(buddies()).toBe(1));
    });

    it('lets you try again when the picture fails', async () => {
      before(single(EXERCISES.bench, 105));
      finish(null, [single(EXERCISES.bench, 110)]);
      vi.mocked(shareBest).mockRejectedValueOnce(new Error('no picture'));
      tap(/^Share/);
      expect(await screen.findByText('Try again')).toBeEnabled();
    });

    it('looks over the sheet at the end of a block', () => {
      before(single(EXERCISES.bench, 105));
      finish([0, 1, 4], [single(EXERCISES.bench, 110)]);
      expect(document.querySelectorAll('[aria-label^="Plates"] .buddy')).toHaveLength(1);
      tap('Save session');
      // It has left the bar: there is one buddy at a time.
      expect(document.querySelectorAll('[aria-label^="Plates"] .buddy')).toHaveLength(0);
      expect(buddies()).toBe(1);
      tap('Close');
      // Back on the bar, without coming up again.
      expect(document.querySelectorAll('.buddy-still[aria-label^="Plates"] .buddy')).toHaveLength(1);
    });

    it('sends Bumper to each training max that went up, and only those', () => {
      const last = canditoHybridProgram.blocks.length - 1;
      finish([last, 1, 4], [single(EXERCISES.squat, 185, 10), single(EXERCISES.bench, 120, 10), single(EXERCISES.deadlift, 215, 10)]);
      const withBumper = [...document.querySelectorAll('.bumper')].map((b) => b.closest('li')?.textContent);
      expect(withBumper).toEqual(['SquatWas 180 kg185 kg']);
    });

    it('stays away when it is switched off', () => {
      before(single(EXERCISES.bench, 105));
      useTrainingStore.setState({ showBuddy: false });
      finish(null, [single(EXERCISES.bench, 110)]);
      expect(buddies()).toBe(0);
    });
  });

  it('shows the new training maxes before they are saved', () => {
    const last = canditoHybridProgram.blocks.length - 1;
    finish([last, 1, 4], [single(EXERCISES.squat, 185, 10), single(EXERCISES.bench, 120, 10)]);
    expect(screen.getByText('Was 180 kg')).toBeInTheDocument();
    expect(screen.getByText('Same as before')).toBeInTheDocument();
    expect(store().trainingMaxes).toEqual({ squat: 180, bench: 120, deadlift: 220 });
  });
});
