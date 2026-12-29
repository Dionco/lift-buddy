import { ReactNode, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Session, TrainingMaxes } from '@/types/training';
import { extractHeaviestSingles } from '@/lib/extractHeaviestSingles';
import { sessionTitle } from '@/lib/historyModel';
import {
  BlockBoundaryChoice,
  computeBlockBoundaryChoice,
  computeNextCursor,
  findDayById,
} from '@/lib/programCursor';
import { ReviewExercise, ReviewSet, reviewSession } from '@/lib/sessionReview';
import { sessionStats } from '@/lib/sessionStats';
import { daySummary, dayTitle, formatKg } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet, Pill, Section } from './kit';
import { LoadedBar } from './LoadedBar';

const MAXES = [
  { key: 'squat', name: 'Squat' },
  { key: 'bench', name: 'Bench Press' },
  { key: 'deadlift', name: 'Deadlift' },
] as const;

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
    program, sessions, trainingMaxes, loadingIncrement,
    finishSession, setProgramCursor, restartProgram,
  } = useTrainingStore();
  const [note, setNote] = useState(session.note ?? '');
  const [blockDone, setBlockDone] = useState(false);

  const stats = sessionStats(session);
  const place = useMemo(
    () => (session.programDayId ? findDayById(program, session.programDayId) : null),
    [program, session.programDayId],
  );
  const { exercises, verdict } = useMemo(
    () => reviewSession({ session, sessions, program, place, trainingMaxes, loadingIncrement }),
    [session, sessions, program, place, trainingMaxes, loadingIncrement],
  );
  // What comes after this Day. The session may belong to another Day than the
  // cursor's, so look from the Day itself.
  const next = place && computeNextCursor({
    ...program,
    currentBlockIndex: place.blockIndex,
    currentWeekIndex: place.weekIndex,
    currentDayIndex: place.dayIndex,
  });
  const nextWeek = next?.next && program.blocks[next.next.blockIndex].weeks[next.next.weekIndex];
  const nextDay = nextWeek?.days[next.next.dayIndex];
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

  const { readiness } = session;
  return (
    <main className="mx-auto max-w-[480px] px-5 pt-[max(6px,env(safe-area-inset-top))]">
      <button type="button" aria-label="Back to the workout" onClick={onBack} className="-ml-3 grid size-11 place-items-center">
        <ChevronLeft size={24} strokeWidth={2.2} />
      </button>
      <h1 className="mt-0.5 text-t36">{next?.programComplete ? 'Program done' : 'Session done'}</h1>
      <p className="mt-2 text-t17 !leading-normal text-ink-2">{sessionTitle(session.workoutName)}</p>
      <p className="text-t15 text-soft">
        {stats.completedSets} {stats.completedSets === 1 ? 'set' : 'sets'},{' '}
        {Math.round(stats.totalVolume).toLocaleString('en-GB')} kg in total, {stats.durationMinutes ?? 0}{' '}
        {stats.durationMinutes === 1 ? 'minute' : 'minutes'}
      </p>
      {verdict && <p className="mt-3.5 text-t17 font-strong [text-wrap:pretty]">{verdict}</p>}

      <div className="mt-7">
        {exercises.map((item) => <ExerciseReview key={item.exercise.id} item={item} />)}
      </div>

      {nextDay && (
        <section className="mt-2 rounded-box bg-box px-4 py-3.5">
          <h2 className="text-t15 text-soft">Next, week {nextWeek.weekNumber}, day {next.next.dayIndex + 1}</h2>
          <p className="text-t17 font-strong [text-wrap:balance]">{dayTitle(nextDay)}</p>
          <p className="text-t15 text-soft [text-wrap:pretty]">{daySummary(nextDay).replace(/ × /g, '\u00a0×\u00a0')}</p>
        </section>
      )}

      {next?.programComplete && Object.keys(newMaxes).length > 0 && (
        <Section title="Your new training maxes">
          <ul className="mt-0.5">
            {MAXES.map(({ key, name }) => {
              const max = newMaxes[key];
              const before = trainingMaxes?.[key];
              return max === undefined ? null : (
                <li key={key} className="flex min-h-[62px] items-center justify-between gap-3 border-t border-line py-1.5 first:border-t-0">
                  <span>
                    <span className="block text-t17 font-strong">{name}</span>
                    {before !== undefined && (
                      <span className="block text-t15 text-soft">{before === max ? 'Same as before' : `Was ${formatKg(before)} kg`}</span>
                    )}
                  </span>
                  <span className="whitespace-nowrap text-t24">
                    {formatKg(max)}<span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section title="Note">
        {readiness && (
          <p className="mt-1 text-t15 text-soft">
            Before you started: {readiness.sleep} {readiness.sleep === 1 ? 'hour' : 'hours'} of sleep,{' '}
            <span className="whitespace-nowrap">energy {readiness.energy} of 5,</span>{' '}
            <span className="whitespace-nowrap">soreness {readiness.soreness} of 5</span>
          </p>
        )}
        <textarea
          aria-label="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="How did it feel?"
          rows={3}
          className="mt-2.5 block w-full scroll-mb-32 resize-none rounded-box bg-box px-4 py-3.5 text-t17 !leading-normal outline-none placeholder:text-soft focus:ring-2 focus:ring-ink"
        />
      </Section>

      {next?.programComplete ? (
        <>
          <p className="mb-4 mt-7 text-t17 !leading-normal text-ink-2">
            Your heaviest lifts today can be your new training maxes. You check them first, then the program starts again
            at week 1.
          </p>
          <Pill quiet onClick={saveAndStay} className="w-full">Save, start again later</Pill>
        </>
      ) : (
        place && <Pill quiet onClick={saveAndStay} className="mt-7 w-full">Save, and do this day again</Pill>
      )}
      {/* Stays in reach while the page scrolls, like the main action on the Train tab. */}
      <div className="pointer-events-none sticky bottom-0 -mx-5 bg-[linear-gradient(rgba(255,255,255,0),#fff_28px)] pb-[max(12px,env(safe-area-inset-bottom))] px-3 pt-7">
        <Pill onClick={next?.programComplete ? saveAndRestart : place ? saveAndGoOn : saveAndStay} className="pointer-events-auto w-full">
          {next?.programComplete ? 'Save and start again' : 'Save session'}
        </Pill>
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

function ExerciseReview({ item }: { item: ReviewExercise }) {
  const { exercise, sets, lift, extra, skipped, next } = item;
  const aside = extra ? 'Extra' : skipped ? 'Skipped' : null;
  return (
    <section className="border-t border-line py-[18px] first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`text-t20 ${lift?.isBest ? 'text-clay' : ''}`}>{exercise.name}{lift?.isBest && ', new best'}</h2>
        {aside && <span className="shrink-0 text-t15 font-strong">{aside}</span>}
      </div>
      {lift && (
        <>
          <p className="mt-1 text-t44">
            {formatKg(lift.top.weight)}
            <span className="text-t15 font-normal tracking-normal text-soft"> kg</span> × {lift.top.reps}
          </p>
          <LoadedBar weight={lift.top.weight} isBest={lift.isBest} />
          {lift.max && <p className="text-t17">Estimated max <strong className="font-strong">{lift.max} kg</strong></p>}
          {lift.compare && <p className="text-t15 text-soft">{lift.compare}</p>}
        </>
      )}
      <ol className="mt-2.5 grid grid-cols-4 gap-1.5">
        {sets.map((set) => <SetTile key={set.id} set={set} />)}
      </ol>
      {next && (
        <p className={`mt-2.5 text-t15 ${next.heavier ? 'font-strong text-gain' : 'text-soft'}`}>Next time: {next.text}</p>
      )}
    </section>
  );
}

/** Pale is recorded, solid a new best, a black edge fewer reps than planned, dashed not done. */
function SetTile({ set: { log, planReps, short, isBest } }: { set: ReviewSet }) {
  const tile = 'flex min-h-[74px] flex-col items-center justify-center rounded-row px-0.5 py-2 text-center text-t14 !leading-tight';
  const plan = planReps?.replace('-', '–');
  if (!log) {
    return (
      <li className={`${tile} border-[1.5px] border-dashed border-faint text-soft`}>
        <span className="sr-only">Not done: </span>
        {plan === 'MR' ? 'Max reps' : `× ${plan}`}
      </li>
    );
  }
  const look = isBest ? 'bg-clay text-white' : short ? 'ring-[1.5px] ring-inset ring-ink' : 'bg-clay-pale';
  const detail = isBest ? '' : 'text-ink-2';
  const reps = <>{log.reps}{short && <> <span className="whitespace-nowrap">of {plan}</span></>}</>;
  return (
    <li className={`${tile} ${look}`}>
      <span className="text-t20">{log.weight > 0 ? formatKg(log.weight) : reps}</span>
      <span className={detail}>{log.reps === 0 ? 'missed' : log.weight > 0 ? <>×{'\u00a0'}{reps}</> : 'reps'}</span>
      {log.reps > 0 && <span className={detail}>RPE {log.rpe}</span>}
    </li>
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
