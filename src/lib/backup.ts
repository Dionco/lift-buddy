import { Session } from '@/types/training';
import { shareFile } from '@/lib/shareFile';
import { migrate, useTrainingStore } from '@/store/useTrainingStore';

/** Hand the lifter a file with everything in the store: the share sheet on a
 *  phone, a download elsewhere. */
export async function exportBackup() {
  const json = JSON.stringify({
    state: useTrainingStore.getState(),
    version: useTrainingStore.persist.getOptions().version,
  });
  const file = new File([json], `lift-buddy-${new Date().toISOString().slice(0, 10)}.json`, {
    type: 'application/json',
  });
  await shareFile(file);
}

/** Read a backup file, upgraded to the current version. Throws if it isn't one. */
export function parseBackup(json: string) {
  const { state, version } = JSON.parse(json);
  const isSession = (s: Session) =>
    s.id && s.startTime && s.exercises.every((log) => log.exercise.id && Array.isArray(log.sets));
  if (
    !(version <= useTrainingStore.persist.getOptions().version!) ||
    !Array.isArray(state.program.blocks) ||
    !state.sessions.every(isSession) ||
    (state.activeSession && !isSession(state.activeSession))
  ) {
    throw new Error('Not a Lift Buddy backup');
  }
  return migrate(state, version);
}
