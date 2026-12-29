import { ReactNode, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ReadinessCheckIn } from '@/types/training';
import { BottomSheet, Pill } from './kit';

interface ReadinessCheckProps {
  onSubmit: (readiness: ReadinessCheckIn) => void;
  onSkip: () => void;
  onClose: () => void;
}

const ENERGY = ['Flat', 'Low', 'OK', 'Good', 'Primed'];
const SORENESS = ['None', 'Mild', 'Medium', 'Heavy', 'Acute'];

/** Check-in before a session. It records, it doesn't advise (ADR-0002), and it
 *  starts empty: a value the lifter didn't pick says nothing. */
export function ReadinessCheck({ onSubmit, onSkip, onClose }: ReadinessCheckProps) {
  const [sleep, setSleep] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [soreness, setSoreness] = useState<number | null>(null);
  const complete = sleep !== null && energy !== null && soreness !== null;

  // The first tap lands on 7 hours, the middle of what people sleep.
  const changeSleep = (by: number) =>
    setSleep((s) => (s === null ? 7 : Math.min(12, Math.max(0, s + by))));

  return (
    <BottomSheet title="How are you feeling?" onClose={onClose} closeLabel="Back to today">
      <p className="mx-1.5 mt-0.5 text-t15 text-soft">Only a note for later. It helps explain a good or bad day.</p>

      <Question className="mt-[18px]" title="Sleep" detail="last night" />
      <div className="flex items-center justify-between">
        <SleepButton label="Less sleep" onClick={() => changeSleep(-0.5)}><Minus size={22} strokeWidth={2.4} /></SleepButton>
        <span role="status" className={`text-t28 ${sleep === null ? 'text-soft' : ''}`}>
          {sleep ?? '–'}
          <span className="text-t17 font-normal tracking-normal text-soft"> {sleep === 1 ? 'hour' : 'hours'}</span>
        </span>
        <SleepButton label="More sleep" onClick={() => changeSleep(0.5)}><Plus size={22} strokeWidth={2.4} /></SleepButton>
      </div>

      <Question title="Energy" detail="right now" />
      <Five name="Energy" labels={ENERGY} value={energy} onChange={setEnergy} />

      <Question title="Soreness" detail="in the muscles you train" />
      <Five name="Soreness" labels={SORENESS} value={soreness} onChange={setSoreness} />

      <div className="mt-6 flex gap-2">
        <Pill quiet onClick={onSkip} className="flex-1 !px-3">Start without it</Pill>
        <Pill
          disabled={!complete}
          onClick={() => complete && onSubmit({ sleep, energy, soreness })}
          className="flex-[1.15] !px-3"
        >
          Save and start
        </Pill>
      </div>
    </BottomSheet>
  );
}

function Question({ title, detail, className = 'mt-[22px]' }: { title: string; detail: string; className?: string }) {
  return (
    <h3 className={`mx-1.5 mb-2.5 text-t17 font-strong ${className}`}>
      {title} <span className="font-normal text-soft">{detail}</span>
    </h3>
  );
}

function SleepButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-[58px] w-[76px] touch-manipulation place-items-center rounded-box bg-box active:bg-track"
    >
      {children}
    </button>
  );
}

interface FiveProps {
  name: string;
  labels: string[];
  value: number | null;
  onChange: (value: number) => void;
}

function Five({ name, labels, value, onChange }: FiveProps) {
  return (
    <div role="group" aria-label={name} className="flex gap-1.5">
      {labels.map((label, i) => {
        const on = value === i + 1;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            aria-label={`${name} ${i + 1}, ${label}`}
            onClick={() => onChange(i + 1)}
            className={`flex h-[62px] min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-px rounded-box ${
              on ? 'bg-ink text-white' : 'bg-box active:bg-track'
            }`}
          >
            <span className="text-t20">{i + 1}</span>
            <span className={`text-t14 max-[359px]:text-[0.75rem] ${on ? '' : 'text-soft'}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
