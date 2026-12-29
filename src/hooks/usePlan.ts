import { useMemo } from 'react';
import { planWeeks, type PlannedWeek } from '@/lib/plan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { useToday } from './useNow';

/** The active program with dates, as it looks today. */
export function usePlan(): { weeks: PlannedWeek[]; today: number } {
  const program = useTrainingStore((s) => s.program);
  const sessions = useTrainingStore((s) => s.sessions);
  const programStartedAt = useTrainingStore((s) => s.programStartedAt);
  const today = useToday();
  const weeks = useMemo(
    () => planWeeks({ program, sessions, programStartedAt, now: today }),
    [program, sessions, programStartedAt, today],
  );
  return { weeks, today };
}
