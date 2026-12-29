import { isSameCalendarDay } from '@/lib/sameCalendarDay';
import { Session } from '@/types/training';

/** What the buddy does, from the training state and the clock alone (ADR-0015).
 *  It leaves out readiness, days away and falling lifts on purpose. */
export type BuddyPose = 'idle' | 'rest' | 'done' | 'hard' | 'go' | 'off' | 'best';

const NOD = 2_000;
/** After this long nobody is waiting for the next set any more. */
const LATE = 10 * 60_000;

/** On the Train tab: asleep on a rest day, and once today's training is done. */
export function trainPose(sessions: Session[], restDay: boolean, now: number): BuddyPose {
  return restDay || sessions.some((s) => s.endTime && isSameCalendarDay(s.endTime, now)) ? 'off' : 'idle';
}

/** During a workout. `progress` is how much of the rest has passed, from 0 to 1. */
export function workoutPose(
  session: Session,
  restEndsAt: number | null,
  now: number,
): { pose: BuddyPose; progress?: number } {
  if (restEndsAt === null || now - restEndsAt >= LATE) return { pose: 'idle' };
  if (now >= restEndsAt) return { pose: 'go' };

  // A rest starts with the set before it, and runs on when that set is cleared (ADR-0014).
  const last = session.exercises
    .flatMap((log) => log.sets)
    .reduce((a, b) => (b.timestamp > (a?.timestamp ?? 0) ? b : a), null);
  const since = last?.timestamp ?? now;
  const progress = Math.max(0, (now - since) / (restEndsAt - since));
  if (last?.completed && last.reps === 0) return { pose: 'hard', progress };
  return now - since < NOD ? { pose: 'done' } : { pose: 'rest', progress };
}
