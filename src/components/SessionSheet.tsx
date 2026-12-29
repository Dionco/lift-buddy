import { ReactNode } from 'react';
import { countsForEstimate, e1rm, topSet } from '@/lib/e1rm';
import { HistSession, isClearBest } from '@/lib/historyModel';
import { formatKg, platesPerSide, usesBarbell } from '@/lib/workoutPlan';
import { useTrainingStore } from '@/store/useTrainingStore';
import { BottomSheet } from './kit';
import { LoadedBar } from './LoadedBar';
import { ShareBest } from './ShareBest';

/** A finished session, set by set. */
export function SessionSheet({ item, onClose, footer }: { item: HistSession; onClose: () => void; footer?: ReactNode }) {
  const { session, stats, title, prs, mainLifts } = item;
  const showBuddy = useTrainingStore((s) => s.showBuddy);
  // As on Session done: one bar gets the buddy.
  const clearBests = mainLifts.filter((lift) => isClearBest(lift) && platesPerSide(lift.top.weight)).map((lift) => lift.top);
  const start = new Date(session.startTime);
  const { readiness } = session;
  return (
    <BottomSheet title={title} onClose={onClose}>
      <p className="mx-1.5 mt-0.5 text-t15 text-soft">
        {start.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })},{' '}
        {start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        {stats.durationMinutes ? `, ${stats.durationMinutes} minutes` : ''}
      </p>
      {readiness && (
        <p className="mx-1.5 text-t15 text-soft">
          Slept {readiness.sleep} hours, energy {readiness.energy} of 5, soreness {readiness.soreness} of 5
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2.5">
        {session.exercises.map((log) => {
          const sets = log.sets.filter((s) => s.completed);
          const top = topSet(sets);
          const isBest = prs.includes(log.exercise.name) && top === topSet(
            session.exercises.filter((e) => e.exercise.id === log.exercise.id).flatMap((e) => e.sets),
          );
          return (
            <section key={log.id} className="rounded-box bg-box px-4 pb-2 pt-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-t17 font-strong">{log.exercise.name}</h3>
                {isBest && (
                  <ShareBest
                    lift={log.exercise.name}
                    weight={top.weight}
                    reps={top.reps}
                    withBuddy={showBuddy && clearBests.includes(top)}
                    className="-mr-1.5 !bg-white"
                  />
                )}
              </div>
              {top && countsForEstimate(top) && usesBarbell(log.exercise) && (
                <p className="text-t15 text-soft">
                  Estimated max <strong className="font-strong text-ink">{Math.round(e1rm(top.weight, top.reps, top.rpe))} kg</strong>
                  {isBest && <span className="font-strong text-clay">, new best</span>}
                </p>
              )}
              {isBest && (
                <div className="-mx-4 overflow-hidden px-5">
                  <LoadedBar weight={top.weight} isBest withBuddy={showBuddy && top === clearBests[0]} still />
                </div>
              )}
              <ol className="mt-1">
                {sets.map((set, i) => (
                  <li key={set.id} className="flex min-h-9 items-center border-t border-line text-t17 first:border-t-0">
                    <span className="w-7 text-t15 text-soft">{i + 1}</span>
                    <span className="flex-1">
                      {set.weight > 0 && `${formatKg(set.weight)} kg`}
                      {set.reps === 0 ? ', missed' : `${set.weight > 0 ? ' × ' : ''}${set.reps}${set.weight > 0 ? '' : ' reps'}`}
                    </span>
                    {set.reps > 0 && <span className="text-t15 text-soft">RPE {set.rpe}</span>}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      {session.note && <p className="mx-1.5 mt-4 text-t17 !leading-normal text-ink-2">{session.note}</p>}
      {footer}
    </BottomSheet>
  );
}
