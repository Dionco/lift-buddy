import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Index from '@/pages/Index';
import { canditoHybridProgram } from '@/data/canditoHybridProgram';
import { EXERCISES } from '@/data/exerciseLibrary';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Session } from '@/types/training';

const store = () => useTrainingStore.getState();
const day = canditoHybridProgram.blocks[0].weeks[1].days[4]; // Week 2, day 5

/** Buttons by accessible name; `getByRole` is slow on a full workout screen. */
const buttons = (name: string) =>
  [...document.querySelectorAll('button')].filter((b) => (b.getAttribute('aria-label') ?? b.textContent) === name);
const tap = (name: string) => {
  expect(buttons(name).length, `buttons called "${name}"`).toBe(1);
  fireEvent.click(buttons(name)[0]);
};
const dialog = () => document.querySelector('[role=dialog] h2')?.textContent;

beforeEach(() => {
  useTrainingStore.setState({
    sessions: [],
    activeSession: null,
    lastReadiness: null,
    restEndsAt: null,
    showBuddy: true,
    trainingMaxes: { squat: 180, bench: 120, deadlift: 220 },
    program: { ...canditoHybridProgram, currentBlockIndex: 0, currentWeekIndex: 1, currentDayIndex: 4 },
  });
});

describe('starting a session', () => {
  it('goes from today, through the check-in, into the workout', () => {
    render(<Index />);
    tap('Start session');
    expect(dialog()).toBe('How are you feeling?');
    expect(buttons('Save and start')[0]).toBeDisabled();
    tap('More sleep');
    tap('Energy 4, Good');
    tap('Soreness 2, Mild');
    tap('Save and start');
    expect(store().activeSession).toMatchObject({
      programDayId: day.id,
      workoutName: `Week 2 · ${day.name}`,
      readiness: { sleep: 7, energy: 4, soreness: 2 },
    });
    expect(store().activeSession!.exercises).toHaveLength(day.exercises.length);
    expect(buttons('Finish')).toHaveLength(1);
  });

  it('asks how you feel once a day', () => {
    useTrainingStore.setState({ lastReadiness: { readiness: { sleep: 8, energy: 3, soreness: 1 }, timestamp: Date.now() } });
    render(<Index />);
    tap('Start session');
    expect(store().activeSession!.readiness).toEqual({ sleep: 8, energy: 3, soreness: 1 });
  });

  it('starts nothing when the check-in is closed', () => {
    render(<Index />);
    tap('Start session');
    tap('Back to today');
    expect(store().activeSession).toBeNull();
  });

  it('asks for training maxes first when there are none', () => {
    useTrainingStore.setState({ trainingMaxes: null });
    render(<Index />);
    tap('Start session');
    expect(dialog()).toBe('Training maxes');
    for (const [lift, kg] of [['Squat', '180'], ['Bench Press', '120,5'], ['Deadlift', '220']]) {
      fireEvent.change(screen.getByLabelText(new RegExp(`^${lift}`)), { target: { value: kg } });
    }
    tap('Save');
    expect(store().trainingMaxes).toEqual({ squat: 180, bench: 120.5, deadlift: 220 });
    expect(store().activeSession).toBeNull();
  });
});

describe('a running session', () => {
  const running = (): Session => ({ id: 'now', startTime: Date.now() - 60_000, programDayId: day.id, exercises: [] });

  it('comes back after a reload', () => {
    useTrainingStore.setState({ activeSession: running() });
    render(<Index />);
    expect(buttons('Finish')).toHaveLength(1);
  });

  it('stays one tap away on every tab and after a look at the guide, and nothing can replace it', () => {
    useTrainingStore.setState({ activeSession: running() });
    render(<Index />);
    tap('Minimise session');
    const resume = () => screen.getByText('Back to your workout');
    for (const tab of ['Plan', 'Progress', 'History', 'Train']) {
      tap(tab);
      expect(resume()).toBeInTheDocument();
    }
    tap('Guide');
    tap('Back');
    expect(resume()).toBeInTheDocument();
    expect(buttons('Start session')).toHaveLength(0);
    expect(buttons('Start an empty workout instead')).toHaveLength(0);
    fireEvent.click(resume());
    expect(store().activeSession!.id).toBe('now');
  });
});

describe('ending a session', () => {
  const withOneOfTwoSets = (): Session => ({
    id: 'now', startTime: Date.now() - 60_000,
    exercises: [{
      id: 'l', exercise: EXERCISES.squat,
      sets: [
        { id: 'a', weight: 140, reps: 5, rpe: 8, timestamp: 1, completed: true },
        { id: 'b', weight: 0, reps: 0, rpe: 0, timestamp: 0, completed: false },
      ],
    }],
  });
  beforeEach(() => {
    useTrainingStore.setState({ activeSession: withOneOfTwoSets() });
    render(<Index />);
    tap('Finish');
  });

  it('can go back to the workout as long as it is not saved', () => {
    tap('Finish with 1 set');
    expect(store().sessions).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Knee felt odd' } });
    tap('Back to the workout');
    expect(buttons('Finish')).toHaveLength(1);
    expect(store().activeSession!.note).toBe('Knee felt odd');
    expect(store().activeSession!.exercises[0].sets[0].weight).toBe(140);
  });

  it('discards logged sets only after a second question', () => {
    tap('Discard this workout');
    expect(store().activeSession).not.toBeNull();
    tap('Discard workout');
    expect(store().activeSession).toBeNull();
    expect(store().sessions).toHaveLength(0);
    expect(buttons('Start session')).toHaveLength(1);
  });
});

it('moves on from a day with nothing planned', () => {
  const block = canditoHybridProgram.blocks.length - 1;
  useTrainingStore.setState({
    program: { ...canditoHybridProgram, currentBlockIndex: block, currentWeekIndex: 1, currentDayIndex: 3 },
  });
  render(<Index />);
  tap('Go to the next day');
  expect(store().program.currentDayIndex).toBe(4);
  expect(buttons('Start session')).toHaveLength(1);
});

describe('the plan', () => {
  const HOUR = 3_600_000;
  /** Week 2, `d` days ago; the cursor is on day 5. */
  const did = (dayIndex: number, daysAgo: number): Session => {
    const { id, name } = canditoHybridProgram.blocks[0].weeks[1].days[dayIndex];
    const startTime = Date.now() - daysAgo * 24 * HOUR - 1000;
    const sets = [{ id: `s${id}`, weight: 82.5, reps: 5, rpe: 8, timestamp: startTime, completed: true }];
    return {
      id: `did-${id}`, startTime, endTime: startTime + 1000, programDayId: id, workoutName: `Week 2 · ${name}`,
      exercises: [{ id: `l${id}`, exercise: EXERCISES.closeGripBench, sets }],
    };
  };
  const list = () => {
    tap('Plan');
    tap('List');
  };
  const row = (title: string, n = 0) => screen.getAllByText(title)[n].closest('button')!;

  it('starts at this week, with the weights, and has the earlier weeks closed below it', () => {
    render(<Index />);
    list();
    const weeks = [...document.querySelectorAll('button[aria-expanded]')];
    expect(weeks.map((b) => [b.textContent!.match(/^Week \d/)![0], b.getAttribute('aria-expanded')])).toEqual([
      ['Week 2', 'true'], ['Week 3', 'true'], ['Week 4', 'false'], ['Week 5', 'false'], ['Week 6', 'false'], ['Week 1', 'false'],
    ]);
    expect(row('Heavy bench single + accessories')).toHaveTextContent(/Today.*Bench press 110 kg × 1.*3 accessories/);
  });

  it('ticks only the days you did, and shows what you did on them', () => {
    useTrainingStore.setState({ sessions: [did(1, 3)] });
    render(<Index />);
    list();
    expect(screen.getAllByRole('img', { name: 'Done' })).toHaveLength(1);
    expect(row('Max-rep squat + max-rep deadlift')).toHaveTextContent('Not done');
    fireEvent.click(row('Close-grip bench'));
    expect(dialog()).toBe('Close-grip bench');
    expect(document.querySelector('[role=dialog]')).toHaveTextContent('82.5 kg × 5');
    expect(buttons('Do this workout again')).toHaveLength(1);
  });

  it('says when the next workout is, once today is done', () => {
    useTrainingStore.setState({ sessions: [did(3, 0)] });
    render(<Index />);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const name = tomorrow.toLocaleDateString('en-GB', { weekday: 'long' });
    expect(screen.getByText(`Week 2, day 5 of 5, planned for ${name}`)).toBeInTheDocument();
    list();
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('does another workout next only after a second question', () => {
    render(<Index />);
    list();
    fireEvent.click(row('Close-grip bench'));
    tap('Do this workout next');
    expect(dialog()).toBe('Do this workout next?');
    tap('Stay at week 2, day 5');
    expect(store().program.currentDayIndex).toBe(4);
    fireEvent.click(row('Close-grip bench'));
    tap('Do this workout next');
    tap('Go to week 2, day 2');
    expect(store().program.currentDayIndex).toBe(1);
    expect(screen.getByText('Week 2, day 2 of 5')).toBeInTheDocument();
  });

  it('shows the heaviest set of each lift per week', () => {
    render(<Index />);
    tap('Plan');
    tap('Lifts');
    const cells = [...document.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent));
    expect(cells[1]).toEqual(['2Now', '145max reps', '110× 1', '175max reps']);
    expect(cells[5]).toEqual(['6', '180× 1', '120× 1', '220× 1']);
    expect(screen.getByText(/so the weights of week 6 will still change/)).toBeInTheDocument();
  });

  it('has the next workouts on Train, and opens them there', () => {
    render(<Index />);
    fireEvent.click(row('Heavy squat + deadlift + bench'));
    expect(dialog()).toBe('Heavy squat + deadlift + bench');
    tap('Close');
    tap('Whole plan');
    expect(screen.getByRole('heading', { name: 'Plan' })).toBeInTheDocument();
  });

  /** The calendar's days that can be opened, by what a screen reader says. */
  const days = () => buttonsLike(/^\w+day \d+ \w+, /).map((b) => b.getAttribute('aria-label')!);
  const buttonsLike = (label: RegExp) => [...document.querySelectorAll('button')].filter((b) => label.test(b.getAttribute('aria-label') ?? ''));

  it('opens on a calendar week, with the heaviest set of each lift', () => {
    render(<Index />);
    tap('Plan');
    expect(days()[0]).toMatch(/, today, planned: Heavy bench single \+ accessories\. Bench 110, 1 × 1$/);
    fireEvent.click(buttonsLike(/, today, planned/)[0]);
    expect(dialog()).toBe('Heavy bench single + accessories');
  });

  it('says what the percentages are when there are no training maxes', () => {
    useTrainingStore.setState({ trainingMaxes: null });
    render(<Index />);
    tap('Plan');
    expect(days()[0]).toMatch(/Bench \d+(\.\d)?%, /);
    expect(screen.getByText(/A % is of your training max/)).toBeInTheDocument();
    expect(screen.queryByText(/in kg/)).toBeNull();
    tap('Set training maxes to see kg');
    expect(dialog()).toBe('Training maxes');
  });

  const isOff = (name: string) => buttons(name)[0].getAttribute('aria-disabled') === 'true';

  it('goes through the weeks up to test day, and back to today', () => {
    render(<Index />);
    tap('Plan');
    let weeks = 1;
    while (!isOff('Next week')) {
      tap('Next week');
      weeks += 1;
    }
    expect(weeks).toBeGreaterThan(4);
    expect(days().at(-1)).toMatch(/Test day\. Squat 180, attempts\. Bench 120, attempts\. Deadlift 220, attempts$/);
    expect(screen.getByText(/The tests in week 5 will change these weights/)).toBeInTheDocument();
    tap('Today');
    expect(buttonsLike(/, today, planned/)).toHaveLength(1);
    expect(buttons('Today')).toHaveLength(0);
    // That button is gone; the focus is on the dates it brought back.
    expect(document.activeElement?.tagName).toBe('H2');
  });

  describe('Month', () => {
    afterEach(() => vi.useRealTimers());

    it('shows one calendar month at a time, up to test day', () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 30, 12) });
      render(<Index />);
      tap('Plan');
      tap('Month');
      const planned = () => days().filter((d) => /, planned: /.test(d));
      expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
      expect(planned().every((d) => / December, /.test(d))).toBe(true);
      let count = planned().length;
      tap('Next month');
      expect(screen.getByRole('heading', { name: 'January 2027' })).toBeInTheDocument();
      // January starts on a Friday; its first row still has the program week in front.
      const firstRow = [...screen.getByText('Wk', { selector: '[aria-hidden]' }).parentElement!.children].slice(8, 16);
      expect(firstRow.map((cell) => cell.textContent).slice(0, 5)).toEqual([expect.stringMatching(/^\d+$/), '', '', '', '']);
      expect(planned().every((d) => / January, /.test(d))).toBe(true);
      count += planned().length;
      while (!isOff('Next month')) {
        tap('Next month');
        count += planned().length;
      }
      // From week 2, day 5: that day, four weeks of five, less the rest day in week 6.
      expect(count).toBe(20);
      expect(days().at(-1)).toMatch(/Test day\..* Week 6$/);
      tap('Today');
      expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
    });
  });

  it('goes to the next week with a swipe, and not with a scroll', () => {
    render(<Index />);
    tap('Plan');
    const swipe = (dx: number, dy: number) => {
      const day = buttonsLike(/planned: /)[0] ?? screen.getByText('Squat');
      fireEvent.touchStart(day, { touches: [{ clientX: 200, clientY: 300 }] });
      fireEvent.touchEnd(day, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] });
    };
    swipe(-80, 120);
    expect(buttons('Today')).toHaveLength(0);
    swipe(-80, 10);
    expect(buttons('Today')).toHaveLength(1);
    swipe(80, 10);
    expect(buttons('Today')).toHaveLength(0);
  });

  it('shows a workout of your own next to the one that is still planned', () => {
    useTrainingStore.setState({ sessions: [{ ...did(1, 0), id: 'own', programDayId: undefined, workoutName: 'Arms' }] });
    render(<Index />);
    tap('Plan');
    tap('Month');
    // One square for two workouts leads to the week, where each has its own place.
    fireEvent.click(buttonsLike(/, today, done: Arms\..*planned: Heavy bench single/)[0]);
    fireEvent.click(buttonsLike(/, today, done: Arms/)[0]);
    expect(dialog()).toBe('Arms');
    tap('Close');
    expect(buttonsLike(/, today, planned: Heavy bench single/)).toHaveLength(1);
  });

  it('keeps the view when you come back, and gives the focus back after a sheet', async () => {
    render(<Index />);
    tap('Plan');
    tap('Month');
    tap('Train');
    tap('Plan');
    const today = buttonsLike(/, today, planned/)[0];
    expect(buttons('Next month')).toHaveLength(1);
    today.focus();
    fireEvent.click(today);
    tap('Close');
    await waitFor(() => expect(document.activeElement).toBe(today));
    fireEvent.click(today);
    tap('Go to Train');
    expect(buttons('Start session')).toHaveLength(1);
  });

  it('says what you skip, and where test day goes', () => {
    render(<Index />);
    list();
    fireEvent.click(row('Paused bench + bench volume', 1));
    tap('Do this workout next');
    expect(document.querySelector('[role=dialog]')).toHaveTextContent(
      /You go to week 3, day 3, and skip 3 workouts\. Test day moves to \w+day \d+ \w+\. Your past sessions/,
    );
  });

  it('shows what you lifted on a day that is done, and opens that session', () => {
    useTrainingStore.setState({ sessions: [did(3, 0), { ...did(1, 0), id: 'own', programDayId: undefined, workoutName: 'Arms', startTime: Date.now() - 40 * 24 * HOUR }] });
    render(<Index />);
    tap('Plan');
    fireEvent.click(buttonsLike(/, today, done: Max-rep squat \+ paused deadlift\. Close-grip bench 82\.5, 1 × 5$/)[0]);
    expect(dialog()).toBe('Max-rep squat + paused deadlift');
    expect(buttons('Do this workout again')).toHaveLength(1);
    tap('Close');
    // A workout of your own, from before the program.
    tap('Month');
    while (buttonsLike(/done: Arms/).length === 0) tap('Previous month');
    fireEvent.click(buttonsLike(/done: Arms/)[0]);
    expect(dialog()).toBe('Arms');
  });

  it('restarts from week 1 after a second question', () => {
    render(<Index />);
    tap('Plan');
    tap('Restart program');
    tap('Restart from week 1');
    expect(store()).toMatchObject({ trainingMaxes: null, program: { currentWeekIndex: 0, currentDayIndex: 0 } });
    expect(store().programStartedAt).toBeGreaterThan(Date.now() - HOUR);
    expect(dialog()).toBe('Training maxes');
  });
});

it('opens a past session from History, and filters on new bests', () => {
  const squat = (id: string, days: number, weight: number): Session => {
    const startTime = Date.now() - days * 86_400_000;
    const sets = [{ id, weight, reps: 5, rpe: 8, timestamp: startTime, completed: true }];
    return { id, startTime, endTime: startTime + 3_600_000, workoutName: `Squat ${id}`, exercises: [{ id, exercise: EXERCISES.squat, sets }] };
  };
  useTrainingStore.setState({ sessions: [squat('one', 9, 140), squat('two', 6, 145), squat('three', 3, 142.5)] });
  render(<Index />);
  tap('History');
  fireEvent.click(screen.getByText('Squat two'));
  expect(dialog()).toBe('Squat two');
  // The bar as it was loaded that day, with the buddy on it.
  expect(screen.getByRole('img', { name: 'Plates on each side: 25, 25, 10, 2.5 kg' }).querySelectorAll('.buddy')).toHaveLength(1);
  tap('Close');
  tap('Filter');
  tap('Only new bests');
  tap('Show 1 session');
  expect(screen.queryByText('Squat one')).toBeNull();
  expect(screen.getByText('Squat two')).toBeInTheDocument();
});

it('shows sessions of more than twelve weeks ago when asked', () => {
  const week = (n: number): Session => ({
    id: `w${n}`, startTime: Date.now() - n * 7 * 86_400_000, workoutName: `Workout ${n}`, exercises: [],
  });
  useTrainingStore.setState({ sessions: Array.from({ length: 14 }, (_, n) => week(n + 1)) });
  render(<Index />);
  tap('History');
  expect(screen.queryByText('Workout 14')).toBeNull();
  tap('Show older sessions');
  expect(screen.getByText('Workout 14')).toBeInTheDocument();
});

it('shows the rest on the buddy: higher as time passes, and up when it is over', () => {
  const now = Date.now();
  const sets = [{ id: 'a', weight: 100, reps: 5, rpe: 8, timestamp: now - 60_000, completed: true }];
  useTrainingStore.setState({
    activeSession: { id: 'now', startTime: now - 90_000, exercises: [{ id: 'l', exercise: EXERCISES.squat, sets }] },
    restEndsAt: now + 540_000,
  });
  render(<Index />);
  const buddy = () => document.querySelector<SVGElement>('.buddy')!;
  const height = () => -parseFloat(buddy().querySelector<SVGElement>('.buddy-head')!.style.transform.replace('translateY(', ''));
  expect(buddy().dataset.pose).toBe('rest');
  const early = height();
  act(() => useTrainingStore.setState({ restEndsAt: now + 20_000 }));
  expect(height()).toBeGreaterThan(early + 10);
  act(() => useTrainingStore.setState({ restEndsAt: now }));
  expect(buddy().dataset.pose).toBe('go');
});

it('stands on this week, and on the bar of a running workout instead', () => {
  const visible = () => [...document.querySelectorAll('.buddy')].filter((b) => !b.closest('.invisible')).map((b) => (b.closest('[aria-label^="Week"]') ? 'week' : 'workout'));
  render(<Index />);
  tap('Progress');
  expect(visible()).toEqual(['week']);
  act(() => useTrainingStore.setState({ activeSession: { id: 'now', startTime: Date.now(), exercises: [] } }));
  tap('Minimise session');
  expect(visible()).toEqual(['workout']);
});

it('hides the buddy everywhere when it is switched off', () => {
  const buddies = () => document.querySelectorAll('.buddy').length;
  render(<Index />);
  expect(buddies()).toBe(1);
  tap('History');
  tap('Off');
  for (const tab of ['Progress', 'Plan', 'Train']) {
    tap(tab);
    expect(buddies(), tab).toBe(0);
  }
  act(() => useTrainingStore.setState({ activeSession: { id: 'now', startTime: Date.now(), exercises: [] }, restEndsAt: Date.now() + 60_000 }));
  expect(buttons('Skip')).toHaveLength(1);
  expect(buddies()).toBe(0);
  act(() => store().setShowBuddy(true));
  expect(buddies()).toBe(1);
});

describe('restoring a backup', () => {
  const session = (id: string): Session => ({ id, startTime: Date.now() - 86_400_000, workoutName: id, exercises: [] });
  const choose = (text: string) => {
    useTrainingStore.setState({ sessions: [session('On this phone')] });
    render(<Index />);
    tap('History');
    fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [{ text: async () => text }] } } /* jsdom's File has no text() */);
  };
  const backup = () => JSON.stringify({ version: 12, state: { ...store(), sessions: [session('One'), session('Two')] } });

  it('replaces everything, but only after you agree', async () => {
    choose(backup());
    await waitFor(() => expect(dialog()).toBe('Replace your training?'));
    expect(store().sessions).toHaveLength(1);
    tap('Use the backup');
    expect(store().sessions.map((s) => s.id)).toEqual(['One', 'Two']);
    expect(screen.queryByText('On this phone')).toBeNull();
  });

  it('changes nothing for another file', async () => {
    choose('{"hello":1}');
    await waitFor(() => expect(dialog()).toBe('This isn’t a backup'));
    tap('OK');
    expect(store().sessions).toHaveLength(1);
  });
});
