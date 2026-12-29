import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AddExerciseSheet, computeUsageCounts } from '@/components/AddExerciseSheet';
import { EXERCISES } from '@/data/exerciseLibrary';
import { Session } from '@/types/training';

const { squat, bench, skullCrushers } = EXERCISES;
const session = (id: string, ...exercises: (typeof squat)[]): Session => ({
  id, startTime: 1, exercises: exercises.map((exercise, i) => ({ id: `${id}${i}`, exercise, sets: [] })),
});
const names = () => screen.queryAllByRole('listitem').map((li) => li.querySelector('span span')?.textContent ?? li.textContent);

function open(props: Partial<Parameters<typeof AddExerciseSheet>[0]> = {}) {
  const handlers = { onClose: vi.fn(), onAdd: vi.fn() };
  render(<AddExerciseSheet sessions={[]} {...handlers} {...props} />);
  return handlers;
}

it('computeUsageCounts counts how often each exercise was done', () => {
  expect(computeUsageCounts([session('a', squat, bench), session('b', squat)])).toEqual({ [squat.id]: 2, [bench.id]: 1 });
  expect(computeUsageCounts([])).toEqual({});
});

describe('AddExerciseSheet', () => {
  it('lists every exercise that is not in the workout yet, most used first', () => {
    open({ sessions: [session('a', skullCrushers)], existingIds: [squat.id] });
    expect(names()).toHaveLength(Object.keys(EXERCISES).length - 1);
    expect(names()[0]).toBe('Skull Crushers');
    expect(names()).not.toContain('Squat');
    expect(screen.getByText(/Done once/)).toBeInTheDocument();
  });

  it('narrows by name and by muscle', () => {
    open();
    const muscles = within(screen.getByRole('group', { name: 'Muscle' }));
    fireEvent.click(muscles.getByText('Quads'));
    expect(names()).toContain('Squat');
    expect(names()).not.toContain('Skull Crushers');
    fireEvent.click(muscles.getByText('Quads'));
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'skull' } });
    expect(names()).toEqual(['Skull Crushers']);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
    expect(names()).toEqual(['No exercise found.']);
  });

  it('adds what you picked', () => {
    const { onAdd } = open();
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeDisabled();
    for (const name of ['Squat', 'Bench Press', 'Skull Crushers', 'Squat']) fireEvent.click(screen.getByText(name));
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 exercises' }));
    expect(onAdd.mock.calls[0][0].map((e: typeof squat) => e.name).sort()).toEqual(['Bench Press', 'Skull Crushers']);
  });
});
