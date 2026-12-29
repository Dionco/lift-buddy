import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { shareBest } from '@/lib/shareBest';
import { platesPerSide } from '@/lib/workoutPlan';
import { LoadedBar } from './LoadedBar';
import { SmallButton } from './kit';

interface ShareBestProps {
  lift: string;
  weight: number;
  reps: number;
  withBuddy: boolean;
  className?: string;
}

/** Shares a picture of a new best. Nothing when the bar can't be drawn. */
export function ShareBest({ lift, weight, reps, withBuddy, className }: ShareBestProps) {
  const bar = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  if (!platesPerSide(weight)) return null;

  const share = async () => {
    // The picture gets its own bar, because on the page only one bar has the buddy on it.
    // Drawn at once: iOS opens the share sheet only right after the tap.
    flushSync(() => setState('busy'));
    try {
      await shareBest(bar.current!.querySelector('svg')!, { lift, weight, reps });
      setState('ready');
    } catch {
      setState('failed');
    }
  };

  return (
    <>
      <SmallButton aria-label={`Share your new best, ${lift}`} disabled={state === 'busy'} onClick={share} className={className}>
        {state === 'failed' ? 'Try again' : 'Share'}
      </SmallButton>
      {state === 'busy' && (
        <span ref={bar} hidden>
          <LoadedBar weight={weight} isBest withBuddy={withBuddy} still />
        </span>
      )}
    </>
  );
}
