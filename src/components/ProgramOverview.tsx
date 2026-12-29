import { useState } from 'react';
import { Check, ChevronDown, ChevronLeft } from 'lucide-react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { ProgramWeek } from '@/types/training';
import { isCursor, isPast } from '@/lib/programCursor';
import { buildSlots, dayLogs, daySummary, dayTitle, formatKg } from '@/lib/workoutPlan';
import { BottomSheet, Pill, SmallButton, WeekBar } from './kit';

interface ProgramOverviewProps {
  onBack: () => void;
  /** After a restart: Training Maxes are cleared, so the lifter sets new ones. */
  onRestart: () => void;
  onChangeMaxes: () => void;
}

interface DayRef { block: number; week: number; day: number }

export function ProgramOverview({ onBack, onRestart, onChangeMaxes }: ProgramOverviewProps) {
  const program = useTrainingStore((s) => s.program);
  const maxes = useTrainingStore((s) => s.trainingMaxes);
  const setProgramCursor = useTrainingStore((s) => s.setProgramCursor);
  const restartProgram = useTrainingStore((s) => s.restartProgram);
  const [openDay, setOpenDay] = useState<DayRef | null>(null);
  const [restarting, setRestarting] = useState(false);

  const [name, about = ''] = program.name.split(' · ');
  const weeks = program.blocks.flatMap((b, block) => b.weeks.map((week, i) => ({ week, block, index: i })));
  const now = weeks.find((w) => w.block === program.currentBlockIndex && w.index === program.currentWeekIndex);

  return (
    <main className="mx-auto max-w-[480px] px-5 pb-[max(34px,env(safe-area-inset-bottom))] pt-[max(6px,env(safe-area-inset-top))]">
      <button type="button" aria-label="Back" onClick={onBack} className="-ml-3 grid size-11 place-items-center">
        <ChevronLeft size={24} strokeWidth={2.2} />
      </button>
      <h1 className="mt-0.5 text-t36">{name}</h1>
      <p className="mt-1.5 text-t15 text-soft">
        {[about.replace('6-Week P', '6-week p'), now && `week ${now.week.weekNumber} of ${weeks.length}`].filter(Boolean).join(', ')}
      </p>
      <WeekBar program={program} />

      <section className="mt-6 rounded-box bg-box py-3.5 pl-4 pr-2">
        <div className="flex items-center justify-between">
          <h2 className="text-t20">Training maxes</h2>
          <button type="button" onClick={onChangeMaxes} className="min-h-11 px-2.5 text-t15 font-strong">
            {maxes ? 'Change' : 'Set'}
          </button>
        </div>
        {maxes && (
          <dl className="mt-1 flex gap-2">
            {([['Squat', maxes.squat], ['Bench', maxes.bench], ['Deadlift', maxes.deadlift]] as const).map(([lift, kg]) => (
              <div key={lift} className="flex-1">
                <dt className="text-t15 text-soft">{lift}</dt>
                <dd className="whitespace-nowrap text-t24">
                  {formatKg(kg)}
                  <span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mr-2 mt-2.5 text-t15 text-soft">All planned weights come from these.</p>
      </section>

      <ol className="mt-5">
        {weeks.map(({ week, block, index }) => (
          <WeekItem key={week.id} week={week} block={block} index={index} onOpenDay={(day) => setOpenDay({ block, week: index, day })} />
        ))}
      </ol>
      <SmallButton className="mt-5" onClick={() => setRestarting(true)}>Restart program</SmallButton>

      {openDay && (
        <DaySheet
          at={openDay}
          onClose={() => setOpenDay(null)}
          onTrain={() => {
            setProgramCursor(openDay.block, openDay.week, openDay.day);
            onBack();
          }}
        />
      )}
      {restarting && (
        <BottomSheet title="Restart the program?" onClose={() => setRestarting(false)}>
          <p className="mx-1.5 mb-[22px] mt-1 text-t17 !leading-normal text-ink-2">
            You go back to week 1, day 1, and set new training maxes. Your past sessions stay in History.
          </p>
          <div className="flex flex-col gap-2">
            <Pill onClick={() => setRestarting(false)}>Keep going</Pill>
            <Pill quiet onClick={() => { restartProgram(); onRestart(); }}>Restart from week 1</Pill>
          </div>
        </BottomSheet>
      )}
    </main>
  );
}

interface WeekItemProps {
  week: ProgramWeek;
  block: number;
  index: number;
  onOpenDay: (day: number) => void;
}

function WeekItem({ week, block, index, onOpenDay }: WeekItemProps) {
  const program = useTrainingStore((s) => s.program);
  const isNow = block === program.currentBlockIndex && index === program.currentWeekIndex;
  const [open, setOpen] = useState(isNow);
  const done = week.days.filter((_, d) => isPast(program, block, index, d)).length;
  const progress = `${done} of ${week.days.length} days done`;

  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-[68px] w-full items-center gap-3 py-2 text-left"
      >
        <span className="flex-1">
          <span className="block text-t20">Week {week.weekNumber}</span>
          <span className="block text-t15 text-soft">{done > 0 || isNow ? progress : week.summary ?? progress}</span>
        </span>
        <ChevronDown size={20} strokeWidth={2.2} className={`text-soft transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ol className="pb-1.5">
          {week.days.map((day, d) => {
            const today = isCursor(program, block, index, d);
            return (
              <li key={day.id} className="border-t border-line">
                <button type="button" onClick={() => onOpenDay(d)} className="flex min-h-[68px] w-full items-start gap-3 py-[11px] text-left">
                  <span className={`w-5 text-t17 ${today ? 'font-strong' : 'text-soft'}`}>{d + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-t17 font-strong">{dayTitle(day)}</span>
                    <span className="block text-t15 text-soft">
                      {today && <strong className="font-strong text-clay">Today. </strong>}
                      {daySummary(day)}
                    </span>
                  </span>
                  {isPast(program, block, index, d) && (
                    <span role="img" aria-label="Done" className="self-center text-soft">
                      <Check size={20} strokeWidth={2.4} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </li>
  );
}

function DaySheet({ at, onClose, onTrain }: { at: DayRef; onClose: () => void; onTrain: () => void }) {
  const { program, sessions, trainingMaxes, loadingIncrement } = useTrainingStore();
  const week = program.blocks[at.block].weeks[at.week];
  const day = week.days[at.day];
  const isToday = isCursor(program, at.block, at.week, at.day);
  const slots = buildSlots({
    logs: dayLogs(day),
    day,
    sessions,
    trainingMaxes,
    loadingIncrement,
  });
  return (
    <BottomSheet title={dayTitle(day)} onClose={onClose}>
      <p className="mx-1.5 mt-0.5 text-t15 text-soft">Week {week.weekNumber}, day {at.day + 1} of {week.days.length}</p>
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
      <Pill className="mt-4 w-full" onClick={isToday ? onClose : onTrain}>
        {isToday ? 'This is today' : 'Make this today'}
      </Pill>
    </BottomSheet>
  );
}
