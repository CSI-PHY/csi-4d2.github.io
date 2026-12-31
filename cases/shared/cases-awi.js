"use strict";

(() => {
  const byId = id => document.getElementById(id);
  const viewer = byId("viewer");
  const list = byId("scene-list");
  const mainEl = document.querySelector("main");
  const DATA_URL = mainEl?.dataset?.cohortJson || "../../data/opus56_4d_agent_cases.json";
  const ASSET_DIR = mainEl?.dataset?.assetDir || "opus56_4d_agent";
  const MODEL_LABEL = mainEl?.dataset?.modelLabel || "Claude Opus 5.6 [High]";

  const finite = Number.isFinite;
  const score = n => finite(n) ? n.toFixed(4) : "—";
  const change = n => finite(n) ? (n < 0 ? "−" : n > 0 ? "+" : "") + Math.abs(n).toFixed(4) : "—";
  const pctChange = (delta, base) => {
    if (!finite(delta) || !finite(base) || base <= 0) return "";
    const pct = (delta / base) * 100;
    return (pct < 0 ? "−" : pct > 0 ? "+" : "") + Math.abs(pct).toFixed(1) + "%";
  };
  const changeWithPct = (delta, base) => {
    const abs = change(delta);
    const pct = pctChange(delta, base);
    return pct ? abs + " (" + pct + ")" : abs;
  };
  const tone = n => n > 0 ? "up" : n < 0 ? "down" : "";
  const deltaOf = row => row.scores?.delta?.overall;
  const families = {perceptual: "Perceptual", dyn2d: "2D Dyn.", geo25d: "2.5D Geo.", geo3d: "3D Geo.", dyn3d: "3D Dyn."};
  let filter = "all";
  let cards = [];

  function el(tag, cls = "", content = null) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== null) node.textContent = content;
    return node;
  }

  function badge(n, base) { return el("span", "delta " + tone(n), changeWithPct(n, base)); }
  function button(label) {
    const node = el("button", "", label);
    node.type = "button";
    return node;
  }
  function tokens(n) {
    if (!finite(n)) return "—";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1000) return Number((n / 1000).toFixed(1)) + "k";
    return String(Math.round(n));
  }
  function wall(n) {
    if (!finite(n)) return "—";
    if (n < 60) return Math.round(n) + "s";
    if (n < 3600) return (n / 60).toFixed(1) + "m";
    const minutes = Math.round(n / 60);
    return Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
  }
  function avgOf(rows, pick) {
    const vals = rows.map(pick).filter(finite);
    return vals.length ? {n: vals.length, mean: vals.reduce((a, b) => a + b, 0) / vals.length} : {n: 0, mean: null};
  }
  function freshTokens(cost) {
    if (!cost) return null;
    if (finite(cost.fresh_tokens)) return cost.fresh_tokens;
    const uncached = finite(cost.uncached_input_tokens) ? cost.uncached_input_tokens : 0;
    const cacheCreate = finite(cost.cache_creation_tokens) ? cost.cache_creation_tokens : 0;
    if (finite(cost.output_tokens) && (finite(cost.uncached_input_tokens) || finite(cost.cache_creation_tokens))) {
      return uncached + cacheCreate + cost.output_tokens;
    }
    return null;
  }

  function renderSummary(cohort, rows) {
    const summary = cohort.summary;
    const root = byId("summary");
    root.replaceChildren();
    function kpi(label, ...items) {
      const card = el("section", "kpi");
      const value = el("div", "kpi-value");
      value.append(...items);
      card.append(el("h2", "", label), value);
      root.append(card);
      return card;
    }
    const note = (card, text) => card.append(el("p", "", text));
    const overall = kpi("Matched overall · " + cohort.scored_count + "/" + cohort.total_count,
      el("b", "num", score(summary.raw.overall) + " → " + score(summary.agent.overall)), badge(summary.delta.overall, summary.raw.overall));
    note(overall, cohort.real_count + " Real · " + cohort.synthetic_count + " Synthetic · Rolling AWI v2.1.1b");

    const split = kpi("Win / loss split", summary.wins + " Wins / " + summary.losses + " Losses");
    const rate = cohort.scored_count ? (100 * summary.wins / cohort.scored_count).toFixed(1) + "%" : "—";
    note(split, rate + " win rate" + (summary.ties ? " · " + summary.ties + " tied" : ""));

    const rawWall = avgOf(rows, r => r.raw_cost?.wall_s ?? r.raw_cost?.agent_s);
    const agentWall = avgOf(rows, r => r.agent_cost?.wall_s ?? r.agent_cost?.agent_s);
    const rawBuilds = avgOf(rows, r => r.raw_cost?.builds_total);
    const agentBuilds = avgOf(rows, r => r.agent_cost?.builds_total);
    const rawTurns = avgOf(rows, r => r.raw_cost?.num_turns);
    const agentTurns = avgOf(rows, r => r.agent_cost?.num_turns);
    const firstFull = avgOf(rows, r => r.agent_cost?.time_to_first_full_s);
    const minutes = n => finite(n) ? (n / 60).toFixed(1) + " min" : "—";
    const timing = kpi("Mean time & iterations",
      el("b", "num", (finite(rawWall.mean) ? minutes(rawWall.mean) + " → " : "") + minutes(agentWall.mean)),
      el("span", "ratio", finite(agentBuilds.mean) ? (finite(rawBuilds.mean) ? rawBuilds.mean.toFixed(0) + "→" : "") + agentBuilds.mean.toFixed(1) + " builds" : "— builds"));
    note(timing, "Turns " + (finite(rawTurns.mean) ? Math.round(rawTurns.mean) + " → " : "") + (finite(agentTurns.mean) ? Math.round(agentTurns.mean) : "—") +
      (finite(firstFull.mean) ? " · 1st full @ " + minutes(firstFull.mean) : ""));

    const rawTot = avgOf(rows, r => r.raw_cost?.total_tokens);
    const agentTot = avgOf(rows, r => r.agent_cost?.total_tokens);
    const rawFresh = avgOf(rows, r => freshTokens(r.raw_cost));
    const agentFresh = avgOf(rows, r => freshTokens(r.agent_cost));
    const rawOut = avgOf(rows, r => r.raw_cost?.output_tokens);
    const agentOut = avgOf(rows, r => r.agent_cost?.output_tokens);
    const rawThink = avgOf(rows, r => r.raw_cost?.reasoning_tokens);
    const agentThink = avgOf(rows, r => r.agent_cost?.reasoning_tokens);
    const tokenCard = kpi("Mean token usage", el("b", "num", (finite(rawTot.mean) ? tokens(rawTot.mean) + " → " : "") + tokens(agentTot.mean)));
    note(tokenCard, "Fresh " + (finite(rawFresh.mean) ? tokens(rawFresh.mean) + " → " : "") + tokens(agentFresh.mean));
    note(tokenCard, "Output " + (finite(rawOut.mean) ? tokens(rawOut.mean) + " → " : "") + tokens(agentOut.mean) + " (think " + (finite(rawThink.mean) ? tokens(rawThink.mean) + " → " : "") + tokens(agentThink.mean) + ")");
  }

  function telemetryStrip(row) {
    const c = row.agent_cost || {};
    const strip = el("div", "telemetry-strip");
    function chip(label, mainText, subText = "") {
      const node = el("span", "tele-chip");
      node.append(el("span", "tele-lbl", label), el("b", "", mainText));
      if (subText) node.append(el("small", "", subText));
      strip.append(node);
    }
    // 1. Builds (compile iterations)
    if (finite(c.builds_total)) {
      const bSub = [];
      if (finite(c.builds_fast)) bSub.push(c.builds_fast + " fast");
      if (finite(c.builds_preview)) bSub.push(c.builds_preview + " prev");
      if (finite(c.builds_full)) bSub.push(c.builds_full + " full");
      chip("Builds 轮数", c.builds_total + " rounds", bSub.length ? "(" + bSub.join(" · ") + ")" : "");
    }
    // 2. Agent Turns
    if (finite(c.num_turns)) {
      chip("Turns 轮次", String(c.num_turns), finite(c.n_tool_uses) ? "(" + c.n_tool_uses + " tools)" : "");
    }
    // 3. Time
    const wSec = finite(c.wall_s) ? c.wall_s : c.agent_s;
    if (finite(wSec)) {
      const tSub = [];
      if (finite(c.agent_s) && finite(c.wall_s)) tSub.push("agent " + wall(c.agent_s));
      if (finite(c.time_to_first_full_s)) tSub.push("1st full " + wall(c.time_to_first_full_s));
      chip("Time 耗时", wall(wSec), tSub.length ? "(" + tSub.join(" · ") + ")" : "");
    }
    // 4. Tokens
    const fresh = freshTokens(c);
    if (finite(c.total_tokens) || finite(c.output_tokens)) {
      const tokSub = [];
      if (finite(fresh)) tokSub.push(tokens(fresh) + " fresh");
      if (finite(c.output_tokens)) tokSub.push(tokens(c.output_tokens) + " out");
      if (finite(c.reasoning_tokens)) tokSub.push(tokens(c.reasoning_tokens) + " think");
      if (finite(c.cached_input_tokens)) tokSub.push(tokens(c.cached_input_tokens) + " cache");
      chip("Tokens", tokens(c.total_tokens), tokSub.length ? "(" + tokSub.join(" · ") + ")" : "");
    }
    // 5. Tier Avg Latency
    if (finite(c.fast_avg_s) || finite(c.preview_avg_s) || finite(c.full_avg_s)) {
      const lat = [];
      if (finite(c.fast_avg_s)) lat.push("fast " + c.fast_avg_s.toFixed(1) + "s");
      if (finite(c.preview_avg_s)) lat.push("prev " + c.preview_avg_s.toFixed(1) + "s");
      if (finite(c.full_avg_s)) lat.push("full " + c.full_avg_s.toFixed(0) + "s");
      chip("Avg Build", lat.join(" · "));
    }
    // 6. AWI 5 Primitives
    const p = c.primitives;
    if (p && typeof p === "object") {
      const plist = [
        ["status", p.status],
        ["observe", p.observe],
        ["compile", p.compile_total],
        ["diff", p.diff],
        ["ckpt", p.checkpoint],
      ].filter(([, v]) => finite(v)).map(([k, v]) => k + " " + v);
      if (plist.length) chip("AWI Primitives", plist.join(" · "));
    }
    return strip;
  }

  function costFooter(cost = {}) {
    cost = cost || {};
    const footer = el("div", "cost");
    const details = el("details");
    const fresh = freshTokens(cost);
    const counts = [
      ["Wall time", finite(cost.wall_s) ? wall(cost.wall_s) : "—"],
      ["Agent time", finite(cost.agent_s) ? wall(cost.agent_s) : "—"],
      ["Compile builds", finite(cost.builds_total) ? String(cost.builds_total) : "—"],
      ["Agent turns", finite(cost.num_turns) ? String(cost.num_turns) : "—"],
      ["Fresh tokens", finite(fresh) ? fresh.toLocaleString("en-US") : "—"],
      ["Uncached input", finite(cost.uncached_input_tokens) ? cost.uncached_input_tokens.toLocaleString("en-US") : "—"],
      ["Cache creation", finite(cost.cache_creation_tokens) ? cost.cache_creation_tokens.toLocaleString("en-US") : "—"],
      ["Cached read", finite(cost.cached_input_tokens) ? cost.cached_input_tokens.toLocaleString("en-US") : "—"],
      ["Output", finite(cost.output_tokens) ? cost.output_tokens.toLocaleString("en-US") : "—"],
      ["Thinking / reasoning", finite(cost.reasoning_tokens) ? cost.reasoning_tokens.toLocaleString("en-US") : "—"],
      ["Total tokens", finite(cost.total_tokens) ? cost.total_tokens.toLocaleString("en-US") : "—"],
    ];
    const breakdown = el("dl");
    const lines = [];
    for (const [label, value] of counts) {
      if (value === "—" && (label === "Cache creation" || label === "Compile builds" || label === "Agent turns")) continue;
      lines.push(label + " " + value);
      breakdown.append(el("dt", "", label), el("dd", "", value));
    }
    const caption = el("summary", "", finite(cost.total_tokens) || finite(fresh)
      ? tokens(cost.total_tokens) + " tok" + (finite(fresh) ? " (" + tokens(fresh) + " fresh)" : "") : "Tokens —");
    caption.title = lines.join("\n");
    details.append(caption, breakdown);
    const runTime = finite(cost.wall_s) ? cost.wall_s : cost.agent_s;
    const summaryBits = ["Time " + wall(runTime)];
    if (finite(cost.builds_total)) summaryBits.push(cost.builds_total + " builds");
    if (finite(cost.num_turns)) summaryBits.push(cost.num_turns + " turns");
    footer.append(el("span", "", summaryBits.join(" · ")), details);
    return footer;
  }

  function mediaURL(path) {
    const re = new RegExp("^\\.\\.\\/\\.\\.\\/assets\\/cases\\/" + ASSET_DIR.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\/[A-Za-z0-9_.-]+\\/(input|raw|agent)\\.mp4$");
    if (typeof path !== "string" || !re.test(path)) return null;
    const url = new URL(path, document.baseURI);
    const base = new URL("../../assets/cases/" + ASSET_DIR + "/", document.baseURI);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname) ? url.href : null;
  }

  function sceneCard(row) {
    const card = el("article", "scene");
    const heading = el("div", "scene-head");
    const title = el("div", "scene-title");
    title.append(el("h3", "", row.display_name || row.name || row.id), el("span", "tag", row.split === "real" ? "Real" : "Synthetic"));
    if (row.release_tag) title.append(el("span", "tag awi-ver", row.release_tag));
    const pair = el("div", "pair");
    pair.append("Raw ", el("b", "", score(row.scores.raw.overall)), " → +4D ", el("b", "", score(row.scores.agent.overall)), badge(deltaOf(row), row.scores.raw.overall));
    heading.append(title, pair);
    const strip = el("div", "metrics");
    for (const [key, label] of Object.entries(families)) {
      const raw = row.scores.raw[key], agent = row.scores.agent[key], delta = row.scores.delta[key];
      if (!finite(raw) && !finite(agent)) continue;
      const chip = el("span", "metric");
      const pct = pctChange(delta, raw);
      chip.append(el("strong", "", label), el("small", "", score(raw) + " → " + score(agent)), el("small", tone(delta), "(" + change(delta) + (pct ? " · " + pct : "") + ")"));
      strip.append(chip);
    }
    const tele = telemetryStrip(row);
    const panels = el("div", "panels");
    const videos = [];
    const transport = el("div", "transport");
    const play = button("▶ Play");
    play.className = "play";
    const range = el("input");
    range.type = "range"; range.min = 0; range.max = 1; range.step = .001; range.value = 0;
    range.setAttribute("aria-label", "Seek all videos for " + row.name);
    const clock = el("output", "clock");
    const loop = el("input");
    loop.type = "checkbox"; loop.checked = false;
    const loopLabel = el("label");
    loopLabel.append(loop, " Loop");
    const sync = button("Sync");
    sync.title = "Align every video with the input timeline";
    const status = el("span", "clock");
    status.setAttribute("role", "status");
    transport.append(play, range, clock, loopLabel, sync, status);
    card.append(heading, strip, tele, panels, transport);

    const meta = row.videos || {};
    let active = false, buffering = false, loaded = false, frame = 0, position = 0, epoch = 0;
    const duration = () => videos[0]?.duration > 0 && finite(videos[0].duration) ? videos[0].duration : meta.duration_s;
    function readout() {
      const length = duration();
      clock.textContent = finite(length) ? (position * length).toFixed(1) + "s / " + length.toFixed(1) + "s" : "— / —";
      range.value = position;
      range.setAttribute("aria-valuetext", clock.textContent);
    }
    function seek(video, fraction) {
      if (finite(video.duration) && video.duration > 0) video.currentTime = fraction * video.duration;
    }
    function align(fraction) {
      position = Math.max(0, Math.min(1, fraction));
      videos.forEach(video => seek(video, position));
      readout();
    }
    function setSpeed() {
      const speed = Number(byId("speed").value);
      for (const video of videos) {
        const factor = finite(video.duration) && duration() > 0 ? video.duration / duration() : 1;
        video.playbackRate = Math.min(16, Math.max(.0625, speed * factor));
      }
    }
    function pause() {
      active = false; buffering = false; epoch++;
      cancelAnimationFrame(frame);
      videos.forEach(video => video.pause());
      play.textContent = "▶ Play";
      status.textContent = "";
    }
    function tick() {
      if (!active || buffering) return;
      const leader = videos[0];
      if (leader.duration > 0 && finite(leader.duration) && !leader.seeking) {
        position = leader.currentTime / leader.duration;
        for (const video of videos.slice(1)) {
          if (finite(video.duration) && !video.seeking && Math.abs(video.currentTime - position * video.duration) > .09) seek(video, position);
        }
        readout();
      }
      frame = requestAnimationFrame(tick);
    }
    function resume() {
      if (!active || !buffering || videos.some(video => video.readyState < 3)) return;
      buffering = false;
      const request = ++epoch;
      setSpeed();
      Promise.all(videos.map(video => video.play())).then(() => {
        if (active && request === epoch) {
          status.textContent = "";
          cancelAnimationFrame(frame);
          tick();
        }
      }).catch(() => {
        if (request === epoch) { pause(); status.textContent = "Playback interrupted. Press Play to retry."; }
      });
    }
    function waitTogether() {
      if (!active || buffering) return;
      buffering = true; epoch++;
      cancelAnimationFrame(frame);
      videos.forEach(video => video.pause());
      status.textContent = "Buffering…";
      resume();
    }
    function load() {
      if (loaded) return;
      loaded = true;
      for (const video of videos) if (video.dataset.src) video.src = video.dataset.src;
    }
    function start() {
      if (active || play.disabled) return;
      load();
      active = true;
      buffering = true;
      play.textContent = "Ⅱ Pause";
      status.textContent = "Buffering…";
      if (position >= .999) align(0);
      for (const video of videos) video.preload = "auto";
      resume();
    }
    const toggle = () => active ? pause() : start();
    for (const [key, label] of [["input","Input"], ["raw","Raw Baseline"], ["agent","+ 4D-Agent"]]) {
      const panel = el("figure", "panel " + key);
      const header = el("header");
      header.append(el("strong", "panel-label", label + (key === "input" ? "" : " · " + MODEL_LABEL)));
      if (key === "input") {
        const info = [];
        if (finite(meta.duration_s)) info.push(Number(meta.duration_s.toFixed(1)) + "s");
        if (finite(meta.fps)) info.push(meta.fps + "fps");
        header.append(el("span", "num", info.join(" · ")));
      } else {
        const marks = el("span", "num", score(row.scores[key].overall));
        if (key === "agent") marks.append(" ", badge(deltaOf(row), row.scores.raw.overall));
        header.append(marks);
      }
      const screen = el("div", "screen");
      const video = el("video");
      video.preload = "metadata"; video.muted = true; video.defaultMuted = true; video.playsInline = true; video.loop = false;
      video.setAttribute("aria-label", row.name + " · " + label);
      const src = mediaURL(meta[key]);
      if (src) video.dataset.src = src;
      const error = el("span", "media-error", "Video unavailable");
      error.hidden = !!src;
      if (!src) play.disabled = true;
      video.addEventListener("error", () => { pause(); error.hidden = false; play.disabled = true; });
      video.addEventListener("click", toggle);
      video.addEventListener("loadedmetadata", () => { seek(video, position); setSpeed(); readout(); });
      video.addEventListener("canplay", resume);
      video.addEventListener("waiting", waitTogether);
      if (key === "input") video.addEventListener("ended", () => { if (!loop.checked) { pause(); align(1); } });
      screen.append(video, error);
      videos.push(video);
      panel.append(header, screen);
      if (key !== "input") panel.append(costFooter(row[key + "_cost"]));
      else if (finite(meta.width) && finite(meta.height)) panel.append(el("div", "cost", meta.width + " × " + meta.height + " px"));
      panels.append(panel);
    }
    range.addEventListener("input", () => { load(); align(Number(range.value)); });
    play.addEventListener("click", toggle);
    sync.addEventListener("click", () => { load(); align(position); });
    loop.addEventListener("change", () => videos.forEach(video => { video.loop = loop.checked; }));
    readout();
    return {row, card, load, start, pause, setSpeed};
  }

  const matches = {
    all: () => true,
    wins: row => deltaOf(row) > 0,
    losses: row => deltaOf(row) < 0,
    real: row => row.split === "real",
    synthetic: row => row.split === "synthetic"
  };
  function compare(a, b) {
    const mode = byId("sort").value;
    const nameOrder = (a.row.display_name || a.row.name).localeCompare(b.row.display_name || b.row.name, "en", {numeric: true});
    if (mode === "name") return nameOrder;
    const value = row => {
      if (mode === "agent_time") return row.agent_cost?.wall_s ?? row.agent_cost?.agent_s;
      if (mode === "builds") return row.agent_cost?.builds_total;
      if (mode === "agent" || mode === "raw") return row.scores[mode].overall;
      return deltaOf(row);
    };
    const x = value(a.row), y = value(b.row);
    if (finite(x) !== finite(y)) return finite(x) ? -1 : 1;
    if (!finite(x)) return nameOrder;
    return (mode === "gain-asc" ? x - y : y - x) || nameOrder;
  }

  const controllers = new WeakMap();
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      controllers.get(entry.target).load();
      nearby.unobserve(entry.target);
    }
  }, {rootMargin: "380px 0px"});
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) if (!entry.isIntersecting) controllers.get(entry.target).pause();
  });

  function showCases() {
    const query = byId("search").value.trim().toLowerCase();
    const ordered = cards.filter(({row}) => matches[filter](row) &&
      [row.id, row.name, row.display_name].some(name => String(name || "").toLowerCase().includes(query))).sort(compare);
    for (const item of cards) item.pause();
    list.replaceChildren(...ordered.map(item => item.card));
    byId("empty").hidden = ordered.length > 0;
    byId("case-count").textContent = ordered.length + (ordered.length === 1 ? " case" : " cases") +
      (ordered.length === cards.length ? "" : " of " + cards.length);
    for (const pill of byId("filters").children) pill.setAttribute("aria-pressed", String(pill.dataset.filter === filter));
  }
  function visibleCard(card) {
    if (!card.isConnected) return false;
    const rect = card.getBoundingClientRect();
    const top = document.querySelector(".toolbar").getBoundingClientRect().bottom;
    return rect.bottom > Math.max(0, top) && rect.top < innerHeight;
  }

  function initToolbar() {
    const counts = byId("filters");
    const labels = {all: "All", wins: "Wins (+Δ)", losses: "Losses (−Δ)", real: "Real", synthetic: "Synthetic"};
    counts.replaceChildren();
    for (const [key, label] of Object.entries(labels)) {
      const n = cards.filter(item => matches[key](item.row)).length;
      const pill = button(key === "wins" || key === "losses" ? label : label + " (" + n + ")");
      pill.dataset.filter = key;
      pill.onclick = () => { filter = key; showCases(); };
      counts.append(pill);
    }
    byId("search").oninput = showCases;
    byId("sort").onchange = showCases;
    byId("speed").onchange = () => cards.forEach(item => item.setSpeed());
    byId("play-visible").onclick = () => cards.filter(item => visibleCard(item.card)).forEach(item => item.start());
    byId("pause-all").onclick = () => cards.forEach(item => item.pause());
    byId("clear").onclick = () => { filter = "all"; byId("search").value = ""; showCases(); };
  }

  async function loadCohort() {
    const state = byId("load-state");
    byId("retry").hidden = true;
    state.hidden = false;
    state.textContent = "Loading matched cases…";
    try {
      const response = await fetch(DATA_URL, {cache: "no-cache"});
      if (!response.ok) throw Error("Unavailable");
      const {schema_version, cohort, cases} = await response.json();
      if (schema_version !== 1 || !cohort?.summary || !Array.isArray(cases)) throw Error("Invalid dataset");
      cards = cases.map(sceneCard);
      for (const item of cards) {
        controllers.set(item.card, item);
        visibility.observe(item.card);
        nearby.observe(item.card);
      }
      if (cohort.title) {
        const parts = cohort.title.split(" + ");
        byId("cohort-title").replaceChildren(parts.shift());
        if (parts.length) byId("cohort-title").append(" ", el("span", "", "+ " + parts.join(" + ")));
      }
      renderSummary(cohort, cases);
      initToolbar();
      viewer.hidden = false;
      showCases();
      state.hidden = true;
    } catch {
      cards.forEach(item => item.pause());
      byId("summary").replaceChildren();
      viewer.hidden = true;
      state.textContent = "Case data is currently unavailable.";
      byId("retry").hidden = false;
    }
  }
  byId("retry").onclick = loadCohort;
  document.addEventListener("visibilitychange", () => { if (document.hidden) cards.forEach(item => item.pause()); });
  const PASS_SHA256 = "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3";
  const PASS_FNV = 0x7238631b;
  function fnv1a(str) {
    const bytes = new TextEncoder().encode(str);
    let h = 2166136261;
    for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0;
    return h;
  }
  async function verifyPass(raw) {
    const v = String(raw || "").trim();
    if (!v) return false;
    if (globalThis.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
      return hex === PASS_SHA256;
    }
    return fnv1a(v) === PASS_FNV;
  }
  let unlocked = false;
  try { unlocked = sessionStorage.getItem("csi4d2_auth") === "1"; } catch {}
  if (unlocked) {
    document.documentElement.classList.remove("is-locked");
    loadCohort();
  } else {
    const form = byId("gate-form"), input = byId("gate-input"), err = byId("gate-err");
    if (form && input) {
      form.addEventListener("submit", async e => {
        e.preventDefault();
        if (await verifyPass(input.value)) {
          try { sessionStorage.setItem("csi4d2_auth", "1"); } catch {}
          document.documentElement.classList.remove("is-locked");
          loadCohort();
        } else {
          if (err) err.hidden = false;
          input.select();
          input.focus();
        }
      });
    } else {
      document.documentElement.classList.remove("is-locked");
      loadCohort();
    }
  }
})();
