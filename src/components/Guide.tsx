import { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { CANDITO_REP_MULTIPLIERS } from '@/lib/canditoMultipliers';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Buddy } from './Buddy';

/** What the app is for and what a lifter needs to know, in plain words.
 *  Follows docs/powerlifting-knowledge.md; change both together. */
export function Guide({ onBack }: { onBack: () => void }) {
  return (
    <main className="mx-auto max-w-[480px] px-5 pb-[max(34px,env(safe-area-inset-bottom))] pt-[max(6px,env(safe-area-inset-top))]">
      <button type="button" aria-label="Back" onClick={onBack} className="-ml-3 grid size-11 place-items-center">
        <ChevronLeft size={24} strokeWidth={2.2} />
      </button>
      <h1 className="mt-0.5 text-t36">Guide</h1>
      <P className="mt-2.5">
        Lift Buddy helps you get stronger in the squat, bench press and deadlift. Your program sets the weights for the
        barbell lifts, you record what you really lifted, and the app shows whether you are getting stronger.
      </P>
      <nav aria-label="In this guide" className="mt-5 grid grid-cols-2 gap-x-5">
        {CHAPTERS.map(({ id, title }) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={(e) => {
              // Scroll without leaving an entry behind for the phone's back button.
              e.preventDefault();
              const heading = document.getElementById(id);
              heading?.scrollIntoView({ block: 'start' });
              heading?.focus({ preventScroll: true });
            }}
            className="flex min-h-[46px] items-center border-t border-line text-t17 font-strong"
          >
            {title}
          </a>
        ))}
      </nav>
      {CHAPTERS.map(({ id, title, body }) => (
        <section key={id}>
          <h2 id={id} tabIndex={-1} className="scroll-mt-[calc(16px+env(safe-area-inset-top))] pt-10 text-t24 outline-none">
            {title}
          </h2>
          {body}
        </section>
      ))}
    </main>
  );
}

function P({ children, className = 'mt-2' }: { children: ReactNode; className?: string }) {
  return <p className={`text-t17 !leading-normal text-ink-2 [text-wrap:pretty] ${className}`}>{children}</p>;
}

function Terms({ items }: { items: [term: string, meaning: string][] }) {
  return (
    <dl className="mt-1">
      {items.map(([term, meaning]) => (
        <div key={term} className="border-t border-line py-3 first:border-t-0">
          <dt className="text-t17 font-strong">{term}</dt>
          <dd className="mt-0.5 text-t17 !leading-normal text-ink-2">{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

interface TableProps {
  head: string[];
  rows: ReactNode[][];
  /** Grid columns, e.g. "124px 1fr". */
  columns: string;
}

function Table({ head, rows, columns }: TableProps) {
  const row = { gridTemplateColumns: columns };
  return (
    <div role="table" className="-mx-2.5 mt-3.5 rounded-box bg-box px-4 pb-1.5 pt-3">
      <div role="row" className="grid gap-3 pb-2 text-t15 text-soft" style={row}>
        {head.map((h) => <span key={h} role="columnheader">{h}</span>)}
      </div>
      {rows.map((cells, r) => (
        <div key={r} role="row" className="grid min-h-11 items-center gap-3 border-t border-line py-1.5 text-t17" style={row}>
          {cells.map((cell, c) => (
            <span key={c} role="cell" className={c === 0 ? 'font-strong' : 'text-ink-2'}>{cell}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** A set of 5 reps: filled is done, outlined is what was left. */
function RepsLeft({ left }: { left: number }) {
  return (
    <span aria-hidden="true" className="flex gap-[3px]">
      {Array.from({ length: 5 + left }, (_, i) => (
        <span key={i} className={`h-5 w-[7px] rounded-sm ${i < 5 ? 'bg-ink' : 'border-[1.5px] border-ink'}`} />
      ))}
    </span>
  );
}

/** What the head on the rest bar means. */
function BuddyDuringRest() {
  const showBuddy = useTrainingStore((s) => s.showBuddy);
  if (!showBuddy) return null;
  return (
    <>
      <P>The head on the black bar comes up as your rest runs out.</P>
      <div className="buddy-still -mx-2.5 mt-14 flex min-h-[52px] items-center rounded-full bg-ink px-3 text-center text-t15 font-strong text-white">
        {([['Start', 0], ['Halfway', 0.5], ['Nearly', 0.92], ['Go', 1]] as const).map(([text, progress]) => (
          <span key={text} className="relative flex min-h-[52px] flex-1 items-center justify-center self-stretch">
            {text}
            <Buddy
              pose={progress < 1 ? 'rest' : 'go'}
              progress={progress}
              className="absolute bottom-full left-1/2 size-[56px] -translate-x-1/2 translate-y-[11%]"
            />
          </span>
        ))}
      </div>
    </>
  );
}

const CHAPTERS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'use',
    title: 'Using the app',
    body: (
      <Terms
        items={[
          ['Ahead', 'Plan shows your next workouts with their dates and weights. If you train a day later, the rest moves along by a day.'],
          ['Before', 'Note how you slept and how you feel. It changes nothing in your plan, but helps explain a good or bad day later.'],
          ['During', 'Do the planned sets and rate each one. Log the reps you really did, also when you missed some. Warm-ups are not recorded.'],
          ['After', 'Look at your trend over a few weeks. One bad day says very little.'],
        ]}
      />
    ),
  },
  {
    id: 'rpe',
    title: 'Rating a set',
    body: (
      <>
        <P>RPE says how hard a set was, by how many good reps you had left.</P>
        <Table
          head={['RPE', 'Reps left', 'In a set of 5']}
          columns="44px 1fr 116px"
          rows={['None', 'One', 'Two', 'Three', 'Four or more'].map((left, i) => [10 - i, left, <RepsLeft key={i} left={i} />])}
        />
        <P className="mt-3.5">
          Halves are for in between: 8.5 means one, maybe two left. Most people guess too low at first, so a true 9 is
          often logged as an 8.
        </P>
        <P className="mt-3">
          The same weight feeling harder is normal in hard weeks. If your estimated max falls three sessions in a row,
          consider an easier week.
        </P>
      </>
    ),
  },
  {
    id: 'max-reps',
    title: 'Max-rep sets',
    body: (
      <>
        <P>
          One set of as many good reps as you can. In week 2, your squat reps decide how many back-off sets follow, with
          60 seconds of rest in between. Use a spotter or safety pins.
        </P>
        <Table
          head={['Reps you did', 'Back-off sets']}
          columns="124px 1fr"
          rows={[
            ['10 or more', '10 × 3'],
            ['8 or 9', '8 × 3'],
            ['7', '5 × 3'],
            ['Fewer than 7', 'None. Lower your training max by 2.5%'],
          ]}
        />
        <P className="mt-[18px]">
          In week 5, one max-rep set per lift gives your new max. Multiply the weight by the number for your reps. For
          example, 170 kg for 3 reps is about 185 kg.
        </P>
        <Table
          head={['Reps', 'Multiply by']}
          columns="124px 1fr"
          rows={CANDITO_REP_MULTIPLIERS.map(({ reps, mult }) => [reps, mult.toFixed(2)])}
        />
      </>
    ),
  },
  {
    id: 'accessories',
    title: 'Accessories',
    body: (
      <P>
        You choose these weights yourself. Start with a weight you can lift for the lowest planned number of reps. Add
        reps each session. When every set reaches the highest number without going over the planned RPE, add weight and
        start low again.
      </P>
    ),
  },
  {
    id: 'rest',
    title: 'Resting',
    body: (
      <>
        <P>Heavy sets need long rests. The timer starts by itself, and you can change or skip it.</P>
        <BuddyDuringRest />
        <Table
          head={['Reps in the set', 'Rest']}
          columns="164px 1fr"
          rows={[
            ['1 to 5', '4 minutes'],
            ['6 to 8', '3 minutes'],
            ['9 to 12', '2½ minutes'],
            ['13 or more', '1½ minutes'],
            ['Deadlifts', '1 minute extra'],
            ['Back-off sets after a max-rep set', '1 minute'],
          ]}
        />
      </>
    ),
  },
  {
    id: 'words',
    title: 'Words',
    body: (
      <Terms
        items={[
          ['Estimated max', 'The most you could probably lift once, worked out from the weight, reps and RPE of a normal set. It is most accurate for 1 to 5 reps. Only compare sets with similar reps. Sets at RPE 6 or with more than 10 reps are left out.'],
          ['Training max', 'The number your program takes its percentages from. You choose it yourself: a recent max, or a little less. If you change it, all planned weights change.'],
          ['Top set', 'Your best set of an exercise that day: the one with the highest estimated max.'],
          ['New best', 'Your highest estimated max so far for that exercise.'],
        ]}
      />
    ),
  },
  {
    id: 'holding-back',
    title: 'Holding back',
    body: (
      <>
        <P>These are rules of thumb, not orders.</P>
        <Table
          head={['If you', 'Then']}
          columns="136px 1fr"
          rows={[
            ['Slept under 6 hours', 'Lower your top set by 5 to 10%'],
            ['Have little energy', 'Do 20 to 30% fewer sets, and don’t chase a new best'],
            ['Are very sore', 'Do fewer sets for those muscles, or move the day'],
          ]}
        />
      </>
    ),
  },
  {
    id: 'blocks',
    title: 'Blocks',
    body: (
      <>
        <P>You cannot train heavy and do a lot of work at the same time for long. So a program goes in steps.</P>
        <Terms
          items={[
            ['Hypertrophy', 'Many sets at moderate weights, to build muscle.'],
            ['Intensification', 'Heavier weights and fewer sets, to turn that work into strength.'],
            ['Realization', 'Very heavy weights and little work, to show what you can lift.'],
            ['Deload', 'One week with the same weights but about half the sets, to recover. It is not in your six weeks, so consider one before you start the next round.'],
          ]}
        />
      </>
    ),
  },
  {
    id: 'test-day',
    title: 'Test day',
    body: (
      <>
        <P>Three tries per lift, and only the best one counts.</P>
        <Terms
          items={[
            ['Opener', 'A weight you are sure of, about 92%.'],
            ['Second', 'Hard, but with one rep left, about 97%.'],
            ['Third', 'Your new max. Choose it after you have felt the second.'],
          ]}
        />
      </>
    ),
  },
  {
    id: 'lifts',
    title: 'The three lifts',
    body: (
      <>
        <Table
          head={['Lift', 'Per week', 'Recovery']}
          columns="84px 1fr 1fr"
          rows={[
            ['Squat', '2 to 3 times', '2 to 3 days'],
            ['Bench', '2 to 4 times', '1 to 2 days'],
            ['Deadlift', '1 to 2 times', '3 to 4 days'],
          ]}
        />
        <P className="mt-3.5">
          The deadlift tires your whole body the most, so it usually comes late in a session or gets its own day.
        </P>
      </>
    ),
  },
];
