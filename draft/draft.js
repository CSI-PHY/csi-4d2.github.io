(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* 0. Shared Internal Preview Password Gate (same key/hash as ../app.js) */
  const AUTH_KEY = "csi4d2_auth";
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
      const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      return hex === PASS_SHA256;
    }
    return fnv1a(v) === PASS_FNV;
  }

  function initGate(onUnlock) {
    const unlocked = (() => {
      try {
        return sessionStorage.getItem(AUTH_KEY) === "1";
      } catch {
        return false;
      }
    })();

    if (unlocked) {
      document.documentElement.classList.remove("is-locked");
      onUnlock();
      return;
    }

    const form = $("#gate-form");
    const input = $("#gate-input");
    const err = $("#gate-err");
    if (!form || !input) {
      document.documentElement.classList.remove("is-locked");
      onUnlock();
      return;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (await verifyPass(input.value)) {
        try {
          sessionStorage.setItem(AUTH_KEY, "1");
        } catch {}
        document.documentElement.classList.remove("is-locked");
        onUnlock();
      } else {
        input.classList.add("is-bad");
        if (err) err.hidden = false;
        input.focus();
        input.select();
      }
    });

    input.addEventListener("input", () => {
      input.classList.remove("is-bad");
      if (err) err.hidden = true;
    });
  }

  /* 1. Floating Right TOC visibility & active section spy + top-right switcher theme */
  function initNavigationSpy() {
    const intro = $("#top");
    const contents = $(".contents");
    const switcher = $("#draft-switcher");
    const tocLinks = $$(".contents nav a");
    const sections = tocLinks
      .map((a) => ({ a, el: $(a.getAttribute("href")) }))
      .filter((x) => x.el);

    function onScroll() {
      const introRect = intro ? intro.getBoundingClientRect() : null;
      const pastIntro = !introRect || introRect.bottom < 110;
      if (contents) contents.classList.toggle("is-visible", pastIntro);
      if (switcher) switcher.classList.toggle("draft-switcher--on-dark", !pastIntro);

      // Update opening scrub progress bar purely from scroll depth over intro
      if (intro && introRect) {
        const total = Math.max(1, intro.offsetHeight);
        const prog = Math.max(0, Math.min(1, -introRect.top / total));
        intro.style.setProperty("--scrub-progress", prog.toFixed(3));
      }

      let active = sections[0];
      const probeY = window.innerHeight * 0.28;
      for (const item of sections) {
        if (item.el.getBoundingClientRect().top <= probeY) {
          active = item;
        }
      }
      for (const item of sections) {
        item.a.classList.toggle("is-active", item === active);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
  }

  /* 2. Accessible Tablists (Problem Setup switcher + Qualitative Group & Scene tabs) */
  function initTabs() {
    $$('[role="tablist"]').forEach((tablist) => {
      const tabs = $$('[role="tab"]', tablist);
      const activate = (tab) => {
        tabs.forEach((t) => {
          const isSel = t === tab;
          t.setAttribute("aria-selected", String(isSel));
          t.tabIndex = isSel ? 0 : -1;
          const panelId = t.getAttribute("aria-controls");
          const panel = panelId ? document.getElementById(panelId) : null;
          if (panel) panel.hidden = !isSel;
        });
      };

      tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => activate(tab));
        tab.addEventListener("keydown", (e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            const dir = e.key === "ArrowRight" ? 1 : -1;
            const next = tabs[(idx + dir + tabs.length) % tabs.length];
            activate(next);
            next.focus();
          }
        });
      });
    });
  }

  /* 3. Method Pipeline Stepper Skeleton (DEFTer pipeline-toolbar pattern) */
  function initMethodStepper() {
    const stageEl = $("#pipeline-stage-text");
    const playBtn = $("#pipeline-play");
    const prevBtn = $("#pipeline-prev");
    const nextBtn = $("#pipeline-next");
    const badgeEl = $("#pipeline-slot-stage");
    if (!stageEl || !playBtn) return;

    const stages = [
      { idx: 1, title: "Stage 1 / 4 · [待填入：步骤 1 标题与说明]" },
      { idx: 2, title: "Stage 2 / 4 · [待填入：步骤 2 标题与说明]" },
      { idx: 3, title: "Stage 3 / 4 · [待填入：步骤 3 标题与说明]" },
      { idx: 4, title: "Stage 4 / 4 · [待填入：步骤 4 标题与说明]" }
    ];
    let cur = 0;
    let playing = false;
    let timer = null;

    function render() {
      const s = stages[cur];
      stageEl.textContent = s.title;
      if (badgeEl) badgeEl.textContent = s.title;
      $$(".pipeline-dot-node").forEach((el, i) => {
        el.style.opacity = i === cur ? "1" : "0.35";
      });
    }

    function stop() {
      playing = false;
      clearInterval(timer);
      playBtn.textContent = "Play";
    }

    playBtn.addEventListener("click", () => {
      if (playing) {
        stop();
      } else {
        playing = true;
        playBtn.textContent = "Pause";
        timer = setInterval(() => {
          cur = (cur + 1) % stages.length;
          render();
        }, 2600);
      }
    });
    prevBtn.addEventListener("click", () => {
      stop();
      cur = (cur - 1 + stages.length) % stages.length;
      render();
    });
    nextBtn.addEventListener("click", () => {
      stop();
      cur = (cur + 1) % stages.length;
      render();
    });
    render();
  }

  /* 4. Figure Lightbox Dialog (DEFTer exact +, −, fit, close) */
  function initLightbox() {
    const dialog = $("#figure-dialog");
    const titleEl = $("#figure-dialog-title");
    const contentEl = $("#figure-dialog-body");
    const zoomInBtn = $("#figure-zoom-in");
    const zoomOutBtn = $("#figure-zoom-out");
    const fitBtn = $("#figure-fit");
    const closeBtn = $("#close-figure");
    if (!dialog) return;

    let scale = 1;
    function applyScale() {
      contentEl.style.transform = `scale(${scale.toFixed(2)})`;
    }

    $$(".figure-button").forEach((btn) => {
      btn.addEventListener("click", () => {
        scale = 1;
        applyScale();
        titleEl.textContent = btn.dataset.title || "Figure Preview";
        const clone = btn.cloneNode(true);
        const lbl = clone.querySelector(".enlarge-label");
        if (lbl) lbl.remove();
        contentEl.innerHTML = "";
        contentEl.appendChild(clone.firstElementChild || clone);
        dialog.showModal();
      });
    });

    zoomInBtn.addEventListener("click", () => { scale = Math.min(2.4, scale + 0.2); applyScale(); });
    zoomOutBtn.addEventListener("click", () => { scale = Math.max(0.6, scale - 0.2); applyScale(); });
    fitBtn.addEventListener("click", () => { scale = 1; applyScale(); });
    closeBtn.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }

  /* 5. BibTeX One-Click Copy */
  function initBibtexCopy() {
    const btn = $("#copy-bibtex");
    const code = $("#bibtex-code");
    const status = $("#bibtex-status");
    if (!btn || !code) return;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent.trim());
        btn.textContent = "Copied!";
        if (status) status.textContent = "BibTeX copied to clipboard.";
        setTimeout(() => { btn.textContent = "Copy"; }, 1800);
      } catch {
        btn.textContent = "Select & Copy";
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initGate(() => {
      initNavigationSpy();
      initTabs();
      initMethodStepper();
      initLightbox();
      initBibtexCopy();
    });
  });
})();
