import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { EXERCISES } from '@/data/exerciseLibrary';
import { Exercise, MuscleGroup, MUSCLE_REGION, MUSCLE_REGION_ORDER, Session } from '@/types/training';
import { BottomSheet, Pill } from './kit';

const ALL = Object.values(EXERCISES);
const MUSCLES: MuscleGroup[] = MUSCLE_REGION_ORDER.flatMap((region) =>
  [...new Set(ALL.flatMap((e) => e.primaryMuscles))].filter((m) => MUSCLE_REGION[m] === region).sort(),
);

/** How many Sessions each exercise appears in. */
export function computeUsageCounts(sessions: Session[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const session of sessions) {
    for (const { exercise } of session.exercises) counts[exercise.id] = (counts[exercise.id] ?? 0) + 1;
  }
  return counts;
}

interface AddExerciseSheetProps {
  sessions: Session[];
  /** Already in the workout, so left out of the list. */
  existingIds?: readonly string[];
  onClose: () => void;
  onAdd: (exercises: Exercise[]) => void;
}

export function AddExerciseSheet({ sessions, existingIds = [], onClose, onAdd }: AddExerciseSheetProps) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const uses = useMemo(() => computeUsageCounts(sessions), [sessions]);

  const shown = ALL.filter(
    (e) =>
      !existingIds.includes(e.id) &&
      e.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (muscle === null || e.primaryMuscles.includes(muscle)),
  ).sort((a, b) => (uses[b.id] ?? 0) - (uses[a.id] ?? 0));

  const toggle = (id: string) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <BottomSheet title="Add exercises" onClose={onClose}>
      <label className="mt-2.5 flex h-12 items-center gap-2.5 rounded-row bg-box px-4 focus-within:ring-2 focus-within:ring-ink">
        <Search size={18} strokeWidth={2.2} className="shrink-0 text-soft" aria-hidden="true" />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-t17 outline-none placeholder:text-soft"
        />
      </label>
      <div role="group" aria-label="Muscle" className="-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {MUSCLES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={muscle === m}
            onClick={() => setMuscle(muscle === m ? null : m)}
            className={`h-11 shrink-0 touch-manipulation rounded-full px-4 text-t15 ${
              muscle === m ? 'bg-ink font-strong text-white' : 'bg-box'
            }`}
          >
            {m}
          </button>
        ))}
      </div>
      {/* A fixed height, so the sheet doesn't jump while searching. */}
      <ul className="mx-1.5 mt-2 h-[46dvh] overflow-y-auto overscroll-contain">
        {shown.map((e) => {
          const on = selected.includes(e.id);
          const count = uses[e.id] ?? 0;
          return (
            <li key={e.id} className="border-t border-line first:border-t-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(e.id)}
                className="flex min-h-[62px] w-full items-center gap-3 py-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-t17 font-strong">{e.name}</span>
                  <span className="block text-t15 text-soft">
                    {e.primaryMuscles.join(', ')}
                    {count > 0 && `. Done ${count === 1 ? 'once' : `${count} times`}`}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`grid size-7 shrink-0 place-items-center rounded-full ${on ? 'bg-ink text-white' : 'ring-[1.5px] ring-inset ring-edge'}`}
                >
                  {on && <Check size={16} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="py-4 text-t17 text-ink-2">No exercise found.</li>}
      </ul>
      <Pill
        className="mt-3 w-full"
        disabled={selected.length === 0}
        onClick={() => onAdd(ALL.filter((e) => selected.includes(e.id)))}
      >
        {selected.length < 2 ? 'Add exercise' : `Add ${selected.length} exercises`}
      </Pill>
    </BottomSheet>
  );
}
