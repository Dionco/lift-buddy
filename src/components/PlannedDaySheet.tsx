import { useMemo, useState } from 'react';
import { buildHistoryModel } from '@/lib/historyModel';
import { usePlan } from '@/hooks/usePlan';
import { planWeeks, type PlannedDay } from '@/lib/plan';
import { getCurrentLocation } from '@/lib/programCursor';
import { buildSlots, dayLogs, dayTitle, formatKg } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet, Pill } from './kit';
import { SessionSheet } from './SessionSheet';

interface PlannedDaySheetProps {
  planned: PlannedDay;
  /** To the workout that is next, after choosing this Day for it or when it already is. */
  onTrain: () => void;
  onClose: () => void;
}

const longDate = (date: number) => new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** One Day of the plan: what you did, or else what is planned. */
export function PlannedDaySheet({ planned, onTrain, onClose }: PlannedDaySheetProps) {
  const { program, sessions, programStartedAt, trainingMaxes, loadingIncrement, setProgramCursor } = useTrainingStore();
  const { weeks, today } = usePlan();
  const [moving, setMoving] = useState(false);
  const { day, week, dayIndex, place, session, date } = planned;
  const done = useMemo(() => session && buildHistoryModel(sessions).get(session.id), [session, sessions]);

  if (moving) {
    const now = getCurrentLocation(program);
    const here = `week ${week.weekNumber}, day ${dayIndex + 1}`;
    const days = weeks.flatMap((w) => w.days);
    const target = days.findIndex((d) => d.day.id === day.id);
    const skipped = days.slice(0, target).filter((d) => d.place !== 'past' && d.day.exercises.length > 0).length;
    // The plan as it would be, to say what happens to its last day.
    const { blockIndex, weekIndex } = planned;
    const moved = { ...program, currentBlockIndex: blockIndex, currentWeekIndex: weekIndex, currentDayIndex: dayIndex };
    const newEnd = planWeeks({ program: moved, sessions, programStartedAt, now: today }).slice(-1)[0].days.slice(-1)[0];
    const endMoves = newEnd.date !== null && newEnd.date !== days[days.length - 1].date;
    return (
      <BottomSheet title="Do this workout next?" onClose={onClose}>
        <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2 [text-wrap:pretty]">
          You go {place === 'past' ? 'back ' : ''}to {here}
          {skipped > 0 && `, and skip ${skipped} ${skipped === 1 ? 'workout' : 'workouts'}`}.{' '}
          {endMoves && `${dayTitle(newEnd.day)} moves to ${longDate(newEnd.date!)}. `}
          Your past sessions stay in History.
        </p>
        <div className="flex flex-col gap-2">
          <Pill onClick={onClose}>{now ? `Stay at week ${now.week.weekNumber}, day ${now.dayIndex + 1}` : 'Cancel'}</Pill>
          <Pill
            quiet
            onClick={() => {
              setProgramCursor(blockIndex, weekIndex, dayIndex);
              onTrain();
            }}
          >
            Go to {here}
          </Pill>
        </div>
      </BottomSheet>
    );
  }

  const move = place === 'next' ? (
    <Pill className="mt-4 w-full" onClick={onTrain}>Go to Train</Pill>
  ) : (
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
        {date !== null && `, ${longDate(date)}`}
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
