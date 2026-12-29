import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadingTimes } from '@/components/loadBar';
import { LoadedBar } from '@/components/LoadedBar';

const bumpers = () => document.querySelectorAll('.bumper').length;

describe('the buddy loads the bar', () => {
  let made: { play: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn>; onfinish?: () => void }[];
  let see: (isIntersecting: boolean) => void;
  // jsdom has no animations.
  beforeEach(() => {
    made = [];
    Element.prototype.animate = vi.fn(() => {
      made.push({ play: vi.fn(), pause: vi.fn(), cancel: vi.fn() } as never);
      return made[made.length - 1] as never;
    });
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { see = (isIntersecting) => callback([{ isIntersecting }]); }
      observe() {}
      disconnect() {}
    });
  });
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate;
    vi.unstubAllGlobals();
  });
  // jsdom doesn't read the viewBox.
  const width = Object.getOwnPropertyDescriptor(SVGSVGElement.prototype, 'viewBox');
  beforeEach(() => { Object.defineProperty(SVGSVGElement.prototype, 'viewBox', { configurable: true, value: { baseVal: { width: 393 } } }); });
  afterEach(() => { if (width) Object.defineProperty(SVGSVGElement.prototype, 'viewBox', width); });

  it('waits until the bar is in view, and Bumper comes when it is done', () => {
    render(<LoadedBar weight={140} isBest withBuddy />);
    see(false);
    expect(made[0].play).not.toHaveBeenCalled();
    see(true);
    made.forEach(({ play }) => expect(play).toHaveBeenCalledOnce());
    expect(bumpers()).toBe(0);
    act(() => made[0].onfinish!());
    expect(bumpers()).toBe(1);
  });

  it('stops, with the plates on the bar, when the buddy leaves', () => {
    const { rerender } = render(<LoadedBar weight={140} isBest withBuddy />);
    rerender(<LoadedBar weight={140} isBest withBuddy={false} />);
    made.forEach(({ cancel }) => expect(cancel).toHaveBeenCalledOnce());
  });

  it.each([
    ['without the buddy', { withBuddy: false }],
    ['for a best of some time ago', { withBuddy: true, still: true }],
  ])('does not move %s', (_, props) => {
    render(<LoadedBar weight={140} isBest {...props} />);
    expect(made).toHaveLength(0);
  });

  it('does not move for a lifter who wants less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<LoadedBar weight={140} isBest withBuddy />);
    expect(made).toHaveLength(0);
    expect(bumpers()).toBe(1);
  });
});

describe('the times', () => {
  const load = (kgs: number[]) => {
    let end = 112;
    const plates = kgs.map((kg) => {
      const x = end;
      end += 40;
      return { kg, x, width: 36, height: kg > 5 ? 168 : 76 };
    });
    return loadingTimes(plates, Math.max(393, end + 30), end <= 314);
  };

  it.each([25, 1.25])('are over within five seconds, however many plates of %s kg there are', (kg) => {
    for (let count = 1; count <= 10; count++) {
      const { trips, crouch, land } = load(Array(count).fill(kg));
      trips.forEach(({ start, set, go, hit, leave, end }, i) => {
        expect(set).toBeGreaterThanOrEqual(start);
        expect(go).toBeGreaterThanOrEqual(set);
        expect(hit).toBeGreaterThan(go);
        expect(leave).toBeGreaterThan(hit);
        expect(end).toBe(trips[i + 1]?.start ?? crouch);
      });
      expect(land + (count <= 5 ? 1100 : 340), `${count} plates`).toBeLessThan(5000);
    }
  });

  it('take longer for a heavy plate, which it pushes, than for a small one, which it throws', () => {
    const [heavy, light] = [load([25]).trips[0], load([1.25]).trips[0]];
    expect(light.isThrown).toBe(true);
    expect(heavy.isThrown).toBe(false);
    expect(heavy.hit - heavy.start).toBeGreaterThan(1.3 * (light.hit - light.start));
  });
});

it('has its hands on the bar in the still drawing too, but only with the buddy', () => {
  const hands = () => document.querySelectorAll('.bar-hand').length;
  const { rerender } = render(<LoadedBar weight={140} isBest withBuddy still />);
  expect(hands()).toBe(2);
  rerender(<LoadedBar weight={140} isBest withBuddy={false} />);
  expect(hands()).toBe(0);
});
