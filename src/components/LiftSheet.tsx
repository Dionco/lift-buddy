import { useState } from 'react';
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Exercise } from '@/types/training';
import { liftPoints, LiftPoint, liftTrend } from '@/lib/liftTrend';
import { RepRangeBucket, repRangeBucket } from '@/lib/progressSignal';
import { setText } from '@/lib/workoutPlan';
import { BottomSheet, Choices } from './kit';

const RANGES: { value: RepRangeBucket; label: string }[] = [
  { value: '1-5', label: '1 to 5 reps' },
  { value: '6-10', label: '6 to 10 reps' },
];

const shortDate = (time: number) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

interface LiftSheetProps {
  exercise: Exercise;
  range: RepRangeBucket;
  weeks: number | null;
  onClose: () => void;
}

/** One lift up close: the line with its numbers, and the sets behind it. */
export function LiftSheet({ exercise, range: initialRange, weeks, onClose }: LiftSheetProps) {
  const sessions = useTrainingStore((s) => s.sessions);
  const [range, setRange] = useState(initialRange);
  const trend = liftTrend(sessions, exercise.id, { weeks, range })!;
  // Too little in this period says nothing up close; then show all there is.
  const all = liftTrend(sessions, exercise.id, { weeks: null, range })!;
  const points = trend.points.length > 1 ? trend.points : all.points;
  const used = new Set(liftPoints(sessions, exercise.id).map((p) => repRangeBucket(p.set.reps)));
  const best = trend.best;

  return (
    <BottomSheet title={exercise.name} onClose={onClose}>
      <p className="mx-1.5 text-t15 text-soft">
        Estimated max, {points === trend.points && weeks ? `last ${weeks} weeks` : 'all sessions'}
      </p>
      {used.size > 1 && (
        <div className="mt-3">
          <Choices<RepRangeBucket> label="Reps in the set" options={RANGES.filter((r) => used.has(r.value))} value={range} onChange={setRange} />
        </div>
      )}
      <div className="mt-4 h-[200px]" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 14, right: 12, bottom: 0, left: 0 }}>
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              ticks={points.length > 1 ? [points[0].time, points[points.length - 1].time] : undefined}
              tickFormatter={shortDate}
              tick={{ fontSize: 14, fill: '#64625C' }}
              axisLine={{ stroke: '#DFDDD7' }}
              tickLine={false}
              interval={0}
              padding={{ left: 22, right: 22 }}
            />
            <YAxis
              width={40}
              domain={[(min: number) => Math.floor((min - 3) / 5) * 5, (max: number) => Math.ceil((max + 3) / 5) * 5]}
              tickCount={4}
              allowDecimals={false}
              tick={{ fontSize: 14, fill: '#64625C' }}
              axisLine={false}
              tickLine={false}
            />
            {best.time >= points[0].time && <ReferenceLine y={best.max} stroke="#BDBBB5" strokeDasharray="3 4" />}
            <Tooltip content={<PointCard />} cursor={{ stroke: '#BDBBB5' }} isAnimationActive={false} />
            <Line
              dataKey="max"
              type="linear"
              stroke="#191917"
              strokeWidth={2}
              dot={{ r: 4, fill: '#191917', strokeWidth: 0 }}
              activeDot={{ r: 6, fill: '#A3423A', stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3">
        {[...points].reverse().map((p) => (
          <li key={p.sessionId} className="flex min-h-[52px] items-center gap-3 border-t border-line px-1.5 text-t15 text-soft">
            <span className="w-14 shrink-0">{shortDate(p.time)}</span>
            <span className="min-w-0 flex-1">{setText(p.set)}</span>
            <span className={`text-t17 font-strong ${p === best || p.time === best.time ? 'text-clay' : 'text-ink'}`}>
              {Math.round(p.max)} kg{p.time === best.time && <span className="sr-only">, your best</span>}
            </span>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}

function PointCard({ active, payload }: { active?: boolean; payload?: { payload: LiftPoint }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-row bg-ink px-3 py-2 text-t14 text-white">
      <span className="block font-strong">{Math.round(p.max)} kg</span>
      {shortDate(p.time)}, {setText(p.set)}
    </div>
  );
}
