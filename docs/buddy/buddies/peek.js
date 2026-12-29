// Kilroy: the logo, alive. One unit here is one unit of docs/logo/buddy.svg, moved by (-8, +6).
(() => {
  const ID = 'peek';
  const INK = '#191917', CLAY = '#A3423A', PALE = '#F2DEDA', WHITE = '#FFFFFF', SOFT = '#64625C';
  const AXIS = 155; //  the bar, when its plates stand on the ground
  const CUT = 136; //   the head stops 8 above the bar, always: that gap is the logo
  const EYE = 51.5; //  eye centre, measured down from the crown
  const LOGO = 79; //   how much of the head the logo shows
  const n = (v) => +v.toFixed(2);
  let copies = 0;

  /** The head: `h` of it shows above `cut`. Below 62 the dome itself is cut, and the corners stay round. */
  function dome(h, cut = CUT) {
    const R = 56, f = 6, top = cut - h, cy = top + R;
    const fx = h >= R + f ? R - f : Math.sqrt((R - f) ** 2 - (cut - f - cy) ** 2);
    if (h >= R + f) return `M64 ${n(cy)}a56 56 0 0 1 112 0V${n(cut - f)}a6 6 0 0 1-6 6H70a6 6 0 0 1-6-6z`;
    const k = R / (R - f), tx = fx * k, ty = cy + (cut - f - cy) * k, big = ty > cy ? 1 : 0;
    return `M${n(120 - tx)} ${n(ty)}A56 56 0 ${big} 1 ${n(120 + tx)} ${n(ty)}A6 6 0 0 1 ${n(120 + fx)} ${cut}H${n(120 - fx)}A6 6 0 0 1 ${n(120 - tx)} ${n(ty)}z`;
  }
  /**
   * The head on a black pill: the same dome, but its foot flares into the pill, so the two are one shape.
   * It reaches a hair below the line. Without that, a white thread shows between them on half pixels.
   */
  function sprout(h, { R = 56, f = 8 } = {}) {
    const cy = CUT - h + R, lip = 'v1.6';
    const low = h < R + f, fx = low ? Math.sqrt((R + f) ** 2 - (CUT - f - cy) ** 2) : R + f, k = R / (R + f);
    const tx = low ? fx * k : R, ty = low ? cy + (CUT - f - cy) * k : CUT - f;
    const over = low ? `A${R} ${R} 0 0 1 ${n(120 + tx)} ${n(ty)}` : `V${n(cy)}A${R} ${R} 0 0 1 ${n(120 + R)} ${n(cy)}V${n(ty)}`;
    return `M${n(120 - fx)} ${CUT}A${f} ${f} 0 0 0 ${n(120 - tx)} ${n(ty)}${over}A${f} ${f} 0 0 0 ${n(120 + fx)} ${CUT}${lip}H${n(120 - fx)}z`;
  }
  const FLARE = `M56 ${CUT}a8 8 0 0 0 8-8h2V137.6H56zM184 ${CUT}a8 8 0 0 1-8-8h-2V137.6H184z`; // the foot alone
  const X = [102.5, 137.5];
  const pills = (cy, h = 30, w = 17) =>
    X.map((x) => `<rect x="${n(x - w / 2)}" y="${n(cy - h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(w, h) / 2)}"/>`).join('');
  /** Waking up, 0 to 1: a closed line opens downwards from a heavy upper lid, and only at the end is it a pill. */
  const waking = (cy, t, full = 30) => {
    const h = 7.5 + (full - 7.5) * t, w = 22 - 5 * t, low = Math.min(h / 2 + 4 * t, w / 2), up = Math.min(h - low, t < 0.7 ? 5 : 5 + (w / 2 - 5) * ((t - 0.7) / 0.3));
    return X.map((x) => `<path d="M${n(x - w / 2 + up)} ${n(cy - h / 2)}h${n(w - 2 * up)}a${n(up)} ${n(up)} 0 0 1 ${n(up)} ${n(up)}V${n(cy + h / 2 - low)}a${n(low)} ${n(low)} 0 0 1 ${n(-low)} ${n(low)}h${n(2 * low - w)}a${n(low)} ${n(low)} 0 0 1 ${n(-low)} ${n(-low)}V${n(cy - h / 2 + up)}a${n(up)} ${n(up)} 0 0 1 ${n(up)} ${n(-up)}z"/>`).join('');
  };
  /** Shut eyes are one wide curve each. The stroke stays well under the radius, or the inside pinches into a corner. */
  const lines = (cy, w, d, c) => X.map((x) => `<path d="M${x - w / 2} ${n(cy)}${d}" fill="none" stroke="${c}" stroke-width="6.5" stroke-linecap="round"/>`).join('');
  const happy = (cy, c) => lines(cy + 4, 20, 'a10 9.5 0 0 1 20 0', c);
  const asleep = (cy, c) => lines(cy - 2.5, 21, 'a13 13 0 0 0 21 0', c);

  const plate = (x) => `<rect x="${x}" y="94" width="38" height="122" rx="13"/>`;
  const rod = '<rect x="6" y="144" width="228" height="22" rx="8"/>';
  const bar = (fill) => `<g fill="${fill}">${rod}<g class="pk-plates">${plate(18)}${plate(184)}</g></g>`;
  /** Where the plates travel in the bench press and the deadlift. */

  function body(state, opts) {
    const dark = opts.dark === true;
    const head = dark ? WHITE : INK, eye = dark ? INK : WHITE;
    const quiet = dark ? SOFT : PALE; // the bar when no set waits: pale is "recorded", and on black it steps back
    const uid = `bd-${ID}-${opts.uid ?? 'n' + copies++}`;
    const at = (y) => ` style="transform-origin:120px ${n(y)}px"`;
    /** Eyes in layers: where they look, how far they are open, and `tight`: the flat pill they become with effort. */
    const eyes = (cy, inside, { fill = eye, tight = 0, k = 'pk' } = {}) =>
      `<g class="${k}-gaze" fill="${fill}"><g class="${k}-lids"${at(cy)}>${inside}</g>${tight ? `<g class="${k}-tight" opacity="0">${pills(cy, tight, 19)}</g>` : ''}</g>`;
    const figure = (h, eye, { cut = CUT, fill = head } = {}) => `<g class="pk-head"${at(cut)}><path d="${dome(h, cut)}" fill="${fill}"/>${eye}</g>`;
    // The bar carries the cut line with it, so the 8 units stay 8 units however it moves.
    const behind = (inside) => `<clipPath id="${uid}"><path d="M64-240V130a6 6 0 0 0 6 6H170a6 6 0 0 0 6-6V-240z"/></clipPath><g clip-path="url(#${uid})">${inside}</g>`;
    const rig = (y, inside) => `<g class="pk-rig" transform="translate(0 ${y})">${inside}</g>`;
    const swap = (open, shut) => `<g class="pk-open" opacity="0">${open}</g><g class="pk-shut">${shut}</g>`;
    const crown = CUT - LOGO;

    if (opts.home === true && state === 'best') {
      // On the app's own loaded bar. That is its bar now, with the lifter's plates, so only the head is drawn.
      // The dome goes on below the line, so when it bounces there is always more of it, never a gap.
      const top = CUT - 106;
      return `<g transform="translate(120 216) scale(2.05) translate(-120 -136)">${behind(`<g class="pk-head"${at(CUT)}><path d="${dome(146, CUT + 40)}" fill="${INK}"/>${eyes(top + 48, swap(pills(top + 48, 36, 19), happy(top + 46, WHITE)), { fill: WHITE, tight: 7.5 })}</g>`)}</g>`;
    }
    if (opts.home === true) return `<g transform="translate(120 216) scale(1.8) translate(-120 -136)">${home(state, opts, { head, eye, eyes, at, uid })}</g>`;

    if (state === 'lift') {
      if (opts.lift === 'bench') {
        // Seen from the head end it lies on its back: the logo upside down, and the bar comes to the chin side, never the face.
        return `<g transform="rotate(180 120 148)"><g class="pk-head"${at(80)}><path d="${dome(LOGO, 159)}" fill="${head}"/>${eyes(80 + EYE, pills(80 + EYE), { tight: 11 })}</g></g>` + rig(-85, bar(CLAY));
      }
      if (opts.lift === 'deadlift') return rig(-20, behind(figure(108, eyes(28 + EYE, pills(28 + EYE), { tight: 11 }))) + bar(CLAY));
      return rig(-60, figure(70, eyes(66 + 46, pills(66 + 46), { tight: 11 })) + bar(CLAY));
    }
    if (state === 'done') return rig(0, behind(figure(LOGO, eyes(crown + EYE, swap(pills(crown + EYE), happy(crown + EYE, eye))))) + bar(quiet) + `<g class="pk-now" opacity="0">${bar(CLAY)}</g>`);
    if (state === 'rest') {
      const p = part(opts), h = 34 + (LOGO - 34) * p, wake = Math.max(0, (p - 0.6) / 0.4);
      const cy = CUT - h + 19 + (EYE - 19) * p;
      return figure(h, eyes(cy, waking(cy, wake))) + bar(quiet);
    }
    if (state === 'go') return behind(figure(106, eyes(30 + EYE, pills(30 + EYE, 36, 19)))) + bar(CLAY);
    if (state === 'best') {
      // The one time the ground behind it fills up: the app icon, as a medal. On the disc it is always the black of the logo.
      return `<circle class="pk-disc" cx="120" cy="112" r="104" fill="${PALE}"/>` + rig(-21, behind(figure(100, eyes(83, swap(pills(83, 36, 19), happy(81, WHITE)), { fill: WHITE, tight: 7.5 }), { fill: INK })) + bar(CLAY));
    }
    if (state === 'hard') {
      // It has come round to this side of the bar, so the bar keeps clear of it instead.
      const side = '<path d="M56 144H79.2A64 64 0 0 0 61.8 166H56z"/><path d="M184 144H160.8A64 64 0 0 1 178.2 166H184z"/>';
      const ends = '<rect x="6" y="144" width="30" height="22" rx="8"/><rect x="204" y="144" width="30" height="22" rx="8"/>';
      return `<g fill="${quiet}">${ends}${side}${plate(18)}${plate(184)}</g>` + figure(LOGO, `<g class="pk-lean" transform="rotate(-9)" style="transform-origin:120px 193px">${eyes(182, pills(182, 28), { tight: 7.5 })}</g>`, { cut: 216 });
    }
    if (state === 'off') return figure(64, eyes(163, asleep(163, eye)), { cut: 186 }) + `<rect x="6" y="194" width="228" height="22" rx="8" fill="${quiet}"/>`;
    return figure(LOGO, eyes(crown + EYE, pills(crown + EYE))) + bar(CLAY);
  }

  const part = (opts, or = 0.5) => Math.min(1, Math.max(0, opts.progress ?? or));

  /** At home on the black pill. No bar: the pill is the bar. Height says everything, so it holds still between states. */
  function home(state, opts, { head, eye, eyes, at, uid }) {
    const k = 'hm';
    const grow = (h, inside, shape) => `<g class="hm-head"${at(CUT)}><path d="${sprout(h, shape)}" fill="${head}"/>${inside}</g>`;
    const open = (h, cy, eh, ew, tight = 0) => grow(h, eyes(CUT - h + cy, pills(CUT - h + cy, eh, ew), { k, tight }));
    if (state === 'rest') {
      const p = part(opts), wake = Math.max(0, (p - 0.7) / 0.3);
      const h = 44 + 48 * p, cy = CUT - h + 21 + 27 * p;
      return grow(h, eyes(cy, waking(cy, 0.55 * wake), { k }));
    }
    if (state === 'go') return open(113, 50, 36, 19);
    if (state === 'off') return grow(36, eyes(CUT - 14, asleep(CUT - 14, eye), { k }), { R: 70 });
    if (state === 'hard') {
      // As far up as the rest is, like `rest`: a miss does not make the clock lie. The slant, and eyes that stay open, tell them apart.
      const p = part(opts, 0.1), h = 44 + 48 * p, tilt = n(9 + 4 * p);
      const y = n(CUT - h + 26 + 21 * p), x = n((y - CUT) * Math.tan((tilt * Math.PI) / 180)), look = pills(y, 20 + 11 * p, 17.5);
      const still = `<path transform="translate(120 ${CUT}) skewX(${tilt}) translate(-120 -${CUT})" d="${sprout(h)}" fill="${head}"/><g transform="translate(${x} 0) rotate(-${tilt} 120 ${y})">${eyes(y, look, { k, tight: 7.5 })}</g>`;
      // Only the first drawing moves: down from go, or from the pose that done and rest start in. Later drawings are stills.
      if (opts.progress && !opts.from) return still;
      const low = opts.from === 'done', [h0, y0] = low ? [44, 113] : [113, 73];
      const vars = `--y:${n(h - h0)}px;--ey:${n(y0 - y)}px;--ex:${x}px;--tilt:${tilt}deg;--shut:${low ? 1 : 0.2}`;
      return `<g class="hm-nod" opacity="0" style="${vars}"><path class="hm-foot" d="${low ? sprout(44) : FLARE}" fill="${head}"/><clipPath id="${uid}"><rect x="-60" y="-240" width="360" height="377.6"/></clipPath><g clip-path="url(#${uid})"><g class="hm-tip"${at(CUT)}><g class="hm-fall"><path d="${dome(h + 80, CUT + 80)}" fill="${head}"/></g></g></g>` +
        `<g class="hm-turn" fill="${eye}"${at(y)}><g class="hm-was"${at(y)}>${low ? pills(y, 7.5, 22) : pills(y, 36, 19)}</g><g class="hm-now"${at(y)}>${look}</g></g></g><g class="hm-end">${still}</g>`;
    }
    const cy = CUT - LOGO + EYE;
    if (state === 'nod') return grow(LOGO, eyes(cy, happy(cy, eye), { k })); // the middle of done, as a still
    if (state === 'done') {
      // Two drawings: the nod, and under it the first moment of rest, which is what stays. So done runs into rest without a jump.
      const flare = `<path class="hm-flare" d="${FLARE}" fill="${head}"/>`;
      const nod = `<clipPath id="${uid}"><rect x="-60" y="-240" width="360" height="377.6"/></clipPath><g clip-path="url(#${uid})"><g class="hm-dip"><path d="${dome(LOGO + 50, CUT + 50)}" fill="${head}"/><g class="hm-look" fill="${eye}"><g class="hm-e1"${at(cy)}>${pills(cy, 34, 18)}</g><g class="hm-e2"${at(cy)}>${happy(cy, eye)}</g><g class="hm-e3">${pills(cy, 7.5, 22)}</g></g></g></g>`;
      return `<g class="hm-nod" opacity="0">${flare}${nod}</g><g class="hm-end">${home('rest', { ...opts, progress: 0 }, { head, eye, eyes, at })}</g>`;
    }
    if (state === 'lift') return grow(LOGO, eyes(CUT - LOGO + EYE, pills(CUT - LOGO + EYE, 11, 19), { k }));
    return open(LOGO, EYE, 30, 17);
  }

  const draw = (state, opts = {}) =>
    `<svg class="bd bd-${ID} is-${state}${state === 'lift' && !opts.home ? ` lift-${opts.lift ?? 'squat'}` : ''}" viewBox="0 0 240 240" aria-hidden="true">${body(state, opts)}</svg>`;

  // Motion. Every loop starts and ends in the pose the attributes already draw.
  const to = (y, extra = '') => `transform:translateY(${y}px)${extra}`;
  const kf = (name, frames) => `@keyframes bd-${ID}-${name}{${Object.entries(frames).map(([k, v]) => `${k.trim()}{${v}}`).join('')}}`;
  const ease = (a) => `;animation-timing-function:cubic-bezier(${a})`;
  const IO = ease('.45,0,.3,1'), IN = ease('.55,0,.9,.6'), OUT = ease('.15,.7,.3,1');
  const lid = (y, x = 1) => `transform:scale(${x},${y})`;
  /** A squint: the open pill flattens, and becomes a clean flat pill while it lasts (a to b, in %). */
  const flat = (a, b, y) => ({ [`${a}%`]: `opacity:1;${lid(y)}`, [`${a + 0.1}%`]: 'opacity:0', [`${b - 0.1}%`]: 'opacity:0', [`${b}%`]: `opacity:1;${lid(y)}` });
  const flatOn = (a, b) => ({ [`0%,${a}%`]: 'opacity:0', [`${a + 0.1}%,${b - 0.1}%`]: 'opacity:1', [`${b}%,100%`]: 'opacity:0' });
  const run = (sel, name, time) => `.bd-${ID}${sel}{animation:bd-${ID}-${name} ${time}}`;
  const css = [
    `.bd-${ID}{display:block;overflow:visible}`,
    `.bd-${ID} g,.bd-${ID} circle,.bd-${ID} .hm-fall{transform-box:view-box}`,
    `.bd-${ID} .pk-rig{transform-origin:120px 155px}`,
    `.bd-${ID} .pk-disc{transform-origin:120px 155px}`,

    // idle: looks along the bar, blinks with each look
    run('.is-idle .pk-gaze', 'idle-gaze', '9s infinite'),
    kf('idle-gaze', { '0%,37%': to(0) + IO, '39.5%,51%': 'transform:translate(-10px,2px)' + IO, '53.5%,65%': 'transform:translate(10px,2px)' + IO, '67.5%,100%': to(0) }),
    run('.is-idle .pk-lids', 'idle-lids', '9s infinite'),
    kf('idle-lids', { '0%,14%': lid(1), '15%': lid(0.1), '16.6%,37%': lid(1), '38.2%': lid(0.1), '40%,65%': lid(1), '66.2%': lid(0.1), '68%,90%': lid(1), '91%': lid(0.1), '92.6%,100%': lid(1) }),
    run('.is-idle:not(.is-mini) .pk-head', 'idle-head', '9s infinite'),
    kf('idle-head', { '0%,37%': 'transform:translate(0,0)' + IO, '41%,51%': 'transform:translate(-2px,0)' + IO, '55%,65%': 'transform:translate(2px,0)' + IO, '69%,100%': 'transform:translate(0,0)' }),

    // squat: head and bar go down and up as one piece
    run('.lift-squat .pk-rig', 'squat-rig', '3.6s infinite'),
    kf('squat-rig', { '0%,7%': to(-60) + IO, '45%,50%': to(-6) + ease('.6,0,.25,1'), '84%,100%': to(-60) }),
    run('.lift-squat .pk-plates', 'squat-plates', '3.6s infinite'),
    kf('squat-plates', { '0%,7%': to(0), '22%': to(-3), '45%': to(4), '51%': to(1), '62%': to(4), '82%': to(-4), '90%': to(2), '96%,100%': to(0) }),
    run('.lift-squat .pk-head', 'squat-head', '3.6s infinite'),
    kf('squat-head', { '0%,10%': lid(1), '28%': lid(1.02, 0.99), '47%': lid(0.86, 1.04), '58%': lid(0.9, 1.035), '80%': lid(1.04, 0.985), '90%,100%': lid(1) }),
    run('.lift-squat .pk-lids', 'squat-lids', '3.6s infinite'),
    kf('squat-lids', { '0%,2%': 'opacity:1;' + lid(1), '4.5%': lid(0.1), '8%,34%': lid(1), ...flat(45, 74, 0.37), '84%,100%': 'opacity:1;' + lid(1) }),
    run('.lift-squat .pk-tight', 'squat-tight', '3.6s infinite'),
    kf('squat-tight', flatOn(45, 74)),
    run('.lift-squat .pk-gaze', 'squat-gaze', '3.6s infinite'),
    kf('squat-gaze', { '0%,10%': to(0), '45%': to(2), '58%,72%': to(-4), '86%,100%': to(0) }),

    // bench: it lies still, the bar comes down, waits on the chest, goes up (it is drawn upside down, so + is towards the bar)
    run('.lift-bench .pk-rig', 'bench-rig', '3.6s infinite'),
    kf('bench-rig', { '0%,8%': to(-85) + IO, '42%,53%': to(-37) + ease('.6,0,.25,1'), '84%,100%': to(-85) }),
    run('.lift-bench .pk-plates', 'bench-plates', '3.6s infinite'),
    kf('bench-plates', { '0%,8%': to(0), '22%': to(-2), '42%': to(3), '48%': to(0), '60%': to(4), '82%': to(-3), '92%,100%': to(0) }),
    run('.lift-bench .pk-head', 'bench-head', '3.6s infinite'),
    kf('bench-head', { '0%,34%': lid(1), '44%,54%': lid(0.93, 1.02), '64%': lid(0.95, 1.015), '82%,100%': lid(1) }),
    run('.lift-bench .pk-lids', 'bench-lids', '3.6s infinite'),
    kf('bench-lids', { '0%,2%': 'opacity:1;' + lid(1), '4.5%': lid(0.1), '8%,30%': lid(1), ...flat(42, 74, 0.37), '84%,100%': 'opacity:1;' + lid(1) }),
    run('.lift-bench .pk-tight', 'bench-tight', '3.6s infinite'),
    kf('bench-tight', flatOn(42, 74)),
    run('.lift-bench .pk-gaze', 'bench-gaze', '3.6s infinite'),
    kf('bench-gaze', { '0%,10%': to(0), '42%,60%': to(5), '84%,100%': to(0) }),

    // deadlift: the bar starts on the ground and bends before the plates come with it; it grows tall behind it
    run('.lift-deadlift .pk-rig', 'dead-rig', '4s infinite'),
    kf('dead-rig', { '0%,14%': to(-20) + IO, '40%,51%': to(0) + IO, '57%': to(-4) + ease('.4,0,.25,1'), '82%,100%': to(-20) }),
    run('.lift-deadlift .pk-plates', 'dead-plates', '4s infinite'),
    kf('dead-plates', { '0%,14%': to(0), '38%': to(-1), '40%,51%': to(0) + IO, '57%': to(4), '78%': to(-2), '86%,100%': to(0) }),
    run('.lift-deadlift .pk-head', 'dead-head', '4s infinite'),
    kf('dead-head', { '0%,14%': to(0) + IO, '42%,50%': to(54) + IO, '57%': to(46) + ease('.4,0,.2,1'), '84%,100%': to(0) }),
    run('.lift-deadlift .pk-gaze', 'dead-gaze', '4s infinite'),
    kf('dead-gaze', { '0%,14%': to(0) + IO, '42%,57%': to(-24) + ease('.4,0,.2,1'), '84%,100%': to(0) }),
    run('.lift-deadlift .pk-lids', 'dead-lids', '4s infinite'),
    kf('dead-lids', { '0%,4%': 'opacity:1;' + lid(1), '6%': lid(0.1), '9%,18%': lid(1), '34%,45%': lid(0.8), '47%': lid(0.1), ...flat(50, 74, 0.37), '84%,100%': 'opacity:1;' + lid(1) }),
    run('.lift-deadlift .pk-tight', 'dead-tight', '4s infinite'),
    kf('dead-tight', flatOn(50, 74)),

    // done: the bar is put down, it nods, and the clay turns into the pale of a recorded set
    run('.is-done .pk-rig', 'done-rig', '.9s both'),
    kf('done-rig', { '0%': to(-26) + IN, '30%': to(0) + OUT, '42%': to(-5) + IN, '54%,100%': to(0) }),
    run('.is-done .pk-head', 'done-head', '.9s both'),
    kf('done-head', { '0%': to(-5) + IN, '30%': to(0) + OUT, '46%': to(19) + IO, '70%': to(-6) + IO, '88%,100%': to(0) }),
    run('.is-done .pk-lids', 'done-lids', '.9s both'),
    kf('done-lids', { '0%,30%': lid(1), '44%': lid(0.12), '58%': lid(1.12), '70%,100%': lid(1) }),
    run('.is-done .pk-open', 'open', '.9s both'),
    run('.is-done .pk-shut', 'shut', '.9s both'),
    kf('open', { '0%,43.9%': 'opacity:1', '44%,100%': 'opacity:0' }),
    kf('shut', { '0%,43.9%': 'opacity:0', '44%,100%': 'opacity:1' }),
    run('.is-done .pk-now', 'done-now', '.9s both'),
    kf('done-now', { '0%,34%': 'opacity:1', '92%,100%': 'opacity:0' }),

    // rest: only breathing. How far it is up is the clock.
    run('.is-rest:not(.is-mini) .pk-head', 'breathe', '5s ease-in-out infinite'),
    kf('breathe', { '0%,100%': lid(1), '46%': lid(1.05, 1.004) }),

    // go: comes up past the logo, then looks at the bar and back at you
    run('.is-go:not(.is-mini) .pk-head', 'go-rise', '.6s both,bd-' + ID + '-go-head 5.4s .6s infinite'),
    kf('go-rise', { '0%': to(27) + OUT, '55%': to(-7) + IO, '100%': to(0) }),
    kf('go-head', { '0%,46%': to(0) + IO, '52%,66%': to(6) + IO, '73%': to(-7) + IO, '81%,100%': to(0) }),
    run('.is-go:not(.is-mini) .pk-gaze', 'go-gaze', '5.4s .6s infinite'),
    kf('go-gaze', { '0%,45%': to(0) + IO, '49%,65%': to(15) + IO, '69%,100%': to(0) }),
    run('.is-go .pk-lids', 'go-lids', '5.4s .6s infinite'),
    kf('go-lids', { '0%,18%': lid(1), '19.6%': lid(0.1), '22%,45%': lid(1), '46.8%': lid(0.1), '49%,65%': lid(0.8), '66.6%': lid(0.1), '69%,100%': lid(1) }),

    // best: it ducks, comes up higher than it has ever been, and the ground fills behind it
    run('.is-best .pk-rig', 'best-rig', '2.4s both'),
    kf('best-rig', { '0%,15%': to(0, ' rotate(0deg)') + OUT, '29%': to(-38, ' rotate(-3deg)') + IO, '40%': to(-14, ' rotate(2deg)') + IO, '50%': to(-25, ' rotate(-.8deg)') + IO, '60%,100%': to(-21, ' rotate(0deg)') }),
    run('.is-best .pk-plates', 'best-plates', '2.4s both'),
    kf('best-plates', { '0%,15%': to(0), '20%': to(6), '29%': to(-5), '40%': to(5), '50%': to(-2), '60%,100%': to(0) }),
    run('.is-best .pk-head', 'best-head', '2.4s both'),
    kf('best-head', { '0%': to(21) + IO, '12%,15%': to(66) + OUT, '29%': to(-12) + IO, '40%': to(5) + IO, '50%': to(-3) + IO, '60%,70%': to(0) + IO, '80%': to(-6) + IO, '92%,100%': to(0) }),
    run('.is-best .pk-gaze', 'best-gaze', '2.4s both'),
    kf('best-gaze', { '0%': to(0) + IO, '12%,15%': to(-28) + OUT, '27%,100%': to(0) }),
    run('.is-best .pk-lids', 'best-lids', '2.4s both'),
    kf('best-lids', { '0%': 'opacity:1;' + lid(0.8), ...flat(9, 16, 0.21), '24%,40%': lid(1), '43.9%': lid(0.12), '49%': lid(1.12), '54%,100%': 'opacity:1;' + lid(1) }),
    run('.is-best .pk-tight', 'best-tight', '2.4s both'),
    kf('best-tight', flatOn(9, 16)),
    run('.is-best .pk-open', 'open', '2.4s both'),
    run('.is-best .pk-shut', 'shut', '2.4s both'),
    run('.is-best .pk-disc', 'best-disc', '2.4s both'),
    kf('best-disc', { '0%,15%': 'transform:scale(0)' + OUT, '32%': 'transform:scale(1.07)' + IO, '44%': 'transform:scale(.98)' + IO, '56%,100%': 'transform:scale(1)' }),

    // hard: a slow blink, the way a cat says it is fine
    run('.is-hard .pk-lids', 'hard-lids', '6s ease-in-out infinite'),
    kf('hard-lids', { '0%,58%': 'opacity:1;' + lid(1), ...flat(64, 69, 0.27), '78%,100%': 'opacity:1;' + lid(1) }),
    run('.is-hard .pk-tight', 'hard-tight', '6s ease-in-out infinite'),
    kf('hard-tight', flatOn(64, 69)),
    run('.is-hard .pk-lean', 'hard-lean', '6s ease-in-out infinite'),
    kf('hard-lean', { '0%,48%': 'transform:rotate(-9deg)', '66%,72%': 'transform:rotate(-4deg)', '92%,100%': 'transform:rotate(-9deg)' }),

    // off: asleep
    run('.is-off:not(.is-mini) .pk-head', 'sleep', '6.4s ease-in-out infinite'),
    kf('sleep', { '0%,100%': lid(1), '45%': lid(1.07, 1.006) }),

    // At home on the pill it moves when the state changes. After that only a blink, and breath when it sleeps.
    run('.is-idle .hm-lids', 'hm-blink', '7s 1.4s infinite'),
    run('.is-go .hm-lids', 'hm-blink', '7s 3s infinite'),
    kf('hm-blink', { '0%,48%': lid(1), '49.2%': lid(0.1), '51%,100%': lid(1) }),
    run('.is-go .hm-head', 'hm-go', '.62s both'),
    kf('hm-go', { '0%': lid(0.8) + OUT, '52%': lid(1.05, 0.985) + IO, '100%': lid(1) }),
    // done at home: down from go, a pleased nod, and on down into the rest
    run('.is-done .hm-nod', 'hm-nod', '.95s both'),
    kf('hm-nod', { '0%,97%': 'opacity:1', '97.1%,100%': 'opacity:0' }),
    run('.is-done .hm-end', 'hm-end', '.95s both'),
    kf('hm-end', { '0%,88%': 'opacity:0', '96%,100%': 'opacity:1' }),
    run('.is-done .hm-flare', 'hm-flare', '.95s both'),
    kf('hm-flare', { '0%,69%': 'opacity:1', '73%,100%': 'opacity:0' }),
    run('.is-done .hm-dip', 'hm-dip', '.95s both'),
    kf('hm-dip', { '0%': to(-34) + IO, '25%': to(13) + IO, '43%': to(-5) + IO, '52%,60%': to(0) + IO, '88%,100%': to(35) }),
    run('.is-done .hm-look', 'hm-look', '.95s both'),
    kf('hm-look', { '0%,60%': to(0) + IO, '88%,100%': to(-30.5) }),
    run('.is-done .hm-e1', 'hm-e1', '.95s both'),
    kf('hm-e1', { '0%,10%': 'opacity:1;' + lid(1), '20%': 'opacity:1;' + lid(0.14), '20.1%,100%': 'opacity:0;' + lid(0.14) }),
    run('.is-done .hm-e2', 'hm-e2', '.95s both'),
    kf('hm-e2', { '0%,20%': 'opacity:0;' + lid(0.3), '20.1%': 'opacity:1;' + lid(0.3), '32%': 'opacity:1;' + lid(1.12), '40%,62%': 'opacity:1;' + lid(1), '72%': 'opacity:1;' + lid(0.4), '72.1%,100%': 'opacity:0;' + lid(0.4) }),
    run('.is-done .hm-e3', 'hm-e3', '.95s both'),
    kf('hm-e3', { '0%,72%': 'opacity:0', '72.1%,100%': 'opacity:1' }),
    // a miss, at home: down to where the rest starts, and leaning towards you
    run('.is-hard .hm-nod', 'hm-nod', '.95s both'),
    run('.is-hard .hm-end', 'hm-end', '.95s both'),
    run('.is-hard .hm-fall', 'hm-fall', '.95s both'),
    kf('hm-fall', { '0%': 'transform:translateY(var(--y))' + IO, '56%': to(4) + IO, '84%,100%': to(0) }),
    run('.is-hard .hm-tip', 'hm-tip', '.95s both'),
    kf('hm-tip', { '0%,12%': 'transform:skewX(0deg)' + IO, '84%,100%': 'transform:skewX(var(--tilt))' }),
    run('.is-hard .hm-foot', 'hm-foot', '.95s both'),
    kf('hm-foot', { '0%,10%': 'opacity:1', '24%,100%': 'opacity:0' }),
    run('.is-hard .hm-turn', 'hm-turn', '.95s both'),
    kf('hm-turn', { '0%': 'transform:translate(0,var(--ey)) rotate(0deg)' + IO, '56%': 'transform:translate(calc(var(--ex)*.7),4px) rotate(calc(var(--tilt)*-.7))' + IO, '84%,100%': 'transform:translate(var(--ex),0) rotate(calc(var(--tilt)*-1))' }),
    run('.is-hard .hm-was', 'hm-was', '.95s both'),
    kf('hm-was', { '0%,8%': 'opacity:1;' + lid(1), '20%': 'opacity:1;transform:scale(1,var(--shut))', '20.1%,100%': 'opacity:0;transform:scale(1,var(--shut))' }),
    run('.is-hard .hm-now', 'hm-now', '.95s both'),
    kf('hm-now', { '0%,20%': 'opacity:0;' + lid(0.35), '20.1%': 'opacity:1;' + lid(0.35), '38%,100%': 'opacity:1;' + lid(1) }),
    run('.is-hard .hm-lids', 'hm-hard-lids', '8s ease-in-out infinite'),
    kf('hm-hard-lids', { '0%,58%': 'opacity:1;' + lid(1), ...flat(62, 66, 0.24), '72%,100%': 'opacity:1;' + lid(1) }),
    run('.is-hard .hm-tight', 'hm-hard-tight', '8s infinite'),
    kf('hm-hard-tight', flatOn(62, 66)),
    run('.is-off .hm-head', 'sleep', '6.4s ease-in-out infinite'),

    `@media (prefers-reduced-motion:reduce){.bd-${ID} *{animation:none!important}}`,
  ].join('\n');


  // Drawn again on a 32 grid: 1 unit is about 1 px, so every edge that matters sits on a whole unit.
  function mini(state) {
    const head = (h, cut) => (h > 7
      ? `<path d="M9 ${cut - h + 7}a7 7 0 0 1 14 0V${cut - 1}a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1z" fill="${INK}"/>`
      : `<path d="M9 ${cut - 0.6}a7 ${h - 0.6} 0 0 1 14 0a.6.6 0 0 1-.6.6H9.6a.6.6 0 0 1-.6-.6z" fill="${INK}"/>`);
    const barbell = (c, y = 0) => `<g fill="${c}" transform="translate(0 ${y})"><rect x="1" y="19" width="30" height="3" rx="1.2"/><rect x="2" y="12" width="5" height="17" rx="1.8"/><rect x="25" y="12" width="5" height="17" rx="1.8"/></g>`;
    const eye = (y, h, w = 2) => `<g class="pk-lids" fill="${WHITE}" style="transform-origin:16px ${y + h / 2}px">${[14, 18].map((x) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>`).join('')}</g>`;
    const arc = (y, d) => `<path d="M12.4 ${y}${d}M17.2 ${y}${d}" fill="none" stroke="${WHITE}" stroke-width="1.4" stroke-linecap="round"/>`;
    const draws = {
      idle: () => head(10, 18) + eye(12, 4) + barbell(CLAY),
      rest: () => head(7, 18) + eye(14, 1.4, 3) + barbell(PALE),
      go: () => head(15, 18) + eye(7, 5) + barbell(CLAY),
      best: () => `<circle cx="16" cy="16" r="14" fill="${PALE}"/>` + head(12, 15) + arc(9.6, 'a1.2 1.4 0 0 1 2.4 0') + barbell(CLAY, -3),
      off: () => head(7, 24) + arc(20.4, 'q1.2 1.3 2.4 0') + `<rect x="1" y="25" width="30" height="3" rx="1.2" fill="${PALE}"/>`,
    };
    return `<svg class="bd bd-${ID} is-${state} is-mini" viewBox="0 0 32 32" aria-hidden="true">${(draws[state] ?? draws.idle)()}</svg>`;
  }

  // The three panels.
  const text = (x, y, size, fill, words, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${more}>${words}</text>`;
  const STRONG = 'font-weight="650"', FAINT = '#BDBBB5';
  const panel = (w, h, inside) => `<svg class="bd-${ID}-panel" viewBox="0 0 ${w} ${h}" width="616" aria-hidden="true" style="display:block;max-width:100%;height:auto">${inside}</svg>`;
  const place = (state, opts, x, y, px) => draw(state, opts).replace('<svg', `<svg x="${x}" y="${y}" width="${px}" height="${px}"`);

  function pillPanel() {
    const W = 366, H = 66, PX = 72;
    const cells = [
      ['Before the session', 'idle', null, 'Start session'],
      ['Set logged', 'nod', '2:59'],
      ['Rest begins', 'rest', '2:45', 0.08],
      ['Halfway', 'rest', '1:30', 0.5],
      ['Nearly there', 'rest', '0:10', 0.94],
      ['Rest is over', 'go', 'Rest is over'],
      ['After a missed rep', 'hard', '2:14', 0.256],
      ['Trained today', 'off', null, 'Start session'],
    ];
    return panel(W * 2 + 28, 4 * 146 - 6, cells.map(([when, state, clock, extra], i) => {
      const x = (i % 2) * (W + 28), y = Math.floor(i / 2) * 146 + 72;
      const over = state === 'go';
      const label = clock
        ? text(x + 24, y + 33, 24, WHITE, clock, `${STRONG} letter-spacing="-.36"`) + text(x + 24, y + 52, 14, FAINT, over ? '0:08 ago. Set 3, Squat' : 'Set 3, Squat') +
          (over ? '' : ['−15', '+15'].map((t, j) => text(x + 200 + j * 50, y + 38.5, 15, WHITE, t, `${STRONG} text-anchor="middle"`)).join('')) +
          `<rect x="${x + W - (over ? 94 : 80)}" y="${y + 7}" width="${over ? 86 : 72}" height="52" rx="26" fill="${WHITE}"/>` + text(x + W - (over ? 51 : 44), y + 38.5, 15, INK, over ? 'Done' : 'Skip', `${STRONG} text-anchor="middle"`)
        : text(x + W / 2, y + 39, 17, WHITE, extra, `${STRONG} text-anchor="middle"`);
      return text(x + 24, y - 14, 15, SOFT, when) + `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${H / 2}" fill="${INK}"/>` + label +
        place(state, { home: true, progress: typeof extra === 'number' ? extra : 0, uid: 'x1' + i }, x + W - 34 - PX, n(y - PX * 0.9), PX);
    }).join(''));
  }

  function eyePanel() {
    const cy = CUT - LOGO + EYE, move = (x, y, what) => `<g transform="translate(${x} ${y})">${what}</g>`;
    const set = [
      ['Here', pills(cy)], ['Looks', move(-13, 3, pills(cy))], ['Wide awake', pills(cy - 3, 36, 19)], ['Works', pills(cy, 11, 19)],
      ['Pleased', happy(cy, WHITE)], ['Asleep', asleep(cy, WHITE)], ['Resting', pills(cy, 7.5, 22)], ['With you', `<g transform="rotate(-9 120 113)">${pills(cy - 2, 28)}</g>`],
    ];
    return panel(616, 268, set.map(([name, eye], i) => {
      const x = (i % 4) * 154 + 77, y = Math.floor(i / 4) * 140;
      return `<g transform="translate(${x - 120} ${y - 55})"><path d="${dome(LOGO)}" fill="${INK}"/><g fill="${WHITE}">${eye}</g></g>` + text(x, y + 106, 15, SOFT, name, 'text-anchor="middle"');
    }).join(''));
  }

  /** New best, as Session done shows it: LoadedBar.tsx, with the head behind the real bar. */
  function barPanel() {
    const SIZE = { 25: [36, 168], 20: [36, 168], 15: [34, 146], 10: [32, 120], 5: [28, 92], 2.5: [30, 76], 1.25: [34, 64] };
    const W = 390, H = 286, MID = 188;
    const cards = [['Squat, new best', '142.5', '4', [25, 25, 10, 1.25]], ['Squat, new best', '160', '5', [25, 25, 20]]];
    return panel(W * 2 + 20, H, cards.map(([title, kg, reps, plates], i) => {
      let x = 112;
      const drawn = plates.map((p) => {
        const [w, h] = SIZE[p], g = `<rect x="${x}" y="${MID - h / 2}" width="${w}" height="${h}" rx="8" fill="${CLAY}"/>` + text(x + w / 2, MID + 5, p < 3 ? 13 : 15, WHITE, p, `${STRONG} text-anchor="middle"`);
        x += w + 4;
        return g;
      }).join('');
      const end = Math.max(330, x + 22);
      return `<g transform="translate(${i * (W + 20)} 0)"><rect width="${W}" height="${H}" rx="22" fill="${WHITE}"/>` + text(20, 34, 17, CLAY, title, STRONG) +
        `<text x="20" y="80" font-size="44" fill="${INK}" ${STRONG} letter-spacing="-1.1">${kg}<tspan font-size="17" font-weight="400" letter-spacing="0" fill="${SOFT}" dx="4">kg</tspan><tspan dx="9">× ${reps}</tspan></text>` +
        `<g fill="${FAINT}"><rect y="${MID - 5}" width="100" height="10"/><rect x="94" y="${MID - 19}" width="14" height="38" rx="4"/><rect x="104" y="${MID - 9}" width="${end - 104}" height="18" rx="4"/></g>` + drawn +
        place('best', { home: true, uid: 'x3' + i }, 3, n(MID - 8.5 - 88 * 0.9), 88) + '</g>';
    }).join(''));
  }

  (window.BUDDIES ??= {})[ID] = {
    id: ID,
    name: 'Kilroy',
    idea: 'The logo itself, alive: a head behind the bar, with two eyes and nothing else.',
    grows: 'It never changes, but its bar does: on a new best it looks over the plates you really lifted.',
    good: 'It is the logo, line for line, and how far it is up shows your rest in one glance.',
    bad: 'It has no body, so it cannot show how deep a squat should be.',
    css,
    draw,
    mini,
    notes: {
      idle: 'The logo. It blinks, and sometimes looks along the bar.',
      lift: 'Squat: rides the bar. Bench: lies under it. Deadlift: grows behind it.',
      done: 'Puts the bar down and nods. The bar turns pale: recorded.',
      rest: 'Sinks behind the bar. Comes up as the rest runs out.',
      go: 'Up past the logo. Looks at the bar, then at you.',
      best: 'Ducks, then comes up higher than ever.',
      hard: 'Comes round to your side of the bar. One slow blink.',
      off: 'The plates are off the bar. It sleeps.',
    },
    extras: [
      { title: 'The button grows a head', note: 'On the black button it needs no barbell: the button is its bar. It sinks when you rest and comes up as the time runs out.', html: pillPanel() },
      { title: 'Eight looks', note: 'Two pills and a tilt. That is all it has.', html: eyePanel() },
      { title: 'Your bar is its bar', note: 'On a new best it comes up behind the bar you loaded. Head and plates make the logo again, with your weight on it.', html: barPanel() },
    ],
  };
})();
