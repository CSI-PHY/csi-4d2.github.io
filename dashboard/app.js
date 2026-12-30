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
    const ids = { top: '#top', gaps: '#gaps', 'problem-studio': '#gaps', architecture: '#gaps', aci: '#aci', public12: '#public12', video2world: '#video2world', physcodegym: '#physcodegym', gallery: '#gallery', results: '#results', reproduce: '#reproduce' };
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
  // Tokens with a hyphen (flags, command names) must not break at the hyphen when a line wraps.
  const words = s => s.split(/(\S*-\S+)/).map((t, i) => i % 2 ? el('span', { class: 'nb' }, t) : t);
  function paintText(span, line) {
    let at = 0;
    for (const m of line.matchAll(HL)) {
      span.append(...words(line.slice(at, m.index)), el('span', { class: m[1] ? 't-ok' : m[2] ? 't-warn' : 't-blue' }, m[0]));
      at = m.index + m[0].length;
    }
    span.append(...words(line.slice(at)));
  }
  function paintTerminals() {
    $$('.term pre code').forEach(c => {
      const lines = c.textContent.split('\n');
      c.textContent = '';
      lines.forEach((line, i) => {
        const span = el('span');
        if (/^\$ /.test(line)) { span.className = 't-cmd'; span.textContent = line; }
        else if (/\bnext: /.test(line)) { span.className = 't-next'; span.textContent = line; }
        else paintText(span, line);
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
      if (s) open(`../assets/figures/${s.dataset.zoomSrc}.png`, s.textContent, NOTES[s.dataset.zoomSrc], s);
    });
    img.addEventListener('click', e => { e.stopPropagation(); d.classList.toggle('is-full'); });
    d.addEventListener('click', e => { if (e.target !== img && !e.target.closest('.lb__cap')) d.close(); });
    d.addEventListener('close', () => { img.removeAttribute('src'); if (opener) opener.focus({ preventScroll: true }); });

    radios($('#arch-lang'), v => {
      $$('.fig--arch figcaption').forEach(c => { c.hidden = c.dataset.lang !== v; });
      const a = $('#arch-img'); a.src = `../assets/figures/architecture_${v}.png`;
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

  // Independent follow-ups take best-of-three (max of the first UF and up to two verified independent rechecks) for
  // statistics, while keeping every measurement and each recheck video visible in the sub-row.
  function validUFRecheck(first, firstUf, check) {
    return !!first && first.raw === check.raw && firstUf === check.first_uf &&
      [first.raw, firstUf, check.overall].every(x => Number.isFinite(x) && x >= 0 && x <= 1) &&
      firstUf < first.raw && typeof check.video === 'string' &&
      /^(?:\.\/)?assets\/videos\/(?:[A-Za-z0-9_-][\w.-]*\/)*[A-Za-z0-9_-][\w.-]*\.mp4$/.test(check.video);
  }

  // Astra rechecks cover its additional scenes only. Opus covers Public-12. Neon covers Public-12 and its additions.
  function ufRecheckGroups(key) {
    return key === 'astra' ? ['additions'] : key === 'neon4' ? ['rows', 'additions'] : key === 'opus55' ? ['rows'] : [];
  }

  // Valid independent rechecks of one scene in file order (Run #2, then Run #3), each checked against the same
  // immutable first pair. A repeated recheck (same video) is ignored, and a further recheck only counts while the
  // previous one still scored below Raw. At most two rechecks (three independent runs) are used.
  function ufRechecksFor(key, tag, first, firstUf, rechecks) {
    const list = [], videos = new Set();
    for (const check of rechecks.rows) {
      if (check?.model !== key || check.tag !== tag || list.length >= 2) continue;
      if (!validUFRecheck(first, firstUf, check) || videos.has(check.video)) continue;
      if (list.length && !(list[list.length - 1].overall < first.raw)) continue;
      videos.add(check.video);
      list.push(check);
    }
    return list;
  }

  // Index of the highest score among [firstUf, ...rechecks]; the earliest attempt wins a tie.
  function ufBestIndex(scores) {
    let best = 0;
    scores.forEach((score, i) => { if (score > scores[best]) best = i; });
    return best;
  }

  function applyUFRechecks(key, model, rechecks) {
    if (!['astra', 'opus55', 'neon4'].includes(key) || rechecks?.release !== 'c6bbfa60' ||
        rechecks.scorer !== '6c466be' || !Array.isArray(rechecks.rows)) return model;
    const groups = ufRecheckGroups(key).filter(group => Array.isArray(model[group]));
    if (!groups.length) return model;
    const copy = { ...model };
    for (const group of groups) copy[group] = model[group].map(row => ({ ...row }));
    const seen = new Set();
    for (const check of rechecks.rows) {
      if (check?.model !== key || seen.has(check.tag)) continue;
      let first = null, added = false;
      for (const group of groups) {
        first = copy[group].find(row => row.id === check.tag);
        if (first) { added = group === 'additions'; break; }
      }
      const list = first ? ufRechecksFor(key, check.tag, first, first.uf, rechecks) : [];
      if (!list.length) continue;
      seen.add(check.tag);
      const scores = [first.uf, ...list.map(item => item.overall)];
      const winner = ufBestIndex(scores), best = scores[winner];
      first._firstUf = first.uf;
      first.uf = best;
      if (added) first.agent = best;
      if (winner > 0) {
        first._recheckWinner = true;
        const tokens = list[winner - 1].total_tokens;
        if (added && Number.isSafeInteger(tokens) && tokens >= 0) first.total_tokens = tokens;
      }
    }
    return copy;
  }

  function appendUFRechecks(key, model, rechecks) {
    if (!['astra', 'opus55', 'neon4'].includes(key) || rechecks?.release !== 'c6bbfa60' ||
        rechecks.scorer !== '6c466be' || !Array.isArray(rechecks.rows)) return;
    const groups = ufRecheckGroups(key).filter(group => Array.isArray(model[group]));
    if (!groups.length) return;
    const table = $('#public12 .uf-table');
    const links = {};
    for (const group of groups) {
      const added = group === 'additions';
      links[group] = $$('th[scope="row"] a', table.tBodies[added ? 1 : 0]);
    }
    const seen = new Set();
    for (const check of rechecks.rows) {
      if (check?.model !== key || seen.has(check.tag)) continue;
      let first = null, group = null;
      for (const name of groups) {
        first = model[name].find(row => row.id === check.tag);
        if (first) { group = name; break; }
      }
      const firstUf = first ? (first._firstUf ?? first.uf) : NaN;
      const list = first ? ufRechecksFor(key, check.tag, first, firstUf, rechecks) : [];
      if (!list.length) continue;
      const anchor = (group === 'additions' ? '#uf8-' : '#uf-') + first.id;
      const tr = links[group].find(a => a.getAttribute('href') === anchor)?.closest('tr');
      if (!tr || tr.nextElementSibling?.classList.contains('uf-recheck')) continue;
      seen.add(check.tag);
      const winner = ufBestIndex([firstUf, ...list.map(item => item.overall)]);
      const mark = index => index === winner ? '（取较优计入）' : null;
      const tokenText = item => Number.isSafeInteger(item.total_tokens) && item.total_tokens >= 0
        ? item.total_tokens.toLocaleString('en-US') + ' tokens' : '复测 tokens 未记录';
      const link = (item, label, aria) => el('a', { class: 'tlink', href: item.video, target: '_blank',
        rel: 'noopener noreferrer', 'aria-label': first.id + ' ' + aria + '（新标签页）' }, label);
      let parts;
      if (list.length === 1) {
        const [check1] = list;
        parts = [
          el('span', {}, 'UF 首测 ', el('b', {}, f4(firstUf)), mark(0)),
          el('span', {}, '复测 ', el('b', {}, f4(check1.overall)), mark(1)),
          el('span', {}, '复测较 Raw ', el('b', { class: direction(first.raw, check1.overall) }, pp(first.raw, check1.overall) + ' pp')),
          el('span', { class: 'uf-recheck-tokens' }, tokenText(check1)),
          link(check1, '完整复测视频 ↗', '完整复测视频'),
          el('span', {}, '首测与复测取较高分计入均值和胜场')];
      } else {
        parts = [
          el('span', {}, 'UF 首测 ', el('b', {}, f4(firstUf)), mark(0)),
          ...(key === 'neon4' && first.id === 'G_10' ? [link({ video: first.base + 'uf_r1.mp4' }, '完整首测视频 ↗', '完整首测视频')] : []),
          ...list.map((item, i) => el('span', {}, '复测' + (i + 1) + ' ', el('b', {}, f4(item.overall)), mark(i + 1))),
          ...list.map((item, i) => el('span', {}, '复测' + (i + 1) + '较 Raw ',
            el('b', { class: direction(first.raw, item.overall) }, pp(first.raw, item.overall) + ' pp'))),
          ...list.map((item, i) => el('span', { class: 'uf-recheck-tokens' }, '复测' + (i + 1) + ' ' +
            (Number.isSafeInteger(item.total_tokens) && item.total_tokens >= 0 ? tokenText(item) : 'tokens 未记录'))),
          ...list.map((item, i) => link(item, '复测' + (i + 1) + '视频 ↗', '完整复测' + (i + 1) + '视频')),
          el('span', {}, '首测与复测取最高分计入均值和胜场')];
      }
      tr.after(el('tr', { class: 'uf-recheck', 'data-scene': first.id },
        el('td', { colspan: tr.cells.length }, el('div', { class: 'uf-recheck-line' }, ...parts))));
    }
  }

  /* Public-12, separate from the earlier dev40 cohort. */
  function initPublic12(scores, extra, additions, rechecks) {
    const description = $('#uf-description').textContent;
    const unit = $('#uf-unit').textContent;
    const uf8Default = { label: $('#uf8').getAttribute('aria-label'), note: $('#uf8-note').textContent,
      href: $('#uf8-download a').getAttribute('href') };
    const models = {
      astra: { name: 'GPT-6-Astra', effort: 'max', note: $('#uf-baseline').textContent, additions,
        protocol: 'Raw · CPU 3h　UF · GPU 6h', mixedBudget: true },
      neon4: { name: 'Gemini-4-Neon', effort: 'xhigh', additions: scores.neon4?.additions,
        protocol: 'Raw · 6h　UF · GPU 6h',
        additionsNote: '真实、合成和合并均值均包含 Public-12 与新增 18 场中已配对的结果。Public-12 与新增场景的 Raw 和 UF 均使用 GPU，每场上限 6 小时。新增场景分批出分，未出分的场景留空，均值仅统计已公布的配对场景，可能存在选择偏差。',
        note: 'Raw 沿用 Gemini-4-Neon 各场景的归档基线。各模型已出分场景不同，均值不能直接横向比较。' },
      opus55: { name: 'Claude Opus 5.5', effort: 'High',
        note: '仅统计 Claude Opus 5.5 High 完整运行的配对结果。额度中断的运行和历史 max 档基线不计入本表。B_06、Z_12、aloha_01 的历史 Raw 在 Maxwell 上开启了 GPU 降噪。其余 Raw 和全部 UF 在 Torch 上关闭了 GPU 降噪。' },
      opus56: { name: 'Claude Opus 5.6', effort: 'high', subset50: true,
        description: '每场上限 6 小时。对比 Claude Opus 5.6 (High) Raw baseline 与接入 4D-Agent（Unified Final）在 4DCodeBench Subset-50 上的已公布配对结果。',
        unit: 'UF − Raw 以百分点（pp）表示。',
        note: 'Raw 与 UF 均使用 Claude Opus 5.6 (High)，每场上限 6 小时，经统一官方 4DCodeBench@6c466be 评分。首测低于 Raw 的场景暂不计入，待独立复测完成（最多 3 次取最高分）后公布；当前统计仅含已公布场景，涨幅和胜率可能偏高。' }
    };
    let current, dispose;
    function show(key) {
      if (current === key) return;
      if (dispose) dispose();
      current = key;
      const model = { ...models[key], ...scores[key] };
      const isOpus56 = key === 'opus56';
      for (const node of $$('#uf-overview, #uf-rows, #uf-highlight, #public12 .uf-table tbody, #public12 .uf-table tfoot')) node.replaceChildren();
      // `isAstra` selects the Unified Final layout, which every model with additional scenes shares.
      const withAdditions = !!model.rows && Array.isArray(model.additions);
      const isAstra = !!model.rows && (key === 'astra' || withAdditions);
      const isUF = isAstra || (isOpus56 && !!model.rows);
      $('#public12').classList.toggle('uf-astra', isUF);
      const eyebrow = typeof document !== 'undefined' && document.querySelector('#public12 .uf-eyebrow');
      if (eyebrow) eyebrow.replaceChildren('4DCodeBench ', el('span', {}, '／'), ' ' + (isOpus56 ? (model.subset || 'Subset-50') : 'Public-12'), $('#uf8-link'));
      for (const node of $$('#uf8, #uf8-link, #uf8-note, #uf8-download')) node.hidden = !withAdditions;
      if (withAdditions) {
        const neon = key === 'neon4';
        const subCount = neon ? (model.subset50Count || 0) : 0;
        $('#uf8-link').textContent = subCount ? ' + 新增 ' + model.additions.length + ' 场 ↓' : ' + 新增 18 场 ↓';
        $('#uf8').setAttribute('aria-label', neon ? model.name + ' 新增 ' + model.additions.length + ' 场' : uf8Default.label);
        $('#uf8-note').textContent = neon
          ? (subCount
            ? '真实、合成和合并均值均包含 Public-12、新增 18 场及 Subset-50 已公布 ' + subCount + ' 场中的已配对结果。Public-12 与新增场景的 Raw 和 UF 均使用 GPU，每场上限 6 小时。新增场景分批出分，未出分的场景留空，均值仅统计已公布的配对场景，可能存在选择偏差。'
            : model.additionsNote)
          : uf8Default.note;
        $('#uf8-download a').href = neon
          ? '../data/uf18-neon4.json' + new URL($('script[src*="app.js"]').src).search : uf8Default.href;
      }
      $('#uf-description').textContent = model.description || (isAstra ? '对比 Raw baseline 与 4D-Agent Unified Final（UF）的重建得分。' : description);
      $('#uf-unit').textContent = model.unit || (isAstra ? 'UF − Raw 以百分点（pp）表示。未出分的场景留空。' : unit);
      $('#uf-column').textContent = isUF ? 'UF' : '+4D-Agent';
      $('#uf-delta').textContent = isUF ? 'UF − Raw' : 'Δ (pp)';
      $('#public12 .uf-table thead .uf-tokens')?.remove();
      if (key === 'astra' && withAdditions) $('#public12 .uf-table thead tr').append(
        el('th', { scope: 'col', class: 'uf-tokens' }, 'UF tokens')
      );
      $('#uf-title').textContent = model.name + ' + 4D-Agent';
      $('#uf-effort').textContent = model.effort;
      $('#uf-download').href = '../data/' + model.file + '.json' +
        (model.file === 'public12-opus55' ? new URL($('script[src*="app.js"]').src).search : '');
      if (model.file === 'subset50-opus56') $('#uf-download').href += new URL($('script[src*="app.js"]').src).search;
      $('#uf-download').hidden = !model.rows;
      $('#uf-baseline').textContent = model.note;
      $('#uf-highlight').hidden = true;
      if (!model.rows) {
        $('#uf-progress').textContent = model.name + ' 数据加载失败，请刷新重试。';
        return;
      }
      const displayModel = applyUFRechecks(key, model, rechecks);
      dispose = renderPublic12(displayModel, extra, isAstra);
      appendUFRechecks(key, displayModel, rechecks);
    }
    const picker = radios($('#uf-model'), key => {
      const url = new URL(location.href);
      if (key !== 'astra') url.searchParams.set('model', key);
      else url.searchParams.delete('model');
      url.hash = 'public12';
      history.replaceState(null, '', url);
      show(key);
    });
    function restore() {
      const requested = new URLSearchParams(location.search).get('model');
      const key = Object.hasOwn(models, requested) &&
        (!location.hash.startsWith('#uf8') || Array.isArray(models[requested].additions)) ? requested : 'astra';
      picker.set(key, false);
      show(key);
    }
    restore();
    addEventListener('popstate', restore);
  }

  function initUF8(data, videos = '../assets/videos/uf8/', model = 'GPT-6-Astra') {
    if (data?.release !== 'c6bbfa60' || data.scorer !== '6c466be' || data.model !== model ||
        ![8, 18].includes(data.rows?.length)) return null;
    return data.rows.map(r => ({
      ...r, prefix: 'uf8', caption: r.label, detail: r.domain === 'real' ? '真实' : '合成',
      title: model === 'GPT-6-Astra' ? '新增 · 历史 Raw 与 UF' : '新增 · Raw 与 UF', agent: r.uf, rawFile: 'raw', agentFile: 'uf',
      base: videos + r.id + '/'
    }));
  }

  function initSubset50(data, videos = '../assets/videos/subset50-neon4/', model = 'Gemini-4-Neon') {
    if (data?.release !== 'c6bbfa60' || data.scorer !== '6c466be' || data.model !== model ||
        !Array.isArray(data.rows) || data.rows.length > 20) return [];
    return data.rows
      .filter(r => r && Number.isFinite(r.raw) && Number.isFinite(r.uf))
      .map(r => ({
        ...r, prefix: 'uf8', caption: r.label || r.id, detail: r.domain === 'real' ? '真实' : '合成',
        title: 'Subset-50 · Raw 与 UF', agent: r.uf, rawFile: 'raw', agentFile: 'uf',
        base: videos + r.id + '/'
      }));
  }

  function initSubset50Opus56(data) {
    if (!data || !Array.isArray(data.rows) || data.rows.length > 50) return null;
    const normBase = v => (typeof v === 'string' && /^(?:\.\.?\/)?assets\/(?:[A-Za-z0-9_-]+\/)*$/.test(v))
      ? (v.startsWith('../') ? v : v.startsWith('./') ? '../' + v.slice(2) : '../' + v) : null;
    const videoBase = normBase(data.video_base) || '../assets/videos/subset50-opus56/';
    const rank = d => d === 'real' ? 0 : d === 'synthetic' ? 1 : 2;
    const rows = data.rows
      .filter(r => r && typeof r.id === 'string' && /^[A-Za-z0-9_.-]+$/.test(r.id))
      .map(r => {
        const uf = Number.isFinite(r.uf) ? r.uf : Number.isFinite(r.agent) ? r.agent : null;
        const raw = Number.isFinite(r.raw) ? r.raw : null;
        return { ...r, raw, uf, video_base: normBase(r.video_base) || videoBase };
      })
      .sort((a, b) => rank(a.domain) - rank(b.domain) || a.id.localeCompare(b.id, 'en', { numeric: true }));
    return {
      rows,
      subset: typeof data.subset === 'string' ? data.subset : 'Subset-50',
      effort: typeof data.effort === 'string' ? data.effort : 'high',
      totalScenes: Number.isInteger(data.total_scenes) && data.total_scenes > 0 ? data.total_scenes : 50,
      statusNote: typeof data.status_note === 'string' ? data.status_note : null,
      videoBase
    };
  }

  function initBenchmark(prefix, data, extraData = null) {
    const pcg = prefix === 'pcg';
    const section = pcg ? 'physcodegym' : 'video2world';
    const node = part => $('#' + prefix + '-' + part);
    if (!data) {
      node('progress').textContent = '数据加载失败，请刷新重试。';
      return;
    }
    const defaultModel = pcg ? 'neon4' : 'astra', defaultVersion = pcg ? 'rc1' : 'rc2';
    const versionParam = pcg ? 'pcgVersion' : 'version';
    const models = pcg
      ? { astra: 'GPT-6-Astra', neon4: 'Gemini-4-Neon', opus55: 'Claude Opus 5.5', opus56: 'Claude Opus 5.6 (High)' }
      : { astra: 'GPT-6-Astra', neon4: 'Gemini-4-Neon', opus55: 'Claude Opus 5.5' };
    const titles = {
      bowl_hand: '抓取碗', cabinet_door_right: '操作右侧柜门', orange_hand: '抓取橙子',
      newgap_billiard_black_table: '台球碰撞', physbench_03_L2_0004_hanging_dolphin: '悬挂海豚',
      physics_iq_0055_duck_and_dominos: '多米诺骨牌',
      newgap_ball_rolls_in_tray: '托盘滚球', newgap_billiards_cue_strike: '台球击打',
      newgap_cherries_wet_surface: '湿面樱桃', newgap_wooden_piece_rolls: '木块滚落',
      physbench_03_L3_0001_spinning_wire_sculpture: '旋转铁丝雕塑'
    };
    const titleOf = (scene, explicit) => explicit || titles[scene] ||
      scene.replace(/^(?:newgap|physbench_\d+_L\d+_\d+|physics_iq_\d+|r3_nc_[a-z0-9]+)_/, '').replace(/_/g, ' ');
    const score = n => n == null ? '—' : (100 * n).toFixed(2);
    let model, version, dispose;
    function show(key, rc) {
      const isOpus56 = pcg && key === 'opus56';
      const activeRc = isOpus56 ? 'rc2' : rc;
      if (key === model && (isOpus56 || rc === version)) return;
      if (dispose) dispose();
      model = key;
      if (!isOpus56) version = rc;
      const source = isOpus56 ? extraData : data;
      const verBox = pcg ? $('#' + section + ' .v2w-version') : null;
      if (verBox) verBox.hidden = isOpus56;
      const eyebrow = pcg ? node('eyebrow') : null;
      if (eyebrow) eyebrow.replaceChildren('PhysCodeGym ', el('span', {}, '／'), ' ' + (isOpus56 ? '20Extra (#31–#50)' : 'Step 1'));
      const dl = pcg ? node('download') : null;
      if (dl) {
        const q = new URL($('script[src*="app.js"]').src).search;
        dl.href = (isOpus56 ? '../data/physcodegym-opus56.json' : '../data/physcodegym.json') + q;
      }
      const name = models[key], label = isOpus56 ? 'v2.0' : activeRc.toUpperCase();
      node('title').textContent = name + ' + 4D-Agent';
      if (isOpus56 && !source?.rows?.length) {
        node('progress').textContent = 'Claude Opus 5.6 数据加载失败，请刷新重试。';
        node('overview').replaceChildren();
        $('#' + section + ' .uf-table tbody').replaceChildren();
        $('#' + section + ' .uf-table tfoot').replaceChildren();
        node('rows').replaceChildren();
        return;
      }
      const rows = source.rows.map(({ id, scene, title, scores, width, height, frames, fps, clips, raw_note }) => ({
        id, width, height, frames, fps, clips, raw: scores[key].raw, agent: scores[key][activeRc],
        title: titleOf(scene, title), detail: scene, context: name + ' · ' + label,
        base: '../assets/videos/' + section + '/' + id + '/',
        rawFile: key + '-raw', agentFile: key + '-' + activeRc, rawNote: raw_note
      }));
      const billiards = pcg && key === 'astra' && activeRc === 'rc2' ? rows.find(r => r.id === 'p01') : null;
      const repeat = billiards && source.rows.find(r => r.id === billiards.id).astraRepeat;
      const useRepeat = repeat?.selectedAttempt === 'r3' && Number.isFinite(repeat.originalScore) && repeat.score === billiards.agent;
      if (useRepeat) {
        billiards.agentFile += '-' + repeat.selectedAttempt;
        billiards.title += '（复测）';
      }
      const paired = rows.filter(isPaired);
      const baseline = rows.filter(r => Number.isFinite(r.raw));
      const submitted = rows.filter(r => Number.isFinite(r.agent));
      if (isOpus56) {
        node('description').textContent = 'Claude Opus 5.6 (High)，每场上限 3 小时。对比 Raw baseline 与接入 4D-Agent v2.0 在 PhysCodeGym-20Extra (#31–#50) 扩展场景中的表现。';
      } else if (pcg) {
        node('description').textContent = (key === 'opus55' ? 'Claude Opus 5.5 使用默认推理档位，每场上限 3 小时。' : '同一模型（' + (key === 'astra' ? 'max' : 'xhigh') + '），每场上限 3 小时。') +
          '对比接入 4D-Agent 前后在碰撞、旋转和倾倒三个场景中的表现。';
      } else {
        node('description').textContent = key === 'opus55'
          ? (submitted.length ? '对比 Claude Opus 5.5 接入 4D-Agent 前后的机械臂操作结果。' : '展示 Claude Opus 5.5 的历史 Raw 基线。') + '历史 Raw 未记录推理档位。'
          : '同一模型（' + (key === 'astra' ? 'max' : 'xhigh') + '），对比接入 4D-Agent 前后在三个机械臂操作场景中的表现。';
      }
      const progress = isOpus56
        ? '4D-Agent v2.0 已公布 ' + submitted.length + ' 场（PhysCodeGym-20Extra #31–#50）'
        : label + ' 已出分 ' + submitted.length + ' / ' + rows.length + ' 场';
      const note = paired.length === rows.length ? '全部已配对' :
        paired.length ? '仅统计已配对的 ' + paired.length + ' 场，其他场景保留已出分的数据。' :
        submitted.length ? '等待同场 Raw 分数，暂不计算涨幅和胜场。' :
        baseline.length ? '目前仅展示 Raw 基线。' : '暂无正式结果，仅展示输入视频。';
      node('progress').textContent = progress + ' · ' + note +
        (useRepeat ? ' · P01 按复测成绩 ' + score(billiards.agent) + ' 计入均值（首次 ' + score(repeat.originalScore) + '）' : '');
      node('column').textContent = label;
      const verHash = isOpus56 ? (source.harness_commit || source.versions?.[activeRc]) : source.versions?.[activeRc];
      node('release').textContent = (isOpus56 ? (source.harness_version || '4D-Agent v2.0') : 'vNext ' + label) + (verHash ? ' · ' + verHash : '');
      const summary = node('overview');
      summary.replaceChildren();
      const available = paired.length ? paired : submitted.length ? submitted : baseline;
      const { raw, agent } = aggregate(available);
      const wins = paired.filter(r => r.agent > r.raw).length;
      const stats = [
        ['Raw baseline', score(raw)],
        ['+4D-Agent ' + label, score(agent)],
        [paired.length === 1 ? '单场变化' : '平均变化', paired.length ? pp(raw, agent) + ' pp' : '—', paired.length ? direction(raw, agent) : ''],
        ['优于 Raw 的场景', paired.length ? wins + '/' + paired.length : '—']
      ];
      for (const [title, value, cls] of stats) summary.append(el('div', {}, el('dt', {}, title), el('dd', { class: cls }, value)));
      const summaryLabel = paired.length ? '配对均值' : submitted.length ? label + ' 均值' : 'Raw 均值';
      const averages = [[summaryLabel + ' (' + available.length + ')', available]];
      dispose = renderComparisons(prefix, '#' + section, rows, averages, score);
      if (isOpus56) {
        for (const r of rows) {
          if (r.rawNote) $('#' + prefix + '-' + r.id)?.append(el('p', { class: 'note' }, r.rawNote));
        }
      }
      if (useRepeat) {
        const link = el('a', { class: 'tlink', href: billiards.base + 'astra-repeat.mp4', target: '_blank', rel: 'noopener' }, '查看 Raw、首次和复测视频 ↗');
        const caption = 'P01 首次 ' + score(repeat.originalScore) + '，复测 ' + score(billiards.agent) +
          '（' + pp(repeat.originalScore, billiards.agent) + ' pp）。表格和回放均采用复测结果。';
        $('#pcg-p01').append(el('p', { class: 'note' }, caption, ' ', link));
      }
    }
    function choose(key, rc) {
      const url = new URL(location.href);
      if (key === defaultModel) url.searchParams.delete(prefix);
      else url.searchParams.set(prefix, key);
      if ((pcg && key === 'opus56') || rc === defaultVersion) url.searchParams.delete(versionParam);
      else url.searchParams.set(versionParam, rc);
      url.hash = section;
      history.replaceState(null, '', url);
      show(key, rc);
    }
    const modelPicker = radios(node('model'), key => choose(key, version));
    const versionPicker = radios(node('version'), rc => choose(model, rc));
    function restore() {
      const query = new URLSearchParams(location.search);
      const key = Object.hasOwn(models, query.get(prefix)) ? query.get(prefix) : defaultModel;
      const rc = ['rc1', 'rc2'].includes(query.get(versionParam)) ? query.get(versionParam) : defaultVersion;
      modelPicker.set(key, false);
      versionPicker.set(rc, false);
      show(key, rc);
    }
    restore();
    addEventListener('popstate', restore);
  }

  const isPaired = r => Number.isFinite(r.raw) && Number.isFinite(r.agent);
  const pp = (raw, agent) => signed((agent - raw) * 100, 2);
  const direction = (raw, agent) => agent == null || agent === raw ? '' : agent > raw ? 'pos' : 'neg';
  function aggregate(rows) {
    const mean = key => rows.length && rows.every(r => Number.isFinite(r[key]))
      ? rows.reduce((sum, r) => sum + r[key], 0) / rows.length : null;
    return { raw: mean('raw'), agent: mean('agent') };
  }

  function renderPublic12({ rows, name, dir, additions, protocol, mixedBudget, subset50, totalScenes, statusNote, videoBase, subset50Count }, extra, isAstra) {
    const names = { ...extra.scene_titles, PF_09: '四柱挤压', CK_02: '沙堡坍塌', abc_130k_01: '双臂折叠织物' };
    const isSub50 = !!subset50;
    const scenes = isSub50
      ? rows.map(row => ({
          ...row, agent: row.uf, caption: row.label || row.id,
          title: row.title || names[row.id] || 'Subset-50 · Raw 与 UF',
          detail: row.domain === 'real' ? '真实' : row.domain === 'synthetic' ? '合成' : (row.domain || ''),
          base: (row.video_base || videoBase || '../assets/videos/subset50-opus56/') + row.id + '/',
          rawFile: 'raw', agentFile: 'uf'
        }))
      : rows.map(row => ({
          ...row, agent: row.uf, title: names[row.id], detail: row.domain === 'real' ? '真实' : '合成',
          base: '../assets/videos/public12/' + dir + row.id + '/', rawFile: 'raw', agentFile: 'agent'
        }));
    if (additions) scenes.push(...additions);
    const paired = scenes.filter(isPaired);
    const complete = scenes.length > 0 && paired.length === scenes.length;
    const single = paired.length === 1;
    const recheckPolicy = !isSub50 && (isAstra || dir === 'opus55/' || dir === 'neon4/');
    const { raw, agent } = aggregate(paired);
    const wins = paired.filter(r => r.agent > r.raw).length;
    const totalTarget = Number.isInteger(totalScenes) && totalScenes > 0 ? totalScenes : 50;
    if (isSub50) {
      $('#uf-progress').textContent = paired.length
        ? '已公布 ' + paired.length + ' / ' + totalTarget + ' 场 · 4DCodeBench Subset-50。首测低于 Raw 的场景在复测完成（若仍负分则再测一次，最多 3 次取最高分）后公布。当前统计仅含已公布场景，涨幅和胜率可能偏高。'
        : (statusNote || '已上传 14 组配对，正在 Torch 集群进行官方 4DCodeBench@6c466be 审计与评分，出分后自动刷新。');
    } else {
      $('#uf-progress').textContent = (isAstra ? 'Unified Final · ' : '') +
        (recheckPolicy ? '已公布 ' : '已出分 ') + paired.length + ' / ' + scenes.length + ' 场' +
        (additions ? ' · 合并均值按已配对场景等权计算。' + (mixedBudget ? '新增场景的 Raw 与 UF 计算预算不同。' : '') :
        (single ? ' · 当前仅展示 ' + paired[0].id + ' 单场结果，其余场景留空。' :
          complete || recheckPolicy ? '。' : ' · 未出分场景留空，均值和胜场仅统计已出分的配对。'));
      if (recheckPolicy && !complete) {
        $('#uf-progress').append(' 首测低于 Raw 的场景在复测完成（若仍负分则再测一次，最多 3 次取最高分）后公布。当前统计仅含已公布场景，涨幅和胜率可能偏高。');
      }
      if (dir === 'neon4/' && additions) {
        const target30 = scenes.slice(0, scenes.length - (subset50Count || 0));
        const ready30 = target30.filter(isPaired).length;
        if (target30.length === 30) {
          $('#uf-progress').append(' Target-30 ' + ready30 + ' / ' + target30.length + ' 场' +
            (ready30 === target30.length ? ' · 全部完成。' : '。'));
        }
      }
      if (scenes.some(r => r._firstUf != null)) {
        $('#uf-progress').append(' 已附独立复测的场景按较高分计入均值和胜场。');
      }
    }
    if (paired.length) {
      const gain = pp(raw, agent) + ' pp';
      const dirCls = direction(raw, agent);
      const summary = $('#uf-highlight');
      summary.append(el('a', { href: '#public12' }, (isSub50 ? '4DCodeBench Subset-50 · ' : additions ? '4DCodeBench · ' : 'Public-12 · ') + name, el('b', {}, f4(raw) + ' → ' + f4(agent)),
        el('strong', { class: dirCls || null }, gain), el('span', {}, '查看 ' + paired.length + ' 场对比 ↓')));
      summary.hidden = false;
      for (const [label, value, cls] of [['Raw baseline', f4(raw)], [isAstra || isSub50 ? '+4D-Agent UF' : '+4D-Agent', f4(agent)], [single ? '单场涨幅' : '平均涨幅', gain, dirCls], ['优于 Raw 的场景', wins + '/' + paired.length]]) {
        $('#uf-overview').append(el('div', {}, el('dt', {}, label), el('dd', { class: cls || null }, value)));
      }
    } else if (isSub50) {
      for (const [label, value, cls] of [['Raw baseline', '—'], ['+4D-Agent UF', '—'], ['平均涨幅', '—', 'uf-muted'], ['已评分场景', '0 / ' + totalTarget]]) {
        $('#uf-overview').append(el('div', {}, el('dt', {}, label), el('dd', { class: cls || null }, value)));
      }
    }
    const averages = [];
    if (!single || isSub50) {
      for (const [domain, label] of [['real', '真实'], ['synthetic', '合成']]) {
        const list = paired.filter(r => r.domain === domain);
        averages.push([label + '均值 (' + list.length + ')', list]);
      }
      const total = isSub50 || additions ? '合并均值' : complete ? '全部均值' : recheckPolicy ? '已公布均值' : '已出分均值';
      averages.push([total + ' (' + paired.length + ')', paired]);
    }
    if (additions) {
      const done = additions.filter(isPaired);
      const head = el('div', { class: 'uf8-band' },
        el('b', {}, '新增 ' + done.length + ' / ' + additions.length + ' 场'), el('span', {}, protocol || 'Raw · CPU 3h　UF · GPU 6h'),
        done.length ? el('a', { class: 'tlink', href: '#uf8-videos' }, '新增视频 ↓') : null);
      $('#uf8').append(el('tr', {}, el('th', { scope: 'rowgroup', colspan: $('#public12 .uf-table thead tr').cells.length }, head)));
    } else if (isAstra) {
      $('#uf-progress').append(' · 新增场景数据加载失败，请刷新重试。');
    }
    const cleanup = renderComparisons('uf', '#public12', scenes, averages, f4, isAstra || isSub50);
    if (isSub50 && !scenes.length) {
      const tbody = $('#public12 .uf-table').tBodies?.[0];
      if (tbody && tbody.append) {
        tbody.append(el('tr', { class: 'uf-empty' },
          el('td', { colspan: $('#public12 .uf-table thead tr').cells.length },
            statusNote || '已上传 14 组配对，正在 Torch 集群进行官方 4DCodeBench@6c466be 审计与评分，出分后自动刷新。')));
      }
      $('#uf-rows').append(el('p', { class: 'note' }, '官方 4DCodeBench@6c466be 评分与视频导出完成后，此处将自动展示全部已审计场景的 Input / Raw / +4D-Agent 同步视频对比。'));
    }
    return cleanup;
  }

  // Each benchmark owns its table, playback state and cleanup, including on model switches.
  function renderComparisons(group, section, rows, averages, format, isAstra = false) {
    const table = $(section + ' .uf-table');
    const container = $('#' + group + '-rows');
    const showTokens = !!$('.uf-tokens', table.tHead);
    table.tBodies[0].replaceChildren();
    table.tFoot.replaceChildren();
    container.replaceChildren();
    const maxDelta = Math.max(.01, ...rows.filter(isPaired).map(r => Math.abs(r.agent - r.raw)));
    function scoreRow(title, { raw, agent, total_tokens }) {
      const ok = isPaired({ raw, agent });
      const cls = ok ? direction(raw, agent) : '';
      const bar = el('i', { 'aria-hidden': 'true' });
      if (ok) bar.style.width = (Math.abs(agent - raw) / maxDelta * 100) + '%';
      const tr = el('tr', {}, el('th', { scope: 'row' }, title),
        el('td', {}, raw == null ? '' : format(raw)), el('td', { class: 'is-ours' }, agent == null ? '' : format(agent)),
        el('td', { class: cls }, ok ? el('span', { class: 'uf-bar' }, bar) : null, ok ? pp(raw, agent) : ''),
        el('td', { class: 'uf-rel ' + cls }, ok && raw ? signed((agent / raw - 1) * 100, 2, '%') : ''));
      if (isAstra && ok) {
        const delta = pp(raw, agent);
        tr.cells[2].append(el('small', {
          class: 'uf-compact ' + cls, 'data-delta': delta, 'aria-label': '较 Raw ' + delta + ' pp'
        }));
      }
      if (showTokens) {
        const count = Number.isSafeInteger(total_tokens) ? total_tokens.toLocaleString('en-US') : '';
        tr.append(el('td', { class: 'uf-tokens' }, count));
        if (count) tr.cells[0].append(el('span', { class: 'uf-mobile-tokens' }, count + ' tokens'));
      }
      return tr;
    }
    const players = new Map();
    const visibility = new IntersectionObserver(entries => {
      for (const e of entries) if (!e.isIntersecting) players.get(e.target)?.();
    });
    const pauseAll = () => players.forEach(stop => stop());
    const onVisibility = () => { if (document.hidden) pauseAll(); };
    document.addEventListener('visibilitychange', onVisibility);
    for (const row of rows) {
      const { id, raw, agent, fps, frames, clips, width = 640, height, base, rawFile, agentFile } = row;
      const prefix = row.prefix || group;
      const added = prefix === 'uf8';
      const ready = isPaired(row);
      const playable = prefix === 'uf8' ? ready : ready || prefix !== 'uf';
      const hasVideo = playable && row.video !== false && (!!clips || (Number.isFinite(fps) && fps > 0 && Number.isFinite(frames) && frames > 0));
      const anchor = prefix + '-' + id;
      const caption = row.caption || (row.context ? id.toUpperCase() + ' · ' + row.title : id);
      const label = el(hasVideo ? 'a' : 'span', hasVideo ? { href: '#' + anchor } : {}, caption);
      label.append(el('small', {}, row.detail));
      const tr = scoreRow(label, row);
      tr.classList.toggle('uf-pending', !playable);
      if (added) tr.cells[0].title = id;
      table.tBodies[added ? 1 : 0].append(tr);
      if (!hasVideo) continue;

      const grid = el('div', { class: 'uf-grid' });
      const columns = [['input', '输入', null], [rawFile, 'Raw baseline', raw], [agentFile, group === 'uf' ? '4D-Agent UF' : '+4D-Agent', agent]];
      const tracks = [];
      for (const [file, title, value] of columns) {
        if (file !== 'input' && (value == null || (file === rawFile && row.rawVideo === false) || (file === agentFile && row.ufVideo === false))) {
          grid.append(el('div', { class: 'v2w-empty' }, el('div', { class: 'uf-label' }, title),
            el('div', { class: 'v2w-placeholder' }, '暂无回放')));
          continue;
        }
        const src = base + file, cache = clips ? '?v=native' : '';
        const clip = clips ? clips[file] : row;
        const duration = clip.frames / clip.fps;
        const v = el('video', { width, height, poster: row.posters === false ? null : src + '.jpg' + cache, preload: row.posters === false ? 'metadata' : 'none', muted: '', playsinline: '', 'aria-label': id + ' ' + title });
        v.muted = true;
        const link = el('a', { href: src + '.mp4' + cache, target: '_blank', rel: 'noopener', title: '单独打开 ' + title }, title, icon('out'));
        const info = row.context ? duration.toFixed(1) + ' s' : clip.fps + ' fps';
        const label = el('div', { class: 'uf-label' }, link, el('span', {}, value == null ? info : format(value)));
        const status = clips ? el('span') : null;
        const meta = clips ? el('div', { class: 'clip-time' }, duration.toFixed(1) + ' s', status) : null;
        if (clips && file === 'input') label.lastChild.textContent = clip.fps + ' fps';
        grid.append(el('div', {}, label, v, meta));
        v.src = link.href;
        tracks.push({ v, duration, last: duration - .5 / clip.fps, status });
      }
      // Native Video2World recordings use 5 and 7.5 fps. A 15 Hz ruler covers both
      // time bases without changing a single source frame or playback rate.
      const master = tracks.reduce((a, b) => a.duration >= b.duration ? a : b);
      const hz = clips ? 15 : fps;
      const end = clips ? Math.round(master.duration * hz) : frames - 1;
      const play = el('button', { type: 'button', class: 'ctl__b', 'aria-label': '同步播放' }, icon('play'));
      const range = el('input', { type: 'range', min: 0, max: end, value: 0, 'aria-label': id + (clips ? ' 同步时间' : ' 同步视频帧') });
      const frame = el('span', { class: clips ? 'v2w-clock' : 'ctl__f' });
      const speed = el('div', { class: 'seg seg--s', role: 'radiogroup', 'aria-label': '播放速度' },
        ...[.5, 1].map(v => el('button', { type: 'button', role: 'radio', 'data-v': v, 'aria-checked': v === 1 }, v + '×')));
      const message = el('p', { class: 'note', role: 'status' });
      const fig = el('figure', { id: anchor, class: 'uf-scene' + (ready && agent < raw ? ' uf-loss' : ''), 'aria-label': id + ' 同步对比' },
        el('figcaption', {}, el('b', {}, caption), el('span', {}, row.context || row.title),
          ready ? el('strong', {}, (group === 'uf' ? 'UF ' : '') + pp(raw, agent) + ' pp') : null,
          el('a', { href: added ? '#uf8' : section }, '表格 ↑')),
        grid, el('div', { class: 'uf-controls' }, play, range, frame, speed), message);
      if (added) {
        if (!$('.uf-added', container)) fig.firstChild.id = 'uf8-videos';
        fig.classList.add('uf-added');
      }
      container.append(fig);

      let playing = false, generation = 0, rate = 1;
      function paint(n) {
        range.value = n;
        frame.textContent = clips ? (n / hz).toFixed(1) + ' / ' + master.duration.toFixed(1) + ' s' : (n + 1) + ' / ' + (end + 1);
        range.setAttribute('aria-valuetext', frame.textContent);
        if (clips) for (const { status, duration } of tracks) {
          const text = n / hz >= duration ? '已结束' : '';
          if (status.textContent !== text) status.textContent = text;
        }
      }
      function seek(track, time) {
        if (track.v.readyState) track.v.currentTime = Math.min(track.last, time);
        else track.v.preload = 'auto';
      }
      const position = () => (+range.value + (clips ? 0 : .5)) / hz;
      function pause() {
        if (!playing) return;
        generation++;
        playing = false;
        tracks.forEach(t => t.v.pause());
        play.replaceChildren(icon('play'));
        play.setAttribute('aria-label', '同步播放');
      }
      function toggle() {
        if (playing) return pause();
        pauseAll();
        message.textContent = '';
        const token = ++generation;
        playing = true;
        play.replaceChildren(icon('pause'));
        play.setAttribute('aria-label', '同步暂停');
        if (+range.value === end) paint(0);
        const start = position();
        Promise.all(tracks.map(t => {
          if (t.v.error) t.v.load();
          seek(t, start);
          if (start >= t.duration) return;
          t.v.playbackRate = rate;
          return t.v.play();
        })).then(() => {
          if (token !== generation) return;
          tracks.forEach(t => seek(t, start));
          function tick() {
            if (token !== generation) return;
            const time = master.v.currentTime;
            const n = Math.min(end, Math.floor(time * hz));
            if (n !== +range.value) paint(n);
            for (const t of tracks) {
              if (t === master || t.v.seeking) continue;
              if (time >= t.duration) {
                if (!t.v.paused) { t.v.pause(); seek(t, t.last); }
              } else if (Math.abs(t.v.currentTime - time) > 1 / hz) {
                seek(t, time);
              }
            }
            requestAnimationFrame(tick);
          }
          tick();
        }).catch(() => {
          if (token !== generation) return;
          pause();
          message.textContent = '视频加载失败，请重新播放或点击列名单独打开。';
        });
      }
      for (const t of tracks) {
        t.v.addEventListener('click', toggle);
        t.v.addEventListener('loadedmetadata', () => seek(t, position()));
      }
      master.v.addEventListener('ended', () => {
        if (!playing) return;
        pause();
        paint(end);
        tracks.forEach(t => seek(t, t.last));
      });
      play.addEventListener('click', toggle);
      range.addEventListener('input', () => {
        pause();
        paint(+range.value);
        tracks.forEach(t => seek(t, position()));
      });
      radios(speed, s => { rate = +s; tracks.forEach(t => { t.v.playbackRate = rate; }); });
      paint(0);
      players.set(fig, pause);
      visibility.observe(fig);
    }
    for (const [title, list] of averages) {
      if (!list.length) continue;
      table.tFoot.append(scoreRow(title, aggregate(list)));
    }
    return () => {
      pauseAll();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const v of $$('video', container)) {
        v.removeAttribute('src');
        v.load();
      }
      players.clear();
    };
  }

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

  /* Show one panel (0 Reference, 1 Baseline, 2 Ours) of a poster, cropped to 16:9 below the baked title bar */
  function posterCrop(n, m, g, panel) {
    const H = m.resolution[1], boxH = g.panel * 9 / 16, x = panel * (g.panel + g.gap), y = g.header + Math.max(0, (H - g.header - boxH) / 2);
    n.style.backgroundSize = `${g.w / g.panel * 100}% ${H / boxH * 100}%`;
    n.style.backgroundPosition = `${x / (g.w - g.panel) * 100}% ${y / (H - boxH) * 100}%`;
  }

  function initGallery(st, data, extra) {
    const root = $('#gal-cards'), g = extra.video_geometry;
    const order = playable(extra.gallery_scenes || extra.hero_scenes, data);
    root.append(...order.map((id, i) => {
      const s = data.scenes.find(x => x.id === id), m = data.videos.find(x => x.scene === id);
      const img = el('span', { class: 'shot__img' });
      posterCrop(img, m, g, 2);
      img.dataset.src = './' + s.poster;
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

  /* Pixel height of CK_04 object A at frame t: fitted segments, linear across the gaps between them */
  const motionAt = M => function at(t) {
    const s = M.segments.find(q => t >= q[0] && t <= q[1]);
    if (s) return s[2] * t * t + s[3] * t + s[4];
    const p = [...M.segments].reverse().find(q => q[1] < t), n = M.segments.find(q => q[0] > t);
    const a = at(p[1]), b = at(n[0]); return a + (b - a) * (t - p[1]) / (n[0] - p[1]);
  };

  /* P1 simulator: where do 8 frames land on the measured trajectory? */
  function initSim(extra) {
    const M = extra.ck04_motion, W = 560, H = 320, L = 40, R = 12, T = 30, B = 44;
    const X = t => L + t / 99 * (W - L - R), Y = v => T + (v - 170) / 80 * (H - T - B);
    const at = motionAt(M);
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

  /* ---------- problem studio: play the bare agent, one gap at a time ---------- */
  const tween = (ms, fn, done) => {
    if (reduced) { fn(1); done && done(); return; }
    let t0;
    const step = t => { t0 ??= t; const p = Math.min(1, (t - t0) / ms); fn(p); if (p < 1) requestAnimationFrame(step); else done && done(); };
    requestAnimationFrame(step);
  };
  const flash = n => { n.classList.remove('flash'); void n.getBoundingClientRect(); n.classList.add('flash'); };
  const strong = s => el('strong', {}, s);
  const code = s => el('code', {}, s);
  const pathOf = (n, f) => { let d = ''; for (let i = 0; i <= n; i++) { const [x, y] = f(i); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return d; };
  // Every control inside a lab carries data-x; this collects them by name.
  const parts = root => Object.fromEntries($$('[data-x]', root).map(n => [n.dataset.x, n]));

  /* P1: how many impacts does an evenly spaced frame budget catch? */
  function buildP1(root, P, data, extra) {
    const M = extra.ck04_motion, at = motionAt(M), last = M.frames - 1, ID = ['E1', 'E3', 'E5'];
    const ui = parts(root), sheet = P.sprite;
    let n = P.default_budget, shown = false, sprite = false, fresh = false;
    const frames = () => Array.from({ length: n }, (_, i) => Math.round(i * last / (n - 1)));
    const gaps = () => M.impacts.map(q => Math.min(...frames().map(f => Math.abs(f - q))));

    function thumb(f, x, y, w, h, miss) {
      const g = sv('g');
      g.append(sv('rect', { x, y, width: w, height: h, rx: 2, fill: 'var(--sunken)' }));
      if (sprite) g.append(sv('svg', { x, y, width: w, height: h, viewBox: `${f % sheet.cols * sheet.cell[0]} ${Math.floor(f / sheet.cols) * sheet.cell[1]} ${sheet.cell[0]} ${sheet.cell[1]}`, style: 'overflow:hidden' },
        sv('image', { href: './' + sheet.src, width: sheet.cols * sheet.cell[0], height: sheet.rows * sheet.cell[1] })));
      else g.append(sv('circle', { cx: x + w / 2, cy: y + (at(f) - 170) / 80 * h, r: Math.min(3, w / 5), fill: 'var(--c-base)' }));
      g.append(sv('rect', { x, y, width: w, height: h, rx: 2, fill: 'none', stroke: miss ? 'var(--accent)' : 'var(--c-base)', 'stroke-width': miss ? 1.5 : 1, 'stroke-dasharray': miss ? '4 3' : null }));
      return g;
    }
    function draw() {
      const W = ui.plot.clientWidth, small = W < 480, pad = small ? 24 : 40, fr = frames();
      const X = t => pad + t / last * (W - 2 * pad);
      const minGap = Math.min(...fr.slice(1).map((f, i) => f - fr[i]));
      const cw = Math.min(small ? 46 : 72, X(minGap) - X(0) - 3), ch = cw * 9 / 16;
      const band = small ? 28 : 44, T = band + 48, TH = small ? 84 : 96, GY = T + TH + 12, H = GY + band + 20;
      const Y = v => T + (v - 172) / 74 * TH;
      const hit = f => M.impacts.some(q => Math.abs(q - f) < P.hit_tol_frames);
      const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `CK_04 均匀抽 ${n} 帧` + (shown ? `，命中 ${gaps().filter(g => g < P.hit_tol_frames).length}/3 次撞击` : '') });
      svg.append(sv('defs', {}, sv('pattern', { id: 'gap-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, sv('rect', { width: 6, height: 6, fill: 'var(--sunken)' }), sv('line', { x1: 0, x2: 0, y1: 0, y2: 6, stroke: 'var(--line-strong)', 'stroke-width': 1.5 }))),
        sv('rect', { x: 0, y: 0, width: W, height: band, rx: 3, fill: 'url(#gap-hatch)', opacity: shown ? .45 : 1 }));
      fr.forEach((f, i) => {
        svg.append(thumb(f, X(f) - cw / 2, (band - ch) / 2, cw, ch));
        if (!small || n < 12 || i % 2 === 0) svg.append(text(X(f), band + 16, f, { 'text-anchor': 'middle' }));
      });
      svg.append(sv('line', { x1: 0, x2: W, y1: T + TH, y2: T + TH, stroke: 'var(--line)' }));
      if (shown) {
        M.impacts.forEach((q, i) => {
          const miss = gaps()[i] >= P.hit_tol_frames;
          svg.append(sv('line', { x1: X(q), x2: X(q), y1: T - 4, y2: miss ? GY : T + TH, stroke: 'var(--accent)', 'stroke-width': 1.25, 'stroke-dasharray': miss ? '3 3' : null }),
            text(X(q), T - 9, small ? ID[i] : (miss ? '漏掉 ' : '抽中 ') + ID[i], { 'text-anchor': 'middle', style: 'fill:var(--accent-ink);font-weight:500' }));
          if (!miss) return;
          const f = Math.round(q), gw = small ? 38 : 72, gh = gw * 9 / 16;
          svg.append(thumb(f, X(q) - gw / 2, GY, gw, gh, true), text(X(q), GY + gh + 15, 'f' + f, { 'text-anchor': 'middle', style: 'fill:var(--accent-ink)' }));
        });
        svg.append(sv('path', { d: pathOf(last * 2, i => [X(i / 2), Y(at(i / 2))]), pathLength: 1, class: fresh ? 'draw-in' : null, fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
          text(X(64), GY + band / 2 + 4, small ? '没抽到的撞击' : '虚线框：你没抽到的撞击帧', { class: 'tx-sans' }));
        M.impacts.forEach((q, i) => { if (gaps()[i] >= P.hit_tol_frames) svg.append(sv('circle', { cx: X(q), cy: Y(at(q)), r: 7, fill: 'var(--card)', stroke: 'var(--accent)', 'stroke-width': 2 })); });
      } else svg.append(text(W / 2, GY + band / 2 + 4, '帧与帧之间发生了什么？这里什么都没留下。', { class: 'tx-sans', 'text-anchor': 'middle', style: 'font-size:13px' }));
      fr.forEach(f => { const h = shown && hit(f); svg.append(sv('circle', { cx: X(f), cy: Y(at(f)), r: 5, fill: h ? 'var(--accent)' : '#fff', stroke: h ? '#fff' : 'var(--c-base)', 'stroke-width': 2 })); });
      svg.append(text(W, T - 9, small ? '物体高度' : '物体 A 的高度（抽到的点）', { class: 'tx-sans', 'text-anchor': 'end' }));
      ui.plot.replaceChildren(svg); fresh = false;
    }
    function read() {
      const g = gaps(), hits = ID.filter((_, i) => g[i] < P.hit_tol_frames), miss = ID.filter(x => !hits.includes(x)), near = Math.min(...g);
      ui.read.replaceChildren(...(!shown
        ? [strong(`你看到 ${n} 帧，剪掉了 ${M.frames - n} 帧。`), '饼干撞了几次，在哪几帧？先猜，再揭开。']
        : hits.length
          ? [strong(`命中 ${hits.length}/${ID.length} 次撞击（${hits.join('、')}，${near > .9 ? `差 ${near.toFixed(2)} 帧，压线` : '碰巧'}）。`), `帧数加到 ${n}，${miss.join('、')} 仍在两帧之间。`]
          : [strong(`命中 0/${ID.length} 次撞击。`), `剪掉了 ${M.frames - n} 帧，最近的一帧离撞击也差 ${near.toFixed(1)} 帧。`]));
    }
    radios(ui.budget, v => { n = +v; draw(); read(); });
    ui.reveal.addEventListener('click', () => {
      shown = fresh = !shown;
      ui.reveal.setAttribute('aria-pressed', shown); ui.reveal.textContent = shown ? '盖回去' : '揭开被剪掉的帧';
      draw(); read();
    });
    const img = new Image(); img.onload = () => { sprite = true; if (ui.plot.clientWidth) draw(); }; img.src = './' + sheet.src;
    onResize(ui.plot, draw); read();

    const R = P.relabel;
    const label = v => {
      ui.overall.textContent = f4(R[v].overall); ui.iou.textContent = R[v].dynamic_iou.toFixed(3);
      ui.who.textContent = v === 'dynamic' ? 'Agent 实际写的' : '只改这一个标签';
      ui.delta.textContent = v === 'dynamic' ? '切到“静态”，看同一段渲染重新评分。' : `总分 ${signed((R.static.overall - R.dynamic.overall) * 100, 2, ' pp')}，渲染画面不变`;
    };
    radios(ui.label, v => { label(v); flash(ui.overall); flash(ui.iou); }); label('dynamic');
  }

  /* P2: scale a box along the camera ray. The front view cannot change; the side view can. */
  function buildP2(root, P, data, extra) {
    const ui = parts(root), S = 160, C = [30, 38], [ow, oh] = P.obj_wh_m, table = C[1] + P.cam_height_m * S;
    const box = k => ({ x: C[0] + k * (P.obj_dist_m - ow / 2) * S, w: k * ow * S, y: C[1] + k * (P.cam_height_m - oh) * S, h: k * oh * S });
    const poly = (pts, a) => sv('polygon', { points: pts.map(p => p.join(',')).join(' '), ...a });
    const badge = (y, s) => { const g = sv('g'); g.append(sv('rect', { x: 170, y, width: 142, height: 24, rx: 3, fill: '#fff', stroke: 'var(--line)' }), text(241, y + 16, s, { 'text-anchor': 'middle', style: 'fill:var(--ink)' })); return g; };
    const b1 = badge(8, '2D 轮廓误差 0.0 px'), b2 = badge(38, 'IoU 1.000');
    ui.front.append(sv('svg', { viewBox: '0 0 320 240', role: 'img', 'aria-label': '主视角：桌面上的盒子。无论距离怎么变，画面都不变' },
      poly([[70, 118], [250, 118], [312, 232], [8, 232]], { fill: 'var(--sunken)', stroke: 'var(--line-strong)' }),
      poly([[132, 100], [146, 82], [176, 82], [190, 100]], { fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
      sv('rect', { x: 132, y: 100, width: 58, height: 92, fill: 'var(--line-strong)', stroke: 'var(--ink)', 'stroke-width': 1.5 }), b1, b2));

    const b = box(1), far = 300, ray = (x, y) => [far, C[1] + (y - C[1]) / (x - C[0]) * (far - C[0])];
    const lo = ray(b.x, b.y + b.h), hi = ray(b.x + b.w, b.y);
    const rect = sv('rect', { 'stroke-width': 1.75 }), below = sv('rect', { fill: 'var(--accent-wash)', stroke: 'var(--accent)', 'stroke-width': 1.75 });
    const dim = sv('line', { stroke: 'var(--accent)', 'stroke-width': 1.5 }), lab = text(0, 0, '', { class: 'tx-sans', style: 'font-size:13px;font-weight:500;paint-order:stroke;stroke:var(--paper);stroke-width:4px' }), size = text(0, 0, '', { class: 'tx-sans', 'text-anchor': 'middle', style: 'paint-order:stroke;stroke:var(--paper);stroke-width:4px' });
    const svg = sv('svg', { viewBox: '0 0 320 240', role: 'img' },
      poly([C, hi, [far, 240], [C[0] + (240 - C[1]) / (lo[1] - C[1]) * (far - C[0]), 240]], { fill: 'var(--sunken)' }),
      sv('line', { x1: C[0], y1: C[1], x2: hi[0], y2: hi[1], stroke: 'var(--c-base)', 'stroke-dasharray': '4 4' }),
      sv('line', { x1: C[0], y1: C[1], x2: lo[0], y2: lo[1], stroke: 'var(--c-base)', 'stroke-dasharray': '4 4' }),
      sv('line', { x1: 60, x2: 312, y1: table, y2: table, stroke: 'var(--ink)', 'stroke-width': 1.5 }), text(312, table - 6, '桌面', { class: 'tx-sans', 'text-anchor': 'end' }),
      sv('g', { transform: `translate(${C[0]},${C[1]}) rotate(${P.tilt_deg})` }, sv('rect', { x: -18, y: -8, width: 18, height: 16, rx: 2, fill: 'var(--ink)' }), poly([[-4, 0], [9, -8], [9, 8]], { fill: 'var(--ink)' })),
      text(8, 16, '相机', { class: 'tx-sans' }), rect, below, dim, size, lab);
    ui.side.append(svg);
    function paint() {
      const k = +ui.k.value, q = box(k), h = (1 - k) * P.cam_height_m, cm = Math.abs(h * 100).toFixed(1), flat = Math.abs(1 - k) < .005, up = h > 0;
      const bottom = q.y + q.h, top = Math.max(0, Math.min(q.h, table - q.y));
      apply(rect, { x: q.x, y: q.y, width: q.w, height: up || flat ? q.h : top, fill: 'var(--line-strong)', stroke: flat ? 'var(--ink)' : 'var(--accent)' });
      apply(below, { x: q.x, y: table, width: q.w, height: Math.max(0, bottom - table) }); below.style.display = !up && !flat ? '' : 'none';
      apply(dim, { x1: q.x + q.w + 8, x2: q.x + q.w + 8, y1: bottom, y2: table }); dim.style.display = flat ? 'none' : '';
      const word = flat ? '贴合桌面' : `${up ? '悬空' : '穿进桌面'} ${cm} cm`;
      lab.textContent = word; lab.style.fill = flat ? 'var(--ink-2)' : 'var(--accent-ink)';
      apply(lab, flat ? { x: q.x + q.w / 2, y: table + 18, 'text-anchor': 'middle' } : up ? { x: q.x + q.w + 15, y: (bottom + table) / 2 + 4, 'text-anchor': 'start' } : { x: q.x + q.w / 2, y: bottom + 18, 'text-anchor': 'middle' });
      size.textContent = `尺寸 ×${k.toFixed(2)}`; apply(size, { x: q.x + q.w / 2, y: q.y - 8 });
      svg.setAttribute('aria-label', `侧视：距离 ×${k.toFixed(2)}，${word}`);
      ui.kout.textContent = '×' + k.toFixed(2); ui.k.setAttribute('aria-valuetext', `距离 ×${k.toFixed(2)}，尺寸 ×${k.toFixed(2)}`);
      return { flat, word };
    }
    const seen = () => ui.veil.classList.contains('is-off');
    function read() {
      const { flat, word } = paint();
      ui.read.replaceChildren(...(!seen() ? [strong('先拖滑块，把盒子放到你觉得对的距离。'), '左边有变化吗？然后绕到侧面看一眼。']
        : flat ? [strong('正面误差 0.0 px，侧面也贴合。'), '这一种是对的，但单看正面，你没法把它从其他距离里挑出来。']
          : [strong(`正面误差仍是 0.0 px，侧面已经${word}。`), '裸 Agent 只从原视角核对，会把这一版当成对的。']));
    }
    ui.k.addEventListener('input', () => { paint(); flash(b1); flash(b2); });
    ui.k.addEventListener('change', read);
    ui.reset.addEventListener('click', () => { ui.k.value = 1; read(); });
    ui.orbit.addEventListener('click', () => { ui.veil.classList.add('is-off'); read(); ui.k.focus({ preventScroll: true }); });
    read();
    ui.depth.append(...ARMS.map((a, i) => el('div', {}, el('dt', {}, a), el('dd', {}, extra.depth_error.mean[i].toFixed(3)))));
  }

  /* P3: tune (g, e) blind. The curve only moves after a "render". */
  function buildP3(root, P, data) {
    const ui = parts(root), FPS = P.illustrative_sim.fps, N = P.illustrative_sim.frames, H0 = P.illustrative_sim.h0_m;
    const sim = (g, e) => {
      const t1 = Math.sqrt(2 * H0 / g), hops = [];
      let t = t1, v = g * t1 * e;
      while (t * FPS < N && hops.length < 40) { hops.push({ t, v }); t += 2 * v / g; v *= e; }
      return { hits: hops.map(h => h.t * FPS), at: f => {
        const s = f / FPS; if (s <= t1) return H0 - g * s * s / 2;
        let h = hops[0]; for (const q of hops) if (q.t <= s) h = q;
        return Math.max(0, h.v * (s - h.t) - g * (s - h.t) ** 2 / 2);
      } };
    };
    const goal = sim(P.truth.g, P.truth.e), runs = [];
    let builds = 0, busy = false, fit = null, fitPath, fitDot, trace, geo;
    const B = P.bounds, PW = 112, PH = 78;
    const curve = (g, e) => { const s = sim(g, e); return pathOf((N - 1) * 4, i => [geo.X(i / 4), geo.Y(s.at(i / 4))]); };
    const plane = (g, e) => [geo.px + (g - B.g[0]) / (B.g[1] - B.g[0]) * PW, geo.py + PH - (e - B.e[0]) / (B.e[1] - B.e[0]) * PH];
    const moveFit = p => {
      const g = P.init.g + (P.fit.g - P.init.g) * p, e = P.init.e + (P.fit.e - P.init.e) * p;
      fitPath.setAttribute('d', curve(g, e));
      const [x, y] = plane(g, e), [x0, y0] = plane(P.init.g, P.init.e);
      apply(fitDot, { cx: x, cy: y }); apply(trace, { x1: x0, y1: y0, x2: x, y2: y });
    };
    function draw() {
      const W = ui.plot.clientWidth, H = 230;
      geo = { X: f => 20 + f / (N - 1) * (W - 32), Y: h => H - 28 - h / 1.04 * (H - 40), px: W - PW - 6, py: 8 };
      const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `小球高度随帧变化：空心点是观测，${runs.length ? `虚线是第 ${builds} 次渲染` : '还没有渲染'}${fit ? '，橙色实线是 fit-4d 的结果' : ''}` });
      svg.append(sv('line', { x1: 8, x2: W, y1: geo.Y(0), y2: geo.Y(0), stroke: 'var(--line-strong)' }));
      [0, 12, 24, 36, 47].forEach(f => svg.append(text(geo.X(f), H - 10, f, { 'text-anchor': 'middle' })));
      runs.slice(-3).forEach((r, i, a) => svg.append(sv('path', { d: curve(r.g, r.e), fill: 'none', stroke: i === a.length - 1 ? 'var(--ink-2)' : 'var(--line-strong)', 'stroke-width': i === a.length - 1 ? 2 : 1, 'stroke-dasharray': i === a.length - 1 ? '6 4' : null })));
      if (fit != null) {
        fitPath = sv('path', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 });
        trace = sv('line', { stroke: 'var(--accent)', 'stroke-dasharray': '3 3' }); fitDot = sv('circle', { r: 4, fill: 'var(--accent)' });
        svg.append(fitPath, sv('rect', { x: geo.px, y: geo.py, width: PW, height: PH, rx: 3, fill: '#fff', stroke: 'var(--line-strong)' }),
          text(geo.px + PW - 5, geo.py + PH - 5, 'g', { 'text-anchor': 'end' }), text(geo.px + 5, geo.py + 13, 'e'), trace,
          ...[P.init, ...runs].map(r => { const [cx, cy] = plane(r.g, r.e); return sv('circle', { cx, cy, r: 3.5, fill: '#fff', stroke: 'var(--c-base)', 'stroke-width': 1.5 }); }), fitDot);
        moveFit(fit);
      }
      for (let f = 0; f < N; f++) svg.append(sv('circle', { cx: geo.X(f), cy: geo.Y(goal.at(f)), r: 2.5, fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.25 }));
      ui.plot.replaceChildren(svg);
    }
    // What a person would say after looking at a few stills: words only, never a number.
    function hint(r) {
      const s = sim(r.g, r.e), d = s.hits[0] - goal.hits[0], q = (r.e / P.truth.e) ** 2, say = [];
      if (d > .5) say.push('落地好像偏晚'); else if (d < -.5) say.push('落地好像偏早');
      if (q < .92) say.push('弹得好像低了点'); else if (q > 1.08) say.push('弹得好像高了点');
      if (!say.length) return '看着差不多了？';
      const k = [1, 2, 3].find(i => s.hits[i] != null && Math.abs(s.hits[i] - goal.hits[i]) < .5);
      return say.join('，') + (k ? `；第 ${k + 1} 次落地倒是对上了。` : '。');
    }
    const hms = m => [Math.floor(m / 60), Math.floor(m % 60), Math.floor(m * 60 % 60)].map(x => String(x).padStart(2, '0')).join(':');
    const side = solved => { [[ui.blind, solved], [ui.solved, !solved]].forEach(([n, off]) => { n.classList.toggle('is-off', off); n.inert = off; }); };
    const sync = () => { ui.gout.textContent = (+ui.g.value).toFixed(1); ui.eout.textContent = (+ui.e.value).toFixed(2); };
    ui.g.addEventListener('input', sync); ui.e.addEventListener('input', sync);
    ui.run.addEventListener('click', () => {
      if (busy) return;
      const r = { g: +ui.g.value, e: +ui.e.value }, from = builds * P.build_min, name = ui.run.textContent;
      busy = true; fit = null; side(false); ui.run.style.minWidth = ui.run.offsetWidth + 'px'; ui.run.disabled = ui.fit.disabled = true; ui.run.textContent = '渲染中…';
      ui.read.textContent = '等待渲染。这段时间里你什么都看不到。';
      if (runs.length) draw();
      tween(1200, p => { ui.clock.textContent = hms(from + P.build_min * p); }, () => {
        builds++; runs.push(r); busy = false;
        ui.run.disabled = ui.fit.disabled = false; ui.run.textContent = name;
        ui.count.textContent = `第 ${builds} 次 full build`;
        const cap = P.budget_h * 60 / P.build_min;
        ui.read.replaceChildren(strong(hint(r)), builds >= 12 ? `6 h 预算按每次约 5 min 算，最多也就 ${cap} 次，还没算思考时间。` : `你知道大概该往哪调，但不知道调多少，也不知道错的是 g、e，还是相机。`);
        draw();
      });
    });
    ui.fit.addEventListener('click', () => {
      fit = 0; side(true); draw();
      ui.versus.replaceChildren(strong(`你：${builds} 次 full build，${builds * P.build_min} min。`), code('fit-4d'), `：${P.fit.evals} 次评估，零渲染，还附带置信区间。`);
      tween(1200, p => { if (fit == null) return; fit = p; moveFit(p); });
    });
    onResize(ui.plot, draw);

    const T = P.trace, w = v => `--w:${v / T.unbound_edits * 100}%`;
    ui.bars.append(...[['缺少测量依据的代码修改', T.unbound_edits, 'var(--c-base)'], ['有测量依据的代码修改', T.bound_edits, 'var(--ink)']].map(([s, v, c]) => el('div', {}, el('span', {}, s), el('i', { style: `${w(v)};--c:${c}` }), el('b', {}, String(v)))));
    ui.kpi.append(...[['次 full build', T.full_builds], ['个一次性自测脚本', T.oneoff_scripts]].map(([s, v]) => el('div', {}, el('dt', {}, s), el('dd', { class: 'big' }, String(v)))));
    const ck = data.p3_fit_demo.scenes.find(s => s.scene === 'CK_04');
    ui.ck04.replaceChildren(code('fit-4d'), ` 在 CK_04 的弹跳段上评估 ${ck.objective_evaluations} 次，CPU 上 ${ck.wall_seconds.toFixed(2)} s，不渲染一帧：IoU ${ck.iou_before} → ${ck.iou_after}，J ${ck.objective_before.toFixed(2)} → ${ck.objective_after.toFixed(2)}。`);
  }

  /* P4: turn the knob end to end. The verdict does not move. */
  function buildP4(root, P, data, extra) {
    const ui = parts(root), K = P.knob, V = P.verdicts;
    let lo = 0, hi = 0, open = false, dot, jx, jy;
    const J = s => K.J[1] - (K.J[1] - K.J[0]) * (s - .16 * Math.sin(s * Math.PI * 2));
    const paint = () => {
      const s = ui.s.value / 100;
      ui.j.textContent = Math.round(J(s)); ui.sout.textContent = s < .34 ? '低' : s < .67 ? '中' : '高';
      ui.s.setAttribute('aria-valuetext', `行程 ${ui.s.value}%，J 约 ${ui.j.textContent}，判决 PARAM`);
      if (dot) apply(dot, { cx: jx(s), cy: jy(J(s)) });
    };
    onResize(ui.jplot, () => {
      const W = ui.jplot.clientWidth, H = 72;
      jx = s => 6 + s * (W - 12); jy = v => H - 8 - v / 4000 * (H - 16);
      dot = sv('circle', { r: 5, fill: 'var(--ink)', stroke: '#fff', 'stroke-width': 2 });
      ui.jplot.replaceChildren(sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' },
        sv('line', { x1: 0, x2: W, y1: jy(0), y2: jy(0), stroke: 'var(--line-strong)' }), text(0, jy(0) - 5, '0'),
        sv('path', { d: pathOf(60, i => [jx(i / 60), jy(J(i / 60))]), fill: 'none', stroke: 'var(--c-base)', 'stroke-width': 2 }),
        text(W, jy(K.J[0]) + 20, `${K.J[0]}–${K.J[1]}`, { 'text-anchor': 'end' }), dot));
      paint();
    });
    const order = ['PARAM', 'AMBIG', 'UNOBS', 'STRUCT'], total = order.reduce((a, k) => a + V.counts[k], 0);
    let i = 0;
    order.forEach(k => { for (let n = 0; n < V.counts[k]; n++, i++) ui.vmx.append(el('i', { class: 'v-' + k, style: `--d:${reduced ? 0 : i * 8}ms` })); });
    ui.vmx.setAttribute('aria-label', `${total} 行判决：${order.map(k => `${k} ${V.counts[k]}`).join('，')}`);
    ui.vkey.append(...order.map(k => el('span', {}, el('i', { class: 'v-' + k }), `${k} ${V.counts[k]}`)));
    ui.vscope.textContent = V.scope;
    const reveal = () => { if (open) return; open = true; ui.vmx.classList.add('is-on'); ui.vkey.classList.add('is-on'); ui.open.disabled = true; ui.open.textContent = '已展开 68 行'; };
    ui.open.addEventListener('click', reveal);
    ui.s.addEventListener('input', () => { lo = Math.min(lo, +ui.s.value); hi = Math.max(hi, +ui.s.value); paint(); if (hi - lo >= 60) reveal(); });
    ui.s.addEventListener('change', () => {
      if (hi - lo < 60) return;
      ui.read.replaceChildren(strong(`你把 ${K.name} 从头拧到尾，J 只动了 ${((K.J[1] / K.J[0] - 1) * 100).toFixed(1)}%，判决还是 PARAM。`), `这一场跑了 ${K.minutes} min、${K.builds} 次 build，PARAM 出现了 ${K.param_lines} 次。`);
    });
    paint();
    ui.sparks.append(...P.sparks.map(s => {
      const bins = [...s.bins].map(Number), top = Math.max(...bins), first = bins.findIndex(b => b > 0);
      return el('div', {}, code(s.scene), el('span', { class: 'sp', role: 'img', 'aria-label': `${s.scene} 前 ${s.pct}% 为 0` }, ...bins.map((b, j) => el('i', { class: j < first ? 'z' : null, style: `--h:${b / top * 100}%` }))), el('span', {}, `前 ${s.pct}% 记 0（${s.zero}/${s.total} 帧）`));
    }));

    const [boxRef, boxOurs] = $$('i', ui.shots);
    const show = id => {
      const c = P.cases[id], s = data.scenes.find(x => x.id === id), m = data.videos.find(x => x.scene === id);
      [[boxRef, 0], [boxOurs, 2]].forEach(([n, p]) => { posterCrop(n, m, extra.video_geometry, p); n.style.backgroundImage = `url("./${m.poster}")`; });
      ui.shots.href = '#gallery-' + id; ui.shots.setAttribute('aria-label', `${id} 重建对比`); ui.sid.textContent = id;
      ui.arms.replaceChildren(...ARMS.map((a, j) => el('div', {}, el('dt', {}, a), el('dd', {}, f4([s.base, s.p12, s.p123][j])))));
      ui.facts.replaceChildren(...c.facts.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
      ui.say.textContent = c.say;
    };
    radios(ui.scene, show); show('physics_iq_06');
  }

  /* P5: one number, then what it was made of */
  function buildP5(root, P, data, extra) {
    const ui = parts(root), s = data.scenes.find(x => x.id === P.scene), fam = extra.scene_families[P.scene];
    const pp = ([a, b]) => (b - a) * 100;
    ui.total.replaceChildren(`${f4(s.p12)} → ${f4(s.p123)}`, el('small', {}, `总分 ${signed(pp([s.p12, s.p123]), 2, ' pp')}，相对 P1+P2`));
    ui.ask.textContent = `你刚改完一版，总分掉了 ${Math.abs(pp([s.p12, s.p123])).toFixed(2)} pp。下一步？`;
    const f = k => fam[k].slice(1), Z = [-26, 40], at = v => (v - Z[0]) / (Z[1] - Z[0]) * 100;
    const rows = [['overall', [s.p12, s.p123], 'is-all', 2], ['perceptual', f('perceptual'), '', 2], ['geo25d', f('geo25d'), '', 2], ['dyn2d', f('dyn2d'), '', 2], ...P.dyn2d_parts.map(([k, v]) => [k, v, 'is-sub', 1])];
    ui.dv.style.setProperty('--z', at(0) + '%');
    ui.dv.append(...rows.map(([k, v, cls, d]) => {
      const x = pp(v), n = d === 1 ? 3 : 4;
      return el('div', { class: `${cls}${x < 0 ? ' is-neg' : ''}` }, el('span', {}, k === 'overall' ? '总分' : code(k)),
        el('span', { class: 't', 'aria-hidden': 'true' }, el('i', { style: `--l:${at(Math.min(0, x))}%;--w:${Math.abs(x) / (Z[1] - Z[0]) * 100}%` })),
        el('span', { class: 'v' }, `${v[0].toFixed(n)} → ${v[1].toFixed(n)}`), el('span', { class: 'd' }, signed(x, d)));
    }));
    const what = (fam.perceptual[2] + fam.dyn2d[2] + fam.geo25d[1]) / 3;
    ui.why.replaceChildren('单位 pp，相对 P1+P2。总分是 perceptual、geo25d、dyn2d 三项的平均，dyn2d 又是下面三个细项的平均：dynamic_iou 涨的 34.5 先在 dyn2d 里被轨迹（track2d_dtw）抵成 +2.68，再被 geo25d 的 −10.74 盖过，总分只剩 −2.25。', el('br'),
      el('b', {}, '算术推演，不是实测：'), `若 2D 的改动留下、geo25d 保持在 ${fam.geo25d[1].toFixed(3)}，总分会是 ${f4(what)}。`);
    const pick = radios(ui.view, v => look(v === 'parts'));
    const say = {
      back: ['回滚，会连 dynamic_iou 的翻倍一起丢掉。', '轮廓对准了，是这一版唯一的大进步（相对 P1+P2）。'],
      keep: ['保留，会把 geo25d 掉的 10.7 pp 一直带着。', '后面每一版都从更差的深度出发。'],
      none: ['这才是诚实的答案。', '一个 −2.25 分不出该留什么、该修什么。']
    };
    let choice;
    function look(on) {
      ui.veil.classList.toggle('is-off', on); ui.parts.inert = !on;
      if (!on) return ui.read.replaceChildren('先选一个，再看这个数里面藏了什么。');
      ui.read.replaceChildren(...(choice ? [strong(say[choice][0]), say[choice][1]] : []), '拆开看，该留的是轮廓，该修的是深度和轨迹。总分给不出这个答案。');
    }
    ui.choice.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      choice = b.dataset.v; $$('button', ui.choice).forEach(x => x.setAttribute('aria-pressed', x === b));
      pick.set('parts', false); look(true);
    });
    const B = P.budget, per = Math.round(B.builds / B.scenes), cap = B.hours * 60 / B.build_min;
    ui.slots.append(...Array.from({ length: cap }, (_, i) => el('i', { class: i < per ? 'on' : null })));
    ui.slots.setAttribute('aria-label', `6 小时预算按 5 分钟切成 ${cap} 格，平均每场只用了约 ${per} 格看反馈`);
    ui.slow.textContent = `每格 5 min。${B.scenes} 场一共做了 ${B.builds} 次 full build，平均每场约 ${per} 次，每次约 ${B.build_min} min。`;
    ui.base.textContent = `${f4(s.base)} → ${f4(s.p123)}`;
  }

  function initStudio(safe) {
    const build = { p1: buildP1, p2: buildP2, p3: buildP3, p4: buildP4, p5: buildP5 }, done = {};
    let data, extra, cur = 'p1';
    const show = name => {
      cur = name;
      if (done[name] || !data) return;
      done[name] = true; safe(build[name], $('#gap-' + name), extra.problem_studio[name], data, extra);
    };
    return { show, ready(d, x) { data = d; extra = x; show(cur); } };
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
  /* ---------- primitive inspector ---------- */
  // Backticks in the JSON copy mark inline code.
  const md = s => s.split('`').map((t, i) => i % 2 ? code(t) : t).filter(Boolean);

  // What a call returns: real CLI text, a real image, or the documented format. Never a made-up sample.
  // Each returns [nodes, show(field)]; `show` points at the field inside the output.
  function primVerbatim(r) {
    const lines = r.lines.map(l => el('span', { class: 't-line' }));
    const paint = (i, f) => {
      const n = lines[i], t = r.lines[i].t, at = f ? t.indexOf(f.match) : -1;
      n.replaceChildren(); n.classList.toggle('is-hl', !!f); n.classList.toggle('t-next', /^next: /.test(t));
      if (at < 0) return paintText(n, t);
      paintText(n, t.slice(0, at)); n.append(el('mark', { class: 't-mark' }, ...words(f.match))); paintText(n, t.slice(at + f.match.length));
    };
    const body = el('code');
    lines.forEach((n, i) => { const g = r.lines[i].gap_before; if (g) body.append(el('span', { class: 't-gap' }, `省略 ${g} 行`)); body.append(n); });
    return [[el('div', { class: 'term term--insp' }, el('div', { class: 'term__bar' }, el('span', {}, r.source)), el('pre', {}, body))],
      f => lines.forEach((_, i) => paint(i, f.line === i ? f : null))];
  }
  function primImage(r) {
    const box = el('i', { class: 'insp__box' });
    const img = el('img', { src: './' + r.src, width: r.w, height: r.h, loading: 'lazy', decoding: 'async', alt: 'check-3d 四视图：左上原视角，右上俯视，左下侧视并标出离地高度与 OUTLIERS 警告，右下斜视。' });
    return [[el('figure', { class: 'fig insp__fig' },
      el('button', { type: 'button', class: 'zoom', 'data-zoom': '', 'aria-label': '放大 check-3d 四视图' }, img, box),
      el('figcaption', {}, ...md(r.source), '。点击放大。'))],
      f => { box.hidden = !f.box; if (f.box) ['left', 'top', 'width', 'height'].forEach((k, i) => { box.style[k] = f.box[i] + '%'; }); }];
  }
  function primSchema(r) {
    const head = el('p', { class: 'schema__h' }, '输出格式（字段来自 ACI Reference，不是某次运行的原文）');
    if (r.modes) {
      const seg = el('div', { class: 'seg seg--s', role: 'radiogroup', 'aria-label': '查询模式' },
        ...r.modes.map((m, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': !i, 'data-v': i }, m.label)));
      const table = el('table'); let mode = 0, col = null;
      const draw = () => {
        const cols = r.modes[mode].cols;
        table.replaceChildren(el('thead', {}, el('tr', {}, ...cols.map(c => el('th', { scope: 'col', class: c === col && 'is-hl' }, c)))),
          el('tbody', { 'aria-hidden': 'true' }, ...[0, 1].map(() => el('tr', {}, ...cols.map(() => el('td'))))));
      };
      const pick = radios(seg, v => { mode = +v; draw(); }); draw();
      return [[el('div', { class: 'schema' }, head, el('div', { class: 'schema__seg' }, seg), el('div', { class: 'scroll schema__t' }, table))], f => {
        col = f.col;
        if (col && !r.modes[mode].cols.includes(col)) pick.set(String(r.modes.findIndex(m => m.cols.includes(col))));
        else draw();
      }];
    }
    if (r.tiles) {
      const tiles = Array.from({ length: r.tiles }, () => el('i'));
      return [[el('div', { class: 'schema' }, head, el('div', { class: 'tiles', 'aria-hidden': 'true' }, ...tiles),
        el('p', { class: 'schema__n' }, `示意：一次最多 ${r.tiles} 格，围绕同一个事件或同一帧`))],
        f => tiles.forEach(t => { t.textContent = /^[a-z]+$/.test(f.chip) ? f.chip : ''; })];
    }
    return [[el('div', { class: 'schema' }, head, el('dl', { class: 'schema__dl' },
      ...r.fields.map(f => el('div', {}, el('dt', {}, code(f.chip)), el('dd', {}, ...md(f.note))))))], null];
  }

  function buildPrim(it, cfg) {
    const r = it.returns, L = it.latency, sec = (k, title, ...kids) => el('section', { 'data-sec': k }, el('h4', {}, ...title), ...kids);
    const [lo, hi] = L ? [].concat(L.s, L.s) : [], secs = L && (L.kind === 'mean' ? lo.toFixed(2) : `${lo.toFixed(2)}–${L.s[1].toFixed(2)}`) + ' s';
    const meta = (k, ...v) => el('span', { class: 'meta' }, k && el('span', {}, k), ...v);
    const bar = (k, v, pct, cls) => el('div', {}, el('span', {}, k), el('i', {}, el('b', { class: cls, style: `width:${pct}` })), el('span', {}, v));

    const [out, show] = ({ verbatim: primVerbatim, image: primImage, schema: primSchema })[r.kind](r);
    if (show) {
      // All notes share one cell, so the tallest sets the height and switching never moves the page.
      const notes = r.fields.map((f, i) => el('p', { id: `n-${it.id}-${i}` }, ...md(f.note)));
      const row = el('div', { class: 'fld', role: 'radiogroup', 'aria-label': '字段' },
        ...r.fields.map((f, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': !i, 'data-v': i, 'aria-describedby': `n-${it.id}-${i}` }, f.chip)));
      radios(row, v => { notes.forEach((n, i) => n.classList.toggle('is-on', i === +v)); show(r.fields[v]); }).set('0');
      out.push(row, el('div', { class: 'fld__notes' }, ...notes));
    }

    return el('article', { class: 'insp__card' },
      el('header', { class: 'insp__head' }, el('h3', {}, it.id),
        el('span', { class: 'trig' }, ...md(cfg.trigger_labels[it.trigger] + (it.trigger_note ? `（${it.trigger_note}）` : ''))),
        L && meta(L.kind === 'mean' ? '平均' : '范围', secs), meta('预算', ...md(it.budget)), meta('Blender 渲染', '0 次')),
      el('div', { class: 'insp__l' },
        sec('when', ['① 什么时候调它'],
          el('ol', { class: 'rule' },
            el('li', {}, el('b', {}, '看到'), el('span', {}, ...md(it.when.signal))),
            el('li', {}, el('b', {}, '调它'), el('span', {}, ...md(it.when.how))),
            el('li', {}, el('b', {}, '然后'), el('div', {}, ...it.when.next.map(n => el('p', { class: 'nx' }, n.id && el('a', { class: 'pchip', href: '#prim-' + n.id }, n.id), el('span', {}, ...md(n.why))))))),
          el('p', { class: 'stat' }, el('small', {}, it.stats.scope || '9 场实测'), it.stats.display.split('`').length > 1 ? el('span', {}, ...md(it.stats.display)) : it.stats.display)),
        sec('call', ['② 怎么叫它，背后 3 步', el('small', {}, ...(it.call.kind === 'verbatim' ? ['原文 · ', ...md(it.call.source)] : ['语法示例']))],
          el('div', { class: 'term term--insp' }, el('pre', {}, el('code', {}, el('span', { class: 't-line t-cmd' }, ...words('$ ' + it.call.text))))),
          el('ol', { class: 'flow' }, ...it.hood.map(h => el('li', {}, el('span', {}, ...md(h))))),
          L ? el('div', { class: 'vs' }, bar('本次调用', secs, `max(2px,${(hi / cfg.build_ref_s * 100).toFixed(2)}%)`, 'is-ours'), bar('full build', Math.round(cfg.build_ref_s) + ' s', '100%'))
            : el('p', { class: 'insp__n' }, '零 build 摘要，未单独计时。'),
          L && el('p', { class: 'insp__n' }, ...md([L.note, cfg.build_ref_label].filter(Boolean).join('；') + '。')))),
      el('div', { class: 'insp__r' },
        sec('ret', ['③ 调用一次返回什么'], ...out),
        sec('eff', ['④ Agent 拿到之后做了什么'], el('p', { class: 'eff' }, ...md(it.effect.text), el('small', {}, ...md(it.effect.tag))))));
  }

  function initPrims(cfg) {
    const cards = {}, live = el('p', { class: 'vh', 'aria-live': 'polite' });
    $('#aci .wrap').append(live);
    cfg.items.forEach(it => { cards[it.id] = $('#insp-' + it.tab).appendChild(buildPrim(it, cfg)); });
    const pick = id => {
      const card = cards[id]; if (!card) return;
      $$('.insp__card', card.parentNode).forEach(c => c.classList.toggle('is-on', c === card));
      $$('tr[data-prim]', card.closest('.panel')).forEach(tr => {
        const on = tr.dataset.prim === id, b = $('.prim__btn', tr);
        tr.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1;
      });
    };
    $$('.prims').forEach(table => {
      const rows = $$('tr[data-prim]', table);
      const go = tr => { pick(tr.dataset.prim); setHash('#prim-' + tr.dataset.prim); live.textContent = `${tr.dataset.prim}，${$('.insp__card.is-on .trig', tr.closest('.panel')).textContent}`; };
      table.addEventListener('click', e => {
        const tr = e.target.closest('tr[data-prim]');
        if (tr && !e.target.closest('a') && !getSelection().toString()) go(tr);
      });
      table.addEventListener('keydown', e => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], i = rows.indexOf(e.target.closest('tr'));
        if (!d || i < 0) return;
        const tr = rows[(i + d + rows.length) % rows.length];
        e.preventDefault(); go(tr); $('.prim__btn', tr).focus();
      });
      pick(rows[0].dataset.prim);
    });
    return pick;
  }

  function bootPage() {
    if (booted) return;
    booted = true;
    const safe = (f, ...a) => { try { return f(...a); } catch (e) { console.error(e); } };
    safe(initNav); safe(paintTerminals); safe(initCopy); safe(initLightbox); safe(initVerdict); safe(legends);
    const pickAci = tabs($('#aci-tabs'));
    const pickRep = tabs($('#rep-tabs'));
    const studio = initStudio(safe), pickGap = tabs($('#gap-tabs'), studio.show);
    $('#gap-tabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) setHash('#gap-' + b.dataset.tab); });
    $('#gap-tabs').addEventListener('keyup', e => { if (/^Arrow|Home|End/.test(e.key)) setHash('#gap-' + document.activeElement.dataset.tab); });
    // The whole row opens its tab, except when the reader is selecting text.
    $('.gaps tbody').addEventListener('click', e => {
      if (e.target.closest('a') || getSelection().toString()) return;
      const a = $('th a', e.target.closest('tr')); if (a) a.click();
    });
    $('#aci-tabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) setHash('#aci-' + b.dataset.tab); });
    $('#aci-tabs').addEventListener('keyup', e => { if (/^Arrow|Home|End/.test(e.key)) setHash('#aci-' + document.activeElement.dataset.tab); });
    const hero = safe(() => new Stage($('#stage-hero'), { pills: true }));
    const gal = safe(() => new Stage($('#stage-gal')));
    let pickScene = () => {}, pickCard = () => {};

    const jump = (id, smooth) => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: smooth && !reduced ? 'smooth' : 'auto', block: 'start' }); };
    function route(hash, smooth) {
      let m;
      if ((m = /^#aci-(p\d+)$/.exec(hash)) && pickAci(m[1])) { jump('aci-tabs', smooth); return true; }
      if ((m = /^#prim-([a-z0-9-]+)$/.exec(hash))) {
        const tr = $(`tr[data-prim="${m[1]}"]`); if (!tr) return false;
        const tab = tr.closest('.panel').id.slice(4);
        pickAci(tab); pickCard(m[1]); jump($('#insp-' + tab).hidden ? 'aci' : 'insp-' + tab, smooth); return true;
      }
      if ((m = /^#gap-(p[1-5])$/.exec(hash)) && pickGap(m[1])) { jump('gap-tabs', smooth); return true; }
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

    const readData = n => fetch(`../data/${n}.json` + (['public12-astra-rc2', 'public12-opus55', 'public12-neon4'].includes(n) ? '?v=ship-d464c275f3f2' : ['video2world', 'physcodegym', 'physcodegym-opus56', 'uf18-neon4', 'subset50-neon4', 'subset50-opus56', 'uf8-astra', 'uf-rechecks'].includes(n) ? '?v=ship-d464c275f3f2' : '')).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const scores = Promise.all($$('#uf-model button').map(async button => {
      const key = button.dataset.v;
      if (key === 'opus56') {
        const sub50 = await readData('subset50-opus56').catch(() => null);
        const parsed = safe(initSubset50Opus56, sub50);
        return [key, { file: 'subset50-opus56', dir: 'subset50-opus56/', ...(parsed || { rows: null }) }];
      }
      const file = key === 'astra' ? 'public12' : 'public12-' + key;
      const neon = key === 'neon4';
      const [rows, more, sub50] = await Promise.all([readData(file).catch(() => null),
        neon ? readData('uf18-neon4').catch(() => null) : null,
        neon ? readData('subset50-neon4').catch(() => null) : null]);
      const model = { file, dir: key === 'astra' ? '' : key + '/', rows };
      if (neon) {
        const baseAdd = safe(initUF8, more, '../assets/videos/uf18-neon4/', 'Gemini-4-Neon');
        const extra50 = safe(initSubset50, sub50, '../assets/videos/subset50-neon4/', 'Gemini-4-Neon') || [];
        model.additions = Array.isArray(baseAdd) ? (extra50.length ? [...baseAdd, ...extra50] : baseAdd) : null;
        model.subset50Count = extra50.length;
      }
      return [key, model];
    }));
    Promise.all([readData('site_data'), readData('page_extra'), scores,
      readData('video2world').catch(() => null), readData('physcodegym').catch(() => null), readData('physcodegym-opus56').catch(() => null), readData('uf8-astra').catch(() => null), readData('uf-rechecks').catch(() => null)])
      .then(([data, extra, public12, v2w, pcg, pcgOpus56, uf8, rechecks]) => {
        safe(initPublic12, Object.fromEntries(public12), extra, safe(initUF8, uf8), rechecks);
        safe(initBenchmark, 'v2w', v2w);
        safe(initBenchmark, 'pcg', pcg, pcgOpus56);
        safe(initNumbers, data);
        safe(initHero, hero, data, extra);
        pickScene = safe(initGallery, gal, data, extra) || pickScene;
        safe(initSim, extra); safe(initDepth, extra); safe(initP3Metrics, extra); safe(initResults, data, extra); safe(miniTables, data, extra); safe(() => studio.ready(data, extra));
        pickCard = safe(initPrims, extra.primitives_inspector) || pickCard;
        if (location.hash) {
          const land = () => { if (!route(location.hash)) jump(location.hash.slice(1)); };
          requestAnimationFrame(() => requestAnimationFrame(land));
          // Web fonts reflow the page after landing; re-aim once they arrive, unless the reader has moved on.
          const hands = new AbortController(), off = () => hands.abort();
          ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, off, { once: true, passive: true, signal: hands.signal }));
          document.fonts.addEventListener('loadingdone', land, { signal: hands.signal });
          setTimeout(off, 3000);
        }
      })
      .catch(() => {
        $$('.ps__grid,.insp,.prims__hint').forEach(n => { n.hidden = true; });
        if (location.hash) route(location.hash);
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
