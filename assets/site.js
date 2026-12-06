/* naenumtou Blog — small site behaviours (no dependencies).
   1. Chart-motif covers: any element with data-cover="<motif>" data-tone="<tone>"
      gets an inline SVG drawn with token classes, so it re-colours with the theme.
   2. Topic filter tabs on post grids.
   3. Article page: reading time, reading-progress bar, author card. */
(function () {
  "use strict";

  const TONE = { brand: "", blue: "b", pink: "p", green: "g", orange: "o" };

  function grid() {
    let s = "";
    for (let x = 50; x < 800; x += 50) s += `<path class="cv-grid" d="M${x} 0V500"/>`;
    for (let y = 50; y < 500; y += 50) s += `<path class="cv-grid" d="M0 ${y}H800"/>`;
    return s;
  }

  function normalPath(mu, sd, height, base) {
    let d = `M0 ${base}`;
    for (let x = 0; x <= 800; x += 20) {
      const z = (x - mu) / sd;
      d += `L${x} ${(base - height * Math.exp(-0.5 * z * z)).toFixed(1)}`;
    }
    return d;
  }

  const MOTIFS = {
    // Two PD distributions and a dashed target line (calibration, scoring).
    histogram(t) {
      let bars = "";
      for (let i = 0; i < 16; i++) {
        const x = 90 + i * 40;
        const h1 = 230 * Math.exp(-0.5 * ((i - 4) / 2.2) ** 2);
        const h2 = 180 * Math.exp(-0.5 * ((i - 8) / 3.2) ** 2);
        bars += `<rect class="cv-fill ${t}" x="${x}" y="${440 - h2}" width="32" height="${h2}" rx="6" opacity=".35"/>`;
        bars += `<rect class="cv-fill" x="${x + 4}" y="${440 - h1}" width="24" height="${h1}" rx="6" opacity=".85"/>`;
      }
      return bars + `<path class="cv-line k" d="M300 170V440" stroke-dasharray="8 10"/>`;
    },
    // Survival / hazard step curve (lifetime PD, workout LGD).
    survival(t) {
      let d = "M80 90", y = 90, x = 80;
      const drops = [18, 34, 46, 40, 30, 24, 20, 16, 12, 10, 8, 6];
      drops.forEach((dy) => { x += 52; d += `H${x}`; y += dy; d += `V${y}`; });
      d += "H760";
      return `<path class="cv-soft" d="${d}V440H80Z"/><path class="cv-line ${t}" d="${d}"/>` +
        `<path class="cv-line" d="M80 90 C 300 160, 420 300, 760 330" opacity=".55" stroke-dasharray="10 12"/>`;
    },
    // ROC curves against the diagonal (validation).
    roc(t) {
      return `<path class="cv-line p" d="M120 420 L680 80" stroke-dasharray="10 12" opacity=".6"/>` +
        `<path class="cv-line" d="M120 420 C 150 200, 260 110, 680 80"/>` +
        `<path class="cv-line ${t || "b"}" d="M120 420 C 190 260, 330 150, 680 80"/>` +
        `<rect class="cv-card" x="500" y="300" width="200" height="90" rx="16"/>` +
        `<rect class="cv-fill" x="524" y="326" width="110" height="14" rx="7"/>` +
        `<rect class="cv-soft" x="524" y="354" width="150" height="12" rx="6"/>`;
    },
    // Stacked balance decay (NMD, prepayment, EAD amortisation).
    decay(t) {
      return [[160, 140, 0.25], [260, 110, 0.45], [340, 80, 0.85]].map(([base, amp, op], i) => {
        let d = `M0 ${base}`;
        for (let x = 0; x <= 800; x += 20) d += `L${x} ${(base + (x / 800) * (220 - i * 40) + amp * 0.3 * Math.sin(x / 90 + i)).toFixed(1)}`;
        return `<path class="cv-fill ${t}" d="${d}L800 500L0 500Z" opacity="${op}"/>`;
      }).join("");
    },
    // Transition / correlation heatmap (staging, migration matrices).
    heatmap(t) {
      let s = "";
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        const v = Math.max(0.08, 1 - Math.abs(r - c) * 0.32);
        s += `<rect class="cv-fill ${r === c ? "" : t}" x="${190 + c * 72}" y="${40 + r * 72}" width="64" height="64" rx="10" opacity="${v.toFixed(2)}"/>`;
      }
      return s;
    },
    // Predicted vs observed points along the 45-degree line (calibration tests).
    calibration(t) {
      let s = `<path class="cv-line k" d="M120 420L680 80" stroke-dasharray="8 10"/>`;
      for (let i = 0; i < 9; i++) {
        const x = 150 + i * 62, y = 400 - i * 38 + (i % 2 ? 22 : -18);
        s += `<circle class="cv-fill ${t}" cx="${x}" cy="${y}" r="14"/>`;
      }
      return s;
    },
    // Code editor card (Python, tooling, workflow).
    code() {
      return `<rect class="cv-card" x="140" y="90" width="520" height="320" rx="24"/>` +
        `<rect class="cv-fill" x="180" y="140" width="200" height="16" rx="8"/>` +
        `<rect class="cv-fill g" x="180" y="180" width="300" height="16" rx="8"/>` +
        `<rect class="cv-fill b" x="220" y="220" width="140" height="16" rx="8"/>` +
        `<rect class="cv-soft" x="220" y="260" width="240" height="16" rx="8"/>` +
        `<rect class="cv-fill g" x="180" y="300" width="180" height="16" rx="8"/>` +
        `<rect class="cv-soft" x="180" y="340" width="280" height="16" rx="8"/>`;
    },
    // Generic trend lines (fallback).
    lines(t) {
      return `<path class="cv-soft" d="${normalPath(400, 140, 260, 440)}L800 440L0 440Z"/>` +
        `<path class="cv-line ${t}" d="${normalPath(330, 110, 300, 440)}"/>` +
        `<path class="cv-line" d="${normalPath(470, 150, 220, 440)}"/>`;
    },
  };

  function drawCovers(root) {
    root.querySelectorAll("[data-cover]").forEach((el) => {
      if (el.dataset.drawn) return;
      const motif = MOTIFS[el.dataset.cover] ? el.dataset.cover : "lines";
      const toneName = el.dataset.tone in TONE ? el.dataset.tone : "brand";
      const t = TONE[toneName];
      const bg = toneName === "brand" ? "cv-bg" : `cv-bg ${toneName}`;
      const align = el.classList.contains("article-cover") ? "xMidYMax" : "xMidYMid";
      el.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 800 500" preserveAspectRatio="${align} slice" aria-hidden="true">` +
        `<rect class="${bg}" width="800" height="500"/>${grid()}${MOTIFS[motif](t)}</svg>`);
      el.dataset.drawn = "1";
    });
  }

  /* Post grids: tag filter tabs, plus "Load more" paging where the listing
     sits inside an element with data-page-size (the home page: 6 at a time).
     Cards that appear fade in with the same blur-fade as on scroll. */
  function fadeIn(cards, target) {
    if (!cards.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // jump (no transition) back to the hidden state first
    cards.forEach((card) => { card.classList.add("bf", "bf-reset"); card.classList.remove("bf-in"); });
    void target.offsetWidth;
    cards.forEach((card) => card.classList.remove("bf-reset"));
    // wait two frames so the hidden state is painted, then fade in one after another
    requestAnimationFrame(() => requestAnimationFrame(() => {
      cards.forEach((card, i) => {
        card.style.setProperty("--bf-delay", `${Math.min(i, 8) * 60}ms`);
        card.classList.add("bf-in");
      });
    }));
  }

  function initTabs() {
    document.querySelectorAll("[data-filter-tabs]").forEach((tabs) => {
      const target = document.getElementById(tabs.dataset.filterTabs);
      if (!target) return;
      const cards = [...target.querySelectorAll(".post-card")];
      const host = target.closest("[data-page-size]");
      const size = host ? Math.max(1, parseInt(host.dataset.pageSize, 10) || 6) : Infinity;
      let key = "all";
      let limit = size;

      let more = null;
      if (Number.isFinite(size)) {
        more = document.createElement("div");
        more.className = "load-more-row";
        more.innerHTML = '<button type="button" class="btn btn-secondary btn-sm">Load more</button>';
        target.after(more);
      }

      // Show cards that match the tag, up to the current limit; return the ones newly shown.
      const apply = (all) => {
        let matched = 0;
        const appeared = [];
        cards.forEach((card) => {
          const tags = (card.dataset.tags || "").split("|");
          const match = key === "all" || tags.includes(key);
          const show = match && matched < limit;
          if (match) matched += 1;
          if (show && (all || card.hidden)) appeared.push(card);
          card.hidden = !show;
        });
        if (more) more.hidden = matched <= limit;
        return appeared;
      };

      apply(false);

      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab");
        if (!btn) return;
        tabs.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        key = btn.dataset.tag;
        limit = size;
        fadeIn(apply(true), target);
      });

      if (more) {
        more.querySelector("button").addEventListener("click", () => {
          limit += size;
          fadeIn(apply(false), target);
        });
      }
    });
  }

  /* Projects page: show the first cards, then "Load more" adds the next batch
     (page size from data-page-size on the grid, 6 on the Projects page). */
  function initProjectPaging() {
    document.querySelectorAll(".project-grid[data-page-size]").forEach((grid) => {
      const size = Math.max(1, parseInt(grid.dataset.pageSize, 10) || 6);
      const cards = [...grid.querySelectorAll(":scope > .project-card")];
      let limit = size;
      const more = document.createElement("div");
      more.className = "load-more-row";
      more.innerHTML = '<button type="button" class="btn btn-secondary btn-sm">Load more</button>';
      grid.after(more);
      const apply = () => {
        const appeared = [];
        cards.forEach((card, i) => {
          const show = i < limit;
          if (show && card.hidden) appeared.push(card);
          card.hidden = !show;
        });
        more.hidden = cards.length <= limit;
        return appeared;
      };
      apply();
      more.querySelector("button").addEventListener("click", () => {
        limit += size;
        fadeIn(apply(), grid);
      });
    });
  }

  function initArticle() {
    if (!document.body.classList.contains("post-page")) return;
    const content = document.querySelector("main.content");
    if (!content) return;

    // reading time (prose only, excluding code)
    const clone = content.cloneNode(true);
    clone.querySelectorAll("pre, .sourceCode, #title-block-header, script").forEach((n) => n.remove());
    const text = clone.textContent;
    const thaiChars = (text.match(/[\u0E00-\u0E7F]/g) || []).length;
    const words = text.replace(/[\u0E00-\u0E7F]/g, " ").trim().split(/\s+/).length;
    // ~230 English words/min; Thai ~ 1000 characters/min
    const minutes = Math.max(1, Math.round(words / 230 + thaiChars / 1000));
    document.querySelectorAll("[data-read-time]:not([data-fixed])").forEach((el) => { el.textContent = `${minutes} min read`; });

    // progress bar: runs along the bottom edge of the (always visible) header
    const bar = document.createElement("div");
    bar.className = "progress-bar-read";
    const header = document.getElementById("quarto-header");
    if (header) { bar.classList.add("in-header"); header.appendChild(bar); }
    else document.body.appendChild(bar);
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = `${max > 0 ? (h.scrollTop / max) * 100 : 0}%`;
    };
    document.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // author card at the end of the article
    const tpl = document.getElementById("author-card");
    if (tpl) content.appendChild(tpl.content.cloneNode(true));
  }


  // Mobile menu: move the collapse panel to <body> below 992px so it can be a
  // fixed drawer from the left; put it back on wider screens.
  function initDrawer() {
    const panel = document.getElementById("navbarCollapse");
    const toggler = document.querySelector(".navbar-toggler");
    if (!panel || !toggler) return;
    const home = panel.parentElement, next = panel.nextSibling;
    const mq = window.matchMedia("(max-width: 991.98px)");

    const backdrop = document.createElement("div");
    backdrop.className = "drawer-backdrop";
    document.body.appendChild(backdrop);

    const head = document.createElement("div");
    head.className = "drawer-head";
    head.innerHTML = '<span class="drawer-title">Menu</span><button type="button" class="drawer-close" aria-label="Close menu">&times;</button>';

    const close = () => {
      if (!panel.classList.contains("show")) return;
      if (window.bootstrap && bootstrap.Collapse) bootstrap.Collapse.getOrCreateInstance(panel, { toggle: false }).hide();
      else panel.classList.remove("show");
    };
    head.querySelector(".drawer-close").addEventListener("click", close);
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    panel.addEventListener("show.bs.collapse", () => { backdrop.classList.add("show"); document.body.classList.add("drawer-open"); });
    panel.addEventListener("hide.bs.collapse", () => { backdrop.classList.remove("show"); document.body.classList.remove("drawer-open"); });

    // GitHub / LinkedIn icons stay in the header (not in the drawer) on small screens.
    const social = panel.querySelector(".navbar-nav.ms-auto");
    const tools = document.querySelector("#quarto-header .quarto-navbar-tools");

    const place = () => {
      if (mq.matches) {
        if (panel.parentElement !== document.body) { document.body.appendChild(panel); panel.prepend(head); }
        if (social && tools && social.parentElement !== tools) { social.classList.add("header-social"); tools.prepend(social); }
      } else {
        if (social && social.parentElement !== panel) { social.classList.remove("header-social"); panel.appendChild(social); }
        if (panel.parentElement === document.body) { close(); head.remove(); home.insertBefore(panel, next); }
      }
    };
    mq.addEventListener("change", place);
    place();
  }


  // Copy button for plain code blocks (e.g. ```excel), which Quarto leaves
  // without one because the language has no syntax highlighting.
  function initPlainCopy() {
    document.querySelectorAll("main.content pre:not(.sourceCode):not(.mermaid)").forEach((pre) => {
      if (pre.closest(".cell-output") || pre.dataset.copy) return;
      pre.dataset.copy = "1";
      const wrap = document.createElement("div");
      wrap.className = "plain-code";
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy-button plain-copy";
      btn.title = "Copy to Clipboard";
      btn.innerHTML = '<i class="bi"></i>';
      btn.addEventListener("click", () => {
        navigator.clipboard.writeText(pre.innerText.replace(/\n$/, "")).then(() => {
          btn.classList.add("code-copy-button-checked");
          setTimeout(() => btn.classList.remove("code-copy-button-checked"), 1200);
        });
      });
      wrap.appendChild(btn);
    });
  }


  // Related posts: up to three published posts that share a tag with this
  // one, picked at random each visit. Data comes from /related.json, which a
  // post-render step builds from the blog listing. Hidden when none match.
  function initRelated() {
    if (!document.body.classList.contains("post-page")) return;
    const content = document.querySelector("main.content");
    const crumbs = document.querySelector(".crumbs b");
    if (!content || !crumbs) return;
    const tags = crumbs.textContent.split("·").map((t) => t.trim()).filter(Boolean);
    const here = location.pathname.replace(/index\.html$/, "");

    fetch("/related.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : []))
      .then((posts) => {
        const pool = posts.filter((p) => p.path !== here && p.tags.some((t) => tags.includes(t)));
        for (let i = pool.length - 1; i > 0; i--) {
          const k = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[k]] = [pool[k], pool[i]];
        }
        const picks = pool.slice(0, 3);
        if (!picks.length) return;

        const section = document.createElement("section");
        section.className = "related-posts";
        section.innerHTML = '<h2 class="related-title">Related posts</h2><div class="related-grid">' +
          picks.map((p) => p.html).join("") + "</div>";
        const card = content.querySelector(".author-card");
        if (card) content.insertBefore(section, card); else content.appendChild(section);
        drawCovers(section);
      })
      .catch(() => {});
  }

  /* Wide article tables: wrap each table in a box that scrolls sideways (like code
     blocks and equations) instead of squeezing the columns. Short cells (numbers,
     IDs, dates, headers) never wrap; long text cells still wrap normally.
     Tables with their own layout (.threshold-table) are left alone. */
  function initTableScroll() {
    document.querySelectorAll(".post-page main.content table").forEach((t) => {
      if (t.classList.contains("threshold-table") || t.closest(".table-scroll, .sourceCode, .cell-output")) return;
      const box = document.createElement("div");
      box.className = "table-scroll";
      t.parentNode.insertBefore(box, t);
      box.appendChild(t);
      t.querySelectorAll("th, td").forEach((c) => {
        if (c.textContent.trim().length <= 24) c.classList.add("nowrap");
      });
    });
  }

  /* Blur-fade: cards and section headings fade in, un-blurring, as they
     scroll into view. Items entering together are staggered slightly. */
  function initBlurFade() {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = document.querySelectorAll(
      ".post-card, .project-card, .section-head, .related-grid > *, .page-head, .hero > *, .about-grid > *"
    );
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, i) => {
        e.target.style.setProperty("--bf-delay", `${Math.min(i, 5) * 80}ms`);
        e.target.classList.add("bf-in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    // Arriving through a page transition: the page already fades in as a
    // whole, so what is on screen shows at once (two animations at the same
    // time look jerky). Items further down still fade in on scroll.
    const arriving = !!(window.__vt && window.__vt.arrival);
    items.forEach((el) => {
      el.classList.add("bf");
      if (arriving && el.getBoundingClientRect().top < innerHeight) {
        el.classList.add("bf-reset", "bf-in");
        requestAnimationFrame(() => el.classList.remove("bf-reset"));
      } else io.observe(el);
    });
  }

  // Blur-fade waits for "pagereveal" (just before the first paint) where the
  // browser has it, so it knows whether a page transition is running. A tiny
  // script in the page <head> records that event (see _quarto.yml).
  let bfStarted = false;
  const startBlurFade = () => { if (!bfStarted) { bfStarted = true; initBlurFade(); } };

  document.addEventListener("DOMContentLoaded", () => {
    if (!("onpagereveal" in window) || !window.__vt || window.__vt.revealed) startBlurFade();
    else window.__vt.cb = startBlurFade;
    initTableScroll();
    drawCovers(document);
    initDrawer();
    initPlainCopy();
    initRelated();
    initTabs();
    initProjectPaging();
    initArticle();
  });
})();
