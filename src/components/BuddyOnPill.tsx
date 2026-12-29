import { useTrainingStore } from '@/store/useTrainingStore';
import { useNow } from '@/hooks/useNow';
import { trainPose, workoutPose, type BuddyPose } from '@/lib/buddyPose';
import { Buddy } from './Buddy';

/** The buddy's one fixed place: the right end of the black pill, which has to be `relative`. */
function OnPill({ big, ...props }: { pose: BuddyPose; progress?: number; big?: boolean }) {
  return (
    <Buddy
      {...props}
      // Its ground is 10% above the bottom of the drawing; 1% more leaves no gap. The place is in
      // rem, because with larger text the pill is taller and so its corner is wider.
      className={`absolute bottom-full right-[2.125rem] translate-y-[11%] ${big ? 'size-[130px]' : 'size-[56px]'}`}
    />
  );
}

export function TrainBuddy({ restDay }: { restDay: boolean }) {
  const sessions = useTrainingStore((s) => s.sessions);
  const show = useTrainingStore((s) => s.showBuddy);
  const now = useNow(); // the app can stay open overnight
  return show && <OnPill pose={trainPose(sessions, restDay, now)} big={restDay} />;
}

/** Its parent has a clock, and so draws it again every second. */
export function WorkoutBuddy() {
  const session = useTrainingStore((s) => s.activeSession);
  const restEndsAt = useTrainingStore((s) => s.restEndsAt);
  const show = useTrainingStore((s) => s.showBuddy);
  return show && session && <OnPill {...workoutPose(session, restEndsAt, Date.now())} />;
}
