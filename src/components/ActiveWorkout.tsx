import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Ellipsis, Minus, Plus, Trash2 } from 'lucide-react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { useNow } from '@/hooks/useNow';
import { Exercise, SetLog } from '@/types/training';
import { suggestRest } from '@/lib/restTimer';
import { SetRef, SlotSet, WorkoutSlot, backoffSets, buildSlots, formatKg, nextSet } from '@/lib/workoutPlan';
import { AddExerciseSheet } from './AddExerciseSheet';
import { RestBar } from './RestBar';
import { Field, RateSheet, TypeSheet } from './SetSheets';
import { BottomSheet, Clock, Pill } from './kit';

export interface SessionStats {
  doneSets: number;
  totalSets: number;
  currentExerciseName?: string;
}

interface ActiveWorkoutProps {
  onFinish: () => void;
  onMinimize: () => void;
  /** Leave without saving; offered when nothing is logged. */
  onDiscard: () => void;
  onStatsChange?: (stats: SessionStats) => void;
}

type OpenSheet =
  | ({ kind: 'rate' } & SetRef)
  | ({ kind: 'type'; field: Field; thenRate: boolean } & SetRef)
  | { kind: 'menu'; slot: number }
  | { kind: 'finish' }
  | { kind: 'add' };

const ROW = 'grid grid-cols-[12px_minmax(0,142fr)_minmax(0,124fr)_52px] items-center gap-x-2';

export function ActiveWorkout({ onFinish, onMinimize, onDiscard, onStatsChange }: ActiveWorkoutProps) {
  const activeSession = useTrainingStore((s) => s.activeSession);
  const sessions = useTrainingStore((s) => s.sessions);
  const program = useTrainingStore((s) => s.program);
  const trainingMaxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const { updateSet, addExercise, addSetToExercise, removeSet, removeExercise, reorderExercises, setSetCount, lowerTrainingMax, startRest, endRest } =
    useTrainingStore.getState();

  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const close = () => setSheet(null);

  const slots = useMemo(() => {
    const today =
      program.blocks[program.currentBlockIndex]?.weeks[program.currentWeekIndex]?.days[program.currentDayIndex];
    return buildSlots({
      logs: activeSession?.exercises ?? [],
      day: today && today.id === activeSession?.programDayId ? today : undefined,
      sessions,
      trainingMaxes,
      loadingIncrement,
    });
  }, [activeSession?.exercises, activeSession?.programDayId, program, sessions, trainingMaxes, loadingIncrement]);

  const next = nextSet(slots);
  const totalSets = slots.reduce((n, s) => n + s.sets.length, 0);
  const doneSets = slots.reduce((n, s) => n + s.sets.filter((x) => x.done).length, 0);
  const currentName = (next ? slots[next.slot] : slots[0])?.exercise.name;

  useEffect(() => {
    onStatsChange?.({ doneSets, totalSets, currentExerciseName: currentName });
  }, [doneSets, totalSets, currentName, onStatsChange]);

  // Bring the next set into view when it changes, without moving a list the
  // lifter can already see it in.
  const nextRow = useRef<HTMLLIElement>(null);
  const nextKey = next && `${slots[next.slot].log.id}/${slots[next.slot].sets[next.set].id}`;
  useEffect(() => {
    nextRow.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [nextKey]);

  // ─── Changes ─────────────────────────────────────────────────────────────

  const changeWeight = ({ slot, set }: SetRef, weight: number) => {
    const { sets } = slots[slot];
    const old = sets[set].weight;
    sets.forEach((s, i) => {
      if (i === set || (i > set && !s.done && s.weight === old)) updateSet(slot, i, { weight });
    });
  };

  /** The reps of a max-rep set decide how many back-off sets follow. */
  const syncBackoff = (slot: number, maxReps: number | null) => {
    const { backoffSlot } = slots[slot];
    if (backoffSlot === null) return;
    setSetCount(backoffSlot, maxReps === null ? slots[backoffSlot].prescription!.sets : backoffSets(maxReps));
  };

  const changeReps = ({ slot, set }: SetRef, reps: number) => {
    const { sets } = slots[slot];
    sets.forEach((s, i) => {
      if (i === set || (i > set && !s.done && s.reps === null)) updateSet(slot, i, { reps });
    });
    if (sets[set].done) syncBackoff(slot, reps);
  };

  const rate = ({ slot: slotIndex, set: setIndex }: SetRef, reps: number, rpe: number) => {
    const slot = slots[slotIndex];
    const set = slot.sets[setIndex];
    const patch: Partial<SetLog> = { weight: set.weight ?? 0, reps, rpe, completed: true };
    // Correcting a logged set keeps its time and leaves the rest running (ADR-0014).
    if (!set.done) patch.timestamp = Date.now();
    updateSet(slotIndex, setIndex, patch);
    syncBackoff(slotIndex, reps);
    if (!set.done) {
      const after = useTrainingStore.getState().activeSession?.exercises ?? [];
      const moreHere = after[slotIndex]?.sets.some((s) => !s.completed);
      const moreToday = after.some((e) => e.sets.some((s) => !s.completed));
      const fixed = moreHere ? slot.prescription?.restSeconds : undefined;
      if (moreToday) startRest(fixed ?? suggestRest(reps, slot.exercise));
      else endRest();
    }
    close();
  };

  const clear = ({ slot, set }: SetRef) => {
    updateSet(slot, set, { completed: false, rpe: 0 });
    syncBackoff(slot, null);
    close();
  };

  const askRpe = (ref: SetRef) => {
    const s = slots[ref.slot].sets[ref.set];
    if (s.weight === null) setSheet({ kind: 'type', field: 'weight', thenRate: true, ...ref });
    else if (s.reps === null) setSheet({ kind: 'type', field: 'reps', thenRate: true, ...ref });
    else setSheet({ kind: 'rate', ...ref });
  };

  const addExercises = (exercises: Exercise[]) => {
    exercises.forEach((exercise) => {
      const before = sessions
        .find((s) => s.exercises.some((e) => e.exercise.id === exercise.id))
        ?.exercises.find((e) => e.exercise.id === exercise.id)?.sets.length;
      addExercise({ exercise, sets: [] });
      setSetCount(useTrainingStore.getState().activeSession!.exercises.length - 1, before || 1);
    });
    close();
  };

  if (!activeSession) return null;

  const sheetSlot = sheet && 'slot' in sheet ? slots[sheet.slot] : undefined;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-white font-grotesk text-ink antialiased">
      <div className="z-10 shrink-0 border-b border-line bg-white">
        <div className="mx-auto max-w-[480px]">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center pl-2 pr-2.5 pt-1.5">
            <button type="button" aria-label="Minimise session" onClick={onMinimize} className="grid size-11 place-items-center">
              <ChevronDown size={26} strokeWidth={2.2} />
            </button>
            <span className="text-t15 text-soft">
              <Elapsed since={activeSession.startTime} />, {doneSets} of {totalSets} sets
            </span>
            <button
              type="button"
              onClick={() => (doneSets === totalSets && doneSets > 0 ? onFinish() : setSheet({ kind: 'finish' }))}
              className="min-h-11 justify-self-end px-2.5 text-t17 font-strong"
            >
              Finish
            </button>
          </header>
          {slots.length > 0 && (
            <div aria-hidden="true" className={`${ROW} px-[18px] pb-1.5 text-center text-t15 text-soft`}>
              <span />
              <span>kg</span>
              <span>reps</span>
              <span>RPE</span>
            </div>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[480px] px-2.5 pb-[calc(144px+env(safe-area-inset-bottom))] pt-2.5">
          {slots.map((slot, i) => (
            <ExerciseBox
              key={slot.log.id}
              slot={slot}
              step={loadingIncrement}
              next={next?.slot === i ? next.set : null}
              nextRow={nextRow}
              onMenu={() => setSheet({ kind: 'menu', slot: i })}
              onWeight={(set, kg) => changeWeight({ slot: i, set }, kg)}
              onReps={(set, reps) => changeReps({ slot: i, set }, reps)}
              onType={(set, field) => setSheet({ kind: 'type', slot: i, set, field, thenRate: false })}
              onRpe={(set) => askRpe({ slot: i, set })}
              onAddSet={() => addSetToExercise(i)}
              onLowerMax={() => slot.lowerMax && lowerTrainingMax(i, slot.lowerMax.lift)}
            />
          ))}
          <div className="px-2.5 pt-0.5">
            {slots.length === 0 && <p className="pb-2 pt-6 text-t17 text-ink-2">Add the first exercise you want to do.</p>}
            <button type="button" onClick={() => setSheet({ kind: 'add' })} className="flex min-h-12 items-center gap-2 text-t15 font-strong">
              <Plus size={18} strokeWidth={2.4} />
              Add exercise
            </button>
            <Pill
              quiet
              className="mt-2.5 w-full"
              onClick={() => (doneSets === totalSets && doneSets > 0 ? onFinish() : setSheet({ kind: 'finish' }))}
            >
              Finish session
            </Pill>
          </div>
        </div>
      </div>

      <RestBar next={next ? setName(slots[next.slot], next.set) : ''} />

      {sheet?.kind === 'rate' && sheetSlot?.sets[sheet.set] && (
        <RateSheet
          slot={sheetSlot}
          set={sheetSlot.sets[sheet.set]}
          backoff={sheetSlot.backoffSlot !== null ? slots[sheetSlot.backoffSlot].prescription : undefined}
          onReps={(reps) => changeReps(sheet, reps)}
          onRate={(reps, rpe) => rate(sheet, reps, rpe)}
          onClear={() => clear(sheet)}
          onClose={close}
        />
      )}
      {sheet?.kind === 'type' && sheetSlot?.sets[sheet.set] && (
        <TypeSheet
          slot={sheetSlot}
          setIndex={sheet.set}
          field={sheet.field}
          needsBoth={sheet.thenRate}
          onDone={({ weight, reps }) => {
            if (weight != null) changeWeight(sheet, weight);
            if (reps != null) changeReps(sheet, reps);
            setSheet(sheet.thenRate ? { kind: 'rate', slot: sheet.slot, set: sheet.set } : null);
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === 'menu' && sheetSlot && (
        <ExerciseMenu
          slot={sheetSlot}
          first={sheet.slot === 0}
          last={sheet.slot === slots.length - 1}
          onAddSet={() => addSetToExercise(sheet.slot)}
          onRemoveSet={() => removeSet(sheet.slot, sheetSlot.sets.length - 1)}
          onMove={(by) => reorderExercises(sheet.slot, sheet.slot + by)}
          onRemove={() => removeExercise(sheet.slot)}
          onClose={close}
        />
      )}
      {sheet?.kind === 'finish' && (
        <FinishSheet done={doneSets} total={totalSets} onFinish={onFinish} onDiscard={onDiscard} onClose={close} />
      )}
      {sheet?.kind === 'add' && (
        <AddExerciseSheet
          sessions={sessions}
          existingIds={slots.map((s) => s.exercise.id)}
          onClose={close}
          onAdd={addExercises}
        />
      )}
    </div>
  );
}

function setName(slot: WorkoutSlot, set: number): string {
  const { label } = slot.sets[set];
  return `${label[0].toUpperCase()}${label.slice(1)}, ${slot.exercise.name}`;
}

function Elapsed({ since }: { since: number }) {
  return <Clock seconds={(useNow() - since) / 1000} className="font-strong text-ink" />;
}

// ─── One exercise ──────────────────────────────────────────────────────────

interface ExerciseBoxProps {
  slot: WorkoutSlot;
  step: number;
  next: number | null;
  nextRow: React.RefObject<HTMLLIElement>;
  onMenu: () => void;
  onWeight: (set: number, kg: number) => void;
  onReps: (set: number, reps: number) => void;
  onType: (set: number, field: Field) => void;
  onRpe: (set: number) => void;
  onAddSet: () => void;
  onLowerMax: () => void;
}

function ExerciseBox({ slot, step, next, nextRow, onMenu, onWeight, onReps, onType, onRpe, onAddSet, onLowerMax }: ExerciseBoxProps) {
  const { exercise, plan, lastTime, aim, estimate, note, lowerMax } = slot;
  return (
    <section className="mb-2.5 rounded-box bg-box px-2 pb-1.5 pt-3">
      <div className="flex items-start pb-1.5 pl-1.5">
        <div className="min-w-0 flex-1 [text-wrap:pretty]">
          <h2 className="text-t20">{exercise.name}</h2>
          {plan && <p className="mt-0.5 text-t15 font-medium">{plan}</p>}
          {(lastTime || aim) && (
            <p className="mt-px text-t15 text-soft">
              {lastTime}
              {lastTime && aim && '. '}
              {aim && <b className="font-strong text-ink">{aim}</b>}
            </p>
          )}
          {estimate && (
            <p className="mt-px text-t15 text-soft">
              Estimated max today <b className="font-strong text-ink">{estimate.today} kg</b>
              {estimate.last !== null && `, last time ${estimate.last}`}
            </p>
          )}
          {note && <p className="mt-1.5 text-t15">{note}</p>}
          {lowerMax && (
            <button type="button" onClick={onLowerMax} className="mb-1 mt-2 min-h-11 rounded-full bg-white px-[18px] text-t15 font-strong active:bg-track">
              Lower {lowerMax.lift.toLowerCase()} max to {formatKg(lowerMax.to)} kg
            </button>
          )}
        </div>
        <button type="button" aria-label={`More for ${exercise.name}`} onClick={onMenu} className="-mt-2.5 grid h-11 w-[52px] shrink-0 place-items-center">
          <Ellipsis size={22} strokeWidth={2.2} />
        </button>
      </div>
      <ol>
        {slot.sets.map((set, i) => (
          <SetRow
            key={set.id}
            ref_={next === i ? nextRow : undefined}
            name={`${exercise.name} ${set.label}`}
            n={i + 1}
            set={set}
            isNext={next === i}
            step={step}
            onWeight={(kg) => onWeight(i, kg)}
            onReps={(reps) => onReps(i, reps)}
            onType={(field) => onType(i, field)}
            onRpe={() => onRpe(i)}
          />
        ))}
      </ol>
      {!slot.prescription && (
        <button type="button" onClick={onAddSet} className="ml-1.5 flex min-h-11 items-center gap-2 text-t15 font-strong">
          <Plus size={18} strokeWidth={2.4} />
          Add set
        </button>
      )}
    </section>
  );
}

interface SetRowProps {
  ref_?: React.RefObject<HTMLLIElement>;
  /** Exercise and set, for screen readers: every control says what it belongs to. */
  name: string;
  n: number;
  set: SlotSet;
  isNext: boolean;
  step: number;
  onWeight: (kg: number) => void;
  onReps: (reps: number) => void;
  onType: (field: Field) => void;
  onRpe: () => void;
}

function SetRow({ ref_, name, n, set, isNext, step, onWeight, onReps, onType, onRpe }: SetRowProps) {
  const { weight, reps, rpe, done } = set;
  const plain = 'h-12 touch-manipulation text-center text-t20 !leading-none';
  return (
    <li ref={ref_} className={`${ROW} min-h-[54px] scroll-mb-[calc(150px+env(safe-area-inset-bottom))] scroll-mt-4`}>
      <span className={`text-t15 ${isNext ? 'font-strong' : 'text-soft'}`}>{n}</span>
      {done ? (
        <>
          <button type="button" aria-label={`${name}, ${formatKg(weight ?? 0)} kg, change`} onClick={() => onType('weight')} className={plain}>
            {formatKg(weight ?? 0)}
          </button>
          <button
            type="button"
            aria-label={`${name}, ${reps === 0 ? 'missed' : `${reps} reps`}, change`}
            onClick={() => (reps === 0 ? onRpe() : onType('reps'))}
            className={plain}
          >
            {reps === 0 ? <span className="text-t15 font-strong">Missed</span> : reps}
          </button>
          <button
            type="button"
            aria-label={`${name}, RPE ${rpe}, change or clear`}
            onClick={onRpe}
            className={`${plain} rounded-row bg-clay-pale text-clay`}
          >
            {rpe}
          </button>
        </>
      ) : (
        <>
          <Stepper
            name={`${name}, weight`}
            value={weight === null ? null : formatKg(weight)}
            unit=" kg"
            outlined={isNext}
            onLess={() => (weight === null ? onType('weight') : onWeight(Math.max(step, +(weight - step).toFixed(2))))}
            onMore={() => (weight === null ? onType('weight') : onWeight(+(weight + step).toFixed(2)))}
            onType={() => onType('weight')}
          />
          <Stepper
            name={`${name}, reps`}
            value={reps === null ? null : String(reps)}
            outlined={isNext}
            onLess={() => (reps === null ? onType('reps') : onReps(Math.max(1, reps - 1)))}
            onMore={() => (reps === null ? onType('reps') : onReps(reps + 1))}
            onType={() => onType('reps')}
          />
          <button
            type="button"
            aria-label={`${name}, rate and log`}
            onClick={onRpe}
            className={`h-12 touch-manipulation rounded-row text-t15 font-strong ${isNext ? 'bg-ink text-white active:opacity-80' : 'bg-white active:bg-track'}`}
          >
            RPE
          </button>
        </>
      )}
    </li>
  );
}

interface StepperProps {
  name: string;
  value: string | null;
  unit?: string;
  outlined: boolean;
  onLess: () => void;
  onMore: () => void;
  onType: () => void;
}

function Stepper({ name, value, unit = '', outlined, onLess, onMore, onType }: StepperProps) {
  // Under 360px there is no room for the buttons next to a weight like 142.5;
  // tapping the number still opens the keypad.
  const button =
    'grid h-12 w-11 shrink-0 touch-manipulation place-items-center rounded-row active:bg-track max-[359px]:hidden';
  return (
    <span className={`flex h-12 items-center rounded-row bg-white ${outlined ? 'ring-1 ring-inset ring-edge' : ''}`}>
      <button type="button" aria-label={`${name}, less`} onClick={onLess} className={button}>
        <Minus size={18} strokeWidth={2.4} />
      </button>
      <button
        type="button"
        aria-label={`${name} ${value === null ? 'not filled in' : `${value}${unit}`}, type a number`}
        onClick={onType}
        className="flex h-12 min-w-0 flex-1 touch-manipulation items-center justify-center text-t20 !leading-none"
      >
        {/* A long weight may run into the blank edge of the buttons, never wrap. */}
        <span className="whitespace-nowrap">{value ?? <span className="text-soft">–</span>}</span>
      </button>
      <button type="button" aria-label={`${name}, more`} onClick={onMore} className={button}>
        <Plus size={18} strokeWidth={2.4} />
      </button>
    </span>
  );
}

// ─── Sheets that belong to the whole screen ────────────────────────────────

interface ExerciseMenuProps {
  slot: WorkoutSlot;
  first: boolean;
  last: boolean;
  onAddSet: () => void;
  onRemoveSet: () => void;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
  onClose: () => void;
}

function ExerciseMenu({ slot, first, last, onAddSet, onRemoveSet, onMove, onRemove, onClose }: ExerciseMenuProps) {
  const [removing, setRemoving] = useState(false);
  const { name } = slot.exercise;
  const logged = slot.sets.filter((s) => s.done).length;
  const planned = !!slot.prescription;
  const lastSet = slot.sets[slot.sets.length - 1];

  if (removing) {
    return (
      <BottomSheet title={planned ? `Skip ${name}?` : `Remove ${name}?`} onClose={onClose}>
        <p className="mx-1.5 mb-[22px] mt-1 text-t17 leading-normal text-ink-2">
          {logged > 0 && `The ${logged === 1 ? 'set' : `${logged} sets`} you logged will be deleted. `}
          {planned ? 'It will show as skipped in your summary.' : 'It leaves this session.'}
        </p>
        <div className="flex flex-col gap-2">
          <Pill onClick={onClose}>Keep it</Pill>
          <Pill quiet onClick={() => { onRemove(); onClose(); }}>
            {planned ? 'Skip it today' : 'Remove it'}
          </Pill>
        </div>
      </BottomSheet>
    );
  }

  const item = (icon: ReactNode, label: string, act: () => void, stay = false) => (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        onClick={() => { act(); if (!stay) onClose(); }}
        className="flex min-h-14 w-full items-center gap-3.5 px-1.5 text-left text-t17"
      >
        {icon}
        {label}
      </button>
    </li>
  );
  const icon = { size: 20, strokeWidth: 2.2 };
  return (
    <BottomSheet title={name} onClose={onClose}>
      <ul className="mt-2">
        {item(<Plus {...icon} />, 'Add a set', onAddSet)}
        {slot.sets.length > 1 && !lastSet.done && item(<Minus {...icon} />, `Remove set ${slot.sets.length}`, onRemoveSet)}
        {!first && item(<ArrowUp {...icon} />, 'Move up', () => onMove(-1))}
        {!last && item(<ArrowDown {...icon} />, 'Move down', () => onMove(1))}
        {item(<Trash2 {...icon} />, planned ? 'Skip this exercise' : 'Remove this exercise', () => setRemoving(true), true)}
      </ul>
    </BottomSheet>
  );
}

interface FinishSheetProps {
  done: number;
  total: number;
  onFinish: () => void;
  onDiscard: () => void;
  onClose: () => void;
}

function FinishSheet({ done, total, onFinish, onDiscard, onClose }: FinishSheetProps) {
  const open = total - done;
  const nothing = done === 0;
  const [discarding, setDiscarding] = useState(false);
  if (discarding) {
    return (
      <BottomSheet title="Discard this workout?" onClose={onClose}>
        <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2">
          The {done === 1 ? 'set' : `${done} sets`} you logged {done === 1 ? 'is' : 'are'} gone for good.
        </p>
        <div className="flex flex-col gap-2">
          <Pill onClick={onClose}>Keep training</Pill>
          <Pill quiet onClick={onDiscard}>Discard workout</Pill>
        </div>
      </BottomSheet>
    );
  }
  return (
    <BottomSheet title={nothing ? 'Nothing logged yet' : 'Finish now?'} onClose={onClose}>
      <p className="mx-1.5 mb-[22px] mt-1 text-t17 leading-normal text-ink-2">
        {nothing
          ? 'You can stop here. Nothing is saved.'
          : `${open} of ${total} sets ${open === 1 ? 'is' : 'are'} not done. Only the ${done === 1 ? 'set' : `${done} sets`} you logged ${done === 1 ? 'is' : 'are'} saved.`}
      </p>
      <div className="flex flex-col gap-2">
        <Pill onClick={onClose}>Keep training</Pill>
        {nothing ? (
          <Pill quiet onClick={onDiscard}>Stop without saving</Pill>
        ) : (
          <>
            <Pill quiet onClick={onFinish}>Finish with {done === 1 ? '1 set' : `${done} sets`}</Pill>
            <button type="button" onClick={() => setDiscarding(true)} className="min-h-11 text-t15 text-soft">
              Discard this workout
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
