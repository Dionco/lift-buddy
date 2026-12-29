import { describe, it, expect } from 'vitest';
import { parseBackup } from '@/lib/backup';
import { useTrainingStore } from '@/store/useTrainingStore';
import { EXERCISES } from '@/data/exerciseLibrary';

const file = (state: object, version = 12) =>
  JSON.stringify({ state: { ...useTrainingStore.getState(), ...state }, version });
const session = {
  id: 'session-1',
  startTime: 1,
  exercises: [
    {
      id: 'l',
      exercise: EXERCISES.squat,
      sets: [{ id: 's', weight: 100, reps: 5, rpe: 8, timestamp: 1000, completed: false }],
    },
  ],
};

describe('parseBackup', () => {
  it('reads a backup back unchanged', () => {
    expect(parseBackup(file({ sessions: [session] })).sessions).toEqual([session]);
  });

  it('upgrades an older backup', () => {
    const backup = parseBackup(file({ sessions: [session] }, 9));
    expect(backup.sessions[0].exercises[0].sets[0].completed).toBe(true);
  });

  it.each([
    ['not JSON', '{"state":'],
    ['other JSON', '{"hello":1}'],
    ['a damaged session', file({ sessions: [null] })],
    ['a newer version', file({ sessions: [] }, 13)],
  ])('rejects %s', (_, json) => {
    expect(() => parseBackup(json)).toThrow();
  });
});
