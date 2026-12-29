import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ActiveWorkout } from '@/components/ActiveWorkout';
import { EXERCISES } from '@/data/exerciseLibrary';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Session } from '@/types/training';

describe('ActiveWorkout logging', () => {
  beforeEach(() => {
    const curl = EXERCISES.lateralRaise;
    const log = (id: string, completed: boolean) => ({
      id, exercise: curl,
      sets: [{ id: `${id}-s`, weight: completed ? 10 : 0, reps: completed ? 12 : 0, rpe: completed ? 8.5 : 0, timestamp: 0, completed }],
    });
    useTrainingStore.setState({
      sessions: [{ id: 'last', startTime: 0, endTime: 1, exercises: [log('l', true)] } as Session],
      activeSession: { id: 'now', startTime: Date.now(), exercises: [log('n', false)] } as Session,
    });
  });

  it('does not fill in last session\'s RPE for an accessory', () => {
    const { container } = render(<ActiveWorkout onFinish={() => {}} />);
    const cells = [...container.querySelectorAll('.r2-cell')].map((c) => c.textContent);
    expect(cells.join('|')).toContain('12');
    expect(cells.join('|')).not.toContain('8.5');
  });

  it('gives a logged deadlift its extra minute of rest', () => {
    useTrainingStore.setState({
      restEndsAt: null,
      activeSession: {
        id: 'dl', startTime: Date.now(),
        exercises: [{ id: 'd', exercise: EXERCISES.deadlift, sets: [{ id: 'ds', weight: 180, reps: 3, rpe: 8, timestamp: 0, completed: false }] }],
      } as Session,
    });
    const { container } = render(<ActiveWorkout onFinish={() => {}} />);
    fireEvent.click(container.querySelector('.r2-check')!);
    const rest = (useTrainingStore.getState().restEndsAt! - Date.now()) / 1000;
    expect(Math.round(rest)).toBe(300);
  });
});
