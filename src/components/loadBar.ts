/** A plate on the sleeve, in the units of the drawing. */
export interface DrawnPlate { x: number; width: number }

/** The left side of the buddy, where LoadedBar draws it. */
const BUDDY_LEFT = 5;
/** How high it jumps to clear the largest plates. */
const JUMP = 112;
const WAIT = 300;
const CROUCH = 110;
/** The longest time for all plates together. With the jump and Bumper it stays under five seconds. */
const MAX_PUSHING = 2700;

/** When the buddy pushes each plate, and when it jumps. In milliseconds. */
export function loadingTimes(plates: DrawnPlate[], width: number) {
  const last = plates.length - 1;
  const trips = plates.map((plate, i) => {
    const way = width - plate.x + 4; // from just off the page
    return { way, stop: plate.x + plate.width + 1 - BUDDY_LEFT, push: 200 + 0.9 * way, back: i < last ? 120 + 0.6 * way : 0 };
  });
  const speed = Math.min(1, MAX_PUSHING / trips.reduce((sum, { push, back }) => sum + push + back, 0));
  let at = WAIT;
  const timed = trips.map(({ way, stop, push, back }) => {
    const start = at;
    const hit = start + push * speed;
    at = hit + back * speed;
    return { way, stop, start, hit };
  });
  const jump = at + CROUCH;
  return { trips: timed, jump, land: jump + 380 + 0.75 * trips[last].stop };
}

/**
 * The buddy slides the plates on from the right, one by one, and jumps over them to its place.
 * It only moves what LoadedBar has drawn, so without this the bar is simply loaded.
 * Starts when the bar is in view. Returns what stops it.
 */
export function loadBar(svg: SVGSVGElement, plates: DrawnPlate[], onLoaded: () => void) {
  const part = (name: string) => svg.querySelector<SVGGElement>(name)!;
  const [bar, buddy, eyes] = ['.bar', '.bar-buddy', '.buddy-eyes'].map(part);
  const { trips, jump, land } = loadingTimes(plates, svg.viewBox.baseVal.width);
  const from = trips[trips.length - 1].stop;

  const timeline = (element: Element, frames: [number, Keyframe][]) =>
    element.animate(frames.map(([at, frame]) => ({ offset: at / land, ...frame })), land);
  const place = (x: number, y = 0, scale = '1') => ({ transform: `translate(${x}px, ${y}px) scale(${scale})` });
  const push = 'cubic-bezier(.45, 0, .8, .75)'; // still speeding up when the plate hits
  const back = 'cubic-bezier(.3, 0, .7, 1)';

  const moves = timeline(buddy, [
    [0, place(trips[0].stop + trips[0].way)],
    ...trips.flatMap(({ way, stop, start, hit }): [number, Keyframe][] => [
      [start, { ...place(stop + way), easing: push }],
      [hit, place(stop)],
      [hit + 45, { ...place(stop, 0, '.9, 1.06'), easing: back }],
    ]),
    [jump - 20, { ...place(from, 0, '1.1, .84'), easing: 'ease-out' }],
    // A curve through the air: even steps sideways, and up and down as things fall.
    ...Array.from({ length: 13 }, (_, i): [number, Keyframe] => {
      const t = i / 12;
      return [jump + 20 + t * (land - jump - 20), place(from * (1 - t), -JUMP * 4 * t * (1 - t), i % 12 ? '.96, 1.05' : '1')];
    }),
  ]);

  const animations = [
    moves,
    ...[...svg.querySelectorAll('.bar-plate')].map((plate, i) => {
      const { way, start, hit } = trips[i];
      return plate.animate([{ transform: `translateX(${way}px)` }, { transform: 'none' }], {
        delay: start, duration: hit - start, easing: push, fill: 'backwards',
      });
    }),
    // Each plate gives the bar a knock.
    timeline(bar, [
      [0, { transform: 'none' }],
      ...trips.flatMap(({ hit }): [number, Keyframe][] => [
        [hit, { transform: 'none' }], [hit + 40, { transform: 'translateX(-3px)' }], [hit + 100, { transform: 'none' }],
      ]),
      [land, { transform: 'none' }],
    ]),
    // It looks at what it pushes, and turns round in the air.
    timeline(eyes, [
      [0, { translate: '-20px' }], [jump + 80, { translate: '-20px' }], [land - 60, { translate: '0px' }], [land, { translate: '0px' }],
    ]),
  ];
  animations.forEach((animation) => animation.pause());

  moves.onfinish = () => {
    buddy.animate([place(0), place(0, 2, '1.1, .87'), place(0, 0, '.98, 1.03'), place(0)], { duration: 260, easing: 'ease-out' });
    bar.animate([{ transform: 'none' }, { transform: 'translateY(2.5px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    onLoaded();
  };
  // Not behind the button at the bottom of the page.
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    view.disconnect();
    animations.forEach((animation) => animation.play());
  }, { threshold: 0.6, rootMargin: '0px 0px -84px' });
  view.observe(svg);

  return () => {
    view.disconnect();
    animations.forEach((animation) => animation.cancel());
  };
}
