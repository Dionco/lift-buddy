import { useState } from 'react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { MAIN_LIFTS, TrainingMaxes } from '@/types/training';
import { testedMax } from '@/lib/canditoMultipliers';
import { trainingMaxKey } from '@/lib/loadCalc';
import { projectTrainingMaxes } from '@/lib/projectTrainingMaxes';
import { formatKg } from '@/lib/workoutPlan';
import { BottomSheet, Choices, Pill, SmallButton } from './kit';

interface TrainingMaxesSetupProps {
  onSubmit: () => void;
  onCancel: () => void;
  /** The current maxes, or fresh ones worked out from test day. */
  initial?: Partial<TrainingMaxes>;
}

const STEPS = [1.25, 2.5, 5].map((value) => ({ value, label: `${value} kg` }));

/** Digits and one decimal point. Keypads of some countries type a comma. */
function cleanNumber(text: string): string {
  const [whole, ...rest] = text.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.');
  return rest.length > 0 ? `${whole}.${rest.join('')}` : whole;
}

export function TrainingMaxesSetup({ onSubmit, onCancel, initial }: TrainingMaxesSetupProps) {
  const { sessions, program, loadingIncrement, setTrainingMaxes, setLoadingIncrement } = useTrainingStore();
  // Fill gaps from recent sessions, never over a number the lifter set.
  const [projected] = useState(() => projectTrainingMaxes(sessions, { now: Date.now(), loadingIncrement }));
  const [step, setStep] = useState(loadingIncrement);
  const [values, setValues] = useState<Record<keyof TrainingMaxes, string>>(() => {
    const seed = (key: keyof TrainingMaxes) => {
      const kg = initial?.[key] ?? projected[key];
      return kg ? formatKg(kg) : '';
    };
    return { squat: seed('squat'), bench: seed('bench'), deadlift: seed('deadlift') };
  });

  const maxes: TrainingMaxes = {
    squat: parseFloat(values.squat),
    bench: parseFloat(values.bench),
    deadlift: parseFloat(values.deadlift),
  };
  const valid = Object.values(maxes).every((kg) => kg > 0);

  const save = () => {
    setTrainingMaxes(maxes);
    setLoadingIncrement(step);
    onSubmit();
  };

  return (
    <BottomSheet title="Training maxes" onClose={onCancel} closeLabel="Close without saving" sticky>
      <p className="mx-1.5 mt-0.5 text-t15 text-soft">
        The most you can lift once with good form, or a little less. All planned weights come from these.
      </p>
      <ul className="mx-1.5 mt-3">
        {MAIN_LIFTS.map((lift) => {
          const key = trainingMaxKey(lift);
          const test = testedMax(sessions, program, lift, { now: Date.now(), loadingIncrement: step });
          const fromSessions = initial?.[key] == null && projected[key] != null && values[key] === formatKg(projected[key]);
          return (
            <li key={lift} className="border-t border-line py-2.5 first:border-t-0">
              <label className="flex items-center justify-between gap-3">
                <span className="text-t17 font-strong">{lift}</span>
                <span className="flex h-[52px] w-[136px] items-center rounded-row bg-box pr-4 focus-within:ring-2 focus-within:ring-ink">
                  <input
                    type="text"
                    // The decimal keypad on phones; type="number" is unreliable on iOS.
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={values[key]}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setValues({ ...values, [key]: cleanNumber(e.target.value) })}
                    className="h-full w-full min-w-0 bg-transparent pl-4 pr-1.5 text-right text-t24 outline-none placeholder:text-soft"
                  />
                  <span className="text-t15 text-soft">kg</span>
                </span>
              </label>
              {test && (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-t15 text-soft">
                    Your test, {formatKg(test.weight)} kg × {test.reps}, gives{' '}
                    <strong className="font-strong text-ink">{formatKg(test.max)} kg</strong>
                  </span>
                  {values[key] !== formatKg(test.max) && (
                    <SmallButton onClick={() => setValues({ ...values, [key]: formatKg(test.max) })}>
                      Use {formatKg(test.max)}
                    </SmallButton>
                  )}
                </div>
              )}
              {!test && fromSessions && <p className="mt-1 text-t15 text-soft">Estimated from your last 8 weeks</p>}
            </li>
          );
        })}
      </ul>
      <h3 className="mx-1.5 mb-2.5 mt-4 text-t17 font-strong">
        Weight step <span className="font-normal text-soft">your smallest pair of plates</span>
      </h3>
      <Choices<number> label="Weight step" options={STEPS} value={step} onChange={setStep} />
      <Pill className="mt-6 w-full" disabled={!valid} onClick={save}>Save</Pill>
    </BottomSheet>
  );
}
