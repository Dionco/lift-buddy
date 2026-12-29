/* Buddy "lifter": the logo gets a body and really lifts.
   One rig, two views (front and side). A pose is a set of targets: hips, feet, hands, bar. Two-bone inverse
   kinematics turns those into joint angles, so limbs never change length. Every limb is anchored at the end you
   can see touching something (foot on the floor, hand on the bar), so contact points never slide.
   The keyframes are sampled from the same functions that draw the still pose. */
(() => {
  const ID = 'lifter';
  const INK = '#191917', SOFT = '#64625C', FAINT = '#BDBBB5', EDGE = '#8A877F', CLAY = '#A3423A', PALE = '#F2DEDA', WHITE = '#FFFFFF';
  // Gear is grey until it is your turn. Then it is clay. Once it is recorded it is pale.
  const palette = (dark) => dark
    ? { skin: WHITE, tee: FAINT, far: EDGE, eye: INK, gear: SOFT }
    : { skin: INK, tee: SOFT, far: EDGE, eye: WHITE, gear: FAINT };

  // ================================================================ numbers
  const ANKLE = 208; // the sole is 8 lower, on the ground line at 216
  const THIGH = 33, SHIN = 31, UPPER = 26, FORE = 25, TORSO = 42;
  const PLATE = 29, MID = 6; // plate radius from the side; the middle of the foot is 6 in front of the ankle
  const D = Math.PI / 180;
  const r1 = (n) => Math.round(n * 10) / 10 || 0;
  const r3 = (n) => Math.round(n * 1000) / 1000 || 0;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const wave = (t, n = 1) => (1 - Math.cos(t * n * 2 * Math.PI)) / 2;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const rot = (x, y, deg) => [x * Math.cos(deg * D) - y * Math.sin(deg * D), x * Math.sin(deg * D) + y * Math.cos(deg * D)];
  /** Smooth value along [[t, value], ...]: monotone cubic, so it never overshoots and never stops at a key. */
  const track = (keys, t) => {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    const w = [], m = [], v = (i) => keys[i][1];
    for (let i = 0; i < n - 1; i++) w.push((v(i + 1) - v(i)) / (keys[i + 1][0] - keys[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 || w[i - 1] * w[i] <= 0 ? 0 : (2 * w[i - 1] * w[i]) / (w[i - 1] + w[i]));
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], k = (t - keys[i][0]) / h, k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * v(i) + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * v(i + 1) + (k3 - k2) * h * m[i + 1];
  };

  // ================================================================ inverse kinematics
  /** From contact point p to body joint q with bones a (at p) and b. `side` picks which way the joint bends. */
  const twoBone = (p, q, a, b, side) => {
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.01, a + b - 0.01);
    const base = Math.atan2(dy, dx);
    const at = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    return [[p[0], p[1], (base + side * at) / D], [a, 0, (-side * bend) / D]];
  };
  /** Where two circles cross; the one further left (the hips stay behind the bar). */
  const cross = (p, rp, q, rq) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
    const a = (rp * rp - rq * rq + d * d) / (2 * d), h = Math.sqrt(Math.max(0, rp * rp - a * a));
    const m = [p[0] + (a * dx) / d, p[1] + (a * dy) / d];
    const one = [m[0] + (h * dy) / d, m[1] - (h * dx) / d], two = [m[0] - (h * dy) / d, m[1] + (h * dx) / d];
    return one[0] < two[0] ? one : two;
  };
  /** The eyes sit on a round head, so turning it slides and narrows them like the real thing. */
  const eyes = (yaw, o) => {
    const one = (phi) => [46 * Math.sin((yaw + phi) * D), -22.6 + (o.eyeY ?? 0), 0, Math.cos((yaw + phi) * D) * (o.eyeW ?? 1), o.eyeH ?? 1];
    return { eyeL: one(-18.2), eyeR: one(18.2) };
  };

  const front = (o) => {
    const { hip } = o, lean = o.lean ?? 0, tl = o.tl ?? 1;
    const neck = add(hip, rot(0, -50 * tl - 5, lean));
    const F = { torso: [hip[0], hip[1], lean, 1, tl], head: [neck[0], neck[1] + (o.headY ?? 0), o.tilt ?? lean * 0.6], ...eyes(o.yaw ?? 0, o) };
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const f = o['foot' + k], h = o['hand' + k];
      if (f) {
        const at = [f[0], ANKLE + (f[1] ?? 0)];
        [F['shin' + k], F['thigh' + k]] = twoBone(at, add(hip, rot(11 * s, 0, lean)), SHIN, THIGH, s);
        F['foot' + k] = [at[0] + s * 3, at[1], 0];
      }
      [F['fore' + k], F['upper' + k]] = twoBone(h, add(hip, rot(27 * s, -37 * tl, lean)), FORE, UPPER, (o['elbow' + k] ?? o.elbow ?? 1) * s);
    }
    if (o.bar) F.bar = [o.bar[0], o.bar[1], 0];
    return F;
  };

  const side = (o) => {
    const { hip, lean } = o, far = o.far ?? 5, tilt = o.tilt ?? lean * 0.5;
    const S = add(hip, rot(0, -TORSO, lean));
    // The head rolls on the round top of the shoulders: whatever the tilt, the gap under it stays the same.
    const neck = add(S, rot(o.fwd ?? 5, -(o.gap ?? 20.5), tilt));
    const F = { torso: [hip[0], hip[1], lean], head: [neck[0], neck[1], tilt], ...eyes(o.yaw ?? 28, o) };
    for (const [k, dx] of [['N', 0], ['F', far]]) {
      const f = o['foot' + k] ?? [o.foot[0] + dx, 0], h = o['hand' + k] ?? o.hand;
      const at = [f[0], ANKLE + (f[1] ?? 0)];
      [F['shin' + k], F['thigh' + k]] = twoBone(at, add(hip, [dx * 0.5, 0]), SHIN, THIGH, 1);
      F['foot' + k] = [at[0], at[1], f[2] || 0];
      [F['fore' + k], F['upper' + k]] = twoBone(h, add(S, [dx * 0.5, 0]), o.fore ?? FORE, o.upper ?? UPPER, o.elbow ?? -1);
    }
    if (o.bar) F.bar = [o.bar[0], o.bar[1], 0];
    return F;
  };

  // ================================================================ the lifts (u: 0 = arms or legs locked, 1 = lowest point)
  const squatFront = (u) => {
    const tl = lerp(1, 0.92, u), hip = [120, lerp(149, 186.5, u)], y = hip[1] - 43 * tl;
    return front({ hip, tl, bar: [120, y], footL: [85], footR: [155], handL: [70, y], handR: [170, y], elbow: -1, headY: u, eyeH: lerp(1, 0.72, u), eyeY: 1.5 * u });
  };
  const LINE = 122; // the bar moves on this vertical line, over the middle of the foot
  const squatSide = (u) => {
    // The bar lies on the upper back. The hips go where that puts them.
    const lean = track([[0, 15], [0.5, 42], [1, 47]], u), back = rot(-14, -39, lean);
    const hip = [LINE - back[0], lerp(145.2, 187, u)], bar = add(hip, back);
    return side({ hip, lean, bar, foot: [LINE - MID], hand: bar, elbow: 1, fore: 18, upper: 20, tilt: lean * 0.3 });
  };
  const deadlift = (u) => {
    // Straight arms from the bar give the shoulders; torso and leg length then leave one place for the hips.
    const y = lerp(153.4, 216 - PLATE, u), sx = track([[0, -8], [0.45, 1], [1, 5]], u), reach = 50.99;
    const S = [LINE + sx, y - Math.sqrt(reach * reach - sx * sx)];
    const hip = cross(S, TORSO, [LINE - MID, ANKLE], track([[0, 63], [0.45, 61.8], [1, 56]], u));
    const lean = Math.atan2(S[0] - hip[0], hip[1] - S[1]) / D;
    return side({ hip, lean, bar: [LINE, y], foot: [LINE - MID], hand: [LINE, y], tilt: lean * 0.42, eyeH: lerp(1, 0.84, u) });
  };
  const bench = (u) => {
    const lean = -83, hip = [152, 163], S = add(hip, rot(0, -TORSO, lean));
    const bar = [S[0] + lerp(7, 19, Math.pow(u, 0.8)), lerp(S[1] - 50.3, S[1] - 27, u)]; // over the shoulder, down to the lower chest
    return side({ hip, lean, bar, foot: [174], hand: bar, tilt: -90, fwd: 29, gap: 25, yaw: 24 });
  };

  // ================================================================ the other states (t: 0..1 of the loop)
  const idle = (t) => {
    const b = wave(t, 2);
    return front({ hip: [100, 145.5], lean: 2.5, tilt: 3, tl: 1 + 0.018 * b, footL: [80], footR: [119], handL: [79, 138], handR: [157.5, 140], headY: -0.5 * b,
      yaw: track([[0, 0], [0.4, 0], [0.47, 15], [0.7, 15], [0.78, 0], [1, 0]], t) });
  };
  const done = (t) => {
    const k = track([[0, 0], [0.4, 1.08], [0.58, 0.9], [0.8, 1], [1, 1]], t);
    return front({ hip: [lerp(106, 112, k), 147], lean: lerp(-3, 7, k), tilt: lerp(-3, 3, k), bar: [120, 177], footL: [84], footR: [138], handL: [lerp(90, 86, k), 140],
      handR: [lerp(150, 191, k), lerp(130, 110, k)], elbowR: -1, yaw: lerp(0, 16, clamp(k)) });
  };
  const REST = [104, 177];
  const rest = (p) => side({ hip: REST, lean: lerp(41, 4, p), foot: [143], hand: [lerp(154, 137, p), lerp(181, 165, p)], elbow: 1,
    tilt: lerp(19, 0, p), eyeH: lerp(0.36, 1, p), eyeY: lerp(5, 0, p) });
  const go = (t) => {
    // Rubs the chalk in, two claps, back to ready. Then it waits.
    const open = track([[0, 0], [0.08, 0], [0.18, 1], [0.26, 0], [0.35, 0.7], [0.43, 0], [1, 0]], t);
    const rub = track([[0, 0], [0.55, 0], [0.61, 1], [0.67, -1], [0.73, 1], [0.79, 0], [1, 0]], t);
    const bob = track([[0, 0], [0.08, 0], [0.18, 1], [0.26, 0], [0.35, 0.7], [0.43, 0], [1, 0]], t);
    const y = lerp(118, 114, open);
    return front({ hip: [120, 148.5 - 2 * bob], footL: [90], footR: [150], bar: [120, 177], handL: [lerp(112, 90, open), y + 2.5 * rub], handR: [lerp(128, 150, open), y - 2.5 * rub],
      headY: -1.2 * bob, eyeH: 1.08, eyeW: 1.06, eyeY: -1 });
  };
  const RACK = 106;
  const best = (s) => { // s in seconds: a last hard rep, rack it, hop, flex
    const u = track([[0, 0.6], [0.3, 0.4], [0.62, 0.22], [0.9, 0]], s);
    const hop = track([[1.24, 0], [1.44, 10], [1.64, 0]], s);
    const dip = track([[1.0, 0], [1.2, 7], [1.36, 0], [1.6, 0], [1.74, 6], [2.0, 0]], s);
    const tl = lerp(1, 0.92, u), hip = [120, lerp(149, 186.5, u) - hop + dip], onBack = s < 0.9;
    const y = onBack ? hip[1] - 43 * tl : track([[0.9, RACK], [1.2, 132], [1.44, 70], [1.64, 76], [2.0, 84], [2.4, 84]], s);
    const x = track([[0, 50], [0.9, 50], [1.2, 40], [1.44, 62], [1.64, 62], [2.0, 57.5], [2.4, 57.5]], s);
    return front({ hip, tl, bar: [120, onBack ? y : RACK], footL: [85, -hop], footR: [155, -hop], handL: [120 - x, y], handR: [120 + x, y], elbow: -1, headY: u, eyeH: lerp(1, 0.55, clamp(u * 2)) });
  };
  const hard = (t) => {
    const pat = track([[0, 0], [0.08, 1], [0.14, 0], [0.22, 1], [0.28, 0], [1, 0]], t), b = wave(t);
    return front({ hip: [80, 176], lean: 3, tilt: 7, tl: 1 + 0.015 * b, headY: -0.5 * b, yaw: 13, handL: [60, 170], handR: [136, 181 - 9 * pat], eyeH: 0.88 });
  };
  const off = (t) => {
    const b = wave(t), sway = wave(t, 2);
    return side({ hip: [150, 191], lean: -87, far: 4, footF: [185, -5.5], footN: [206 + 1.5 * sway, -46 + 1.5 * sway, -84 + 5 * sway], hand: [136, 170 - 1.6 * b], elbow: 1, tilt: -90, fwd: 28, gap: 21.5, yaw: 22 });
  };

  // ================================================================ shapes
  /** A limb from the thin end (radius a, at 0,0) to the thick end (radius b, at len,0): two circles and their tangents. */
  const limb = (len, a, b) => {
    const c = (a - b) / len, s = Math.sqrt(1 - c * c);
    return `M${r1(a * c)} ${r1(-a * s)}L${r1(len + b * c)} ${r1(-b * s)}A${b} ${b} 0 1 1 ${r1(len + b * c)} ${r1(b * s)}` +
      `L${r1(a * c)} ${r1(a * s)}A${a} ${a} 0 0 1 ${r1(a * c)} ${r1(-a * s)}Z`;
  };
  const DOME = 'M-46 -19A46 46 0 0 1 46 -19V-5A5 5 0 0 1 41 0H-41A5 5 0 0 1 -46 -5Z'; // the logo’s head at 0.82
  // The trunk is two overlapping shapes: chest and hips.
  const TOP_FRONT = 'M-14 -50H14C27 -50 35 -45 35 -35C35 -24 27 -16 25.5 -4H-25.5C-27 -16 -35 -24 -35 -35C-35 -45 -27 -50 -14 -50Z';
  const HIPS_FRONT = 'M-26.6 -16H26.6C25 -10 25 -3 25 3C24.500 12 19 17 11 17H-11C-19 17 -24.500 12 -25 3C-25 -3 -25 -10 -26.6 -16Z'.replace(/\.500/g, '.5');
  const TOP_SIDE = 'M1 -59C-11 -59 -19 -51 -19 -40C-19 -29 -15 -23 -16 -14L-17 -6H16L17.5 -15C21 -23 23 -30 22 -40C20.5 -52 12 -59 1 -59Z';
  const HIPS_SIDE = 'M-16.4 -12C-21 -6 -20 6 -13 12C-5 18 9 16.500 14 9C18 2 16 -5 17 -12Z'.replace(/\.500/g, '.5');
  // Braced for the pull: a flat back, one straight line from the hips to the shoulders.
  const TOP_FLAT = 'M1 -59C-11 -59 -19 -51 -19 -40V-6H16L17.5 -15C21 -23 23 -30 22 -40C20.5 -52 12 -59 1 -59Z';
  const HIPS_FLAT = 'M-19 -12V-2C-19 8 -12 15.6 -2 15.6L14 7L17 -12Z';
  const FOOT_FRONT = 'M-14 6V5C-14 -3 -8 -8 0 -8S14 -3 14 5V6A2 2 0 0 1 12 8H-12A2 2 0 0 1 -14 6Z';
  const FOOT_SIDE = 'M-10 6V-1C-10 -7 -4 -9 1 -8C5 -7 8 -4 14 -3.5C20 -3 23 0 23 5V6A2 2 0 0 1 21 8H-8A2 2 0 0 1 -10 6Z';
  const FOOT_UP = 'M-10 4V-1C-10 -7 -5 -9 1 -8.5C6 -8 9 -8 13 -8A8 8 0 0 1 13 8H-6A4 4 0 0 1 -10 4Z'; // in the air: the same rounded toe as from the front
  const SHAPE = { shin: limb(SHIN, 7.8, 11.5), thigh: limb(THIGH, 11.5, 15.5), fore: limb(FORE, 7.6, 9.2), upper: limb(UPPER, 9.2, 12.5) };

  // ================================================================ drawing
  const tf = (v, u = '', d = '') => `translate(${r1(v[0])}${u}${u ? ',' : ' '}${r1(v[1])}${u}) rotate(${r1(v[2])}${d})` + (v.length > 3 ? ` scale(${r3(v[3])}${u ? ',' : ' '}${r3(v[4])})` : '');
  const g = (F, name, inner) => `<g class="p-${name}" transform="${tf(F[name])}">${inner}</g>`;
  const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const rect = (x, y, w, h, rx, fill) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}"${fill ? ` fill="${fill}"` : ''}/>`;
  const disc = (r, fill) => `<circle r="${r}" fill="${fill}"/>`;

  const leg = (F, k, c, foot, suit = c, kneeOver) => {
    const thigh = g(F, 'thigh' + k, path(SHAPE.thigh, suit)), shin = path(SHAPE.shin, c);
    return g(F, 'foot' + k, path(foot, c)) + g(F, 'shin' + k, kneeOver ? shin + thigh : thigh + shin);
  };
  /** The arm hangs from the hand: the fist (and the end of the bar in it) is the origin of the whole limb. */
  const arm = (F, k, c, o = {}, fist = 8.8, grip = '') => g(F, 'fore' + k, path(o.fore ? limb(o.fore, 7.6, 9.2) : SHAPE.fore, c) +
    g(F, 'upper' + k, path(o.upper ? limb(o.upper, 9.2, 12.5) : SHAPE.upper, c)) + disc(fist, c) + grip);
  const LOOK = {
    open: (P) => `<rect class="lid" x="-7" y="-12.3" width="14" height="24.6" rx="7" fill="${P.eye}"/>`,
    shut: (P) => `<path d="M-7.5 -1Q0 6.5 7.5 -1" fill="none" stroke="${P.eye}" stroke-width="5.5" stroke-linecap="round"/>`,
    joy: (P) => `<path d="M-8 4.5Q0 -8 8 4.5" fill="none" stroke="${P.eye}" stroke-width="6" stroke-linecap="round"/>`,
  };
  const head = (F, P, look = 'open') => {
    const eye = (k) => g(F, 'eye' + k, look === 'win' ? `<g class="o-try" opacity="0">${LOOK.open(P)}</g><g class="o-win">${LOOK.joy(P)}</g>` : LOOK[look](P));
    return g(F, 'head', path(DOME, P.skin) + eye('L') + eye('R'));
  };

  // Plates: the app's own sum and proportions (platesPerSide, LoadedBar). Without a weight it is the logo’s bar.
  const SIZE = { 25: [10, 80], 20: [10, 80], 15: [9, 69], 10: [8.5, 57], 5: [7, 44], 2.5: [6, 36], 1.25: [5, 30] };
  const perSide = (kg) => { let left = (kg - 20) / 2; const out = []; for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (left >= p) { out.push(p); left -= p; } return out; };
  const barFront = (c, kg, out = 0) => { // `out` moves the plates away from the body
    let plates = '';
    if (kg) {
      const set = perSide(kg), total = set.reduce((w, p) => w + SIZE[p][0] + 1.5, 0), fit = Math.min(1, (42 - out / 2) / total);
      let x = 60 + out;
      for (const p of set) { const w = SIZE[p][0] * fit, h = SIZE[p][1]; plates += rect(x, -h / 2, w, h, 3.5) + rect(-x - w, -h / 2, w, h, 3.5); x += w + 1.5 * fit; }
    } else plates = rect(-89 - out, -39, 28, 78, 9.5) + rect(61 + out, -39, 28, 78, 9.5);
    return `<g fill="${c}">${rect(-104 - out / 2, -6.5, 208 + out, 13, 5)}${plates}</g>`;
  };

  // Dressed like a powerlifter: a singlet down to the knee and long dark socks. Black arms on a grey singlet keep every
  // lift readable. From the front the legs come towards you, so they cover the body.
  const frontView = (F, P, o = {}) =>
    (o.behind ?? '') + (o.bar && !o.barOver ? g(F, 'bar', o.bar) : '') + g(F, 'torso', path(TOP_FRONT, P.tee) + path(HIPS_FRONT, P.tee) + (o.worn ?? '')) +
    (o.legs ?? leg(F, 'L', P.skin, FOOT_FRONT, P.tee) + leg(F, 'R', P.skin, FOOT_FRONT, P.tee)) + (o.barOver ? g(F, 'bar', o.bar) : '') +
    arm(F, 'L', P.skin) + arm(F, 'R', P.skin, o, o.fist) + head(F, P, o.look);
  // `up` wraps everything above the hips, so a sitting buddy can breathe from there at any posture.
  const sideView = (F, P, o = {}) => {
    const up = (s) => o.breathe ? `<g class="up">${s}</g>` : s;
    return (o.behind ?? '') + (o.bar ? g(F, 'bar', o.bar) : '') + up(arm(F, 'F', P.far, o)) + leg(F, 'F', P.far, FOOT_SIDE) +
      up(g(F, 'torso', path(o.flat ? TOP_FLAT : TOP_SIDE, P.tee) + path(o.flat ? HIPS_FLAT : HIPS_SIDE, P.tee))) + leg(F, 'N', P.skin, o.shoe ?? FOOT_SIDE, P.tee, o.flat) +
      up(head(F, P, o.look) + arm(F, 'N', P.skin, o, 8.8, o.grip));
  };
  const svg = (state, anim, body) => `<svg class="bd bd-${ID} is-${state} a-${anim}" viewBox="0 0 240 240" aria-hidden="true">${body}</svg>`;
  const benchGear = (P, x, y, w) => `<g fill="${P.gear}">${rect(x, y, w, 11, 5.5)}${rect(x + 18, y + 8, 9, 208 - y, 3)}${rect(x + w - 27, y + 8, 9, 208 - y, 3)}</g>`;

  /** One moment of a lift. `u` 0..1 picks the point in the rep; the technique cards use this too. */
  const liftView = (name, u, P, o = {}) => {
    const gear = { bar: disc(PLATE, CLAY), grip: disc(4.5, CLAY), behind: o.behind };
    if (name === 'deadlift') return sideView(deadlift(u), P, { ...gear, flat: true });
    if (name === 'bench') return sideView(bench(u), P, { ...gear, behind: benchGear(P, 24, 180, 152) + (o.behind ?? '') });
    if (name === 'squatside') return sideView(squatSide(u), P, { ...gear, fore: 18, upper: 20 });
    return frontView(squatFront(u), P, { bar: barFront(CLAY, o.kg) });
  };

  function draw(state, opts = {}) {
    const P = palette(opts.dark), { kg } = opts;
    switch (state) {
      case 'lift': {
        const name = opts.lift ?? 'squat';
        return svg(state, name, liftView(name, name === 'bench' ? 0 : 1, P, { kg }));
      }
      case 'done': return svg(state, 'done', frontView(done(1), P, { bar: barFront(PALE, kg), barOver: true, fist: 11.5 }));
      case 'rest': return svg(state, 'rest', sideView(rest(clamp(opts.progress ?? 0)), P, { breathe: true, behind: `<g fill="${P.gear}">${rect(64, 192.5, 72, 11, 4)}${rect(64, 205, 72, 11, 4)}</g>` }));
      case 'go': return svg(state, 'go', frontView(go(0), P, { bar: barFront(CLAY, kg), barOver: true }));
      case 'best': return svg(state, 'best', frontView(best(2.4), P, { look: 'win', bar: barFront(CLAY, kg, 12),
        behind: `<g fill="${P.gear}">${rect(29.5, 96, 7, 120, 3)}${rect(203.5, 96, 7, 120, 3)}</g>` +
          `<g class="o-panel">${rect(88, 2, 64, 21, 10.5, opts.dark ? SOFT : INK)}` + [103, 120, 137].map((x, i) => `<circle class="o-light${i}" cx="${x}" cy="12.5" r="5.8" fill="#FFFFFF"/>`).join('') + '</g>' }));
      case 'hard': {
        const near = (x) => `<g transform="translate(${x} ${ANKLE})">${path(FOOT_FRONT, P.skin)}<path d="${limb(29, 7.8, 13.5)}" transform="rotate(-90)" fill="${P.skin}"/></g>`;
        return svg(state, 'hard', frontView(hard(0), P, { behind: benchGear(P, 14, 190, 212), legs: near(61) + near(99),
          worn: `<g fill="${PALE}">${rect(-20, -51, 12, 35, 4)}${rect(6, -51, 12, 29, 4)}</g>` }));
      }
      case 'off': return svg(state, 'off', rect(12, 210, 216, 6, 3, P.gear) + sideView(off(0), P, { look: 'shut', shoe: FOOT_UP }));
      default: return svg('idle', 'idle', `<g transform="translate(160 182)"><path d="M0 -34A34 34 0 0 1 0 34A34 34 0 0 1 0 -34ZM0 -6A6 6 0 0 0 0 6A6 6 0 0 0 0 -6Z" fill="${P.gear}"/></g>` + frontView(idle(0), P));
    }
  }

  // ================================================================ motion
  const sheet = [];
  /** Which samples a part needs: straight lines between them stay within half a unit (or a degree) of the real path. */
  const keep = (vals, a, b, out) => {
    let worst = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const k = (i - a) / (b - a);
      const e = Math.max(...vals[i].map((x, c) => Math.abs(x - lerp(vals[a][c], vals[b][c], k)) * (c === 2 ? 0.45 : c > 2 ? 10 : 1)));
      if (e > worst) { worst = e; at = i; }
    }
    if (worst > 0.45) { keep(vals, a, at, out); out.push(at); keep(vals, at, b, out); }
    return out;
  };
  /** Samples a pose function and writes one @keyframes per part that moves. */
  const animate = (name, dur, pose, once) => {
    const n = 60, F = Array.from({ length: n + 1 }, (_, i) => pose(i / n));
    for (const part of Object.keys(F[0])) {
      const v = F.map((f) => f[part]);
      // Angles from atan2 jump at 180 degrees; keep every step the short way round.
      for (let i = 1; i <= n; i++) { while (v[i][2] - v[i - 1][2] > 180) v[i][2] -= 360; while (v[i][2] - v[i - 1][2] < -180) v[i][2] += 360; }
      const at = keep(v, 0, n, [0]);
      if (at.length === 1 && tf(v[0]) === tf(v[n])) continue;
      const steps = [...at, n].map((i) => `${r1((100 * i) / n)}%{transform:${tf(v[i], 'px', 'deg')}}`).join('');
      sheet.push(`@keyframes bd-${ID}-${name}-${part}{${steps}}`, `.bd-${ID}.a-${name} .p-${part}{animation:bd-${ID}-${name}-${part} ${dur}s linear ${once ? 'both' : 'infinite'}}`);
    }
  };
  // The way up has a slow spot in the middle, as a heavy rep does.
  animate('squat', 3.6, (t) => squatFront(track([[0, 0], [0.05, 0], [0.44, 1], [0.49, 1], [0.6, 0.66], [0.71, 0.42], [0.9, 0], [1, 0]], t)));
  animate('squatside', 3.6, (t) => squatSide(track([[0, 0], [0.05, 0], [0.44, 1], [0.49, 1], [0.6, 0.66], [0.71, 0.42], [0.9, 0], [1, 0]], t)));
  animate('bench', 3.4, (t) => bench(track([[0, 0], [0.06, 0], [0.44, 1], [0.52, 1], [0.64, 0.62], [0.74, 0.38], [0.92, 0], [1, 0]], t)));
  animate('deadlift', 3.8, (t) => deadlift(track([[0, 1], [0.1, 1], [0.22, 0.76], [0.34, 0.48], [0.5, 0], [0.62, 0], [0.92, 1], [1, 1]], t)));
  animate('idle', 9, idle);
  animate('done', 0.8, done, true);
  animate('go', 4, go);
  animate('best', 2.4, (t) => best(t * 2.4), true);
  animate('hard', 6, hard);
  animate('off', 6, off);

  const css = `.bd-${ID}{display:block;overflow:visible}
.bd-${ID} g{transform-box:view-box;transform-origin:0 0}
${sheet.join('\n')}
.bd-${ID} .lid{transform-box:fill-box;transform-origin:50% 50%}
@keyframes bd-${ID}-blink{0%,95.5%,100%{transform:scaleY(1)}97.7%{transform:scaleY(.1)}}
.bd-${ID}.is-idle .lid,.bd-${ID}.is-go .lid,.bd-${ID}.is-hard .lid{animation:bd-${ID}-blink 5.6s ease-in-out infinite}
.bd-${ID}.is-rest .up{transform-origin:${REST[0]}px ${REST[1]}px;animation:bd-${ID}-breathe 5s ease-in-out infinite}
@keyframes bd-${ID}-breathe{0%,100%{transform:rotate(0deg)}45%{transform:rotate(-2.6deg)}}
@keyframes bd-${ID}-try{0%,50%{opacity:1}51%,100%{opacity:0}}
@keyframes bd-${ID}-win{0%,50%{opacity:0}51%,100%{opacity:1}}
@keyframes bd-${ID}-panel{0%,64%{opacity:0}72%,100%{opacity:1}}
@keyframes bd-${ID}-light{0%{opacity:.18}60%,100%{opacity:1}}
.bd-${ID}.a-best .o-try{animation:bd-${ID}-try 2.4s linear both}
.bd-${ID}.a-best .o-win{animation:bd-${ID}-win 2.4s linear both}
.bd-${ID}.a-best .o-panel{animation:bd-${ID}-panel 2.4s ease-out both}
.bd-${ID}.a-best [class^="o-light"]{animation:bd-${ID}-light .2s ease-out 1.75s both}
.bd-${ID}.a-best .o-light1{animation-delay:1.95s}
.bd-${ID}.a-best .o-light2{animation-delay:2.15s}
@media (prefers-reduced-motion:reduce){.bd-${ID},.bd-${ID} *{animation:none!important}}`;

  // ================================================================ 28 px: redrawn, bigger head, no detail
  const mini = (state) => {
    const HEAD = 'M-9 -3.8A9 9 0 0 1 9 -3.8V-1.1A1.1 1.1 0 0 1 7.9 0H-7.9A1.1 1.1 0 0 1 -9 -1.1Z';
    const top = (x, y, r, look = 'open', dx = 0) => {
      const eye = (cx, w = 2.7) => look === 'open' ? rect(cx - w / 2, -7, w, 4.8, w / 2, WHITE)
        : `<path d="${look === 'joy' ? `M${cx - 1.6} -3.7Q${cx} -6.4 ${cx + 1.6} -3.7` : `M${cx - 1.6} -4.9Q${cx} -3 ${cx + 1.6} -4.9`}" fill="none" stroke="${WHITE}" stroke-width="1.3" stroke-linecap="round"/>`;
      return `<g transform="translate(${x} ${y}) rotate(${r})">${path(HEAD, INK)}${eye(-2.9 + dx)}${eye(2.9 + dx * 1.15, dx ? 2 : 2.7)}</g>`;
    };
    const line = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const body = (x) => rect(x - 5.5, 16.6, 11, 8.4, 3, SOFT) + line(`M${x - 3.4} 25.6V28.7M${x + 3.4} 25.6V28.7`, 4.4) + rect(x - 6.2, 28, 5.2, 3, 1, INK) + rect(x + 1, 28, 5.2, 3, 1, INK);
    const bar = (y, c) => `<g fill="${c}">${rect(0.5, y - 1, 31, 2, 0.8)}${rect(2, y - 5, 4.6, 10, 1.5)}${rect(25.4, y - 5, 4.6, 10, 1.5)}</g>`;
    const art = {
      idle: () => `<circle cx="24" cy="25.700" r="5.300" fill="${FAINT}"/>`.replace(/00"/g, '"') + body(13) + line('M8 18.4L5.600 21.400L8.600 23.200'.replace(/00/g, ''), 3) + line('M18 18.4L22.4 18.900'.replace('00', ''), 3) + top(13, 15.4, 3),
      rest: () => `<g fill="${FAINT}">${rect(4, 26, 13, 2.2, 0.9)}${rect(4, 28.800, 13, 2.2, 0.9)}</g>` + line('M11 22.4L12.4 18.8', 7, SOFT) + line('M11 23.4H17', 4.4, SOFT) + line('M18.4 23.8V28.4', 4.2) + rect(16.2, 28, 7, 3, 1, INK) + line('M13 18.8L18 20.6L18.6 23', 3) + top(15.4, 14.6, 10, 'open', 2.6),
      go: () => body(16) + line('M10.8 18.4L10.4 21.6L14 21M21.2 18.4L21.6 21.6L18 21', 3) + bar(26, CLAY) + top(16, 15.4, 0),
      best: () => bar(18.6, CLAY) + body(16) + line('M10.6 18.8L5.4 18.2L5 13.4M21.4 18.8L26.6 18.2L27 13.4', 3) + top(16, 15.4, 0, 'joy'),
      off: () => rect(0.5, 29.5, 31, 1.5, 0.7, FAINT) + line('M17 25.4L21.2 25.8', 6.4, SOFT) + line('M21.4 25.4L25 22.4', 4.4, SOFT) + line('M25.6 22L29 20.4', 3.6) + line('M17 25L19.4 22.6L21.6 23', 2.8) + top(13, 20.2, -90, 'shut'),
    };
    return `<svg class="bd bd-${ID} is-${state}" viewBox="0 0 32 32" aria-hidden="true">${(art[state] ?? art.idle)()}</svg>`;
  };

  // ================================================================ extras
  const text = (x, y, s, o = '') => `<text x="${x}" y="${y}" fill="${INK}" font-size="15" text-anchor="middle" ${o}>${s}</text>`;
  const card = (x, y, w, h, inner) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="18" fill="${WHITE}"/>${inner}</g>`;
  const panel = (w, h, inner) => `<svg class="bd bd-${ID}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" style="max-width:100%;height:auto">${inner}</svg>`;

  /** The way the bar goes, drawn over the figure: straight above the middle of the foot, or the curve of the bench. */
  const barPath = (name, u) => {
    if (name === 'bench') {
      const pts = Array.from({ length: 13 }, (_, i) => bench(i / 12).bar.slice(0, 2).map(r1).join(' '));
      return `<path d="M${pts.join('L')}" fill="none" stroke="${PALE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const y = (name === 'deadlift' ? deadlift : squatSide)(u).bar[1];
    return `<path d="M${LINE} ${r1(y)}V212" fill="none" stroke="${PALE}" stroke-width="3.5" stroke-linecap="round"/><circle cx="${LINE}" cy="212" r="4" fill="${PALE}"/>`;
  };
  const CARDS = [
    ['Squat', 'squatside', [[0, 'Breathe in, brace'], [0.55, 'Bar over mid-foot'], [1, 'Hips below the knees']]],
    ['Bench press', 'bench', [[0, 'Shoulder blades tight'], [1, 'Touch the lower chest'], [0.4, 'Press up and back']]],
    ['Deadlift', 'deadlift', [[1, 'Bar over mid-foot'], [0.5, 'Push the floor away'], [0, 'Stand tall']]],
  ];
  const technique = () => {
    const P = palette(false), W = 196, H = 226, GAP = 14, ROW = H + 48;
    const poses = { squatside: squatSide, bench, deadlift };
    return panel(616, ROW * 3 - 14, CARDS.map(([title, name, keys], r) => `<g transform="translate(0 ${r * ROW})">` + text(4, 18, title, 'style="text-anchor:start;font-weight:700;font-size:17px"') +
      keys.map(([u, cue], i) => {
        const [x, y] = poses[name](u).bar;
        return card(i * (W + GAP), 30, W, H, `<g transform="translate(${name === 'bench' ? 5 : 1} -4) scale(.78)">${rect(10, 216, 220, 1.5, 0, '#DFDDD7')}${liftView(name, u, P)}${barPath(name, u)}<circle cx="${r1(x)}" cy="${r1(y)}" r="4.5" fill="${CLAY}"/></g>` +
          text(W / 2, 200, cue, 'font-weight="600"'));
      }).join('') + '</g>').join(''));
  };
  const loads = () => {
    const P = palette(false);
    return panel(616, 230, [60, 102.5, 192.5].map((kg, i) => card(i * 210, 0, 196, 226, `<g transform="translate(2 0) scale(.8)">${liftView('squat', 0, P, { kg })}</g>` + text(98, 204, `${kg} kg`, 'font-weight="600"'))).join(''));
  };
  const clock = () => {
    const P = palette(false), at = [[0, '0:10'], [0.5, '1:30'], [1, '2:50']];
    return panel(616, 200, at.map(([p, label], i) => card(i * 210, 0, 196, 196, `<g transform="translate(-1 -22) scale(.8)">${draw('rest', { progress: p }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>` + text(98, 178, label, 'font-weight="600"'))).join(''));
  };

  (window.BUDDIES ??= {})[ID] = {
    id: ID, name: 'Spot',
    idea: 'The logo gets a small, strong body and trains next to you, with a squat, bench press and deadlift that are done right.',
    grows: 'Its bar carries the plates of your next set, and it sits up as your rest passes. It has no levels and nothing to lose.',
    good: 'It earns its place: the same drawing that keeps you company also teaches depth, bar path and start position.',
    bad: 'It is a detailed figure, so when it is small you see the pose and the head, not the technique.',
    css, draw, mini,
    notes: {
      idle: 'Rests a hand on a plate. Breathes, blinks, looks around.',
      lift: 'Does the lift with you, slowly and with correct technique.',
      done: 'Holds out a fist. The bar turns pale: recorded.',
      rest: 'Sits on two plates, breathes, and sits up as you recover.',
      go: 'Stands behind the loaded bar and claps the chalk off its hands.',
      best: 'Racks it, hops, flexes. Three white lights: a good lift.',
      hard: 'Sits down with a towel and pats the place beside it.',
      off: 'Lies on a mat, one leg over the other, eyes closed.',
    },
    extras: [
      { title: 'Technique, in three positions', note: 'For the Guide. The pale line is the way the bar goes: straight above the middle of the foot, and a small curve on the bench.', html: technique() },
      { title: 'It lifts what you lift', note: 'The plates are the ones you load, with the same sum as the loaded bar in Session done.', html: loads() },
      { title: 'A rest you can read at a glance', note: 'Rest of 3:00. It hangs over its knees at first and sits up when you are nearly ready, so a still picture is enough.', html: clock() },
    ],
  };
})();
