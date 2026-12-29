import { useMemo, useState } from 'react';
import { buildHistoryModel } from '@/lib/historyModel';
import type { PlannedDay } from '@/lib/plan';
import { getCurrentLocation } from '@/lib/programCursor';
import { buildSlots, dayLogs, dayTitle, formatKg } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet, Pill } from './kit';
import { SessionSheet } from './SessionSheet';

interface PlannedDaySheetProps {
  planned: PlannedDay;
  /** The lifter chose to do this Day next. */
  onMoved: () => void;
  onClose: () => void;
}

/** One Day of the plan: what you did, or else what is planned. */
export function PlannedDaySheet({ planned, onMoved, onClose }: PlannedDaySheetProps) {
  const { program, sessions, trainingMaxes, loadingIncrement, setProgramCursor } = useTrainingStore();
  const [moving, setMoving] = useState(false);
  const { day, week, dayIndex, place, session, date } = planned;
  const done = useMemo(() => session && buildHistoryModel(sessions).get(session.id), [session, sessions]);

  if (moving) {
    const now = getCurrentLocation(program);
    const here = `week ${week.weekNumber}, day ${dayIndex + 1}`;
    return (
      <BottomSheet title="Do this workout next?" onClose={onClose}>
        <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2 [text-wrap:pretty]">
          {place === 'past' ? 'You go back' : 'You skip ahead'} to {here}, and the plan goes on from there. Your past
          sessions stay in History.
        </p>
        <div className="flex flex-col gap-2">
          <Pill onClick={onClose}>{now ? `Stay at week ${now.week.weekNumber}, day ${now.dayIndex + 1}` : 'Cancel'}</Pill>
          <Pill
            quiet
            onClick={() => {
              setProgramCursor(planned.blockIndex, planned.weekIndex, dayIndex);
              onMoved();
            }}
          >
            Go to {here}
          </Pill>
        </div>
      </BottomSheet>
    );
  }

  const move = place !== 'next' && (
    <Pill quiet className="mt-4 w-full" onClick={() => setMoving(true)}>
      {done ? 'Do this workout again' : 'Do this workout next'}
    </Pill>
  );
  if (done) return <SessionSheet item={done} onClose={onClose} footer={move} />;

  const slots = buildSlots({ logs: dayLogs(day), day, sessions, trainingMaxes, loadingIncrement });
  return (
    <BottomSheet title={dayTitle(day)} onClose={onClose}>
      <p className="mx-1.5 mt-0.5 text-t15 text-soft">
        Week {week.weekNumber}, day {dayIndex + 1} of {week.days.length}
        {date !== null && `, ${new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`}
      </p>
      <ul className="mx-1.5 mt-2">
        {slots.map((slot) => (
          <li key={slot.log.id} className="flex min-h-[62px] items-center gap-3 border-t border-line py-2 first:border-t-0">
            <span className="min-w-0 flex-1">
              <span className="block text-t17 font-strong">{slot.exercise.name}</span>
              <span className="block text-t15 text-soft">{slot.plan}</span>
              {slot.note && <span className="mt-[3px] block text-t15 [text-wrap:pretty]">{slot.note}</span>}
            </span>
            {slot.planWeight != null && (
              <span className="whitespace-nowrap text-t20">
                {formatKg(slot.planWeight)}
                <span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
              </span>
            )}
          </li>
        ))}
        {slots.length === 0 && <li className="py-3 text-t17 text-ink-2">Nothing planned. Rest, or move a little.</li>}
      </ul>
      {move}
    </BottomSheet>
  );
}
