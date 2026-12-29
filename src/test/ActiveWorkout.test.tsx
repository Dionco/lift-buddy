import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ActiveWorkout } from '@/components/ActiveWorkout';
import { EXERCISES } from '@/data/exerciseLibrary';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Exercise, ExerciseLog, Session, SetLog } from '@/types/training';

const empty = (id: string): SetLog => ({ id, weight: 0, reps: 0, rpe: 0, timestamp: 0, completed: false });
const logged = (id: string, weight: number, reps: number, rpe: number): SetLog => ({ id, weight, reps, rpe, timestamp: 1, completed: true });
const log = (id: string, exercise: Exercise, sets: SetLog[], planIndex?: number): ExerciseLog => ({ id, exercise, sets, planIndex });

const store = () => useTrainingStore.getState();
const setsOf = (i: number) => store().activeSession!.exercises[i].sets;
const restSeconds = () => Math.round((store().restEndsAt! - Date.now()) / 1000);
/** Buttons by accessible name. `getByRole` works that out from computed styles for
 *  every button on the screen, which takes seconds per test on a full day. */
const button = (name: string) => {
  const found = [...document.querySelectorAll('button')].filter(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
  );
  expect(found.length, `buttons called "${name}"`).toBe(1);
  return found[0];
};
const tap = (name: string) => fireEvent.click(button(name));

function open(exercises: ExerciseLog[], extra: Partial<ReturnType<typeof store>> = {}, programDayId?: string) {
  useTrainingStore.setState({
    sessions: [],
    trainingMaxes: null,
    restEndsAt: null,
    program: canditoHybridProgram,
    activeSession: { id: 'now', startTime: Date.now(), exercises, programDayId } as Session,
    ...extra,
  });
  const handlers = { onFinish: vi.fn(), onMinimize: vi.fn(), onDiscard: vi.fn() };
  render(<ActiveWorkout {...handlers} />);
  return handlers;
}

/** Week 2, day 1: squat max reps, squat back-off, deadlift max reps, two more. */
function openMaxRepDay() {
  const day = canditoHybridProgram.blocks[0].weeks[1].days[0];
  return open(
    day.exercises.map((pe, i) =>
      log(`l${i}`, pe.exercise, Array.from({ length: pe.prescription.sets }, (_, n) => empty(`${i}-${n}`)), i),
    ),
    {
      trainingMaxes: { squat: 180, bench: 120, deadlift: 220 },
      program: { ...canditoHybridProgram, currentBlockIndex: 0, currentWeekIndex: 1, currentDayIndex: 0 },
    },
    day.id,
  );
}

const typeReps = (...digits: string[]) => {
  digits.forEach((d) => tap(d));
  tap('Done');
};

describe('ActiveWorkout', () => {
  beforeEach(() => localStorage.clear());

  it('shows last session but never fills in its RPE (ADR-0006)', () => {
    open([log('n', EXERCISES.lateralRaise, [empty('a')])], {
      sessions: [{ id: 'last', startTime: 0, endTime: 1, exercises: [log('l', EXERCISES.lateralRaise, [logged('x', 10, 12, 8.5)])] }],
    });
    expect(screen.getByText('Last time 10 kg × 12')).toBeInTheDocument();
    expect(screen.queryByText('8.5')).toBeNull();
    tap('DB Lateral Raise set 1, rate and log');
    expect(button('RPE 8.5, 1 to 2 left')).not.toHaveAttribute('aria-pressed');
    expect(setsOf(0)[0].completed).toBe(false);
  });

  it('logs a set with one tap on an RPE and starts the rest, a minute longer for deadlifts', () => {
    open([log('d', EXERCISES.deadlift, [{ ...empty('a'), weight: 180, reps: 3 }, empty('b')])]);
    tap('Deadlift set 1, rate and log');
    tap('RPE 8, 2 left');
    expect(setsOf(0)[0]).toMatchObject({ weight: 180, reps: 3, rpe: 8, completed: true });
    expect(restSeconds()).toBe(300);
  });

  it('has no rest after the last set of the day, also when one was still on screen', () => {
    open([log('d', EXERCISES.deadlift, [{ ...empty('a'), weight: 180, reps: 3 }])], { restEndsAt: Date.now() - 5_000 });
    tap('Deadlift set 1, rate and log');
    tap('RPE 8, 2 left');
    expect(store().restEndsAt).toBeNull();
  });

  it('correcting a logged set changes it without touching its time or the rest', () => {
    const ends = Date.now() + 60_000;
    open([log('d', EXERCISES.deadlift, [logged('a', 180, 3, 8), empty('b')])], { restEndsAt: ends });
    tap('Deadlift set 1, RPE 8, change or clear');
    tap('One rep less');
    tap('RPE 9, 1 left');
    expect(setsOf(0)[0]).toMatchObject({ reps: 2, rpe: 9, timestamp: 1, completed: true });
    expect(store().restEndsAt).toBe(ends);
  });

  it('clearing a set keeps its numbers in the row', () => {
    open([log('d', EXERCISES.deadlift, [logged('a', 180, 3, 8)])]);
    tap('Deadlift set 1, RPE 8, change or clear');
    tap('Clear this set');
    expect(setsOf(0)[0]).toMatchObject({ weight: 180, reps: 3, rpe: 0, completed: false });
  });

  it('carries a changed weight to later open sets with the same weight only', () => {
    open([log('d', EXERCISES.deadlift, ['a', 'b', 'c', 'e'].map((id, i) => ({ ...empty(id), weight: i === 2 ? 150 : 180, reps: 3 })))]);
    tap('Deadlift set 2, weight, more');
    expect(setsOf(0).map((s) => s.weight)).toEqual([180, 182.5, 150, 182.5]);
  });

  it('asks for the missing reps before the RPE', () => {
    open([log('d', EXERCISES.deadlift, [{ ...empty('a'), weight: 180 }])]);
    tap('Deadlift set 1, rate and log');
    typeReps('4');
    tap('RPE 8, 2 left');
    expect(setsOf(0)[0]).toMatchObject({ weight: 180, reps: 4, rpe: 8, completed: true });
  });

  it('asks once when a typed weight is far too heavy', () => {
    open([log('d', EXERCISES.deadlift, [{ ...empty('a'), weight: 92.5, reps: 3 }])], {
      trainingMaxes: { squat: 180, bench: 120, deadlift: 220 },
    });
    tap('Deadlift set 1, weight 92.5 kg, type a number');
    ['9', '2', '5'].forEach((d) => tap(d));
    tap('Done');
    expect(screen.getByText(/925 kg is far above/)).toBeInTheDocument();
    expect(setsOf(0)[0].weight).toBe(92.5);
    tap('Yes, use 925 kg');
    expect(setsOf(0)[0].weight).toBe(925);
  });

  it('records a missed lift as 0 reps', () => {
    open([log('d', EXERCISES.deadlift, [{ ...empty('a'), weight: 220, reps: 1 }])]);
    tap('Deadlift set 1, rate and log');
    tap('One rep less');
    tap('Log as missed');
    expect(setsOf(0)[0]).toMatchObject({ weight: 220, reps: 0, completed: true });
    expect(screen.getByText('Missed')).toBeInTheDocument();
  });

  describe('max-rep day', () => {
    it('lets the reps decide the back-off sets, with 60 seconds between them', () => {
      openMaxRepDay();
      tap('Squat max reps, rate and log');
      typeReps('8');
      expect(screen.getByText('8 back-off sets of 3')).toBeInTheDocument();
      tap('RPE 10, none left');
      expect(setsOf(1)).toHaveLength(8);
      expect(screen.getByText('8 reps, so you do 8 back-off sets.')).toBeInTheDocument();
      expect(restSeconds()).toBe(180);

      tap('Squat set 1, rate and log');
      tap('RPE 7, 3 left');
      expect(restSeconds()).toBe(60);

      // Correcting the max-rep set recounts, but keeps what is logged.
      tap('Squat max reps, RPE 10, change or clear');
      tap('One rep less');
      expect(setsOf(1)).toHaveLength(5);
      expect(setsOf(1)[0].completed).toBe(true);
    });

    it('drops the back-off under 7 reps and offers a lower training max once', () => {
      openMaxRepDay();
      tap('Squat max reps, rate and log');
      typeReps('6');
      tap('RPE 10, none left');
      expect(setsOf(1)).toHaveLength(0);
      tap('Lower squat max to 175.5 kg');
      expect(store().trainingMaxes!.squat).toBe(175.5);
      expect(screen.queryByText(/Lower squat max/)).toBeNull();
      expect(screen.getByText(/Your training max is now 175.5 kg/)).toBeInTheDocument();
    });

    it('keeps the back-off plan when the max-rep set is skipped', () => {
      openMaxRepDay();
      fireEvent.click(screen.getAllByLabelText('More for Squat')[0]);
      tap('Skip this exercise');
      tap('Skip it today');
      expect(screen.getByText('5 × 3 at 80%')).toBeInTheDocument();
      expect(screen.getAllByText('Max reps at 80%')).toHaveLength(1); // the deadlift
    });
  });

  it('warns before finishing with open sets, and offers no save when nothing is logged', () => {
    const { onFinish, onDiscard } = open([log('d', EXERCISES.deadlift, [logged('a', 180, 3, 8), empty('b')])]);
    tap('Finish');
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getByText(/1 of 2 sets is not done/)).toBeInTheDocument();
    tap('Finish with 1 set');
    expect(onFinish).toHaveBeenCalledOnce();
    expect(onDiscard).not.toHaveBeenCalled();
  });
});
