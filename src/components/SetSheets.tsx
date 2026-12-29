import { ReactNode, useState } from 'react';
import { Delete, Minus, Plus } from 'lucide-react';
import { SetPrescription } from '@/types/training';
import { useTrainingStore } from '@/store/useTrainingStore';
import { useNow } from '@/hooks/useNow';
import {
  RPE_SCALE,
  SlotSet,
  WorkoutSlot,
  backoffSets,
  formatKg,
  platesPerSide,
  usesBarbell,
} from '@/lib/workoutPlan';
import { BottomSheet, Clock, Pill } from './kit';

const reps_ = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

interface RateSheetProps {
  slot: WorkoutSlot;
  set: SlotSet;
  /** Back-off sets this max-rep set decides, if any. */
  backoff?: SetPrescription;
  onReps: (reps: number) => void;
  onRate: (reps: number, rpe: number) => void;
  onClear: () => void;
  onClose: () => void;
}

/** Pick an RPE: one tap logs the set. Opens again on a logged set to correct it. */
export function RateSheet({ slot, set, backoff, onReps, onRate, onClear, onClose }: RateSheetProps) {
  const [reps, setReps] = useState(set.reps ?? 0);
  const [explain, setExplain] = useState(false);
  const missed = reps === 0;

  const change = (next: number) => {
    setReps(next);
    // 0 only means "missed" once the set is logged; before that it reads as empty.
    if (set.done || next > 0) onReps(next);
  };

  const earned = backoffSets(reps);

  return (
    <BottomSheet title={`${slot.exercise.name}, ${set.label}`} onClose={onClose}>
      <div className="ml-1.5 mt-2.5 flex items-center justify-between">
        <span className="text-t20">
          {formatKg(set.weight ?? 0)} kg <span className="font-normal text-soft">for</span>
        </span>
        <span className="flex h-[52px] items-center rounded-box bg-box">
          <button type="button" aria-label="One rep less" disabled={missed} onClick={() => change(reps - 1)} className="grid h-[52px] w-14 touch-manipulation place-items-center disabled:opacity-30">
            <Minus size={20} strokeWidth={2.4} />
          </button>
          <span className="min-w-[72px] text-center text-t20" aria-live="polite">{reps_(reps)}</span>
          <button type="button" aria-label="One rep more" onClick={() => change(reps + 1)} className="grid h-[52px] w-14 touch-manipulation place-items-center">
            <Plus size={20} strokeWidth={2.4} />
          </button>
        </span>
      </div>

      {backoff && !set.done && (
        <p className="mx-1.5 mt-3 text-t15 text-soft">
          {reps_(reps)} gives you{' '}
          <b className="font-strong text-ink">
            {earned ? `${earned} back-off sets of ${backoff.reps}` : 'no back-off sets'}
          </b>
          {earned > 0 && backoff.restSeconds ? `, with ${backoff.restSeconds} seconds of rest` : ''}.
        </p>
      )}

      {missed ? (
        <>
          <p className="mx-1.5 mb-5 mt-4 text-t17 leading-normal text-ink-2">
            A missed lift stays in your history. It is left out of your estimated max.
          </p>
          {!set.done && (
            // A failed attempt left nothing in the tank: RPE 10 by definition.
            <Pill className="w-full" onClick={() => onRate(0, 10)}>
              Log as missed
            </Pill>
          )}
        </>
      ) : (
        <>
          <div className="mx-1.5 mb-2 mt-3.5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-t17 font-strong">{set.done ? `Logged at RPE ${set.rpe}` : 'Pick your RPE'}</h3>
              <p className="text-t15 text-soft">
                {set.done ? 'Tap to change. Your rest keeps running.' : 'One tap logs the set'}
              </p>
            </div>
            {!set.done && (
              <button type="button" aria-expanded={explain} onClick={() => setExplain(!explain)} className="min-h-11 shrink-0 text-t15 font-strong">
                What is RPE?
              </button>
            )}
          </div>
          {explain && (
            <p className="mx-1.5 mb-3 text-t15 text-ink-2 [text-wrap:pretty]">
              How hard the set was, counted in good reps you had left. RPE 8 means you could have done 2 more.
            </p>
          )}
          <div role="group" aria-label="RPE" className="grid grid-cols-3 gap-1.5">
            {RPE_SCALE.map(({ rpe, left }) => {
              const on = set.done && set.rpe === rpe;
              return (
                <button
                  key={rpe}
                  type="button"
                  aria-label={`RPE ${rpe}, ${left}`}
                  aria-pressed={set.done ? on : undefined}
                  onClick={() => onRate(reps, rpe)}
                  className={`flex min-h-[66px] touch-manipulation flex-col items-center justify-center gap-px rounded-box active:bg-clay-pale active:text-clay ${
                    on ? 'bg-clay-pale text-clay' : 'bg-box'
                  }`}
                >
                  <span className={Number.isInteger(rpe) ? 'text-t24' : 'text-t20 !font-medium !leading-[1.44]'}>{rpe}</span>
                  <span className="text-t15 max-[359px]:leading-tight">{left}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {set.done && (
        <Pill quiet className="mt-3.5 w-full" onClick={onClear}>
          Clear this set
        </Pill>
      )}
    </BottomSheet>
  );
}

export type Field = 'weight' | 'reps';

interface TypeSheetProps {
  slot: WorkoutSlot;
  setIndex: number;
  field: Field;
  /** The lifter tapped RPE on a set that still misses a number: ask for both. */
  needsBoth: boolean;
  onDone: (values: { weight?: number; reps?: number }) => void;
  onClose: () => void;
}

export function TypeSheet({ slot, setIndex, field: firstField, needsBoth, onDone, onClose }: TypeSheetProps) {
  const set = slot.sets[setIndex];
  const [field, setField] = useState(firstField);
  const [typed, setTyped] = useState<Partial<Record<Field, string>>>({});
  const [fresh, setFresh] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  const before = { weight: set.weight, reps: set.reps };
  const shown = (f: Field) => typed[f] ?? (before[f] == null ? '' : formatKg(before[f]!));
  const number = (f: Field) => (shown(f) === '' ? NaN : Number(shown(f)));
  const valid = (f: Field) => {
    const n = number(f);
    if (n === 0) return f === 'weight' ? !!slot.exercise.bodyweight : set.done;
    return n > 0;
  };

  const text = shown(field);
  const weight = number('weight');
  const weightChanged = typed.weight != null && weight !== before.weight;
  const tooHeavy = weightChanged && weight > slot.weightCheck;

  const press = (key: string) => {
    const base = fresh ? '' : text;
    let next: string;
    if (key === 'back') next = text.slice(0, -1);
    else if (key === '.') {
      if (field === 'reps' || base.includes('.')) return;
      next = (base || '0') + '.';
    } else {
      next = base === '0' ? key : base + key;
    }
    if (!(field === 'weight' ? /^\d{0,3}(\.\d{0,2})?$/ : /^\d{0,2}$/).test(next)) return;
    setTyped({ ...typed, [field]: next });
    setFresh(false);
    setConfirmed(false);
  };

  const other: Field = field === 'weight' ? 'reps' : 'weight';
  const switchField = () => {
    setField(other);
    setFresh(true);
  };

  const done = () => {
    if (tooHeavy && !confirmed) {
      setField('weight');
      setConfirmed(true);
      return;
    }
    if (needsBoth && !valid(other)) {
      switchField();
      return;
    }
    onDone({
      weight: weightChanged && valid('weight') ? weight : undefined,
      reps: typed.reps != null && valid('reps') ? number('reps') : undefined,
    });
  };

  // Later open sets that hold the same weight move along with this one.
  const along = slot.sets
    .map((s, i) => ({ s, n: i + 1 }))
    .filter(({ s, n }) => n > setIndex + 1 && !s.done && s.weight === before.weight)
    .map(({ n }) => n);
  const plates = field === 'weight' && usesBarbell(slot.exercise) && weight > 0 ? platesPerSide(weight) : null;

  const key = (label: ReactNode, onPress: () => void, className = '', aria?: string, disabled = false) => (
    <button
      type="button"
      aria-label={aria}
      disabled={disabled}
      onClick={onPress}
      className={`grid min-h-[60px] touch-manipulation place-items-center rounded-box disabled:opacity-30 ${className}`}
    >
      {label}
    </button>
  );
  const digit = (d: string, className = '') => key(d, () => press(d), `bg-box text-t24 active:bg-track ${className}`);
  const side = 'text-t17 font-strong ring-1 ring-inset ring-line active:bg-box';

  return (
    <BottomSheet
      title={`${slot.exercise.name}, ${set.label}`}
      onClose={onClose}
      closeLabel={before[firstField] == null ? 'Cancel' : `Cancel, keep ${formatKg(before[firstField]!)}`}
      aside={<RestLeft />}
    >
      <div className="flex min-h-[86px] items-end justify-between gap-4 px-1.5 pb-[18px] pt-1.5">
        <span className="shrink-0 whitespace-nowrap text-t44" aria-live="polite">
          <span className="inline-block min-w-[0.6em] border-b-2 border-clay">{text || '\u00a0'}</span>
          <span className="text-t17 font-normal tracking-normal text-soft">
            {field === 'weight' ? ' kg' : number('reps') === 1 ? ' rep' : ' reps'}
          </span>
        </span>
        {tooHeavy && confirmed ? (
          <span role="alert" className="text-right text-t15 font-strong">
            {formatKg(weight)} kg is far above what you normally lift. Is that right?
          </span>
        ) : (
          <span className="text-right text-t15 text-soft">
            {field === 'weight' ? (
              <>
                {slot.planWeight != null && <span className="block">Plan {formatKg(slot.planWeight)} kg</span>}
                {plates && <span className="block">Each side {plates.map(formatKg).join(' + ')}</span>}
                {weightChanged && valid('weight') && along.length > 0 && (
                  <b className="block font-strong text-ink">
                    {along.length === 1
                      ? `Set ${along[0]} changes too`
                      : `Sets ${along[0]} to ${along[along.length - 1]} change too`}
                  </b>
                )}
              </>
            ) : (
              slot.prescription && (slot.isMaxReps ? 'As many as you can' : `Plan ${slot.prescription.reps.replace('-', '–')}`)
            )}
          </span>
        )}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {digit('1')}
        {digit('2')}
        {digit('3')}
        {key(<Delete size={24} strokeWidth={2} />, () => press('back'), side, 'Delete')}
        {digit('4')}
        {digit('5')}
        {digit('6')}
        {key(other === 'reps' ? 'Reps' : 'Weight', switchField, side, other === 'reps' ? 'Go to reps' : 'Go to weight')}
        {digit('7')}
        {digit('8')}
        {digit('9')}
        {key(
          tooHeavy && confirmed ? 'Yes' : 'Done',
          done,
          'row-span-2 bg-ink text-t17 font-strong text-white active:opacity-80',
          tooHeavy && confirmed ? `Yes, use ${formatKg(weight)} kg` : undefined,
          typed[field] != null || needsBoth ? !valid(field) : false,
        )}
        {key('.', () => press('.'), 'bg-box text-t24 active:bg-track', 'Decimal point', field === 'reps')}
        {digit('0', 'col-span-2')}
      </div>
    </BottomSheet>
  );
}

function RestLeft() {
  const restEndsAt = useTrainingStore((s) => s.restEndsAt);
  const now = useNow();
  if (restEndsAt === null || restEndsAt <= now) return null;
  return (
    <span className="mr-2 whitespace-nowrap text-t15 text-soft">
      Rest <Clock seconds={Math.ceil((restEndsAt - now) / 1000)} className="font-strong text-ink" />
    </span>
  );
}
