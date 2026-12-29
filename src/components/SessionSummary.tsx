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
import { ReviewExercise, reviewSession } from '@/lib/sessionReview';
import { sessionStats } from '@/lib/sessionStats';
import { dayTitle, formatKg, platesPerSide } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet, Pill, Section } from './kit';
import { Bumper } from './Bumper';
import { LoadedBar } from './LoadedBar';
import { ShareBest } from './ShareBest';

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
    program, sessions, trainingMaxes, loadingIncrement, showBuddy,
    finishSession, setSessionNote, setProgramCursor, restartProgram,
  } = useTrainingStore();
  /** Whether the sheet at the end of a block is open. Null until it has been. */
  const [blockDone, setBlockDone] = useState<boolean | null>(null);

  const stats = sessionStats(session);
  const place = useMemo(
    () => (session.programDayId ? findDayById(program, session.programDayId) : null),
    [program, session.programDayId],
  );
  const exercises = useMemo(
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

  const saveAndStay = () => {
    finishSession();
    onClose();
  };
  const saveAndGoOn = () => {
    // Ask before saving: saving ends the session, and this screen with it.
    if (next?.blockBoundaryCrossed) {
      setBlockDone(true);
      return;
    }
    finishSession();
    if (next?.next) setProgramCursor(next.next.blockIndex, next.next.weekIndex, next.next.dayIndex);
    onClose();
  };
  const chooseBlock = (choice: BlockBoundaryChoice) => {
    const cursor = place && computeBlockBoundaryChoice(program, place, choice);
    finishSession();
    if (cursor) setProgramCursor(cursor.blockIndex, cursor.weekIndex, cursor.dayIndex);
    onClose();
  };
  const saveAndRestart = () => {
    finishSession();
    restartProgram();
    onProgramComplete(newMaxes);
  };

  const lifts = exercises.filter((e) => e.lift);
  const others = exercises.filter((e) => !e.lift);
  // The buddy needs a bar to stand on, and comes out once.
  const buddyLift = showBuddy && lifts.find(({ lift }) => lift!.clearBest && platesPerSide(lift!.top.weight));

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

      {lifts.map((item) => <LiftReview key={item.exercise.id} item={item} withBuddy={item === buddyLift && !blockDone} still={blockDone !== null} />)}

      {others.length > 0 && (
        <Section title={lifts.length > 0 ? 'Other exercises' : 'What you did'} className="mt-10">
          <ul className="mt-0.5">
            {others.map((item) => <ExerciseRow key={item.exercise.id} item={item} />)}
          </ul>
        </Section>
      )}

      {next?.programComplete && Object.keys(newMaxes).length > 0 && (
        <Section title="Your new training maxes" className="mt-10">
          <ul className="mt-0.5 [container-type:inline-size]">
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
                  {showBuddy && max > before! && (
                    <svg aria-hidden="true" viewBox="-34 -34 68 68" className="buddy-still ml-auto size-11 shrink-0 [@container(max-width:14.25rem)]:hidden"><Bumper /></svg>
                  )}
                  <span className="min-w-[5.5rem] whitespace-nowrap text-right text-t24">
                    {formatKg(max)}<span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section title="Note" className="mt-10">
        <textarea
          aria-label="Note"
          value={session.note ?? ''}
          onChange={(e) => setSessionNote(e.target.value)}
          placeholder="How did it feel?"
          rows={2}
          className="mt-2.5 block w-full scroll-mb-32 resize-none rounded-box bg-box px-4 py-3.5 text-t17 !leading-normal outline-none placeholder:text-soft focus:ring-2 focus:ring-ink"
        />
      </Section>

      {nextDay && (
        <p className="mt-7 text-t15 text-soft [text-wrap:pretty]">
          Next: <span className="font-strong text-ink">{dayTitle(nextDay)}</span>,{' '}
          <span className="whitespace-nowrap">week {nextWeek.weekNumber}, day {next.next.dayIndex + 1}</span>
        </p>
      )}
      {next?.programComplete && (
        <p className="mt-7 text-t15 text-soft">You check your new maxes first. Then the program starts again at week 1.</p>
      )}
      {place && (
        <button type="button" onClick={saveAndStay} className="mt-3 min-h-12 text-t15 font-strong active:opacity-80">
          {next?.programComplete ? 'Save, start again later' : 'Save, and do this day again'}
        </button>
      )}
      {/* Stays in reach while the page scrolls, like the main action on the Train tab. */}
      <div className="pointer-events-none sticky bottom-0 -mx-5 bg-[linear-gradient(rgba(255,255,255,0),#fff_28px)] pb-[max(12px,env(safe-area-inset-bottom))] px-3 pt-7">
        <Pill onClick={next?.programComplete ? saveAndRestart : place ? saveAndGoOn : saveAndStay} className="pointer-events-auto w-full">
          {next?.programComplete ? 'Save and start again' : 'Save session'}
        </Pill>
      </div>

      {blockDone && place && (
        <BottomSheet withBuddy={showBuddy} title={`${place.block.name} is done`} onClose={() => setBlockDone(false)}>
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

/** A main lift: its top set as the bar that was loaded, and the rest in two lines. */
function LiftReview({ item: { exercise, sets, lift, different }, withBuddy, still }: { item: ReviewExercise; withBuddy: boolean; still: boolean }) {
  const { top, max, isBest, clearBest, compare } = lift!;
  const showBuddy = useTrainingStore((s) => s.showBuddy);
  const onlyTopSet = sets.length === 1 && !sets[0].includes(',');
  return (
    <section className="mt-9">
      <div className="flex items-center justify-between gap-3">
        <h2 className={`text-t20 ${isBest ? 'text-clay' : ''}`}>{exercise.name}{isBest && ', new best'}</h2>
        {isBest && (
          <ShareBest lift={exercise.name} weight={top.weight} reps={top.reps} withBuddy={showBuddy && clearBest} className="-my-2" />
        )}
      </div>
      <p className="mt-0.5 text-t44">
        {formatKg(top.weight)}
        <span className="text-t15 font-normal tracking-normal text-soft"> kg</span> × {top.reps}
      </p>
      <LoadedBar weight={top.weight} isBest={isBest} withBuddy={withBuddy} still={still} />
      {max && (
        <p className="text-t15 text-soft">
          <span className="text-ink">Estimated max <strong className="font-strong">{max} kg</strong></span>
          {compare && `, ${compare[0].toLowerCase()}${compare.slice(1)}`}
        </p>
      )}
      {!onlyTopSet && <SetsLine label="All sets" sets={sets} />}
      {different && <p className="text-t15 font-strong">{different}</p>}
    </section>
  );
}

function ExerciseRow({ item: { exercise, sets, different, readyForMore } }: { item: ReviewExercise }) {
  return (
    <li className="flex min-h-[62px] items-center justify-between gap-3 border-t border-line py-1.5 first:border-t-0">
      <span className="min-w-0">
        <span className="block text-t17 font-strong">{exercise.name}</span>
        <SetsLine sets={sets} />
      </span>
      {(different || readyForMore) && (
        <span className={`shrink-0 text-right text-t15 font-strong ${different ? 'text-soft' : 'text-gain'}`}>
          {different ?? 'Ready for more'}
        </span>
      )}
    </li>
  );
}

function SetsLine({ label, sets }: { label?: string; sets: string[] }) {
  return (
    <span className="flex flex-wrap gap-x-3 text-t15 text-soft">
      {sets.map((text, i) => <span key={i}>{i === 0 && label && `${label} `}{text}</span>)}
    </span>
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
