(() => {
  "use strict";

  const PRIMARY_URL =
    "https://api.github.com/repos/CSI-PHY/csi-4d2.github.io/contents/board.json?ref=board-data";
  const FALLBACK_RAW_BASE =
    "https://raw.githubusercontent.com/CSI-PHY/csi-4d2.github.io/board-data/board.json";
  const FALLBACK_LOCAL_BASE = "../data/colleague-board.json";
  const REFRESH_INTERVAL_MS = 60000;

  const STATE_LABELS = {
    pending: "待跑",
    running: "运行中",
    completed: "已完成",
    uploaded: "已入库",
    failed: "失败",
    audit_failed: "审核失败",
    quota_hold: "配额暂停",
  };

  const ISSUE_STATES = new Set(["failed", "audit_failed", "quota_hold"]);
  const DONE_STATES = new Set(["completed", "uploaded"]);

  let boardData = null;
  let dataSource = "";
  let activeFilter = "all";
  let isFetching = false;
  let lastFetchMs = 0;
  let refreshTimer = null;
  let started = false;

  const expandedBranches = new Set();
  const branchSceneFilters = new Map();

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = String(v);
        else if (k === "dataset" && typeof v === "object") {
          for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
        } else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, v === true ? "" : String(v));
        }
      }
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === "string" || typeof child === "number") {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function fmtHours(sec) {
    const s = Number(sec) || 0;
    if (s <= 0) return "0.0 h";
    if (s < 3600) return `${(s / 60).toFixed(0)} m`;
    return `${(s / 3600).toFixed(1)} h`;
  }

  function fmtSceneDuration(sec) {
    const s = Number(sec) || 0;
    if (s <= 0) return "—";
    if (s < 60) return `${Math.round(s)}s`;
    if (s < 3600) return `${(s / 60).toFixed(1)}m`;
    return `${(s / 3600).toFixed(2)}h`;
  }

  function fmtTokens(n) {
    const v = Number(n) || 0;
    if (v <= 0) return "0";
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return String(Math.round(v));
  }

  function fmtClockHHMM(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function fmtShortTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  function fmtRelative(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return "刚刚";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m 前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h 前`;
    return `${Math.floor(diffSec / 86400)}d 前`;
  }

  function safeGitHubBranchUrl(url) {
    if (typeof url === "string" && url.startsWith("https://github.com/CSI-PHY/CSI-4D2/tree/")) {
      return url;
    }
    return "https://github.com/CSI-PHY/CSI-4D2";
  }

  function branchDoneCount(b) {
    const c = b.counts || {};
    return (Number(c.completed) || 0) + (Number(c.uploaded) || 0);
  }

  function branchIssueCount(b) {
    const c = b.counts || {};
    return (Number(c.failed) || 0) + (Number(c.audit_failed) || 0) + (Number(c.quota_hold) || 0);
  }

  function filterBranches(branches) {
    if (activeFilter === "all") return branches;
    if (activeFilter.startsWith("owner:")) {
      const target = activeFilter.slice(6);
      return branches.filter((b) => b.owner === target);
    }
    if (activeFilter.startsWith("bench:")) {
      const target = activeFilter.slice(6);
      return branches.filter((b) => b.benchmark === target);
    }
    return branches;
  }

  function filterScenes(scenes, mode) {
    if (mode === "all") return scenes;
    if (mode === "running") return scenes.filter((s) => s.state === "running");
    if (mode === "done") return scenes.filter((s) => DONE_STATES.has(s.state));
    if (mode === "issues") return scenes.filter((s) => ISSUE_STATES.has(s.state));
    if (mode === "pending") return scenes.filter((s) => s.state === "pending");
    return scenes;
  }

  async function fetchLiveBoard() {
    const attempts = [
      {
        label: "GitHub API",
        url: PRIMARY_URL,
        init: {
          headers: { Accept: "application/vnd.github.raw" },
          cache: "no-store",
        },
      },
      {
        label: "Raw CDN",
        url: `${FALLBACK_RAW_BASE}?t=${Date.now()}`,
        init: { cache: "no-store" },
      },
      {
        label: "本地快照",
        url: `${FALLBACK_LOCAL_BASE}?t=${Date.now()}`,
        init: { cache: "no-store" },
      },
    ];

    let lastErr = null;
    for (const a of attempts) {
      try {
        const res = await fetch(a.url, a.init);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json || !Array.isArray(json.branches)) {
          throw new Error("Invalid board payload");
        }
        return { data: json, source: a.label };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Failed to load board data");
  }

  function renderSyncStatus(statusText, isErr, sourceLabel) {
    const meta = document.getElementById("board-sync-meta");
    if (!meta) return;
    clear(meta);
    meta.classList.toggle("is-err", Boolean(isErr));
    const dotClass = isErr ? "dot dot--warn" : "dot dot--pos";
    meta.appendChild(el("i", { class: dotClass, "aria-hidden": "true" }));
    meta.appendChild(el("span", { text: statusText }));
    if (sourceLabel && sourceLabel !== "GitHub API") {
      meta.appendChild(el("span", { class: "board-sync__src", text: sourceLabel }));
    }
  }

  function renderKpis(visibleBranches) {
    const kpiBox = document.getElementById("board-kpis");
    if (!kpiBox) return;
    clear(kpiBox);

    let total = 0;
    let done = 0;
    let uploaded = 0;
    let running = 0;
    let issues = 0;
    let wallS = 0;
    let tokens = 0;
    let priorDone = 0;
    let targetSum = 0;

    for (const b of visibleBranches) {
      const c = b.counts || {};
      const t = b.totals || {};
      total += Number(c.total) || 0;
      done += branchDoneCount(b);
      uploaded += Number(c.uploaded) || 0;
      running += Number(c.running) || 0;
      issues += branchIssueCount(b);
      wallS += Number(t.wall_s) || 0;
      tokens += Number(t.total_tokens) || 0;
      priorDone += Number(b.prior_done) || 0;
      targetSum += Number(b.target_total) || 0;
    }

    const pct = total > 0 ? ((done / total) * 100).toFixed(1) : "0.0";

    const items = [
      {
        title: "总推进度",
        sub: `已入库 ${uploaded} · 完成率 ${pct}%`,
        val: `${done} / ${total}`,
        cls: done > 0 ? "is-pos" : "",
      },
      {
        title: "运行中 / 异常",
        sub: `活跃运行 ${running} · 失败/审核/配额 ${issues}`,
        val: `${running} / ${issues}`,
        cls: issues > 0 ? "is-warn" : running > 0 ? "is-accent" : "",
      },
      {
        title: "累计耗时",
        sub: `当前视图 ${visibleBranches.length} 条分支有效墙钟`,
        val: fmtHours(wallS),
        cls: "",
      },
      {
        title: "累计 Token",
        sub: `已有前置归档 ${priorDone} 场 · 合并目标 ${targetSum}`,
        val: fmtTokens(tokens),
        cls: "",
      },
    ];

    for (const item of items) {
      kpiBox.appendChild(
        el(
          "div",
          null,
          el("dt", null, el("b", { text: item.title }), el("span", { text: item.sub })),
          el("dd", { class: item.cls || null, text: item.val })
        )
      );
    }
  }

  function renderSceneTable(branchObj) {
    const scenes = Array.isArray(branchObj.scenes) ? branchObj.scenes : [];
    const curMode = branchSceneFilters.get(branchObj.branch) || "all";

    const nAll = scenes.length;
    const nRun = scenes.filter((s) => s.state === "running").length;
    const nDone = scenes.filter((s) => DONE_STATES.has(s.state)).length;
    const nIss = scenes.filter((s) => ISSUE_STATES.has(s.state)).length;
    const nPend = scenes.filter((s) => s.state === "pending").length;

    const filterSpecs = [
      { key: "all", label: `全部 (${nAll})` },
      { key: "running", label: `运行中 (${nRun})` },
      { key: "done", label: `已完成 (${nDone})` },
      { key: "issues", label: `异常 (${nIss})` },
      { key: "pending", label: `待跑 (${nPend})` },
    ];

    const seg = el("div", { class: "seg seg--s", role: "radiogroup", "aria-label": `${branchObj.branch} 场景状态筛选` });
    for (const fs of filterSpecs) {
      seg.appendChild(
        el("button", {
          type: "button",
          role: "radio",
          "aria-checked": curMode === fs.key ? "true" : "false",
          text: fs.label,
          onClick: () => {
            branchSceneFilters.set(branchObj.branch, fs.key);
            renderAll();
          },
        })
      );
    }

    const filtered = filterScenes(scenes, curMode);
    const bar = el(
      "div",
      { class: "bdetail__bar" },
      seg,
      el("span", { class: "bdetail__count", text: `显示 ${filtered.length} / ${nAll} 场` })
    );

    const wrap = el("div", { class: "bdetail" }, bar);

    if (filtered.length === 0) {
      wrap.appendChild(el("p", { class: "board-empty", text: "当前筛选状态下暂无场景记录。" }));
      return wrap;
    }

    const thead = el(
      "thead",
      null,
      el(
        "tr",
        null,
        el("th", { scope: "col", text: "#" }),
        el("th", { scope: "col", text: "场景" }),
        el("th", { scope: "col", text: "Domain" }),
        el("th", { scope: "col", text: "状态" }),
        el("th", { scope: "col", text: "Attempt" }),
        el("th", { scope: "col", text: "耗时" }),
        el("th", { scope: "col", text: "Token" }),
        el("th", { scope: "col", text: "Audits" }),
        el("th", { scope: "col", text: "Drive" }),
        el("th", { scope: "col", text: "更新时间" })
      )
    );

    const tbody = el("tbody");
    for (const sc of filtered) {
      const st = STATE_LABELS[sc.state] ? sc.state : "pending";
      const stBadge = el(
        "span",
        { class: `bstate bstate--${st}` },
        el("i", { class: "dot", "aria-hidden": "true" }),
        STATE_LABELS[st] || st
      );

      let auditNode;
      if (sc.audits_passed === true) {
        auditNode = el("span", { class: "bflag-ok", text: "✓" });
      } else if (sc.audits_passed === false) {
        auditNode = el("span", { class: "bflag-no", text: "✗" });
      } else {
        auditNode = el("span", { class: "bflag-na", text: "—" });
      }

      const driveNode = sc.drive_uploaded
        ? el("span", { class: "bflag-ok", text: "✓" })
        : el("span", { class: "bflag-na", text: "—" });

      const ts = sc.finished_utc || sc.started_utc || null;

      tbody.appendChild(
        el(
          "tr",
          null,
          el("td", { text: sc.slot ?? "—" }),
          el("td", { class: "bscene-name", text: sc.scene || "—" }),
          el("td", { class: "tl", text: sc.domain || "—" }),
          el("td", null, stBadge),
          el("td", { text: sc.attempt > 0 ? String(sc.attempt) : "—" }),
          el("td", { text: fmtSceneDuration(sc.wall_s) }),
          el("td", { text: sc.total_tokens > 0 ? fmtTokens(sc.total_tokens) : "—" }),
          el("td", null, auditNode),
          el("td", null, driveNode),
          el("td", { text: fmtShortTime(ts) })
        )
      );
    }

    const scroll = el("div", { class: "scroll" }, el("table", { class: "nums bscene-tbl" }, thead, tbody));
    wrap.appendChild(scroll);
    return wrap;
  }

  function renderBranchCard(b) {
    const c = b.counts || {};
    const t = b.totals || {};
    const total = Number(c.total) || 0;
    const done = branchDoneCount(b);
    const uploaded = Number(c.uploaded) || 0;
    const running = Number(c.running) || 0;
    const issues = branchIssueCount(b);
    const pending = Number(c.pending) || 0;
    const prior = Number(b.prior_done) || 0;
    const target = Number(b.target_total) || total;

    const pctDone = total > 0 ? (done / total) * 100 : 0;
    const pctRun = total > 0 ? (running / total) * 100 : 0;
    const pctIss = total > 0 ? (issues / total) * 100 : 0;
    const isOpen = expandedBranches.has(b.branch);

    const pills = el(
      "div",
      { class: "bcard__pills" },
      el("span", { class: "bpill bpill--owner", text: b.owner || "" }),
      el("span", { class: "bpill bpill--bench", text: b.benchmark || "" }),
      el("span", {
        class: b.arm === "+4D-Agent" ? "bpill bpill--arm-agent" : "bpill bpill--arm-raw",
        text: b.arm || "",
      }),
      b.best_of_3 ? el("span", { class: "bpill bpill--bo3", text: "Best-of-3" }) : null
    );

    const top = el(
      "div",
      { class: "bcard__top" },
      el(
        "div",
        { class: "bcard__id" },
        el("span", { class: "bcard__branch", text: b.branch }),
        b.head_sha ? el("span", { class: "bcard__sha", text: b.head_sha }) : null
      ),
      pills
    );

    const scopeLine = el("p", { class: "bcard__scope" });
    if (prior > 0) {
      scopeLine.appendChild(document.createTextNode("已有 "));
      scopeLine.appendChild(el("strong", { text: String(prior) }));
      scopeLine.appendChild(document.createTextNode(" + 当前 "));
      scopeLine.appendChild(el("strong", { text: `${done}/${total}` }));
      scopeLine.appendChild(document.createTextNode(" → 目标 "));
      scopeLine.appendChild(el("strong", { text: String(target) }));
    } else {
      scopeLine.appendChild(document.createTextNode("当前 "));
      scopeLine.appendChild(el("strong", { text: `${done}/${total}` }));
      scopeLine.appendChild(document.createTextNode(" · 目标 "));
      scopeLine.appendChild(el("strong", { text: String(target) }));
    }
    if (b.note) {
      scopeLine.appendChild(document.createTextNode(` · ${b.note}`));
    }

    const meta = el(
      "div",
      { class: "bcard__meta" },
      el(
        "p",
        { class: "bcard__model" },
        b.model || "",
        " ",
        el("span", { text: `· ${b.budget || ""}` })
      ),
      scopeLine
    );

    const bar = el(
      "div",
      { class: "bbar-row" },
      el(
        "div",
        {
          class: "bbar",
          role: "progressbar",
          "aria-valuemin": "0",
          "aria-valuemax": String(total),
          "aria-valuenow": String(done),
          "aria-label": `${b.branch} 完成进度`,
        },
        el("span", { class: "bbar__seg bbar__seg--done", style: `width:${pctDone.toFixed(2)}%` }),
        el("span", { class: "bbar__seg bbar__seg--run", style: `width:${pctRun.toFixed(2)}%` }),
        el("span", { class: "bbar__seg bbar__seg--warn", style: `width:${pctIss.toFixed(2)}%` })
      ),
      el("span", { class: "bbar__pct", text: `${pctDone.toFixed(1)}%` })
    );

    const commitText = b.head_commit_utc
      ? fmtRelative(b.head_commit_utc)
      : "—";
    const commitTitle = b.head_commit_utc
      ? `最近提交 ${fmtShortTime(b.head_commit_utc)}`
      : "";

    const stats = el(
      "dl",
      { class: "bstats" },
      el(
        "div",
        null,
        el("dt", { text: "完成/入库" }),
        el("dd", { class: done > 0 ? "is-pos" : null, text: `${done}/${uploaded}` })
      ),
      el(
        "div",
        null,
        el("dt", { text: "运行中" }),
        el("dd", { class: running > 0 ? "is-run" : "is-mute", text: String(running) })
      ),
      el(
        "div",
        null,
        el("dt", { text: "异常" }),
        el("dd", { class: issues > 0 ? "is-warn" : "is-mute", text: String(issues) })
      ),
      el(
        "div",
        null,
        el("dt", { text: "待跑" }),
        el("dd", { text: String(pending) })
      ),
      el(
        "div",
        null,
        el("dt", { text: "耗时" }),
        el("dd", { text: fmtHours(t.wall_s) })
      ),
      el(
        "div",
        null,
        el("dt", { text: "Token" }),
        el("dd", { text: fmtTokens(t.total_tokens) })
      ),
      el(
        "div",
        { title: commitTitle || null },
        el("dt", { text: "最近提交" }),
        el("dd", { text: commitText })
      )
    );

    const toggleBtn = el("button", {
      type: "button",
      class: "btn btn--line bcard__toggle",
      "aria-expanded": isOpen ? "true" : "false",
      text: isOpen ? `收起逐场明细 (${total})` : `查看逐场明细 (${total})`,
      onClick: () => {
        if (expandedBranches.has(b.branch)) expandedBranches.delete(b.branch);
        else expandedBranches.add(b.branch);
        renderAll();
      },
    });

    const ghLink = el("a", {
      class: "tlink bcard__gh",
      href: safeGitHubBranchUrl(b.github_url),
      target: "_blank",
      rel: "noopener noreferrer",
      text: "GitHub 分支 ↗",
    });

    const foot = el("div", { class: "bcard__foot" }, toggleBtn, ghLink);

    const card = el(
      "article",
      { class: isOpen ? "card bcard is-open" : "card bcard" },
      top,
      meta,
      bar,
      stats,
      foot,
      isOpen ? renderSceneTable(b) : null
    );

    return card;
  }

  function renderCoreLanes(lanes) {
    const tbody = document.getElementById("board-core-body");
    if (!tbody) return;
    clear(tbody);

    if (!Array.isArray(lanes) || lanes.length === 0) {
      tbody.appendChild(
        el("tr", null, el("td", { colspan: "5", class: "bcore-detail", text: "暂无主力线汇总数据。" }))
      );
      return;
    }

    for (const lane of lanes) {
      const pub = lane.published;
      const target = lane.target || 0;
      const pct = typeof pub === "number" && target > 0 ? Math.min(100, (pub / target) * 100) : 0;
      const pubCell = el(
        "td",
        null,
        typeof pub === "number" ? `${pub} / ${target}` : "—",
        el("span", { class: "bcore-mini", "aria-hidden": "true" }, el("i", { style: `width:${pct.toFixed(1)}%` }))
      );

      const winsText =
        typeof lane.wins === "number" && typeof pub === "number" ? `${lane.wins} / ${pub}` : "—";
      const runRecText = `${lane.running ?? 0} / ${lane.pending_rechecks ?? 0}`;

      tbody.appendChild(
        el(
          "tr",
          null,
          el(
            "th",
            { scope: "row" },
            lane.lane || "",
            lane.benchmark ? el("small", { text: lane.benchmark }) : null
          ),
          pubCell,
          el("td", { class: "pos", text: winsText }),
          el("td", { text: runRecText }),
          el("td", { class: "bcore-detail", text: lane.detail || "" })
        )
      );
    }
  }

  function renderAll() {
    if (!boardData) return;
    const allBranches = Array.isArray(boardData.branches) ? boardData.branches : [];
    const visible = filterBranches(allBranches);

    renderKpis(visible);

    const grid = document.getElementById("board-grid");
    if (grid) {
      clear(grid);
      if (visible.length === 0) {
        grid.appendChild(el("div", { class: "card board-empty", text: "该筛选条件下暂无实验分支。" }));
      } else {
        for (const b of visible) {
          grid.appendChild(renderBranchCard(b));
        }
      }
    }

    renderCoreLanes(boardData.core_lanes);
  }

  async function refreshBoard(manual) {
    if (isFetching) return;
    isFetching = true;
    const btn = document.getElementById("board-refresh");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "刷新中…";
    }
    try {
      const { data, source } = await fetchLiveBoard();
      boardData = data;
      dataSource = source;
      lastFetchMs = Date.now();
      const syncClock = fmtClockHHMM(data.synced_utc);
      renderSyncStatus(`同步于 ${syncClock}`, false, source);
      renderAll();
    } catch (err) {
      renderSyncStatus(
        boardData ? `刷新失败，保留 ${fmtClockHHMM(boardData.synced_utc)} 数据` : "暂无法加载看板数据",
        true,
        manual ? "请稍后重试" : ""
      );
    } finally {
      isFetching = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = "立即刷新";
      }
    }
  }

  function wireControls() {
    const filterGroup = document.getElementById("board-filter");
    if (filterGroup) {
      filterGroup.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-filter]");
        if (!btn) return;
        activeFilter = btn.dataset.filter || "all";
        for (const b of filterGroup.querySelectorAll("button[data-filter]")) {
          b.setAttribute("aria-checked", b === btn ? "true" : "false");
        }
        renderAll();
      });
    }

    const refreshBtn = document.getElementById("board-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => refreshBoard(true));
    }

    document.addEventListener("visibilitychange", () => {
      if (
        started &&
        document.visibilityState === "visible" &&
        Date.now() - lastFetchMs >= REFRESH_INTERVAL_MS
      ) {
        refreshBoard(false);
      }
    });
  }

  function startBoard() {
    if (started) return;
    started = true;
    wireControls();
    refreshBoard(false);
    refreshTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBoard(false);
      }
    }, REFRESH_INTERVAL_MS);
  }

  function init() {
    if (!document.getElementById("board")) return;
    if (!document.documentElement.classList.contains("is-locked")) {
      startBoard();
      return;
    }
    const obs = new MutationObserver(() => {
      if (!document.documentElement.classList.contains("is-locked")) {
        obs.disconnect();
        startBoard();
      }
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
