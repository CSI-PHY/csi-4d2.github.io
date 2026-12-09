/* CSI-4D2 project page. No dependencies. */
(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const apply = (n, a) => { for (const k in a) if (a[k] != null && a[k] !== false) n.setAttribute(k, a[k]); };
  const el = (tag, a = {}, ...kids) => { const n = document.createElement(tag); apply(n, a); n.append(...kids.filter(k => k != null)); return n; };
  const sv = (tag, a = {}, ...kids) => { const n = document.createElementNS(NS, tag); apply(n, a); n.append(...kids); return n; };
  const icon = id => sv('svg', { class: 'ic', 'aria-hidden': 'true' }, sv('use', { href: '#i-' + id }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const MINUS = '−';
  const f4 = v => v == null ? '—' : v.toFixed(4);
  const signed = (v, d = 4, unit = '') => (Number(v.toFixed(d)) === 0 ? '' : v < 0 ? MINUS : '+') + Math.abs(v).toFixed(d) + unit;
  const ARMS = ['Baseline', 'P1+P2', 'P1+P2+P3'];
  const setHash = h => history.replaceState(null, '', h);
  const put = (root, map) => { for (const k in map) { const n = $(`[data-k="${k}"]`, root); if (n) n.textContent = map[k]; } };

  /* Roving-focus radio group */
  function radios(root, onPick) {
    const all = () => $$('[role=radio]', root).filter(b => !b.hidden);
    const set = (b, fire = true) => {
      $$('[role=radio]', root).forEach(x => { x.setAttribute('aria-checked', x === b); x.tabIndex = x === b ? 0 : -1; });
      if (fire) onPick(b.dataset.v, b);
    };
    root.addEventListener('click', e => { const b = e.target.closest('[role=radio]'); if (b) set(b); });
    root.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      const a = all(), i = a.findIndex(x => x.getAttribute('aria-checked') === 'true');
      const b = a[(i + d + a.length) % a.length];
      e.preventDefault(); e.stopPropagation(); set(b); b.focus({ preventScroll: root.id === 'gal-cards' });
    });
    const cur = $('[aria-checked=true]', root); if (cur) set(cur, false);
    return { set: (v, fire) => { const b = all().find(x => x.dataset.v === v); if (b) set(b, fire); } };
  }

  /* Tabs */
  function tabs(root, onPick) {
    const btns = $$('[role=tab]', root);
    const pick = (name, focus) => {
      const b = btns.find(x => x.dataset.tab === name); if (!b) return false;
      btns.forEach(x => {
        const on = x === b;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      root.scrollTo({ left: b.offsetLeft - root.offsetLeft - 20, behavior: reduced ? 'auto' : 'smooth' });
      if (focus) b.focus({ preventScroll: true });
      onPick && onPick(name);
      return true;
    };
    root.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) pick(b.dataset.tab); });
    root.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement);
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
      if (i < 0 || j == null) return;
      e.preventDefault(); pick(btns[(j + btns.length) % btns.length].dataset.tab, true);
    });
    return pick;
  }

  /* ---------- nav ---------- */
  function initNav() {
    const nav = $('#nav');
    const stick = () => nav.classList.toggle('is-stuck', scrollY > 8);
    addEventListener('scroll', stick, { passive: true }); stick();
    const links = $$('.nav__links a');
    const ids = { top: '#top', gaps: '#gaps', architecture: '#gaps', aci: '#aci', gallery: '#gallery', results: '#results', reproduce: '#reproduce' };
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.getAttribute('href') === ids[e.target.id] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    }), { rootMargin: '-40% 0px -55%' });
    Object.keys(ids).forEach(id => io.observe(document.getElementById(id)));
    const menu = $('.nav__menu');
    menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') menu.open = false; });
  }

  /* ---------- terminals ---------- */
  const HL = /(FIT_OK\(2D\)|render=OK|\bIMPACT\b|\bAPEX\b|\bSETTLE\b)|(\bPARAM\b|\bSTRUCT\b|\bAMBIG\b|STATIC_DRIFT|THIN_UNRESOLVED|\bWEAK\b)|(!unobserved|\bHI\b|\bMID\b|\bLOW\b|CI80)/g;
  function paintTerminals() {
    $$('.term pre code').forEach(c => {
      const lines = c.textContent.split('\n');
      c.textContent = '';
      lines.forEach((line, i) => {
        const span = el('span');
        if (/^\$ /.test(line)) { span.className = 't-cmd'; span.textContent = line; }
        else if (/\bnext: /.test(line)) { span.className = 't-next'; span.textContent = line; }
        else {
          let at = 0;
          for (const m of line.matchAll(HL)) {
            span.append(line.slice(at, m.index), el('span', { class: m[1] ? 't-ok' : m[2] ? 't-warn' : 't-blue' }, m[0]));
            at = m.index + m[0].length;
          }
          span.append(line.slice(at));
        }
        c.append(span, i < lines.length - 1 ? '\n' : '');
      });
      // Fade the right edge while there is more to scroll.
      const pre = c.parentNode, t = pre.closest('.term');
      const edge = () => t.classList.toggle('is-over', pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 4);
      pre.addEventListener('scroll', edge, { passive: true });
      new ResizeObserver(edge).observe(pre);
    });
  }

  function initCopy() {
    $$('.copy').forEach(b => {
      b.setAttribute('aria-live', 'polite');
      const code = $('pre code', b.closest('.term, .card'));
      let t;
      b.addEventListener('click', async () => {
        const text = code.textContent.replace(/^\$ /gm, '');
        try { await navigator.clipboard.writeText(text); b.textContent = '已复制'; b.classList.add('is-done'); }
        catch {
          const r = document.createRange(); r.selectNodeContents(code);
          const s = getSelection(); s.removeAllRanges(); s.addRange(r);
          b.textContent = '请按 ⌘C / Ctrl+C';
        }
        clearTimeout(t);
        t = setTimeout(() => { b.textContent = '复制'; b.classList.remove('is-done'); }, 1600);
      });
    });
  }

  /* ---------- lightbox ---------- */
  function initLightbox() {
    const d = $('#lightbox'), img = $('img', d), cap = $('.lb__cap', d);
    const NOTES = {
      p2_analysis: 'P2 空间证据。图 B 只含 P1+P2；图 C 的视场角差值是两种估计之间的差，不等于裸 Agent 的误差。',
      p3_visual_proof: 'P3 验证图。图 D 是历史版本的重新评分，不是本轮 P1+P2+P3 的结果。'
    };
    let opener;
    const open = (src, alt, text, from) => {
      opener = from; d.classList.remove('is-full');
      img.src = src; img.alt = alt || ''; cap.textContent = text || '';
      d.showModal();
    };
    document.addEventListener('click', e => {
      const z = e.target.closest('[data-zoom]');
      if (z) { const i = $('img', z), f = z.closest('figure'); const c = f && $('figcaption:not([hidden])', f);
        return open(i.currentSrc || i.src, i.alt, c ? c.firstChild && [...c.childNodes].filter(n => n.nodeName !== 'BUTTON').map(n => n.textContent).join('').replace('点击放大。', '').replace('点击看全图；', '').trim() : '', z); }
      const s = e.target.closest('[data-zoom-src]');
      if (s) open(`./assets/figures/${s.dataset.zoomSrc}.png`, s.textContent, NOTES[s.dataset.zoomSrc], s);
    });
    img.addEventListener('click', e => { e.stopPropagation(); d.classList.toggle('is-full'); });
    d.addEventListener('click', e => { if (e.target !== img && !e.target.closest('.lb__cap')) d.close(); });
    d.addEventListener('close', () => { img.removeAttribute('src'); if (opener) opener.focus({ preventScroll: true }); });

    radios($('#arch-lang'), v => {
      $$('.fig--arch figcaption').forEach(c => { c.hidden = c.dataset.lang !== v; });
      const a = $('#arch-img'); a.src = `./assets/figures/architecture_${v}.png`;
      a.alt = v === 'cn' ? '架构图从视频输入开始，依次展示观测、写程序、参数反演和验证，再将反馈送回 Agent。' : '英文架构图标出从单目视频输入到独立可执行程序的阶段，以及评分隔离边界。';
    });
  }

  /* ---------- video stage ---------- */
  const stages = [];
  class Stage {
    constructor(root, { pills = false } = {}) {
      this.root = root; this.userPaused = reduced || saveData; this.visible = false; this.events = []; this.fps = 24; this.T = 100;
      this.video = el('video', { muted: '', playsinline: '', loop: '', preload: 'none', tabindex: '-1' });
      this.video.muted = true;
      this.frame = el('div', { class: 'stage__frame' }, this.video, el('i'), el('i'));
      this.labels = el('div', { class: 'stage__labels' });
      this.seg = el('div', { class: 'seg stage__seg', role: 'radiogroup', 'aria-label': '画面' },
        ...['Reference', 'Baseline', 'Ours'].map((t, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': i === 2, 'data-v': i }, t)));
      radios(this.seg, v => this.frame.style.setProperty('--panel', v));
      this.bPlay = el('button', { type: 'button', class: 'ctl__b', 'aria-label': '播放' }, icon('play'));
      this.range = el('input', { type: 'range', min: 0, max: 99, step: 1, value: 0, 'aria-label': '视频帧' });
      this.scrub = el('div', { class: 'scrub' }, this.range);
      this.fno = el('span', { class: 'ctl__f' }, 'f 000/099');
      this.speed = el('div', { class: 'seg seg--s', role: 'radiogroup', 'aria-label': '播放速度' },
        ...[['0.25', '0.25×'], ['0.5', '0.5×'], ['1', '1×']].map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': v === '1', 'data-v': v }, t)));
      this.bLoop = el('button', { type: 'button', class: 'ctl__b', 'aria-label': '循环播放', 'aria-pressed': 'true' }, icon('loop'));
      this.chips = el('div', { class: 'chips', hidden: '' });
      this.read = el('p', { class: 'stage__read' });
      this.pills = pills ? el('div', { class: 'stage__pills', role: 'radiogroup', 'aria-label': '场景' }) : null;
      root.append(...[this.pills, this.labels, this.seg, this.frame,
        el('div', { class: 'ctl' }, this.bPlay, this.scrub, this.fno, this.speed, this.bLoop), this.chips, this.read].filter(Boolean));
      this.bind(); stages.push(this);
    }
    bind() {
      const v = this.video;
      const toggle = () => { if (v.paused) { this.userPaused = false; this.play(); } else { this.userPaused = true; v.pause(); } };
      this.toggle = toggle;
      this.bPlay.addEventListener('click', toggle);
      this.frame.addEventListener('click', toggle);
      this.bLoop.addEventListener('click', () => { v.loop = !v.loop; this.bLoop.setAttribute('aria-pressed', v.loop); });
      radios(this.speed, s => { this.rate = +s; v.playbackRate = +s; });
      this.range.addEventListener('input', () => { this.hold(); this.seek(+this.range.value); });
      this.scrub.addEventListener('click', e => this.tick(e));
      this.chips.addEventListener('click', e => this.tick(e));
      v.addEventListener('play', () => { stages.forEach(s => s !== this && s.video.pause()); this.face(true); this.loopFrame(); });
      v.addEventListener('pause', () => { this.face(false); this.sync(); });
      v.addEventListener('ended', () => { this.userPaused = true; });
      v.addEventListener('seeked', () => this.sync());
      v.addEventListener('loadedmetadata', () => {
        v.playbackRate = this.rate || 1;
        // Servers without HTTP Range support cannot seek. The clips are tiny, so fall back to a blob.
        if (!v.src.startsWith('blob:') && !(v.seekable.length && v.seekable.end(0) > 0)) this.toBlob();
        else if (this.pending != null) { const n = this.pending; this.pending = null; this.seek(n); }
      });
      this.root.addEventListener('keydown', e => {
        const t = e.target;
        if (e.key === ' ' && !t.closest('button')) { e.preventDefault(); toggle(); }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && t.type !== 'range' && !t.closest('[role=radiogroup]')) {
          e.preventDefault(); this.hold(); this.seek(this.cur() + (e.key === 'ArrowRight' ? 1 : -1));
        }
      });
      new IntersectionObserver(([e]) => {
        this.visible = e.isIntersecting && e.intersectionRatio >= .4;
        if (!this.visible) v.pause(); else if (!this.userPaused) this.play();
      }, { threshold: [0, .4] }).observe(this.frame);
    }
    play() { this.video.play().catch(() => {}); }
    hold() { this.userPaused = true; this.video.pause(); }
    async toBlob() {
      const src = this.src;
      try { const b = await (await fetch(src)).blob(); if (src === this.src) { this.video.src = URL.createObjectURL(b); if (!this.userPaused && this.visible) this.play(); } } catch { /* keep streaming source */ }
    }
    face(on) { this.bPlay.replaceChildren(icon(on ? 'pause' : 'play')); this.bPlay.setAttribute('aria-label', on ? '暂停' : '播放'); }
    cur() { return Math.max(0, Math.min(this.T - 1, Math.floor(this.video.currentTime * this.fps + 1e-3))); }
    seek(n) {
      n = Math.max(0, Math.min(this.T - 1, n));
      if (this.video.readyState < 1) { this.pending = n; this.video.preload = 'auto'; this.video.load(); this.paint(n); return; }
      this.video.currentTime = (n + .5) / this.fps; this.paint(n);
    }
    tick(e) {
      const b = e.target.closest('[data-f]'); if (!b) return;
      this.hold(); this.seek(+b.dataset.f);
      this.read.setAttribute('aria-live', 'polite');
    }
    loopFrame() {
      if (this.video.paused) return;
      this.sync(); requestAnimationFrame(() => this.loopFrame());
    }
    sync() { if (!this.video.seeking) this.paint(this.cur()); }
    paint(n) {
      if (n === this.last) return; this.last = n;
      this.range.value = n;
      this.range.style.setProperty('--p', (n / (this.T - 1) * 100).toFixed(2) + '%');
      this.fno.textContent = `f ${String(n).padStart(3, '0')}/${String(this.T - 1).padStart(3, '0')}`;
      let best = null, bd = 2.01;
      this.events.forEach(ev => { const d = Math.abs(ev[2] - n); if (d < bd) { bd = d; best = ev; } });
      if (best !== this.near) { this.near = best; this.say(best); }
    }
    say(ev) {
      $$('.is-on', this.root).forEach(x => x.classList.remove('is-on'));
      this.read.classList.remove('is-in'); void this.read.offsetWidth; this.read.classList.add('is-in');
      if (!ev) { this.read.textContent = this.desc || ''; return; }
      $$(`[data-e="${ev[0]}"]`, this.root).forEach(x => x.classList.add('is-on'));
      this.read.replaceChildren(el('span', {}, `${ev[0]} ${ev[1]}  t=${ev[2].toFixed(2)}`), ev[3]);
    }
    load(id, data, extra) {
      const s = data.scenes.find(x => x.id === id), m = data.videos.find(x => x.scene === id), g = extra.video_geometry;
      this.id = id; this.fps = m.fps; this.T = m.frames; this.desc = s.description; this.last = this.near = undefined; this.pending = null;
      const set = (k, v) => this.frame.style.setProperty(k, v);
      set('--vw', g.w); set('--vh', m.resolution[1]); set('--hd', g.header ? g.header + 1 : 0); set('--pw', g.panel); set('--gap', g.gap);
      this.range.max = m.frames - 1;
      this.labels.replaceChildren(
        el('span', {}, 'Reference'),
        el('span', {}, 'Baseline（无 ACI）', el('b', {}, f4(s.base))),
        el('span', {}, el('i', { class: 'dot' }), 'Ours：P1+P2+P3', el('b', {}, f4(s.p123), el('span', { class: 'pct' }, Math.abs(s.delta_vs_base) < .005 ? '持平' : signed(s.relative_vs_base_pct, 1, '%')))));
      this.events = (extra.events && extra.events[id]) || [];
      $$('.tick', this.scrub).forEach(t => t.remove());
      this.events.forEach(ev => {
        const f = Math.round(ev[2]);
        const b = el('button', { type: 'button', class: 'tick', 'data-f': f, 'data-e': ev[0], title: `${ev[0]} ${ev[1]} t=${ev[2].toFixed(2)}`, 'aria-label': `跳到 ${ev[0]}，${ev[3]}` }, ev[0]);
        b.style.setProperty('--t', ev[2] / (m.frames - 1)); this.scrub.append(b);
      });
      this.chips.hidden = !this.events.length;
      this.chips.replaceChildren(...this.events.map(ev => el('button', { type: 'button', 'data-f': Math.round(ev[2]), 'data-e': ev[0], 'aria-label': `跳到 ${ev[0]}，${ev[3]}` }, ev[0])));
      this.video.poster = './' + s.poster; this.src = './' + s.video; this.video.src = this.src;
      this.video.setAttribute('aria-label', `${id} 三联对比：Reference、Baseline、Ours`);
      this.paint(0);
      this.userPaused = reduced || saveData;
      if (this.visible && !this.userPaused) this.play();
    }
  }

  /* Scenes whose comparison video is actually available */
  const playable = (ids, data) => ids.filter(id => {
    const s = data.scenes.find(x => x.id === id);
    return s && s.video && s.poster && data.videos.some(v => v.scene === id);
  });

  function initHero(st, data, extra) {
    const order = playable(extra.hero_scenes, data);
    st.pills.append(...order.map((id, i) => el('button', { type: 'button', role: 'radio', class: 'pill', 'aria-checked': i === 0, 'data-v': id, title: extra.scene_titles[id] }, id)));
    radios(st.pills, id => st.load(id, data, extra));
    st.load(order[0], data, extra);
  }

  /* Horizontal card rail: native scrolling, plus a slider and arrows that mirror its position */
  function initRail(root) {
    const wrap = $('#gal-wrap'), bar = $('#gal-bar'), slider = $('#gal-slider'), prev = $('#gal-prev'), next = $('#gal-next'), count = $('#gal-count');
    const PAD = 6; let dragging = false;
    const cards = () => $$('.shot', root).filter(b => !b.hidden);
    const max = () => Math.max(0, root.scrollWidth - root.clientWidth);
    const left = b => Math.min(max(), Math.max(0, b.offsetLeft - PAD));
    const go = x => root.scrollTo({ left: x, behavior: reduced ? 'auto' : 'smooth' });
    const nearest = () => cards().reduce((a, b) => Math.abs(left(b) - root.scrollLeft) < Math.abs(left(a) - root.scrollLeft) ? b : a);

    function sync() {
      const m = max(), x = root.scrollLeft, over = m > 2;
      bar.hidden = !over;
      wrap.classList.toggle('can-left', over && x > 2);
      wrap.classList.toggle('can-right', over && x < m - 2);
      prev.disabled = x <= 2; next.disabled = x >= m - 2;
      if (!dragging) slider.value = over ? Math.round(x / m * 1000) : 0;
      const list = cards(), i = list.findIndex(b => b.getAttribute('aria-checked') === 'true');
      count.textContent = `已选 ${i + 1} / ${list.length}`;
      slider.setAttribute('aria-valuetext', count.textContent);
    }
    // Bring the selected card fully into view, stopping on a card edge. fromStart: measure as if the rail were at 0.
    function reveal(fromStart) {
      sync();
      const list = cards(), i = list.findIndex(b => b.getAttribute('aria-checked') === 'true');
      if (i < 0 || !root.clientWidth) return;
      // On wide rails, leave room for the 56px edge fade so it never covers the selected card.
      const peek = root.clientWidth > 600 ? 56 : 0, b = list[i], x = fromStart ? 0 : root.scrollLeft;
      const end = b.offsetLeft + b.offsetWidth + PAD + (i < list.length - 1 ? peek : 0) - root.clientWidth;
      let to = x;
      if (b.offsetLeft - PAD - (i > 0 ? peek : 0) < x) to = left(list[Math.max(0, i - 1)]);
      else if (end > x) { const c = list.find(k => k.offsetLeft - PAD >= end - 1); to = c ? left(c) : max(); }
      if (to !== root.scrollLeft) go(to);
    }
    const step = dir => {
      const list = cards(), span = list.length > 1 ? list[1].offsetLeft - list[0].offsetLeft : root.clientWidth;
      const n = Math.max(1, Math.floor(root.clientWidth / span / 2)), i = list.indexOf(nearest());
      go(left(list[Math.max(0, Math.min(list.length - 1, i + dir * n))]));
    };
    const release = () => {
      if (!dragging) return;
      dragging = false;
      const done = () => { root.classList.remove('is-drag'); sync(); };
      const to = left(nearest());
      if (Math.abs(to - root.scrollLeft) < 1 || reduced) { root.scrollLeft = to; return done(); }
      go(to); setTimeout(done, 450);
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    root.addEventListener('scroll', sync, { passive: true });
    slider.addEventListener('pointerdown', () => { dragging = true; root.classList.add('is-drag'); });
    ['pointerup', 'pointercancel', 'change', 'blur'].forEach(t => slider.addEventListener(t, release));
    slider.addEventListener('input', () => { root.scrollLeft = slider.value / 1000 * max(); });
    slider.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); step(d); }
    });
    new ResizeObserver(sync).observe(root);
    return { reveal };
  }

  function initGallery(st, data, extra) {
    const root = $('#gal-cards'), g = extra.video_geometry;
    const order = playable(extra.gallery_scenes || extra.hero_scenes, data);
    root.append(...order.map((id, i) => {
      const s = data.scenes.find(x => x.id === id), m = data.videos.find(x => x.scene === id);
      const img = el('span', { class: 'shot__img' });
      // Show only the "Ours" panel of the poster, cropped to 16:9 below the baked title bar.
      const panelH = m.resolution[1] - g.header, boxH = g.panel * 9 / 16, x = 2 * (g.panel + g.gap), y = g.header + Math.max(0, (panelH - boxH) / 2);
      img.dataset.src = './' + s.poster;
      img.style.backgroundSize = `${g.w / g.panel * 100}% ${m.resolution[1] / boxH * 100}%`;
      img.style.backgroundPosition = `${x / (g.w - g.panel) * 100}% ${y / (m.resolution[1] - boxH) * 100}%`;
      const flat = Math.abs(s.delta_vs_base) < .005, down = !flat && s.delta_vs_base < 0;
      return el('button', { type: 'button', role: 'radio', class: 'shot', 'aria-checked': i === 0, 'data-v': id, 'data-domain': s.domain },
        img, el('span', { class: 'shot__l' }, id, el('b', { class: down ? 'neg' : null }, flat ? '持平' : signed(s.delta_vs_base_pp, 1, ' pp'))),
        el('span', { class: 'shot__n' }, extra.scene_titles[id], s.is_fluid ? el('span', { class: 'shot__tag' }, '流体 · P4') : null));
    }));
    // Posters are only fetched once the gallery is near the viewport.
    const lazy = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      lazy.disconnect();
      $$('.shot__img', root).forEach(i => { i.style.backgroundImage = `url("${i.dataset.src}")`; });
    }, { rootMargin: '600px 0px' });
    lazy.observe($('#gal-wrap'));
    const rail = initRail(root);
    const show = (id, hash = true) => {
      st.load(id, data, extra);
      const s = data.scenes.find(x => x.id === id), fam = extra.scene_families[id];
      $('[data-g=title]').replaceChildren(el('code', {}, id), extra.scene_titles[id]);
      $('[data-g=cn]').textContent = s.description + s.takeaway;
      $('[data-g=en]').textContent = extra.scene_takeaways_en[id] || '';
      scoreTable($('#gal-table'), s, fam, data);
      if (hash) setHash('#gallery-' + id);
      rail.reveal();
    };
    const cards = radios(root, id => show(id));
    const match = v => order.filter(id => v === 'all' || data.scenes.find(s => s.id === id).domain === v);
    $$('#gal-filter [role=radio]').forEach(b => { b.textContent = `${b.dataset.v === 'all' ? '全部' : b.dataset.v} (${match(b.dataset.v).length})`; });
    const filter = radios($('#gal-filter'), v => {
      const keep = match(v);
      $$('.shot', root).forEach(b => { b.hidden = !keep.includes(b.dataset.v); });
      if ($('[aria-checked=true]', root).hidden) cards.set(keep[0]);
      rail.reveal(true);
    });
    show(order[0], false);
    return id => {
      if (!order.includes(id)) return;
      if ($(`[data-v="${id}"]`, root).hidden) filter.set('all');
      cards.set(id, false); show(id, false);
    };
  }

  /* ---------- tables ---------- */
  const famName = (k, data) => data.aggregates.family_means[k].label;
  const deltaCell = (d, word) => {
    const flat = Math.abs(d) < .005;
    return el('td', { class: flat ? '' : d > 0 ? 'pos' : 'neg' }, (flat && word ? '持平 ' : '') + signed(d));
  };
  function head(cols) {
    return el('thead', {}, el('tr', {}, ...cols.map(c => el('th', { scope: 'col', class: c === 'P1+P2+P3' ? 'is-ours' : null }, c))));
  }
  function scoreTable(t, s, fam, data) {
    const row = (name, v, cls) => el('tr', { class: cls }, el('th', { scope: 'row' }, ...name),
      el('td', {}, f4(v[0])), el('td', {}, f4(v[1])), el('td', { class: 'is-ours' }, f4(v[2])), deltaCell(v[2] - v[0], cls));
    t.replaceChildren(head(['', ...ARMS, 'Δ vs Baseline']), el('tbody', {},
      row(['Overall'], [s.base, s.p12, s.p123], 'is-top'),
      ...Object.entries(fam).map(([k, v]) => row([el('code', {}, k), el('small', {}, famName(k, data))], v))));
  }
  function miniTables(data, extra) {
    $$('[data-mini]').forEach(t => {
      const id = t.dataset.mini, s = data.scenes.find(x => x.id === id);
      const row = (n, v) => el('tr', {}, el('th', { scope: 'row' }, n), el('td', {}, f4(v[0])), el('td', {}, f4(v[1])), el('td', { class: 'is-ours' }, f4(v[2])));
      t.replaceChildren(head(['', ...ARMS]), el('tbody', {}, row('Overall', [s.base, s.p12, s.p123]),
        ...Object.entries(extra.scene_families[id]).map(([k, v]) => row(el('code', {}, k), v))));
    });
  }
  function mainTable(data, extra, scope) {
    const t = $('#table-main'), eight = scope === 'non_fluid_8', A = data.aggregates;
    const line = (first, dom, b, p, o, db, dp, fit, cls) => el('tr', { class: cls }, el('th', { scope: 'row' }, ...first), el('td', { class: 'tl' }, dom),
      el('td', {}, f4(b)), el('td', {}, f4(p)), el('td', { class: 'is-ours' }, f4(o)), el('td', {}, signed(db)), el('td', {}, signed(dp)), el('td', {}, fit));
    const ids = [...extra.scene_order.Synthetic, ...extra.scene_order.Real];
    const body = ids.map(id => {
      const s = data.scenes.find(x => x.id === id);
      const name = el('code', {}, id), linked = playable([id], data).length;
      return line([linked ? el('a', { href: '#gallery-' + id, title: '看重建对比' }, name) : name, el('small', {}, extra.scene_titles[id])], s.domain, s.base, s.p12, s.p123, s.delta_vs_base, s.delta_vs_p12, String(s.fit4d_success_calls), eight && s.is_fluid ? 'is-dim' : null);
    });
    const agg = (name, k) => { const a = A[k]; return line([`${name}（n=${a.n}）`], '', a.base, a.p12, a.p123, a.delta_vs_base, a.delta_vs_p12, ''); };
    const h = head(['场景', '类型', ...ARMS, 'Δ vs Baseline', 'Δ vs P1+P2', 'fit-4d 成功']);
    h.rows[0].cells[1].className = 'tl';
    t.replaceChildren(h, el('tbody', {}, ...body), el('tfoot', {},
      agg(eight ? '8 场非流体均值' : '9 场均值', scope), agg('Synthetic 均值', 'synthetic_4'), agg('Real 均值', eight ? 'real_4_non_fluid' : 'real_5')));
  }
  function famTable(data, extra, scope) {
    const own = extra.scope_extra[scope].family_means;
    const rows = Object.entries(data.aggregates.family_means).map(([k, a]) => {
      const n = own ? own[k].n : a.n, v = own ? own[k].v : [a.base, a.p12, a.p123];
      return el('tr', {}, el('th', { scope: 'row' }, el('code', {}, k), el('small', {}, `${a.label}，n=${n}`)), el('td', {}, f4(v[0])), el('td', {}, f4(v[1])), el('td', { class: 'is-ours' }, f4(v[2])), deltaCell(v[2] - v[0]));
    });
    $('#table-fam').replaceChildren(head(['子项', ...ARMS, 'Δ vs Baseline']), el('tbody', {}, ...rows));
  }

  /* ---------- charts ---------- */
  const COL = ['--c-base', '--c-p12', '--c-p123'].map(v => `var(${v})`);
  function mark(arm, x, y, diamond) {
    const g = sv('g', { class: 'mk' }); g.style.transform = `translate(${x}px,${y}px)`;
    // Baseline is the widest ring, so it still shows as a halo when arms tie.
    const r = diamond ? [6, 4, 5][arm] : [7.5, 4, 5][arm];
    const shape = (rr, a) => diamond ? sv('rect', { x: -rr, y: -rr, width: rr * 2, height: rr * 2, transform: 'rotate(45)', ...a }) : sv('circle', { r: rr, ...a });
    g.append(shape(r + .75, { fill: '#fff' }), arm === 0 ? shape(r - 1, { fill: '#fff', stroke: COL[0], 'stroke-width': 2 }) : shape(r, { fill: COL[arm] }));
    return g;
  }
  function legends() {
    $$('[data-legend]').forEach(l => l.replaceChildren(...ARMS.map((n, i) => {
      const s = sv('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true' },
        i === 0 ? sv('circle', { cx: 7, cy: 7, r: 5.5, fill: '#fff', stroke: COL[0], 'stroke-width': 2 }) : sv('circle', { cx: 7, cy: 7, r: i === 1 ? 4 : 5, fill: COL[i] }));
      return el('span', {}, s, n);
    })));
  }
  const tip = $('#tip');
  function hover(row, item) {
    const show = (x, y) => {
      tip.replaceChildren(el('b', {}, item.name), ...(item.tip || ARMS.map((a, i) => [a, f4(item.v[i])])).map(([k, v]) => el('div', {}, el('span', {}, k), el('span', {}, v))));
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 16)) + 'px';
      tip.style.top = (y + h + 20 > innerHeight ? y - h - 14 : y + 14) + 'px';
    };
    row.addEventListener('pointermove', e => show(e.clientX, e.clientY));
    row.addEventListener('pointerleave', () => { tip.hidden = true; });
    row.addEventListener('focus', () => { const r = row.getBoundingClientRect(); show(r.left + r.width * .4, r.top + r.height * .6); });
    row.addEventListener('blur', () => { tip.hidden = true; });
  }
  const text = (x, y, s, a = {}) => sv('text', { x, y, ...a }, s);

  /* Dot plot shared by the dumbbell chart and the depth chart */
  function dotPlot(host, o) {
    const W = Math.max(280, host.clientWidth), small = W < 600;
    const L = small ? 0 : o.left, R = o.right, rowH = small ? 58 : o.rowH;
    const X = v => L + 8 + (v - o.min) / (o.max - o.min) * (W - L - R - 16);
    let y = 6; const layers = { grid: sv('g'), rows: sv('g') };
    const items = [];
    o.rows.forEach(r => {
      if (r.group) { if (y > 10) y += 12; layers.rows.append(text(0, y + 16, r.group, { class: 'grp' })); y += 26; return; }
      if (r.mean) { y += 6; layers.rows.append(sv('line', { x1: 0, x2: W, y1: y, y2: y, class: 'grid', style: 'stroke:var(--line-strong)' })); y += 4; }
      items.push({ ...r, y }); y += rowH;
    });
    const bottom = y;
    o.ticks.forEach(t => {
      layers.grid.append(sv('line', { x1: X(t), x2: X(t), y1: 0, y2: bottom, class: 'grid' }),
        text(X(t), bottom + 18, t.toFixed(1), { 'text-anchor': 'middle' }));
    });
    layers.grid.append(text(X(o.min), bottom + 40, o.axis, { class: 'tx-sans' }));
    items.forEach(r => {
      const cy = r.y + (small ? rowH - 18 : rowH / 2);
      const g = sv('g', { class: 'row', tabindex: 0, role: 'img', 'aria-label': `${r.name}。` + ARMS.map((a, i) => `${a} ${f4(r.v[i])}`).join('，') });
      g.append(sv('rect', { class: 'hit', x: -8, y: r.y, width: W + 16, height: rowH, rx: 4 }));
      const ly = small ? r.y + 20 : cy + 4.5;
      const id = sv('text', { x: 0, y: ly, class: r.mean ? 'id tx-sans' : 'id' });
      id.append(sv('tspan', r.mean ? { style: 'font-family:var(--sans)' } : {}, r.id));
      if (r.sub) id.append(sv('tspan', { dx: 10, style: 'font-family:var(--sans); fill:var(--ink-3)' }, r.sub));
      g.append(id);
      const bar = sv('line', { x1: 0, x2: 1, y1: 0, y2: 0, stroke: 'var(--line-strong)', 'stroke-width': 2, class: 'mk', 'vector-effect': 'non-scaling-stroke' });
      const place = v => { const a = X(v[0]), b = X(v[2]); bar.style.transform = `translate(${a}px,${cy}px) scaleX(${b - a || .001})`; };
      place(r.v); g.append(bar);
      // Near-ties between the two filled arms split vertically, or the later mark would cover the earlier one.
      const tie = o.split && Math.abs(X(r.v[1]) - X(r.v[2])) < 8 ? 4.5 : 0;
      const ms = [0, 1, 2].map(i => { const k = mark(i, X(r.v[i]), cy + [0, -tie, tie][i], r.mean); g.append(k); return k; });
      const val = r.right != null ? text(W, small ? ly : cy + 4.5, r.right, { class: 'val', 'text-anchor': 'end' }) : null;
      if (val) g.append(val);
      hover(g, r);
      layers.rows.append(g);
      r.node = g; r.val = val; r.label = id;
      r.move = v => { place(v); ms.forEach((k, i) => { k.style.transform = `translate(${X(v[i])}px,${cy}px)`; }); };
    });
    if (o.rightHead && (!small || o.split)) layers.rows.append(text(W, 22, o.rightHead, { class: 'tx-sans', 'text-anchor': 'end', style: 'font-size:13px' }));
    const H = bottom + 50;
    host.replaceChildren(sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, layers.grid, layers.rows));
    return items;
  }
  function onResize(host, draw) {
    let w = 0;
    new ResizeObserver(() => { if (host.clientWidth && Math.abs(host.clientWidth - w) > 1) { w = host.clientWidth; draw(); } }).observe(host);
  }

  function initDepth(extra) {
    const D = extra.depth_error, host = $('#chart-depth');
    onResize(host, () => dotPlot(host, {
      min: 0, max: .9, ticks: [0, .2, .4, .6, .8], left: 190, right: 8, rowH: 40, axis: 'depth_error（越低越好）',
      rows: [...Object.entries(D.rows).map(([id, v]) => ({ id, sub: extra.scene_titles[id], name: `${id} ${extra.scene_titles[id]}`, v })),
        { id: '4 场均值', name: '4 场均值', v: D.mean, mean: true }]
    }));
  }

  function initP3Metrics(extra) {
    const host = $('#chart-p3'), titles = extra.scene_titles; let key = 'emd_step';
    const VIEWS = {
      emd_step: { min: .2, max: .9, ticks: [.2, .3, .4, .5, .6, .7, .8, .9], axis: 'emd_step（越高越好，3D 逐帧点云运动匹配）', mean: '4 场均值' },
      dynamic_iou: { min: 0, max: 1, ticks: [0, .2, .4, .6, .8, 1], axis: 'dynamic_iou（越高越好，动态区域掩膜重合度）', mean: '8 场均值' }
    };
    const row = (id, v, name, more) => ({
      id, name, v, right: signed(v[2] - v[1]), ...more,
      tip: [...ARMS.map((a, i) => [a, f4(v[i])]), ['Δ vs Baseline', signed(v[2] - v[0])], ['Δ vs P1+P2', signed(v[2] - v[1])]]
    });
    const draw = () => {
      const { mean, ...view } = VIEWS[key], { mean: m, ...groups } = extra.p3_metrics[key];
      dotPlot(host, {
        ...view, left: 210, right: 84, rowH: 42, split: true, rightHead: 'Δ vs P1+P2',
        rows: [...Object.entries(groups).flatMap(([group, g]) => [{ group }, ...Object.entries(g).map(([id, v]) => row(id, v, `${id} ${titles[id]}`, { sub: titles[id] }))]),
          row(mean, m, mean, { mean: true })]
      });
    };
    onResize(host, draw);
    radios($('#p3-metric'), v => { key = v; $$('[data-p3v]').forEach(n => { n.hidden = n.dataset.p3v !== v; }); tip.hidden = true; draw(); });
  }

  function initResults(data, extra) {
    const host = $('#chart-main'); let scope = 'non_fluid_8', items = [];
    const meanOf = () => { const a = data.aggregates[scope]; return [a.base, a.p12, a.p123]; };
    const draw = () => {
      const row = id => {
        const s = data.scenes.find(x => x.id === id);
        return { id, sub: extra.scene_titles[id], name: `${id} ${extra.scene_titles[id]}`, v: [s.base, s.p12, s.p123], fluid: s.is_fluid, d: signed(s.delta_vs_base), right: signed(s.delta_vs_base),
          tip: [...ARMS.map((a, i) => [a, f4([s.base, s.p12, s.p123][i])]), ['Δ vs Baseline', signed(s.delta_vs_base)], ['Δ vs P1+P2', signed(s.delta_vs_p12)]] };
      };
      items = dotPlot(host, {
        min: .55, max: 1, ticks: [.6, .7, .8, .9, 1], left: 210, right: 84, rowH: 44, axis: '4DCodeBench overall（越高越好）', rightHead: 'Δ vs Baseline',
        rows: [{ group: 'Synthetic' }, ...extra.scene_order.Synthetic.map(row), { group: 'Real' }, ...extra.scene_order.Real.map(row),
          { id: '均值', name: '均值', v: meanOf(), mean: true, right: ' ' }]
      });
      paint();
    };
    const paint = () => {
      const eight = scope === 'non_fluid_8', A = data.aggregates[scope], m = items.find(i => i.mean), f = items.find(i => i.fluid);
      if (!m) return;
      f.node.classList.toggle('is-dim', eight); f.val.textContent = eight ? '不计入' : f.d;
      m.move(meanOf()); m.val.textContent = signed(A.delta_vs_base);
      m.label.firstChild.textContent = eight ? '8 场均值' : '9 场均值';
      m.node.setAttribute('aria-label', `${eight ? '8' : '9'} 场均值。` + ARMS.map((a, i) => `${a} ${f4(meanOf()[i])}`).join('，'));
      m.name = eight ? '8 场均值' : '9 场均值'; m.v = meanOf();
    };
    const apply = () => {
      const A = data.aggregates[scope];
      put($('#res-kpis'), {
        r1: `${f4(A.base)} → ${f4(A.p123)}`, r1s: `P1+P2 为 ${f4(A.p12)}`,
        r2: signed(A.relative_vs_base_pct, 2, '%'), r2s: `中位数 ${signed(extra.scope_extra[scope].median_pp, 1, ' pp')} · 比 P1+P2 高 ${A.delta_vs_p12_pp.toFixed(2)} pp`,
        r3: A.error_reduction_vs_base_pct.toFixed(1) + '%', r4: A.win_vs_base
      });
      mainTable(data, extra, scope); famTable(data, extra, scope); paint();
    };
    onResize(host, draw);
    radios($('#scope'), v => { scope = v; apply(); });
    apply();
  }

  function initNumbers(data) {
    const A = data.aggregates, n8 = A.non_fluid_8, ck = data.scenes.find(s => s.id === 'CK_04'), L = data.l1_holdout, u = A.tool_usage;
    put($('#hero-kpis'), {
      h1: signed(n8.relative_vs_base_pct, 2, '%'), h1s: `误差降低 ${n8.error_reduction_vs_base_pct.toFixed(1)}% · 全部 9 场 ${signed(A.all_9.relative_vs_base_pct, 2, '%')}`,
      h2: f4(ck.p123), h2s: `Baseline ${f4(ck.base)}`,
      h3: `${u.scenes_with_fit4d_success}/${A.all_9.n}`, h3s: `共 ${u.fit4d_success_calls} 次成功调用`,
      h4: [L.parameter_recovery, L.struct_precision, L.null_false_struct].map(x => x.display).join(' · ')
    });
    put($('#l1-kpis'), { l1: L.parameter_recovery.display, l2: L.struct_precision.display, l2s: `recall ${L.struct_recall.display}`, l3: L.null_false_struct.display, l4: L.nuisance_false_struct.display, l5: L.step_nondegradation.display });
  }

  /* P1 simulator: where do 8 frames land on the measured trajectory? */
  function initSim(extra) {
    const M = extra.ck04_motion, W = 560, H = 320, L = 40, R = 12, T = 30, B = 44;
    const X = t => L + t / 99 * (W - L - R), Y = v => T + (v - 170) / 80 * (H - T - B);
    const at = t => {
      const s = M.segments.find(q => t >= q[0] && t <= q[1]);
      if (s) return s[2] * t * t + s[3] * t + s[4];
      const p = [...M.segments].reverse().find(q => q[1] < t), n = M.segments.find(q => q[0] > t);
      const a = at(p[1]), b = at(n[0]); return a + (b - a) * (t - p[1]) / (n[0] - p[1]);
    };
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'CK_04 物体 A 的像素高度随帧变化，标出三次撞击和八个抽帧位置' });
    [180, 200, 220, 240].forEach(v => svg.append(sv('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }), text(L - 8, Y(v) + 4, v, { 'text-anchor': 'end' })));
    [0, 20, 40, 60, 80, 99].forEach(t => svg.append(text(X(t), H - B + 20, t, { 'text-anchor': 'middle' })));
    svg.append(text(W - R, H - 4, '帧', { class: 'tx-sans', 'text-anchor': 'end' }), text(L, H - 4, '纵轴：物体 A 的像素 y（上方更高）', { class: 'tx-sans' }));
    M.impacts.forEach((t, i) => svg.append(
      sv('line', { x1: X(t), x2: X(t), y1: T - 6, y2: H - B, stroke: 'var(--accent)', 'stroke-width': 1.25 }),
      text(X(t), T - 12, ['E1', 'E3', 'E5'][i], { 'text-anchor': 'middle', style: 'fill:var(--accent-ink);font-weight:500' })));
    M.segments.forEach(s => {
      let d = ''; for (let t = s[0]; t <= s[1]; t += .5) d += (d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(at(t)).toFixed(1);
      svg.append(sv('path', { d, fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': 2, 'stroke-linecap': 'round' }));
    });
    const dots = M.uniform.map(() => { const c = sv('circle', { r: 6, class: 's-dot', 'stroke-width': 2 }); svg.append(c); return c; });
    $('#sim-plot').append(svg);
    const go = mode => {
      const fr = M[mode]; let hits = 0;
      fr.forEach((t, i) => {
        const hit = M.impacts.some(q => Math.abs(q - t) < 1); hits += hit;
        dots[i].style.transform = `translate(${X(t)}px,${Y(at(t))}px)`;
        dots[i].style.fill = hit ? 'var(--accent)' : '#fff'; dots[i].style.stroke = hit ? '#fff' : 'var(--c-base)';
      });
      $('#sim-read').replaceChildren(el('strong', {}, `命中 ${hits}/${M.impacts.length} 次撞击。`),
        ...(mode === 'uniform' ? ['最近的一帧也差 3.4 帧以上。'] : ['Agent 在 ', el('code', {}, 'CK_04'), ' 实际抽的就是这 8 帧。']));
    };
    radios($('#sim-seg'), go); go('uniform');
  }

  function initVerdict() {
    radios($('#verdict-list'), v => $$('.verdict__cards dl').forEach(d => d.classList.toggle('is-on', d.dataset.v === v)));
  }

  /* ---------- preview password gate ---------- */
  const AUTH_KEY = 'csi4d2_auth';
  const PASS_SHA256 = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';
  const PASS_FNV = 0x7238631b;
  const fnv1a = str => {
    const bytes = new TextEncoder().encode(str);
    let h = 2166136261;
    for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0;
    return h;
  };
  async function verifyPass(raw) {
    const v = String(raw || '').trim();
    if (!v) return false;
    if (globalThis.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
      return hex === PASS_SHA256;
    }
    return fnv1a(v) === PASS_FNV;
  }

  /* ---------- boot ---------- */
  let booted = false;
  function bootPage() {
    if (booted) return;
    booted = true;
    const safe = (f, ...a) => { try { return f(...a); } catch (e) { console.error(e); } };
    safe(initNav); safe(paintTerminals); safe(initCopy); safe(initLightbox); safe(initVerdict); safe(legends);
    const pickAci = tabs($('#aci-tabs'));
    const pickRep = tabs($('#rep-tabs'));
    $('#aci-tabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) setHash('#aci-' + b.dataset.tab); });
    $('#aci-tabs').addEventListener('keyup', e => { if (/^Arrow|Home|End/.test(e.key)) setHash('#aci-' + document.activeElement.dataset.tab); });
    const hero = safe(() => new Stage($('#stage-hero'), { pills: true }));
    const gal = safe(() => new Stage($('#stage-gal')));
    let pickScene = () => {};

    const jump = (id, smooth) => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: smooth && !reduced ? 'smooth' : 'auto', block: 'start' }); };
    function route(hash, smooth) {
      let m;
      if ((m = /^#aci-(p\d+)$/.exec(hash)) && pickAci(m[1])) { jump('aci', smooth); return true; }
      if ((m = /^#gallery-(\w+)$/.exec(hash))) { pickScene(m[1]); jump('gallery', smooth); return true; }
      return false;
    }
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'); if (!a) return;
      if (a.dataset.open) pickRep(a.dataset.open);
      const h = a.getAttribute('href');
      if (route(h, true)) { e.preventDefault(); setHash(h); }
    });
    addEventListener('hashchange', () => route(location.hash));
    const relock = $('#relock');
    if (relock) relock.addEventListener('click', () => {
      try { sessionStorage.removeItem(AUTH_KEY); } catch {}
      location.reload();
    });

    Promise.all(['site_data', 'page_extra'].map(n => fetch(`./data/${n}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })))
      .then(([data, extra]) => {
        safe(initNumbers, data);
        safe(initHero, hero, data, extra);
        pickScene = safe(initGallery, gal, data, extra) || pickScene;
        safe(initSim, extra); safe(initDepth, extra); safe(initP3Metrics, extra); safe(initResults, data, extra); safe(miniTables, data, extra);
        if (location.hash) requestAnimationFrame(() => requestAnimationFrame(() => { if (!route(location.hash)) jump(location.hash.slice(1)); }));
      })
      .catch(() => {
        ['#stage-hero', '#stage-gal', '#chart-main', '#chart-depth', '#sim-plot'].forEach(s => $(s).replaceChildren(
          el('p', { class: 'err' }, '数据加载失败，请通过 HTTP 打开本页（例如 ', el('code', {}, 'python3 -m http.server'), '）。')));
      });
  }

  function initGate() {
    if (!document.documentElement.classList.contains('is-locked')) { bootPage(); return; }
    const form = $('#gate-form'), input = $('#gate-input'), err = $('#gate-err');
    if (!form || !input) { document.documentElement.classList.remove('is-locked'); bootPage(); return; }
    input.focus();
    input.addEventListener('input', () => { input.classList.remove('is-bad'); err.hidden = true; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (await verifyPass(input.value)) {
        try { sessionStorage.setItem(AUTH_KEY, '1'); } catch {}
        document.documentElement.classList.remove('is-locked');
        err.hidden = true;
        bootPage();
      } else {
        err.hidden = false;
        input.classList.add('is-bad');
        input.select();
        input.focus();
      }
    });
  }
  initGate();
})();
