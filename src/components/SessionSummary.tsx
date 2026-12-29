import { ReactNode, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { diffSessionAgainstDay, Session, TrainingMaxes } from '@/types/training';
import { countsForEstimate } from '@/lib/e1rm';
import { extractHeaviestSingles } from '@/lib/extractHeaviestSingles';
import { buildHistoryModel } from '@/lib/historyModel';
import {
  BlockBoundaryChoice,
  computeBlockBoundaryChoice,
  computeNextCursor,
  findDayById,
} from '@/lib/programCursor';
import { formatKg, planText, setText } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet, Pill, Section } from './kit';

interface SessionSummaryProps {
  session: Session;
  /** Not done after all: nothing is saved yet, so go back to the workout. */
  onBack: () => void;
  /** The session is saved; go back to the tabs. */
  onClose: () => void;
  /** Test day is saved and the program restarted; check these new maxes. */
  onProgramComplete: (projection: Partial<TrainingMaxes>) => void;
}

export function SessionSummary({ session, onBack, onClose, onProgramComplete }: SessionSummaryProps) {
  const {
    program, sessions, loadingIncrement,
    finishSession, setProgramCursor, restartProgram,
  } = useTrainingStore();
  const [note, setNote] = useState(session.note ?? '');
  const [blockDone, setBlockDone] = useState(false);

  const { stats, title, prs, deltas, mainLifts } = useMemo(
    () => buildHistoryModel([...sessions, session]).get(session.id)!,
    [sessions, session],
  );
  const lifts = mainLifts.filter((l) => countsForEstimate(l.top));
  const place = session.programDayId ? findDayById(program, session.programDayId) : null;
  const diff = place && diffSessionAgainstDay(session, place.day);
  // What comes after this Day. The session may belong to another Day than the
  // cursor's, so look from the Day itself.
  const next = place && computeNextCursor({
    ...program,
    currentBlockIndex: place.blockIndex,
    currentWeekIndex: place.weekIndex,
    currentDayIndex: place.dayIndex,
  });
  const newMaxes = useMemo(() => extractHeaviestSingles(session, loadingIncrement), [session, loadingIncrement]);

  const save = () => finishSession(note.trim() || undefined);
  const saveAndStay = () => {
    save();
    onClose();
  };
  const saveAndGoOn = () => {
    // Ask before saving: saving ends the session, and this screen with it.
    if (next?.blockBoundaryCrossed) {
      setBlockDone(true);
      return;
    }
    save();
    if (next?.next) setProgramCursor(next.next.blockIndex, next.next.weekIndex, next.next.dayIndex);
    onClose();
  };
  const chooseBlock = (choice: BlockBoundaryChoice) => {
    const cursor = place && computeBlockBoundaryChoice(program, place, choice);
    save();
    if (cursor) setProgramCursor(cursor.blockIndex, cursor.weekIndex, cursor.dayIndex);
    onClose();
  };
  const saveAndRestart = () => {
    save();
    restartProgram();
    onProgramComplete(newMaxes);
  };

  const differences: { name: string; detail: string }[] = diff
    ? [
        ...diff.skipped.map((pe) => ({ name: pe.exercise.name, detail: `Skipped ${planText(pe.prescription)}` })),
        ...diff.missedReps.map((m) => ({
          name: m.exercise.name,
          detail: `${formatKg(m.setLog.weight)} kg: ${m.setLog.reps} of ${m.prescribedReps} reps`,
        })),
        ...diff.bonus.map((log) => ({
          name: log.exercise.name,
          detail: `Extra, ${log.sets.length} ${log.sets.length === 1 ? 'set' : 'sets'}`,
        })),
      ]
    : [];

  return (
    <main className="mx-auto max-w-[480px] px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(6px,env(safe-area-inset-top))]">
      <button type="button" aria-label="Back to the workout" onClick={onBack} className="-ml-3 grid size-11 place-items-center">
        <ChevronLeft size={24} strokeWidth={2.2} />
      </button>
      <h1 className="mt-0.5 text-t36">{next?.programComplete ? 'Program done' : 'Session done'}</h1>
      <p className="mt-2 text-t17 !leading-normal text-ink-2">
        {title}
      </p>
      <p className="text-t15 text-soft">
        {stats.completedSets} {stats.completedSets === 1 ? 'set' : 'sets'},{' '}
        {Math.round(stats.totalVolume).toLocaleString('en-GB')} kg in total, {stats.durationMinutes ?? 0} minutes
      </p>

      {lifts.length > 0 && (
        <Section title="Estimated max">
          <ul className="mt-0.5">
            {lifts.map(({ exercise, top, e1rm }) => {
              const best = prs.includes(exercise.name);
              const delta = deltas[exercise.name];
              return (
                <li key={exercise.id} className={best ? 'my-1.5 rounded-box bg-clay px-4 py-3.5 text-white' : 'border-t border-line py-3.5 first:border-t-0'}>
                  <span className="block text-t17 font-strong">{exercise.name}{best && ', new best'}</span>
                  <span className="block text-t44">
                    {Math.round(e1rm)}
                    <span className={`text-t15 font-normal tracking-normal ${best ? '' : 'text-soft'}`}> kg</span>
                  </span>
                  <span className={`block text-t15 ${best ? '' : 'text-soft'}`}>
                    {setText(top)}
                    {delta !== undefined && Math.round(delta) !== 0 &&
                      `. ${Math.round(Math.abs(delta))} kg ${delta > 0 ? 'more' : 'less'} than last time`}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {differences.length > 0 && (
        <Section title="Different from the plan">
          <ul className="mt-0.5">
            {differences.map(({ name, detail }, i) => (
              <li key={i} className="flex min-h-[62px] flex-col justify-center border-t border-line py-1.5 first:border-t-0">
                <span className="text-t17 font-strong">{name}</span>
                <span className="text-t15 text-soft">{detail}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Note">
        <textarea
          aria-label="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="How did it feel?"
          rows={3}
          className="mt-2.5 block w-full resize-none rounded-box bg-box px-4 py-3.5 text-t17 !leading-normal outline-none placeholder:text-soft focus:ring-2 focus:ring-ink"
        />
      </Section>

      <div className="mt-7 flex flex-col gap-2">
        {next?.programComplete ? (
          <>
            <p className="mb-2 text-t17 !leading-normal text-ink-2">
              Your heaviest lifts today can be your new training maxes. You check them first, then the program starts again
              at week 1.
            </p>
            <Pill onClick={saveAndRestart}>Save and start again</Pill>
            <Pill quiet onClick={saveAndStay}>Save, start again later</Pill>
          </>
        ) : place ? (
          <>
            <Pill onClick={saveAndGoOn}>Save session</Pill>
            <Pill quiet onClick={saveAndStay}>Save, and do this day again</Pill>
          </>
        ) : (
          <Pill onClick={saveAndStay}>Save session</Pill>
        )}
      </div>

      {blockDone && place && (
        <BottomSheet title={`${place.block.name} is done`} onClose={() => setBlockDone(false)}>
          <p className="mx-1.5 mb-3 mt-1 text-t17 !leading-normal text-ink-2">What do you want to do next?</p>
          <div className="flex flex-col gap-2">
            <Pill onClick={() => chooseBlock('advance')}>
              Go on to {program.blocks[place.blockIndex + 1]?.name.toLowerCase()}
            </Pill>
            <BlockChoice onClick={() => chooseBlock('deload')} title="Take an easy week first">
              Week {place.week.weekNumber} again. Do about half the sets.
            </BlockChoice>
            <BlockChoice onClick={() => chooseBlock('repeat')} title={`Repeat ${place.block.name.toLowerCase()}`}>
              Back to week {place.block.weeks[0].weekNumber}, day 1.
            </BlockChoice>
          </div>
        </BottomSheet>
      )}
    </main>
  );
}

function BlockChoice({ title, children, onClick }: { title: string; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[68px] rounded-[34px] bg-box px-6 py-2 text-center active:opacity-80">
      <span className="block text-t17 font-strong">{title}</span>
      <span className="block text-t15 text-soft">{children}</span>
    </button>
  );
}
