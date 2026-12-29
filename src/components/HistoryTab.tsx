import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { MAIN_LIFTS } from '@/types/training';
import { topSet } from '@/lib/e1rm';
import { buildHistoryModel, HistSession } from '@/lib/historyModel';
import { weekStart } from '@/lib/volume';
import { setText } from '@/lib/workoutPlan';
import { BottomSheet, Choices, Page, Pill, Section, SmallButton } from './kit';
import { BackupSection } from './BackupSection';
import { SessionSheet } from './SessionSheet';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Weeks in the list before "Show older sessions". */
const WEEKS_SHOWN = 12;

const format = (time: number | Date, options: Intl.DateTimeFormatOptions) =>
  new Date(time).toLocaleDateString('en-GB', options);
const wholeKg = (kg: number) => Math.round(kg).toLocaleString('en-GB');
const dayStart = (time: number | Date) => new Date(time).setHours(0, 0, 0, 0);

/** "21 to 27 December", "28 December to 3 January" */
function weekText(monday: number): string {
  const start = new Date(monday);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const long = { day: 'numeric', month: 'long' } as const;
  return `${format(start, start.getMonth() === end.getMonth() ? { day: 'numeric' } : long)} to ${format(end, long)}`;
}

interface Filter {
  lift: string;
  bestsOnly: boolean;
}
const NO_FILTER: Filter = { lift: '', bestsOnly: false };

export function HistoryTab() {
  const sessions = useTrainingStore((s) => s.sessions);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const all = useMemo(
    () => [...buildHistoryModel(sessions).values()].sort((a, b) => b.session.startTime - a.session.startTime),
    [sessions],
  );
  const shown = all.filter(
    (h) =>
      (!filter.bestsOnly || h.prs.length > 0) &&
      (!filter.lift || h.session.exercises.some((e) => e.exercise.name === filter.lift)),
  );
  const weeks = useMemo(() => {
    const byWeek = new Map<number, HistSession[]>();
    for (const h of shown) {
      const monday = weekStart(new Date(h.session.startTime)).getTime();
      byWeek.set(monday, [...(byWeek.get(monday) ?? []), h]);
    }
    return [...byWeek];
  }, [shown]);

  const since = weekStart(new Date(), -11).getTime();
  const recent = all.filter((h) => h.session.startTime >= since);
  const bests = recent.reduce((n, h) => n + h.prs.length, 0);
  const isFiltered = filter.bestsOnly || filter.lift !== '';
  const open = all.find((h) => h.session.id === openId);

  return (
    <Page>
      <div className="flex items-center justify-between">
        <h1 className="text-t36">History</h1>
        {all.length > 0 && (
          <SmallButton on={isFiltered} onClick={() => setFiltering(true)}>
            {isFiltered ? 'Filter on' : 'Filter'}
          </SmallButton>
        )}
      </div>

      {all.length === 0 ? (
        <p className="mt-2 text-t17 !leading-normal text-ink-2">Your sessions show here once you have finished one.</p>
      ) : (
        <>
          <p className="mt-2 text-t15 text-soft">
            <strong className="font-strong text-ink">{recent.length} {recent.length === 1 ? 'session' : 'sessions'}</strong> and{' '}
            <strong className="font-strong text-ink">{bests} new {bests === 1 ? 'best' : 'bests'}</strong> in 12 weeks
          </p>
          <Calendar sessions={shown} latest={all[0].session.startTime} onOpen={setOpenId} />

          {weeks.length === 0 && <p className="mt-7 text-t17 text-ink-2">No sessions match this filter.</p>}
          {(showAll ? weeks : weeks.slice(0, WEEKS_SHOWN)).map(([monday, items]) => (
            <Section
              key={monday}
              title={weekText(monday)}
              aside={
                <span className="shrink-0 text-t14 text-soft">
                  {wholeKg(items.reduce((kg, h) => kg + h.stats.totalVolume, 0))} kg
                </span>
              }
            >
              <ul className="mt-0.5">
                {items.map((h) => (
                  <SessionRow key={h.session.id} item={h} onOpen={() => setOpenId(h.session.id)} />
                ))}
              </ul>
            </Section>
          ))}
          {!showAll && weeks.length > WEEKS_SHOWN && (
            <SmallButton className="mt-5" onClick={() => setShowAll(true)}>Show older sessions</SmallButton>
          )}
        </>
      )}

      <BackupSection />
      <BuddySection />

      {open && <SessionSheet item={open} onClose={() => setOpenId(null)} />}
      {filtering && (
        <FilterSheet filter={filter} onChange={setFilter} count={shown.length} onClose={() => setFiltering(false)} />
      )}
    </Page>
  );
}

function SessionRow({ item, onOpen }: { item: HistSession; onOpen: () => void }) {
  const { session, stats, title, prs } = item;
  const first = session.exercises.find((e) => topSet(e.sets));
  const top = first && topSet(first.sets);
  return (
    <li className="border-t border-line first:border-t-0">
      <button type="button" onClick={onOpen} className="flex min-h-[68px] w-full items-center gap-3 py-2 text-left">
        <span className="w-[34px] shrink-0 self-start">
          <span className="block text-t20 !leading-[1.35]">{new Date(session.startTime).getDate()}</span>
          <span className="block text-t14 text-soft">{format(session.startTime, { weekday: 'short' })}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-t17 font-strong">{title}</span>
          {top && (
            <span className="block text-t15 text-soft">
              {first.exercise.name} {setText(top)}
            </span>
          )}
          <span className="flex flex-wrap gap-x-3 text-t15 text-soft">
            {stats.completedSets} {stats.completedSets === 1 ? 'set' : 'sets'}, {wholeKg(stats.totalVolume)} kg
            {prs.length > 0 && (
              <span className="flex items-center gap-1.5 font-strong text-clay">
                <span className="size-2 rounded-full bg-clay" />
                New best
              </span>
            )}
          </span>
        </span>
        <ChevronRight size={18} strokeWidth={2.2} className="shrink-0 text-soft" aria-hidden="true" />
      </button>
    </li>
  );
}

/** The off switch. Everything the buddy shows is also there in words or numbers. */
function BuddySection() {
  const { showBuddy, setShowBuddy } = useTrainingStore();
  return (
    <Section title="Buddy" className="mt-10">
      <p className="mb-3 mt-1 text-t15 text-soft [text-wrap:pretty]">
        The head on the black button. It comes up as your rest runs out, and sleeps once you have trained.
      </p>
      <Choices
        label="Buddy"
        options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
        value={showBuddy ? 'on' : 'off'}
        onChange={(value) => setShowBuddy(value === 'on')}
      />
    </Section>
  );
}

// ─── Calendar ──────────────────────────────────────────────────────────────

interface CalendarProps {
  sessions: HistSession[];
  latest: number;
  onOpen: (sessionId: string) => void;
}

function Calendar({ sessions, latest, onOpen }: CalendarProps) {
  const [month, setMonth] = useState(() => new Date(new Date(latest).getFullYear(), new Date(latest).getMonth(), 1));
  const today = new Date();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const blanks = (month.getDay() + 6) % 7;
  const isLast = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  const byDay = new Map<number, HistSession[]>();
  for (const h of sessions) {
    const day = dayStart(h.session.startTime);
    byDay.set(day, [...(byDay.get(day) ?? []), h]);
  }

  const nav = 'grid size-11 place-items-center disabled:text-faint';
  return (
    <Section
      className="mt-4"
      title={format(month, { month: 'long', year: 'numeric' })}
      aside={
        <span className="-mr-3 flex">
          <button type="button" aria-label="Previous month" onClick={() => move(-1)} className={nav}>
            <ChevronLeft size={20} strokeWidth={2.2} />
          </button>
          <button type="button" aria-label="Next month" disabled={isLast} onClick={() => move(1)} className={nav}>
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
        </span>
      }
    >
      <div className="grid grid-cols-7 gap-1.5 text-center text-t15">
        {WEEKDAYS.map((d) => (
          <span key={d} className="text-t14 text-soft">{d}</span>
        ))}
        {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
          const done = byDay.get(date.getTime());
          const isToday = date.getTime() === dayStart(today);
          const best = done?.some((h) => h.prs.length > 0);
          const ring = isToday ? 'ring-[1.5px] ring-inset ring-ink' : '';
          return done ? (
            <button
              key={i}
              type="button"
              aria-label={`${format(date, { day: 'numeric', month: 'long' })}, open session${best ? ', new best' : ''}`}
              onClick={() => onOpen((done.find((h) => h.prs.length > 0) ?? done[0]).session.id)}
              className={`h-11 touch-manipulation rounded-row font-strong active:opacity-80 ${best ? 'bg-clay text-white' : 'bg-clay-pale'} ${ring}`}
            >
              {i + 1}
            </button>
          ) : (
            <span key={i} className={`grid h-11 place-items-center rounded-row ${isToday ? `font-strong ${ring}` : 'text-soft'}`}>
              {i + 1}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex gap-[18px] text-t14 text-soft">
        <span className="flex items-center gap-[7px]"><span className="size-3.5 rounded bg-clay-pale" />Trained</span>
        <span className="flex items-center gap-[7px]"><span className="size-3.5 rounded bg-clay" />New best</span>
      </div>
    </Section>
  );
}

// ─── Filter ────────────────────────────────────────────────────────────────

interface FilterSheetProps {
  filter: Filter;
  count: number;
  onChange: (filter: Filter) => void;
  onClose: () => void;
}

function FilterSheet({ filter, count, onChange, onClose }: FilterSheetProps) {
  const lifts = [{ value: '', label: 'All' }, ...MAIN_LIFTS.map((l) => ({ value: l as string, label: l === 'Bench Press' ? 'Bench' : l }))];
  return (
    <BottomSheet title="Filter" onClose={onClose}>
      <h3 className="mx-1.5 mb-2.5 mt-3 text-t17 font-strong">Sessions with</h3>
      <Choices label="Sessions with" options={lifts} value={filter.lift} onChange={(lift) => onChange({ ...filter, lift })} />
      <h3 className="mx-1.5 mb-2.5 mt-[22px] text-t17 font-strong">Show</h3>
      <Choices
        label="Show"
        options={[{ value: 0, label: 'Every session' }, { value: 1, label: 'Only new bests' }]}
        value={filter.bestsOnly ? 1 : 0}
        onChange={(v) => onChange({ ...filter, bestsOnly: v === 1 })}
      />
      <div className="mt-6 flex gap-2">
        <Pill quiet onClick={() => { onChange(NO_FILTER); onClose(); }} className="flex-1">Clear</Pill>
        <Pill onClick={onClose} className="flex-[1.4]">
          Show {count} {count === 1 ? 'session' : 'sessions'}
        </Pill>
      </div>
    </BottomSheet>
  );
}
