/* Bumper and the gym crew. Plain browser script, no imports.
   Every moving part is a <g> that turns around its own local (0,0); keyframes are sampled from small physics functions. */
(() => {
  const INK = '#191917', INK2 = '#3B3A36', SOFT = '#64625C', FAINT = '#BDBBB5', LINE = '#DFDDD7', EDGE = '#8A877F';
  const CLAY = '#A3423A', PALE = '#F2DEDA', WHITE = '#fff';
  const GROUND = 216;
  const { sin, cos, PI, sqrt, min, max, abs, exp, atan2, acos } = Math;
  const n = (v) => { const s = (+v).toFixed(2).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
  const rad = (d) => (d * PI) / 180, deg = (r) => (r * 180) / PI;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- palettes ----------
  const light = { body: INK, groove: INK2, face: INK, eye: WHITE, num: FAINT, track: INK2, passed: PALE, iron: SOFT, ironEye: WHITE, you: LINE, arm: FAINT, bench: EDGE, chalk: LINE, steel: EDGE, grip: INK2, chrome: FAINT, dust: FAINT };
  const dark = { body: WHITE, groove: LINE, face: WHITE, eye: INK, num: EDGE, track: LINE, passed: INK2, iron: EDGE, ironEye: WHITE, you: INK2, arm: SOFT, bench: SOFT, chalk: LINE, steel: EDGE, grip: FAINT, chrome: FAINT, dust: EDGE };
  const best = { body: CLAY, groove: PALE, face: INK, eye: WHITE, num: PALE };

  // ---------- small parts ----------
  const at = (x, y, inner, cls = '') => `<g${cls ? ` class="${cls}"` : ''} transform="translate(${n(x)} ${n(y)})">${inner}</g>`;
  const mv = (cls, inner) => `<g class="${cls}">${inner}</g>`;
  const pill = (x, w, h, c) => `<rect x="${n(x - w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(w / 2)}" fill="${c}"/>`;
  const arc = (x, w, up, c, sw) => `<path d="M${n(x - w / 2)} ${n(up * w * 0.2)}A${n(w * 0.53)} ${n(w * 0.5)} 0 0 ${up > 0 ? 1 : 0} ${n(x + w / 2)} ${n(up * w * 0.2)}" fill="none" stroke="${c}" stroke-width="${n(sw)}" stroke-linecap="round"/>`;

  /** Two eyes around local (0,0). gap = half the distance between them. */
  function eyes(kind, gap, w, h, c) {
    if (kind === 'happy') return arc(-gap * 1.12, w * 1.22, 1, c, w * 0.42) + arc(gap * 1.12, w * 1.22, 1, c, w * 0.42);
    if (kind === 'sleep') return arc(-gap * 1.12, w * 1.22, -1, c, w * 0.38) + arc(gap * 1.12, w * 1.22, -1, c, w * 0.38);
    const k = { open: 1, wide: 1.16, half: 0.5, soft: 0.78 }[kind] ?? 1;
    return pill(-gap, w, max(h * k, w), c) + pill(gap, w, max(h * k, w), c);
  }
  const face = (kind, gap, w, h, c) => mv('g-look', mv('g-lid', eyes(kind, gap, w, h, c)));

  /** Bumper, seen from the front, centred on local (0,0). */
  function plate(r, p, o = {}) {
    const k = r / 94, big = o.eye ?? 1;
    const ring = o.progress === undefined ? '' :
      `<circle r="${n(84 * k)}" fill="none" stroke="${p.track}" stroke-width="${n(11 * k)}"/>` +
      `<circle class="g-ring" r="${n(84 * k)}" fill="none" stroke="${p.passed}" stroke-width="${n(11 * k)}" stroke-linecap="round" pathLength="100" stroke-dasharray="${n(clamp(o.progress) * 100)} 200" transform="rotate(-90)"/>`;
    const num = o.num ? `<text y="${n(89.5 * k)}" text-anchor="middle" font-family="'Schibsted Grotesk Variable',SG,system-ui,sans-serif" font-size="${n(16 * k)}" font-weight="750" fill="${p.num}">${o.num}</text>` : '';
    return `<circle r="${n(r)}" fill="${p.body}"/>${ring}` +
      `<g class="g-turn"${o.tilt ? ` transform="rotate(${o.tilt})"` : ''}><circle r="${n(74 * k)}" fill="${p.groove}"/><circle r="${n(59 * k)}" fill="${p.face}"/>${num}` +
      at(0, -2 * k, o.eyes ?? face(o.kind ?? 'open', 21 * k * (big > 1 ? 1.12 : 1), 19 * k * big, 37 * k * big, p.eye)) + '</g>';
  }
  /** A plate seen from its edge, lying or standing: the logo’s own plate shape. */
  const word = (x, y, size, c, t, anchor = 'middle', weight = 650) => `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-family="'Schibsted Grotesk Variable',SG,system-ui,sans-serif" font-size="${size}" font-weight="${weight}" fill="${c}">${t}</text>`;
  const slab = (w, h, c, num, numC) => `<rect x="${n(-w / 2)}" y="${n(-h)}" width="${n(w)}" height="${n(h)}" rx="${n(min(w, h) * 0.3)}" fill="${c}"/>` + word(w / 2 - 22, -h / 2 + 5.5, 15, numC, num, 'middle', 750);

  // ---------- the crew; local origin = middle of the lowest edge ----------
  const kettle = (p, kind = 'open') => `<path d="M-28 -50L-25 -90Q-24 -102 -12 -102H12Q24 -102 25 -90L28 -50" fill="none" stroke="${p.iron}" stroke-width="14"/><path d="M-26 0A43 43 0 1 1 26 0Z" fill="${p.iron}"/>` + at(0, -36, face(kind, 13, 11, 22, p.ironEye));
  const chalk = (p, kind = 'open') => `<path d="M-25 -8V-39A9 9 0 0 1 -16 -48H16A9 9 0 0 1 25 -39V-8Z" fill="${p.chalk}"/><path d="M-28 -16A3 3 0 0 1 -25 -19H25A3 3 0 0 1 28 -16V-9A9 9 0 0 1 19 0H-19A9 9 0 0 1 -28 -9Z" fill="${CLAY}"/>` + at(0, -32, face(kind, 9.5, 7.5, 15, INK));
  const clip = (p, kind = 'open') => mv('g-snap', `<path d="M-9 -38L-23 -58M9 -38L23 -58" stroke="${p.steel}" stroke-width="7"/><path d="M-23 -57L-28 -65M23 -57L28 -65" stroke="${p.grip}" stroke-width="12" stroke-linecap="round"/>`) +
    `<circle cy="-24" r="24" fill="${p.steel}"/><circle cy="-24" r="16" fill="${WHITE}"/>` + at(0, -24, face(kind, 6.2, 5.8, 11.5, INK));
  const roller = (p, kind = 'open', w = 66) => `<rect x="${-w}" y="-52" width="${2 * w}" height="52" rx="17" fill="${PALE}"/><path d="M${17 - w} -52V0M${30 - w} -52V0M${w - 30} -52V0M${w - 17} -52V0" stroke="${p.chrome}" stroke-width="4"/>` + at(0, -26, face(kind, 11.5, 9.5, 19, INK));

  const puffs = (p, x, cx = 120) => [-1, 1].map((d) => at(cx + d * x, GROUND - 5, [0, 1, 2].map((i) => `<circle class="g-puff g-p${d < 0 ? 'l' : 'r'}${i}" r="${[7, 5, 4][i]}" fill="${p.dust}" opacity="0"/>`).join(''))).join('');

  // ---------- keyframes ----------
  let css = '';
  /** Samples f into keyframes, then drops every sample that lies on the straight line between its neighbours. */
  const kf = (name, f, N = 30) => {
    const K = (Array.isArray(N) ? N : Array.from({ length: N + 1 }, (_, i) => i / N)).map((k) => { const v = f(k); return { k, v, num: [...v.matchAll(/(-?[\d.]+)(px|deg|rad)?(?=[,)}; ]|$)/g)].map((m) => [+m[1], m[2] === 'rad' ? 0.008 : m[2] ? 0.16 : 0.008]) }; });
    const keep = [0];
    for (let a = 0, b = 2; b < K.length; b++) {
      const A = K[a], B = K[b];
      const ok = K.slice(a + 1, b).every((M) => M.num.every(([v, tol], i) => { const w = (M.k - A.k) / (B.k - A.k); return abs(A.num[i][0] + (B.num[i][0] - A.num[i][0]) * w - v) <= tol; }));
      if (!ok) { keep.push(b - 1); a = b - 1; }
    }
    keep.push(K.length - 1);
    css += `@keyframes bd-gear-${name}{${keep.map((i) => `${n(K[i].k * 100)}%{${K[i].v}}`).join('')}}\n`;
  };
  const rule = (sel, decl) => { css += `.bd-gear${sel}{${decl}}\n`; };
  const play = (state, cls, name, dur, loop) => rule(`.is-${state} ${cls}`, `animation:bd-gear-${name} ${dur}s linear ${loop ? 'infinite' : 'both'}`);
  const T = (x = 0, y = 0) => `translate(${n(x)}px,${n(y)}px)`;
  const R = (d) => `rotate(${n(d)}deg)`;
  /** Settles like a dropped coin: swings get smaller AND faster until it stops dead. s 0..1 */
  const rattle = (s, swings) => (s <= 0 || s >= 1 ? 0 : (1 - s) ** 1.1 * sin(2 * PI * swings * (1 - (1 - s) ** 0.62)));
  const blinkAt = (t, ...times) => { let v = 1; for (const a of times) v = min(v, clamp(abs(t - a) / 0.09, 0.12, 1)); return v; };
  rule(' *', 'transform-box:view-box;transform-origin:0 0');

  // idle, 7 s: a heavy thing that rolls a hand’s width to have a look, then rocks back until it lies still
  {
    const D = 7, r = 94;
    const phi = (t) => (t < 1.1 ? 0 : t < 2.2 ? -8 * ease(span(t, 1.1, 2.2)) : t < 3.5 ? -8 : -8 * exp(-0.95 * (t - 3.5)) * cos((2 * PI * (t - 3.5)) / 1.25) * (1 - ease(span(t, 6, 7))));
    kf('idle-x', (s) => `transform:${T(rad(phi(s * D)) * r)}`, 56);
    kf('idle-turn', (s) => `transform:${R(phi(s * D))}`, 56);
    kf('idle-look', (s) => { const t = s * D; const l = ease(span(t, 0.9, 1.3)) - ease(span(t, 3.3, 3.7)); const q = ease(span(t, 4.6, 4.9)) - ease(span(t, 6.2, 6.5)); return `transform:${T(-9 * l + 5 * q, 0)}`; }, 56);
    kf('idle-lid', (s) => `transform:scaleY(${n(blinkAt(s * D, 0.6, 3.4, 5.9))})`, 140);
    play('idle', '.g-roll', 'idle-x', D, 1); play('idle', '.g-turn', 'idle-turn', D, 1); play('idle', '.g-look', 'idle-look', D, 1); play('idle', '.g-lid', 'idle-lid', D, 1);
  }

  // ---------- lift: Bumper on the bar, you in the background ----------
  const PR = 32; // Bumper's radius on the bar
  const SHIN = 48, THIGH = 48, TORSO = 56, ANKLE = 9;
  const up = (p, len, a) => [p[0] + len * sin(rad(a)), p[1] - len * cos(rad(a))]; // from p, `a` degrees forward of straight up
  const angleTo = (p, q) => deg(atan2(q[0] - p[0], p[1] - q[1]));
  /** Joint between p (length a) and q (length b); side picks the bend. */
  function joint(p, q, a, b, side) {
    const dx = q[0] - p[0], dy = q[1] - p[1], d = min(a + b - 0.01, sqrt(dx * dx + dy * dy));
    const k = acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), base = atan2(dy, dx) + side * k;
    return [p[0] + a * cos(base), p[1] + a * sin(base)];
  }
  // squat: u 0 standing .. 1 bottom (hip lower than the knee), bar always over mid-foot
  const SQ = { ankle: [106, GROUND - ANKLE] };
  function squat(u) {
    const a = 8.5 + 27.5 * u, b = -3 + 104 * u, knee = up(SQ.ankle, SHIN, a), hip = up(knee, THIGH, -b);
    const bar = (c) => { const s = up(hip, TORSO, c), k = rad(c); return [s[0] - 10 * cos(k) - 5 * sin(k), s[1] - 10 * sin(k) + 5 * cos(k)]; };
    let lo = -10, hi = 80; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; bar(m)[0] < SQ.ankle[0] + 11 ? (lo = m) : (hi = m); }
    return { shin: a, thigh: -b - a, torso: lo + b, head: -lo * 0.55, bar: bar(lo) };
  }
  // deadlift: u 0 floor .. 1 locked out. Arms stay straight, the bar goes straight up over mid-foot
  const DL = { ankle: [112, GROUND - ANKLE], arm: 71 };
  const dlShoulder = (y, k) => { const dx = lerp(4, -11, k); return [DL.ankle[0] + 13 + dx, y - sqrt(DL.arm ** 2 - dx * dx)]; };
  const dlTop = (() => { const knee = up(DL.ankle, SHIN, 1); let y = 160; for (let i = 0; i < 1000; i++) { const s = dlShoulder(y, 1); if (sqrt((s[0] - knee[0]) ** 2 + (s[1] - knee[1]) ** 2) >= THIGH + TORSO - 0.05) break; y -= 0.1; } return y; })();
  function deadlift(u) {
    const y = lerp(GROUND - PR, dlTop, u), bar = [DL.ankle[0] + 13, y], a = lerp(18, 1, ease(u / 0.62));
    const knee = up(DL.ankle, SHIN, a), sh = dlShoulder(y, ease(span(u, 0.25, 1))), hip = joint(knee, sh, THIGH, TORSO, -1);
    const th = angleTo(knee, hip), to = angleTo(hip, sh), arm = angleTo(sh, bar) - 180;
    return { shin: a, thigh: th - a, torso: to - th, arm: arm - to, head: -to * 0.45, bar };
  }
  // bench: u 0 locked out over the shoulders .. 1 on the lower chest
  const BP = { upper: 27, fore: 38, shoulder: [88, 158], hip: [146, 162], ankle: [182, GROUND - ANKLE] };
  const bpPath = (u) => { const q = 1 - u; return [q * q * 90 + 2 * q * u * 91 + u * u * 104, q * q * 93 + 2 * q * u * 122 + u * u * 141]; };
  function bench(u) {
    const bar = bpPath(u), el = joint(BP.shoulder, bar, BP.upper, BP.fore, 1), ua = angleTo(BP.shoulder, el);
    return { upper: ua, fore: angleTo(el, bar) - ua, bar };
  }
  const norm = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const limb = (len, w, c) => `<path d="M0 0V${-len}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const turn = (cls, a, inner) => `<g class="${cls}" transform="rotate(${n(norm(a))})">${inner}</g>`;
  const head = (c) => `<circle cy="-31" r="16.5" fill="${c}"/><path d="M0 0V-28" stroke="${c}" stroke-width="14"/>`;

  const LIFTS = {
    squat: { D: 3.8, pose: squat, u: (t) => (t < 1.6 ? 1 - ease(span(t, 0.12, 1.6)) : t < 2.35 ? 0 : ease(span(t, 2.35, 3.8))), strain: (t) => ease(span(t, 0, 0.3)) - ease(span(t, 1.3, 1.6)) },
    bench: { D: 3.5, pose: bench, u: (t) => (t < 0.45 ? 0 : t < 1.6 ? ease(span(t, 0.45, 1.6)) : t < 1.85 ? 1 : 1 - ease(span(t, 1.85, 3.1))), strain: (t) => ease(span(t, 1.7, 2)) - ease(span(t, 2.8, 3.1)) },
    deadlift: { D: 3.8, pose: deadlift, u: (t) => (t < 0.6 ? 0 : t < 1.95 ? ease(span(t, 0.6, 1.95)) : t < 2.4 ? 1 : t < 3.15 ? 1 - span(t, 2.4, 3.15) ** 1.8 : 0.035 * abs(sin(PI * span(t, 3.15, 3.42)))), strain: (t) => ease(span(t, 0.4, 0.7)) - ease(span(t, 1.7, 1.95)) },
  };
  for (const [name, L] of Object.entries(LIFTS)) {
    const N = 48, S = `.g-${name}`;
    const part = (cls, f) => { kf(`${name}-${cls}`, (s) => `transform:${f(L.pose(L.u(s * L.D)), s * L.D)}`, N); play('lift', `${S} .g-${cls}`, `${name}-${cls}`, L.D, 1); };
    for (const k of Object.keys(L.pose(0))) if (k !== 'bar') part(k, (q) => R(norm(q[k])));
    part('bar', (q) => T(...q.bar));
    part('lid', (q, t) => `scaleY(${n((1 - 0.45 * L.strain(t)) * blinkAt(t, name === 'deadlift' ? 3.2 : 2.2))})`);
    part('look', (q, t) => T(0, clamp((L.u(t + 0.05) - L.u(t - 0.05)) * (name === 'deadlift' ? -24 : 24), -2.2, 2.2)));
  }
  function lift(kind, p) {
    const c = p.you, plateOn = (b) => at(b[0], b[1], plate(PR, p, { eye: 1.34 }), 'g-bar');
    const track = (d) => `<path d="${d}" fill="none" stroke="${CLAY}" stroke-width="4" stroke-linecap="round"/>`;
    const foot = `<path d="M-9 9V1A9 9 0 0 1 9 -3L24 2A7 7 0 0 1 29 9Z" fill="${c}"/>`;
    if (kind === 'bench') {
      const q = bench(0), knee = joint(BP.hip, BP.ankle, THIGH, SHIN, -1), ln = (a, b, w) => `<path d="M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
      return mv('g-bench', `<rect x="36" y="173" width="124" height="13" rx="6.5" fill="${p.bench}"/><path d="M58 180V${GROUND}M136 180V${GROUND}" stroke="${p.bench}" stroke-width="9"/>` +
        at(...BP.ankle, foot) + ln(BP.ankle, knee, 15) + ln(BP.hip, knee, 21) +
        `<path d="M${BP.shoulder[0] - 2} 172A13 13 0 0 1 76 150Q100 136 126 149L150 151A11 11 0 0 1 150 173Z" fill="${c}"/><circle cx="55" cy="156" r="16.5" fill="${c}"/><rect x="60" y="152" width="20" height="13" fill="${c}"/>` +
        at(...BP.shoulder, turn('g-upper', q.upper, limb(BP.upper, 13, p.arm) + at(0, -BP.upper, turn('g-fore', q.fore, limb(BP.fore, 11, p.arm))))) + track('M104 141Q91 122 90 93') + plateOn(q.bar));
    }
    const sq = kind === 'squat', q = sq ? squat(1) : deadlift(0), S = sq ? SQ : DL, top = sq ? squat(0).bar[1] : dlTop, low = sq ? squat(1).bar[1] : GROUND - PR, bx = q.bar[0];
    const armSq = `<path d="M0 0L-14 31L-9 6" fill="none" stroke="${p.arm}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
    const body = at(...S.ankle, foot + turn('g-shin', q.shin, limb(SHIN, 15, c) + at(0, -SHIN, turn('g-thigh', q.thigh, limb(THIGH, 21, c) + at(0, -THIGH, turn('g-torso', q.torso, `<path d="M0 -2V${-TORSO + 4}" stroke="${c}" stroke-width="26" stroke-linecap="round"/>` + at(0, -TORSO, turn('g-head', q.head, head(c)) + (sq ? armSq : turn('g-arm', q.arm, `<path d="M0 0V${DL.arm}" stroke="${p.arm}" stroke-width="12" stroke-linecap="round"/>`)))))))));
    return mv(`g-${kind}`, body + track(`M${n(bx)} ${n(top)}V${n(low)}`) + plateOn(q.bar));
  }

  // done, 0.95 s: set down, heavy. The thud makes Clip hop; Clip lands and snaps shut.
  {
    const D = 0.95, r = 79, hit = 0.19;
    const y = (t) => (t < hit ? -24 * (1 - (t / hit) ** 2) : -4.5 * max(0, sin(PI * span(t, hit, hit + 0.13))));
    const wob = (t) => rattle(span(t, hit, D), 2.6);
    kf('done-x', (s) => `transform:${T(rad(7 * wob(s * D)) * r, y(s * D))}`, 38);
    kf('done-turn', (s) => `transform:${R(7 * wob(s * D))}`, 38);
    kf('done-open', (s) => `opacity:${s * D < hit ? 1 : 0}`, 38);
    kf('done-arc', (s) => `opacity:${s * D < hit ? 0 : 1}`, 38);
    kf('done-hop', (s) => { const k = span(s * D, hit + 0.01, hit + 0.37); return `transform:${T(0, -30 * 4 * k * (1 - k))} ${R(-14 * sin(PI * k))}`; }, 38);
    kf('done-snap', (s) => { const t = s * D; return `transform:scaleX(${n(t < 0.56 ? 1 - 0.55 * ease(span(t, hit, 0.36)) : 0.45 + 0.55 * ease(span(t, 0.56, 0.61)) + 0.14 * rattle(span(t, 0.61, 0.9), 2))})`; }, 38);
    play('done', '.g-roll', 'done-x', D); play('done', '.g-main .g-turn', 'done-turn', D); play('done', '.g-open', 'done-open', D); play('done', '.g-arc', 'done-arc', D); play('done', '.g-hop', 'done-hop', D); play('done', '.g-snap', 'done-snap', D);
  }
  // dust from a landing at time `hit` in an animation of D seconds
  const dust = (state, D, hit, len, far) => {
    for (const d of [-1, 1]) for (const i of [0, 1, 2]) {
      const nm = `${state}-p${d < 0 ? 'l' : 'r'}${i}`;
      kf(nm, (s) => { const k = span(s * D, hit, hit + len * (1 - i * 0.12)), e = 1 - (1 - k) ** 2.4; return `opacity:${n(k <= 0 || k >= 1 ? 0 : 0.95 * (1 - k ** 2))};transform:${T(d * far * e * [1, 0.72, 0.4][i], -far * e * [0.1, 0.42, 0.62][i])} scale(${n(0.5 + 0.8 * e)})`; }, 38);
      play(state, `.g-p${d < 0 ? 'l' : 'r'}${i}`, nm, D, state === 'go');
    }
  };
  dust('done', 0.95, 0.19, 0.5, 34);

  // rest, 6 s: leans on Kettle; the two of them sway one breath long
  {
    const D = 6, r = 70;
    const phi = (t) => (1.6 * (1 - cos((2 * PI * t) / D))) / 2;
    kf('rest-x', (s) => `transform:${T(-rad(phi(s * D)) * r)}`, 24);
    kf('rest-turn', (s) => `transform:${R(9 - 4 * phi(s * D))}`, 24);
    kf('rest-kettle', (s) => `transform:${T(-26)} ${R(-phi(s * D) * 1.45)} ${T(26)}`, 24);
    kf('rest-klid', (s) => `transform:scaleY(${n(blinkAt(s * D, 1.2, 5.1))})`, 120);
    play('rest', '.g-main .g-roll', 'rest-x', D, 1); play('rest', '.g-main .g-turn', 'rest-turn', D, 1); play('rest', '.g-kettle', 'rest-kettle', D, 1); play('rest', '.g-kettle .g-lid', 'rest-klid', D, 1);
  }

  // go, 3.2 s: Chalk hops on top, the landing sets Bumper rocking, Chalk keeps its balance; then a quiet beat
  {
    const D = 3.2, r = 73, land = 0.62;
    const x = (t) => (t < land ? 0 : 17 * exp(-1.5 * (t - land)) * sin((2 * PI * (t - land)) / 0.85) * (1 - ease(span(t, 2.7, D))));
    const hop = (t) => { const k = span(t, 0.24, land); return -17 * 4 * k * (1 - k); };
    kf('go-x', (s) => `transform:${T(x(s * D))}`, 64);
    kf('go-turn', (s) => `transform:${R(deg(x(s * D) / r))}`, 64);
    kf('go-chalk', (s) => { const t = s * D, dx = x(t) * 0.45 - x(t - 0.12) * 0.75; return `transform:${T(dx, hop(t) + (r - sqrt(r * r - dx * dx)))} ${R(deg(dx / r) * 1.1)} scaleY(${n(1 - 0.12 * (ease(span(t, 0.05, 0.2)) - ease(span(t, 0.2, 0.28))) - 0.12 * (ease(span(t, land - 0.01, land + 0.05)) - ease(span(t, land + 0.05, land + 0.2))))})`; }, 64);
    kf('go-look', (s) => { const t = s * D; return `transform:${T(0, -6 * (ease(span(t, 0.2, 0.36)) - ease(span(t, 0.8, 1))))}`; }, 32);
    kf('go-lid', (s) => `transform:scaleY(${n(blinkAt(s * D, 0.66, 2.2))})`, 80);
    play('go', '.g-roll', 'go-x', D, 1); play('go', '.g-main .g-turn', 'go-turn', D, 1); play('go', '.g-chalk', 'go-chalk', D, 1); play('go', '.g-main .g-look', 'go-look', D, 1); play('go', '.g-main .g-lid', 'go-lid', D, 1);
    dust('go', D, land, 0.6, 26);
  }

  // best, 2.4 s: spins on its edge like a coin, black side, clay side, slows, rattles, stops dead on clay
  const BR = 86, BT = 24;
  let spin;
  {
    const D = 2.4, stop = 1.45;
    const th = (t) => (t < 0.18 ? -0.3 * ease(t / 0.18) : t < stop ? lerp(-0.3, 6 * PI, 1 - (1 - span(t, 0.18, stop)) ** 1.9) : 0.62 * rattle(span(t, stop, 2.3), 3.2));
    const lean = (t) => (t < stop ? 3.2 * sin(th(t) * 0.5) * ease(span(t, 0.2, 0.5)) : -5 * rattle(span(t, stop, 2.35), 2.6));
    spin = (nm, len, wait, N) => {
      const pts = Array.from({ length: N + 1 }, (_, i) => (wait + (D * i) / N) / len), F = (f) => (s) => f(clamp(s * len - wait, 0, D));
      const all = [...(wait ? [0] : []), ...pts, ...(pts[N] < 1 ? [1] : [])];
      const flat = (a, off) => { const c = cos(a); return `transform:${T(((off * sin(a) * BT) / 2) * (c >= 0 ? 1 : -1))} scaleX(${n(max(0.01, abs(c)))})`; };
      kf(`${nm}-lean`, F((t) => `transform:${R(lean(t))}`), all);
      kf(`${nm}-front`, F((t) => `opacity:${cos(th(t)) >= 0 ? 1 : 0};${flat(th(t), 1)}`), all);
      kf(`${nm}-back`, F((t) => `opacity:${cos(th(t)) < 0 ? 1 : 0};${flat(th(t), 1)}`), all);
      kf(`${nm}-far`, F((t) => flat(th(t), -1)), all);
      kf(`${nm}-wall`, F((t) => `transform:scaleX(${n(max(0.001, abs(sin(th(t)))))})`), all);
    };
    spin('best', D, 0, 96);
    kf('best-lid', (s) => `transform:scaleY(${n(0.35 + 0.65 * ease(span(s * D, stop, stop + 0.2)))})`, 48);
    play('best', '.g-lean', 'best-lean', D); for (const k of ['front', 'back', 'far', 'wall']) play('best', `.g-${k}`, `best-${k}`, D);
    play('best', '.g-front .g-lid', 'best-lid', D);
    dust('best', D, stop, 0.8, 46);
  }

  // hard, 5.5 s: sits against Kettle. Kettle tips away a little, tips back, bump; Bumper rocks against it and lies still
  {
    const D = 5.5, r = 72, hit = 2.85;
    const tip = (t) => -5 * (ease(span(t, 1.6, 2.4)) - span(t, 2.5, hit) ** 2);
    const phi = (t) => (t < hit ? 0 : 3 * exp(-1.7 * (t - hit)) * abs(sin((PI * (t - hit)) / 0.7)) * (1 - ease(span(t, 4.4, 4.95))));
    kf('hard-x', (s) => `transform:${T(rad(phi(s * D)) * r)}`, 110);
    kf('hard-turn', (s) => `transform:${R(-13 + phi(s * D))}`, 110);
    kf('hard-kettle', (s) => `transform:${T(-26)} ${R(tip(s * D))} ${T(26)}`, 110);
    kf('hard-look', (s) => { const t = s * D; const k = ease(span(t, 2.9, 3.2)) - ease(span(t, 4.3, 4.7)); return `transform:${T(-7 * k, 5 * k)}`; }, 55);
    kf('hard-lid', (s) => `transform:scaleY(${n(blinkAt(s * D, 0.8, 2.92, 4.5))})`, 110);
    kf('hard-klid', (s) => `transform:scaleY(${n(blinkAt(s * D, 1.5, 3.9))})`, 110);
    play('hard', '.g-main .g-roll', 'hard-x', D, 1); play('hard', '.g-main .g-turn', 'hard-turn', D, 1); play('hard', '.g-kettle', 'hard-kettle', D, 1); play('hard', '.g-main .g-look', 'hard-look', D, 1); play('hard', '.g-main .g-lid', 'hard-lid', D, 1); play('hard', '.g-kettle .g-lid', 'hard-klid', D, 1);
  }

  // off, 6.5 s: stacked away. Only foam is soft, so only Roller breathes; the iron on top rides along
  {
    const D = 6.5, b = (s) => (1 - cos(2 * PI * s)) / 2;
    kf('off-foam', (s) => `transform:scale(${n(1 - 0.012 * b(s))},${n(1 + 0.075 * b(s))})`, 24);
    kf('off-top', (s) => `transform:${T(0, -52 * 0.075 * b(s))}`, 24);
    play('off', '.g-foam', 'off-foam', D, 1); play('off', '.g-top', 'off-top', D, 1);
  }

  /** Bumper as a coin: black on one side, clay on the other, with a real edge between them. */
  const coin = (x, y, p, num) => at(x, y, mv('g-lean', at(0, -BR, mv('g-far', `<circle r="${BR}" fill="${SOFT}"/>`) + mv('g-wall', `<rect x="${-BT / 2}" y="${-BR}" width="${BT}" height="${BR * 2}" fill="${SOFT}"/>`) +
    `<g class="g-back" opacity="0">${plate(BR, p)}</g>` + mv('g-front', plate(BR, best, { num, kind: 'happy', eye: 1.12 })))));

  // ---------- extras ----------
  const svg = (cls, w, h, inner) => `<svg class="bd bd-gear is-${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="display:block;max-width:100%;height:auto" aria-hidden="true">${inner}</svg>`;

  // 1. the crew
  const CREW = [[76, 'Bumper', 'is the weight', () => at(0, -68, plate(68, light, { num: 25 }))], [188, 'Clip', 'locks in a set', () => clip(light)], [290, 'Chalk', 'calls you up', () => chalk(light)], [393, 'Kettle', 'minds the rest', () => kettle(light)], [522, 'Roller', 'has rest days', () => roller(light)]];
  const crew = svg('crew', 600, 206, CREW.map(([x, name, job, f], i) => at(x, 150, mv(`g-c${i}`, f()) + word(0, 26, 17, INK, name) + word(0, 46, 14, SOFT, job, 'middle', 450))).join(''));
  CREW.forEach((_, i) => { kf(`crew-${i}`, (s) => `transform:scaleY(${n(blinkAt(s * 6, 0.9 + i * 0.35, 4.4 + ((i * 2) % 5) * 0.22))})`, 120); play('crew', `.g-c${i} .g-lid`, `crew-${i}`, 6, 1); });

  // 2. the app's own loaded bar (sizes from src/components/LoadedBar.tsx), with somebody home
  const SIZES = { 25: [36, 168], 20: [36, 168], 15: [34, 146], 10: [32, 120], 5: [28, 92], 2.5: [30, 76], 1.25: [34, 64] };
  const load = [25, 25, 10, 1.25], HIT = [4.7, 5.25, 5.8, 6.35], BD = 9;
  function bar(isBest) {
    let x = 112;
    const eyeC = isBest ? WHITE : CLAY, plates = load.map((kg, i) => {
      const [w, h] = SIZES[kg], cx = x + w / 2; x += w + 4;
      return at(cx, 88, mv(`g-b${i}`, `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="${isBest ? CLAY : PALE}"/>` + word(0, kg < 3 ? 14 : 15, kg < 3 ? 13 : 15, eyeC, kg) + at(0, kg < 3 ? -10 : -13, face(isBest ? 'happy' : 'open', 6.6, 6, 13, eyeC))));
    }).join('');
    return `<g fill="${FAINT}"><rect y="83" width="100" height="10"/><rect x="94" y="69" width="14" height="38" rx="4"/><rect x="104" y="79" width="226" height="18" rx="4"/></g>${plates}`;
  }
  load.forEach((_, i) => {
    const go = HIT[i] - 0.34, nudge = (t) => (t < 0 ? 0 : -3.2 * exp(-9 * t) * cos(16 * t));
    kf(`bar-${i}`, (s) => { const t = s * BD; let x = 0; for (let j = i; j < load.length; j++) x += nudge(t - HIT[j]); if (t > 3.9 && t < HIT[i]) x = 80 * (1 - span(t, go, HIT[i]) ** 1.7); return `opacity:${n(t < 3.9 ? 1 - ease(span(t, 3.4, 3.8)) : ease(span(t, go, go + 0.14)))};transform:${T(x)}`; }, 180);
    kf(`barlid-${i}`, (s) => `transform:scaleY(${n(blinkAt(s * BD, 1.3 + i * 0.14, ...HIT.slice(i, i + 2).map((h) => h + 0.05)))})`, 150);
    play('bar', `.g-rec .g-b${i}`, `bar-${i}`, BD, 1); play('bar', `.g-rec .g-b${i} .g-lid`, `barlid-${i}`, BD, 1);
  });
  spin('turn', 7, 1.2, 80);
  for (const st of ['bar', 'moves']) for (const k of ['lean', 'front', 'back', 'far', 'wall']) play(st, `.g-${k}`, `turn-${k}`, 7, 1);
  const family = (() => { let x = 8; return Object.keys(SIZES).map(Number).sort((a, b) => b - a).map((kg) => { const rr = SIZES[kg][1] * 0.3, cx = x + rr; x += rr * 2 + 13; const k = rr / 94, tiny = kg < 5; return at(cx, 112 - rr, plate(rr, light, { eye: tiny ? 1.4 : 1.15 }) + word(0, rr + 20, 14, SOFT, kg)); }).join(''); })();
  const loaded = svg('bar', 600, 532, family + at(0, 160, mv('g-rec', bar(false)) + word(412, 84, 17, INK, 'Recorded', 'start') + word(412, 105, 14, SOFT, 'Each plate clacks into', 'start', 450) + word(412, 124, 14, SOFT, 'the one before it.', 'start', 450)) +
    at(0, 350, bar(true) + `<g transform="translate(328 172) scale(.72)">${coin(0, 0, light, 25)}</g>` + word(412, 84, 17, INK, 'New best', 'start') + word(412, 105, 14, SOFT, 'The bar turns clay, and the', 'start', 450) + word(412, 124, 14, SOFT, 'last plate turns to face you.', 'start', 450)));

  // 3. three moves. The last one is a true dropped coin: a tilted disc whose lean runs round faster and faster
  const ghost = { body: LINE, groove: WHITE, face: LINE, eye: WHITE };
  const CAM = rad(27), SR = 55, ST = 18;
  function lying(al, ph, prev) { // al: tilt, 0 flat .. 90 upright; ph: which way it leans
    const k = [cos(ph), 0, -sin(ph)], rot = (v) => { const c = cos(al), s2 = sin(al), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2], x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return v.map((q, i) => q * c + x[i] * s2 + k[i] * d * (1 - c)); };
    const scr = (v) => [v[0], -(v[1] * cos(CAM) - v[2] * sin(CAM))], A = scr(rot([1, 0, 0])), B = scr(rot([0, 0, -1])), N3 = scr(rot([0, 1, 0]));
    const m = sqrt(N3[0] ** 2 + N3[1] ** 2), sg = sqrt(max(0, 1 - m * m)), un = (v, w) => (w === undefined ? v : v + 2 * PI * Math.round((w - v) / (2 * PI)));
    const p = un(m < 1e-3 ? prev?.p ?? 0 : atan2(-N3[0], N3[1]), prev?.p), row = [A[0] * cos(p) + A[1] * sin(p), -B[0] * cos(p) - B[1] * sin(p)];
    return { y: -(SR * sin(al) + ST / 2) * cos(CAM), p, q: un(atan2(-row[1], row[0]), prev?.q), sg, len: ST * m };
  }
  const FLAT = lying(0, 0), SD = 6.4;
  const fall = (t) => { // t from the push
    const a = span(t, 0, 0.62), b = span(t, 0.62, 2.7);
    return a < 1 ? [lerp(90, 25, a ** 2.2), 1.1 * a ** 2] : [25 * (1 - b) ** 0.8, 1.1 + 2 * PI * 5.5 * (1 - (1 - b) ** 0.66)];
  };
  {
    const at0 = 2.5, pts = [0, 1.7 / SD, 2.0 / SD]; for (let i = 0; i <= 120; i++) pts.push((at0 + (2.75 * i) / 120) / SD); pts.push(1);
    let prev; const tab = new Map(pts.map((s) => { const t = s * SD, q = t < 1.71 || t > at0 + 2.7 ? [0, 0] : fall(t - at0); const L = t < 1.71 ? lying(0, 0) : (prev = lying(rad(q[0]), q[1], prev)); return [s, L]; }));
    kf('fall-pos', (s) => { const L = tab.get(s); return `transform:${T(0, L.y)} rotate(${n(L.p)}rad)`; }, pts);
    kf('fall-far', (s) => { const L = tab.get(s); return `transform:${T(0, -L.len / 2)} scaleY(${n(L.sg)})`; }, pts);
    kf('fall-wall', (s) => `transform:scaleY(${n(tab.get(s).len / ST)})`, pts);
    kf('fall-top', (s) => { const L = tab.get(s); return `transform:${T(0, L.len / 2)} scaleY(${n(L.sg)}) rotate(${n(L.q)}rad)`; }, pts);
    kf('fall-fade', (s) => `opacity:${n(s * SD < 1.9 ? 1 - span(s * SD, 1.4, 1.65) : span(s * SD, 2, 2.2))}`, [0, 1.4 / SD, 1.65 / SD, 2 / SD, 2.2 / SD, 1]);
    kf('fall-open', (s) => `opacity:${s * SD > 1.8 && s * SD < 5.1 ? 1 : 0}`, [0, 1.79 / SD, 1.81 / SD, 5.09 / SD, 5.11 / SD, 1]);
    kf('fall-shut', (s) => `opacity:${s * SD > 1.8 && s * SD < 5.1 ? 0 : 1}`, [0, 1.79 / SD, 1.81 / SD, 5.09 / SD, 5.11 / SD, 1]);
    for (const k of ['pos', 'far', 'wall', 'top', 'fade', 'open', 'shut']) play('moves', `.g-f${k}`, `fall-${k}`, SD, 1);
    // rolling in
    const rx = (t) => (t < 1.75 ? 0 : -92 * (1 - span(t, 2.3, 3.5) * (2 - span(t, 2.3, 3.5))) + (t > 3.3 ? 9 * exp(-1.6 * (t - 3.3)) * sin((2 * PI * (t - 3.3)) / 1) * ease(span(t, 3.3, 3.5)) * (1 - ease(span(t, 5.4, 6.2))) : 0));
    kf('in-x', (s) => `opacity:${n(s * SD < 1.9 ? 1 - span(s * SD, 1.4, 1.65) : span(s * SD, 1.95, 2.15))};transform:${T(rx(s * SD))}`, 128);
    kf('in-turn', (s) => `transform:${R(deg(rx(s * SD) / 48))}`, 128);
    play('moves', '.g-in', 'in-x', SD, 1); play('moves', '.g-in .g-turn', 'in-turn', SD, 1);
  }
  const disc3 = (L, top, edge, face3, live) => { const c = (k) => (live ? ` class="g-f${k}"` : '');
    return `<g${c('pos')} transform="translate(0 ${n(L.y)}) rotate(${n(deg(L.p))})"><g${c('far')} transform="translate(0 ${n(-L.len / 2)}) scale(1 ${n(L.sg)})"><circle r="${SR}" fill="${edge}"/></g><g${c('wall')} transform="scale(1 ${n(L.len / ST)})"><rect x="${-SR}" y="${-ST / 2}" width="${SR * 2}" height="${ST}" fill="${edge}"/></g><g${c('top')} transform="translate(0 ${n(L.len / 2)}) scale(1 ${n(L.sg)}) rotate(${n(deg(L.q))})">${plate(SR, top, { eyes: face3 })}</g></g>`; };
  const cap = (x, a, b) => word(x, 176, 17, INK, a) + word(x, 196, 14, SOFT, b, 'middle', 450);
  const gh = (x, a, sx = 1) => `<g transform="translate(${x} 102) scale(${sx} 1)">${`<g transform="rotate(${a})">${plate(48, ghost)}</g>`}</g>`;
  const upright = lying(rad(90), 0), tilted = lying(rad(52), 0.75);
  const moves = svg('moves', 600, 206, gh(50, -110) + gh(92, -60) + at(142, 102, mv('g-in', plate(48, light, { num: 25 }))) + cap(96, 'Rolls in', 'when you open the app') +
    `<g transform="translate(300 150) scale(.7)">${coin(0, 0, light, 25)}</g>` + cap(300, 'Spins', 'on a new best') +
    at(504, 124, disc3(upright, ghost, LINE) + disc3(tilted, ghost, FAINT) + mv('g-ffade', disc3(FLAT, light, SOFT, `<g class="g-fopen" opacity="0">${eyes('open', 14, 12.5, 25, WHITE)}</g>${mv('g-fshut', eyes('sleep', 14, 13, 25, WHITE))}`, true))) + cap(504, 'Rattles flat', 'when the session is done'));

  // ---------- draw ----------
  function draw(state, o = {}) {
    const p = o.dark ? dark : light, num = o.kg ?? 25;
    const main = (cx, r, inner) => `<g class="g-main">${mv('g-roll', at(cx, GROUND - r, inner))}</g>`;
    let s = '';
    if (state === 'lift') s = lift(LIFTS[o.lift] ? o.lift : 'squat', p);
    else if (state === 'done') s = puffs(p, 40, 88) + main(88, 79, plate(79, p, { num, eyes: `<g class="g-open" opacity="0">${eyes('open', 17.7, 16, 31, p.eye)}</g>${mv('g-arc', eyes('happy', 17.7, 17, 31, p.eye))}` })) + at(200, GROUND, mv('g-hop', clip(p, 'happy')));
    else if (state === 'rest') { const v = clamp(o.progress ?? 0.5); s = main(84, 70, plate(70, p, { progress: v, tilt: 9, kind: v > 0.9 ? 'soft' : 'sleep' })) + at(188, GROUND, mv('g-kettle', kettle(p))); }
    else if (state === 'go') s = puffs(p, 26) + main(120, 73, plate(73, p, { num, kind: 'wide' }) + at(0, -72, mv('g-chalk', chalk(p, 'wide'))));
    else if (state === 'best') s = puffs(p, 44) + `<g transform="translate(120 ${GROUND}) scale(${n(94 / BR)})">${coin(0, 0, p, num)}</g>`;
    else if (state === 'hard') s = main(159, 72, plate(72, p, { num, tilt: -13, kind: 'soft' })) + at(51, GROUND, mv('g-kettle', kettle(p)));
    else if (state === 'off') s = at(120, GROUND, mv('g-foam', roller(p, 'sleep', 84)) + at(0, -51.5, mv('g-top', slab(200, 50, p.body, num, p.num) + at(0, -23, eyes('sleep', 20, 18, 30, p.eye)) + at(0, -49.5, kettle(p, 'sleep')))));
    else s = main(120, 94, plate(94, p, { num }));
    return `<svg class="bd bd-gear is-${state}" viewBox="0 0 240 240" aria-hidden="true">${s}</svg>`;
  }

  // ---------- mini: 32 box, redrawn with fewer and bigger parts ----------
  function mini(state) {
    const e = (kind, w = 3.6, h = 7.6, g = 3.9, c = WHITE) => mv('g-lid', eyes(kind, g, w, h, c));
    let s;
    if (state === 'off') s = `<rect x="4.5" y="21" width="23" height="9.5" rx="3.4" fill="${FAINT}"/><rect x="1.5" y="10" width="29" height="11" rx="3.6" fill="${INK}"/>` + at(16, 15.8, eyes('sleep', 4.4, 4.4, 6, WHITE));
    else if (state === 'best') s = at(16, 16, `<circle r="14.5" fill="${CLAY}"/><circle r="11" fill="${PALE}"/><circle r="9.2" fill="${INK}"/>` + e('happy', 4, 7, 3.7));
    else if (state === 'rest') s = at(16, 16, `<circle r="14.5" fill="${INK}"/><circle r="11.6" fill="none" stroke="${INK2}" stroke-width="2.2"/><path d="M0 -11.6A11.6 11.6 0 0 1 0 11.6" fill="none" stroke="${PALE}" stroke-width="2.2" stroke-linecap="round"/>` + e('sleep', 4.2, 6, 3.8));
    else if (state === 'go') s = at(16, 19.5, `<circle r="11" fill="${INK}"/>` + e('open', 3.4, 7.4, 3.6)) + `<rect x="11" y="1" width="10" height="7" rx="2" fill="${CLAY}"/>`;
    else s = at(16, 16, `<circle r="14.5" fill="${INK}"/><circle r="11" fill="none" stroke="${INK2}" stroke-width="1.6"/>` + e('open'));
    return `<svg class="bd bd-gear is-${state}" viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`;
  }

  rule(' .g-ring', 'transition:stroke-dasharray .6s linear');
  css += '@media (prefers-reduced-motion:reduce){.bd-gear,.bd-gear *{animation:none!important;transition:none!important}}\n';

  (window.BUDDIES ??= {}).gear = {
    id: 'gear', name: 'Bumper',
    idea: 'The gym itself is alive: a heavy black plate with the logo\'s eyes, and four small pieces of gear that each do one job.',
    grows: 'The weight you load is drawn as a row of these plates, and a new best is the only thing that turns Bumper clay.',
    good: 'It moves like the thing it is, so it feels like your gym and not like a cartoon stuck on top.',
    bad: 'A plate has no arms, so a pale figure has to show the lift, and that picture only works when it is drawn large.',
    css, draw, mini,
    notes: { idle: 'Rolls a hand\'s width to look around, rocks back, lies still.', lift: 'Rides the bar. You are the pale figure behind it.', done: 'Set down with a thud. Clip hops and snaps shut.', rest: 'Leans on Kettle. The rim fills while you rest.', go: 'Chalk hops on top. You are up.', best: 'Spins like a coin and lands on its clay side.', hard: 'Kettle gives it a nudge and stays close.', off: 'Asleep on Roller, with Kettle on top.' },
    extras: [
      { title: 'The crew', note: 'Bumper leads. The other four come out only for their own moment, so there is never a crowd on screen.', html: crew },
      { title: 'Your loaded bar becomes a row of characters', note: 'Same sizes and colours as the bar in the app today. The plates only get eyes, and on a new best Bumper is the last one on.', html: loaded },
      { title: 'It moves like iron', note: 'Three moves cover the whole app. Each one ends in a dead stop, the way a plate does.', html: moves },
    ],
  };
})();
