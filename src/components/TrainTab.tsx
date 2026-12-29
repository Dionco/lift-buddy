import { ReactNode, useMemo, useState } from 'react';
import { ChevronRight, Info, X } from 'lucide-react';
import { usePlan } from '@/hooks/usePlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { fatigueSignal } from '@/lib/progressSignal';
import { programRequiresTrainingMaxes } from '@/lib/loadCalc';
import type { PlannedDay } from '@/lib/plan';
import { getCurrentLocation } from '@/lib/programCursor';
import { buildSlots, dayLogs, dayTitle, formatKg, usesBarbell, type WorkoutSlot } from '@/lib/workoutPlan';
import { Page, Section, SmallButton } from './kit';
import { PlannedDaySheet } from './PlannedDaySheet';

interface TrainTabProps {
  /** A workout is running: starting another one would throw it away. */
  sessionRunning: boolean;
  onStartEmpty: () => void;
  onViewPlan: () => void;
  onOpenGuide: () => void;
  onSetMaxes: () => void;
}

/** Planned workouts under "Coming up". */
const COMING_UP = 3;

export function TrainTab({ sessionRunning, onStartEmpty, onViewPlan, onOpenGuide, onSetMaxes }: TrainTabProps) {
  const program = useTrainingStore((s) => s.program);
  const sessions = useTrainingStore((s) => s.sessions);
  const trainingMaxes = useTrainingStore((s) => s.trainingMaxes);
  const loadingIncrement = useTrainingStore((s) => s.loadingIncrement);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [openDay, setOpenDay] = useState<PlannedDay | null>(null);
  const { weeks, today } = usePlan();
  const location = getCurrentLocation(program);
  const day = location?.day;

  const slots = useMemo(
    () =>
      day
        ? buildSlots({
            logs: dayLogs(day),
            day,
            sessions,
            trainingMaxes,
            loadingIncrement,
          })
        : [],
    [day, sessions, trainingMaxes, loadingIncrement],
  );

  const startEmpty = !sessionRunning && (
    <button type="button" onClick={onStartEmpty} className="mt-1.5 min-h-12 text-t15 text-soft">
      Start an empty workout{day && ' instead'}
    </button>
  );

  const guide = (
    <button type="button" aria-label="Guide" onClick={onOpenGuide} className="-mr-2.5 grid size-11 shrink-0 place-items-center text-ink">
      <Info size={24} strokeWidth={2} />
    </button>
  );

  if (!location || !day) {
    return (
      <Page className="pt-1.5">
        <div className="flex justify-end">{guide}</div>
        <h1 className="mt-1 text-t36">No program</h1>
        <p className="mt-2 text-t17 !leading-normal text-ink-2">You can still log a workout of your own.</p>
        {startEmpty}
      </Page>
    );
  }

  const { week, dayIndex } = location;
  const maxesMissing = trainingMaxes === null && programRequiresTrainingMaxes(program);
  // The max-rep tests of Week 5 give new Training Maxes; Week 6 is planned from them.
  const testsDone = week.weekNumber === 6 && dayIndex === 0 && !maxesMissing;
  const falling = day.exercises
    .filter((pe) => pe.exercise.isMainLift)
    .map((pe) => fatigueSignal(sessions, pe.exercise))
    .find((signal) => signal !== null);

  const groups = [
    { title: 'Barbell lifts', slots: slots.filter((s) => usesBarbell(s.exercise)) },
    { title: 'Accessories', slots: slots.filter((s) => !usesBarbell(s.exercise)) },
  ].filter((g) => g.slots.length > 0);

  const planned = weeks.flatMap((w) => w.days);
  const nextDate = planned.find((d) => d.place === 'next')?.date ?? today;
  const comingUp = planned.filter((d) => d.place === 'later').slice(0, COMING_UP);

  // "Squat triples + heavy deadlift" reads best with each part on its own line.
  const [title, ...rest] = dayTitle(day).split(' + ');

  return (
    <Page className="pt-1.5">
      <header>
        <div className="flex min-h-11 items-center justify-between text-t15 text-soft">
          <span>
            Week {week.weekNumber}, day {dayIndex + 1} of {week.days.length}
            {nextDate > today && `, planned for ${new Date(nextDate).toLocaleDateString('en-GB', { weekday: 'long' })}`}
          </span>
          {guide}
        </div>
        <h1 className="mt-1 text-t36">
          {title}
          {rest.map((part) => (
            <span key={part} className="block">
              + {part}
            </span>
          ))}
        </h1>
      </header>

      {maxesMissing && (
        <Notice
          title="First, set your training maxes"
          action={<SmallButton on onClick={onSetMaxes}>Set training maxes</SmallButton>}
        >
          Your program works out the weights from your best squat, bench press and deadlift.
        </Notice>
      )}
      {testsDone && !dismissed.includes('tests') && (
        <Notice
          title="Week 5 is done"
          onDismiss={() => setDismissed((d) => [...d, 'tests'])}
          action={<SmallButton on onClick={onSetMaxes}>Set new maxes</SmallButton>}
        >
          Set your new training maxes from the max-rep tests. The weights of week 6 come from them.
        </Notice>
      )}
      {falling && !dismissed.includes('falling') && (
        <Notice
          title={`${falling.exerciseName} is going down`}
          onDismiss={() => setDismissed((d) => [...d, 'falling'])}
        >
          Your estimated max fell three sessions in a row, from {Math.round(falling.e1rms[0])} to{' '}
          {Math.round(falling.e1rms[falling.e1rms.length - 1])} kg. Consider an easier week.
        </Notice>
      )}

      {groups.map((group, i) => (
        <Section key={group.title} title={group.title} className={i === 0 ? 'mt-[22px]' : 'mt-5'}>
          <ul className="mt-0.5">
            {group.slots.map((slot) => (
              <PlanRow key={slot.log.id} slot={slot} barbell={usesBarbell(slot.exercise)} />
            ))}
          </ul>
        </Section>
      ))}
      {groups.length === 0 && (
        <p className="mt-5 text-t17 !leading-normal text-ink-2">
          Nothing is planned for this day. Rest, or move a little: a walk, some stretching, or a few easy sets with an empty bar.
        </p>
      )}
      {comingUp.length > 0 && (
        <Section
          title="Coming up"
          aside={
            <button type="button" onClick={onViewPlan} className="-mr-2 min-h-11 px-2 text-t15 font-strong">
              Whole plan
            </button>
          }
        >
          <ul>
            {comingUp.map((d) => (
              <li key={d.day.id} className="border-t border-line first:border-t-0">
                <button type="button" onClick={() => setOpenDay(d)} className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left">
                  <span className="w-[52px] shrink-0 text-t15 text-soft">
                    {new Date(d.date!).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}
                  </span>
                  <span className="min-w-0 flex-1 text-t17 font-strong">{dayTitle(d.day)}</span>
                  <ChevronRight size={18} strokeWidth={2.2} className="shrink-0 text-soft" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {startEmpty}
      {openDay && (
        <PlannedDaySheet
          planned={openDay}
          onClose={() => setOpenDay(null)}
          onTrain={() => {
            setOpenDay(null);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </Page>
  );
}

function PlanRow({ slot, barbell }: { slot: WorkoutSlot; barbell: boolean }) {
  const sets = slot.sets.length;
  const { weight } = slot.sets[0];
  return (
    <li className={`flex items-center gap-3 border-t border-line first:border-t-0 py-2 ${barbell ? 'min-h-[68px]' : 'min-h-[62px]'}`}>
      {/* One bar per set; the plan text says the same in words. */}
      <span aria-hidden="true" className="flex w-[42px] shrink-0 flex-wrap gap-0.5">
        {Array.from({ length: sets }, (_, i) => (
          <span key={i} className={`w-[5px] rounded-sm ${sets > 6 ? 'h-[11px]' : 'h-6'} ${barbell ? 'bg-clay' : 'bg-ink'}`} />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-t17 font-strong">{slot.exercise.name}</span>
        <span className="block text-t15 text-soft">{slot.plan}</span>
        {slot.note && <span className="mt-[3px] block text-t15 [text-wrap:pretty]">{slot.note}</span>}
      </span>
      {weight != null && weight > 0 && (
        <span className={`whitespace-nowrap ${barbell ? 'text-t28' : 'text-t20'}`}>
          {formatKg(weight)}
          <span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
        </span>
      )}
    </li>
  );
}

interface NoticeProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
}

function Notice({ title, children, action, onDismiss }: NoticeProps) {
  return (
    <section className="mt-5 rounded-box bg-box py-3.5 pl-4 pr-2">
      <div className="flex items-start">
        <h2 className="flex-1 py-1 text-t20">{title}</h2>
        {onDismiss && (
          <button type="button" aria-label="Dismiss" onClick={onDismiss} className="-my-1.5 grid size-11 shrink-0 place-items-center">
            <X size={20} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <p className="mr-2 mt-1 text-t15 text-ink-2 [text-wrap:pretty]">{children}</p>
      {action && <div className="mb-0.5 mt-3">{action}</div>}
    </section>
  );
}
