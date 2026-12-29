import { ChevronUp } from 'lucide-react';
import { useNow } from '@/hooks/useNow';
import { WorkoutBuddy } from './BuddyOnPill';
import { Clock } from './kit';

interface SessionBarProps {
  startTime: number;
  doneSets: number;
  totalSets: number;
  onResume: () => void;
  /** Off while the workout covers this bar: the buddy is on the rest bar then. */
  withBuddy: boolean;
}

/** The running workout while the lifter looks at another tab. Takes the place of
 *  "Start session", so there is always one black button and one way back. */
export function SessionBar({ startTime, doneSets, totalSets, onResume, withBuddy }: SessionBarProps) {
  const now = useNow();
  return (
    <button
      type="button"
      onClick={onResume}
      className="relative flex min-h-[60px] touch-manipulation items-center gap-3 rounded-full bg-ink py-2 pl-6 pr-5 text-left text-white active:opacity-80"
    >
      <span className="flex-1">
        <span className="block text-t17 font-strong">Back to your workout</span>
        <span className="block text-t14 text-[#CBC9C3]">
          <Clock seconds={(now - startTime) / 1000} />, {doneSets} of {totalSets} sets
        </span>
      </span>
      <ChevronUp size={22} strokeWidth={2.2} aria-hidden="true" />
      {withBuddy && <WorkoutBuddy />}
    </button>
  );
}
