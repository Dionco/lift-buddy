{
  const ORDER = ['peek', 'lifter', 'gear', 'grow', 'crew', 'echo'];
  const buddies = ORDER.map((id) => window.BUDDIES?.[id]).filter(Boolean);
  const { css: appCss, scenes } = window.STAGE;
  const $ = (id) => document.getElementById(id);
  const LIFTS = { squat: 'Squat', bench: 'Bench press', deadlift: 'Deadlift' };
  const STATES = { idle: 'Before', lift: 'Lifting', done: 'Set logged', rest: 'Resting', go: 'Rest is over', best: 'New best', hard: 'Missed lift', off: 'Rest day' };
  let copies = 0;
  const draw = (b, state, opts = {}) => b.draw(state, { uid: `c${copies++}`, lift: 'squat', progress: 0.55, ...opts });

  const allCss = buddies.map((b) => b.css).join('\n');
  document.head.append(Object.assign(document.createElement('style'), { textContent: allCss }));

  // Drawings out of view stand still.
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('still', !e.isIntersecting);
  }, { rootMargin: '80px' });

  /* ---------- The phone: real app screens with a buddy in them ---------- */
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  let buddy = buddies.find((b) => b.id === recall('buddy')) ?? buddies[0];
  let at = 0;
  let playing = 0;

  const shadow = $('screen').attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${appCss.replaceAll('Schibsted Grotesk Variable', 'Schibsted Grotesk')}\n${allCss}
    .slot svg{overflow:visible}
    @media (prefers-reduced-motion:no-preference){.slot{animation:arrive .35s cubic-bezier(.2,.8,.3,1)}@keyframes arrive{from{opacity:0;transform:translateY(8px)}}}
    </style><div id="frame"></div>`;

  function showScene() {
    const s = scenes[at];
    // Kilroy's head floats a hair above the loaded bar, as in the logo.
    const scene = buddy.id === 'peek' && s.id === 'best' ? { ...s, slot: { ...s.slot, top: s.slot.top - 3.5 } } : s;
    shadow.getElementById('frame').innerHTML = window.STAGE.phone(scene, draw(buddy, s.state, { dark: s.slot.dark, home: s.id !== 'guide', ...s.opts }));
    $('caption').textContent = s.caption;
    $('note').textContent = (buddy.id === 'peek' && s.id !== 'guide' && IN_BUTTON[s.state]) || buddy.notes[s.state] || '';
    document.querySelectorAll('[data-scene]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.scene === String(at)));
  }
  // In the app Kilroy has no barbell of its own, so it moves a little differently than in the big drawing.
  const IN_BUTTON = {
    idle: 'Its head sticks out of the button. It blinks now and then.',
    rest: 'Sinks into the button. Comes up as the rest runs out.',
    go: 'Stands up tall, once. Then it holds still.',
    hard: 'Leans over to you for this one rest. One slow blink.',
    off: 'Only the top of its head shows. It sleeps.',
  };

  function pickBuddy(id) {
    buddy = buddies.find((b) => b.id === id);
    remember('buddy', id);
    document.querySelectorAll('[data-pick]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.pick === id));
    $('pickName').textContent = buddy.name;
    $('pickIdea').textContent = buddy.idea;
    showScene();
  }
  const go = (i) => { at = (i + scenes.length) % scenes.length; showScene(); };
  function play(on) {
    clearInterval(playing);
    playing = on ? setInterval(() => go(at + 1), 3600) : 0;
    $('play').textContent = on ? 'Stop' : 'Play all';
    $('play').setAttribute('aria-pressed', on);
  }

  $('picker').innerHTML = buddies.map((b) => `<button type="button" data-pick="${b.id}" id="pick-${b.id}">${draw(b, 'idle')}<span>${b.name}</span></button>`).join('');
  $('moments').innerHTML = scenes.map((s, i) => `<button type="button" data-scene="${i}" id="scene-${s.id}">${s.title}</button>`).join('');
  $('picker').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) pickBuddy(b.dataset.pick); });
  $('moments').addEventListener('click', (e) => { const b = e.target.closest('[data-scene]'); if (b) { play(false); go(+b.dataset.scene); } });
  $('prev').addEventListener('click', () => { play(false); go(at - 1); });
  $('next').addEventListener('click', () => { play(false); go(at + 1); });
  $('play').addEventListener('click', () => play(!playing));
  const fit = new ResizeObserver(([e]) => { $('screen').style.transform = `scale(${e.contentRect.width / 390})`; });
  fit.observe($('glass'));

  /* ---------- Six ideas ---------- */
  // [order of the detail pictures, layout]: a tall first picture takes the left side, a wide one the full width.
  const LAYOUT = { peek: [[0, 1, 2], 'tall'], lifter: [[0, 1, 2], 'tall'], gear: [[1, 0, 2], 'tall'], grow: [[0, 1, 2], 'wide1'], crew: [[0, 1], 'rows'], echo: [[1, 0, 2], 'wide1'] };
  const shown = (b) => LAYOUT[b.id][0].map((i) => b.extras[i]).filter(Boolean);
  $('ideas').innerHTML = buddies.map((b) => `
    <article class="idea" id="idea-${b.id}">
      <div class="in">
        <div class="say">
          <h3>${b.name}</h3>
          <p class="lead">${b.idea}</p>
          <p>${b.grows}</p>
          <dl><dt>Strong</dt><dd>${b.good}</dd><dt>Weak</dt><dd>${b.bad}</dd></dl>
          <button type="button" class="pill" data-try="${b.id}">Put ${b.name} in the app</button>
        </div>
        <div class="show">
          <div class="big" data-big="${b.id}">${draw(b, 'idle')}</div>
          <p class="now" data-now="${b.id}">${b.notes.idle ?? ''}</p>
          <div class="states" role="group" aria-label="${b.name}, moments">
            ${Object.entries(STATES).flatMap(([s, label]) => s === 'lift'
              ? Object.entries(LIFTS).map(([l, t]) => `<button type="button" data-b="${b.id}" data-s="lift" data-l="${l}" aria-pressed="false">${t}</button>`)
              : `<button type="button" data-b="${b.id}" data-s="${s}" aria-pressed="${s === 'idle'}">${label}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="in extras ${LAYOUT[b.id][1]}">${shown(b).map((x) => `<figure><div class="panel">${x.html}</div><figcaption><b>${x.title}</b> ${x.note}</figcaption></figure>`).join('')}</div>
    </article>`).join('');
  // Wide drawings keep a readable size on a phone: their panel scrolls sideways.
  document.querySelectorAll('.panel svg').forEach((el) => el.classList.toggle('wide', el.viewBox.baseVal.width > 400));
  $('ideas').addEventListener('click', (e) => {
    const t = e.target.closest('[data-try]');
    if (t) { pickBuddy(t.dataset.try); $('top').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
    const c = e.target.closest('[data-s]');
    if (!c) return;
    const b = buddies.find((x) => x.id === c.dataset.b);
    document.querySelector(`[data-big="${b.id}"]`).innerHTML = draw(b, c.dataset.s, { lift: c.dataset.l });
    document.querySelector(`[data-now="${b.id}"]`).textContent = b.notes[c.dataset.s] ?? '';
    c.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === c));
  });
  document.querySelectorAll('.idea').forEach((el) => watch.observe(el));

  // The recommended buddy, wherever the text shows it.
  document.querySelectorAll('[data-draw]').forEach((el) => {
    const b = buddies.find((x) => x.id === el.dataset.draw);
    if (b) el.innerHTML = draw(b, el.dataset.state, { home: el.dataset.home !== undefined });
  });

  /* ---------- All six at real size ---------- */
  const GLANCE = [['Before', 'idle', 0], ['Rest begins', 'rest', 0.05], ['Nearly over', 'rest', 0.95], ['Rest is over', 'go', 1], ['Missed lift', 'hard', 0.05], ['Trained today', 'off', 0]];
  $('strip').innerHTML = `<div class="row heads" aria-hidden="true">${GLANCE.map(([t]) => `<span>${t}</span>`).join('')}</div>`
    + buddies.map((b) => `<div class="row" role="img" aria-label="${b.name}, small, in six moments"><b>${b.name}</b>${GLANCE.map(([, s, progress]) => `<div class="cell"><div class="fig">${draw(b, s, { progress, home: true })}</div></div>`).join('')}</div>`).join('');
  watch.observe($('strip'));

  /* ---------- One rest, by hand ---------- */
  const kilroy = buddies.find((b) => b.id === 'peek');
  function scrub() {
    const passed = +$('scrub').value, left = 180 - passed, over = left <= 0;
    $('scrubTime').textContent = over ? 'Rest is over' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('scrubHead').innerHTML = draw(kilroy, over ? 'go' : 'rest', { home: true, progress: passed / 180 });
  }
  $('scrub').addEventListener('input', scrub);
  scrub();

  /* ---------- What it costs to download, gzipped kB ---------- */
  const SIZES = [
    ['Drawn in code, moved with CSS', 'my advice', 8, 'var(--clay)', '3 to 8 kB'],
    ['Motion, an animation library', 'works, but nothing here needs it', 38],
    ['Lottie', 'plays ready-made clips, drawn in another program', 51],
    ['three.js, a 3D buddy', 'a lot of code for the same job', 134],
    ['Rive lite', 'needs an extra file the app doesn’t keep offline', 463],
    ['dotLottie', 'same problem offline', 530],
  ];
  $('bars').innerHTML = SIZES.map(([name, why, kb, color, label]) => `<div><span><b>${name}</b><small>${why}</small></span><i style="--w:${(kb / 530) * 100};${color ? `--c:${color}` : ''}">${label ?? kb + ' kB'}</i></div>`).join('');

  pickBuddy(buddy.id);
}
