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

it('is done within five seconds, however many plates there are', () => {
  for (let count = 1; count <= 10; count++) {
    const plates = Array.from({ length: count }, (_, i) => ({ x: 112 + 40 * i, width: 36 }));
    const { trips, land } = loadingTimes(plates, Math.max(393, 112 + 40 * count + 30));
    trips.forEach(({ start, hit }, i) => {
      expect(hit).toBeGreaterThan(start);
      if (i) expect(start).toBeGreaterThan(trips[i - 1].hit);
    });
    // Bumper needs 1.1 seconds, and has room next to at most five plates.
    expect(land + (count <= 5 ? 1100 : 260), `${count} plates`).toBeLessThan(5000);
  }
});
