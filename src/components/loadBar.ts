/** A plate on the sleeve, in the units of the drawing. */
export interface DrawnPlate { kg: number; x: number; width: number; height: number }

/** Where LoadedBar draws the hands: on the bar, in front of the buddy. The middle of each hand. */
export const HANDS = [[25, 88], [69, 88]] as const;

/** The left and right side of the buddy, where LoadedBar draws it, and the room it leaves for its fingers. */
const BUDDY_LEFT = 5;
const BUDDY_RIGHT = 89;
const GAP = 7;
/** Every movement ends within this time (ADR-0015). */
const MAX = 4950;
const WAIT = 250;
const CROUCH = 130;
const SETTLE = 340;
export const BUMPER_ROLLS = 1100;

const heft = (kg: number) => Math.min(1, 0.15 + kg / 29);
/** These it throws with one hand. */
const isLight = (kg: number) => kg <= 5;

/**
 * When each plate comes in, is set, moves again and hits, and when the buddy jumps. In milliseconds.
 * `way` is how far off the page a plate starts, and `rest` where the buddy sets itself for the push.
 */
export function loadingTimes(plates: DrawnPlate[], width: number, withBumper: boolean) {
  const last = plates.length - 1;
  const trips = plates.map((plate, i) => {
    const stop = plate.x + plate.width + GAP - BUDDY_LEFT;
    const way = width - plate.x + 4;
    const room = width - 3 - BUDDY_RIGHT - stop; // the whole buddy is on the page
    const rest = room < 25 ? way : room;
    const isThrown = isLight(plate.kg) && rest < way;
    const h = heft(plate.kg);
    // Where the buddy is when the plate hits: still where it threw, or right behind the plate.
    const ends = stop + (isThrown ? rest : 0);
    return {
      way, rest, stop, ends, isThrown,
      comes: rest < way ? 90 + (0.7 + 0.5 * h) * (way - rest) : 0,
      sets: rest < way ? 90 + 130 * h : 0,
      moves: 110 + (isThrown ? 0.9 : 0.9 + 0.5 * h) * rest,
      stays: 50 + 70 * h,
      back: i < last ? 100 + 0.55 * (width - ends) : 0,
    };
  });
  const from = trips[last].ends;
  const flight = 400 + 0.75 * from;
  const room = MAX - WAIT - CROUCH - flight - Math.max(SETTLE, withBumper ? BUMPER_ROLLS : 0);
  const speed = Math.min(1, room / trips.reduce((sum, { comes, sets, moves, stays, back }) => sum + comes + sets + moves + stays + back, 0));
  let at = WAIT;
  const next = (time: number) => (at += time * speed);
  const timed = trips.map(({ comes, sets, moves, stays, back, ...trip }) => ({
    ...trip, start: at, set: next(comes), go: next(sets), hit: next(moves), leave: next(stays), end: next(back),
  }));
  const jump = at + CROUCH;
  return { trips: timed, from, crouch: at, jump, land: jump + flight };
}

const linear = (p: number) => p;
const speedUp = (p: number) => p * p;
const slowDown = (p: number) => 1 - (1 - p) ** 2;
const smooth = (p: number) => p * p * (3 - 2 * p);
type Key = [at: number, value: number[], ease?: (p: number) => number];

/** The value at a time between keys. The easing of a key is how it is reached. */
const track = (keys: Key[]) => (t: number) => {
  const i = keys.findIndex(([at]) => at > t);
  if (i < 1) return keys[i < 0 ? keys.length - 1 : 0][1];
  const [[from, a], [to, b, ease = smooth]] = [keys[i - 1], keys[i]];
  const p = ease((t - from) / (to - from));
  return a.map((value, j) => value + (b[j] - value) * p);
};

/**
 * The buddy carries the plates on from the right and puts them on the bar, jumps over them to its
 * place, and holds on to the bar. Heavy plates take both hands and a push; small ones it throws.
 * It only moves what LoadedBar has drawn, so without this the bar is simply loaded.
 * Starts when the bar is in view. Returns what stops it. `onLoaded` runs when the buddy lands.
 */
export function loadBar(svg: SVGSVGElement, plates: DrawnPlate[], withBumper: boolean, onLoaded: () => void) {
  const { trips, from, crouch, jump, land } = loadingTimes(plates, svg.viewBox.baseVal.width, withBumper);
  const end = land + SETTLE;
  const first = trips[0].stop + trips[0].way;

  // The buddy. `hands` are where they are while it stands in its own place, so they go along with it.
  const x: Key[] = [[0, [first]]];
  const y: Key[] = [[0, [0]]];
  const shape: Key[] = [[0, [0, 0]]]; // how far it leans to the left, and how flat it is
  const look: Key[] = [[0, [-20]]];
  const lids: Key[] = [[0, [1]]];
  const bar: Key[] = [[0, [0, 0]]];
  const hands: [Key[], Key[]] = [[], []];

  plates.forEach((plate, i) => {
    const { way, rest, stop, ends, isThrown, start, set, go, hit, leave, end: gone } = trips[i];
    const h = heft(plate.kg);
    const edge = BUDDY_LEFT - GAP; // the right side of the plate, seen from the buddy
    // Two hands around the side of the plate, clear of its number. Or one on top, and one in the air.
    const reach = Math.min(46, plate.height / 2 - 14);
    const top = 88 - plate.height / 2;
    const hold = isLight(plate.kg)
      ? [[edge - plate.width / 2, top - 1, 0], [95, 44, -25]]
      : [[edge - 1, 88 - reach, 90], [edge - 1, 88 + reach, 90]];
    const holding = (at: number, dx = 0) => hands.forEach((hand, j) => hand.push([at, [hold[j][0] + dx, hold[j][1], hold[j][2]]]));

    holding(start);
    x.push([start, [stop + way]]);
    if (rest < way) x.push([set, [stop + rest], slowDown]);
    shape.push([start, [2, 0]], [set, [-5 * h, 0.03]]);
    if (isThrown) {
      // Swings back, and throws. The hand follows the plate.
      const swing = 9;
      x.push([go, [stop + rest + swing]], [go + 0.35 * (hit - go), [stop + rest - 4], slowDown], [hit, [ends]]);
      holding(go);
      const thrown = go + Math.min(60, 0.3 * (hit - go));
      hands[0].push([thrown, [hold[0][0] - 8, hold[0][1] - 4, 25], speedUp], [thrown + 0.5 * (hit - thrown), [-26, 40, 80], slowDown], [hit, [-14, 50, 60]]);
      hands[1].push([hit, [92, 58, -10]]);
      shape.push([go, [-9, 0.05]], [thrown + 0.3 * (hit - thrown), [11, -0.04], slowDown], [hit, [3, 0]]);
    } else {
      // Digs in with its eyes half shut, and pushes all the way.
      x.push([go, [stop + rest + (rest < way ? 2 * h : 0)]], [hit, [stop], speedUp]);
      holding(hit);
      shape.push([go, [5 * h, 0.13 * h], slowDown], [go + 0.5 * (hit - go), [10 * h, -0.03]], [hit, [6 * h, -0.02]]);
      if (h > 0.4 && rest < way) lids.push([set, [1]], [go, [1 - 0.65 * h]], [hit, [1 - 0.65 * h]]);
    }
    // Each plate gives the bar a knock, a heavy one a bigger knock.
    bar.push([hit, [0, 0]], [hit + 0.35 * (leave - hit), [-1.5 - 3 * h, 1.5 * h], slowDown], [leave, [0, 0]]);
    if (!isThrown) {
      x.push([hit + 0.35 * (leave - hit), [stop - 1.5 - 3 * h], slowDown], [leave, [stop + 3]]);
      shape.push([hit + 0.35 * (leave - hit), [0, -0.05 * h], slowDown]);
      holding(hit + 0.35 * (leave - hit));
    }
    lids.push([leave, [1]]);
    shape.push([leave, [0, 0.05]]);
    if (gone === leave) return;

    // Lets go, turns round and hops off for the next one.
    const part = (p: number) => leave + p * (gone - leave);
    x.push([gone, [trips[i + 1].stop + trips[i + 1].way], speedUp]);
    y.push([leave, [0]], [part(0.35), [-11], slowDown], [part(0.7), [0], speedUp], [gone, [0]]);
    shape.push([part(0.3), [-9, -0.05]], [part(0.7), [-9, 0.06]], [gone, [0, 0]]);
    look.push([leave, [-20]], [part(0.35), [4]], [part(0.9), [4]], [gone, [-20]]);
    hands[0].push([part(0.3), [4, 56, 30]], [part(0.7), [14, 72, -10]]);
    hands[1].push([part(0.3), [92, 60, -30]], [part(0.7), [82, 50, -40]]);
  });

  // Down with its hands on the bar, and up.
  const tallest = Math.max(...plates.map(({ height }) => height));
  const onBar = (hand: number, at: number, dy = 0): Key => [at, [HANDS[hand][0], HANDS[hand][1] + dy, 0]];
  const air = (p: number) => jump + p * (land - jump);
  x.push([crouch, [from]], [jump, [from]], [land, [0], linear]);
  y.push([jump, [0]], [air(0.5), [-tallest / 2 - 28], slowDown], [land, [0], speedUp]);
  shape.push([crouch, [0, 0.03]], [jump - 40, [0, 0.2]], [jump + 30, [0, -0.1], slowDown], [air(0.4), [0, 0]], [air(0.9), [0, -0.05]]);
  shape.push([land, [0, 0]], [land + 60, [0, 0.16], slowDown], [land + 170, [0, -0.08]], [land + 260, [0, 0.03]], [end, [0, 0]]);
  look.push([crouch, [-20]], [air(0.15), [-20]], [air(0.7), [0]]);
  lids.push([land - 20, [1]], [land + 60, [0.3]], [land + 180, [1]]);
  const flip = track([[jump + 40, [0]], [air(0.92), [-360]]]);
  hands.forEach((hand, j) => {
    const side = j ? 1 : -1;
    hand.push(onBar(j, crouch + 70), onBar(j, jump));
    // Around the outside, not across its face.
    hand.push([air(0.1), [47 + side * 46, 62, side * 60]], [air(0.28), [47 + side * 40, 2, side * 150], slowDown], [air(0.8), [47 + side * 40, 0, side * 160]]);
    // The hands come down just after the head, one after the other, and take hold of the bar.
    const slap = land + 60 + 50 * j;
    hand.push([land, [47 + side * 42, 48, side * 80]], onBar(j, slap), onBar(j, slap + 50, 3), onBar(j, slap + 120));
  });
  bar.push([land, [0, 0]], [land + 60, [0, 3.5], slowDown], [land + 150, [0, -1.5]], [land + 240, [0, 0]]);

  // One frame at a time, so that hands, plate and buddy never come apart.
  const film = (element: Element, start: number, stop: number, draw: (t: number) => string) => {
    const frames = Math.max(2, Math.ceil((stop - start) / (1000 / 60)));
    return element.animate(
      Array.from({ length: frames + 1 }, (_, i) => ({ transform: draw(start + (i / frames) * (stop - start)) })),
      { delay: start, duration: stop - start, fill: 'backwards' },
    );
  };
  const part = (name: string) => svg.querySelector(name)!;
  const [atX, atY, atShape, atLook, atLids, atBar] = [x, y, shape, look, lids, bar].map(track);
  /** The middle of the head, that it turns around in the air. */
  const middle = [47, 40];

  const clock = svg.animate(null, land);
  const animations = [
    clock,
    film(part('.bar-buddy'), 0, end, (t) => {
      const [lean, flat] = atShape(t);
      // Around the middle of its foot: see the transform-origin in LoadedBar.
      return `translate(${atX(t)[0]}px, ${atY(t)[0]}px) translateY(-39.5px) rotate(${flip(t)[0]}deg) translateY(39.5px) skewX(${lean}deg) scale(${1 + 0.6 * flat}, ${1 - flat})`;
    }),
    ...[...svg.querySelectorAll('.bar-hand')].map((element, j) => {
      const at = track(hands[j]);
      return film(element, 0, end, (t) => {
        const [hx, hy, turn] = at(t);
        const angle = (flip(t)[0] * Math.PI) / 180;
        const [dx, dy] = [hx - middle[0], hy - middle[1]];
        const left = middle[0] + dx * Math.cos(angle) - dy * Math.sin(angle) + atX(t)[0] - HANDS[j][0];
        const up = middle[1] + dx * Math.sin(angle) + dy * Math.cos(angle) + atY(t)[0] - HANDS[j][1];
        return `translate(${left}px, ${up}px) rotate(${turn + flip(t)[0]}deg)`;
      });
    }),
    film(part('.buddy-eyes'), 0, end, (t) => `translate(${10 + atLook(t)[0]}px, 53px)`),
    film(part('.buddy-last'), 0, end, (t) => `scaleY(${atLids(t)[0]})`),
    film(part('.bar'), 0, end, (t) => `translate(${atBar(t)[0]}px, ${atBar(t)[1]}px)`),
    ...[...svg.querySelectorAll('.bar-plate')].map((element, i) => {
      const { isThrown, stop, go, hit, rest, start } = trips[i];
      if (!isThrown) return film(element, start, hit, (t) => `translateX(${atX(t)[0] - stop}px)`);
      // Leaves the hand, slides on, and bounces back a little.
      const thrown = go + Math.min(60, 0.3 * (hit - go));
      const slide = track([[thrown, [atX(thrown)[0] - stop]], [hit, [0], linear], [hit + 60, [Math.min(7, rest / 8)], slowDown], [hit + 130, [0], speedUp]]);
      return film(element, start, hit + 130, (t) => `translateX(${t < thrown ? atX(t)[0] - stop : slide(t)[0]}px)`);
    }),
  ];
  animations.forEach((animation) => animation.pause());
  clock.onfinish = onLoaded;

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
