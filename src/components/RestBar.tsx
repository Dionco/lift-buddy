import { useTrainingStore } from '@/store/useTrainingStore';
import { useNow } from '@/hooks/useNow';
import { WorkoutBuddy } from './BuddyOnPill';
import { Clock } from './kit';

/** Rest countdown above the workout list. Stays after zero, counting up, until
 *  the lifter dismisses it or logs the next set (ADR-0014). */
export function RestBar({ next }: { next: string }) {
  const restEndsAt = useTrainingStore((s) => s.restEndsAt);
  if (restEndsAt === null) return null;
  return <RunningRest endsAt={restEndsAt} next={next} />;
}

function RunningRest({ endsAt, next }: { endsAt: number; next: string }) {
  const adjustRest = useTrainingStore((s) => s.adjustRest);
  const endRest = useTrainingStore((s) => s.endRest);
  const showBuddy = useTrainingStore((s) => s.showBuddy);
  // A rest that starts between two ticks must not show a second too many.
  const now = Math.max(useNow(), Math.min(Date.now(), endsAt));
  const left = Math.ceil((endsAt - now) / 1000);
  const over = left <= 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0">
      <div className="h-5 bg-gradient-to-b from-white/0 to-white" />
      {/* Catches taps, or they reach list rows nobody can see. The buddy's head needs more room. */}
      <div className={`pointer-events-auto bg-white px-3 pb-[max(14px,env(safe-area-inset-bottom))] ${showBuddy ? 'pt-10' : 'pt-3'}`}>
        <div className="relative mx-auto flex h-[68px] max-w-[456px] items-center rounded-full bg-ink pl-6 pr-2 text-white">
          <div className="min-w-0 flex-1">
            <div className="text-t24 !leading-[1.1]" role="status">
              {over ? 'Rest is over' : <span aria-hidden="true"><Clock seconds={left} /></span>}
            </div>
            <div className="truncate text-t14 text-[#CBC9C3]">
              {over && (
                <>
                  <Clock seconds={-left} /> ago.{' '}
                </>
              )}
              {next}
            </div>
          </div>
          {over ? (
            <button type="button" onClick={endRest} className="h-[52px] shrink-0 touch-manipulation rounded-full bg-white px-6 text-t15 font-strong text-ink">
              Done
            </button>
          ) : (
            <>
              {[-15, 15].map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-label={`15 seconds ${d < 0 ? 'less' : 'more'}`}
                  onClick={() => adjustRest(d)}
                  className="h-[52px] w-[50px] shrink-0 touch-manipulation rounded-full text-t15 font-strong active:bg-white/10"
                >
                  {d < 0 ? '−15' : '+15'}
                </button>
              ))}
              <button type="button" onClick={endRest} className="ml-3 h-[52px] shrink-0 touch-manipulation rounded-full bg-white px-5 text-t15 font-strong text-ink">
                Skip
              </button>
            </>
          )}
          <WorkoutBuddy />
        </div>
      </div>
    </div>
  );
}
