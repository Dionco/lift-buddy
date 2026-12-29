/* Ton: a buddy built by your training. How the app would feed it (all from `sessions` in the store):
     tonnes   = sum of weight x reps over completed sets / 1000      -> stage = 4 * sqrt(tonnes / 830), at most 4
     best     = all-time best e1RM per main lift (buildHistoryModel) -> build: squat 80..220, bench 50..150, deadlift 100..260 kg -> 0..1
     programs = sessions whose programDayId is the program's last Day -> notches in the belt 
   One parametric figure: everything below follows from
   stage (0..4), build {squat, bench, deadlift} (0..1) and the number of finished programs. */
(() => {
  const ID = 'grow', GY = 216, CX = 120, HID = 13; // HID: how deep the hip joint hides in the trunk
  const INK = '#191917', WHITE = '#FFFFFF', CLAY = '#A3423A', PALE = '#F2DEDA', FAINT = '#BDBBB5', SOFT = '#64625C', LINE = '#DFDDD7';
  const n = (v) => +v.toFixed(2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;

  /* ---------- the body as numbers ---------- */
  const HEAD = { w: 84, h: 59.25 }; // the logo’s head, at 3/4 of its size. It never changes.
  function geom(o = {}, act = 0) {
    const stage = clamp(o.stage ?? 2, 0, 4), b = o.build ?? {};
    const q = clamp(b.squat ?? 0.5), p = clamp(b.bench ?? 0.5), d = clamp(b.deadlift ?? 0.5);
    const g0 = 1 - (1 - stage / 4) ** 1.9;
    const g = act ? Math.max(g0, act) : g0;             // at work, even the bare dome puts out small hands and feet
    const LL = g * 56;                                   // hip to ground
    const LT = lerp(15, 23 + 24 * q, g);                 // leg thickness: squat
    const TH = g * (53 + 36 * d);                        // back height: deadlift
    const TR = g * (3 + 25 * d);                         // how high the neck muscles climb up the head: deadlift
    const SW = lerp(41, 56 + 29 * p, g);                 // half shoulder width, arms included: bench
    const AT = lerp(9, 18 + 15 * p, g) * smooth((g - 0.16) / 0.13);                  // arm thickness: bench
    const CH = SW - AT - 3.6 * smooth(g / 0.3);               // half chest, under the arms
    const HW = lerp(37, LT + 2.2, smooth(g / 0.4));                                 // half hips: squat
    const AL = Math.max(AT * 0.9, TH - AT * 0.5 - g * 2); // shoulder joint to fist
    const AH = Math.min(LT / 2, 12);               // ankle joint above the ground
    const J = Math.max(3, LL + HID - AH) / 2;            // shin = thigh
    const programs = o.programs ?? Math.floor(10 * (stage / 4) ** 2 + 1e-6);
    return { stage, q, p, d, g, LL, LT, TH, TR, SW, AT, CH, HW, AL, AH, J, programs, bare: g < 0.02,
      bar: { half: 90 + g * 22, h: 30 + g * 36, w: 13 + g * 7, t: 6 + g * 4 } };
  }

  /* ---------- parts ---------- */
  const el = (cls, tr, inner, vars) =>
    `<g${cls ? ` class="${cls.split(' ').map((c) => 'bd-grow-' + c).join(' ')}"` : ''}${vars ? ` style="${vars}"` : ''}${tr ? ` transform="${tr}"` : ''}>${inner}</g>`;
  const at = (x, y, inner) => `<g transform="translate(${n(x)} ${n(y)})">${inner}</g>`;
  const box = (x, y, w, h, r, c) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(r, w / 2, h / 2))}" fill="${c}"/>`;

  // head: 0,0 is the middle of its flat underside
  function head(pal, { open = 1, eyes = 'pill', look = [0, 0], blink = true, neck = 0, cls = '', tr = '', vars } = {}) {
    const { w, h } = HEAD, R = w / 2, r = 4.5;
    const dome = `<path fill="${pal.body}" d="M${-R} ${n(R - h)}a${R} ${R} 0 0 1 ${w} 0V${-r}a${r} ${r} 0 0 1 ${-r} ${r}H${r - R}a${r} ${r} 0 0 1 ${-r} ${-r}z"/>` + (neck ? box(-R + 0.6, -r, w - 1.2, neck + r, 0, pal.body) : '');
    const ew = 12.75, eh = Math.max(4.6, 22.5 * open), ex = 13.1, ey = -20.6 + (22.5 - eh) * 0.22;
    const pill = (x) => box(x - ew / 2, ey - eh / 2, ew, eh, ew / 2, pal.eye);
    const arc = (x, s) => `<path fill="none" stroke="${pal.eye}" stroke-width="4.6" stroke-linecap="round" d="M${n(x - 6.4)} ${-20 - s * 2.6}q6.4 ${s * 7.4} 12.8 0"/>`;
    let e = '';
    if (eyes === 'pill') e = el(blink ? 'blink' : '', '', pill(-ex) + pill(ex));
    if (eyes === 'sleep') e = arc(-ex, 1) + arc(ex, 1);
    if (eyes === 'joy') e = el('eyeA', '', pill(-ex) + pill(ex)).replace('<g', '<g opacity="0"') + el('eyeB', '', arc(-ex, -1) + arc(ex, -1));
    if (eyes === 'side') e = el('blink', '', box(-2.4, ey - eh * 0.42, ew, eh * 0.84, ew / 2, pal.eye) + box(22.5, ey - eh * 0.38, ew * 0.8, eh * 0.76, ew / 2, pal.eye));
    return el(cls, tr, dome + at(look[0], look[1], e), vars);
  }

  // the belt: earned with the first finished program, one notch for each. Eight fill a row.
  // hw(v) = half width at v (0 = lower edge of the belt, 1 = upper edge)
  function belt(G, pal, len) {
    if (!G.programs) return { h: 0, y: 0, rows: 0 };
    const rows = Math.ceil(G.programs / 8), h = clamp(len * (0.17 + 0.06 * (rows - 1)), 5, 22);
    return { h, y: len * 0.2, rows };
  }
  function notches(G, pal, B, wide, put) {
    const step = Math.min(7.6, (wide - 14) / 7), rh = B.h / B.rows, x0 = -wide / 2 + 7;
    let r = '';
    for (let i = 0; i < G.programs; i++) r += put(x0 + (i % 8) * step, B.y + B.h - rh * (Math.floor(i / 8) + 0.5), Math.min(2.9, step * 0.42), rh * (B.rows > 1 ? 0.6 : 0.54));
    return r;
  }

  // trunk from the front: hips, belt, chest, shoulders and neck in one shape. 0,0 = middle of the lower edge
  function torso(G, pal) {
    const { TH: th, CH: a, HW: b, TR } = G, AT = G.AT;
    if (th < 1) return '';
    if (AT < 8) { // no shoulders yet: the head simply gets longer
      const R = HEAD.w / 2, r = Math.min(11, th * 0.7);
      return `<path fill="${pal.torso}" d="M${-R} ${n(-th - 9)}H${R}V${n(-r)}Q${R} 0 ${n(R - r)} 0H${n(r - R)}Q${-R} 0 ${-R} ${n(-r)}z"/>`;
    }
    const sx = G.SW - AT / 2, ya = Math.min(-th * 0.42, -th + AT * 1.05);
    const hw = (y) => { const t = clamp((y - ya) / -ya); return lerp(a, b, 1 - (1 - t) ** 1.7) + 4 * t * (1 - t) * G.g * 3 * G.d; };
    const rb = Math.min(5, th * 0.15), dome = HEAD.w / 2, nx = Math.sqrt(dome ** 2 - Math.max(0, TR - (HEAD.h - dome)) ** 2) - 0.4, side = [];
    for (let i = 0; i <= 12; i++) { const y = lerp(ya, -rb, i / 12); side.push([hw(y), y]); }
    const down = side.map(([x, y]) => `L${n(x)} ${n(y)}`).join(''), up = [...side].reverse().map(([x, y]) => `L${n(-x)} ${n(y)}`).join('');
    const x0 = Math.min(nx, sx), xc = Math.min(43, sx), yS = n(-th), yA = n(-th + AT), yN = n(-th - TR), r = n(AT / 2);
    const d = `<path fill="${pal.torso}" d="M${n(-x0)} ${yN}H${n(x0)}Q${n(xc)} ${yS} ${n(sx)} ${yS}A${r} ${r} 0 0 1 ${n(sx)} ${yA}Q${n(a)} ${yA} ${n(a)} ${n(ya)}${down}Q${n(b)} 0 ${n(b - rb)} 0H${n(rb - b)}Q${n(-b)} 0 ${n(-hw(-rb))} ${n(-rb)}${up}Q${n(-a)} ${yA} ${n(-sx)} ${yA}A${r} ${r} 0 0 1 ${n(-sx)} ${yS}Q${n(-xc)} ${yS} ${n(-x0)} ${yN}z"/>`;
    const B = belt(G, pal, th);
    if (!B.h) return d;
    const y1 = -B.y, y2 = -B.y - B.h, edge = [0, 0.25, 0.5, 0.75, 1].map((t) => lerp(y1, y2, t));
    return d + `<path fill="${pal.belt}" d="M${edge.map((y) => `${n(-hw(y) - 1.2)} ${n(y)}`).join('L')}L${edge.reverse().map((y) => `${n(hw(y) + 1.2)} ${n(y)}`).join('L')}z"/>` +
      notches(G, pal, B, 2 * hw((y1 + y2) / 2), (x, y, w, h) => box(x - w / 2, -y - h / 2, w, h, w / 2, pal.notch));
  }

  // the same trunk lying down, seen from the side: shoulders at x=0, hips at x=TH, underside at y=0
  function torsoSide(G, pal, neck) {
    const L = G.TH, ch = 8 + G.g * (26 + 18 * G.p), hp = G.LT, c = Math.max(ch, hp) * 1.04 + G.d * 4;
    const top = (x) => { const t = clamp(x / L); return -((1 - t) ** 2 * ch + 2 * t * (1 - t) * c + t * t * hp); };
    const end = neck ? L - G.LT * 0.35 : L; // on the bench the thigh takes over here
    const r = Math.min(16, L * 0.34, ch * 0.5), pts = []; for (let i = 0; i <= 12; i++) { const x = lerp(r, end, i / 12); pts.push(`L${n(x)} ${n(top(x))}`); }
    let svg = `<path fill="${pal.torso}" d="M5 0Q0 0 0 -5V${n(top(0) + r)}Q0 ${n(top(0))} ${n(r)} ${n(top(r))}${pts.join('')}V0z"/>`;
    if (neck) svg += `<path fill="${pal.torso}" d="M-6 0V${n(-ch - 13 - G.TR * 0.5)}Q${n(2)} ${n(-ch)} ${n(r + 3)} ${n(top(r + 3))}V0z"/>`;
    const B = belt(G, pal, L);
    if (B.h) {
      const x2 = Math.min(L - B.y, end - 1), x1 = x2 - B.h, mid = -top((x1 + x2) / 2);
      svg += `<path fill="${pal.belt}" d="M${n(x1)} 0V${n(top(x1) - 0.8)}L${n(x2)} ${n(top(x2) - 0.8)}V0z"/>` +
        notches(G, pal, B, mid, (x, y, w, h) => box(x2 + B.y - y - h / 2, -mid / 2 + x - w / 2, h, w, w / 2, pal.notch));
    }
    return { ch, hp, top, svg };
  }

  // two-bone limb. Angles: 0 = straight down, clockwise positive. Bones never change length.
  function ik(dx, dy, l1, l2, side) {
    const D = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.0006), phi = Math.atan2(-dx, dy);
    const al = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), a1 = phi + side * al;
    const kx = -Math.sin(a1) * l1, ky = Math.cos(a1) * l1, k = Math.hypot(dx, dy) || 1;
    const a2 = Math.atan2(-((dx / k) * D - kx), (dy / k) * D - ky);
    return [deg(a1), deg(a2) - deg(a1)];
  }
  const near = (v, ref) => { while (v - ref > 180) v -= 360; while (v - ref < -180) v += 360; return v; };
  const kvars = (list) => list.map((v, i) => `--k${i}:${v}`).join(';');
  // `poses` = one [a1, a2] (still) or a list of them (u = 0..1, drives the keyframes)
  function limb(x, y, l1, l2, w, col, poses, { cls = 'rep', still = 0, flat = 0, root = '', tip = '', from = 0 } = {}) {
    if (w < 8) return '';                               // too small to be an arm yet
    const many = Array.isArray(poses[0]), P = many ? poses.map((p) => [...p]) : [[...poses]];
    for (let i = 0; i < P.length; i++) { P[i][0] = near(P[i][0], i ? P[i - 1][0] : P[i][0]); P[i][1] = near(P[i][1], i ? P[i - 1][1] : 0); }
    const bone = (l, i) => many && flat === i ? `<path d="M${n(-w / 2)} ${n(l)}L${n(-w * 0.35)} -2H${n(w * 0.35)}L${n(w / 2)} ${n(l)}z" fill="${col}"/>` : `<path d="M0 ${flat === 1 && i === 1 ? -4 : 0}V${n(l + (flat === 2 && i === 2 ? 4 : 0))}" stroke="${col}" stroke-width="${n(w)}"${flat === i ? '' : ' stroke-linecap="round"'} fill="none"/>`; // flat: the bone that ends in the shoe
    const v = (k) => (many ? kvars(P.map((p) => `rotate(${n(p[k])}deg)`)) : undefined);
    const c = many ? cls : '';
    const [a, b] = P[still], one = (cl, val, start) => (cl ? `--b:${n(val)}deg;--a:${n(start)}deg` : undefined);
    return at(x, y, el(c || root, `rotate(${n(a)})`, bone(l1, 1) + at(0, l1, el(c || tip, `rotate(${n(b)})`, bone(l2, 2), v(1) ?? one(tip, b, 0))), v(0) ?? one(root, a, from)));
  }
  const US = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => i / 8);

  function foot(G, x, side, col) {
    const a = -G.LT / 2, b = G.LT / 2 + 1.5 + G.g * 4, h = G.AH + 4, r = h * 0.55;
    const d = `M${n(a)} ${n(-h)}H${n(b - r)}Q${n(b)} ${n(-h)} ${n(b)} ${n(-h + r)}V-3Q${n(b)} 0 ${n(b - 3)} 0H${n(a + 3)}Q${n(a)} 0 ${n(a)} -3z`;
    return `<path transform="translate(${n(x)} ${GY})${side < 0 ? ' scale(-1 1)' : ''}" fill="${col}" d="${d}"/>`;
  }

  // barbell seen from the front, the logo’s proportions. 0,0 is the middle of the bar.
  function barbell(G, pal) {
    const { half, h, w, t } = G.bar, pi = half - 6 - w;
    return box(-half, -t * 0.72, 2 * half, t * 1.44, t * 0.6, pal.bar) + box(-pi - w, -h / 2, w, h, 6.5, pal.bar) + box(pi, -h / 2, w, h, 6.5, pal.bar);
  }

  const HD = 1;                                           // the head sits on the shoulders
  const legX = (G) => G.LT / 2 + 2.2;
  // both legs, ankles fixed on the ground, hips at y = hipY of the hip joint
  function legs(G, pal, { fx = legX(G), hx = legX(G), hipY, cls } = {}) {
    if (G.LL < 1) return '';
    const ay = GY - G.AH, Y = Array.isArray(hipY) ? hipY : null;
    return [-1, 1].map((s) => {
      const pose = (y) => ik(s * (hx - fx), y - ay, G.J, G.J, s);
      return limb(CX + s * fx, ay, G.J, G.J, G.LT, pal.legs, Y ? Y.map(pose) : pose(hipY), { cls, flat: 1 }) + foot(G, CX + s * fx, s, pal.legs);
    }).join('');
  }
  const hipStand = (G) => GY - G.AH - 2 * G.J;           // hip joint, legs straight

  function palette(o, part) {
    const body = o.dark ? WHITE : INK;
    const P = { body, eye: o.dark ? INK : WHITE, torso: body, arms: body, legs: body, belt: o.dark ? FAINT : PALE, notch: INK, sole: SOFT, bar: CLAY, prop: o.dark ? SOFT : FAINT };
    if (part) P[part] = CLAY;
    return P;
  }

  /* arms hanging: angled just enough to clear the hips */
  function armHang(G) {
    const sx = G.SW - G.AT / 2, need = Math.max(sx + 1.5, G.HW + 4 + G.AT / 2);
    return -deg(Math.asin(clamp((need - sx) / G.AL, 0.03, 0.6)));
  }
  const shoulder = (G) => ({ x: G.SW - G.AT / 2, y: -G.TH + G.AT / 2 }); // from the middle of the hip edge

  function wrap(state, o, inner) {
    return `<svg class="bd bd-grow is-${state}" viewBox="0 0 240 240" aria-hidden="true">${inner}</svg>`;
  }

  /* ---------- the states ---------- */
  const S = {
    idle(o) {
      const G = geom(o), P = palette(o);
      if (G.bare) return at(CX, GY, head(P, { cls: 'breathe' }));
      const yh = GY - G.LL, s = shoulder(G), a = armHang(G);
      const arms = [-1, 1].map((k) => limb(k * s.x, s.y, G.AL / 2, G.AL / 2, G.AT, P.arms, [k * a, k * -2])).join('');
      return legs(G, P, { hipY: hipStand(G) }) + at(CX, yh, el('sway', '', arms + torso(G, P) + at(0, -G.TH + HD, head(P))));
    },
    lift(o) { return S[{ bench: 'bench', deadlift: 'dead' }[o.lift] ?? 'squat'](o); },
    squat(o) {
      const G = geom(o, 0.36), P = palette(o);
      const hx = legX(G) * 0.94, fx = hx + G.J * 0.66, ay = GY - G.AH;
      const top = ay - Math.sqrt((2 * G.J - 0.2) ** 2 - (fx - hx) ** 2);
      // bottom: hip joint under the knee joint
      const low = ay - G.J * 0.98 + G.J * 0.16;
      const Y = US.map((u) => lerp(low, top, u));
      const s = shoulder(G), gripX = Math.min(G.bar.half - 6 - G.bar.w - G.AT / 2 - 1, s.x + G.AT * 0.9), barY = -G.TH + 1;
      const gx = gripX - s.x, gy = barY - s.y, arm = G.AL * 0.92, fore = (arm ** 2 - gx ** 2 - gy ** 2) / (2 * (arm + gy)), up = arm - fore; // elbow right under the hand
      const arms = [-1, 1].map((k) => limb(k * s.x, s.y, up, fore, G.AT * 0.94, P.arms, ik(k * gx, gy, up, fore, k))).join('');
      const vars = kvars(Y.map((y) => `translate(${CX}px,${n(y + HID)}px)`));
      return legs(G, P, { fx, hx, hipY: Y }) + el('rep', `translate(${CX} ${n(Y[0] + HID)})`, at(0, barY, barbell(G, P)) + arms + torso(G, P) + at(0, -G.TH + HD, head(P)), vars);
    },
    dead(o) {
      const G = geom(o, 0.36), P = palette(o);
      const s = shoulder(G), hx = legX(G), fx = hx * 1.04, floor = GY - G.bar.h / 2;
      const top = hipStand(G) + 0.3, armX = Math.max(s.x, G.HW + 4 + G.AT / 2);
      const lock = top + HID + s.y + G.AL;                  // bar height at lockout
      const D = Math.max(6, floor - lock), hip = Math.min(G.J * 0.62, Math.max(D * 0.42, D - G.TH * 0.36));
      const Y = US.map((u) => lerp(top + hip, top, u));
      const k = (u) => (G.TH - (D - hip) * (1 - u)) / G.TH; // the leaning back, seen from the front, is shorter
      const sh = (u) => lerp(floor, lock, u) - G.AL;        // shoulder height: arms stay straight
      const tilt = armX > s.x ? deg(Math.asin(clamp((armX - s.x) / G.AL, 0, 0.6))) : 0;
      const T = (f) => kvars(US.map(f));
      const arms = [-1, 1].map((q) => limb(q * s.x, 0, G.AL / 2, G.AL / 2, G.AT, P.arms, [-q * tilt, 0])).join('');
      return legs(G, P, { fx, hx, hipY: Y }) +
        el('rep', `translate(${CX} ${n(Y[0] + HID)}) scale(1 ${n(k(0))})`, torso(G, P), T((u) => `translate(${CX}px,${n(lerp(top + hip, top, u) + HID)}px) scale(1,${n(k(u))})`)) +
        el('rep', `translate(${CX} ${n(sh(0))})`, at(0, G.AL * Math.cos(rad(tilt)), barbell(G, P)) + arms, T((u) => `translate(${CX}px,${n(sh(u))}px)`)) +
        el('rep', `translate(${CX} ${n(sh(0) - G.AT / 2 + HD + 5)})`, head(P), T((u) => `translate(${CX}px,${n(sh(u) - G.AT / 2 + HD + 5 * (1 - u))}px)`));
    },
    bench(o) { // from the side: flat on the bench, feet on the floor, bar from over the shoulder to the lower chest
      const G = geom(o, 0.46), P = palette(o);
      const t = torsoSide(G, P, true), padT = 8;
      const padY = GY - G.AH - G.J * 0.92 + G.LT * 0.3;
      const sx0 = Math.min(G.TH * 0.36, G.AT * 0.5 + 9), pr = 14 + G.g * 10;
      // at the lower chest the elbow is right under the bar; from the side the upper arm looks short, the elbows point out
      const tx = Math.max(sx0 + 7, G.TH * 0.52), ty = t.top(tx) - G.AT * 0.36, l2 = t.ch - G.AT * 0.08, l1 = Math.hypot(tx - sx0, ty + l2 + t.ch * 0.5);
      const total = HEAD.h + G.TH + G.J * 0.8 + G.LT / 2 + 8, x0 = CX - total / 2 + HEAD.h;
      const hip = [x0 + G.TH - G.LT * 0.42, padY - G.LT / 2], ank = [x0 + G.TH + G.J * 0.62, GY - G.AH];
      const leg = limb(hip[0], hip[1], G.J, G.J, G.LT, P.legs, ik(ank[0] - hip[0], ank[1] - hip[1], G.J, G.J, -1), { flat: 2 }) + foot(G, ank[0], 1, P.legs);
      const sx = x0 + sx0, sy = padY - t.ch * 0.5;
      const touch = [x0 + tx, padY + ty], lock = [sx + 1, sy - l1 - l2 + 0.4];
      const path = US.map((u) => [lerp(lock[0], touch[0], u ** 0.75), lerp(lock[1], touch[1], u)]);
      const poses = path.map(([x, y]) => ik(x - sx, y - sy, l1, l2, 1));
      const move = (inner) => el('press', `translate(${n(path[0][0])} ${n(path[0][1])})`, inner, kvars(path.map(([x, y]) => `translate(${n(x)}px,${n(y)}px)`)));
      const px = x0 - HEAD.h * 0.86, pw = HEAD.h * 0.86 + G.TH + 1, lx = (x) => box(x, padY + padT - 2, 7.5, GY - padY - padT + 2, 2, P.prop);
      const bench = box(px, padY, pw, padT, 4, P.prop) + lx(px + 14) + lx(px + pw - 24);
      const hd = at(x0, padY - HEAD.w / 2, `<g transform="rotate(-90)">${head(P, { eyes: 'side' })}</g>`);
      return bench + move(`<circle r="${n(pr)}" fill="${P.bar}"/>`) + leg + at(x0, padY, t.svg) + hd + limb(sx, sy, l1, l2, G.AT * 0.94, P.arms, poses, { cls: 'press' }) + move(`<circle r="${n(G.AT * 0.2)}" fill="${P.bar}"/>`);
    },
    // sitting on the flat bench. `x` = where, `slump` 0..1
    seat(G, P, { x = CX, slump = 0, hands = 'knees', padX = CX - 78, padW = 156, face = {}, cls = 'breathe' }) {
      const kneeY = GY - G.AH - G.J, seatY = G.bare ? GY - 18 : Math.min(GY - 20, kneeY + G.LT * 0.36), pt = 8.5;
      const bench = box(padX, seatY, padW, pt, 4, P.prop) + box(padX + 16, seatY + pt - 2, 7.5, GY - seatY - pt + 2, 2, P.prop) + box(padX + padW - 23.5, seatY + pt - 2, 7.5, GY - seatY - pt + 2, 2, P.prop);
      if (G.bare) return bench + at(x, seatY, head(P, { ...face, cls, tr: '', neck: 0 }));
      const kx = legX(G) + G.g * 13, kt = G.LT * 0.66, sq = 1 - 0.07 * slump, s = shoulder(G), sy = s.y * sq;
      const l = G.AL * 0.5 + 1;
      const shins = [-1, 1].map((k) => at(x + k * kx, 0, `<path fill="${P.legs}" d="M${n(-G.LT / 2)} ${n(GY - G.AH)}V${n(seatY - kt + G.LT * 0.45)}a${n(G.LT * 0.5)} ${n(G.LT * 0.45)} 0 0 1 ${n(G.LT)} 0V${n(GY - G.AH)}z"/>`) + foot(G, x + k * kx, k, P.legs)).join('');
      const kneeHand = (k) => limb(k * s.x, sy, l, l, G.AT, P.arms, ik(k * (kx + G.LT * 0.2 - s.x), -kt - G.AT * 0.3 - sy, l, l, -k));
      const arms = hands === 'knees' ? kneeHand(-1) + kneeHand(1) : kneeHand(-1) + hands(s, sy, l);
      const upper = el(cls, '', `<g transform="scale(1 ${n(sq)})">${torso(G, P)}</g>` + arms + at(0, -G.TH * sq + HD + 1.5 * slump, head(P, face)));
      return bench + at(x, seatY, upper) + shins;
    },
    rest(o) { // on the floor, soles towards you. Eyes closed at first, open and upright when the rest is nearly over.
      const G = geom(o), P = palette(o), p = clamp(o.progress ?? 0.5);
      const face = p < 0.4 ? { eyes: 'sleep' } : { open: lerp(0.42, 1, (p - 0.4) / 0.6), blink: false };
      if (G.bare) return at(CX, GY, head(P, { ...face, cls: 'breathe' }));
      const sq = 1 - 0.28 * (1 - p), s = shoulder(G), sy = s.y * sq, l = G.AL / 2;
      const fw = G.LT * 1.02, fh = G.LT * 1.3, fx = Math.max(G.HW, fw / 2 + 3) + G.g * 3;
      const hx = Math.max(s.x, fx + fw / 2 - 2) + G.g * 8;
      const soles = [-1, 1].map((k) => box(k * fx - fw / 2, -fh, fw, fh, fw * 0.46, P.sole)).join('');
      const thighs = `<path d="M${n(-fx)} ${n(-G.LT / 2)}H${n(fx)}" stroke="${P.legs}" stroke-width="${n(G.LT)}" stroke-linecap="round"/>`;
      const arms = [-1, 1].map((k) => limb(k * s.x, sy, l, l, G.AT, P.arms, ik(k * (hx - s.x), -G.AT / 2 - sy, l, l, -k))).join('');
      return at(CX, GY, thighs + el('breathe', '', `<g transform="scale(1 ${n(sq)})">${torso(G, P)}</g>` + at(0, -G.TH * sq + HD + 9 * (1 - p) * G.g, head(P, face))) + arms + soles);
    },
    hard(o) {
      const G = geom(o), P = palette(o);
      const x = 8 + Math.max(HEAD.w / 2, G.SW + 2, G.LT * 1.5 + 18 * G.g) + 5;
      const pat = (s, sy, l) => {
        const hx = Math.min(s.x + 2 * l * 0.86, 222 - x);
        return limb(s.x, sy, l, l, G.AT, P.arms, ik(hx - s.x, -G.AT / 2 - 0.5 - sy, l, l, -1), { root: 'pat' });
      };
      return S.seat(G, P, { x, hands: pat, padX: 8, padW: 224, face: { look: [5, 1], open: 0.86, tr: 'rotate(6)', cls: 'lean', neck: 4 } });
    },
    go(o) { // leaning on the racked bar: shoulder, elbow out, hand on the bar
      const G = geom(o, 0.36), P = palette(o), B = belt(G, P, G.TH);
      const yh = GY - G.LL, s = shoulder(G), l = G.AL / 2, pi = G.bar.half - 6 - G.bar.w, ux = pi - 6;
      const barY = B.h ? -B.y - B.h / 2 : -G.TH * 0.28;     // the bar is in front of the belt, so the belt is left out
      const hx = Math.min(s.x + G.AT * 0.7, pi - G.AT / 2 - 1);
      const arms = [-1, 1].map((k) => limb(k * s.x, s.y, l, l, G.AT, P.arms, ik(k * (hx - s.x), barY - s.y, l, l, -k))).join('');
      const rack = [-1, 1].map((k) => box(CX + k * ux - 3.5, yh + barY - 12, 7, GY - yh - barY + 12, 3, P.prop) + box(CX + k * ux - 13, GY - 6, 26, 6, 3, P.prop)).join('');
      return rack + legs(G, P, { hipY: hipStand(G) }) + at(CX, yh, torso({ ...G, programs: 0 }, P) + at(0, -G.TH + HD, head(P, { cls: 'peek', neck: 11 })) + at(0, barY, barbell(G, P)) + arms);
    },
    done(o) { // one nod, one fist up
      const G = geom(o, 0.36), P = palette(o), yh = GY - G.LL, s = shoulder(G), a = armHang(G), l = Math.max(G.AL / 2, G.AT * 0.72);
      const up = limb(s.x, s.y, l, l, G.AT, P.arms, [-104, -70], { root: 'raise', tip: 'raise', from: a });
      return legs(G, P, { hipY: hipStand(G) }) + at(CX, yh, el('nod', '', limb(-s.x, s.y, G.AL / 2, G.AL / 2, G.AT, P.arms, [-a, 2]) + up + torso(G, P) + at(0, -G.TH + HD, head(P))));
    },
    best(o) { // one jump, arms up; the part that did it turns clay
      const part = { squat: 'legs', bench: 'arms', deadlift: 'torso' }[o.lift] ?? 'legs';
      const G = geom(o, 0.36), yh = GY - G.LL, s = shoulder(G), a = armHang(G), l = Math.max(G.AL / 2, G.AT * 0.8);
      const reach = Math.min(l, 110 - s.x - G.AT / 2), stance = { fx: legX(G) + 3 + G.g * 4, hx: legX(G), hipY: hipStand(G) + 0.6 };
      const arms = (P) => [-1, 1].map((k) => limb(k * s.x, s.y, reach, l, G.AT, P.arms, [k * -97, k * -86], { root: 'flex', tip: 'curl', from: k * a })).join('');
      const body = (P) => legs(G, P, stance) + at(CX, yh, torso(G, P) + arms(P));
      const top = yh - G.TH - HEAD.h, jump = clamp(top - 6, 4, 16);
      return el('hop', '', el('warm', '', body(palette(o, part))) + `<g opacity="0" class="bd-grow-cool">${body(palette(o))}</g>` + at(CX, yh - G.TH + HD, head(palette(o), { eyes: 'joy' })), `--j:${n(-jump)}px`);
    },
    off(o) { // asleep on its side, head on its arm: shoulder, waist, hip and legs in one line
      const G = geom(o), P = palette(o);
      if (G.bare) return at(CX, GY, head(P, { eyes: 'sleep', cls: 'breathe' }));
      const g = G.g, tilt = 20 * smooth(g / 0.6), R = HEAD.w / 2, T = rad(tilt), aw = G.AT * 0.8;
      const lift = R * Math.sin(T) + aw * 0.4, left = R + (HEAD.h - R) * Math.sin(T); // the head turned on its cheek
      const L = G.TH * 1.02, leg = G.LL * 0.92, foot = 6 + g * 5;
      const edge = lift + R * Math.sin(T), nk = R * Math.cos(T) - 6; // the free corner of the head, tucked into the shoulder
      const sh = Math.max(edge + 5, 10 + g * (32 + 22 * G.p)), hip = Math.min(G.LT * 1.02 + g * 13, sh * 1.14), waist = Math.min(sh, hip) * lerp(1, 0.84, smooth(g / 0.7));
      const K = [[-R * 0.5, sh * 0.9], [nk + L * 0.2, sh], [nk + L * 0.64, waist], [nk + L * 1.02, hip], [nk + L + leg * 0.55, G.LT * 0.84], [nk + L + leg, G.LT * 0.56]];
      const h = (x) => { // one smooth line through the points of K
        let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++;
        const m = (j) => (j <= 0 || j >= K.length - 1 ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]));
        const [x0, y0] = K[i], [x1, y1] = K[i + 1], w = x1 - x0, t = clamp((x - x0) / w);
        return (2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * w * m(i) + (3 * t * t - 2 * t ** 3) * y1 + (t ** 3 - t * t) * w * m(i + 1);
      };
      const line = (a, b, up = 0) => { const m = Math.ceil((b - a) / 2.2); let d = ''; for (let i = 0; i <= m; i++) { const x = lerp(a, b, i / m); d += `L${n(x)} ${n(-h(x) - up)}`; } return d; };
      const x0 = K[0][0], x1 = K[5][0], wx = K[2][0], fh = G.LT * 0.62 + 4;
      let body = `<path fill="${P.body}" d="M${n(x0)} 0${line(x0, x1)}V0z"/>` + box(x1 - foot * 0.7, -fh, foot * 1.5, fh, foot * 0.7, P.body);
      const B = belt(G, P, G.TH);
      if (B.h) {
        const a = wx - B.h / 2, b = a + B.h, mid = h(wx);
        body += `<path fill="${P.belt}" d="M${n(a)} 0${line(a, b, 0.8)}V0z"/>` + notches(G, P, B, mid, (x, y, w, hh) => box(b + B.y - y - hh / 2, -mid / 2 + x - w / 2, hh, w, w / 2, P.notch));
      }
      const reach = left + 5 * g, total = reach + x1 + foot, k = Math.min(1, 224 / total);
      const arm = box(-reach, -aw, reach, aw, aw / 2, P.arms);
      return `<g transform="translate(${n(CX - (k * (x1 + foot * 0.8 - reach)) / 2)} ${GY}) scale(${n(k)})">` + el('breathe', '', body) + arm + at(0, -lift, el('bob', '', `<g transform="rotate(${-tilt})">${head(P, { eyes: 'sleep' })}</g>`)) + '</g>';
    },
  };

  /* ---------- keyframes ---------- */
  const ease = (u) => Math.acos(1 - 2 * u) / Math.PI; // time at which a cosine ease reaches u
  const pct = (v) => n(v * 100) + '%';
  function rep(name, [h0, up, h1, down]) { // k0 .. k8 .. k0
    const fr = [`0%,${pct(h0)}{transform:var(--k0)}`];
    for (let i = 1; i < 8; i++) fr.push(`${pct(lerp(h0, up, ease(i / 8)))}{transform:var(--k${i})}`);
    fr.push(`${pct(up)},${pct(h1)}{transform:var(--k8)}`);
    for (let i = 7; i > 0; i--) fr.push(`${pct(lerp(h1, down, ease((8 - i) / 8)))}{transform:var(--k${i})}`);
    fr.push(`${pct(down)},100%{transform:var(--k0)}`);
    return `@keyframes bd-grow-${name}{${fr.join('')}}`;
  }
  const css = `
  .bd-grow{display:block;overflow:visible}
  .bd-grow g{transform-box:view-box;transform-origin:0 0}
  .bd-grow .bd-grow-rep{animation:bd-grow-rep 3.6s linear infinite}
  .bd-grow .bd-grow-press{animation:bd-grow-press 3.4s linear infinite}
  ${rep('rep', [0.05, 0.42, 0.56, 1])}
  ${rep('press', [0.12, 0.54, 0.6, 0.94])}
  .bd-grow .bd-grow-blink{transform-origin:0 -20.6px;animation:bd-grow-blink 5.2s linear infinite}
  @keyframes bd-grow-blink{0%,62%,66%,100%{transform:scaleY(1)}64%{transform:scaleY(.12)}}
  .bd-grow .bd-grow-sway{animation:bd-grow-sway 4.4s ease-in-out infinite}
  @keyframes bd-grow-sway{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.8px)}}
  .bd-grow .bd-grow-breathe{animation:bd-grow-breathe 5s ease-in-out infinite}
  @keyframes bd-grow-breathe{0%,100%{transform:scale(1)}45%,55%{transform:scale(1.012,1.035)}}
.bd-grow .bd-grow-bob{animation:bd-grow-bob 5s ease-in-out infinite}
  @keyframes bd-grow-bob{0%,100%{transform:translateY(0)}45%,55%{transform:translateY(-1.6px)}}
  .bd-grow .bd-grow-lean{animation:bd-grow-lean 5.4s ease-in-out infinite}
  @keyframes bd-grow-lean{0%,100%{transform:rotate(6deg)}50%{transform:rotate(3deg)}}
  .bd-grow .bd-grow-pat{animation:bd-grow-pat 5.4s ease-in-out infinite}
  @keyframes bd-grow-pat{0%,12%,24%,100%{transform:rotate(var(--b))}6%,18%{transform:rotate(calc(var(--b) - 9deg))}}
  .bd-grow .bd-grow-peek{animation:bd-grow-peek 3s ease-in-out infinite}
  @keyframes bd-grow-peek{0%,26%,100%{transform:translateY(0)}7%{transform:translateY(-7px)}13%{transform:translateY(0)}20%{transform:translateY(-4px)}}
  .bd-grow .bd-grow-nod{animation:bd-grow-nod .8s ease-in-out both}
  @keyframes bd-grow-nod{0%,100%{transform:translateY(0)}28%{transform:translateY(5px)}62%{transform:translateY(-2.5px)}}
  .bd-grow .bd-grow-raise{animation:bd-grow-raise .8s ease-in-out both}
  @keyframes bd-grow-raise{0%,18%{transform:rotate(var(--a))}66%{transform:rotate(calc(var(--b)*1.07))}100%{transform:rotate(var(--b))}}
  .bd-grow .bd-grow-hop{transform-origin:120px 216px;animation:bd-grow-hop 2.4s ease-in-out both}
  @keyframes bd-grow-hop{0%{transform:translateY(0) scale(1,1)}10%{transform:translateY(0) scale(1.03,.94)}24%{transform:translateY(var(--j)) scale(.985,1.02)}38%{transform:translateY(0) scale(1,1)}44%{transform:translateY(0) scale(1.03,.95)}54%,100%{transform:translateY(0) scale(1,1)}}
  .bd-grow .bd-grow-flex{animation:bd-grow-flex 2.4s ease-in-out both}
  @keyframes bd-grow-flex{0%,8%{transform:rotate(var(--a))}28%{transform:rotate(calc(var(--b)*1.5))}42%{transform:rotate(calc(var(--b)*1.4))}56%,100%{transform:rotate(var(--b))}}
  .bd-grow .bd-grow-curl{animation:bd-grow-curl 2.4s ease-in-out both}
  @keyframes bd-grow-curl{0%,42%{transform:rotate(calc(var(--b)*.12))}58%{transform:rotate(var(--b))}66%{transform:rotate(calc(var(--b)*.82))}74%{transform:rotate(calc(var(--b)*1.05))}82%{transform:rotate(calc(var(--b)*.88))}90%,100%{transform:rotate(var(--b))}}
  .bd-grow .bd-grow-cool{animation:bd-grow-cool 2.4s linear both}
  @keyframes bd-grow-cool{0%,46%{opacity:1}62%,100%{opacity:0}}
  .bd-grow .bd-grow-warm{animation:bd-grow-warm 2.4s linear both}
  @keyframes bd-grow-warm{0%,45%{opacity:0}45.1%,100%{opacity:1}}
  .bd-grow .bd-grow-eyeA{animation:bd-grow-eyeA 2.4s linear both}
  @keyframes bd-grow-eyeA{0%,43%{opacity:1}44%,100%{opacity:0}}
  .bd-grow .bd-grow-eyeB{animation:bd-grow-eyeB 2.4s linear both}
  @keyframes bd-grow-eyeB{0%,43%{opacity:0}44%,100%{opacity:1}}
  @media (prefers-reduced-motion:reduce){.bd-grow *{animation:none!important}}
  `;

  const draw = (state, opts = {}) => wrap(state, opts, (S[state] ?? S.idle)(opts));
  // redrawn for 28 px: one silhouette, no belt notches, big eyes
  const M = {
    head: (x, y, eyes) => `<path fill="${INK}" d="M${x - 9} ${y}V${y - 5}a9 9 0 0 1 18 0V${y}z"/>` + eyes(x, y),
    open: (x, y) => box(x - 4.3, y - 7.2, 2.9, 5.2, 1.45, WHITE) + box(x + 1.4, y - 7.2, 2.9, 5.2, 1.45, WHITE),
    half: (x, y) => box(x - 4.3, y - 5.6, 2.9, 2.9, 1.45, WHITE) + box(x + 1.4, y - 5.6, 2.9, 2.9, 1.45, WHITE),
    arcs: (s) => (x, y) => [-3.1, 3.1].map((k) => `<path fill="none" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round" d="M${n(x + k - 1.5)} ${n(y - 4.6 - s * 0.8)}q1.5 ${n(s * 2)} 3 0"/>`).join(''),
    line: (d, w, c = INK) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
    trunk: `<path fill="${INK}" d="M6.5 13.5Q7.2 12 9 12H23Q24.8 12 25.5 13.5L22 24H10z"/>`,
    legs: (c) => box(9.6, 21.5, 6, 9.5, 1.4, c) + box(16.4, 21.5, 6, 9.5, 1.4, c),
    belt: box(9.7, 20, 12.6, 2.4, 0, PALE),
  };
  const MINI = {
    idle: () => M.legs(INK) + M.trunk + M.line('M6.2 14.6L4.8 22.4M25.8 14.6L27.2 22.4', 4.4) + M.belt + M.head(16, 14, M.open),
    rest: () => `<path fill="${INK}" d="M7 21Q7.4 18.6 9.5 18.6H22.5Q24.6 18.6 25 21L24 31H8z"/>` + M.line('M7.6 21.4L3.6 25.6L5.4 28.8M24.4 21.4L28.4 25.6L26.6 28.8', 4.2) + box(8.4, 23.6, 5.8, 7.4, 2.7, SOFT) + box(17.8, 23.6, 5.8, 7.4, 2.7, SOFT) + M.head(16, 20.4, M.half),
    go: () => `<path fill="${INK}" d="M9 18H23L21.8 31H16.7V27H15.3V31H10.2z"/>` + M.head(16, 16.6, M.open) + box(0.6, 17.2, 30.8, 3, 1.2, CLAY) + box(2.2, 12.6, 4.6, 12.2, 1.5, CLAY) + box(25.2, 12.6, 4.6, 12.2, 1.5, CLAY),
    best: () => M.legs(CLAY) + M.trunk + M.line('M7.4 14.8H3.4V9M24.6 14.8H28.6V9', 4.2) + M.belt + M.head(16, 14, M.arcs(-1)),
    off: () => `<path fill="${INK}" d="M4 31V24H14C16.4 21.4 18 22.6 19.4 23.6C21 24.4 22 21.8 24.2 22.4C26.6 23.2 27.2 26 28.8 26.2Q31.2 25.8 31.2 28.2V29.4Q31.2 31 29.6 31z"/>` + box(18.4, 23.2, 2.2, 7.8, 0, PALE) + box(0.8, 27.4, 13, 3.6, 1.8, INK) + `<g transform="rotate(-18 10.6 28)">${M.head(10.6, 28, M.arcs(1))}</g>`,
  };
  const mini = (state) => `<svg class="bd bd-grow is-${state}" viewBox="0 0 32 32" aria-hidden="true">${(MINI[state] ?? MINI.idle)()}</svg>`;

  /* ---------- panels ---------- */
  const put = (x, y, size, o, state = 'idle') => draw(state, o).replace('<svg', `<svg x="${n(x)}" y="${n(y)}" width="${size}" height="${size}"`);
  const text = (x, y, s, { size = 15, c = SOFT, w = 400, a = 'middle' } = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${w}" fill="${c}" text-anchor="${a}" style="font-family:inherit">${s}</text>`;
  const sheet = (w, h, inner) => `<svg class="bd bd-grow" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="max-width:100%;height:auto" aria-hidden="true">${inner}</svg>`;

  const LINE_UP = [['Day 1', '0 t lifted', 0, 58], ['1 month', '52 t', 1, 152], ['4 months', '210 t', 2.02, 270], ['8 months', '470 t', 3.01, 398], ['14 months', '830 t', 4, 536]];
  const growth = sheet(616, 262, box(0, 201, 616, 2, 1, LINE) +
    LINE_UP.map(([when, kg, stage, x]) => put(x - 108, 201 - 0.9 * 216, 216, { stage, build: { squat: 0.55, bench: 0.5, deadlift: 0.6 } }) + text(x, 228, when, { size: 17, c: INK, w: 650 }) + text(x, 249, kg)).join(''));

  const BUILDS = [['Squatter', { squat: 0.96, bench: 0.36, deadlift: 0.5 }, 'Squat 215', 'legs and hips'], ['Bencher', { squat: 0.3, bench: 1, deadlift: 0.3 }, 'Bench 150', 'shoulders and arms'], ['Deadlifter', { squat: 0.45, bench: 0.3, deadlift: 1 }, 'Deadlift 260', 'back and neck']];
  const builds = sheet(616, 290, box(0, 215, 616, 2, 1, LINE) + BUILDS.map(([who, build, lift, part], i) => {
    const x = 104 + i * 204;
    return put(x - 120, 215 - 216, 240, { stage: 3.4, build }) + text(x, 243, who, { size: 17, c: INK, w: 650 }) + text(x, 264, `${lift} kg:`) + text(x, 283, part);
  }).join(''));

  const callout = (side, y, x1, head, sub) => {
    const tx = side < 0 ? 168 : 448, a = side < 0 ? 'end' : 'start';
    return `<path d="M${tx - side * 10} ${y}H${x1}" fill="none" stroke="${FAINT}" stroke-width="1.5"/><circle cx="${x1}" cy="${y}" r="3.2" fill="${FAINT}"/>` +
      text(tx, y - 1, head, { size: 17, c: INK, w: 650, a }) + text(tx, y + 18, sub, { a });
  };
  const anatomy = sheet(616, 306, box(168, 262, 280, 2, 1, LINE) + put(308 - 150, 262 - 270, 300, { stage: 3.2, build: { squat: 0.6, bench: 0.6, deadlift: 0.6 } }) +
    callout(-1, 52, 262, 'Head', 'the icon, never changes') + callout(-1, 118, 232, 'Shoulders, arms', 'best bench press') + callout(-1, 232, 272, 'Legs, hips', 'best squat') +
    callout(1, 92, 354, 'Neck, back', 'best deadlift') + callout(1, 168, 348, 'Belt', 'a notch per program') +
    `<text x="308" y="292" font-size="15" fill="${SOFT}" text-anchor="middle" style="font-family:inherit"><tspan font-size="17" font-weight="650" fill="${INK}">Size:</tspan> all kilos ever lifted</text>`);

  (window.BUDDIES ??= {})[ID] = {
    id: ID,
    name: 'Ton',
    idea: 'The logo\u2019s head on a body that your own training builds: bare on day one, and after a year shaped like nobody else\u2019s.',
    grows: 'Every kilo ever lifted makes it bigger; the best squat, bench press and deadlift shape its legs, shoulders and back; each finished program puts a notch in its belt. Nothing ever shrinks.',
    good: 'It is a true picture of your log: it looks like your own training, and time away never costs you anything.',
    bad: 'Growth is slow by design, so most weeks you will not see a difference, and the first month is mostly head.',
    css, draw, mini,
    notes: {
      idle: 'Stands with arms loose, breathes, blinks now and then.',
      lift: 'Does the lift you are on, with its own build.',
      done: 'One nod, one fist up. Then still.',
      rest: 'Sits on the floor, eyes closed; opens them as rest runs out.',
      go: 'Leans on the racked bar and peeks up at you, ready.',
      best: 'Jumps and flexes; the part that did it turns clay.',
      hard: 'Moves over on the bench and pats the free place.',
      off: 'Lies on its side, asleep on its own arm.',
    },
    extras: [
      { title: 'From day one to more than a year', note: 'Size follows all kilos ever lifted (t = 1,000 kg; one 6-week program is about 80 t with maxes of 160, 105 and 190 kg). The belt comes with the first finished program. A month away changes nothing. The app itself shows no numbers here.', html: growth },
      { title: 'Three lifters, same months, same kilos', note: 'Your best estimated max on each main lift drives one part. The head stays the head from the icon.', html: builds },
      { title: 'What drives what', note: 'Size, belt, legs, shoulders and back each follow one thing the log already holds. All five can only go up, so a rest week costs nothing.', html: anatomy },
    ],
  };
})();
