import { ChangeEvent, useRef, useState } from 'react';
import { exportBackup, parseBackup } from '@/lib/backup';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Session } from '@/types/training';
import { BottomSheet, Pill, Section, SmallButton } from './kit';

const count = (sessions: Session[]) => `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`;

/** "30 sessions, the last one on 26 December" */
function describe(sessions: Session[]): string {
  if (sessions.length === 0) return 'no sessions';
  const last = new Date(Math.max(...sessions.map((s) => s.startTime)));
  return `${count(sessions)}, the last one on ${last.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
}

/** Everything is stored on this device only, so let the lifter keep a copy elsewhere. */
export function BackupSection() {
  const { sessions, activeSession } = useTrainingStore();
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<ReturnType<typeof parseBackup> | 'unreadable' | null>(null);
  const close = () => setBackup(null);

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const { files } = e.target;
    const file = files?.[0];
    if (!file) return;
    try {
      setBackup(parseBackup(await file.text()));
    } catch {
      setBackup('unreadable');
    }
    if (input.current) input.current.value = ''; // so the same file can be picked again
  };

  return (
    <Section title="Backup" className="mt-10">
      <p className="mt-1 text-t15 text-soft [text-wrap:pretty]">
        Your training is only stored on this phone. Save a copy somewhere else now and then.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <SmallButton onClick={exportBackup}>Save a backup</SmallButton>
        <SmallButton onClick={() => input.current?.click()}>Restore a backup</SmallButton>
        <input ref={input} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={read} />
      </div>

      {backup === 'unreadable' && (
        <BottomSheet title="This isn’t a backup" onClose={close}>
          <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2">
            Choose a file that you saved with Lift Buddy. Nothing has changed.
          </p>
          <Pill onClick={close} className="w-full">OK</Pill>
        </BottomSheet>
      )}
      {backup && backup !== 'unreadable' && (
        <BottomSheet title="Replace your training?" onClose={close}>
          <p className="mx-1.5 mt-1 text-t17 !leading-normal text-ink-2">
            The backup has {describe(backup.sessions)}. This phone has {describe(sessions)}.
          </p>
          <p className="mx-1.5 mb-[22px] mt-3 text-t17 !leading-normal text-ink-2">
            The backup replaces everything on this phone, also your training maxes and your place in the program
            {activeSession ? ', and the workout you have open' : ''}.
          </p>
          <div className="flex flex-col gap-2">
            <Pill onClick={close}>Keep what I have</Pill>
            <Pill quiet onClick={() => { useTrainingStore.setState(backup); close(); }}>Use the backup</Pill>
          </div>
        </BottomSheet>
      )}
    </Section>
  );
}
