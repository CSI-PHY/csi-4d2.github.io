/* Why 4D-agent? | mechanism v3.2. No dependencies.
   ?freeze, ?freeze=1|true|yes   static end state for screenshots (no transitions, no RAF, play controls inert)
   &mode=awi                     start with all three columns switched to AWI
   <section class="why-v3" data-asset-base="..."> sets where the JPG stills live (default "assets/").
   Every number below is copied from a source file; see design_note.md. */
(() => {
  'use strict';
  const root = document.querySelector('.why-v3');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs = {}, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const params = new URLSearchParams(location.search);
  const fv = params.get('freeze');
  const FREEZE = fv !== null && ['', '1', 'true', 'yes'].includes(fv.trim().toLowerCase());
  const START = params.get('mode') === 'awi' ? 'awi' : 'raw';
  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => FREEZE || reduceMq.matches;
  if (FREEZE) root.classList.add('is-frozen');

  const ASSET = (root.dataset.assetBase || 'assets/').replace(/\/?$/, '/');
  $$('img[data-wv-asset]').forEach((img) => {
    const want = ASSET + img.dataset.wvAsset;
    if (img.getAttribute('src') !== want) img.setAttribute('src', want);
  });

  /* One short eased tween; draws the end state at once when frozen or under reduced motion. */
  function tween(ms, step) {
    if (still()) { step(1); return () => {}; }
    let raf = 0, t0 = 0;
    const tick = (now) => {
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / ms);
      step(1 - Math.pow(1 - p, 3));
      raf = p < 1 ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);
    return () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  }

  /* ---------- raw / AWI switches (one per column) ---------- */
  const hooks = {};
  function setMode(col, mode) {
    if (col.dataset.mode === mode) return;
    col.dataset.mode = mode;
    $$('.wv-seg button', col).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === mode)));
    if (hooks[col.id]) hooks[col.id](mode);
  }
  $$('.wv-col[data-mode]').forEach((col) => {
    $$('.wv-seg button', col).forEach((b) => b.addEventListener('click', () => setMode(col, b.dataset.set)));
  });

  /* ======================= 01 · sparse frames ======================= */
  /* B_03 (bowling strike, 4DCodeBench, 130 frames at 24 fps).
     flow[t] = Farneback optical-flow speed (mean of top-3% active pixels, px/frame on 240x180 lane crop).
     impacts = real AWI temporal-events output from t1/meta.json: E2 MERGE (21.0), E4 IMPACT (30.92), E7 CONTACT (44.39). */
  const B03 = {
    frames: 130,
    flow: [0.0,0.46,0.22,0.09,0.09,0.14,0.1,0.07,0.09,0.06,0.08,0.09,0.09,0.15,0.07,0.08,0.09,4.58,8.91,19.42,18.95,21.82,15.61,13.49,12.13,9.56,9.21,8.74,7.24,6.15,8.3,7.31,8.08,5.8,3.83,4.53,2.18,2.12,2.76,2.42,2.82,2.78,1.75,1.55,1.47,1.52,1.58,1.58,1.63,1.51,1.51,1.14,1.44,1.5,1.63,1.94,2.72,3.54,5.88,2.91,2.53,2.02,0.94,1.0,1.63,1.9,1.72,1.59,1.34,0.81,0.44,0.82,0.81,1.07,1.23,1.1,0.85,0.68,0.27,0.47,0.7,0.9,1.12,0.95,0.67,0.3,0.36,0.71,0.8,1.06,0.87,0.69,0.41,0.18,0.42,0.55,0.79,0.94,0.89,0.63,0.41,0.24,0.44,0.66,0.8,0.79,0.62,0.45,0.24,0.22,0.4,0.65,0.8,0.75,0.65,0.5,0.34,0.34,0.5,0.65,0.71,0.69,0.46,0.34,0.16,0.28,0.47,0.68,0.7,0.59],
    impacts: [21.0, 30.92, 44.39],
    names: ['Strike', 'Rebound', 'Landing'],
    codes: ['E2 MERGE', 'E4 IMPACT', 'E7 CONTACT'],
    uniform: [0, 18, 37, 55, 74, 92, 111, 129],
    idleRaw: [false, false, false, false, true, true, true, true],
    chosen: [0, 21, 24, 27, 31, 35, 44, 129],
  };
  const HIT_TOL = 1; // frames; page_extra.json:163 hit_tol_frames
  const at = (t) => {
    const i = Math.max(0, Math.min(B03.frames - 1, Math.floor(t)));
    const j = Math.min(B03.frames - 1, i + 1);
    const a = t - i;
    return B03.flow[i] + (B03.flow[j] - B03.flow[i]) * a;
  };
  const hitIndex = (f) => B03.impacts.findIndex((q) => Math.abs(q - f) < HIT_TOL);
  const isHit = (f) => hitIndex(f) >= 0;
  const nearest = (frames, q) => Math.min(...frames.map((f) => Math.abs(f - q)));
  const pad3 = (n) => String(n).padStart(3, '0');

  const measure = $('#wv-measure');
  const sheet = $('#wv-sheet');
  const thumbs = B03.uniform.map((fRaw, i) => {
    const fAwi = B03.chosen[i];
    const hIdx = hitIndex(fAwi);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wv-thumb' + (hIdx >= 0 ? ' is-hit' : '') + (B03.idleRaw[i] ? ' is-idle' : '');
    b.innerHTML =
      `<img data-for="raw" src="${ASSET}b03_f${pad3(fRaw)}.jpg" alt="" width="360" height="270" />` +
      `<img data-for="awi" src="${ASSET}b03_f${pad3(fAwi)}.jpg" alt="" width="360" height="270" />` +
      (hIdx >= 0 ? `<span class="wv-hit"><span class="wv-hit-full">${B03.names[hIdx]}</span><span class="wv-hit-short">#${hIdx + 1}</span></span>` : '') +
      `<span class="wv-fno on-raw">f${fRaw}</span><span class="wv-fno on-awi">f${fAwi}</span>`;
    sheet.append(b);
    return b;
  });
  function labelThumbs() {
    const awi = measure.dataset.mode === 'awi';
    thumbs.forEach((b, i) => {
      const f = (awi ? B03.chosen : B03.uniform)[i];
      const k = hitIndex(f);
      b.setAttribute('aria-label', `Shown frame ${i + 1} of 8: frame ${f}` +
        (awi && k >= 0 ? `, at ${B03.names[k].toLowerCase()} (${B03.codes[k]})` : (!awi && B03.idleRaw[i] ? ', static tail' : '')));
    });
  }

  const tlBox = $('#wv-tl'), tlSvg = $('#wv-tl-svg');
  const CROSS = 'M-2.6 -2.6L2.6 2.6M2.6 -2.6L-2.6 2.6', CHECK = 'M-3 0.2L-0.9 2.4L3.1 -2.3';
  let tl = null, active = -1, pinned = -1, cancelTl = () => {};
  function drawTimeline() {
    const W = tlBox.clientWidth, H = tlBox.clientHeight;
    if (!W || !H) return;
    cancelTl();
    tlSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    tlSvg.replaceChildren();
    const L = 7, R = 7, barH = 12, MAX_V = 23.0;
    const barY = H - 14 - barH, curveTop = 30, curveBot = barY - 10;
    const X = (t) => L + (t / (B03.frames - 1)) * (W - L - R);
    const Y = (v) => curveBot - (Math.min(MAX_V, Math.max(0, v)) / MAX_V) * (curveBot - curveTop);

    const defs = sv('defs');
    const pat = sv('pattern', { id: 'wv-hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    pat.append(sv('rect', { width: 5, height: 5, fill: '#f3f4f6' }), sv('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: '#d1d5db', 'stroke-width': 2 }));
    defs.append(pat);
    tlSvg.append(defs,
      sv('rect', { class: 'tl-gap', x: X(18).toFixed(1), y: curveTop - 4, width: (X(37) - X(18)).toFixed(1), height: (barY - curveTop + 4).toFixed(1), rx: 3 }),
      sv('rect', { class: 'tl-blind', x: L - 4, y: barY, width: W - L - R + 8, height: barH, rx: 3, fill: 'url(#wv-hatch)' }),
      sv('rect', { class: 'tl-seen', x: L - 4, y: barY, width: W - L - R + 8, height: barH, rx: 3 }),
      sv('text', { class: 'tl-axis', x: W - R, y: curveTop - 2, 'text-anchor': 'end' }, 'motion speed'),
      sv('text', { class: 'tl-axis', x: L - 4, y: H - 1 }, 'frame 0'),
      sv('text', { class: 'tl-axis', x: X(65), y: H - 1, 'text-anchor': 'middle' }, '65'),
      sv('text', { class: 'tl-axis', x: W - R + 4, y: H - 1, 'text-anchor': 'end' }, '129'));
    let dLine = '';
    for (let t = 0; t < B03.frames; t += 1) dLine += (t ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(B03.flow[t]).toFixed(1);
    const dArea = `${dLine}L${X(B03.frames - 1).toFixed(1)} ${curveBot.toFixed(1)}L${X(0).toFixed(1)} ${curveBot.toFixed(1)}Z`;
    tlSvg.append(sv('path', { class: 'tl-area', d: dArea }), sv('path', { class: 'tl-curve', d: dLine }));

    const marks = B03.impacts.map((t) => {
      const g = sv('g', { transform: `translate(${X(t).toFixed(2)} 9)` });
      const title = sv('title'), glyph = sv('path', { class: 'tl-mark-glyph' });
      g.append(title, sv('circle', { class: 'tl-mark', r: 6.5 }), glyph);
      tlSvg.append(sv('line', { class: 'tl-imp', x1: X(t), x2: X(t), y1: 16, y2: barY + barH }), g);
      return { title, glyph };
    });
    const guide = sv('line', { class: 'tl-guide', y1: 20, y2: barY + barH });
    tlSvg.append(guide);
    const ticks = B03.uniform.map(() => { const r = sv('rect', { class: 'tl-tick', y: barY - 2, width: 3, height: barH + 4, rx: 1.5 }); tlSvg.append(r); return r; });
    const dots = B03.uniform.map((_, i) => {
      const c = sv('circle', { class: 'tl-dot', r: 4.5 });
      c.addEventListener('pointerenter', () => setActive(i));
      c.addEventListener('pointerleave', () => setActive(pinned));
      tlSvg.append(c);
      return c;
    });
    tl = { X, Y, marks, ticks, dots, guide, pos: null };
    paintTimeline(false);
  }
  /* Dots and ticks move through explicit cx / cy / x attributes (no CSS transform on SVG nodes). */
  function placeDots(pos) {
    pos.forEach((p, i) => {
      tl.dots[i].setAttribute('cx', p.x.toFixed(2));
      tl.dots[i].setAttribute('cy', p.y.toFixed(2));
      tl.ticks[i].setAttribute('x', (p.x - 1.5).toFixed(2));
    });
    tl.pos = pos;
    if (active >= 0) { tl.guide.setAttribute('x1', pos[active].x.toFixed(2)); tl.guide.setAttribute('x2', pos[active].x.toFixed(2)); }
  }
  function paintTimeline(animate) {
    if (!tl) return;
    const awi = measure.dataset.mode === 'awi';
    const fr = awi ? B03.chosen : B03.uniform;
    const to = fr.map((f) => ({ x: tl.X(f), y: tl.Y(at(f)) }));
    cancelTl();
    if (animate && tl.pos) {
      const from = tl.pos;
      cancelTl = tween(520, (e) => placeDots(to.map((p, i) => ({ x: from[i].x + (p.x - from[i].x) * e, y: from[i].y + (p.y - from[i].y) * e }))));
    } else placeDots(to);
    fr.forEach((f, i) => tl.dots[i].classList.toggle('is-hit', isHit(f)));
    B03.impacts.forEach((q, k) => {
      const gap = nearest(fr, q), got = gap < HIT_TOL;
      tl.marks[k].glyph.setAttribute('d', got ? CHECK : CROSS);
      tl.marks[k].title.textContent = `${B03.names[k]} (${B03.codes[k]}) near frame ${q.toFixed(1)}: ` +
        (got ? `sampled, nearest shown frame is ${gap.toFixed(1)} frames away` : `not sampled, nearest shown frame is ${gap.toFixed(1)} frames away`);
    });
    const caught = B03.impacts.filter((q) => nearest(fr, q) < HIT_TOL).length;
    tlSvg.setAttribute('aria-label', `Measured motion speed over 130 frames of B_03 bowling strike with 3 AWI collision events. ${awi ? 'Event-guided' : 'Uniform'} sampling shows frames ${fr.join(', ')} and samples ${caught} of 3 events.`);
    paintActive();
    labelThumbs();
  }
  function paintActive() {
    if (!tl) return;
    tl.dots.forEach((d, i) => d.classList.toggle('is-active', i === active));
    thumbs.forEach((b, i) => b.classList.toggle('is-active', i === active));
    tl.guide.classList.toggle('is-on', active >= 0);
    if (active >= 0 && tl.pos) { tl.guide.setAttribute('x1', tl.pos[active].x.toFixed(2)); tl.guide.setAttribute('x2', tl.pos[active].x.toFixed(2)); }
  }
  function setActive(i) { active = i; paintActive(); }
  thumbs.forEach((b, i) => {
    b.addEventListener('pointerenter', () => setActive(i));
    b.addEventListener('pointerleave', () => setActive(pinned));
    b.addEventListener('focus', () => setActive(i));
    b.addEventListener('blur', () => setActive(pinned));
    b.addEventListener('click', () => { pinned = pinned === i ? -1 : i; setActive(pinned); });
  });
  hooks['wv-measure'] = () => { pinned = -1; active = -1; paintTimeline(true); };

  /* ======================= 02 · one loop, one scale ======================= */
  const FITS = 117;                 // site_data.json:518 objective_evaluations
  const DUR = { raw: 4200, awi: 2600 }, HOLD_MS = 2600;   // schematic pacing only; no clock is shown
  const calib = $('#wv-calibrate');
  const build = $('#wv-build'), lens = $('#wv-lens');
  const toggle = $('#wv-sim-toggle'), replay = $('#wv-sim-replay');
  const ticksSvg = $('#wv-ticks');
  ticksSvg.setAttribute('viewBox', `0 0 ${FITS * 3 - 1} 20`);
  ticksSvg.setAttribute('preserveAspectRatio', 'none');
  const fitTicks = Array.from({ length: FITS }, (_, i) => { const r = sv('rect', { x: i * 3, y: 0, width: 2, height: 20, rx: 0.6 }); ticksSvg.append(r); return r; });

  let elapsed = 0, playing = false, userPaused = false, simVisible = false, raf = 0, last = 0, lit = -1;
  function paintSim() {
    const mode = calib.dataset.mode, p = clamp(elapsed / DUR[mode]);
    build.style.setProperty('--p', mode === 'raw' ? p.toFixed(4) : '1');
    const n = mode === 'awi' ? Math.round(FITS * p) : 0;   // constant rate
    if (n !== lit) { fitTicks.forEach((r, i) => r.classList.toggle('is-on', i < n)); lit = n; }
    lens.classList.toggle('is-fit', mode === 'awi' && p >= 1);
  }
  const running = () => playing && simVisible && !document.hidden && !FREEZE;
  function setToggle() {
    toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('use', toggle).setAttribute('href', playing ? '#wv-i-pause' : '#wv-i-play');
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    elapsed += Math.min(100, now - last);
    last = now;
    if (elapsed >= DUR[calib.dataset.mode] + HOLD_MS) elapsed = 0;
    paintSim();
    raf = requestAnimationFrame(frame);
  }
  function pump() {
    if (running() && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!running() && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  const endState = () => { elapsed = DUR[calib.dataset.mode]; paintSim(); };
  function play(fromStart) {
    if (FREEZE) return;                       // frozen pages never start a loop
    if (fromStart || elapsed >= DUR[calib.dataset.mode]) elapsed = 0;
    playing = true; setToggle(); paintSim(); pump();
  }
  function pause() { playing = false; setToggle(); pump(); }
  toggle.addEventListener('click', () => {
    if (playing) { userPaused = true; pause(); }
    else { userPaused = false; play(false); }
  });
  replay.addEventListener('click', () => { userPaused = false; play(true); });
  hooks['wv-calibrate'] = () => { if (still() || userPaused) { pause(); endState(); } else play(true); };
  new IntersectionObserver((entries) => { simVisible = entries[entries.length - 1].isIntersecting; pump(); }, { threshold: 0.2 }).observe($('#wv-sim'));
  document.addEventListener('visibilitychange', pump);
  reduceMq.addEventListener('change', () => { if (reduceMq.matches) { pause(); endState(); } });
  endState();
  if (still()) setToggle(); else play(true);
  /* Read by the test driver only. */
  root.__wvSim = () => ({ frozen: FREEZE, playing, raf: !!raf, visible: simVisible, elapsed: Math.round(elapsed), lit, fit: lens.classList.contains('is-fit') });

  /* ======================= 03 · looks pass, 3D motion fails ======================= */
  /* docs/research/artifacts/dep200/partial.jsonl:96-185, all 90 synthetic rows:
     [case, dyn2d, dyn3d, overall > 0]. Generated from the file, not typed by hand. */
  const RUNS = [["B_01",0.7107138028612936,0.8813235293615655,1],["B_02",0.8190940634844965,0.6749580328622735,1],["B_03",0.8351518932495183,0.8267460477677183,1],["B_04",0.9492763441052667,0.7940857343587489,1],["B_05",0.9959630492454827,0.898359444108284,1],["B_06",0.7319941546090558,0.7603431935248655,1],["B_07",0.8443104265219866,0.8663387985101768,1],["B_08",0.19601570982620822,0.8042930614452299,1],["B_09",0.1672995012603166,0.8739707720848819,1],["B_10",0.8163501609844981,0.8502894819845075,1],["B_11",0.7802614664981888,0.2053876112150868,1],["B_12",0.9165777616090368,0.7338141005863315,1],["B_13",1.0,0.8791586091277163,1],["B_14",0.5616878519405948,0.8576863562931616,1],["B_15",0.8055819225592108,0.46919968081575486,1],["B_16",0.7114181988122538,0.757011262811011,1],["B_17",0.7150548936404789,0.7955912924900885,1],["B_19",0.5831073312837471,0.826463989563741,1],["B_20",0.8532132325302858,0.7876824847229865,1],["B_21",0.9811934818789945,0.870213173456064,1],["B_23",0.9967132537144091,0.9173788373434331,1],["B_24",0.9447433955389043,0.14421445101013353,1],["B_25",0.6453851535156394,0.8715778003394693,1],["B_26",0.938501088405199,0.3897863341053329,1],["B_27",0.8407201493254447,0.7439661249432415,1],["B_28",0.8905299938071185,0.8867609928215006,1],["B_29",0.0025754199565699073,0.8210021612191332,1],["B_30",0.9933618116369597,0.9502755531684696,1],["B_31",0.8617875931534499,0.8014356854557478,1],["B_32",0.999221713246028,0.9321196285232864,1],["B_33",0.8084620236628646,0.8300609576460337,1],["CK_01",0.9999071167446111,0.6719251923863101,1],["CK_02",0.5221611740583963,0.29667732252745055,1],["CK_03",0.03386856349553078,0.623203942415234,1],["CK_04",0.8229071987416386,0.7212967509116499,1],["CK_05",0.9638015775202876,0.8309266728782663,1],["CK_06",0.7884297321878927,0.5761616505730909,1],["CK_07",0.680837440579391,0.48197294720663186,1],["CK_08",0.8613652335260895,0.8725811255714824,1],["CK_09",0.5969014696141055,0.5191394040681241,1],["G_01",0.9501318143080393,0.8066871424152213,1],["G_02",0.5692402945099998,0.8480369369401013,1],["G_03",0.9378946971614179,0.7348864837395733,1],["G_04",0.42841201257258016,0.8886763670179172,1],["G_05",0.46046407230131176,0.8163058973466918,1],["G_06",0.9920634920634921,0.8371717951389948,1],["G_08",0.9424859124637297,0.8388765347816453,1],["G_09",0.9490762713774702,0.8156812434854215,1],["G_10",0.9377276856254073,0.874066955400033,1],["G_11",0.8915341345344151,0.8546752770755677,1],["G_12",0.9215195755203656,0.5573421455585428,1],["G_13",0.8299063520291432,0.4633229676676885,1],["G_14",0.964212832676923,0.6092150745132101,1],["G_15",0.7127146375708552,0.7608632433178735,1],["G_16",0.977078719268174,0.8468786503461941,1],["HM_01",0.9848406923054007,0.7122411712261156,1],["HM_02",0.30690220702640925,0.7869957581107516,1],["HM_03",0.8383927168337156,0.7103287912424233,1],["HM_04",0.5031056905581774,0.7383594240070165,1],["HM_05",0.942366662883102,0.752214741253027,1],["HM_06",0.9397303475427112,0.8584618997629266,1],["HM_07",0.883883038831399,0.8356660757554955,1],["LI_01",0.7060022384398386,0.7608685407344294,1],["LI_02",0.86594119241559,0.6237949651254924,1],["LI_03",0.7612391001086598,0.8982479485749071,1],["LI_05",0.5855319536966667,0.6918521861259305,1],["LI_07",0.7332661860908446,0.6153867115440911,1],["LI_08",0.8710441819531283,0.863551274789693,1],["LI_09",0.4482968910751284,0.6765295447408792,1],["ML_01",0.6944884176355004,0.8280424346963512,1],["ML_02",0.8560962538296115,0.8448079107601246,1],["ML_03",0.8512230994169273,0.8049236866599049,1],["ML_04",0.9282860528810932,0.7089519707058569,1],["PF_01",0.9168680188026335,0.7005434343923312,1],["PF_02",0.9431087587780285,0.9203652599262011,1],["PF_03",0.8621784242553123,0.828707901973425,1],["PF_04",0.34817752681210723,0.4454250982947705,1],["PF_05",0.5878326812777315,0.7342474447148075,1],["PF_06",0.40148816369166995,0.6627044286346913,1],["PF_07",0.6995150017496928,0.9252610031792096,1],["PF_08",0.6158959907906025,0.8584347066768141,1],["PF_09",0.563078855829181,0.4618678895834432,1],["S_01",0.9267732395301355,0.7939155411156107,1],["S_02",0.0,0.0,0],["S_03",0.9511033735988933,0.5616358433821511,1],["TM_01",0.5487945098170931,0.6838805147536569,1],["TM_02",0.9803851334663354,0.784119954217245,1],["TM_03",0.9000990124024001,0.801492592917365,1],["Z_01",0.9204574693480411,0.6734020192400927,1],["Z_02",0.9766730224966209,0.8224477748550392,1]];
  const B24 = RUNS.find((r) => r[0] === 'B_24');
  const B24_AWI = [0.8609, 0.7848];     // page_extra.json:58,60 third column (2D motion, 3D motion)
  const R_ALL = 0.24, R_NONZERO = 0.11; // Pearson: all 90 rows (0.2412); 89 rows with overall > 0 (0.1079)

  const verify = $('#wv-verify');
  const plotBox = $('#wv-plot'), plotSvg = $('#wv-plot-svg'), tip = $('#wv-tip');
  let plot = null, picked = null, held = null, kbd = -1;
  $('#wv-run-list').append(...RUNS.map((r) => { const li = document.createElement('li'); li.textContent = `${r[0].padEnd(6, ' ')} ${r[1].toFixed(2)}  ${r[2].toFixed(2)}`; return li; }));

  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /* Try each candidate spot and keep the one that covers the fewest data points and no other label. */
  function placeLabel(variants, cands, dots, taken, frame) {
    let best = null;
    variants.forEach((g, vi) => cands.forEach((c, order) => {
      g.setAttribute('text-anchor', c.anchor || 'start');
      const b = g.getBBox();
      const box = { x: b.x + c.x - 3, y: b.y + c.y - 2, w: b.width + 6, h: b.height + 4 };
      let hits = 0, score = (order / cands.length) * 0.6 + vi * 0.3;
      dots.forEach((d) => { if (d.px > box.x - 3 && d.px < box.x + box.w + 3 && d.py > box.y - 3 && d.py < box.y + box.h + 3) hits += 1; });
      score += hits;
      taken.forEach((t) => { if (overlap(box, t)) score += 20; });
      if (box.x < frame.x || box.y < frame.y || box.x + box.w > frame.x + frame.w || box.y + box.h > frame.y + frame.h) score += 40;
      if (!best || score < best.score) best = { g, c, box, score, hits };
    }));
    variants.forEach((g) => { if (g !== best.g) g.remove(); });
    best.g.setAttribute('text-anchor', best.c.anchor || 'start');
    best.g.setAttribute('transform', `translate(${best.c.x.toFixed(1)} ${best.c.y.toFixed(1)})`);
    best.g.dataset.covered = String(best.hits);
    best.g.dataset.clash = String(best.score >= 20);
    taken.push(best.box);
    return best;
  }

  function drawPlot() {
    const W = plotBox.clientWidth, H = plotBox.clientHeight;
    if (!W || !H) return;
    clearPick(true);
    plotSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    plotSvg.replaceChildren();
    const L = 38, R = 8, T = 6, B = 32, PAD = 0.04;   // the axes run a little past 0 and 1 so edge points sit inside the frame
    const X = (v) => L + ((v + PAD) / (1 + 2 * PAD)) * (W - L - R);
    const Y = (v) => H - B - ((v + PAD) / (1 + 2 * PAD)) * (H - T - B);
    const frame = { x: L, y: T, w: W - L - R, h: H - T - B };
    plotSvg.append(sv('rect', { class: 'p-frame', x: frame.x, y: frame.y, width: frame.w, height: frame.h, rx: 4 }));
    [0, 0.5, 1].forEach((v) => plotSvg.append(
      sv('line', { class: 'p-grid', x1: X(v), x2: X(v), y1: frame.y, y2: frame.y + frame.h }),
      sv('line', { class: 'p-grid', x1: frame.x, x2: frame.x + frame.w, y1: Y(v), y2: Y(v) }),
      sv('text', { class: 'p-tick', x: X(v), y: frame.y + frame.h + 13, 'text-anchor': 'middle' }, String(v)),
      sv('text', { class: 'p-tick', x: frame.x - 6, y: Y(v) + 3.5, 'text-anchor': 'end' }, String(v))));
    plotSvg.append(
      sv('text', { class: 'p-title', x: frame.x + frame.w / 2, y: H - 3, 'text-anchor': 'middle' }, '2D motion score'),
      sv('text', { class: 'p-title', transform: `translate(10 ${frame.y + frame.h / 2}) rotate(-90)`, 'text-anchor': 'middle' }, '3D motion score'));

    const pts = RUNS.map((r) => ({ name: r[0], x: r[1], y: r[2], px: X(r[1]), py: Y(r[2]), zero: !r[3], star: r === B24 }));
    pts.forEach((p) => { if (!p.star) plotSvg.append(sv('circle', { class: 'p-dot' + (p.zero ? ' p-dot--zero' : ''), cx: p.px.toFixed(2), cy: p.py.toFixed(2), r: p.zero ? 3.4 : 2.8 })); });
    const star = pts.find((p) => p.star), others = pts.filter((p) => !p.star);
    const blue = { name: 'B_24 (full AWI)', x: B24_AWI[0], y: B24_AWI[1], px: X(B24_AWI[0]), py: Y(B24_AWI[1]), awi: true };
    const taken = [];

    /* B_24 raw: ring, dot and a two-line label */
    const starLab = sv('g', { class: 'p-halo' }), starLab1 = sv('g', { class: 'p-halo' });
    starLab.append(sv('text', { class: 'p-lab', y: 0 }, 'B_24'), sv('text', { class: 'p-lab p-lab--sub', y: 13 }, `3D motion ${star.y.toFixed(2)}`));
    starLab1.append(sv('text', { class: 'p-lab', y: 0 }, `B_24 · 3D ${star.y.toFixed(2)}`));
    plotSvg.append(starLab, starLab1);
    const starSpots = [];
    [-3, 4, 9, -9, -16, 12].forEach((dy) => [14, 20, 28].forEach((dx) => starSpots.push({ x: star.px - dx, y: star.py + dy, anchor: 'end' })));
    placeLabel([starLab, starLab1], starSpots, others, taken, frame);

    /* Pearson r, parked wherever the plot is empty */
    const rLab = sv('g', { class: 'p-halo' });
    const r1 = sv('text', { class: 'p-r', y: 0 });
    r1.append(sv('tspan', {}, 'r'), document.createTextNode(` = ${R_ALL.toFixed(2)}`));
    rLab.append(r1, sv('text', { class: 'p-r p-r--sub', y: 12 }, `${R_NONZERO.toFixed(2)} excl. S_02`));
    plotSvg.append(rLab);
    const rSpots = [];
    [0.44, 0.3, 0.58, 0.18, 0.7].forEach((yy) => [0.02, 0.12, 0.24].forEach((xx) => rSpots.push({ x: X(xx), y: Y(yy) })));
    placeLabel([rLab], rSpots, pts, taken, frame);

    /* B_24 under full AWI: arrow to the measured point (2D 0.86, 3D 0.78), shown in the AWI state */
    const ang = Math.atan2(blue.py - star.py, blue.px - star.px), ux = Math.cos(ang), uy = Math.sin(ang);
    const hx = blue.px - ux * 8, hy = blue.py - uy * 8;
    const awi = sv('g', { class: 'p-awi' });
    const awiLab = sv('g', { class: 'p-halo' }), awiLab2 = sv('g', { class: 'p-halo' });
    awiLab.append(sv('text', { class: 'p-lab p-lab--awi', y: 0 }, `Full AWI: 3D ${blue.y.toFixed(2)} (2D ${blue.x.toFixed(2)})`));
    awiLab2.append(sv('text', { class: 'p-lab p-lab--awi', y: 0 }, 'Full AWI:'), sv('text', { class: 'p-lab p-lab--awi', y: 13 }, `3D ${blue.y.toFixed(2)} (2D ${blue.x.toFixed(2)})`));
    awi.append(awiLab2,
      sv('path', { class: 'p-lift', d: `M${(star.px + ux * 9).toFixed(1)} ${(star.py + uy * 9).toFixed(1)}L${(hx - ux * 5).toFixed(1)} ${(hy - uy * 5).toFixed(1)}` }),
      sv('path', { class: 'p-lift-head', d: 'M0 0L-8 -4L-8 4Z', transform: `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)})` }),
      sv('circle', { class: 'p-lift-dot', cx: blue.px.toFixed(2), cy: blue.py.toFixed(2), r: 4.5 }), awiLab);
    plotSvg.append(awi);
    /* search the open area left of the arrow; spots nearer the arrow come first, so they win ties */
    const awiSpots = [];
    for (let dx = 0; dx <= 96; dx += 6) [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.9].forEach((t) => [4, -4, -10, 10].forEach((dy) => awiSpots.push({ x: star.px + (blue.px - star.px) * t - 11 - dx, y: star.py + (blue.py - star.py) * t + dy, anchor: 'end' })));
    placeLabel([awiLab, awiLab2], awiSpots, others, taken, frame);

    plotSvg.append(
      sv('circle', { class: 'p-ring', cx: star.px.toFixed(2), cy: star.py.toFixed(2), r: 7 }),
      sv('circle', { class: 'p-star', cx: star.px.toFixed(2), cy: star.py.toFixed(2), r: 3 }));
    const ring = sv('circle', { class: 'p-pick', r: 6.5, visibility: 'hidden' });
    plotSvg.append(ring);
    const byPos = (a, b) => a.x - b.x || a.y - b.y || a.name.localeCompare(b.name);
    plot = { W, pts, blue, ring, orderRaw: [...pts].sort(byPos), orderAwi: [...pts, blue].sort(byPos) };
    labelPlot();
  }
  function activeOrder() {
    if (!plot) return [];
    return verify.dataset.mode === 'awi' ? plot.orderAwi : plot.orderRaw;
  }
  function labelPlot() {
    const awi = verify.dataset.mode === 'awi';
    plotSvg.setAttribute('aria-label', '2D motion score against 3D motion score for 90 raw runs on synthetic scenes. ' +
      `Pearson r is ${R_ALL.toFixed(2)}, or ${R_NONZERO.toFixed(2)} without the zero-score run S_02. B_24 scores ${B24[1].toFixed(2)} in 2D and ${B24[2].toFixed(2)} in 3D.` +
      (awi ? ` Under full AWI, B_24 moves to ${B24_AWI[0].toFixed(2)} in 2D and ${B24_AWI[1].toFixed(2)} in 3D.` : '') +
      ' Arrow keys step through the runs; the notes below list all of them.');
  }
  /* Nearest point by SVG coordinate distance; the full-AWI point wins ties and is only offered in the AWI state. */
  const PICK_PX = 16;
  function nearestPoint(x, y) {
    if (!plot) return null;
    let best = null, bd = Infinity;
    plot.pts.forEach((p) => { const d = Math.hypot(p.px - x, p.py - y); if (d < bd) { bd = d; best = p; } });
    if (verify.dataset.mode === 'awi') { const d = Math.hypot(plot.blue.px - x, plot.blue.py - y); if (d <= bd) { bd = d; best = plot.blue; } }
    return bd <= PICK_PX ? best : null;
  }
  function showPick(p) {
    picked = p;
    if (!p) { tip.hidden = true; if (plot) plot.ring.setAttribute('visibility', 'hidden'); return; }
    plot.ring.setAttribute('cx', p.px.toFixed(2)); plot.ring.setAttribute('cy', p.py.toFixed(2)); plot.ring.setAttribute('visibility', 'visible');
    tip.textContent = `${p.name} · 2D ${p.x.toFixed(2)} · 3D ${p.y.toFixed(2)}`;
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(plot.W - half, p.px)) + 'px';
    tip.style.top = p.py + 'px';
  }
  function clearPick(all) { if (all) { held = null; kbd = -1; } showPick(all ? null : held); }
  /* Convert client coordinates via inverse SVG CTM so sub-pixel positions match circle centers exactly. */
  const local = (e) => {
    const ctm = plotSvg.getScreenCTM && plotSvg.getScreenCTM();
    if (ctm && typeof DOMPoint === 'function') {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      return [pt.x, pt.y];
    }
    const b = plotSvg.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  let down = null, lastPointerSelect = 0;
  function commitPick(e) {
    held = nearestPoint(...local(e));
    kbd = held ? activeOrder().indexOf(held) : -1;
    showPick(held);
  }
  plotSvg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showPick(nearestPoint(...local(e)) || held); });
  plotSvg.addEventListener('pointerleave', () => clearPick(false));
  plotSvg.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  plotSvg.addEventListener('pointercancel', () => { down = null; });
  plotSvg.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    lastPointerSelect = performance.now();
    if (moved > 6) return;
    commitPick(e);
  });
  /* Fallback for synthetic assistive clicks without pointer events; never overrides a preceding pointerup. */
  plotSvg.addEventListener('click', (e) => {
    if (performance.now() - lastPointerSelect < 400) return;
    commitPick(e);
  });
  plotSvg.addEventListener('keydown', (e) => {
    if (!plot) return;
    if (e.key === 'Escape') { clearPick(true); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const ord = activeOrder(), n = ord.length;
    if (!n) return;
    kbd = kbd < 0 ? (e.key === 'ArrowRight' ? 0 : n - 1) : (kbd + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    held = ord[kbd];
    showPick(held);
  });
  plotSvg.addEventListener('blur', () => clearPick(true));
  window.addEventListener('resize', () => clearPick(true));
  hooks['wv-verify'] = () => { clearPick(true); labelPlot(); };
  /* Read by the test driver only: point positions in client pixels, and the same picker the pointer uses. */
  root.__wvPlot = () => {
    const b = plotSvg.getBoundingClientRect();
    return { points: plot.pts.map((p) => ({ name: p.name, cx: b.left + p.px, cy: b.top + p.py })), blue: { name: plot.blue.name, cx: b.left + plot.blue.px, cy: b.top + plot.blue.py },
      tip: tip.hidden ? null : tip.textContent, covered: $$('.p-halo', plotSvg).map((g) => +g.dataset.covered), clash: $$('.p-halo', plotSvg).some((g) => g.dataset.clash === 'true') };
  };

  /* ---------- boot ---------- */
  const ro = new ResizeObserver(() => { drawTimeline(); drawPlot(); });
  ro.observe(tlBox); ro.observe(plotBox);
  drawTimeline(); drawPlot();
  if (START === 'awi') $$('.wv-col[data-mode]').forEach((col) => setMode(col, 'awi'));
})();
