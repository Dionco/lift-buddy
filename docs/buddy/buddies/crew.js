/* crew: one dome, one pale shape, one thing on top. Five animals on one rig.
   Poses are numbers; the rig turns them into transforms for the still (attributes) and for the keyframes (css). */
(() => {
  const LIGHT = { hd: '#191917', bd: '#3B3A36', eye: '#fff', mz: '#F2DEDA', no: '#191917', bone: '#BDBBB5', hair: '#64625C', line: '#191917', tusk: '#fff', wood: '#BDBBB5', bar: '#A3423A', pale: '#F2DEDA' };
  const DARK = { hd: '#fff', bd: '#BDBBB5', eye: '#191917', mz: '#F2DEDA', no: '#191917', bone: '#8A877F', hair: '#BDBBB5', line: '#fff', tusk: '#fff', wood: '#64625C', bar: '#A3423A', pale: '#F2DEDA' };
  const n = (v) => +v.toFixed(1), f2 = (v) => +v.toFixed(3);
  const mir = (s) => s + `<g transform="scale(-1 1)">${s}</g>`;
  const rr = (x, y, w, h, r, fill) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}"/>`;
  const pa = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
  const st = (d, c, w) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;

  /* ---------- transforms ---------- */
  const T = (x = 0, y = 0, r = 0, sx = 1, sy = 1) => ({ x, y, r, sx, sy });
  const attr = (t) => `transform="translate(${n(t.x)} ${n(t.y)})${t.r ? ` rotate(${n(t.r)})` : ''}${t.sx !== 1 || t.sy !== 1 ? ` scale(${f2(t.sx)} ${f2(t.sy)})` : ''}"`;
  const g = (part, t, inner) => `<g class="p-${part}" ${attr(t)}>${inner}</g>`;

  /* ---------- the five heads. Origin = middle of the dome's flat edge ---------- */
  const DOME = 'M-52-22a52 52 0 0 1 104 0V-6a6 6 0 0 1-6 6H-46a6 6 0 0 1-6-6z';
  /* eyes: e = height 0..1 (1 = logo pill), or 'happy'. They sit on their lower edge, so a low e looks like a lowered lid */
  const pill = (p, x, e, w, lid) => {
    const h = 5.5 + (27 - 5.5) * e, r = Math.min(w, h) / 2;
    return lid && h > 9 ? pa(`M${x - w / 2} ${n(-h)}h${w}V${n(-r)}a${n(r)} ${n(r)} 0 0 1${-w} 0z`, p.eye) : rr(x - w / 2, -h, w, h, n(r), p.eye);
  };
  const eyes = (p, x, y, e, look = 0, w = 15, lid = 0, e2 = e) => {
    if (e === 'happy') return `<g transform="translate(${look} 0)">${mir(st(`M${x - 8} ${y + 5}a8 9 0 0 1 16 0`, p.eye, 6.5))}</g>`;
    return `<g transform="translate(${look} ${y})">` + g('ey', T(0, 13.5), pill(p, x, e2, w, lid) + pill(p, -x, e, w, lid)) + '</g>';
  };
  const turn = (r, inner) => (r ? `<g transform="rotate(${n(r)})">${inner}</g>` : inner);
  const lock = (part, x, w, len, r, fill) => `<g transform="translate(${x} -59)">${turn(r, g(part, T(), rr(-w / 2, -w / 2, w, len + w / 2, w / 2, fill)))}</g>`;

  const A = {
    moss: {
      name: 'Moss', kind: 'highland cow', temper: 'Calm. Nothing is urgent.', chin: 14, tempo: 1.15, hoof: 1, eye: 0.92,
      head(p, s) { // s.fringe: 0 = hangs beside the eyes, 1 = blown aside. Nothing may crop an open eye
        const F = s.fringe ?? 0, L = (x, w, len, r, up, part) => lock(part, x, w, len, r + (up - r) * F, p.hair);
        return mir(pa('M42-42C56-46 74-43 82-31C74-20 54-18 42-24z', p.hd) + pa('M28-70C54-62 76-68 88-97C104-68 80-36 32-42z', p.bone)) + '|' + pa(DOME, p.hd) + eyes(p, 21, -36, s.e ?? this.eye, s.look)
          + g('mu', T(), rr(-36, -17, 72, 31, 15, p.mz) + mir(rr(11, -7, 9, 13, 4.5, p.no)))
          + L(-41, 21, 21, 16, 74, 'l1') + L(41, 21, 25, -13, -74, 'l2') + mir(rr(9, -75, 24, 22, 11, p.hair)) + L(0, 23, 18, 0, 0, 'l3') + pa('M-50-58C-46-78-27-87 0-87S46-78 50-58Q45-62 36-62H-36Q-45-62-50-58z', p.hair);
      },
    },
    otto: {
      name: 'Otto', kind: 'walrus', temper: 'Dry. A nod is high praise.', chin: 8, tempo: 1.28, eye: 0.5,
      head(p, s) {
        return pa(DOME, p.hd) + mir(pa('M8 2h14L19 38a4.500 4.500 0 0 1-9 0z', p.tusk)) + eyes(p, 18, -47, s.e ?? this.eye, s.look, 17, 1, s.e2)
          + mir(`<g transform="translate(0 -8)">${turn(s.curl ?? 0, g('wk', T(), pa('M0-18C22-26 52-16 57 10C58 18 48 21 40 18C26 14 10 22 0 12z', p.mz)))}</g>`) + rr(-4, -25, 8, 27, 2, p.mz) + mir(rr(3, -22, 6, 10, 3, p.no));
      },
    },
    bram: {
      name: 'Bram', kind: 'ram', temper: 'Eager. Already at the bar.', chin: 13, tempo: 0.82, hoof: 1, eye: 1,
      head(p, s) {
        return pa(DOME, p.hd) + mir(st('M20-64C40-82 70-70 69-40C68-14 42-15 45-35', p.bone, 17)) + eyes(p, 23, -36, s.e ?? this.eye, s.look)
          + pa('M-9-50a9 9 0 0 1 18 0L19 2a12 12 0 0 1-12 11H-7A12 12 0 0 1-19 2z', p.mz) + mir(rr(3.5, -4, 7, 10, 3.5, p.no));
      },
    },
    nell: {
      name: 'Nell', kind: 'elephant', temper: 'Attentive. Remembers every set.', chin: 0, tempo: 1, eye: 0.9,
      trunk(p, c, s) { // c = bend per piece, in degrees
        const W = [29, 26, 23, 20, 18, 16], len = 13; let t = '';
        for (let i = 4; i >= 0; i--) t = `<g transform="translate(0 ${i ? len : s.up ? -26 : s.sleep ? -37.5 : -34})">${turn(c[i], g('tr', T(), pa(`M${-W[i] / 2} 0L${-W[i + 1] / 2} ${len}a${W[i + 1] / 2} ${W[i + 1] / 2} 0 0 0${W[i + 1]} 0L${W[i] / 2} 0a${W[i] / 2} ${W[i] / 2} 0 0 0${-W[i]} 0z`, p.hair) + t))}</g>`;
        return t;
      },
      head(p, s) {
        const w = s.ears ?? 1;
        return mir(`<g transform="translate(40 -40)">${g('er', T(0, 0, 0, w), `<g transform="translate(-40 40)">${pa('M30-66C54-86 86-68 84-36C82-8 62 4 40-4z', p.bd) + pa('M42-56C60-66 75-54 73-35C71-18 60-10 44-14z', p.mz)}</g>`)}</g>`)
          + '|' + pa(DOME, p.hd) + (s.up ? rr(-10, -17, 20, 11, 5.5, p.mz) : '') + eyes(p, 27, -37, s.e ?? this.eye, s.look) + this.trunk(p, s.up ? [178, 0, 4, 34, 52] : s.sleep ? [-6, -22, -52, -12, 4] : [0, 0, -14, -26, -34], s);
      },
    },
    bo: {
      name: 'Bo', kind: 'bear', temper: 'Gentle. Good at resting.', chin: 8, tempo: 1.1, eye: 0.8,
      head(p, s) {
        return mir(`<circle cx="38" cy="-62" r="19" fill="${p.hd}"/><circle cx="38" cy="-62" r="9" fill="${p.mz}"/>`) + pa(DOME, p.hd) + eyes(p, 22, -38, s.e ?? this.eye, s.look)
          + rr(-26, -26, 52, 34, 17, p.mz) + rr(-10, -21, 20, 13, 6.5, p.no);
      },
    },
  };

  /* ---------- hands and feet ---------- */
  const hand = (p, a) => a === 'otto' ? pa('M-9-6h18l3 16a12 9 0 0 1-24 0z', p.hd)
    : A[a].hoof ? rr(-12, -7, 24, 20, 7, p.bone) + rr(-1.5, 3, 3, 10, 1.5, p.hd)
    : `<circle r="13" cy="2" fill="${p.hd}"/>`;
  const foot = (p, a) => a === 'otto' ? pa('M-12 0C-6-10 18-8 26 4a4 4 0 0 1-3 6H-10z', p.hd)
    : A[a].hoof ? rr(-15, -6, 30, 16, 6, p.bone) + rr(-1.5, 1, 3, 9, 1.5, p.hd)
    : a === 'nell' ? rr(-16, -8, 32, 18, 7, p.hd) + [-9, 0, 9].map((x) => rr(x - 3.5, 4, 7, 6, 3, p.mz)).join('') : rr(-15, -8, 34, 18, 9, p.hd);
  /* a sole seen from the front, when sitting */
  const sole = (p, a) => a === 'otto' ? pa('M-15 16C-24-2-18-16-4-10Q0-14 4-10C18-16 24-2 15 16z', p.hd)
    : A[a].hoof ? `<circle r="15" cy="1" fill="${p.hd}"/>` + pa('M0 16.5C-11 18-18 13-18 2C-18-10-13-18-7-18C-2.5-18-1-11 0-3C1-11 2.5-18 7-18C13-18 18-10 18 2C18 13 11 18 0 16.5z', p.bone) + rr(-1.25, -6, 2.5, 15, 1.25, p.hd)
    : `<ellipse rx="18" ry="18" cy="-1" fill="${p.hd}"/>` + (a === 'nell' ? [-9, 0, 9].map((x) => rr(x - 3.5, -15, 7, 6, 3, p.mz)).join('') : rr(-8, -3, 16, 13, 6.5, p.mz) + [-9, 0, 9].map((x) => `<circle cx="${x}" cy="${x ? -8 : -11}" r="3" fill="${p.mz}"/>`).join(''));

  /* the hand held out to you: the same hand, turned to face you */
  const fist = (p, a) => a === 'otto' ? rr(-11, -13, 22, 28, 11, p.hd) + rr(-5, -7, 10, 13, 5, p.mz)
    : A[a].hoof ? rr(-12, -10, 24, 20, 7, p.bone) + rr(-1.5, 0, 3, 10, 1.5, p.hd)
    : `<circle r="13.5" fill="${p.hd}"/>` + (a === 'nell' ? rr(-6, -3, 12, 10, 5, p.mz) + [-6, 0, 6].map((x) => rr(x - 2.2, x ? -10.5 : -12, 4.4, 4.4, 2.2, p.mz)) : rr(-6, -1.5, 12, 9.5, 4.7, p.mz) + [-7, 0, 7].map((x) => `<circle cx="${x}" cy="${x ? -5 : -8}" r="2.4" fill="${p.mz}"/>`)).toString().replaceAll(',', '');

  /* ---------- barbell seen from the front: the logo’s bar ---------- */
  const barbell = (c) => rr(-112, -5, 224, 10, 4, c) + mir(rr(80, -30, 20, 60, 7, c));

  /* ---------- rig ---------- */
  const deg = (dx, dy) => -Math.atan2(dx, dy) * 180 / Math.PI; // rotation that points a downward limb along (dx,dy)
  const SH = [35, 113], ARM = 23, LEG = 23.4;
  /* u: head, shoulders and hands down. h: hips down. r/l + x/y: hands. f: how much of the arm's length we see. all: jump. sq: squash */
  const REST = { x: 0, u: 0, ur: 0, h: 0, hx: 0, hy: 0, hr: 0, rx: 44, ry: 158, lx: 44, ly: 158, re: 1, le: 1, rf: 1, lf: 1, rs: 1, foot: 23, kx: 0, ky: 0, all: 0, sq: 1, bar: 186 };
  const ik = (ax, ay, bx, by, l, bend) => {
    let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); const m = 2 * l - 0.01; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const h = Math.sqrt(l * l - d * d / 4) * bend; return [ax + dx / 2 + dy / d * h, ay + dy / 2 - dx / d * h, ax + dx, ay + dy];
  };
  const seg = (a, b, L) => T(a[0], a[1], deg(b[0] - a[0], b[1] - a[1]), 1, Math.hypot(b[0] - a[0], b[1] - a[1]) / L);
  /* pose -> transform per part. Left limbs are computed in mirrored space */
  const solve = (q) => {
    const o = {};
    o.wh = T(120 + q.x, 216 + q.all, 0, 2 - q.sq, q.sq);
    o.to = T(0, 98 + q.u - 216, 0, 1, (72 + q.h - q.u) / 72);
    o.up = T(0, q.u - 104, q.ur);
    o.hd = T(q.hx, q.hy - 8, q.hr);
    for (const [k, x, y, e, f] of [['r', q.rx, q.ry, q.re, q.rf], ['l', q.lx, q.ly, q.le, q.lf]]) {
      const l = ARM * f, [ex, ey, tx, ty] = ik(SH[0], SH[1], x, y, l, e);
      const a1 = deg(ex - SH[0], ey - SH[1]), a2 = deg(tx - ex, ty - ey);
      o['a' + k] = T(SH[0], SH[1] - 112, a1); o['f' + k] = T(0, l, ((a2 - a1 + 540) % 360) - 180); o['h' + k] = k === 'r' && q.rs !== 1 ? T(0, l, -a2, q.rs, q.rs) : T(0, l);
    }
    const hip = [19, 156 + q.h - 216], an = [q.foot, 202 - 216];
    const K = q.ky ? [q.kx, q.ky - 216] : ik(an[0], an[1], hip[0], hip[1], LEG, -1);
    o.sn = seg(an, K, LEG); o.th = seg(K, hip, LEG); o.ft = T(q.foot, -10);
    o.ba = T(0, q.bar - 216 - q.all);
    return o;
  };

  /* s: legs 'under' | 'over' | 'sit', bar 'back' | 'mid', back/front: extra shapes, plus what the head reads (e, look, fringe, trunk, ears) */
  const figure = (q, a, p, s = {}) => {
    const o = solve(q), al = A[a], limb = (l, w) => st(`M0 0V${n(l)}`, p.hd, w);
    const leg = g('sn', o.sn, limb(LEG, 26)) + g('th', o.th, limb(LEG, 28)) + g('ft', o.ft, foot(p, a));
    const legs = s.legs === 'sit' ? '' : mir(leg);
    const wide = a === 'otto' ? 1.12 : a === 'nell' ? 1.06 : 1;
    const torso = g('to', o.to, `<path transform="scale(${wide} 1)" fill="${p.bd}" d="M-26 0H26C38 0 44 12 45 30V50C45 64 36 72 24 72H-24C-36 72-45 64-45 50V30C-44 12-38 0-26 0z"/>`);
    const arm = (k, f) => g('a' + k, o['a' + k], limb(ARM * f, 20) + g('f' + k, o['f' + k], (s.fist === k ? pa('M-10 0A10 10 0 0 1 10 0L13 24H-13z', p.hd) : limb(ARM * f, 20)) + g('h' + k, o['h' + k], s.fist === k ? fist(p, a) : hand(p, a))));
    const bar = s.bar ? g('ba', o.ba, barbell(s.calm ? p.hair : p.bar)) : ''; // clay only when the bar is live
    const arms = `<g>${arm('r', q.rf)}</g><g transform="scale(-1 1)">${arm('l', q.lf)}</g>`;
    const [front, behind] = al.head(p, s).split('|').reverse(), up = g('up', o.up, (behind ? g('hd', o.hd, behind) : '') + arms + g('hd', o.hd, front));
    const sit = s.legs === 'sit' ? mir(`<g transform="translate(${s.soles ?? 38} -17)">${sole(p, a)}</g>`) : '';
    const mid = s.bar === 'mid';
    return (s.behind ?? '') + g('wh', o.wh, (s.back ?? '') + (s.bar === 'back' ? bar : '') + (s.legs === 'over' ? torso + legs : legs + torso) + (s.sitBack ? sit : '') + (mid ? bar : '') + (s.beside ?? '') + up + (s.sitBack ? '' : sit) + (s.front ?? ''));
  };

  /* ---------- timelines: frames are [time 0..1, changes to the base pose, easing out of this frame] ---------- */
  const mk = (o) => ({ ...REST, ...o });
  const both = (x, y, e = 1, f = 1) => ({ rx: x, ry: y, lx: x, ly: y, re: e, le: e, rf: f, lf: f });
  const EASE = { io: [0.45, 0, 0.55, 1], out: [0.2, 0.7, 0.3, 1], in: [0.6, 0, 0.9, 0.5] };
  const bez = ([a, b, c, d]) => (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * c + t ** 3 < x ? (lo = t) : (hi = t); } return 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * d + t ** 3; };
  const TL = {};
  /* s: what the drawing shows. more: once, fine (sample the legs), and extra parts such as ey, fl, tr, er: [[t, transform]] */
  const add = (key, base, s, dur, frames, more = {}) => { TL[key] = { base: mk(base), s, dur, frames, ...more }; };
  const rot = (...l) => l.map(([t, r, e]) => [t, T(0, 0, r), e]);
  const lids = (...l) => l.map(([t, v]) => [t, T(0, 13.5, 0, 1, v)]);
  const BLINK = lids([0, 1], [0.86, 1], [0.89, 0.1], [0.92, 1], [1, 1]);
  const LOW = { u: 0, h: 0 };

  /* idle: the logo. Sits behind a bar that is still grey */
  const IDLE = { u: 56, h: 42, ...both(51, 124, 1, 0.42) }, IDLE_S = { bar: 'mid', calm: 1, legs: 'sit', soles: 30, sitBack: 1 };
  add('idle-moss', { ...IDLE, hy: 5 }, IDLE_S, 6, [[0, {}], [0.3, { hy: 6.5 }], [0.45, { hy: 6, hr: 3 }], [0.62, { hy: 6, hr: 3 }], [0.8, {}], [1, {}]], { ey: BLINK, l1: rot([0, 0], [0.45, 5], [0.62, 5], [0.8, -2], [1, 0]), l3: rot([0, 0], [0.45, -4], [0.62, -4], [0.8, 2], [1, 0]) });
  add('idle-otto', { ...IDLE, hy: 1 }, IDLE_S, 7, [[0, {}], [0.5, { hy: 2 }], [1, {}]], { ey: BLINK, wk: rot([0, 0], [0.3, 0], [0.34, -5], [0.38, 0], [0.42, -5], [0.46, 0], [1, 0]) });
  add('idle-bram', { ...IDLE, u: 48, hy: -2, ry: 131, ly: 131 }, IDLE_S, 6, [[0, {}], [0.06, { ry: 121 }], [0.1, {}], [0.16, { ry: 121 }], [0.2, {}], [0.6, { hy: 0 }], [1, {}]], { ey: BLINK });
  add('idle-nell', { ...IDLE, hr: -5, hx: -1 }, IDLE_S, 6, [[0, {}], [0.5, { hy: 1.5 }], [1, {}]], { ey: BLINK, er: [[0, T()], [0.12, T(0, 0, 0, 0.86)], [0.24, T()], [1, T()]], tr: rot([0, 0], [0.5, 4], [1, 0]) });
  add('idle-bo', { ...IDLE, hy: 9, hr: 4 }, { ...IDLE_S, e: 0.55 }, 6, [[0, {}], [0.5, { hy: 11 }], [1, {}]], { ey: BLINK });

  /* lift */
  const SQ = { ...both(58, 112), foot: 37, u: 43, h: 38, bar: 155 }, SQT = { u: 0, h: 0, bar: 112 };
  add('squat', SQ, { bar: 'back', legs: 'over' }, 3.1, [[0, {}], [0.05, {}], [0.36, SQT], [0.5, SQT], [0.97, {}], [1, {}]], { fine: 6 });
  const DL = { ...both(50, 158), u: 30, h: 21, hy: 5, kx: 33, ky: 181 }, DLT = { u: 0, h: 0, hy: 0, bar: 156, kx: 22.5, ky: 179 };
  add('deadlift', DL, { bar: 'mid' }, 3.1, [[0, {}], [0.1, {}], [0.42, DLT], [0.56, DLT], [0.92, {}], [1, {}]], { fine: 6 });

  /* done: a fist bump */
  add('done', { rx: 72, ry: 141, rs: 1.35 }, { fist: 'r' }, 0.7, [[0, { rx: 44, ry: 158, rs: 1.01 }], [0.45, { rx: 76, ry: 134, rs: 1.6, hy: 4, hr: 3 }], [1, {}]], { once: 1 });

  /* rest: sits and breathes. How far the eyes are open is the part of the rest that has passed (see draw) */
  const SIT = { u: 46, h: 42, ...both(45, 146, 1, 0.9) }, SIT_S = { legs: 'sit', soles: 36 };
  const BREATHE = [[0, {}], [0.45, { u: 43 }], [0.6, { u: 43 }], [1, {}]];
  const chew = (...ts) => ts.flatMap((t) => [[t, T(-2.5, 0)], [t + 0.05, T(0, 2.5)], [t + 0.1, T(2.5, 0)], [t + 0.15, T(0, -0.5)]]);
  add('rest-moss', SIT, SIT_S, 5.5, BREATHE, { mu: [[0, T()], ...chew(0.06, 0.24, 0.42), [0.66, T()], [1, T()]] }); // chews
  add('rest-otto', { ...SIT, ...both(36, 144, 1, 0.9) }, SIT_S, 6, BREATHE);
  add('rest-bram', { ...SIT, u: 42 }, SIT_S, 5, [[0, {}], [0.1, { ry: 138 }], [0.18, {}], [0.28, { ry: 138 }], [0.36, {}], [0.7, { hy: 1.5 }], [1, {}]]); // taps its knee
  add('rest-nell', SIT, SIT_S, 5, BREATHE, { er: [[0, T()], [0.25, T(0, 0, 0, 0.82)], [0.5, T()], [0.75, T(0, 0, 0, 0.82)], [1, T()]] }); // fans itself
  add('rest-bo', { ...SIT, u: 49, hr: -6 }, SIT_S, 6, [[0, {}], [0.45, { u: 46 }], [0.6, { u: 46 }], [1, {}]]);

  /* go: on its feet, the bar on the floor has turned clay. Each asks in its own way */
  const GO_S = { bar: 'mid', e: 1 };
  add('go-moss', { rx: 79, ry: 112 }, { ...GO_S, fringe: 1 }, 4.4, // blows the hair out of its eyes; it sinks back; again
    [[0, {}], [0.55, {}], [0.8, { hy: 2 }], [0.88, { hy: 4 }, 'out'], [0.93, { hy: -4 }, 'io'], [1, {}]],
    { ey: BLINK.map(([t, v]) => [t * 0.36, v]).concat(lids([1, 1])), l1: rot([0, 0], [0.5, 0], [0.88, -46, 'out'], [0.93, 14], [1, 0]), l2: rot([0, 0], [0.5, 0], [0.88, 46, 'out'], [0.93, -14], [1, 0]) });
  add('go-otto', { rx: 78, ry: 134, hr: 4, hx: 2 }, { ...GO_S, e: 0.5, e2: 1, look: 4 }, 5, // one lid up, one flipper at the bar
    [[0, {}], [0.12, { ry: 139 }], [0.22, {}], [1, {}]], { ey: BLINK });
  add('go-bram', { ...both(56, 116, 1) }, GO_S, 2.6, // cannot stand still
    [[0, {}], [0.07, { u: 6, h: 5 }, 'out'], [0.17, { all: -9 }, 'in'], [0.27, { u: 6, h: 5 }, 'out'], [0.37, { all: -9 }, 'in'], [0.47, { u: 6, h: 5 }], [0.58, {}], [1, {}]], { ey: BLINK, fine: 6 });
  add('go-nell', {}, { ...GO_S, up: 1 }, 4.6, // ears out, trunk up
    [[0, {}], [0.2, { hy: -2 }], [0.45, {}], [1, {}]], { ey: BLINK, er: [[0, T()], [0.1, T(0, 0, 0, 0.8), 'out'], [0.2, T(0, 0, 0, 1.06)], [0.3, T()], [1, T()]], tr: rot([0, 0], [0.12, 5], [0.24, -4], [0.36, 0], [1, 0]) });
  add('go-bo', { ...both(78, 128) }, GO_S, 5, // open arms
    [[0, {}], [0.3, { ...both(80, 122), hr: 3 }], [0.6, {}], [1, {}]], { ey: BLINK });

  /* best: the plate comes up behind it like a sun */
  const V = { rx: 72, ry: 80, lx: 72, ly: 80 };
  const plate = (p) => g('dc', T(120, 112), `<circle r="104" fill="${p.bar}"/><circle r="88" fill="none" stroke="${p.pale}" stroke-width="4"/>`);
  const POP = [[0, T(120, 112, 0, 0, 0)], [0.24, T(120, 112, 0, 0, 0), 'out'], [0.42, T(120, 112, 0, 1.04, 1.04)], [0.54, T(120, 112)], [1, T(120, 112)]];
  const HANG = { rx: 44, ry: 158, lx: 44, ly: 158 };
  const BEST = { plate: 1, e: 'happy', fringe: 1.15 };
  const JUMP = [[0, HANG], [0.17, { ...HANG, u: 24, h: 18, hy: 4 }, 'out'], [0.33, { all: -15, foot: 19 }, 'in'], [0.46, { u: 12, h: 9 }], [0.6, { hy: -4 }], [1, {}]];
  const best = (a, base, s, frames, more) => add('best-' + a, { ...V, hy: -2, ...base }, { ...BEST, ...s }, 2.4, frames, { once: 1, fine: 3, dc: POP, ...more });
  best('moss', { rx: 76, ry: 92, lx: 76, ly: 92 }, {}, JUMP, { l1: rot([0, -58], [0.17, -58, 'out'], [0.36, 20], [0.5, -10], [0.66, 0], [1, 0]), l2: rot([0, 58], [0.17, 58, 'out'], [0.36, -20], [0.5, 10], [0.66, 0], [1, 0]) });
  best('otto', { lx: 44, ly: 158 }, { curl: -12 }, [[0, HANG], [0.3, HANG], [0.42, { hy: 8 }], [0.56, { hy: -3 }], [0.7, {}], [1, {}]], { wk: rot([0, 12], [0.55, 12], [0.72, -3], [0.85, 0], [1, 0]) }); // stays on the floor. one nod, one flipper, and its only smile
  best('bram', { rx: 80, ry: 104, lx: 80, ly: 104 }, {}, [[0, HANG], [0.08, { ...HANG, u: 18, h: 14 }, 'out'], [0.2, { all: -12, foot: 19 }, 'in'], [0.31, { u: 22, h: 17 }, 'out'], [0.47, { all: -24, foot: 17 }, 'in'], [0.62, { u: 14, h: 11 }], [0.76, { hy: -4 }], [1, {}]]); // twice, of course
  best('nell', {}, { up: 1 }, JUMP, { tr: rot([0, -26], [0.17, -30, 'out'], [0.36, 5], [0.52, -3], [0.66, 0], [1, 0]), er: [[0, T()], [0.17, T(0, 0, 0, 0.75), 'out'], [0.34, T(0, 0, 0, 1.08)], [0.5, T(0, 0, 0, 0.92)], [0.66, T()], [1, T()]] });
  best('bo', {}, {}, [[0, HANG], [0.17, { ...HANG, u: 22, h: 17, hy: 4 }, 'out'], [0.34, { hr: -9, x: -5 }], [0.5, { hr: 9, x: 5 }], [0.66, { hr: -6, x: -3 }], [0.8, {}], [1, {}]]); // no jump: a small dance

  /* hard: sits down next to you, one hand on the plate */
  add('hard', { x: -17, u: 48, h: 42, hr: 8, hx: 2, rx: 73, ry: 93, re: 1, lx: 45, ly: 144, lf: 0.9 }, { legs: 'sit', soles: 34, side: 1, e: 0.62, look: 3 }, 4.5, [[0, {}], [0.1, { ry: 86, rx: 72 }], [0.18, {}], [0.28, { ry: 86, rx: 72 }], [0.36, {}], [0.7, { hr: 6.5, hy: 1 }], [1, {}]], { ey: BLINK });

  /* bench: seen from the side. The bar comes down to the lower chest and goes back up over the shoulder */
  const BS = [138, 156], BL = 31; // shoulder, arm piece
  const bench = (k) => { // k: 0 = locked out, 1 = on the chest
    const x = 141 + 14 * k, y = 94 + 36 * k - 3 * Math.sin(Math.PI * k), [ex, ey, tx, ty] = ik(BS[0], BS[1], x, y, BL, -1);
    const a1 = deg(ex - BS[0], ey - BS[1]), a2 = deg(tx - ex, ty - ey);
    return { ba: T(tx, ty), ar: T(BS[0], BS[1], a1), fa: T(0, BL, ((a2 - a1 + 540) % 360) - 180) };
  };
  const SIDE = 'M-44-20a44 44 0 0 1 88 0V-6a6 6 0 0 1-6 6H-38a6 6 0 0 1-6-6z';
  const side = { // heads on their back: turned to the ceiling, only the near horn or ear is whole. +x is up
    moss: (p) => pa('M-20-46C-26-66-18-82 4-86C0-74 2-62 12-52z', p.bone) + pa(SIDE, p.hd) + sideEyes(p, 6, 30, -29, 0.9) + rr(-6, -15, 62, 28, 13, p.mz) + rr(14, -6, 8, 11, 4, p.no) + rr(36, -6, 8, 11, 4, p.no)
      + [[-66, 44, 12], [-55, 36, -3], [-42, 26, -5]].map(([y, w, x]) => rr(x - w, y, w, 15, 7.5, p.hair)).join(''),
    otto: (p) => pa(SIDE, p.hd) + sideEyes(p, 4, 30, -38, 0.5, 1)
      + pa('M24-20C10-28-20-20-24 2C-26 10-14 12-8 9C4 5 16 11 24 3C34 11 44 7 52 8C62 6 62-6 56-14C48-26 34-26 24-20z', p.mz) + rr(17, -17, 5, 9, 2.5, p.no) + rr(27, -17, 5, 9, 2.5, p.no) + pa('M-21 6h12L-12 32a4 4 0 0 1-8 0z', p.tusk), // the near tusk; the far one is behind it
    bram: (p) => pa(SIDE, p.hd) + sideEyes(p, 3, 34, -28, 1, 0, 11) + `<g transform="translate(19 0) scale(0.8 1)">${pa('M-8-42a8 8 0 0 1 16 0L17 2a11 11 0 0 1-11 9H-6A11 11 0 0 1-17 2z', p.mz) + rr(-9, -5, 6, 9, 3, p.no) + rr(4, -5, 6, 9, 3, p.no)}</g>` + st('M8-56C-10-68-36-54-34-32C-32-12-8-12-9-29C-10-36-16-37-19-33', p.bone, 13),
    nell: (p) => pa(SIDE, p.hd) + sideEyes(p, 10, 31, -35, 0.9, 0, 11) + st('M24-13C44-13 62-14 65-30C67-42 60-48 53-46', p.hair, 19) + pa('M4-58C-22-70-46-50-44-26C-42-4-18 4-4-8C6-20 0-40 4-58z', p.bd) + pa('M-6-48C-22-54-36-42-35-26C-34-12-20-8-11-16C-5-24-8-36-6-48z', p.mz),
    bo: (p) => `<circle cx="30" cy="-54" r="16" fill="${p.hd}"/>` + pa(SIDE, p.hd) + `<circle cx="-14" cy="-56" r="16" fill="${p.hd}"/><circle cx="-14" cy="-56" r="7.5" fill="${p.mz}"/>` + sideEyes(p, 5, 31, -35, 0.8) + rr(-2, -21, 48, 29, 14.5, p.mz) + rr(13, -17, 18, 11, 5.5, p.no),
  };
  const sideEyes = (p, x1, x2, y, e, lid = 0, w = 13) => `<g transform="translate(0 ${y})">${g('ey', T(0, 11), pill(p, x1, e * 0.85, w, lid) + pill(p, x2, e * 0.85, w, lid))}</g>`;
  const paintBench = (p, a) => {
    const o = bench(0), W = p.wood;
    return rr(46, 184, 10, 32, 2, W) + rr(162, 184, 10, 32, 2, W) + rr(22, 184, 176, 11, 5.5, W)
      + pa('M93 142C101 130 126 125 152 130C178 134 198 146 198 163C198 178 188 184 178 184H105C95 184 87 178 87 166V152C87 147 89 145 93 142z', p.bd)
      + st('M182 168L213 162L208 200', p.hd, 26) + `<g transform="translate(${a === 'otto' ? 205 : 211} 206)">${foot(p, a)}</g>`
      + `<g transform="translate(94 140) rotate(-90)">${side[a](p)}</g>`
      + g('ba', o.ba, `<circle r="30" fill="${p.bar}"/><circle r="21" fill="none" stroke="${p.pale}" stroke-width="3"/>`)
      + g('ar', o.ar, st(`M0 0V${BL}`, p.hd, 20) + g('fa', o.fa, st(`M0 0V${BL}`, p.hd, 19) + `<g transform="translate(0 ${BL})">${a === 'otto' ? `<g transform="translate(0 -6)">${hand(p, a)}</g>` : `<g transform="translate(0 -3)">${hand(p, a)}</g>`}</g>`));
  };
  const benchFrames = (part) => { const l = [], E = bez(EASE.io); const run = (t0, t1, a, b) => { for (let i = 0; i <= 8; i++) l.push([t0 + (t1 - t0) * i / 8, bench(a + (b - a) * E(i / 8))[part], 'lin']); }; l.push([0, bench(0)[part], 'lin']); run(0.12, 0.5, 0, 1); run(0.55, 0.86, 1, 0); l.push([1, bench(0)[part], 'lin']); return l; };
  TL.bench = { dur: 3.1, paint: paintBench, s: {}, ba: benchFrames('ba'), ar: benchFrames('ar'), fa: benchFrames('fa') };

  /* off: chin on the floor, asleep. The dome's flat edge is made for it */
  const paintOff = (p, a) => {
    const up = a === 'otto' ? 34 : a === 'nell' ? 0 : A[a].chin; // Otto sleeps propped on his tusks, as walruses do
    return g('bo', T(120, 216), pa('M-46 0A12 12 0 0 1-58-12V-30C-40-72-8-88 32-88C78-88 108-60 108-26V-12A12 12 0 0 1 96 0z', p.bd))
      + `<g transform="translate(198 199)">${sole(p, a)}</g>`
      + `<g transform="translate(106 ${216 - up})">${g('hd', T(), A[a].head(p, { e: 0, sleep: 1, ears: 0.9 }).replace('|', ''))}</g>`;
  };
  TL.off = { dur: 6, paint: paintOff, s: {}, bo: [[0, T(120, 216)], [0.45, T(120, 216, 0, 1.01, 1.045)], [0.55, T(120, 216, 0, 1.01, 1.045)], [1, T(120, 216)]] };

  /* ---------- mini: head first, drawn again with fewer and thicker shapes ---------- */
  const mEyes = (p, x, y, e, w = 19) => e === 'happy' ? mir(st(`M${x - 10} ${y + 7}a10 11 0 0 1 20 0`, p.eye, 9)) : `<g transform="translate(0 ${y})">${g('ey', T(0, 13.5), [x, -x].map((X) => pill(p, X, e, w)).join(''))}</g>`;
  const MINI = {
    moss: { k: 0.158, chin: 15, head: (p, e, up) => mir(pa('M42-46C58-50 76-46 84-32C74-16 54-14 42-20z', p.hd) + pa('M26-72C54-64 76-68 88-97C108-64 82-30 30-36z', p.bone)) + pa(DOME, p.hd) + mEyes(p, 23, -36, e === 'happy' ? e : e * 0.9, 18)
      + rr(-40, -18, 80, 35, 16, p.mz) + mir(rr(11, -9, 13, 16, 6.5, p.no))
      + pa(up ? 'M-40-58C-52-50-72-54-74-68C-60-66-56-74-46-80C-30-90-14-91 0-91S30-90 46-80C56-74 60-66 74-68C72-54 52-50 40-58C30-64 22-62 11-60V-50a11 11 0 0 1-22 0V-60C-22-62-30-64-40-58z' : 'M-60-46C-56-78-32-90 0-90S56-78 60-46A11 11 0 0 1 38-44L35-61A12 12 0 0 1 11-61V-53a11 11 0 0 1-22 0V-61A12 12 0 0 1-35-61L-38-44A11 11 0 0 1-60-46z', p.hair) },
    otto: { k: 0.2, chin: 8, head: (p, e) => pa(DOME, p.hd) + mir(rr(9, 0, 15, 36, 6, p.tusk)) + mEyes(p, 20, -44, e === 1 || e === 'happy' ? e : e * 0.6, 20) + mir(pa('M0-27C22-36 54-26 58 2C59 12 48 15 40 12C26 8 10 14 0 6z', p.mz)) + rr(-6, -26, 12, 30, 2, p.mz) + rr(-9, -24, 18, 11, 5.5, p.no) },
    bram: { k: 0.182, chin: 13, head: (p, e) => pa(DOME, p.hd) + mir(st('M20-62C40-82 72-70 70-38C68-10 44-16 48-32', p.bone, 20)) + mEyes(p, 24, -36, e, 18) + pa('M-10-52a10 10 0 0 1 20 0L21 2a12 12 0 0 1-12 12H-9A12 12 0 0 1-21 2z', p.mz) + rr(-9, -5, 18, 11, 5.5, p.no) },
    nell: { k: 0.178, chin: 0, head: (p, e, up, low) => mir(pa('M30-66C54-88 90-70 87-36C85-6 62 6 40-4z', p.bd) + pa('M42-54C60-68 77-54 75-35C73-16 60-8 44-12z', p.mz)) + pa(DOME, p.hd) + mEyes(p, 29, -37, e) + st(up ? 'M0-26V-80Q2-94 18-92' : low ? 'M0-34Q0-10 24-10H44' : 'M0-32V4Q0 18 16 18', p.hair, up ? 24 : low ? 20 : 26) },
    bo: { k: 0.2, chin: 9, head: (p, e) => mir(`<circle cx="38" cy="-62" r="21" fill="${p.hd}"/><circle cx="39" cy="-63" r="10" fill="${p.mz}"/>`) + pa(DOME, p.hd) + mEyes(p, 24, -40, e) + rr(-28, -27, 56, 37, 18, p.mz) + rr(-12, -22, 24, 16, 8, p.no) },
  };
  const mini = (state, opts = {}) => {
    const a = A[opts.animal] ? opts.animal : 'moss', p = opts.dark ? DARK : LIGHT, m = MINI[a], paw = A[a].hoof ? p.bone : p.hd;
    const head = (x, y, e, up, low) => `<g transform="translate(${x} ${n(y)}) scale(${m.k})">${m.head(p, e, up, low)}</g>`;
    const bar = (c) => rr(0.8, 24.1, 30.4, 2.2, 0.9, c) + rr(3, 19.6, 3.8, 11.2, 1.4, c) + rr(25.2, 19.6, 3.8, 11.2, 1.4, c);
    const hands = rr(8, 23, 3.8, 4.2, 1.5, paw) + rr(20.2, 23, 3.8, 4.2, 1.5, paw), chin = m.chin * m.k;
    const art = {
      idle: () => rr(9.5, 20, 13, 10.8, 3.5, p.bd) + bar(p.hair) + hands + head(16, 24 - chin, a === 'otto' ? 0.6 : 0.95),
      rest: () => rr(9, 20, 14, 10.8, 4, p.bd) + rr(7.4, 26.2, 5.8, 4.6, 2.2, paw) + rr(18.8, 26.2, 5.8, 4.6, 2.2, paw) + head(16, 24.5 - chin * 0.6, 0.22),
      go: () => rr(9.8, 15, 12.4, 12, 3.5, p.bd) + rr(10.4, 25, 4.4, 5.8, 1.6, paw) + rr(17.2, 25, 4.4, 5.8, 1.6, paw) + bar(p.bar) + head(16, 19, 1, 1),
      best: () => `<circle cx="16" cy="16" r="15.2" fill="${p.bar}"/>` + head(16, 24.5 - chin * 0.5, 'happy', 1),
      off: () => pa('M10 30.8V24C10 18 15 16.5 21 16.5C27.5 16.5 31.2 21 31.2 26.5V29a1.8 1.8 0 0 1-1.8 1.8z', p.bd) + head(a === 'moss' ? 15.6 : a === 'nell' || a === 'bram' ? 15 : 12.6, 30.8 - (a === 'otto' ? 5.2 : chin), 0, 0, 1),
    };
    return svg((art[state] ?? art.idle)(), `is-${state} k-mini-${state} a-${a}`, 32);
  };
  TL['mini-idle'] = { dur: 5.5, ey: BLINK }; TL['mini-go'] = { dur: 4, ey: BLINK };


  add('hard-bram', { ...TL.hard.base, hr: -7, hx: -3 }, TL.hard.s, 4.5, TL.hard.frames.map(([t, c]) => [t, c.hr ? { hr: -5.5, hy: 1 } : c]), { ey: BLINK }); // leans the other way: the horn would hide its hoof

  /* css: one animation per moving part; parts that stay still get none */
  const NAME = 'bd-crew-';
  const pct = (t) => n(t * 100) + '%';
  /* leaves out the functions a part never uses, so the css stays small */
  const short = (list) => {
    const has = (f) => list.some(([, t]) => f(t)), r = has((t) => Math.abs(t.r) > 0.05), s = has((t) => Math.abs(t.sx - 1) > 0.002 || Math.abs(t.sy - 1) > 0.002);
    return (t) => `translate(${n(t.x)}px,${n(t.y)}px)${r ? ` rotate(${n(t.r)}deg)` : ''}${s ? ` scale(${f2(t.sx)},${f2(t.sy)})` : ''}`;
  };
  const rules = () => {
    let out = ''; const seen = new Map();
    const emit = (key, part, list, tl) => {
      let last = null; // never turn the long way round
      list = list.map(([t, x, e]) => { let r = x.r; if (last !== null) r -= Math.round((r - last) / 360) * 360; last = r; return [t, { ...x, r }, e]; });
      const str = short(list), v = list.map(([, t]) => str(t)); if (v.every((x) => x === v[0])) return;
      list = list.filter((_, i) => !(i && i < v.length - 1 && v[i] === v[i - 1] && v[i] === v[i + 1])); // a hold needs two frames, not more
      const body = list.map(([t, v, e]) => `${pct(t)}{transform:${str(v)}${e && e !== 'io' ? `;animation-timing-function:${e === 'lin' ? 'linear' : `cubic-bezier(${EASE[e]})`}` : ''}}`).join('');
      if (!seen.has(body)) { seen.set(body, NAME + key + '-' + part); out += `@keyframes ${seen.get(body)}{${body}}\n`; } // equal motions share one set of keyframes
      out += `.bd-crew.k-${key} .p-${part}{animation:${seen.get(body)} ${tl.once ? `${tl.dur}s 1 both` : `calc(var(--k,1)*${tl.dur}s) infinite`};animation-timing-function:cubic-bezier(${EASE.io})}\n`;
    };
    for (const [key, tl] of Object.entries(TL)) {
      const parts = {};
      const put = (t, q, e, only) => { const o = solve(q); for (const k in o) if (!only || only.includes(k)) (parts[k] ??= []).push([t, o[k], e]); };
      const FINE = ['sn', 'th', 'to'];
      tl.frames?.forEach(([t, ch, e], i) => {
        const q = { ...tl.base, ...ch }, nx = tl.frames[i + 1]; put(t, q, e);
        if (tl.fine && nx) { // legs follow hips and feet exactly: sample them along the same easing
          for (const k of FINE) parts[k].at(-1)[2] = 'lin';
          const q2 = { ...tl.base, ...nx[1] }, E = bez(EASE[e ?? 'io']);
          const N = JSON.stringify(q) === JSON.stringify(q2) ? 1 : tl.fine; for (let j = 1; j < N; j++) { const w = E(j / N), m = {}; for (const k in q) m[k] = q[k] + (q2[k] - q[k]) * w; put(t + (nx[0] - t) * j / N, m, 'lin', FINE); }
        }
      });
      for (const k of ['ey', 'l1', 'l2', 'l3', 'tr', 'er', 'wk', 'dc', 'bw', 'ba', 'ar', 'fa', 'hd', 'bo', 'mu']) if (Array.isArray(tl[k])) parts[k] = tl[k];
      for (const k in parts) emit(key, k, parts[k], tl);
    }
    return out;
  };

  /* ---------- draw ---------- */
  const svg = (inner, cls, box = 240) => `<svg class="bd bd-crew ${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${inner}</svg>`;
  const draw = (state, opts = {}) => {
    const a = A[opts.animal] ? opts.animal : 'moss', p = opts.dark ? DARK : LIGHT;
    const st0 = state === 'lift' ? (opts.lift ?? 'squat') : state, key = TL[`${st0}-${a}`] ? `${st0}-${a}` : st0;
    const tl = TL[key] ?? TL['idle-moss'], s = { ...tl.s, ...tl.by?.[a] }; let q = tl.base;
    if (state === 'rest') { const r = Math.max(0, Math.min(1, opts.progress ?? 0.6)); s.e = r * (A[a].eye); }
    if (s.plate) s.behind = plate(p);
    if (s.side) s.beside = `<g transform="translate(82 -38)"><circle r="38" fill="${p.hair}"/><circle r="28" fill="none" stroke="${p.bone}" stroke-width="3"/><circle r="6" fill="${p.bone}"/></g>`;
    return svg(tl.paint ? tl.paint(p, a) : figure(q, a, p, s), `is-${state} k-${key} a-${a}`);
  };
  const css = `.bd-crew{overflow:visible}.bd-crew g{transform-origin:0 0;transform-box:view-box}\n${Object.keys(A).map((a) => `.bd-crew.a-${a}{--k:${A[a].tempo}}`).join('')}\n${rules()}@media (prefers-reduced-motion:reduce){.bd-crew,.bd-crew *{animation:none!important}}`;

  /* ---------- the sheet ---------- */
  const px = (s, w) => s.replace('<svg', `<svg width="${w}" height="${w}" style="display:block"`);
  const row = (items, gap = 0) => `<div style="display:flex;gap:${gap}px;align-items:flex-start;justify-content:space-between">${items.join('')}</div>`;
  const cap = (b, t) => `<div style="font-size:13px;line-height:1.3;color:#64625C;padding:6px 4px 0"><b style="display:block;font-size:16px;color:#191917">${b}</b>${t}</div>`;
  const keys = Object.keys(A);
  const cast = row(keys.map((a) => `<div style="width:122px">${px(draw('idle', { animal: a }), 122)}${cap(A[a].name, `${A[a].kind[0].toUpperCase() + A[a].kind.slice(1)}. ${A[a].temper}`)}</div>`));
  const minis = row(['idle', 'go', 'off'].map((k) => `<div style="display:flex;gap:7px">${keys.map((a) => px(mini(k, { animal: a }), 28)).join('')}</div>`), 34);
  const three = (state, l) => row(l.map(([a, t]) => `<div style="width:200px">${px(draw(state, { animal: a }), 200)}${cap(A[a].name, t)}</div>`));

  (window.BUDDIES ??= {}).crew = {
    id: 'crew',
    name: 'Moss',
    idea: 'Pick your buddy: the logo dome with one pale shape and one thing on top becomes a highland cow, a walrus, a ram, an elephant or a bear.',
    grows: 'It needs no new data: the eyes open as the rest passes, the bar turns clay when the next set is up, and a new best raises the plate behind it.',
    good: 'You choose who trains with you, and one shared body gives every animal every state, so a new one costs a head and not a whole character.',
    bad: 'Five characters give the app five faces, so the bond with the one in the logo is thinner than with a single buddy.',
    css, draw, mini,
    notes: {
      idle: 'Sits behind a grey bar, chin on it. Blinks, tilts its head.',
      lift: 'Does the lift with you, slowly. The bar is clay: now.',
      done: 'Holds out a hoof. One bump, then still.',
      rest: 'Sits, breathes and chews. Eyes open as the rest passes.',
      go: 'On its feet, bar turned clay. Blows the hair from its eyes.',
      best: 'One jump, arms wide, and the plate rises behind it.',
      hard: 'Sits down beside you, one hoof on the plate.',
      off: 'Asleep, chin on the floor. No bar in sight.',
    },
    extras: [
      { title: 'The crew', note: 'One dome, one pale shape, one thing on top. Temperament shows in posture and timing; these words are only for the picker.', html: cast },
      { title: 'The same moment, their own way', note: 'Top: rest is over. Bottom: a new best.', html: three('go', [['moss', 'Blows the hair out of its eyes.'], ['otto', 'One lid up, one flipper at the bar.'], ['bram', 'Cannot stand still.']]) + '<div style="height:18px"></div>' + three('best', [['moss', 'One big jump.'], ['otto', 'One flipper, and its only smile.'], ['nell', 'Trunk up, ears wide.']]) },
      { title: 'Minis at 28 px', note: 'Before the session, rest is over, rest day.', html: minis },
    ],
    animals: keys.map((a) => ({ id: a, name: A[a].name, kind: A[a].kind, temper: A[a].temper })),
  };
})();
