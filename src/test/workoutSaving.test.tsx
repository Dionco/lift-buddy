import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Index from '@/pages/Index';
import { useTrainingStore } from '@/store/useTrainingStore';

const store = useTrainingStore.getState;
const initial = store();
const firstSet = () => store().activeSession!.exercises[0].sets[0];
const row = () => document.querySelector('.r2')!;
const click = (el: Element) => fireEvent.click(el);
/** Let the workout clock tick: React then runs setState updaters late. */
const rest = () => act(() => { vi.advanceTimersByTime(3000); });

function startWorkout() {
  render(<Index />);
  click(screen.getByText('Start Session'));
  rest();
}
function pickRpe8() {
  click(row().querySelector('.r2-cell')!);
  click(screen.getByText('8', { selector: '.np2-rpe-row .n' }));
  rest();
}

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollBy = () => {}; // missing in jsdom
  useTrainingStore.setState(
    {
      ...initial,
      trainingMaxes: { squat: 180, bench: 120, deadlift: 220 },
      lastReadiness: { readiness: { sleep: 7, energy: 4, soreness: 2 }, timestamp: Date.now() },
    },
    true,
  );
});
afterEach(() => vi.useRealTimers());

describe('a workout is saved as shown', () => {
  it('ticking a set stores it as completed', () => {
    startWorkout();
    pickRpe8();
    click(row().querySelector('.r2-check')!);
    expect(row()).toHaveClass('is-done');
    expect(firstSet()).toMatchObject({ weight: 145, reps: 6, rpe: 8, completed: true });
  });

  it('correcting a logged set stores the new weight', () => {
    startWorkout();
    pickRpe8();
    click(screen.getByText(/Log set/));
    rest();
    click(row().querySelector('.r2-cell')!);
    for (const key of ['1', '5', '0']) {
      click(screen.getByText(key, { selector: '.np2-key' }));
      rest();
    }
    expect(firstSet()).toMatchObject({ weight: 150, completed: true });
  });

  it('tapping the target keeps a typed weight when the program has none', () => {
    store().setProgramCursor(0, 0, 4);
    startWorkout();
    const index = store().activeSession!.exercises.findIndex((e) => e.exercise.name === 'Skull Crushers');
    const card = document.querySelectorAll('.eb2')[index];
    click(card.querySelector('.r2-cell')!);
    for (const key of ['6', '0']) click(screen.getByText(key, { selector: '.np2-key' }));
    click(card.querySelector('.r2-target')!);
    rest();
    expect(card.querySelector('.r2-cell')).toHaveTextContent('60');
    expect(store().activeSession!.exercises[index].sets[0]).toMatchObject({ weight: 60, reps: 8 });
  });

  it('an open workout survives a restart, and Start Session returns to it', () => {
    startWorkout();
    const { id } = store().activeSession!;
    cleanup();
    render(<Index />);
    expect(document.querySelector('.session-frame:not(.is-minimized)')).toBeInTheDocument();
    click(screen.getByLabelText('Minimize'));
    click(screen.getByText('Start Session'));
    expect(document.querySelector('.session-frame:not(.is-minimized)')).toBeInTheDocument();
    expect(store().activeSession!.id).toBe(id);
  });

  it('Finish saves at once, and the last day of a block asks what is next', () => {
    store().setProgramCursor(0, 1, 4);
    startWorkout();
    click(screen.getByText('Finish'));
    expect(store().sessions).toHaveLength(1);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Felt good' } });
    expect(store().sessions[0].note).toBe('Felt good');
    click(screen.getByText(/Mark complete & advance/));
    click(screen.getByText('Advance to next Block'));
    expect(store().program).toMatchObject({ currentBlockIndex: 1, currentWeekIndex: 0, currentDayIndex: 0 });
  });
});

it('History opens workouts older than 12 weeks', () => {
  useTrainingStore.setState({
    sessions: [
      { id: 'session-1', startTime: Date.now() - 100 * 864e5, workoutName: 'Old workout', exercises: [] },
    ],
  });
  render(<Index />);
  click(screen.getByText(/^history$/i));
  expect(screen.queryByText('Old workout')).not.toBeInTheDocument();
  click(screen.getAllByText('All')[0]);
  expect(screen.getByText('Old workout')).toBeInTheDocument();
});
