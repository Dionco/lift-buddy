// Echo: you now (black) and your last session (pale clay), side by side.
// At home on an edge both are just the logo’s dome: how high they rise, how far apart they are
// and how they lean says everything. Only in `lift` do they climb out and show a body; those
// poses are solved with two-bone IK and written out as CSS keyframes once, so no limb ever
// changes length and the bar stays over mid-foot.
(() => {
  const ID = 'echo', K = 'bd-echo';
  const C = { ink: '#191917', ink2: '#3B3A36', soft: '#64625C', faint: '#BDBBB5', box: '#F1F0ED', line: '#DFDDD7', clay: '#A3423A', pale: '#F2DEDA', white: '#FFFFFF' };
  const G = 216;

  // ── Small helpers ──────────────────────────────────────────────────
  const n1 = (n) => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? 0 : v; };
  const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI, mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;
  const at = (x, y, a = 0) => `translate(${n1(x)} ${n1(y)})${a ? ` rotate(${n1(a)})` : ''}`;
  const g = (cls, tr, inner, more = '') => `<g${cls ? ` class="${cls.split(' ').map((c) => `${K}-${c}`).join(' ')}"` : ''}${tr ? ` transform="${tr}"` : ''}${more}>${inner}</g>`;
  const box = (x, y, w, h, r, c, more = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"${r ? ` rx="${n1(r)}"` : ''} fill="${c}"${more}/>`;
  /** The logo’s dome: a half circle on straight sides, lower edge at y = b. */
  const domeD = (w, h, b = 0, q = 6) => { const r = w / 2, t = b - h; return `M${n1(-r)} ${n1(t + r)}a${n1(r)} ${n1(r)} 0 0 1 ${n1(w)} 0V${n1(b - q)}a${q} ${q} 0 0 1 ${-q} ${q}H${n1(-r + q)}a${q} ${q} 0 0 1 ${-q} ${-q}z`; };

  const look = (who, dark) => who === 'now'
    ? { body: dark ? C.white : C.ink, eye: dark ? C.ink : C.white, disc: C.clay, hub: C.pale }
    : who === 'empty' ? { body: 'none', eye: null }
    : { body: C.pale, eye: C.ink, disc: C.pale, hub: C.clay };

  /** The logo’s two pills. mood: open, soft (half), shut (lying pills), glad (arches). k = 1 fits a dome 112 wide. */
  function eyes(color, { dx = 0, dy = 0, mood = 'open', gap = 35, k = 1 } = {}) {
    if (!color) return '';
    const w = 17, h = { open: 30, soft: 24, shut: 7.5, glad: 0 }[mood], wide = mood === 'shut' ? 21 : w;
    const one = (x) => mood === 'glad'
      ? `<path d="M${n1((x - 10) * k)} ${n1(5 * k)}a${n1(10 * k)} ${n1(10 * k)} 0 0 1 ${n1(20 * k)} 0" fill="none" stroke="${color}" stroke-width="${n1(8 * k)}" stroke-linecap="round"/>`
      : box((x - wide / 2) * k, (-h / 2) * k, wide * k, h * k, (Math.min(wide, h) / 2) * k, color);
    return g('', at(dx, dy), g('look', '', g('blink', '', one(-gap / 2) + one(gap / 2))));
  }

  // ── At home: domes behind an edge ──────────────────────────────────
  /** x = middle on the edge, h = how far it rises, lean in degrees around the edge. */
  function bust(who, dark, { x, w = 106, h = 104, lean = 0, eye = {} }) {
    const c = look(who, dark), k = w / 112;
    // The lean sits on the shape itself, inside the moving groups: their layers stay upright and the edges smooth.
    const tilt = lean ? ` transform="${at(0, 0, lean)}"` : '';
    return g(who === 'now' ? 'now' : 'then', at(x, G), g('move', '', g('sway', '',
      (c.eye ? `<path${tilt} d="${domeD(w, h + 60, 60, 0)}" fill="${c.body}"/>` : `<path d="${domeD(w - 5, h + 57, 60, 0)}" fill="none" stroke="${C.faint}" stroke-width="5" stroke-dasharray="1 13.2" stroke-linecap="round"/>`)
      + `<g${tilt}>${eyes(c.eye, { k, ...eye, dy: -h + 51.5 * k + (eye.dy ?? 0) })}</g>`)));
  }
  /** Everything below the edge is hidden, so leaning and sinking always end exactly on the line. */
  const edge = (uid, inner) => `<clipPath id="${K}-edge-${uid}"><path d="M-60-60H300V${G}H-60z"/></clipPath><g clip-path="url(#${K}-edge-${uid})">${inner}</g>`;
  /** The logo’s barbell. */
  function barbell(cx, cy, w, h, c, { t = 13, pw = 27, r = 9, end = 11 } = {}) {
    const x = cx - w / 2;
    return box(x, cy - t / 2, w, t, 5, c) + box(x + end, cy - h / 2, pw, h, r, c) + box(x + w - end - pw, cy - h / 2, pw, h, r, c);
  }

  /** The mark itself: dome over a clay bar, plates on the edge. */
  function logo(dark, x, s, { eye = {}, ring = false } = {}) {
    const c = look('now', dark);
    return g('now', `translate(${n1(x)} ${G}) scale(${s})`, g('move', '', g('sway', '', `<path transform="translate(0 -80)" d="${domeD(112, 79)}" fill="${c.body}"${ring ? ` stroke="${C.ink}" stroke-width="12" paint-order="stroke"` : ''}/>` + eyes(c.eye, { ...eye, dy: -107.5 + (eye.dy ?? 0) })) + g('bar', '', barbell(0, -55, 228, 110, C.clay, { t: 22, pw: 38, r: 13, end: 12 }))));
  }

  // ── In a lift: head plus a pictogram body, small head, long bones ──────
  const BONE = 31, ARM = 26, ANK = G - 11, HW = 72, HH = 51, NECK = 52, SW = 33, LW = 22, AW = 14, SHY = 37, R = 22;
  const HIP = ANK - 2 * BONE + 1, MF = 5; // MF: mid-foot, measured from the ankle
  const bone = (w, c, len = BONE) => box(-w / 2, -w / 2, w, len + w, w / 2, c);
  function joint(a, b, side, l) {
    const dx = b.x - a.x, dy = b.y - a.y, d0 = Math.hypot(dx, dy) || 0.01, d = Math.min(d0, 2 * l - 0.01), h = Math.sqrt(l * l - (d * d) / 4);
    return { x: a.x + (dx / d0) * (d / 2) - (dy / d0) * h * side, y: a.y + (dy / d0) * (d / 2) + (dx / d0) * h * side };
  }
  const turn = (a, b) => deg(Math.atan2(-(b.x - a.x), b.y - a.y)); // rotation that points a downward bone at b
  const along = (p, a, l, side = 0) => ({ x: p.x + Math.sin(rad(a)) * l + Math.cos(rad(a)) * side, y: p.y - Math.cos(rad(a)) * l + Math.sin(rad(a)) * side });
  const two = (a, b, side, l) => { const j = joint(a, b, side, l); return [{ ...a, a: turn(a, j) }, { ...j, a: turn(j, b) }]; };

  /** Back squat, s = 0 standing … 1 hip crease below the knee. The back angle is what keeps the bar over mid-foot. */
  function squat(s) {
    const ankle = { x: 0, y: ANK }, shin = mix(7, 35, s), th = mix(5, -98, s);
    const knee = along(ankle, shin, BONE), hip = along(knee, th, BONE);
    let a = 0; for (let i = 0; i < 60; i++) a += (MF - along(hip, a, SHY, -10).x) * 0.8;
    return { shin: { ...ankle, a: shin + 180 }, thigh: { ...knee, a: th + 180 }, body: { ...hip, a }, head: { ...along(hip, a, NECK, 4), a: a * 0.22 }, bar: along(hip, a, SHY, -10) };
  }
  /** Deadlift, s = 1 bar on the floor … 0 locked out. Straight arms, vertical bar path, legs first and then the back. */
  function pull(s) {
    const up = 1 - s, ankle = { x: 0, y: ANK }, bar = { x: MF + 3, y: mix(G - R, HIP - SHY + 2 * ARM - 1, up) };
    const a = mix(61, 1, up < 0.45 ? up * 0.62 : 0.279 + ((up - 0.45) / 0.55) * 0.721);
    const shoulder = { x: bar.x + mix(3, -5, up), y: 0 };
    shoulder.y = bar.y - Math.sqrt((2 * ARM) ** 2 - (bar.x - shoulder.x) ** 2);
    const hip = { x: shoulder.x - Math.sin(rad(a)) * SHY, y: shoulder.y + Math.cos(rad(a)) * SHY };
    const [shin, thigh] = two(ankle, hip, 1, BONE);
    return { shin, thigh, body: { ...hip, a }, head: { ...along(hip, a, NECK, 4), a: a * 0.22 }, arm: { ...shoulder, a: turn(shoulder, bar) }, bar };
  }
  /** Bench, s = 0 bar over the shoulders … 1 on the lower chest. Lying with the head to the left. */
  const PAD = 180, AXIS = PAD - SW / 2, SHO = { x: 146, y: AXIS };
  function press(s) {
    const bar = { x: SHO.x + mix(0, 16, s), y: mix(AXIS - 2 * ARM + 0.5, AXIS - SW / 2 - 2, s) };
    const [upper, fore] = two(SHO, bar, 1, ARM);
    return { upper, fore, bar };
  }

  // ── Keyframes from the solver ──────────────────────────────────────
  const LOOP = 3.6, LEAD = 0.18;
  /** One rep over the loop: starts low, drives up, stands and breathes, comes down slower. */
  const depth = (t0) => { const t = ((t0 % 1) + 1) % 1; return t < 0.04 ? 1 : t < 0.32 ? 1 - ease((t - 0.04) / 0.28) : t < 0.56 ? 0 : t < 0.96 ? ease((t - 0.56) / 0.4) : 1; };
  const TIMES = [0, 0.04, 0.07, 0.1, 0.13, 0.16, 0.19, 0.22, 0.25, 0.28, 0.32, 0.56, 0.61, 0.66, 0.7, 0.74, 0.78, 0.82, 0.86, 0.91, 0.96, 1];
  const sheet = [], rules = [];
  const tf = ({ x = 0, y = 0, a = 0 }) => `translate(${n1(x)}px,${n1(y)}px) rotate(${n1(a)}deg)`;
  const frames = (name, times, fn) => sheet.push(`@keyframes ${K}-${name}{${times.map((t) => `${n1(t * 100)}%{transform:${tf(fn(t))}}`).join('')}}`);
  for (const [key, solve] of [['sq', squat], ['dl', pull], ['bp', press]])
    for (const part of Object.keys(solve(0))) {
      frames(`${key}-${part}`, TIMES, (t) => solve(depth(t))[part]);
      rules.push(`.${K} .${K}-${key}-${part}{animation-name:${K}-${key}-${part}}`);
    }
  // Both face left, Echo in front: you keep an eye on it, down when it is lower, up when it is higher.
  const L = Array.from({ length: 17 }, (_, i) => i / 16);
  frames('watch-now', L, (t) => ({ y: 6 * (depth(t + LEAD) - depth(t)) }));

  // ── Side view figures ──────────────────────────────────────────────
  const p3 = (p) => at(p.x, p.y, p.a);
  const gapC = (dark) => (dark ? C.ink : `var(--bd-gap,${C.white})`);
  const disc = (who, dark, r = R, ring = 3) => { const c = look(who, dark); return `<circle r="${r + ring}" style="fill:${gapC(dark)}"/><circle r="${r}" fill="${c.disc}"/><circle r="5" fill="${c.hub}"/>`; };
  /** The near arm over the plate: joined to the body, cut free from the plate by a gap, bar end on top of the hand. */
  const grip = (who, dark, len) => { const c = look(who, dark), h = AW / 2 + 3, y = R + 1; return `<path d="M${-h} ${len - y}H${h}V${len}a${h} ${h} 0 0 1 ${-2 * h} 0z" style="fill:${gapC(dark)}"/>` + bone(AW, c.body, len) + `<circle cy="${len}" r="4" fill="${c.hub}"/>`; };
  const foot = (c) => box(-12, G - 15, 38, 15, 7.5, c);
  const torsoSide = (c) => box(-SW / 2, 5 - NECK, SW, NECK + 6, 15, c);
  const face = (c, e) => eyes(c.eye, { k: HW / 112, dx: 14, gap: 32, ...e, dy: -HH + 51.5 * (HW / 112) - 3 + (e.dy ?? 0) });
  const sideHead = (who, dark, cls, p, e = {}) => { const c = look(who, dark); return g(cls, p3(p), `<path transform="translate(4 0)" d="${domeD(HW, HH)}" fill="${c.body}"/>` + face(c, e)); };

  function squatter(who, dark, s) {
    const c = look(who, dark).body, p = squat(s);
    return foot(c) + g('a sq-shin', p3(p.shin), bone(LW, c)) + g('a sq-thigh', p3(p.thigh), bone(LW, c)) + g('a sq-body', p3(p.body), torsoSide(c))
      + sideHead(who, dark, 'a sq-head', p.head) + g('a sq-bar', p3(p.bar), disc(who, dark))
      + g('a sq-body', p3(p.body), g('', at(-10 - ARM * Math.sin(rad(10)), -SHY + ARM * Math.cos(rad(10)), -170), grip(who, dark, ARM)));
  }
  function puller(who, dark, s, r = R) {
    const c = look(who, dark).body, p = pull(s);
    return foot(c) + g('a dl-shin', p3(p.shin), bone(LW, c)) + g('a dl-thigh', p3(p.thigh), bone(LW, c)) + g('a dl-body', p3(p.body), torsoSide(c))
      + sideHead(who, dark, 'a dl-head', p.head) + g('a dl-bar', p3(p.bar), disc(who, dark, r)) + g('a dl-arm', p3(p.arm), grip(who, dark, 2 * ARM));
  }
  function benchScene(dark) {
    const n = look('now', dark), e = look('then', dark), wood = dark ? C.ink2 : C.faint, p = press(1);
    const sh = { x: 64, y: HIP - SHY + 1 }, [u, f] = two(sh, { x: 113, y: 113 }, 1, ARM); // Echo spots: hands wait beside the bar
    const [th, shn] = two({ x: SHO.x + SHY, y: AXIS }, { x: 211, y: ANK }, -1, BONE);
    return g('then', '', box(58 - LW / 2, HIP - 6, LW, G - HIP + 6, 8, e.body) + g('', at(58, 0), foot(e.body))
        + g('spot', '', g('', at(58, HIP, 5), torsoSide(e.body)) + sideHead('then', dark, 'nod', { x: 63, y: HIP - NECK, a: 9 }, { dx: 17, dy: 3 }) + g('', p3(u), bone(AW, e.body, ARM)) + g('', p3(f), bone(AW, e.body, ARM))))
      + box(86, PAD, 112, 12, 6, wood) + box(104, PAD + 6, 9, G - PAD - 6, 0, wood) + box(170, PAD + 6, 9, G - PAD - 6, 0, wood)
      + g('now', '', g('', at(211, 0), foot(n.body)) + g('', p3(th), bone(LW, n.body)) + g('', p3(shn), bone(LW, n.body))
        + g('', at(SHO.x + SHY, AXIS, -90), torsoSide(n.body)) + g('', at(SHO.x + SHY - NECK, PAD - HW / 2, -90), `<path d="${domeD(HW, HH)}" fill="${n.body}"/>` + face(n, { dx: 12 }))
        + g('a bp-upper', p3(p.upper), bone(AW, n.body, ARM)) + g('a bp-fore', p3(p.fore), bone(AW, n.body, ARM)) + g('a bp-bar', p3(p.bar), disc('now', dark)));
  }

  const svg = (state, inner, cls = '', vb = '0 0 240 240') => `<svg class="bd ${K} is-${state}${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

  // ── States ─────────────────────────────────────────────────────────
  const zoom = (inner, k = 1.1, cx = 120) => g('', `translate(120 ${G}) scale(${k}) translate(${-cx} ${-G})`, inner);
  const scenes = {
    idle: (d) => bust('then', d, { x: 64, w: 108, h: 98, eye: { dx: 6 } }) + bust('now', d, { x: 176, w: 108, h: 98, eye: { dx: -2 } }),
    lift: (d, o) => o.lift === 'bench' ? zoom(benchScene(d), 1.04, 130) : o.lift === 'deadlift' ? g('then', 'translate(72 0) scale(-1 1)', puller('then', d, 0)) + g('now', 'translate(182 0) scale(-1 1)', puller('now', d, 1))
      : g('then', 'translate(71 0) scale(-1 1)', squatter('then', d, 0)) + g('now', 'translate(184 0) scale(-1 1)', squatter('now', d, 1)),
    done: (d) => bust('then', d, { x: 58, h: 122, lean: 10, eye: { dx: 8, mood: 'glad' } }) + bust('now', d, { x: 182, h: 122, lean: -10, eye: { dx: -8, mood: 'glad' } }),
    // The rest itself is the pose: they start slumped together and straighten as it passes.
    rest: (d, { progress = 0.6 }) => {
      const p = Math.min(1, Math.max(0, +progress || 0)), e = p >= 0.92 ? {} : { mood: 'shut', dy: 6 }, lean = mix(18, 13, p), h = mix(74, 92, p);
      return bust('then', d, { x: 62, h, lean, eye: { dx: 4, ...e } }) + bust('now', d, { x: 172, h: h - 6, lean: -lean, eye: { dx: -4, ...e } });
    },
    go: (d) => bust('then', d, { x: 45, w: 78, h: 96, lean: -7, eye: { dx: -3 } }) + logo(d, 150, 0.76),
    // Both exactly the same size: a missed lift never makes you the smaller one.
    hard: (d) => bust('then', d, { x: 62, w: 108, h: 122, lean: 10, eye: { dx: 1, dy: 2, mood: 'soft' } }) + bust('now', d, { x: 171, w: 108, h: 122, eye: { dx: -7, mood: 'soft' } })
      + g('', at(60, 205), g('arm', '', box(0, -11, 168, 40, 11, C.pale) + box(150, -54, 23, 84, 11.5, C.pale, ' transform="rotate(-10 161 0)"'))),
    off: (d) => bust('then', d, { x: 68, w: 98, h: 124, lean: 6, eye: { mood: 'shut', dy: -2 } }) + bust('now', d, { x: 172, w: 98, h: 124, lean: -6, eye: { mood: 'shut', dy: -2 } })
      + g('quilt', '', box(10, 154, 220, 90, 24, d ? C.soft : C.line) + box(10, 174, 220, 6, 0, d ? C.faint : C.white)),
    // Two heads: Echo tall behind your shoulder, you in front as the logo. On black a gap keeps the white dome off the pale one.
    best: (d) => g('big', '', bust('then', d, { x: 75, w: 134, h: 206, lean: 5, eye: { mood: 'glad', k: 1.15, dx: -6, dy: -17 } }))
      + g('small', 'translate(0 130)', bust('then', d, { x: 64, w: 108, h: 98, eye: { dx: 6 } }))
      + logo(d, 141, 0.8, { ring: d }),
  };
  function draw(state, opts = {}) {
    const st = scenes[state] ? state : 'idle', inner = scenes[st](!!opts.dark, { lift: 'squat', ...opts });
    return svg(st, st === 'lift' ? inner : edge(opts.uid ?? 'x', inner), st === 'lift' ? ` is-${opts.lift ?? 'squat'}` : '');
  }

  // ── Mini, redrawn on a 32 grid ─────────────────────────────────────
  function mini(state) {
    const E = 28, now = look('now'), then = look('then');
    const d = (c, x, w, h, { y = E, skew = 0, mood = 'open', dx = 0, ey = 6.2, gap = 4.9, ew = 2.4, eh = 4.6 } = {}) => {
      const eye = (ex) => mood === 'shut' ? box(ex - 1.6, -0.7, 3.2, 1.5, 0.75, c.eye) : box(ex - ew / 2, -eh / 2, ew, eh, ew / 2, c.eye);
      return `<g transform="translate(${x} ${y})${skew ? ` skewX(${skew})` : ''}"><path d="${domeD(w, h, 0, y === E ? 0.6 : 1)}" fill="${c.body}"/><g transform="translate(${dx} ${n1(ey - h)})">${eye(-gap / 2)}${eye(gap / 2)}</g></g>`;
    };
    const bar = (x, w, h, y = E - h / 2, pw = 3.6, t = 2.4) => box(x, y - t / 2, w, t, 1, C.clay) + box(x + 1.2, y - h / 2, pw, h, 1.4, C.clay) + box(x + w - 1.2 - pw, y - h / 2, pw, h, 1.4, C.clay);
    const m = {
      idle: () => d(then, 8.2, 14.8, 14.5, { dx: 0.8 }) + d(now, 23.8, 14.8, 14.5, { dx: -0.3 }),
      rest: () => d(then, 8.2, 15.4, 11, { skew: -14, mood: 'shut' }) + d(now, 23.4, 15.4, 10.4, { skew: 14, mood: 'shut' }),
      go: () => d(then, 6.4, 11.4, 14, { dx: -0.6, gap: 4, ew: 2, eh: 3.8, ey: 5 }) + d(now, 20.6, 13, 9.4, { y: 18.4, gap: 4.2, ew: 2.1, eh: 3.7, ey: 5.8 }) + bar(9.8, 21.6, 12.6),
      best: () => `<path transform="translate(10.4 ${E}) skewX(-3)" d="${domeD(19, 26.5, 0, 1)}" fill="${C.pale}"/>` + [-2.9, 2.9].map((x) => `<path d="M${n1(10.4 + x - 1.4)} 9.2a1.4 1.4 0 0 1 2.8 0" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"/>`).join('')
        + d(now, 19.4, 13, 9.4, { y: 18.6, gap: 4.2, ew: 2.1, eh: 3.7, ey: 5.8 }) + bar(7.6, 23.6, 12.8, E - 6.4, 3.9),
      off: () => d(then, 9, 13.8, 17, { mood: 'shut', skew: -4, ey: 5.4 }) + d(now, 23, 13.8, 17, { mood: 'shut', skew: 4, ey: 5.4 }) + `<path d="M1 21.6a2.6 2.6 0 0 1 2.6-2.6H28.4a2.6 2.6 0 0 1 2.6 2.6V${E}H1z" fill="${C.line}"/>` + box(1, 21.6, 30, 1, 0, C.white),
    };
    return svg(m[state] ? state : 'idle', (m[state] ?? m.idle)(), ' is-mini', '0 0 32 32');
  }

  // ── Extras ─────────────────────────────────────────────────────────
  const small = (uid, inner, px = 184) => svg('extra', edge(uid, inner), '', '0 64 240 156').replace('<svg', `<svg width="${px}" height="${n1((px * 156) / 240)}" style="margin:0 auto"`);
  const card = (pic, line, sub) => `<div style="flex:1 1 0;min-width:0;text-align:center">${pic}<div style="background:${C.ink};height:8px;border-radius:9px;margin:-3px 0 12px"></div><b style="color:${C.ink}">${line}</b><br>${sub}</div>`;
  const row = (cards, max = 600) => `<div style="display:flex;gap:18px;max-width:${max}px;box-sizing:border-box;padding:18px 16px 16px;border-radius:16px;background:${C.white};font-size:13px;line-height:1.35;color:${C.soft}">${cards.join('')}</div>`;
  const pair = (a, b) => bust('then', false, { x: 64, w: 108, h: 98, ...a }) + bust('now', false, { x: 176, w: 108, h: 98, ...b });

  /** A loaded bar with a dome over it. Plates in kg per side, heaviest first, as platesPerSide() returns them. */
  function loaded(who, cx, plates) {
    const c = look(who, false), SIZE = { 25: [16, 108], 20: [16, 108], 15: [14, 92], 10: [13, 78], 5: [11, 60], 2.5: [9, 46], 1.25: [8, 36] };
    const cy = 142; let x = 47, out = box(cx - 128, cy - 6, 256, 12, 5, c.disc);
    for (const p of plates) { const [w, h] = SIZE[p]; out += box(cx + x, cy - h / 2, w, h, 4.5, c.disc) + box(cx - x - w, cy - h / 2, w, h, 4.5, c.disc); x += w + 3; }
    return out + `<g transform="translate(${cx} ${cy - 11})"><path d="${domeD(86, 61)}" fill="${c.body}"/>${eyes(c.eye, { k: 86 / 112, dy: -61 + 39 + (who === 'now' ? 0 : 0), dx: who === 'now' ? -6 : 6 })}</g>`;
  }
  const label = (x, a, b, color) => `<text x="${x}" y="224" text-anchor="middle" font-size="16" font-family="inherit" fill="${C.soft}">${a} <tspan font-weight="700" fill="${color}">${b}</tspan></text>`;
  const bars = `<svg class="bd ${K} is-bars" viewBox="0 52 560 186" width="600" height="199" style="background:${C.white};border-radius:16px" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${loaded('then', 138, [25, 25, 10])}${loaded('now', 422, [25, 25, 10, 2.5])}${label(138, 'Last time', '140 kg × 3', C.ink)}${label(422, 'Today', '145 kg × 3', C.ink)}</svg>`;

  const extras = [
    { title: 'More, the same, less', note: 'Height is the only comparison, and it only ever goes up. On a lighter day nobody shrinks: Echo moves closer and that is all.',
      html: row([
        card(small('ex-more', pair({ x: 58, h: 86, lean: -4, eye: { dx: 9, dy: -5 } }, { x: 174, w: 114, h: 142, eye: { dx: -9, dy: 5 } })), '5 kg more than last time', 'You rise. Echo looks up and makes room.'),
        card(small('ex-same', pair({ h: 112, eye: { dx: 11 } }, { h: 112, eye: { dx: -11 } })), 'About the same as last time', 'Level. They look each other in the eye.'),
        card(small('ex-less', pair({ x: 76, h: 98, lean: 11, eye: { dx: 4, mood: 'shut', dy: 5 } }, { x: 172, h: 98, eye: { dx: -4 } })), '4 kg less than last time', 'No comparison. Echo leans on you.'),
      ]) },
    { title: 'Two bars: last time and today', note: 'The real plates of both sets. Pale clay is recorded, solid clay is now; the one small plate at the end is what you added.', html: bars },
    { title: 'The first time, and after a long break', note: 'With no last time there is an empty place, not an empty stare. Finish the lift once and someone stands there. After a break Echo is exactly where you left it, and says nothing about the time.',
      html: row([
        card(small('ex-first', bust('empty', false, { x: 64, w: 108, h: 98 }) + bust('now', false, { x: 176, w: 108, h: 98, eye: { dx: -12 } })), 'First time', 'A place is kept free.'),
        card(small('ex-second', bust('empty', false, { x: 64, w: 108, h: 98 }) + g('arrive', '', bust('then', false, { x: 64, w: 108, h: 98, eye: { dx: 11 } })) + bust('now', false, { x: 176, w: 108, h: 98, eye: { dx: -11 } })), 'Session done', 'Today becomes Echo.'),
        card(small('ex-back', pair({ eye: { dx: 6 } }, { eye: { dx: -2 } })), 'After 2 days, or 40', 'The same place, the same weight.'),
      ]) },
  ];

  // ── Motion ─────────────────────────────────────────────────────────
  const on = (st, sel, anim) => `.${K}.is-${st} ${sel.split(' ').map((c) => `.${K}-${c}`).join(' ')}{animation:${K}-${anim}}`;
  const kf = (name, body) => `@keyframes ${K}-${name}{${body}}`;
  const CSS = `
.${K}{display:block;overflow:visible}
.${K} g{transform-box:view-box;transform-origin:0 0}
.${K} .${K}-blink{transform-box:fill-box;transform-origin:50% 50%}
.${K} .${K}-a{animation-duration:${LOOP}s;animation-timing-function:linear;animation-iteration-count:infinite}
.${K} .${K}-then .${K}-a{animation-delay:-${LOOP * LEAD}s}
${rules.join('\n')}
${sheet.join('\n')}
${kf('blink', '0%,46%,49%,100%{transform:scaleY(1)}47.5%{transform:scaleY(.08)}')}
${kf('glance-then', '0%,58%,80%,100%{transform:translateX(0)}62%,76%{transform:translateX(9px)}')}
${kf('glance-now', '0%,64%,80%,100%{transform:translateX(0)}67%,76%{transform:translateX(-11px)}')}
${kf('nudge', '0%,58%,80%,100%{transform:rotate(0)}64%,74%{transform:rotate(3.5deg)}')}
${kf('nudged', '0%,61%,82%,100%{transform:rotate(0)}65%{transform:rotate(2.6deg)}70%{transform:rotate(1.6deg)}')}
${kf('breathe', '0%,100%{transform:translateY(0)}45%,55%{transform:translateY(4px)}')}
${kf('settle-then', '0%{transform:translateY(-34px) rotate(-13deg)}60%{transform:translateY(4px) rotate(2deg)}100%{transform:none}')}
${kf('settle-now', '0%{transform:translateY(-34px) rotate(13deg)}60%{transform:translateY(4px) rotate(-2deg)}100%{transform:none}')}
${kf('bump-then', '0%{transform:rotate(-8deg)}26%{transform:rotate(-15deg)}50%{transform:rotate(2.5deg)}68%{transform:rotate(-4deg)}86%,100%{transform:rotate(0)}')}
${kf('bump-now', '0%{transform:rotate(8deg)}26%{transform:rotate(15deg)}50%{transform:rotate(-2.5deg)}68%{transform:rotate(4deg)}86%,100%{transform:rotate(0)}')}
${kf('rise', '0%{transform:translateY(74px)}62%{transform:translateY(-9px)}82%{transform:translateY(3px)}100%{transform:none}')}
${kf('aside', '0%{transform:translateY(40px) rotate(16deg)}45%{transform:translateY(-7px) rotate(14deg)}100%{transform:none}')}
${kf('invite', '0%,70%,92%,100%{transform:rotate(0)}76%,84%{transform:rotate(9deg)}')}
${kf('comfort', '0%{transform:rotate(-9deg)}100%{transform:none}')}
${kf('hug', '0%,15%{transform:rotate(16deg)}80%{transform:rotate(-1.5deg)}100%{transform:none}')}
${kf('low', '0%{transform:translateY(-16px) rotate(5deg)}100%{transform:none}')}
${kf('quilt', '0%{transform:translateY(64px)}100%{transform:none}')}
${kf('spot', `0%,4%{transform:translateY(5px)}32%,56%{transform:none}96%,100%{transform:translateY(5px)}`)}
${kf('small', `0%{transform:translate(0,20px);animation-timing-function:ease-out}10%{transform:translate(-5px,27px) rotate(-4deg);animation-timing-function:ease-in}19%{transform:translate(7px,12px) rotate(3deg);animation-timing-function:ease-out}25%{transform:translate(2px,24px);animation-timing-function:ease-in}36%,100%{transform:translate(0,130px)}`)}
${kf('hero', `0%{transform:translate(38px,80px);animation-timing-function:ease-out}10%{transform:translate(45px,80px) rotate(5deg);animation-timing-function:ease-in}19%{transform:translate(31px,76px) rotate(-5deg);animation-timing-function:ease-out}25%{transform:translate(37px,84px);animation-timing-function:cubic-bezier(.3,0,.3,1)}44%{transform:translate(0,-26px);animation-timing-function:ease-in-out}56%{transform:translate(0,7px);animation-timing-function:ease-in-out}66%{transform:translate(0,-3px)}76%,100%{transform:none}`)}
${kf('lifted', `0%,24%{transform:translateY(130px);animation-timing-function:cubic-bezier(.3,0,.3,1)}45%{transform:translateY(-20px);animation-timing-function:ease-in-out}56%{transform:translateY(5px);animation-timing-function:ease-in-out}66%,100%{transform:none}`)}
${kf('big', `0%,38%{transform:translateY(216px);animation-timing-function:cubic-bezier(.2,.7,.3,1)}66%{transform:translateY(-8px);animation-timing-function:ease-in-out}82%,100%{transform:none}`)}
${kf('arrive', '0%,18%{transform:translateY(100px)}34%{transform:translateY(-6px)}40%,92%{transform:none}100%{transform:translateY(100px)}')}
${on('idle', 'blink', 'blink 9s infinite')}
${on('idle', 'then blink', 'blink 9s -8.6s infinite')}
${on('idle', 'then look', 'glance-then 9s ease-in-out infinite')}
${on('idle', 'now look', 'glance-now 9s ease-in-out infinite')}
${on('idle', 'then sway', 'nudge 9s ease-in-out infinite')}
${on('idle', 'now sway', 'nudged 9s ease-in-out infinite')}
${on('done', 'then move', 'bump-then .9s ease-in-out')}
${on('done', 'now move', 'bump-now .9s ease-in-out')}
${on('rest', 'then move', 'settle-then .9s ease-out')}
${on('rest', 'now move', 'settle-now .9s ease-out')}
${on('rest', 'sway', 'breathe 5.4s ease-in-out infinite')}
${on('rest', 'then sway', 'breathe 5.4s -1.1s ease-in-out infinite')}
${on('go', 'then move', 'aside .9s ease-out')}
${on('go', 'now move', 'rise .7s ease-out')}
${on('go', 'then sway', 'invite 6s ease-in-out infinite')}
${on('go', 'now blink', 'blink 6s infinite')}
${on('hard', 'then move', 'comfort 1s ease-out')}
${on('hard', 'now move', 'low 1s ease-out')}
${on('hard', 'arm', 'hug 1s ease-out')}
${on('hard', 'sway', 'breathe 6s ease-in-out infinite')}
${on('hard', 'now sway', 'breathe 6s -1.2s ease-in-out infinite')}
${on('off', 'quilt', 'quilt .9s ease-out')}
${on('off', 'sway', 'breathe 6.4s ease-in-out infinite')}
${on('off', 'then sway', 'breathe 6.4s -3.2s ease-in-out infinite')}
${on('best', 'small', 'small 2.4s both')}
${on('best', 'now move', 'hero 2.4s both')}
${on('best', 'bar', 'lifted 2.4s both')}
${on('best', 'big', 'big 2.4s both')}
${on('lift', 'now look', `watch-now ${LOOP}s linear infinite`)}
${on('bench', 'now look', 'none')}
${on('bench', 'spot', `spot ${LOOP}s ease-in-out infinite`)}
${on('extra', 'arrive', 'arrive 6s ease-in-out infinite')}
@media (prefers-reduced-motion:reduce){.${K} *{animation:none!important}}
`.replace(`{animation:${K}-none}`, '{animation:none}').replace(`{animation:${K}-none}`, '{animation:none}');

  (window.BUDDIES ??= {})[ID] = {
    id: ID, name: 'Echo',
    idea: 'Your training partner is you, last time: the black dome is you now, the pale clay one beside it is your previous session.',
    grows: 'Echo is rebuilt from your last comparable session of the lift you are doing, so today always becomes the next Echo; at a new best it rises behind you, large, as everything you have recorded.',
    good: 'It turns the line lifters look for most, “Last time 140 kg × 3”, into company, using only two logo domes and how they lean.',
    bad: 'Two faces share one small spot, so each is half as big, and pale clay on white is faint when it is small.',
    css: CSS, draw, mini, extras,
    notes: {
      idle: 'Side by side. Now and then Echo glances and nudges you.',
      lift: 'Echo goes half a beat ahead; on the bench it spots you.',
      done: 'They bump heads once and stay leaning together.',
      rest: 'Both doze against each other, and straighten as the rest passes.',
      go: 'You are up behind your bar. Echo has stepped aside.',
      best: 'They bump heads; Echo rises behind you, and together make the logo.',
      hard: 'Echo puts an arm around you. No bar in sight.',
      off: 'Both asleep under one blanket.',
    },
  };
})();
