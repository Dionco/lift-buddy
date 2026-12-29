import { ReactNode, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { MAIN_LIFTS, MuscleGroup, MUSCLE_REGION, MUSCLE_REGION_ORDER, Session } from '@/types/training';
import { EXERCISES } from '@/data/exerciseLibrary';
import { accessoryRows, liftTrend, LiftTrend, NOISE_KG } from '@/lib/liftTrend';
import { fatigueSignal, RepRangeBucket } from '@/lib/progressSignal';
import { setText } from '@/lib/workoutPlan';
import { computeWeeklyVolume, VOLUME_LANDMARKS } from '@/lib/volume';
import { Choices, Page, Section, WeekBar } from './kit';
import { LiftSheet } from './LiftSheet';

const LIFTS = MAIN_LIFTS.map((name) => Object.values(EXERCISES).find((e) => e.name === name)!);

const PERIODS = [
  { value: 4, label: '4 weeks' },
  { value: 8, label: '8 weeks' },
  { value: 0, label: 'All' },
];

const RANGE_TEXT: Record<RepRangeBucket, string> = {
  '1-5': 'Sets of 1 to 5 reps',
  '6-10': 'Sets of 6 to 10 reps',
  '11+': 'Sets of more than 10 reps',
};

export function ProgressTab() {
  const program = useTrainingStore((s) => s.program);
  const sessions = useTrainingStore((s) => s.sessions);
  const [weeks, setWeeks] = useState(4);
  const [open, setOpen] = useState<string | null>(null);

  const lifts = useMemo(
    () =>
      LIFTS.map((exercise) => ({
        exercise,
        trend: liftTrend(sessions, exercise.id, { weeks: weeks || null }),
        falling: fatigueSignal(sessions, exercise) !== null,
      })),
    [sessions, weeks],
  );
  const accessories = useMemo(() => accessoryRows(sessions, program), [sessions, program]);
  const checkIns = sessions.filter((s) => s.readiness).slice(0, 9).reverse();
  const openLift = lifts.find((l) => l.exercise.id === open);

  // One kg scale and one time axis for the three charts, so they compare.
  const drawn = lifts.flatMap((l) => (l.trend ? [l.trend.points] : []));
  const spread = Math.max(1, ...drawn.map((ps) => (ps.length ? Math.max(...ps.map((p) => p.max)) - Math.min(...ps.map((p) => p.max)) : 0)));
  const now = Date.now();
  const from = weeks ? now - weeks * 7 * 86_400_000 : Math.min(now - 1, ...drawn.flat().map((p) => p.time));
  const pxPerKg = Math.min(2.4, 76 / spread);

  return (
    <Page>
      <h1 className="text-t36">Progress</h1>
      <WeekBar program={program} />

      <Section title="Estimated max">
        <div className="mt-3">
          <Choices<number> label="Period" options={PERIODS} value={weeks} onChange={setWeeks} />
        </div>
        <ul className="mt-0.5">
          {lifts.map(({ exercise, trend, falling }) => (
            <li key={exercise.id} className="border-t border-line first:border-t-0">
              {trend ? (
                <button
                  type="button"
                  onClick={() => setOpen(exercise.id)}
                  className="flex w-full items-center justify-between gap-2 py-3.5 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-t17 font-strong">{exercise.name}</span>
                    <span className="block text-t14 text-soft">{RANGE_TEXT[trend.range]}</span>
                    <span className="mt-0.5 block text-t44">
                      {Math.round(trend.latest.max)}
                      <span className="text-t15 font-normal tracking-normal text-soft"> kg</span>
                    </span>
                    <Verdict trend={trend} weeks={weeks} falling={falling} />
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Spark points={trend.points} from={from} to={now} pxPerKg={pxPerKg} />
                    <ChevronRight size={18} strokeWidth={2.2} className="text-soft" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <div className="py-3.5">
                  <span className="block text-t17 font-strong">{exercise.name}</span>
                  <span className="block text-t15 text-soft">Shows after your first set above RPE 6.</span>
                </div>
              )}
            </li>
          ))}
        </ul>
        {drawn.some((ps) => ps.length > 1) && (
          <p className="mt-0.5 text-t14 text-soft">The charts share one scale, so you can compare them.</p>
        )}
      </Section>

      {accessories.length > 0 && (
        <Section title="Accessories">
          <ul className="mt-0.5">
            {accessories.map((row) => (
              <Row
                key={row.exercise.id}
                title={row.exercise.name}
                detail={row.detail}
                aside={<span className={`shrink-0 text-t15 font-strong ${row.up ? 'text-gain' : 'text-soft'}`}>{row.verdict}</span>}
              />
            ))}
          </ul>
        </Section>
      )}

      <HardSets sessions={sessions} />

      {checkIns.length > 0 && (
        <Section title="Before your sessions">
          <ul className="mt-0.5">
            <CheckIns name="Sleep" values={checkIns.map((s) => s.readiness!.sleep)} unit="hours" from={4} to={10} />
            <CheckIns name="Energy" values={checkIns.map((s) => s.readiness!.energy)} unit="of 5" from={0} to={5} />
            <CheckIns name="Soreness" values={checkIns.map((s) => s.readiness!.soreness)} unit="of 5" from={0} to={5} />
          </ul>
        </Section>
      )}

      {openLift?.trend && (
        <LiftSheet
          exercise={openLift.exercise}
          range={openLift.trend.range}
          weeks={weeks || null}
          onClose={() => setOpen(null)}
        />
      )}
    </Page>
  );
}

/** "in October", or "on 5 December" when it was this month. */
function whenText(time: number): string {
  const date = new Date(time);
  const now = new Date();
  if (date.getFullYear() !== now.getFullYear()) {
    return `in ${date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
  }
  return date.getMonth() === now.getMonth()
    ? `on ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
    : `in ${date.toLocaleDateString('en-GB', { month: 'long' })}`;
}

function Verdict({ trend, weeks, falling }: { trend: LiftTrend; weeks: number; falling: boolean }) {
  const { change, points, latest, best } = trend;
  const word = 'block text-t15 font-strong';
  const detail = 'block text-t15 text-soft';
  const last = <span className={detail}>Last {setText(latest.set)}</span>;
  if (falling) {
    return (
      <>
        <span className={word}>Down 3 sessions in a row</span>
        {last}
      </>
    );
  }
  if (change === null) {
    return (
      <>
        <span className={word}>Too early to tell</span>
        <span className={detail}>
          {points.length === 0 ? 'No sessions' : points.length === 1 ? 'Only 1 session' : `Only ${points.length} sessions`} like
          this{weeks > 0 && points.length === 0 && ` in ${weeks} weeks`}
        </span>
      </>
    );
  }
  if (Math.abs(change) < NOISE_KG) {
    return (
      <>
        <span className={word}>No clear change</span>
        {best.max - latest.max >= 1 ? (
          <span className={detail}>Best {Math.round(best.max)} kg, {whenText(best.time)}</span>
        ) : (
          last
        )}
      </>
    );
  }
  return (
    <>
      <span className={`${word} ${change > 0 ? 'text-gain' : ''}`}>
        {change > 0 ? 'Up' : 'Down'} {Math.round(Math.abs(change))} kg {weeks ? `in ${weeks} weeks` : `since ${new Date(points[0].time).toLocaleDateString('en-GB', { month: 'long' })}`}
      </span>
      {last}
    </>
  );
}

/** Small line of one lift. Decorative for screen readers: the row says it in words. */
function Spark({ points, from, to, pxPerKg }: { points: LiftTrend['points']; from: number; to: number; pxPerKg: number }) {
  if (points.length === 0) return null;
  const width = 140;
  const kgs = points.map((p) => p.max);
  const high = Math.max(...kgs);
  const height = Math.max(28, (high - Math.min(...kgs)) * pxPerKg + 16);
  const top = Math.max(8, (height - (high - Math.min(...kgs)) * pxPerKg) / 2);
  const xy = points.map((p) => [8 + ((p.time - from) / (to - from)) * (width - 16), top + (high - p.max) * pxPerKg]);
  const [endX, endY] = xy[xy.length - 1];
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0 overflow-visible max-[359px]:w-[104px]">
      {points.length > 2 ? (
        <polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-ink" />
      ) : (
        // Two points are not a trend, so no line between them.
        xy.slice(0, -1).map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" className="fill-ink" />)
      )}
      <circle cx={endX} cy={endY} r="5" strokeWidth="2" className="fill-clay stroke-white" />
    </svg>
  );
}

function Row({ title, detail, aside }: { title: string; detail: string; aside: ReactNode }) {
  return (
    <li className="flex min-h-[62px] items-center justify-between gap-3 border-t border-line py-1.5 first:border-t-0">
      <span className="min-w-0">
        <span className="block text-t17 font-strong">{title}</span>
        <span className="block text-t15 text-soft">{detail}</span>
      </span>
      {aside}
    </li>
  );
}

// ─── Hard sets this week ───────────────────────────────────────────────────

const FIRST_MUSCLES: MuscleGroup[] = ['Quads', 'Hamstrings', 'Chest', 'Triceps'];
const ALL_MUSCLES = MUSCLE_REGION_ORDER.flatMap((region) =>
  (Object.keys(VOLUME_LANDMARKS) as MuscleGroup[]).filter((m) => MUSCLE_REGION[m] === region),
);

function HardSets({ sessions }: { sessions: Session[] }) {
  const [all, setAll] = useState(false);
  const sets = useMemo(() => computeWeeklyVolume(sessions).perMuscleGroup, [sessions]);
  const muscles = all ? ALL_MUSCLES : FIRST_MUSCLES;
  const scale = Math.max(24, ...muscles.map((m) => sets[m] ?? 0));
  const weekOver = new Date().getDay() === 0;

  return (
    <Section title="Hard sets this week">
      <p className="mb-1 mt-0.5 text-t15 text-soft">
        Sets at RPE 7 or higher. The grey block marks a good range for most people.
      </p>
      <ul>
        {muscles.map((muscle) => {
          const { mev, mav, mrv } = VOLUME_LANDMARKS[muscle]!;
          const done = sets[muscle] ?? 0;
          const word =
            done < mev ? (weekOver ? 'Below range' : 'Below range so far')
            : done <= mav ? 'In range'
            : done <= mrv ? 'Above range'
            : 'Far above range';
          const pct = (n: number) => `${(n / scale) * 100}%`;
          return (
            <li key={muscle} className="flex min-h-[62px] items-center gap-3.5 border-t border-line first:border-t-0">
              <span className="w-[126px] shrink-0">
                <span className="block text-t17 font-strong">{muscle}</span>
                <span className="block text-t14 text-soft">{word}</span>
              </span>
              <span className="relative h-[18px] flex-1 overflow-hidden rounded bg-box" aria-hidden="true">
                <span className="absolute inset-y-0 bg-[#D3D1CA]" style={{ left: pct(mev), width: pct(mav - mev) }} />
                <span className="absolute left-0 top-1.5 h-1.5 rounded-r bg-ink" style={{ width: pct(done) }} />
              </span>
              <span className="w-7 text-right text-t20">
                {done}
                <span className="sr-only"> sets, good range {mev} to {mav}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="min-h-12 text-t15 font-strong">
        {all ? 'Fewer muscles' : 'All muscles'}
      </button>
    </Section>
  );
}

// ─── Check-ins ─────────────────────────────────────────────────────────────

function CheckIns({ name, values, unit, from, to }: { name: string; values: number[]; unit: string; from: number; to: number }) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return (
    <Row
      title={name}
      detail={`${+mean.toFixed(1)} ${unit} on average`}
      aside={
        <span role="img" aria-label={`Last ${values.length} sessions: ${values.join(', ')}`} className="flex h-8 shrink-0 items-end gap-1">
          {values.map((v, i) => (
            <span
              key={i}
              className={`w-[9px] rounded-sm ${i === values.length - 1 ? 'bg-ink' : 'bg-faint'}`}
              style={{ height: Math.min(32, Math.max(4, ((v - from) / (to - from)) * 32)) }}
            />
          ))}
        </span>
      }
    />
  );
}
