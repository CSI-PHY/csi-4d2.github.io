/* Why 4D-agent? | joint v2 (live draft)
   Three interactive panels:
   (1) Sprite player for PhysCodeGym p01 across three raw coding agents,
   (2) SVG scatter of 90 real synthetic raw runs (dep200/partial.jsonl, verified 90/90),
   (3) Synced before/after real videos on PhysCodeGym p43 and p48 (referenced in place).
   Pauses off screen and respects prefers-reduced-motion. */
(() => {
  'use strict';
  const section = document.getElementById('why-4d-agent');
  if (!section) return;
  const $ = (s, el = section) => el.querySelector(s);
  const $$ = (s, el = section) => [...el.querySelectorAll(s)];
  const FREEZE = new URLSearchParams(location.search).has('freeze');
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => FREEZE || reduceMq.matches;

  /* 1. collision sprite player (26 real frames: f100..f150 step 2; 13x2 grid) */
  const N = 26, COLS = 13, IMPACT = 13, AFTER = 25;
  const diverge = $('#diverge');
  const shots = $$('.shot', diverge).map((el) => ({ row: el.dataset.row, frame: $('.shot-frame', el), say: $('.say', el) }));
  const stops = $$('.segmented button', diverge);
  const toggle = $('#diverge-toggle');
  const REF_SAY = ['Red ball waits', 'Cue ball strikes', 'Red ball drops in'];
  const BAD_FROM = { astra: AFTER, neon: IMPACT, opus: IMPACT };
  let idx = AFTER, playing = false, visible = false, clock = 0, last = 0, raf = 0;

  function show(i) {
    idx = i;
    const x = (i % COLS) / (COLS - 1) * 100, y = Math.floor(i / COLS) * 100;
    const phase = i < 10 ? 0 : i < 21 ? 1 : 2;
    for (const s of shots) {
      s.frame.style.backgroundPosition = `${x}% ${y}%`;
      if (s.row === 'input') { s.say.textContent = REF_SAY[phase]; continue; }
      const bad = i >= BAD_FROM[s.row];
      s.say.textContent = bad ? s.say.dataset.bad : 'Matches the input';
      s.say.classList.toggle('is-bad', bad);
      s.say.classList.toggle('is-ok', !bad);
    }
    stops.forEach((b, k) => b.setAttribute('aria-pressed', String(k === phase)));
  }
  const HOLD_IN = 0.8, FPS = 10, HOLD_OUT = 2.0, SPAN = HOLD_IN + (N - 1) / FPS + HOLD_OUT;
  function frameAt(t) {
    const u = t % SPAN;
    if (u < HOLD_IN) return 0;
    return Math.min(N - 1, Math.floor((u - HOLD_IN) * FPS));
  }
  function tick(now) {
    raf = 0;
    if (!(playing && visible)) return;
    clock += Math.min(0.1, (now - last) / 1000); last = now;
    const f = frameAt(clock);
    if (f !== idx) show(f);
    raf = requestAnimationFrame(tick);
  }
  function kick() { if (playing && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function setPlaying(on) {
    playing = on;
    toggle.classList.toggle('is-paused', !on);
    toggle.setAttribute('aria-label', on ? 'Pause' : 'Play');
    kick();
  }
  toggle.addEventListener('click', () => {
    if (!playing) clock = idx === AFTER ? 0 : HOLD_IN + idx / FPS;
    setPlaying(!playing);
  });
  stops.forEach((b) => b.addEventListener('click', () => { setPlaying(false); show(Number(b.dataset.stop)); }));
  show(AFTER);
  clock = HOLD_IN + (N - 1) / FPS;
  setPlaying(!still());

  /* 2. scatter of 90 real synthetic raw runs (verified 90/90 against dep200/partial.jsonl) */
  const RUNS = [["B_01",0.7107,0.8813,1],["B_02",0.8191,0.675,1],["B_03",0.8352,0.8267,1],["B_04",0.9493,0.7941,1],["B_05",0.996,0.8984,1],["B_06",0.732,0.7603,1],["B_07",0.8443,0.8663,1],["B_08",0.196,0.8043,1],["B_09",0.1673,0.874,1],["B_10",0.8164,0.8503,1],["B_11",0.7803,0.2054,1],["B_12",0.9166,0.7338,1],["B_13",1.0,0.8792,1],["B_14",0.5617,0.8577,1],["B_15",0.8056,0.4692,1],["B_16",0.7114,0.757,1],["B_17",0.7151,0.7956,1],["B_19",0.5831,0.8265,1],["B_20",0.8532,0.7877,1],["B_21",0.9812,0.8702,1],["B_23",0.9967,0.9174,1],["B_24",0.9447,0.1442,1],["B_25",0.6454,0.8716,1],["B_26",0.9385,0.3898,1],["B_27",0.8407,0.744,1],["B_28",0.8905,0.8868,1],["B_29",0.0026,0.821,1],["B_30",0.9934,0.9503,1],["B_31",0.8618,0.8014,1],["B_32",0.9992,0.9321,1],["B_33",0.8085,0.8301,1],["CK_01",0.9999,0.6719,1],["CK_02",0.5222,0.2967,1],["CK_03",0.0339,0.6232,1],["CK_04",0.8229,0.7213,1],["CK_05",0.9638,0.8309,1],["CK_06",0.7884,0.5762,1],["CK_07",0.6808,0.482,1],["CK_08",0.8614,0.8726,1],["CK_09",0.5969,0.5191,1],["G_01",0.9501,0.8067,1],["G_02",0.5692,0.848,1],["G_03",0.9379,0.7349,1],["G_04",0.4284,0.8887,1],["G_05",0.4605,0.8163,1],["G_06",0.9921,0.8372,1],["G_08",0.9425,0.8389,1],["G_09",0.9491,0.8157,1],["G_10",0.9377,0.8741,1],["G_11",0.8915,0.8547,1],["G_12",0.9215,0.5573,1],["G_13",0.8299,0.4633,1],["G_14",0.9642,0.6092,1],["G_15",0.7127,0.7609,1],["G_16",0.9771,0.8469,1],["HM_01",0.9848,0.7122,1],["HM_02",0.3069,0.787,1],["HM_03",0.8384,0.7103,1],["HM_04",0.5031,0.7384,1],["HM_05",0.9424,0.7522,1],["HM_06",0.9397,0.8585,1],["HM_07",0.8839,0.8357,1],["LI_01",0.706,0.7609,1],["LI_02",0.8659,0.6238,1],["LI_03",0.7612,0.8982,1],["LI_05",0.5855,0.6919,1],["LI_07",0.7333,0.6154,1],["LI_08",0.871,0.8636,1],["LI_09",0.4483,0.6765,1],["ML_01",0.6945,0.828,1],["ML_02",0.8561,0.8448,1],["ML_03",0.8512,0.8049,1],["ML_04",0.9283,0.709,1],["PF_01",0.9169,0.7005,1],["PF_02",0.9431,0.9204,1],["PF_03",0.8622,0.8287,1],["PF_04",0.3482,0.4454,1],["PF_05",0.5878,0.7342,1],["PF_06",0.4015,0.6627,1],["PF_07",0.6995,0.9253,1],["PF_08",0.6159,0.8584,1],["PF_09",0.5631,0.4619,1],["S_01",0.9268,0.7939,1],["S_02",0.0,0.0,0],["S_03",0.9511,0.5616,1],["TM_01",0.5488,0.6839,1],["TM_02",0.9804,0.7841,1],["TM_03",0.9001,0.8015,1],["Z_01",0.9205,0.6734,1],["Z_02",0.9767,0.8224,1]];
  const STAR = 'B_24', STAR_LOOK = 0.98;
  const plot = $('#plot'), svg = $('#plot-svg'), tip = $('#plot-tip');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, text) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const f2 = (v) => v.toFixed(2);
  function drawPlot() {
    const W = plot.clientWidth, H = plot.clientHeight;
    if (!W || !H) return;
    const L = 46, R = 12, T = 10, B = 38;
    const X = (v) => L + v * (W - L - R), Y = (v) => H - B - v * (H - T - B);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    for (const v of [0.5, 1]) {
      svg.append(el('line', { class: 'grid-line', x1: X(v), y1: Y(0), x2: X(v), y2: Y(1) }));
      svg.append(el('line', { class: 'grid-line', x1: X(0), y1: Y(v), x2: X(1), y2: Y(v) }));
    }
    svg.append(el('line', { class: 'diag', x1: X(0), y1: Y(0), x2: X(1), y2: Y(1) }));
    svg.append(el('line', { class: 'axis-line', x1: X(0), y1: Y(0), x2: X(1), y2: Y(0) }));
    svg.append(el('line', { class: 'axis-line', x1: X(0), y1: Y(0), x2: X(0), y2: Y(1) }));
    for (const v of [0, 0.5, 1]) {
      svg.append(el('text', { class: 'tick', x: X(v), y: Y(0) + 15, 'text-anchor': v === 0 ? 'start' : v === 1 ? 'end' : 'middle' }, v === 0.5 ? '0.5' : String(v)));
      if (v) svg.append(el('text', { class: 'tick', x: X(0) - 7, y: Y(v) + 4, 'text-anchor': 'end' }, v === 0.5 ? '0.5' : '1'));
    }
    svg.append(el('text', { class: 'axis-title', x: (X(0) + X(1)) / 2, y: H - 5, 'text-anchor': 'middle' }, '2D motion score'));
    svg.append(el('text', { class: 'axis-title', x: 11, y: (Y(0) + Y(1)) / 2, 'text-anchor': 'middle', transform: `rotate(-90 11 ${(Y(0) + Y(1)) / 2})` }, '3D motion score'));

    const dots = el('g', {}), hits = el('g', {});
    let star = null;
    for (const [name, a, b, ok] of RUNS) {
      if (name === STAR) { star = [a, b]; continue; }
      const d = el('circle', { class: ok ? 'dot' : 'dot dot--zero', cx: X(a), cy: Y(b), r: 3.3 });
      dots.append(d);
      const h = el('circle', { class: 'hit', cx: X(a), cy: Y(b), r: 8 });
      h.addEventListener('pointerenter', () => { d.classList.add('is-hover'); showTip(X(a), Y(b), `${name} · 2D ${f2(a)} · 3D ${f2(b)}`); });
      h.addEventListener('pointerleave', () => { d.classList.remove('is-hover'); tip.hidden = true; });
      hits.append(h);
    }
    svg.append(dots);
    if (star) {
      const px = X(star[0]), py = Y(star[1]), tx = X(0.7);
      svg.append(el('path', { class: 'leader', d: `M${px - 10} ${py}H${tx + 6}` }));
      svg.append(el('circle', { class: 'star-ring', cx: px, cy: py, r: 9 }));
      svg.append(el('circle', { class: 'star-dot', cx: px, cy: py, r: 3.6 }));
      svg.append(el('text', { class: 'star-name halo', x: tx, y: py - 13, 'text-anchor': 'end' }, 'Billiard break'));
      svg.append(el('text', { class: 'star-meta halo', x: tx, y: py + 2, 'text-anchor': 'end' }, `looks ${f2(STAR_LOOK)} · 2D motion ${f2(star[0])}`));
      svg.append(el('text', { class: 'star-bad halo', x: tx, y: py + 17, 'text-anchor': 'end' }, `3D motion ${f2(star[1])}`));
      const h = el('circle', { class: 'hit', cx: px, cy: py, r: 11 });
      h.addEventListener('pointerenter', () => showTip(px, py, `${STAR} · 2D ${f2(star[0])} · 3D ${f2(star[1])}`));
      h.addEventListener('pointerleave', () => { tip.hidden = true; });
      hits.append(h);
    }
    svg.append(hits);
  }
  function showTip(x, y, text) {
    tip.textContent = text; tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(plot.clientWidth - half, x)) + 'px';
    tip.style.top = y + 'px';
  }
  new ResizeObserver(drawPlot).observe(plot);
  drawPlot();

  /* 3. same backbone, with and without AWI (videos referenced in place) */
  const BASE = '../assets/videos/physcodegym/';
  const POSTER_BASE = 'assets/why/';
  const CLIPS = {
    cards: { dir: 'p43', raw: 'motion 38', ours: 'motion 87', sayRaw: 'Cards skip the fall', sayOurs: 'Cards tumble past the camera' },
    flag: { dir: 'p48', raw: 'motion 0', ours: 'motion 50', sayRaw: 'Flag barely moves', sayOurs: 'Flag ripples in the wind' },
  };
  const pair = $('#pair');
  const vids = { input: $('#vid-input'), raw: $('#vid-raw'), ours: $('#vid-ours') };
  const files = { input: 'input.mp4', raw: 'opus56-raw.mp4', ours: 'opus56-rc2.mp4' };
  const clipBtns = $$('.pair-head .segmented button', pair);
  let pairVisible = false;
  const all = () => Object.values(vids);
  function playPair() { if (pairVisible && !still() && !document.hidden) all().forEach((v) => v.play().catch(() => {})); }
  function pausePair() { all().forEach((v) => v.pause()); }
  function setClip(key) {
    const c = CLIPS[key];
    pausePair();
    for (const k in vids) {
      vids[k].poster = `${POSTER_BASE}${c.dir}_${k}.jpg`;
      vids[k].src = `${BASE}${c.dir}/${files[k]}`;
      vids[k].load();
    }
    $('#score-raw').textContent = c.raw; $('#score-ours').textContent = c.ours;
    $('#say-raw').textContent = c.sayRaw; $('#say-ours').textContent = c.sayOurs;
    clipBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.clip === key)));
    playPair();
  }
  vids.raw.addEventListener('ended', () => { all().forEach((v) => { v.currentTime = 0; }); playPair(); });
  clipBtns.forEach((b) => b.addEventListener('click', () => setClip(b.dataset.clip)));
  function applyMotionPref() {
    vids.raw.controls = vids.ours.controls = reduceMq.matches;
    if (still()) { pausePair(); setPlaying(false); show(AFTER); } else { playPair(); }
  }
  setClip('cards');
  applyMotionPref();
  reduceMq.addEventListener('change', applyMotionPref);

  /* lifecycle: pause off screen */
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { threshold: 0.15 }).observe(diverge);
  new IntersectionObserver(([e]) => { pairVisible = e.isIntersecting; if (pairVisible) playPair(); else pausePair(); }, { threshold: 0.15 }).observe(pair);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausePair(); else { playPair(); kick(); } });
})();
