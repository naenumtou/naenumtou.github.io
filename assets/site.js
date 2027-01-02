/* naenumtou Blog — small site behaviours (no dependencies).
   1. Chart-motif covers: any element with data-cover="<motif>" data-tone="<tone>"
      gets an inline SVG drawn with token classes, so it re-colours with the theme.
   2. Topic filter tabs on post grids.
   3. Article page: reading time, reading-progress bar, author card. */
(function () {
  "use strict";

  // Scheduled posts are already in the page, hidden, with the moment they go live in data-at (scripts/scheduled.py).
  // Runs first, before anything else reads the cards: a post whose moment has passed becomes an ordinary card, the rest go.
  const isOut = (at) => !at || Date.parse(at) <= Date.now();
  (function showScheduled() {
    document.querySelectorAll(".post-card[data-at]").forEach((c) => { if (isOut(c.dataset.at)) c.removeAttribute("data-at"); else c.remove(); });
    // "Recent blog posts" comes in one version per moment, newest first: keep the first that is out
    let kept = false;
    document.querySelectorAll(".recent").forEach((b) => { if (!kept && isOut(b.dataset.at)) { kept = true; b.removeAttribute("data-at"); } else b.remove(); });
    document.querySelectorAll("[data-filter-tabs]").forEach((tabs) => {
      const cards = [...document.querySelectorAll("#" + tabs.dataset.filterTabs + " .post-card")], pins = {};
      cards.forEach((c) => {                                                      // at most 3 pins per tag, newest first
        c.dataset.pinned = (c.dataset.pinned || "").split("|").filter((t) => t && (pins[t] = (pins[t] || 0) + 1) <= 3).join("|");
      });
      tabs.querySelectorAll(".tab").forEach((t) => { if (t.dataset.tag !== "all" && !cards.some((c) => c.dataset.tags.split("|").includes(t.dataset.tag))) t.remove(); });
    });
  })();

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

  // Phones: a card comes up in pieces (the picture first, then the date, title, summary and tags one after
  // another) when it scrolls in, when a tag is picked, on "Load more" and when a page with cards opens
  const isPhone = () => matchMedia("(max-width: 991.98px)").matches;
  function cardPieces(card) {
    if (card.classList.contains("pr")) return;
    card.classList.add("pr");
    const cover = card.querySelector(".cover");
    if (cover) cover.classList.add("pr-img");
    const body = card.querySelector(".post-body");
    const start = [450, 510, 600, 720];                                            // ms after the picture: date, title, summary, tags
    if (body) [...body.children].forEach((c, k) => { c.classList.add("pr-txt"); c.style.setProperty("--pr-d", `${start[Math.min(k, 3)]}ms`); });
  }

  /* Post grids: tag filter tabs, plus "Load more" paging where the listing
     sits inside an element with data-page-size (the home page: 6 at a time).
     Cards that appear fade in with the same blur-fade as on scroll. */
  // Computers: cards are dealt out, one after another from left to right: when a page opens (after `wait` ms, just after the
  // title starts to rise), when they scroll in, and on "Load more"
  function deal(cards, wait) {
    cards.map((c) => [c, c.getBoundingClientRect()]).sort((p, q) => p[1].top - q[1].top || p[1].left - q[1].left).forEach(([c], i) => {
      c.classList.add("bf-reset", "bf", "bf-in");
      c._tagfx = [c.animate([{ opacity: 0, transform: "translateY(44px) scale(.95)" }, { opacity: 1, transform: "none" }],
        { duration: 520, delay: wait + Math.min(i, 8) * 60, easing: "cubic-bezier(.22, .8, .2, 1)", fill: "backwards" })];
      requestAnimationFrame(() => c.classList.remove("bf-reset"));
    });
  }
  function fadeIn(cards, target) {
    if (!cards.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!isPhone() && target.animate) { cards.forEach((c) => { c._shown = true; }); deal(cards, 0); return; }
    // the phone animation (picture, then text) is for post cards; project cards fade in as a whole everywhere
    const phone = isPhone() && cards[0].classList.contains("post-card");
    // jump (no transition) back to the hidden state first
    cards.forEach((card) => {
      card._shown = true;
      if (phone) { cardPieces(card); card.classList.add("pr-reset"); card.classList.remove("pr-in"); }
      else { card.classList.add("bf", "bf-reset"); card.classList.remove("bf-in"); }
    });
    void target.offsetWidth;
    cards.forEach((card) => card.classList.remove("bf-reset", "pr-reset"));
    // wait two frames so the hidden state is painted, then bring them in one after another
    requestAnimationFrame(() => requestAnimationFrame(() => {
      cards.forEach((card, i) => {
        card.style.setProperty("--bf-delay", `${Math.min(i, 8) * (phone ? 120 : 60)}ms`);
        card.classList.add(phone ? "pr-in" : "bf-in");
      });
    }));
  }

  // Phones: no "Load more" button. The next batch is added well before the reader reaches the end of the list; the cards
  // then come up on scroll like the first ones (initBlurFade). The button stays in the page for computers.
  function autoLoad(row, load) {
    if (!("IntersectionObserver" in window)) return;
    row.classList.add("auto-load");
    const io = new IntersectionObserver((entries) => {
      if (!entries[entries.length - 1].isIntersecting || row.hidden || !isPhone()) return;
      load();
      io.unobserve(row);                                                          // look again: a short batch may not fill the gap
      requestAnimationFrame(() => io.observe(row));
    }, { rootMargin: "0px 0px 1200px 0px" });
    io.observe(row);
  }

  // Computers: picking a tag rearranges the cards. Cards in both tags glide to their new place, the others shrink away,
  // new ones come up one after another, and the list grows or shrinks to its new height. `change` shows the new set.
  function rearrange(cards, target, change) {
    const box = target.getBoundingClientRect(), seen = (b) => b.bottom > -200 && b.top < innerHeight + 200;
    const old = new Map(cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
    const looks = new Map([...old.keys()].map((c) => [c, getComputedStyle(c).opacity]));
    const ghosts = new Map();
    old.forEach((b, c) => {                                                       // copies that stay behind while the real cards move on
      if (!seen(b) || +looks.get(c) < .05) return;
      const g = c.cloneNode(true), w = c.offsetWidth, h = c.offsetHeight, k = b.width / w || 1;
      // the grid sets the rows inside a card; a copy outside the grid needs every piece pinned where it is now
      const pieces = (e) => [e.querySelector(".cover"), ...e.querySelectorAll(".post-body > *")].filter(Boolean), real = pieces(c);
      const spots = real.map((x) => x.getBoundingClientRect());
      pieces(g).forEach((x, i) => { const s = spots[i]; x.classList.remove("pr-img", "pr-txt");
        x.style.cssText += `;position:absolute;margin:0;box-sizing:border-box;left:${(s.left - b.left) / k}px;top:${(s.top - b.top) / k}px;width:${s.width / k}px;height:${s.height / k}px`; });
      const body = g.querySelector(".post-body"); if (body) body.style.position = "static";
      g.classList.remove("bf", "bf-in", "bf-reset"); g.classList.add("tag-ghost"); g.setAttribute("aria-hidden", "true"); g.inert = true;
      g.style.cssText = `position:absolute;left:${b.left - box.left + (b.width - w) / 2}px;top:${b.top - box.top + (b.height - h) / 2}px;width:${w}px;height:${h}px;margin:0;z-index:0;pointer-events:none`;
      ghosts.set(c, g);
    });
    target.querySelectorAll(".tag-ghost").forEach((g) => g.remove());
    cards.forEach((c) => (c._tagfx || []).forEach((a) => a.cancel()));
    (target._tagfx || []).forEach((a) => a.cancel());
    change();
    const h1 = target.offsetHeight, SOFT = "cubic-bezier(.22, .8, .2, 1)";
    const now = cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]).sort((p, q) => p[1].top - q[1].top || p[1].left - q[1].left);
    if (Math.abs(h1 - box.height) > 1) target._tagfx = [target.animate([{ height: box.height + "px" }, { height: h1 + "px" }], { duration: 480, easing: SOFT })];
    // a gliding card passes over the others: a plain page-coloured back keeps the texts apart
    // and the one with the longest way is on top
    const back = { backgroundColor: getComputedStyle(document.body).backgroundColor, borderRadius: "20px" };
    let n = 0;
    now.forEach(([c, b]) => {
      if (seen(b)) c._shown = true;
      c.classList.add("bf-reset", "bf", "bf-in");                                 // shown at once: this animation replaces the scroll fade
      const was = old.get(c);
      if (was && (seen(was) || seen(b))) {
        const dx = was.left - b.left, dy = was.top - b.top, over = Object.assign({ zIndex: 1 + Math.round(Math.hypot(dx, dy)) }, back);
        if (Math.abs(dx) + Math.abs(dy) > 1) c._tagfx = [c.animate([Object.assign({ transform: `translate(${dx}px, ${dy}px)` }, over), Object.assign({ transform: "none" }, over)], { duration: 520, easing: "cubic-bezier(.3, .1, .15, 1)" })];
        ghosts.delete(c);
      } else if (seen(b)) {
        const from = { opacity: 0, transform: "translateY(26px) scale(.965)" };
        c._tagfx = [c.animate([from, { opacity: 1, transform: "none" }], { duration: 440, delay: 150 + n++ * 45, easing: SOFT, fill: "backwards" })];
      }
    });
    ghosts.forEach((g) => {
      target.appendChild(g);
      g.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.92)" }], { duration: 230, easing: "cubic-bezier(.4, 0, .6, 1)", fill: "forwards" }).onfinish = () => g.remove();
    });
    requestAnimationFrame(() => now.forEach(([c]) => c.classList.remove("bf-reset")));
  }

  function initTabs() {
    document.querySelectorAll("[data-filter-tabs]").forEach((tabs) => {
      const target = document.getElementById(tabs.dataset.filterTabs);
      if (!target) return;
      const cards = [...target.querySelectorAll(".post-card")];
      target.classList.add("tag-grid");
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
      // Pinned cards for the chosen tag go first; "View all" keeps plain date order
      const pinnedFor = (card) => key !== "all" && (card.dataset.pinned || "").split("|").includes(key);
      const order = () => {
        const list = key === "all" ? cards : cards.filter(pinnedFor).concat(cards.filter((c) => !pinnedFor(c)));
        list.forEach((card) => { card.classList.toggle("is-pinned", pinnedFor(card)); target.appendChild(card); });
        return list;
      };
      let ordered = cards;

      const apply = (all) => {
        let matched = 0;
        const appeared = [];
        ordered.forEach((card) => {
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

      // Glass knob that slides under the selected tab
      const knob = document.createElement("span");
      knob.className = "tab-knob"; knob.setAttribute("aria-hidden", "true");
      tabs.prepend(knob);
      // Liquid glide, driven frame by frame together with the row's own scroll. Edges are
      // interpolated on screen (not in the scrolling content), so the pill never overshoots
      // its tag when the row scrolls under it. The leading edge reaches the new tag first,
      // the trailing edge follows; a light squash in the middle, no bounce at the end.
      const D = 520;
      const easeOut = (t) => 1 - Math.pow(1 - t, 3);
      const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const clamp01 = (t) => Math.max(0, Math.min(1, t));
      const setKnob = (x, y, w, h, sy) => {
        knob.style.width = w + "px"; knob.style.height = h + "px";
        knob.style.transform = "translate(" + x + "px," + y + "px)" + (sy && sy !== 1 ? " scaleY(" + sy + ")" : "");
      };
      const place = (instant) => {
        const btn = tabs.querySelector('.tab[aria-selected="true"]');
        if (!btn) return;
        const to = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
        const from = knob._at;
        knob._at = to;
        knob.style.transition = "none";
        if (tabs._raf) { cancelAnimationFrame(tabs._raf); tabs._raf = 0; }

        const scrolls = tabs.scrollWidth > tabs.clientWidth;
        const s0 = tabs.scrollLeft;
        let s1 = s0;
        if (scrolls) {
          const want = to.x - (tabs.clientWidth - to.w) / 2;
          s1 = Math.max(0, Math.min(want, tabs.scrollWidth - tabs.clientWidth));
        }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (instant || !from || reduce || (from.x === to.x && from.y === to.y)) {
          tabs.scrollLeft = s1;
          setKnob(to.x, to.y, to.w, to.h, 1);
          return;
        }
        // Screen-space edges (content position minus scroll)
        const aL = from.x - s0, aR = from.x + from.w - s0;
        const bL = to.x - s1,   bR = to.x + to.w - s1;
        const right = bL > aL;
        const t0 = performance.now();
        const step = (now) => {
          const k = clamp01((now - t0) / D);
          const lead = easeOut(clamp01(k / 0.75));
          const trail = easeInOut(clamp01((k - 0.12) / 0.88));
          const sc = s0 + (s1 - s0) * easeInOut(k);
          const L = right ? aL + (bL - aL) * trail : aL + (bL - aL) * lead;
          const R = right ? aR + (bR - aR) * lead : aR + (bR - aR) * trail;
          const y = from.y + (to.y - from.y) * easeInOut(k);
          const h = from.h + (to.h - from.h) * easeInOut(k);
          if (scrolls) tabs.scrollLeft = sc;
          setKnob(L + sc, y, Math.max(8, R - L), h, 1 - 0.05 * Math.sin(Math.PI * k));
          tabs._raf = k < 1 ? requestAnimationFrame(step) : 0;
          if (k >= 1) { if (scrolls) tabs.scrollLeft = s1; setKnob(to.x, to.y, to.w, to.h, 1); }
        };
        tabs._raf = requestAnimationFrame(step);
      };
      place(true);
      tabs.classList.add("has-knob");
      // Computers: the knob follows the mouse along the row, then returns to the chosen tag
      const btns = [...tabs.querySelectorAll(".tab")];
      const chosen = () => btns.findIndex((b) => b.getAttribute("aria-selected") === "true");
      const roam = mousePill(tabs, btns, chosen, (at) => {
        if (!at) return;
        if (tabs._raf) { cancelAnimationFrame(tabs._raf); tabs._raf = 0; }
        knob._at = { x: at.c - at.w / 2, y: at.y, w: at.w, h: at.h };
        setKnob(knob._at.x, at.y, at.w, at.h, 1);
      });
      window.addEventListener("resize", () => { if (!roam.busy()) { roam.stop(); place(true); } });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!roam.busy()) place(true); });

      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab");
        if (!btn) return;
        tabs.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        if (roam.busy() && e.detail) roam.press(btns.indexOf(btn), e);
        else { roam.stop(); place(false); }
        key = btn.dataset.tag;
        limit = size;
        const show = () => { ordered = order(); return apply(true); };
        if (!e.isTrusted || isPhone() || matchMedia("(prefers-reduced-motion: reduce)").matches || !target.animate) fadeIn(show(), target);
        else rearrange(cards, target, show);
      });

      if (more) {
        more.querySelector("button").addEventListener("click", () => {
          limit += size;
          fadeIn(apply(false), target);
        });
        autoLoad(more, () => { limit += size; apply(false); });
      }
    });
  }

  /* Projects: every card is a glass folder. The pictures of its GitHub repo (repo and pictures="file=caption; ..." in
     projects.qmd, front one first; files in assets/projects/<repo>/) stand inside. On computers one folder lies open on the left with its details;
     the others wait on the right, four to a page. A click on a small one makes it grow over to the left and the open one go back to
     its place. A click on the open folder fans its pictures out, each one a link to the repo; a click anywhere else folds them up
     again. Phones and tablets have less room: the open folder is on top, the small ones stand in a row to swipe under it, a tap
     makes a small one trade places with the open one, and the pictures come out into a strip to swipe. */
  function initFolders() {
    const grid = document.querySelector(".project-grid");
    const deck = grid ? [...grid.querySelectorAll(".project-card")].filter((c) => c.dataset.pictures) : [], N = deck.length;
    if (!N) return;
    const wide = matchMedia("(min-width: 992px)"), NS = "http://www.w3.org/2000/svg", PER = 4, H = 600, PAGES = Math.ceil(N / PER);
    // Outline of a folder part: a tab on one side, joined to the lower edge by a soft S curve
    const outline = (w, h, top, step, split, left) => {
      const r = 22, s = 34, hi = top, lo = top + step, a = left ? hi : lo, b = left ? lo : hi, x = w * split;
      return `M0 ${a + r}Q0 ${a} ${r} ${a}H${x - s}C${x - s * .35} ${a} ${x + s * .35} ${b} ${x + s} ${b}H${w - r}Q${w} ${b} ${w} ${b + r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}Z`;
    };
    const svg = (cls) => { const el = document.createElementNS(NS, "svg"); el.setAttribute("class", cls); el.setAttribute("aria-hidden", "true"); el.innerHTML = "<path/>"; return el; };
    let front = 0, page = 0, fan = false;
    const sizes = [];
    let geo = null, stop = () => {};

    const spread = (on, still) => {
      const c = deck[front], b = c.querySelector(".pf-fan");
      fan = on;
      const land = !wide.matches && !still ? flow(c) : null;
      if (on) {   // keep the whole fan on the screen
        const r = c.getBoundingClientRect(), mid = r.left + r.width / 2, n = c.querySelectorAll(".pf-sheet").length;
        const half = r.width * (Math.min((n - 1) / 2 * .235, .3525) + .35), edge = document.documentElement.clientWidth - 20;
        c.style.setProperty("--dx", `${Math.max(20 + half - mid, 0) + Math.min(edge - half - mid, 0)}px`);
      }
      c.classList.toggle("pf-open", on);
      c.querySelectorAll(".pf-sheet").forEach((a) => { a.tabIndex = on ? 0 : -1; });
      b.setAttribute("aria-expanded", String(on));
      if (land) land();
    };
    const load = (c) => c.querySelectorAll("img[data-src]").forEach((im) => { im.src = im.dataset.src; im.removeAttribute("data-src"); });

    deck.forEach((card, i) => {
      const pics = card.dataset.pictures.split(";").map((s) => s.split("=").map((v) => v.trim())).filter((v) => v[0]), n = pics.length;
      const title = card.querySelector("h3").textContent.trim(), link = card.querySelector('a[href*="github.com"]'), repo = link.href;
      link.target = "_blank"; link.rel = "noopener";       // GitHub opens beside the site
      card.classList.add("pf");
      const back = svg("pf-back"), rim = svg("pf-rim"), glass = document.createElement("div"), frost = document.createElement("div"), sheets = document.createElement("div");
      // Small folders wear frost, a tiny blurred copy of the front picture (scripts/folder_frost.py), in place of live glass: cheap to
      // paint, so a page of them slides freely
      frost.className = "pf-frost"; frost.setAttribute("aria-hidden", "true");
      glass.className = "pf-glass"; glass.setAttribute("aria-hidden", "true"); sheets.className = "pf-sheets";
      sheets.style.setProperty("--s", Math.min((n - 1) / 2 * .235, .3525));       // half the width of the fan, in folder widths
      pics.forEach(([file, label], k) => {
        const a = document.createElement("a");
        a.className = "pf-sheet"; a.href = repo; a.target = "_blank"; a.rel = "noopener"; a.tabIndex = -1; a.draggable = false;
        // --j: depth in the pile (at most 3 show); --u: place in the fan, -1 to 1
        a.style.setProperty("--i", k); a.style.setProperty("--j", Math.min(k, 3)); a.style.setProperty("--u", n > 1 ? (2 * k) / (n - 1) - 1 : 0); a.style.zIndex = n - k;
        a.innerHTML = `<img ${k || i >= PER ? "data-src" : "src"}="/assets/projects/${card.dataset.repo}/${file}-s.webp" loading="lazy" draggable="false"><span></span>`;
        a.firstChild.alt = `${title}: ${label}, on GitHub`; a.lastChild.textContent = label;
        sheets.appendChild(a);
      });
      // what a small folder says: its tags, title and last line, in letters that stay readable at that size
      const mini = document.createElement("div");
      mini.className = "pf-mini"; mini.setAttribute("aria-hidden", "true");
      const tags = card.querySelector(".project-tags"); if (tags) mini.appendChild(tags.cloneNode(true));
      const name = mini.appendChild(document.createElement("strong"));
      name.innerHTML = card.querySelector("h3").innerHTML; name.querySelectorAll("a").forEach((x) => x.remove());
      const meta = card.querySelector(".project-meta"); if (meta) {
        const m = mini.appendChild(meta.cloneNode(true));       // <i>: what the small folders of a phone leave out
        m.innerHTML = m.innerHTML.replace(/^(.*?· )(.*?)( ·.*)$/, "<i>$1</i>$2<i>$3</i>");
      }
      // for the keyboard: opens a small folder, fans the open one
      const b = document.createElement("button");
      b.type = "button"; b.className = "pf-fan"; b.setAttribute("aria-expanded", "false");
      frost.innerHTML = `<img src="/assets/projects/${card.dataset.repo}/frost.webp" alt="" draggable="false">`;
      card.prepend(back, sheets, frost, glass, rim); card.append(mini, b);
      const size = () => {
        const w = card.clientWidth, h = card.clientHeight;
        if (!w || !h) return;
        const step = wide.matches ? 32 : 22;
        const f = outline(w, h, w * .335, step, .42, true);
        glass.style.clipPath = frost.style.clipPath = `path("${f}")`; rim.firstChild.setAttribute("d", f);
        back.firstChild.setAttribute("d", outline(w, h, wide.matches ? 44 : 30, step, .52, false));
        requestAnimationFrame(() => ghost());
      };
      new ResizeObserver(size).observe(card); sizes.push(size);
      card.addEventListener("click", (e) => {
        if (i !== front) { e.preventDefault(); if (wide.matches) open(i); else trade(i); return; }
        if (!e.target.closest("a")) spread(!fan);
      });
      card.addEventListener("pointerenter", () => { if (wide.matches) load(card); });
    });

    // page number, arrows, and the place the open folder came from
    const arrow = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const bar = document.createElement("div"), slot = document.createElement("div");
    bar.className = "pf-bar"; slot.className = "pf-slot"; slot.setAttribute("aria-hidden", "true"); slot.inert = true;
    bar.innerHTML = `<div class="pf-count" role="status"></div><button type="button" aria-label="Previous page">${arrow("M15 5l-7 7 7 7")}</button><button type="button" aria-label="Next page">${arrow("M9 5l7 7-7 7")}</button>`;
    grid.classList.add("pf-deck"); grid.append(bar);
    const [prev, next] = bar.querySelectorAll("button"), count = bar.querySelector(".pf-count");
    if (PAGES < 2) bar.hidden = true;

    // that place keeps a blurred copy of the folder behind clear glass
    let shown = "";
    const ghost = () => {
      const c = deck[front], key = `${front} ${c.querySelector(".pf-rim path").getAttribute("d")}`;
      if (key === shown || !wide.matches) return;
      const moved = shown && shown.split(" ")[0] !== String(front), copy = document.createElement("div"), pane = c.querySelector(".pf-glass").cloneNode();
      shown = key; copy.className = "pf-ghost"; pane.className = "pf-pane";
      copy.append(...[".pf-back", ".pf-sheets", ".pf-frost", ".pf-glass", ".pf-mini"].map((s) => c.querySelector(s).cloneNode(true)));
      copy.querySelectorAll(".pf-sheet").forEach((a, k) => { if (k > 2) a.remove(); else a.removeAttribute("href"); });
      copy.querySelectorAll("img").forEach((im) => { im.loading = "eager"; im.alt = ""; });
      slot.replaceChildren(copy, pane, c.querySelector(".pf-rim").cloneNode(true));
      if (moved) slot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    };
    // Computers. The open folder stands on the stage. The small ones stand in cells, four cells to a page, and the pages lie on a strip
    // behind a window. Turning a page moves the strip and nothing else, and it simply stays where it stops, so nothing blinks at the end.
    let stage = null, row = null, win = null, strip = null, pages = [], cells = [], pos = 0;
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const div = (cls, parent) => { const d = document.createElement("div"); d.className = cls; if (parent) parent.appendChild(d); return d; };
    const warm = (cs) => cs.forEach((c) => c.querySelectorAll(".pf-sheet:first-child img").forEach((im) => { if (im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); } }));
    const mark = (c, on) => {
      c.classList.toggle("is-front", on);
      c.querySelectorAll("a:not(.pf-sheet)").forEach((a) => { a.tabIndex = on ? 0 : -1; });
      c.querySelector(".pf-fan").setAttribute("aria-label", `${on ? "Show the pictures of" : "Open"} ${c.querySelector("h3").textContent.trim()}`);
    };
    const place = (pg, k) => { pg.style.transform = `translate3d(${k * geo.go}px, 0, 0)`; };
    const showPage = () => {
      pages.forEach((pg, k) => { pg.classList.toggle("on", k === page); pg.inert = k !== page; });
      count.textContent = `${page + 1} / ${PAGES}`;
    };
    const settleStrip = () => { grid.classList.add("pf-warm"); strip.style.transition = "none"; void strip.offsetWidth; };   // a slide still under way jumps to its end
    const toDesk = () => {
      stage = div("pf-stage", grid); win = div("pf-win", grid); strip = div("pf-strip", win);
      pages = []; cells = [];
      for (let k = 0; k < PAGES; k++) pages.push(div("pf-page", strip));
      deck.forEach((c, i) => {
        const cell = div("pf-cell", pages[Math.floor(i / PER)]);
        cell.style.setProperty("--c", i % 2); cell.style.setProperty("--r", (i % PER) > 1 ? 1 : 0);
        cells.push(cell); (i === front ? stage : cell).appendChild(c); mark(c, i === front);
      });
      cells[front].appendChild(slot); grid.append(bar);
      load(deck[front]);
    };
    const lay = () => {
      // two small rows and one gap are exactly as tall as the open folder; the widths follow from that
      const w = grid.clientWidth, gap = 32, s = (H - gap) / 2 / H, big = (w - 2 * gap) / (1 + 2 * s), x0 = big + gap, set = (k, v) => grid.style.setProperty(k, v);
      set("--w", `${big}px`); set("--h", `${H}px`); set("--x", `${x0}px`); set("--m", s); set("--gap", `${gap}px`); set("--l", `${big * .94}px`);
      geo = { s, go: w - x0 + gap + big * .06 + 8 };            // far enough apart for a page that left to be out of the window
      pages.forEach((pg, k) => place(pg, k === page ? pos : pos - 1)); strip.style.transform = `translate3d(${-pos * geo.go}px, 0, 0)`;
      showPage();
    };
    // A small folder grows over to the stage; the open one goes back to its cell. Both change place first and then travel from where
    // they were, so at the end of the way they already stand right.
    function open(i) {
      stop();
      if (fan) spread(false);
      settleStrip(); pages.forEach((pg, k) => { if (k !== page) place(pg, pos - 1); });
      const up = deck[i], down = deck[front], home = cells[front], m = geo.s, here = Math.floor(front / PER) === page;
      const o = stage.getBoundingClientRect(), a = cells[i].getBoundingClientRect(), b = home.getBoundingClientRect(), v = (x, y, z) => `translate(${x}px, ${y}px) scale(${z})`;
      const still = calm();
      front = i; load(up);
      if (!still) grid.classList.add("pf-fly");
      stage.append(up); (here || still ? home : stage).append(down);
      cells[i].append(slot);
      if (here) home.style.zIndex = 2;
      up.style.zIndex = 2; void grid.offsetWidth;               // the text fades from the state it had
      mark(up, true); mark(down, false); ghost();
      const moves = still ? [] : [
        up.animate([{ transform: v(a.left - o.left, a.top - o.top, m) }, { transform: v(0, 0, 1) }], { duration: 720, easing: "cubic-bezier(.25,1.16,.4,1)" }),
        here ? down.animate([{ transform: v(o.left - b.left, o.top - b.top, 1) }, { transform: v(0, 0, m) }], { duration: 620, easing: "cubic-bezier(.3,.85,.25,1)" })
          : down.animate([{ transform: v(0, 0, 1), opacity: 1 }, { transform: v(14, 24, .92), opacity: 0 }], { duration: 260, easing: "ease-out", fill: "forwards" })];
      stop = () => {
        stop = () => {};
        if (down.parentNode !== home) home.append(down);
        moves.forEach((x) => x.cancel()); up.style.zIndex = home.style.zIndex = ""; grid.classList.remove("pf-fly");
      };
      const mine = stop;
      Promise.all(moves.map((x) => x.finished)).then(() => { if (stop === mine) stop(); }).catch(() => {});
    }
    const turn = (d) => {
      if (PAGES < 2) return;
      stop();
      if (fan) spread(false);
      page = (page + d + PAGES) % PAGES;
      settleStrip();
      place(pages[page], pos + d); warm(deck.slice(page * PER, (page + 1) * PER));
      void strip.offsetWidth; strip.style.transition = "";
      pos += d; strip.style.transform = `translate3d(${-pos * geo.go}px, 0, 0)`;
      showPage();
    };
    prev.addEventListener("click", () => turn(-1)); next.addEventListener("click", () => turn(1));
    document.addEventListener("click", (e) => { if (fan && !deck[front].contains(e.target)) spread(false); });
    document.addEventListener("keydown", (e) => {
      if (!wide.matches || e.target.closest("input, textarea") || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "Escape" && fan) spread(false);
      else if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1);
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted && fan) spread(false); });
    // Phones and tablets
    const measure = () => {
      const gw = grid.clientWidth, vw = document.documentElement.clientWidth, w = Math.min(gw, 520), gut = grid.getBoundingClientRect().left;
      const small = Math.min((vw - gut - 28) / 2.25, 190), set = (k, v) => grid.style.setProperty(k, v);
      set("--w", `${w}px`); set("--gut", `${gut + (gw - w) / 2}px`); set("--vw", `${vw}px`);
      row.style.setProperty("--gut", `${gut}px`);
      grid.classList.add("pf-measure");                         // as tall as the longest text needs
      const h = Math.max(...deck.map((c) => c.offsetHeight));
      set("--h", `${h}px`); set("--m", Math.max(small / w, 232 / h));   // a small one is never too short for its title
      grid.classList.remove("pf-measure");
      sizes.forEach((f) => f());
    };
    const toPhone = () => {
      stage = document.createElement("div"); row = document.createElement("div");
      stage.className = "pf-stage"; row.className = "pf-row";
      deck.forEach((c, i) => {
        mark(c, i === front);
        if (i === front) { stage.appendChild(c); return; }
        const cell = document.createElement("div"); cell.className = "pf-cell"; cell.appendChild(c); row.appendChild(cell);
      });
      grid.append(stage, row); load(deck[front]);
      warm(deck);
    };
    const clear = () => { deck.forEach((c) => grid.appendChild(c)); [stage, row, win].forEach((x) => x && x.remove()); stage = row = win = null; };
    // A small folder grows up into the open place while the open one shrinks into the gap it left
    function trade(i) {
      stop();
      if (fan) spread(false, true);
      const up = deck[i], down = deck[front], cell = up.parentNode, m = +grid.style.getPropertyValue("--m");
      const o = stage.getBoundingClientRect(), a = cell.getBoundingClientRect(), at = `translate(${a.left - o.left}px, ${a.top - o.top}px) scale(${m})`;
      front = i; load(up);
      stage.append(up);
      up.style.zIndex = 2; down.style.zIndex = 1;
      const lie = (c) => [...c.querySelectorAll(".pf-sheet")].map((s) => getComputedStyle(s).transform), low = lie(up), high = lie(down);
      up.style.transform = at; void up.offsetWidth; up.style.transform = "";      // text fades from the state it had in the row
      mark(up, true); mark(down, false);
      // the pictures of the folder that comes up rise and lean as it arrives, those of the other one settle back
      const lean = (c, was, opt) => c.querySelectorAll(".pf-sheet").forEach((s, k) => s.animate([{ transform: was[k] }, { transform: getComputedStyle(s).transform }], { fill: "backwards", ...opt, delay: (opt.delay || 0) + Math.min(k, 3) * 24 }));
      if (!calm()) {
        lean(up, low, { duration: 560, delay: 300, easing: "cubic-bezier(.3,1.5,.45,1)" });
        lean(down, high, { duration: 260, easing: "ease-out" });
      }
      const moves = calm() ? [] : [
        up.animate([{ transform: at }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.25,1.12,.4,1)" }),
        down.animate([{ transform: "none" }, { transform: at }], { duration: 520, easing: "cubic-bezier(.3,.85,.25,1)", fill: "both" })];
      stop = () => {
        stop = () => {};
        cell.appendChild(down); moves.forEach((x) => x.cancel()); up.style.zIndex = down.style.zIndex = "";
      };
      const mine = stop;
      Promise.all(moves.map((x) => x.finished)).then(() => { if (stop === mine) stop(); }).catch(() => {});
      const top = o.top - (document.querySelector("#quarto-header")?.offsetHeight || 0) - 28;
      if (top < 0) scrollBy({ top, behavior: calm() ? "auto" : "smooth" });
    }
    // The pictures go from the folder to the strip (or back): note where each one is, change the layout, let it travel from there.
    // In the folder they lean, so that end is written as the folder's own transform, turned about the middle of the picture.
    function flow(c) {
      const box = c.querySelector(".pf-sheets"), sheets = [...box.children], opening = fan;
      const where = () => sheets.map((s) => ({ r: s.getBoundingClientRect(), m: getComputedStyle(s).transform }));
      const old = where(), from = box.getBoundingClientRect();
      sheets.forEach((s) => s.getAnimations().forEach((x) => x.cancel()));
      return () => {
        if (calm()) return;
        box.scrollLeft = 0;
        const now = where(), P = opening ? from : box.getBoundingClientRect(), x = P.width / 2, y = P.height / 2;
        const leaning = (m, L) => `translate(${P.left - L.left}px, ${P.top - L.top}px) translate(${x}px, ${y}px) ${m === "none" ? "" : m} translate(${-x}px, ${-y}px) scale(${P.width / L.width})`;
        sheets.forEach((s, k) => {
          const L = opening ? now[k].r : P, r = old[k].r;
          s.animate(opening ? [{ transformOrigin: "0 0", transform: leaning(old[k].m, L) }, { transformOrigin: "0 0", transform: "translate(0px, 0px)" }]
            : [{ transformOrigin: "0 0", transform: `translate(${r.left - L.left}px, ${r.top - L.top}px) scale(${r.width / L.width})` }, { transformOrigin: "0 0", transform: leaning(now[k].m, L) }],
          { duration: opening ? 520 : 400, delay: opening ? Math.min(k, 3) * 28 : 0, easing: opening ? "cubic-bezier(.25,1.2,.4,1)" : "cubic-bezier(.3,.85,.25,1)", fill: "backwards" });
        });
      };
    }
    // iPhones send a tap on plain page to the document only if something under it listens
    (document.querySelector("#quarto-content") || document.body).addEventListener("click", () => {});

    // The first layout, and any change of width, puts the folders straight in place: only a click makes them travel. Otherwise
    // they would all start on top of the open one and fly out while the page is still fading in.
    let seen = 0;
    const settle = () => {
      if (grid.clientWidth === seen && (wide.matches ? win : row)) return;
      seen = grid.clientWidth; stop();
      if (fan) spread(false, true);
      if (!wide.matches) { if (!row) { if (win) clear(); toPhone(); } measure(); return; }
      if (!win) { if (row) { clear(); page = Math.floor(front / PER); } toDesk(); }
      grid.classList.add("pf-still");
      lay(); sizes.forEach((f) => f()); ghost();
      void grid.offsetWidth;                                    // the places count as the starting point before motion is back on
      requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.remove("pf-still")));
    };
    new ResizeObserver(settle).observe(grid); wide.addEventListener("change", settle); settle();
    if (document.fonts) document.fonts.ready.then(() => { if (row) measure(); });
    // pictures of the later pages come once this one is up
    setTimeout(() => { warm(deck); grid.classList.add("pf-warm"); }, 1200);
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
      autoLoad(more, () => { limit += size; apply(); });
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

    // progress bar: on desktop it runs along the bottom edge of the pinned header. Phones get none: their header
    // scrolls away so Safari keeps its see-through glass top bar, and a bar pinned to the top edge would tint it
    const bar = document.createElement("div");
    bar.className = "progress-bar-read";
    const header = document.getElementById("quarto-header");
    const phone = matchMedia("(max-width: 991.98px)");
    const placeBar = () => {
      if (header && !phone.matches) { bar.classList.add("in-header"); header.appendChild(bar); }
      else bar.remove();
    };
    placeBar();
    phone.addEventListener("change", placeBar);
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = `${max > 0 ? (h.scrollTop / max) * 100 : 0}%`;
    };
    document.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // share row under the author line, and again (then the author card) at the end
    shareInByline();
    content.appendChild(shareBlock());
    const tpl = document.getElementById("author-card");
    if (tpl) content.appendChild(tpl.content.cloneNode(true));
  }

  /* Share buttons: plain links (no third-party scripts or tracking).
     Facebook, X, LinkedIn, LINE, Copy link; on phones also the device's own share sheet. */
  let shareId = 0; // keeps the X icon's mask id unique when the buttons appear twice
  function shareButtons() {
    const canon = document.querySelector('link[rel="canonical"]');
    const url = canon ? canon.href : location.href.split("#")[0];
    const og = document.querySelector('meta[property="og:title"]');
    const title = (og ? og.content : document.title).replace(/\s*[–-]\s*Credit Risk Diary$/, "");
    const u = encodeURIComponent(url), t = encodeURIComponent(title);
    const svg = (d, fill) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
    const icons = {
      linkedin: svg('<path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z"/>', true),
      facebook: svg('<path d="M14.2 22v-8.1h2.73l.41-3.17H14.2V8.71c0-.92.25-1.54 1.57-1.54H17.5V4.33A22.6 22.6 0 0 0 15.04 4.2c-2.43 0-4.1 1.49-4.1 4.21v2.33H8.2v3.17h2.74V22h3.26z"/>', true),
      line: svg('<path d="M12 3C6.48 3 2 6.6 2 11.04c0 3.98 3.55 7.31 8.34 7.94.33.07.77.22.88.5.1.25.07.65.03.9l-.14.85c-.04.25-.2.99.86.54 1.07-.45 5.75-3.39 7.85-5.8C21.27 14.4 22 12.8 22 11.04 22 6.6 17.52 3 12 3zM8.1 13.4H6.12a.53.53 0 0 1-.53-.52V8.9a.53.53 0 0 1 1.05 0v3.45H8.1a.53.53 0 0 1 0 1.05zm2.05-.52a.53.53 0 0 1-1.05 0V8.9a.53.53 0 0 1 1.05 0v3.98zm4.78 0a.53.53 0 0 1-.95.31l-2.03-2.76v2.45a.53.53 0 0 1-1.05 0V8.9a.53.53 0 0 1 .95-.31l2.03 2.76V8.9a.53.53 0 0 1 1.05 0v3.98zm3.2-2.52a.53.53 0 0 1 0 1.05h-1.45v.94h1.45a.53.53 0 0 1 0 1.05h-1.98a.53.53 0 0 1-.52-.52V8.9c0-.29.23-.53.52-.53h1.98a.53.53 0 0 1 0 1.05h-1.45v.94h1.45z"/>', true),
      x: svg('<path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44z"/>', true),
      link: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
      share: svg('<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>'),
    };
    const box = document.createElement("div");
    box.className = "pl-btns";
    const links = [
      ["Facebook", icons.facebook, `https://www.facebook.com/sharer/sharer.php?u=${u}`],
      ["X", icons.x, `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
      ["LinkedIn", icons.linkedin, `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
      ["LINE", icons.line, `https://social-plugins.line.me/lineit/share?url=${u}`],
    ];
    box.innerHTML = "" +
      // the network links are opened from script on click, so content blockers that hide "share" rows by
      // their class names or sharer URLs leave the row alone; labels are the bare network names because
      // social-annoyance filter lists hide links titled "Share on Facebook" / "Share on LinkedIn"
      links.map(([name, icon], k) => `<a class="pl-btn" href="#" data-go="${k}" role="button" aria-label="${name}" title="${name}">${icon}</a>`).join("") +
      `<button type="button" class="pl-btn pl-copy" aria-label="Copy link" title="Copy link">${icons.link}<span class="pl-copied" role="status"></span></button>` +
      // phones: the device's own share sheet, last in the row
      (navigator.share && matchMedia("(pointer: coarse)").matches
        ? `<button type="button" class="pl-btn pl-native" aria-label="Share" title="Share">${icons.share}</button>` : "");
    box.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", (e) => {
      e.preventDefault();
      window.open(links[+el.dataset.go][2], "_blank", "noopener,noreferrer");
    }));
    const native = box.querySelector(".pl-native");
    if (native) native.addEventListener("click", () => navigator.share({ title, url }).catch(() => {}));
    const copy = box.querySelector(".pl-copy");
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); }
      catch (e) {
        const ta = document.createElement("textarea"); ta.value = url; document.body.appendChild(ta);
        ta.select(); document.execCommand("copy"); ta.remove();
      }
      const note = copy.querySelector(".pl-copied");
      note.textContent = "Copied";
      copy.classList.add("is-copied");
      setTimeout(() => { copy.classList.remove("is-copied"); note.textContent = ""; }, 1600);
    });
    shareLens(box);
    return box;
  }

  /* Mouse only: one drop of glass that rises under the pointer and then stays with it along the row, like the
     header menu and the tags (mousePill); a click settles it on the icon. It sits over the icons so its rim
     bends them (initRefract, Chromium); elsewhere it is the same drop without the bend. */
  function shareLens(box) {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const btns = [...box.querySelectorAll(".pl-btn")];
    const lens = document.createElement("span");
    lens.className = "pl-lens";
    lens.setAttribute("aria-hidden", "true");
    box.appendChild(lens);
    const m = mousePill(box, btns, () => -1, (at) => {
      box.classList.toggle("has-lens", !!at);
      if (at) lens.style.translate = `${at.c.toFixed(2)}px ${(at.y + at.h / 2).toFixed(2)}px`;   // not transform: the scale of a press must not move it
    });
    btns.forEach((b, i) => b.addEventListener("click", (e) => { if (m.busy() && e.detail) m.press(i, e); }));
  }

  /* Two languages: the Thai site at the root, the English site under /en/ (same file names).
     On English pages the site links (logo, Blog, Projects, About) point into /en/; a TH / EN
     capsule in the header goes to the same page in the other language. For a post, seo_meta.py
     writes hreflang links when both versions exist; a Thai post with no English version yet
     stays where it is and says so. The other page opens at the same place (keepPlace). */
  const IS_EN = /^\/en(\/|$)/.test(location.pathname);

  // One search index holds both languages: a page searches only the posts and pages in its own language
  const plainFetch = window.fetch;
  if (plainFetch) window.fetch = function (input, ...rest) {
    const url = String((input && input.url) || input), answer = plainFetch.call(this, input, ...rest);
    if (!/(^|\/)search\.json(\?|$)/.test(url)) return answer;
    return answer.then(async (res) => {
      if (!res.ok) return res;
      try {
        const docs = (await res.clone().json()).filter((d) => /^\/?en\//.test(d.href) === IS_EN && isOut(d.at));
        return new Response(JSON.stringify(docs), { status: 200, headers: { "Content-Type": "application/json" } });
      } catch (e) { return res; }
    });
  };
  function initLanguages() {
    if (IS_EN) {
      const top = /^\/(index\.html|blog\.html|projects\.html|about\.html)?$/;
      document.querySelectorAll("#quarto-header a[href], #navbarCollapse a[href], .nav-footer a[href]").forEach((a) => {
        const u = new URL(a.getAttribute("href"), location.href);
        if (u.origin === location.origin && top.test(u.pathname)) a.href = "/en" + (u.pathname === "/" ? "/" : u.pathname) + u.hash;
      });
      // Quarto marks the current page only for the Thai addresses
      document.querySelectorAll("#navbarCollapse .navbar-nav.me-auto .nav-link").forEach((a) => {
        if (a.pathname === location.pathname) { a.classList.add("active"); a.setAttribute("aria-current", "page"); }
      });
    }
    const alt = (lang) => document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`);
    const path = (link) => new URL(link.href).pathname;
    const here = location.pathname;
    const other = IS_EN ? (here.replace(/^\/en/, "") || "/") : "/en" + (here === "/" ? "/" : here);
    let thHref = alt("th") ? path(alt("th")) : (IS_EN ? other : here);
    let enHref = alt("en") ? path(alt("en")) : (IS_EN ? here : (document.body.classList.contains("post-page") ? "" : other)); // "" = not translated yet
    // Same look as the theme toggle: a bezel capsule whose pearl knob shows the current language.
    // The knob slides across first, then the page changes.
    const tog = document.createElement("a");
    tog.className = "theme-toggle lang-toggle" + (IS_EN ? " is-en" : "");
    const goal = IS_EN ? thHref : enHref;
    tog.href = goal || here;
    tog.setAttribute("hreflang", IS_EN ? "th" : "en");
    tog.setAttribute("aria-label", IS_EN ? "อ่านภาษาไทย" : "Read in English");
    tog.title = IS_EN ? "ภาษาไทย" : "English";
    tog.innerHTML =
      '<span class="tt-side lt-th" aria-hidden="true">TH</span><span class="tt-side lt-en" aria-hidden="true">EN</span>' +
      '<span class="tt-knob" aria-hidden="true"><span class="lt-knob-th">TH</span><span class="lt-knob-en">EN</span></span>';
    tog.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      if (!goal) { noTranslation(tog); return; }
      savePlace(goal);
      tog.classList.toggle("is-en");
      const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420;
      setTimeout(() => { location.href = tog.href; }, wait);
    });
    // Back/forward cache: a page restored after the switch shows its own language again
    addEventListener("pageshow", (e) => { if (e.persisted) tog.classList.toggle("is-en", IS_EN); });
    const tools = document.querySelector("#quarto-header .quarto-navbar-tools");
    if (tools) tools.prepend(tog);
  }

  // The knob leans over, comes back, and a small note says why
  function noTranslation(tog) {
    const old = document.querySelector(".lang-note");
    if (old) old.remove();
    const note = document.createElement("div");
    note.className = "lang-note";
    note.setAttribute("role", "status");
    note.textContent = "English version coming soon";
    document.body.appendChild(note);
    const b = tog.getBoundingClientRect(), w = note.offsetWidth;
    note.style.left = Math.max(12, Math.min(b.left + b.width / 2 - w / 2, document.documentElement.clientWidth - w - 12)) + "px";
    note.style.top = b.bottom + 10 + "px";
    const knob = tog.querySelector(".tt-knob");
    if (knob && knob.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      knob.animate([{ transform: "translateX(0)" }, { transform: "translateX(9px)" }, { transform: "translateX(-1px)" }, { transform: "translateX(0)" }], { duration: 420, easing: "ease-out" });
    setTimeout(() => note.classList.add("is-out"), 2000);
    setTimeout(() => note.remove(), 2400);
  }

  /* Changing the language keeps the reader's place: the same spot between the same two headings
     (both versions have the same headings), the same tag and the same number of cards. */
  const PLACE_KEY = "crd-place", PLACE_LINE = 140; // the line on screen that stays put, just under the header
  const placeMarks = () => {
    const main = document.querySelector("main.content") || document.body;
    // offsetTop ignores the entrance animations, which are still moving the cards at this point
    const top = (el) => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
    const tops = [...main.querySelectorAll("h2, h3, h4")].filter((h) => h.offsetParent).map(top);
    return [0, ...tops, document.documentElement.scrollHeight];
  };
  const shownCards = () => document.querySelectorAll(".post-card:not([hidden]), .project-card:not([hidden])").length;
  function savePlace(path, key = PLACE_KEY) {
    const marks = placeMarks(), at = scrollY + PLACE_LINE;
    let i = 0;
    while (i < marks.length - 2 && marks[i + 1] <= at) i += 1;
    const tab = document.querySelector('[data-filter-tabs] .tab[aria-selected="true"]');
    const state = { path, time: Date.now(), y: scrollY, n: marks.length, i, part: (at - marks[i]) / Math.max(1, marks[i + 1] - marks[i]),
      ratio: scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), tag: tab ? tab.dataset.tag : "", cards: shownCards() };
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch (e) { /* storage off: the page opens at the top */ }
  }
  function keepPlace() {
    let st = null;
    try { st = JSON.parse(sessionStorage.getItem(PLACE_KEY)); sessionStorage.removeItem(PLACE_KEY); } catch (e) { return; }
    if (st && (st.path !== location.pathname || Date.now() - st.time > 15000)) st = null;
    // Back from a post to a page with cards: as many cards as before, so the reader lands on the same one
    const back = "crd-back:" + location.pathname;
    if (document.querySelector(".load-more-row")) {
      const nav = performance.getEntriesByType("navigation")[0];
      if (!st && nav && nav.type === "back_forward") { try { st = JSON.parse(sessionStorage.getItem(back)); } catch (e) { /* none saved */ } }
      addEventListener("pagehide", () => savePlace(location.pathname, back));
    }
    if (!st) return;
    if (st.tag && st.tag !== "all") {
      const tab = [...document.querySelectorAll("[data-filter-tabs] .tab")].find((t) => t.dataset.tag === st.tag);
      if (tab) tab.click();
    }
    for (let k = 0; k < 20 && shownCards() < st.cards; k += 1) {
      const more = document.querySelector(".load-more-row:not([hidden]) button");
      if (!more) break;
      more.click();
    }
    if (st.y < 40) return;
    const go = () => {
      const marks = placeMarks();
      const y = marks.length === st.n
        ? marks[st.i] + st.part * (marks[st.i + 1] - marks[st.i]) - PLACE_LINE
        : st.ratio * (document.documentElement.scrollHeight - innerHeight);
      if (Math.abs(y - scrollY) > 1) scrollTo({ top: y, behavior: "instant" });
    };
    // The browser's own scroll anchoring would follow the cards while they glide in
    const root = document.documentElement;
    root.style.overflowAnchor = document.body.style.overflowAnchor = "none";
    go();
    // Images, formulas and fonts still change the height for a moment: hold the place until the reader moves
    const hold = new ResizeObserver(go);
    hold.observe(document.querySelector("main.content") || document.body);
    hold.observe(document.body, { box: "border-box" }); // the header's height sets the page's top padding a moment later
    const stop = () => { hold.disconnect(); root.style.overflowAnchor = document.body.style.overflowAnchor = ""; ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => removeEventListener(t, stop, true)); };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => addEventListener(t, stop, { capture: true, passive: true }));
    setTimeout(stop, 4000);
  }

  // End of the article: a labelled row of share buttons.
  function shareBlock() {
    const block = document.createElement("section");
    block.className = "pl-row";
    block.setAttribute("aria-label", "Share this article");
    block.innerHTML = '<span class="pl-label">Share<span class="pl-label-rest"> this article</span></span>';
    block.appendChild(shareButtons());
    return block;
  }

  // Top of the article: the same "Share this article" row, under the author line.
  function shareInByline() {
    const byline = document.querySelector("#title-block-header .byline");
    if (!byline || document.querySelector(".pl-row-top")) return;
    const block = shareBlock();
    block.classList.add("pl-row-top");
    byline.after(block);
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
    backdrop.addEventListener("click", () => { if (Math.abs(dx) > 8) { dx = 0; return; } close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    panel.addEventListener("show.bs.collapse", () => { backdrop.classList.add("show"); document.body.classList.add("drawer-open"); });
    panel.addEventListener("hide.bs.collapse", () => { panel.classList.add("drawer-closing"); backdrop.classList.remove("show"); document.body.classList.remove("drawer-open"); });
    panel.addEventListener("hidden.bs.collapse", () => panel.classList.remove("drawer-closing", "drawer-in"));
    panel.addEventListener("show.bs.collapse", () => { panel.classList.remove("drawer-closing"); panel.classList.add("drawer-in"); });
    panel.querySelectorAll(".navbar-nav .nav-item").forEach((li, i) => li.style.setProperty("--n", i));

    // Swipe left on the drawer or its backdrop to close it; the sheet follows the finger.
    let sx = 0, sy = 0, dx = 0, t0 = 0, mode = null, vx = 0, lx = 0, lt = 0;
    const reset = () => { panel.style.transition = ""; panel.style.transform = ""; backdrop.style.transition = ""; backdrop.style.opacity = ""; };
    const onStart = (e) => {
      if (!mq.matches || !panel.classList.contains("show") || e.touches.length > 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; t0 = lt = performance.now(); lx = 0; vx = 0; mode = "pending";
    };
    const onMove = (e) => {
      if (!mode) return;
      const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (mode === "pending") {
        if (Math.abs(x) < 8 && Math.abs(y) < 8) return;
        mode = Math.abs(x) > Math.abs(y) && x < 0 ? "drag" : null;
        if (!mode) return;
        panel.style.transition = "none"; backdrop.style.transition = "none";
      }
      e.preventDefault();
      dx = Math.min(0, x);
      const now = performance.now();
      if (now > lt) { vx = 0.6 * vx + 0.4 * ((lx - dx) / (now - lt)); lx = dx; lt = now; }
      const w = panel.offsetWidth;
      panel.style.transform = "translateX(" + dx + "px)";
      backdrop.style.opacity = String(Math.max(0, 1 + dx / w));
    };
    const onEnd = () => {
      if (mode !== "drag") { mode = null; return; }
      mode = null;
      const w = panel.offsetWidth, v = vx;
      reset();
      if (-dx > w / 3 || (v > 0.4 && -dx > 30)) close();
      setTimeout(() => { dx = 0; }, 400);
    };
    [panel, backdrop].forEach((el) => {
      el.addEventListener("touchstart", onStart, { passive: true });
      el.addEventListener("touchmove", onMove, { passive: false });
      el.addEventListener("touchend", onEnd);
      el.addEventListener("touchcancel", onEnd);
    });
    // A drag must not count as a tap on a link or on the backdrop.
    panel.addEventListener("click", (e) => { if (Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); dx = 0; } }, true);

    // GitHub / LinkedIn sit in the drawer under About on small screens, with their names beside the icons.
    panel.querySelectorAll(".navbar-nav.ms-auto .nav-link").forEach((a) => {
      const label = a.querySelector(".bi")?.getAttribute("aria-label");
      const text = a.querySelector(".menu-text");
      if (label && text && !text.textContent.trim()) text.textContent = label;
    });

    const place = () => {
      if (mq.matches) {
        if (panel.parentElement !== document.body) { document.body.appendChild(panel); panel.prepend(head); }
      } else if (panel.parentElement === document.body) { close(); head.remove(); home.insertBefore(panel, next); }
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

    fetch(IS_EN ? "/en/related.json" : "/related.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : []))
      .then((posts) => {
        const pool = posts.filter((p) => p.path !== here && isOut(p.at) && p.tags.some((t) => tags.includes(t)));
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
      ".post-card, .project-card, .section-head, .related-grid > *, .about-grid > *"
    );
    const phone = isPhone();
    const pieces = cardPieces;
    let opening = true;
    const isDealt = (el) => !phone && el.classList.contains("post-card");
    const io = new IntersectionObserver((entries) => {
      const come = entries.filter((e) => e.isIntersecting), cards = come.map((e) => e.target).filter(isDealt);
      if (cards.length) { cards.forEach((c) => io.unobserve(c)); deal(cards.filter((c) => !c._shown), opening ? 180 : 0); }   // _shown: a tag change or Load more brought it in
      setTimeout(() => { opening = false; }, 600);
      come.filter((e) => !isDealt(e.target)).forEach((e, i) => {
        e.target.style.setProperty("--bf-delay", `${Math.min(i, 5) * 80}ms`);
        e.target.classList.add(e.target.classList.contains("pr") ? "pr-in" : "bf-in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    // Arriving through a page transition: the page already fades in as a
    // whole, so what is on screen shows at once (two animations at the same
    // time look jerky). Items further down still fade in on scroll.
    const arriving = !!(window.__vt && window.__vt.arrival);
    let shownOnArrival = 0;
    items.forEach((el) => {
      const inView = el.getBoundingClientRect().top < innerHeight;
      if (phone && el.classList.contains("post-card")) {
        pieces(el);
        if (arriving && inView) {
          // opening a page (Blog, View all): the cards on screen come up in turn as well
          // start as the page transition (0.4 s) settles, so the pieces are seen coming in
          el.style.setProperty("--bf-delay", `${300 + Math.min(shownOnArrival++, 5) * 120}ms`);
          requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("pr-in")));
        } else io.observe(el);
        return;
      }
      el.classList.add("bf");
      if (arriving && inView && !isDealt(el)) {
        el.classList.add("bf-reset", "bf-in");
        requestAnimationFrame(() => el.classList.remove("bf-reset"));
      } else io.observe(el);
    });
  }

  // About on phones: the page opens on a large photo. Scrolling folds it into a small circle, which then blurs, turns
  // black and melts into the top edge of the screen. Only transform and opacity change, on layers painted once, and the browser
  // ties them to the scroll position itself (scroll timeline); where it cannot, a scroll listener moves the same animations.
  function initAboutPhoto() {
    const stage = document.querySelector(".ap-stage");
    if (!stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mq = matchMedia("(max-width: 559.98px)");
    const native = CSS.supports("animation-timeline: scroll()") && CSS.supports("animation-range: 0px 100px");
    const D = 124, TOP = 20, LIFT = 86, MELT = 132;   // portrait size, gap to the top, name overlap, melt distance
    const ZOOM = 819 / 580, FX = 0, FY = 40 / 819;                  // the square around the face, within the picture
    const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
    const sheet = document.head.appendChild(document.createElement("style"));
    [["tl", ".ap-top"], ["tr", ".ap-top"], ["bl", ".ap-cut"], ["br", ".ap-cut"]].forEach(([c, box]) => {
      stage.querySelector(box).appendChild(document.createElement("span")).className = `ap-c ${c}`;
    });
    // the liquid between the circle and the top edge: a column, and on each side a round hollow made of two quarters
    const goo = document.createElement("div");
    goo.className = "ap-goo";
    goo.innerHTML = '<b></b><span class="l"><i></i><i></i></span><span class="r"><i></i><i></i></span>';
    stage.prepend(goo);
    let T = 1, moving = [];
    const build = () => {
      moving = []; sheet.textContent = "";
      if (!mq.matches) return;
      const W = document.documentElement.clientWidth, R = W * 1.25 - LIFT - D - TOP;
      T = R + MELT;
      const f = (n) => +n.toFixed(4), rules = [];
      // stops: [scroll position, css]
      const anim = (sel, name, stops) => {
        rules.push(`@keyframes ${name}{${stops.map(([S, css]) => `${f(S / T * 100)}%{${css}}`).join("")}}`,
          `${sel}{animation:${name} 1s linear both${native ? "" : " paused"};${native ? `animation-timeline:scroll(root block);animation-range:0px ${f(T)}px;` : ""}}`);
      };
      const op = (v) => `opacity:${v}`, M = (s) => R + s;
      // The melt, by scroll distance s: the photo turns black while it shrinks, then the black circle flows into the top edge. The hollow
      // on each side is a circle that touches both the edge and the black circle, so the outline has no corner at any moment.
      const fold = [[0, "transform:translate3d(0,0,0) scale(1)"]], col = [[0, "opacity:0;transform:scale(0)"]], q1 = [col[0]], q2 = [col[0]];
      for (let k = 0; k <= 66; k++) {
        const s = MELT * k / 66, d = lerp(lerp(D, 78, ease(clamp(s / 54, 0, 1))), 62, clamp((s - 54) / 78, 0, 1)), r = d / 2, cy = TOP + D - 1.12 * s - r;
        fold.push([M(s), `transform:translate3d(0,${f(cy - r)}px,0) scale(${f(d / W)})`]);
        const g = ease(clamp((s - 42) / 34, 0, 1)), q = Math.min(30 * g, .8 * Math.max(cy, 0)), h = Math.sqrt(Math.max(r * r - cy * cy, 0) + q * q);
        const b = cy + r - h, rho = Math.max(b - Math.sqrt(Math.max(b * b - (h * h + cy * cy - r * r), 0)), 0);
        const on = s > 42 && cy > 1, x = h + rho, a = Math.asin(clamp((cy - rho) / (r + rho), 0, 1)) * 180 / Math.PI, o = op(on ? f(clamp((s - 42) / 4, 0, 1)) : 0);
        col.push([M(s), `${o};transform:scale(${on ? f(h / 50) : 0},${on ? f(cy / 100) : 0})`]);
        q1.push([M(s), `${o};transform:translate3d(${f(on ? x : 0)}px,${f(on ? rho : 0)}px,0) rotate(0deg) scale(${on ? f(rho / 50) : 0})`]);
        q2.push([M(s), `${o};transform:translate3d(${f(on ? x : 0)}px,${f(on ? rho : 0)}px,0) rotate(${f(on ? -a : 0)}deg) scale(${on ? f(rho / 50) : 0})`]);
      }
      anim(".ap-fold", "ap-fold", fold);
      anim(".ap-goo > b", "ap-col", col);
      anim(".ap-goo i:first-child", "ap-q1", q1);
      anim(".ap-goo i:last-child", "ap-q2", q2);
      // One picture all the way. Its frame starts as the full screen: the lower edge rises (5:4 to square) and its soft fade shortens to
      // a crisp edge, while the four corners grow until they meet in a circle. From there on the ring, which so far lay clear of the
      // picture, does the cutting, and the corner pieces go.
      const run = (n, to, css) => Array.from({ length: n + 1 }, (_, k) => [R * to * k / n, css(ease(k / n))]);
      anim(".ap-cut", "ap-cut", [...run(12, .5, (e) => `${op(1)};transform:translate3d(0,${f(-W * .25 * e)}px,0)`), [R, `${op(1)};transform:translate3d(0,${f(-W * .25)}px,0)`],
        [R + 2, `${op(0)};transform:translate3d(0,${f(-W * .25)}px,0)`], [T, `${op(0)};transform:translate3d(0,${f(-W * .25)}px,0)`]]);
      anim(".ap-cut > i", "ap-fade", [...run(12, .55, (e) => `transform:scaleY(${f(1 - e)})`), [T, "transform:scaleY(0)"]]);
      anim(".ap-top", "ap-top", [[0, op(1)], [R, op(1)], [R + 2, op(0)], [T, op(0)]]);
      anim(".ap-c", "ap-c", [...run(20, .94, (e) => `transform:scale(${f(e)})`), [T, "transform:scale(1)"]]);
      const G = 1.9, ring = (g) => `transform:scale(${f(g)})`;
      anim(".ap-ring", "ap-ring", [[0, ring(G)], [R * .95, ring(G)], [R, ring(1)], [T, ring(1)]]);
      anim(".ap-win", "ap-win", [[0, ring(1 / G)], ...Array.from({ length: 13 }, (_, k) => [R * (.95 + .05 * k / 12), `transform:scale(${1 / lerp(G, 1, k / 12)})`]), [T, ring(1)]]);
      const z = (e) => `transform:translate3d(${f(-FX * ZOOM * W * e)}px,${f(-FY * ZOOM * W * e)}px,0) scale(${f(lerp(1, ZOOM, e))})`;
      // once all is black the picture under it goes, or its light edge would show as a hairline around the circle
      anim(".ap-face", "ap-face", [...run(20, 1, (e) => `${op(1)};${z(e)}`), [M(37), `${op(1)};${z(1)}`], [M(40), `${op(0)};${z(1)}`], [T, `${op(0)};${z(1)}`]]);
      anim(".ap-soft", "ap-soft", [[0, op(0)], [R, op(0)], [M(26), op(1)], [M(37), op(1)], [M(40), op(0)], [T, op(0)]]);
      anim(".ap-ink", "ap-ink", [[0, op(0)], ...Array.from({ length: 11 }, (_, k) => [M(4 + 3.6 * k), op(f(ease(k / 10)))]), [T, op(1)]]);
      anim(".ap-shade", "ap-shade", [[0, op(1)], [R * .3, op(0)], [T, op(0)]]);
      sheet.textContent = rules.join("");
      if (!native) { moving = [...stage.querySelectorAll("*")].flatMap((e) => e.getAnimations()); move(); }
    };
    // the logo's flowing colours repaint every frame: they rest while the photo is folding
    const rest = () => document.documentElement.classList.toggle("ap-rest", mq.matches && scrollY > 4);
    addEventListener("scroll", rest, { passive: true });
    let queued = false;
    const move = () => { queued = false; const t = clamp(scrollY / T, 0, 1) * 1000; moving.forEach((a) => { a.currentTime = t; }); };
    if (!native) addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true });
    let lastW = innerWidth;
    addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; build(); } });   // not when the address bar folds
    build();
  }
  initAboutPhoto();

  // Names with a hyphen (K-Means, K-Fold) never break after the hyphen in a title
  document.querySelectorAll("h1.title, .post-title span").forEach((el) => {
    [...el.childNodes].filter((n) => n.nodeType === 3 && /\b[A-Z]-[A-Z]/.test(n.data)).forEach((n) => {
      const parts = n.data.split(/(\b[A-Z]-[A-Z][a-z]+)/).map((t, i) => {
        if (i % 2 === 0) return t;
        const span = document.createElement("span"); span.style.whiteSpace = "nowrap"; span.textContent = t; return span;
      });
      n.replaceWith(...parts);
    });
  });

  // Cuts the text of the given elements into words and gives every visual line its own delay (ms), counted on from
  // one element to the next. The words slide up once their container has the class "hr-ready". Returns the last line's number.
  function riseLines(parts, start) {
    // wrap every word: <span class="hr-w"><span class="hr-i">word</span></span>
    parts.forEach((el) => {
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((t) => {
              if (!t) return;
              if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
              (t.match(/[^-]+-?|-/g) || [t]).forEach((piece) => {                  // "end-to-end" may still break at its hyphens
                const w = document.createElement("span"); w.className = "hr-w";
                const i = document.createElement("span"); i.className = "hr-i"; i.textContent = piece;
                w.appendChild(i); frag.appendChild(w);
              });
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && !n.classList.contains("hr-w")) walk(n);
        });
      };
      walk(el);
    });
    // one delay per visual line, in reading order across eyebrow, headline and intro
    let line = -1, lastTop = null, lastPart = null;
    parts.forEach((el) => el.querySelectorAll(".hr-i").forEach((i) => {
      const top = Math.round(i.parentNode.getBoundingClientRect().top);
      if (el !== lastPart || lastTop === null || Math.abs(top - lastTop) > 4) { line++; lastTop = top; lastPart = el; }
      i.style.setProperty("--hr-d", (start + line * 110) + "ms");
    }));
    return line;
  }

  // Blog and Projects: the page title and the text under it rise line by line, as on the home page
  function initPageHeadRise() {
    const head = document.querySelector(".page-head");
    if (!head || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = head.nextElementSibling, hosts = next && next.tagName === "P" ? [head, next] : [head];
    riseLines([...head.querySelectorAll(".page-title, .page-lead"), ...hosts.slice(1)], 200);
    hosts.forEach((h) => h.classList.add("hr-ready"));
  }

  // Home hero: the eyebrow types itself out; the headline and the intro rise line by line from below, each line sliding up
  // out of its own mask (like text coming up through a slot), then the button fades in. Readers who ask for
  // less motion get the text at once.
  function initHeroRise() {
    const hero = document.querySelector(".hero");
    if (!hero || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // the eyebrow types itself out, letter by letter, behind a blinking cursor
    const eyebrow = hero.querySelector(".eyebrow");
    let typeEnd = 0;
    if (eyebrow) {
      const full = eyebrow.textContent.trim();
      eyebrow.setAttribute("aria-label", full);
      // every letter is laid out from the start (hidden), so the line wraps exactly where it finally will and
      // nothing below moves; typing just reveals the letters one by one, with a zero-width cursor after the last
      eyebrow.innerHTML = "";
      const chars = [...full].map((ch) => {
        const c = document.createElement("span"); c.className = "tw-ch"; c.setAttribute("aria-hidden", "true");
        c.textContent = ch; eyebrow.appendChild(c); return c;
      });
      const caret = document.createElement("span"); caret.className = "tw-caret"; caret.setAttribute("aria-hidden", "true");
      eyebrow.insertBefore(caret, eyebrow.firstChild);
      const START = 150, STEP = 38;
      chars.forEach((c, k) => setTimeout(() => { c.classList.add("on"); c.after(caret); }, START + k * STEP));
      typeEnd = START + full.length * STEP;
      setTimeout(() => eyebrow.classList.add("tw-done"), typeEnd);
    }
    const line = riseLines([hero.querySelector("h1"), hero.querySelector(".lead")].filter(Boolean), 450);
    const btn = hero.querySelector(".btn-row");
    if (btn) btn.style.setProperty("--hr-btn-delay", Math.max(550 + (line + 1) * 110, typeEnd) + "ms");
    hero.classList.add("hr-ready");
  }

  // GitHub button on the home page: sinks under the finger with light spreading from the touch point, then springs back and
  // sends out a soft ring. The link opens in a new tab, so a plain click waits a moment (240 ms) for the answer to be seen.
  // Clicks made by scripts skip all of this.
  function initPressButton() {
    const btn = document.querySelector(".hero .btn-primary");
    if (!btn || !btn.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    btn.classList.add("btn-press");
    const layer = (cls, html) => { const s = document.createElement("span"); s.className = cls; s.setAttribute("aria-hidden", "true"); s.innerHTML = html; btn.appendChild(s); return s; };
    const light = layer("bp-light", "<i></i>").firstChild, ring = layer("bp-ring", "");
    const PRESSED = .93;
    let held = false, sink = null, glow = null, pending = false;
    const scaleNow = () => { const m = new DOMMatrix(getComputedStyle(btn).transform); return m.a || 1; };

    const press = (x, y) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--bp-x", (x === undefined ? r.width / 2 : x - r.left) + "px");
      btn.style.setProperty("--bp-y", (y === undefined ? r.height / 2 : y - r.top) + "px");
      held = true;
      const from = scaleNow();
      if (sink) sink.cancel();
      if (glow) glow.cancel();
      sink = btn.animate([{ transform: `scale(${from})` }, { transform: `scale(${PRESSED})` }], { duration: 140, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      glow = light.animate([{ transform: "scale(.15)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" });
    };
    const release = (tapped) => {
      if (!held) return;
      held = false;
      const from = scaleNow(), old = sink;
      // a very short tap still goes all the way down before it springs back
      sink = btn.animate(tapped
        ? [{ transform: `scale(${from})`, easing: "ease-out" }, { transform: `scale(${PRESSED})`, offset: .1, easing: "cubic-bezier(.3,0,.3,1)" },
           { transform: "scale(1.045)", offset: .42, easing: "ease-in-out" }, { transform: "scale(.988)", offset: .7, easing: "ease-in-out" }, { transform: "scale(1)" }]
        : [{ transform: `scale(${from})` }, { transform: "scale(1)" }], { duration: tapped ? 560 : 200, easing: "ease-out" });
      if (old) old.cancel();
      light.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-out", fill: "forwards" }).onfinish = (e) => { if (!held) { if (glow) glow.cancel(); e.target.cancel(); } };
      if (tapped) ring.animate([{ boxShadow: "0 0 0 0 rgba(127, 86, 217, .5)" }, { boxShadow: "0 0 0 16px rgba(127, 86, 217, 0)" }], { duration: 620, delay: 60, easing: "cubic-bezier(.2,.7,.3,1)" });
    };

    btn.addEventListener("pointerdown", (e) => { if (e.button === 0) press(e.clientX, e.clientY); });
    btn.addEventListener("pointercancel", () => release(false));
    btn.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") release(false); });   // touch fires this before the click
    btn.addEventListener("pointerup", () => setTimeout(() => release(false), 80));                       // lifted elsewhere: no click follows
    btn.addEventListener("dragstart", (e) => e.preventDefault());
    btn.addEventListener("click", (e) => {
      if (!e.isTrusted) return;                                                   // our own delayed click
      if (!held) press();                                                         // keyboard
      release(true);
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (pending) return;
      pending = true;
      setTimeout(() => { pending = false; btn.click(); }, 240);
    });
  }

  // Blur-fade waits for "pagereveal" (just before the first paint) where the
  // browser has it, so it knows whether a page transition is running. A tiny
  // script in the page <head> records that event (see _quarto.yml).
  let bfStarted = false;
  const startBlurFade = () => { if (!bfStarted) { bfStarted = true; initBlurFade(); } };

  // Theme toggle: glass capsule with a sliding knob whose sun eclipses into a moon;
  // the new theme spreads out from the toggle as a circle (skipped when the reader prefers less motion)
  function initThemeToggle() {
    const btn = document.querySelector("#quarto-header .quarto-color-scheme-toggle");
    if (!btn || typeof window.quartoToggleColorScheme !== "function") return;
    const rays = [0, 45, 90, 135, 180, 225, 270, 315]
      .map((a) => `<line x1="12" y1="2.6" x2="12" y2="4.6" transform="rotate(${a} 12 12)"/>`).join("");
    btn.removeAttribute("onclick");
    btn.classList.add("theme-toggle");
    btn.setAttribute("role", "switch");
    btn.innerHTML = `
      <span class="tt-side tt-sun" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><g>${rays}</g></svg></span>
      <span class="tt-side tt-moon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></span>
      <span class="tt-knob" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <defs><mask id="tt-eclipse"><rect width="24" height="24" fill="#fff"/><circle class="tt-shadow" cx="18.5" cy="5.5" r="9" fill="#000"/></mask></defs>
          <circle class="tt-halo tt-halo-glow" cx="12" cy="12" r="6.4"/>
          <circle class="tt-halo" cx="12" cy="12" r="5.6"/>
          <circle class="tt-core" cx="12" cy="12" r="5" mask="url(#tt-eclipse)"/>
          <g class="tt-rays">${rays}</g>
        </svg>
      </span>`;
    const isDark = () => document.body.classList.contains("quarto-dark");
    const label = (dark) => {
      btn.classList.toggle("is-dark", dark);
      btn.setAttribute("aria-checked", String(dark));
      btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      btn.title = dark ? "Light mode" : "Dark mode";
    };
    // Set the starting state without animating it (dark-mode visitors would otherwise see the knob slide on load)
    btn.classList.add("tt-init");
    label(isDark());
    requestAnimationFrame(() => requestAnimationFrame(() => btn.classList.remove("tt-init")));
    const SLIDE_MS = 800; // matches the knob's CSS transition
    const nativeScrollTo = window.scrollTo.bind(window);
    // Quarto's toggle has a Safari workaround that scrolls to (0,1) and then (0,0), i.e. jumps a reader in the
    // middle of an article back to the top. Run it with those two calls ignored so the reader stays put.
    const quartoToggle = () => {
      window.scrollTo = function (x, y) {
        if (arguments.length === 2 && x === 0 && (y === 0 || y === 1)) return;
        return nativeScrollTo.apply(window, arguments);
      };
      try { window.quartoToggleColorScheme(); }
      finally { setTimeout(() => { window.scrollTo = nativeScrollTo; }, 120); }
    };
    const EASE = "cubic-bezier(.65,0,.25,1)";
    // Eclipse: on the way across, the moon's shadow passes right over the sun (leaving only a glowing ring
    // at the halfway point) before settling into the crescent; the reverse plays when switching back
    const shadow = btn.querySelector(".tt-shadow"), core = btn.querySelector(".tt-core"), halos = btn.querySelectorAll(".tt-halo");
    const eclipse = (toDark) => {
      const sh = ["translate(14px,-14px)", "translate(-6.5px,6.5px)", "translate(0px,0px)"];
      const rr = ["5px", "5px", "10px"];
      if (!toDark) { sh.reverse(); rr.reverse(); }
      const o = { duration: SLIDE_MS, easing: "linear" };
      try {
        shadow.animate(sh.map((t, i) => ({ transform: t, offset: i / 2, easing: EASE })), o);
        core.animate(rr.map((r, i) => ({ r, offset: i / 2, easing: EASE })), o);
        halos.forEach((h) => h.animate([{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: 1, offset: .6 }, { opacity: 0 }], o));
      } catch (err) { /* the CSS transitions still move the knob and swap the icon */ }
    };
    // Light/dark spreads out from the toggle as a growing circle, in step with the knob
    const reveal = (root) => {
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      return root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
        { duration: SLIDE_MS, easing: "cubic-bezier(.5,0,.25,1)", fill: "forwards", pseudoElement: "::view-transition-new(root)" });
    };
    let busy = false;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (busy) return;
      const target = !isDark();
      const swapTheme = () => {
        if (isDark() !== target) quartoToggle();
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = getComputedStyle(document.body).backgroundColor; // Safari's top bar follows this
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { swapTheme(); label(target); return; }
      busy = true;
      setTimeout(() => { busy = false; }, SLIDE_MS + 150);
      if (!document.startViewTransition) {
        // No cross-fade: the knob slides, and the page switches exactly when it arrives
        label(target);
        eclipse(target);
        setTimeout(swapTheme, SLIDE_MS);
        return;
      }
      const root = document.documentElement;
      const fades = [];
      root.classList.add("theme-switching");
      const vt = document.startViewTransition(swapTheme);
      // Start the knob and the fade together, only once the browser has taken its snapshot; the fade is
      // driven from script so every browser uses the knob's exact duration and easing
      vt.ready.then(() => {
        // Drop any fade left on the page by an earlier switch before starting this one
        document.getAnimations().forEach((a) => { const pe = a.effect && a.effect.pseudoElement; if (pe && pe.startsWith("::view-transition") && !a.animationName && !fades.includes(a)) a.cancel(); });
        label(target);
        eclipse(target);
        try { fades.push(reveal(root)); }
        catch (err) { /* no script reveal: the switch still completes, just without the circle */ }
      }).catch(() => { label(target); });
      // Clear the script fades once done so they do not pile up across switches
      vt.finished.finally(() => { fades.forEach((a) => a.cancel()); root.classList.remove("theme-switching"); });
    });
  }

  // Logo: the animated liquid-glass tile flows for the first 5 seconds, then eases to a stop and holds that
  // frame; it flows again while the pointer is over the brand. Inlined so script can pause it (an <img> SVG
  // cannot be paused) and so a still logo costs no CPU. Falls back to the plain <img> if the fetch fails.
  function initLogo() {
    const imgs = [...document.querySelectorAll("#quarto-header img.navbar-logo")];
    if (!imgs.length || !window.fetch) return;
    const src = imgs[0].getAttribute("src");
    if (!/logo\.svg/.test(src)) return;
    fetch(src).then((r) => (r.ok ? r.text() : Promise.reject())).then((text) => {
      const P = "lg-";
      const names = ["flow", "b1", "b2", "b3", "swoosh", "caus"];
      let t = text.replace(/<\?xml[^>]*>/, "")
        .replace(/\bid="([\w-]+)"/g, `id="${P}$1"`)
        .replace(/url\(#([\w-]+)\)/g, `url(#${P}$1)`);
      // Scope the logo's own CSS so it cannot touch page elements: classes and keyframes get the prefix
      t = t.replace(/<style>([\s\S]*?)<\/style>/, (m, css) => {
        names.forEach((n) => {
          css = css.replace(new RegExp(`@keyframes ${n}\\b`, "g"), `@keyframes ${P}${n}`)
                   .replace(new RegExp(`animation: ${n}\\b`, "g"), `animation: ${P}${n}`)
                   .replace(new RegExp(`\\.${n}\\b`, "g"), `.${P}svg .${P}${n}`);
        });
        return `<style>${css}</style>`;
      });
      names.forEach((n) => { t = t.replace(new RegExp(`class="${n}"`, "g"), `class="${P}${n}"`); });
      const holder = document.createElement("div");
      holder.innerHTML = t.trim();
      const svg = holder.querySelector("svg");
      if (!svg) return;
      svg.classList.add("navbar-logo", `${P}svg`);
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", imgs[0].getAttribute("alt") || "Logo");
      imgs[0].replaceWith(svg);
      imgs.slice(1).forEach((i) => i.remove());

      const anims = () => svg.getAnimations ? svg.getAnimations({ subtree: true }) : [];
      let raf = 0, playing = true, rate = 1;
      // Ease the CSS drift to a stop (or back up to speed), then pause/unpause the SMIL liquid with it
      const ramp = (to, ms) => {
        cancelAnimationFrame(raf);
        if (to > 0) { if (svg.unpauseAnimations) svg.unpauseAnimations(); anims().forEach((a) => a.play()); }
        const from = rate, t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / ms);
          rate = from + (to - from) * (1 - Math.pow(1 - k, 3));
          anims().forEach((a) => { a.playbackRate = Math.max(rate, 0.0001); });
          if (k < 1) { raf = requestAnimationFrame(step); return; }
          if (to === 0) { anims().forEach((a) => a.pause()); if (svg.pauseAnimations) svg.pauseAnimations(); }
        };
        raf = requestAnimationFrame(step);
      };
      const stop = () => { if (playing) { playing = false; ramp(0, 900); } };
      const play = () => { if (!playing) { playing = true; ramp(1, 500); } };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        if (svg.pauseAnimations) svg.pauseAnimations();
        return;
      }
      let timer = setTimeout(stop, 5000);
      const brand = svg.closest("a") || svg;
      if (matchMedia("(hover: hover)").matches) {
        brand.addEventListener("mouseenter", () => { clearTimeout(timer); play(); });
        brand.addEventListener("mouseleave", () => { clearTimeout(timer); stop(); });
      }
    }).catch(() => { /* keep the <img> logo */ });
  }

  // Liquid glass refraction: near the rim of a glass panel the content behind it bends (it is pulled in and
  // stretched, like the edge of a lens) while the middle stays clear. Done with an SVG displacement map
  // fed to backdrop-filter, which only Chromium browsers (Chrome, Edge, Android) can do; Safari and
  // Firefox keep the plain frosted glass. One map per panel, drawn for its size and corner radius and
  // redrawn when the panel resizes or the theme changes.
  let redrawGlass = () => {};
  function initRefract() {
    const isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands &&
      navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
    if (!isChromium || matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
    document.documentElement.classList.add("lg-refract");
    const NS = "http://www.w3.org/2000/svg";
    const defs = document.createElementNS(NS, "svg");
    defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true");
    defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    document.body.appendChild(defs);
    let uid = 0;
    // Displacement map: R/G = where to sample from (x/y), 128 = no shift. Inside the bezel the sample is
    // taken further in, so the edge shows magnified, stretched content; open sides (at the screen edge)
    // are pushed far out so they do not bend.
    const drawMap = (w, h, o) => {
      const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
      const far = 4000;
      const x0 = o.open.includes("left") ? -far : 0, x1 = o.open.includes("right") ? W + far : W;
      const y0 = o.open.includes("top") ? -far : 0, y1 = o.open.includes("bottom") ? H + far : H;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
      const r = Math.min(o.radius, hx, hy), B = o.bezel, S = o.shift;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy;
        const qx = Math.abs(px) - (hx - r), qy = Math.abs(py) - (hy - r);
        let nx, ny, sdf;
        if (qx > 0 && qy > 0) { const L = Math.hypot(qx, qy) || 1; sdf = L - r; nx = qx / L; ny = qy / L; }
        else if (qx > qy) { sdf = qx - r; nx = 1; ny = 0; }
        else { sdf = qy - r; nx = 0; ny = 1; }
        nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
        const dist = -sdf, i = (y * W + x) * 4;
        let ox = 0, oy = 0;
        if (dist < B && S > 0) { const t = 1 - Math.max(dist, 0) / B, m = S * t * t * (3 - 2 * t) * t; ox = -nx * m; oy = -ny * m; }
        d[i] = 128 + Math.round(127 * ox / (S || 1)); d[i + 1] = 128 + Math.round(127 * oy / (S || 1)); d[i + 2] = 128; d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return { url: cv.toDataURL(), W, H };
    };
    const panels = new Map();
    const apply = (el, o) => {
      let p = panels.get(el);
      if (!p) {
        const id = "lg-refract-" + (++uid);
        const f = document.createElementNS(NS, "filter");
        f.setAttribute("id", id); f.setAttribute("filterUnits", "userSpaceOnUse");
        f.setAttribute("primitiveUnits", "userSpaceOnUse"); f.setAttribute("color-interpolation-filters", "sRGB");
        f.innerHTML = '<feImage result="lgmap" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="lgmap" xChannelSelector="R" yChannelSelector="G"/>';
        defs.appendChild(f);
        p = { id, f, o, key: "" };
        panels.set(el, p);
        new ResizeObserver(() => draw(el)).observe(el);
      }
      draw(el);
    };
    const draw = redrawGlass = (el) => {
      const p = panels.get(el);
      if (!p || !el.isConnected || el.classList.contains("sx-moving")) return;   // the search card redraws once it is still
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      el.style.removeProperty("backdrop-filter");
      const cs = getComputedStyle(el);
      const base = cs.backdropFilter;
      if (el.id === "quarto-header" && (!base || base === "none")) { p.key = ""; return; }   // clear header (About on phones)
      // the bend can be tuned from CSS: --lg-shift (px the edge content is pulled in) and --lg-bezel (rim width)
      const num = (v, d) => { const n = parseFloat(cs.getPropertyValue(v)); return isFinite(n) ? n : d; };
      const o = Object.assign({}, p.o, { shift: num("--lg-shift", p.o.shift), bezel: num("--lg-bezel", p.o.bezel) });
      const key = w + "x" + h + "|" + base + "|" + o.shift + "|" + o.bezel;
      if (key !== p.key) {
        p.key = key;
        const m = drawMap(w, h, o);
        const [img, disp] = p.f.children;
        p.f.setAttribute("x", 0); p.f.setAttribute("y", 0); p.f.setAttribute("width", m.W); p.f.setAttribute("height", m.H);
        img.setAttribute("href", m.url); img.setAttribute("x", 0); img.setAttribute("y", 0);
        img.setAttribute("width", m.W); img.setAttribute("height", m.H);
        disp.setAttribute("scale", 2 * o.shift);
        p.base = base;
      }
      el.style.setProperty("backdrop-filter", `url(#${p.id}) ${p.base && p.base !== "none" ? p.base : ""}`, "important");
    };
    const redrawAll = () => panels.forEach((p, el) => { p.key = ""; draw(el); });
    new MutationObserver(redrawAll).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    const header = document.getElementById("quarto-header");
    if (header) apply(header, { radius: 0, bezel: 28, shift: 16, open: ["top", "left", "right"] });
    const btt = document.querySelector(".back-to-top");
    if (btt) apply(btt, { radius: 999, bezel: 18, shift: 12, open: [] });
    document.querySelectorAll(".pl-lens").forEach((el) => apply(el, { radius: 15, bezel: 9, shift: 7, open: [] }));
    const sheet = document.querySelector("body > #navbarCollapse");
    if (sheet && matchMedia("(max-width: 991.98px)").matches) apply(sheet, { radius: 24, bezel: 26, shift: 20, open: ["left"] });
    // The search card is created when the search opens
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1 || !n.classList.contains("aa-DetachedOverlay")) continue;
        const card = n.querySelector(".aa-DetachedContainer");
        if (card) { panels.delete(card); apply(card, { radius: 32, bezel: 26, shift: 20, open: [] }); }
      }
    }).observe(document.body, { childList: true });
  }

  // Back to top: round button bottom-right, shown once the reader has scrolled past one screen
  function initBackToTop() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "Back to top");
    btn.title = "Back to top";
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
    btn.addEventListener("click", () => {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    document.body.appendChild(btn);
    // Articles (phones): the arrow itself is the reading progress. It starts as a clear arrow with a
    // thin outline and fills with colour from the bottom up until it is solid at the end of the post.
    const fillRect = document.body.classList.contains("post-page") ? (() => {
      const A = "M12 4 17 9H13.6V20H10.4V9H7Z";
      btn.insertAdjacentHTML("beforeend",
        '<svg class="read-arrow" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' +
        '<defs><clipPath id="read-arrow-clip"><rect x="0" y="20" width="24" height="24"/></clipPath></defs>' +
        '<path class="read-arrow-fill" d="' + A + '" clip-path="url(#read-arrow-clip)"/>' +
        '<path class="read-arrow-line" d="' + A + '"/></svg>');
      btn.classList.add("has-read-arrow");
      return btn.querySelector("#read-arrow-clip rect");
    })() : null;
    let ticking = false;
    const update = () => {
      btn.classList.toggle("is-visible", window.scrollY > window.innerHeight);
      if (fillRect) {
        const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0;
        fillRect.setAttribute("y", String(20 - 16 * p));   // arrow spans y 4 to 20
      }
      ticking = false;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  // Tap a figure to view it large on a frosted-glass backdrop (pinch to zoom on phones; tap, X or Esc to close)
  function initLightbox() {
    const imgs = [...document.querySelectorAll("main.content figure img, main.content .quarto-figure img")].filter((i) => !i.closest("a"));
    if (!imgs.length) return;
    const box = document.createElement("div");
    box.className = "lightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.hidden = true;
    box.innerHTML = '<button class="lightbox-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><figure class="lightbox-figure"><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(box);
    const big = box.querySelector("img"), cap = box.querySelector("figcaption");
    let last = null;
    const close = () => { box.classList.remove("is-open"); setTimeout(() => { box.hidden = true; }, 220); document.documentElement.classList.remove("lightbox-lock"); last && last.focus({ preventScroll: true }); };
    const open = (img) => {
      last = img; big.src = img.currentSrc || img.src; big.alt = img.alt || "";
      const fc = img.closest("figure")?.querySelector("figcaption");
      cap.textContent = fc ? fc.textContent.trim() : ""; cap.hidden = !cap.textContent;
      box.hidden = false; document.documentElement.classList.add("lightbox-lock");
      requestAnimationFrame(() => box.classList.add("is-open"));
      box.querySelector(".lightbox-close").focus({ preventScroll: true });
    };
    imgs.forEach((img) => {
      img.classList.add("zoomable"); img.tabIndex = 0; img.setAttribute("role", "button");
      img.setAttribute("aria-label", "View larger" + (img.alt ? ": " + img.alt : ""));
      img.addEventListener("click", () => open(img));
      img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(img); } });
    });
    box.addEventListener("click", (e) => { if (e.target === box || e.target.closest(".lightbox-close") || e.target === big) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) close(); });
  }

  // Desktop "On this page": a glass pill slides to the section being read
  function initTocGlass() {
    const list = document.querySelector("#TOC > ul");
    if (!list) return;
    const pill = document.createElement("span");
    pill.className = "toc-glass"; pill.setAttribute("aria-hidden", "true");
    list.prepend(pill);
    const place = () => {
      const a = list.querySelector("a.nav-link.active");
      if (!a || !a.offsetParent) { pill.style.opacity = "0"; return; }
      const lr = list.getBoundingClientRect(), r = a.getBoundingClientRect();
      pill.style.opacity = "1";
      pill.style.transform = `translateY(${r.top - lr.top}px)`;
      pill.style.height = `${r.height}px`;
    };
    new MutationObserver(place).observe(list, { attributes: true, subtree: true, attributeFilter: ["class"] });
    window.addEventListener("resize", place);
    place();
  }

  // A pill that keeps its centre under the mouse, changing width on the way from one label to the next, and
  // glides back to the current label (or fades, where none is current) on leaving. Computers only.
  // home(): index of the current label, or -1; draw(at): put the pill at { c: centre, w, y, h }, or hide it (null)
  function mousePill(list, items, home, draw) {
    const wide = matchMedia("(min-width: 992px)"), still = matchMedia("(prefers-reduced-motion: reduce)");
    let spots = [], row = [], goal = null, at = null, from = null, t0 = 0, dur = 0, raf = 0, mouse = false, held = null;
    const measure = () => { spots = items.map((a) => {
      const l = list.getBoundingClientRect(), r = a.getBoundingClientRect();
      return { c: r.left - l.left - list.clientLeft + list.scrollLeft + r.width / 2, w: r.width, y: r.top - l.top - list.clientTop, h: r.height };
    }); };
    const mix = (a, b, k) => ({ c: a.c + (b.c - a.c) * k, w: a.w + (b.w - a.w) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k });
    // Where the pill belongs for a mouse position; the labels may stand in more than one row
    const under = (e) => {
      const hit = items.indexOf(e.target.closest("a, button"));
      if (still.matches) return hit >= 0 ? spots[hit] : goal || spots[0];
      const l = list.getBoundingClientRect(), x = e.clientX - l.left - list.clientLeft + list.scrollLeft, y = e.clientY - l.top - list.clientTop;
      const near = spots.reduce((m, s) => (Math.abs(s.y + s.h / 2 - y) < Math.abs(m.y + m.h / 2 - y) ? s : m));
      row = spots.filter((s) => Math.abs(s.y - near.y) < 4);
      const n = row.length - 1;
      if (x <= row[0].c) return row[0];
      if (x >= row[n].c) return row[n];
      const i = row.findIndex((s, k) => x < row[k + 1].c), a = row[i], b = row[i + 1];
      return Object.assign(mix(a, b, (x - a.c) / (b.c - a.c)), { c: x });
    };
    const light = (on) => items.forEach((a, i) => a.classList.toggle("on", i === on));
    // The distance to the goal melts away over dur; after that the pill sits exactly on it
    const step = () => {
      raf = 0;
      if (!goal) return;
      const p = dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
      at = from ? mix(goal, from, Math.pow(1 - p, 3)) : Object.assign({}, goal);
      draw(at);
      const far = (s) => Math.abs(s.c - at.c) + 4 * Math.abs(s.y - at.y);
      light(spots.reduce((m, s, i) => (far(s) < far(spots[m]) ? i : m), 0));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    const glide = (to, ms) => {
      goal = to; from = at; t0 = performance.now(); dur = still.matches || !at ? 0 : ms;
      if (raf) cancelAnimationFrame(raf);
      step();
    };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; goal = at = null; light(-1); };
    const rest = (ms) => { const i = home(); if (i >= 0) glide(spots[i], ms); else { stop(); draw(null); } };
    list.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !wide.matches) return;
      if (held) {                                                               // just clicked: stay on the label until the mouse really moves
        if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
        held = null; glide(under(e), 260); return;
      }
      if (!mouse) { mouse = true; measure(); if (!at && home() >= 0) at = spots[home()]; glide(under(e), 260); return; }
      const to = under(e);
      if (goal && Math.abs(to.y - goal.y) > 4) { glide(to, 260); return; }       // over to another row
      goal = to;
      if (!raf) step();
    }, { passive: true });
    list.addEventListener("pointerleave", () => { if (mouse) { mouse = false; held = null; rest(380); } });
    items.forEach((a, i) => {
      a.addEventListener("focus", () => { if (wide.matches && !mouse && a.matches(":focus-visible")) { measure(); glide(spots[i], 260); } });
      a.addEventListener("blur", () => { if (wide.matches && !mouse && goal) rest(380); });
    });
    const place = () => { if (wide.matches && !mouse) { measure(); at = null; rest(0); } };
    return {
      place,
      busy: () => mouse,
      press: (i, e) => { held = { x: e.clientX, y: e.clientY }; glide(spots[i], 240); },
      stop,
      reset: () => { mouse = false; held = null; place(); }
    };
  }

  // A plain click or tap on a link in the menu (not the keyboard, a new tab or a script), with motion welcome
  const plainClick = (e) => e.isTrusted && e.detail > 0 && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    && !e.defaultPrevented && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const leaveAfter = (e, a, ms) => { e.preventDefault(); setTimeout(() => { location.href = a.href; }, ms); };

  // Phone menu: the line under the finger takes the glass and sinks (is-down); a tap springs it back, then the page changes
  function initDrawerTap() {
    const panel = document.getElementById("navbarCollapse"), list = panel && panel.querySelector(".navbar-nav.me-auto");
    if (!list) return;
    const links = [...list.querySelectorAll(".nav-link")];
    const reset = () => { list.classList.remove("is-leaving"); links.forEach((l) => l.classList.remove("is-to")); };
    // One motion from touch to page: the line sinks, and the tap turns that same movement round into a single soft bounce.
    // Lifting the finger alone changes nothing yet: the click follows a few frames later, and must find the line as it was.
    const spring = (a) => {
      const s = parseFloat(getComputedStyle(a).scale) || 1, low = Math.min(s, .955);
      a.animate([{ scale: s, easing: "ease-out" }, { scale: low, offset: s - low > .004 ? .2 : .01, easing: "cubic-bezier(.3,2.1,.5,1)" }, { scale: 1 }], { duration: 330 });
    };
    panel.querySelectorAll(".navbar-nav .nav-link").forEach((a) => {
      let t = 0;
      const drop = () => { clearTimeout(t); a.classList.remove("is-down"); };
      a.addEventListener("pointerdown", (e) => { if (e.button === 0 && !list.classList.contains("is-leaving")) { clearTimeout(t); a.classList.add("is-down"); } });
      a.addEventListener("pointercancel", drop);                                  // a scroll or a swipe
      a.addEventListener("pointerup", () => { t = setTimeout(drop, 160); });        // no click came
      a.addEventListener("click", (e) => {
        if (panel.parentElement !== document.body || !plainClick(e)) { drop(); return; }
        if (list.classList.contains("is-leaving")) { e.preventDefault(); return; }  // already on the way
        spring(a);
        if (!links.includes(a) || a.classList.contains("active")) { drop(); return; }
        list.classList.add("is-leaving"); a.classList.add("is-to"); drop();
        leaveAfter(e, a, 230);
      });
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) reset(); });
  }

  // Header menu on computers
  function initNavPill() {
    const list = document.querySelector("#quarto-header .navbar-nav.me-auto");
    const links = list ? [...list.querySelectorAll(".nav-link")] : [];
    if (links.length < 2) return;
    const pill = document.createElement("li");
    pill.className = "nav-pill"; pill.setAttribute("aria-hidden", "true"); pill.setAttribute("role", "presentation");
    list.prepend(pill); list.classList.add("has-pill");
    const m = mousePill(list, links, () => links.findIndex((a) => a.classList.contains("active")), (at) => {
      pill.style.opacity = at ? "1" : "0";
      if (at) { pill.style.width = `${at.w}px`; pill.style.translate = `${at.c - at.w / 2}px`; }
    });
    // A click: the pill, squeezed while the button is down, springs back around the label before the page changes
    links.forEach((a, i) => a.addEventListener("click", (e) => { if (m.busy() && plainClick(e)) { m.press(i, e); leaveAfter(e, a, 170); } }));
    new ResizeObserver(m.place).observe(list);
    window.addEventListener("pageshow", (e) => { if (e.persisted) m.reset(); });
    m.place();
  }

  // Code blocks: a language label beside the (glass) copy button
  function initCodeLabels() {
    const names = { python: "Python", r: "R", sql: "SQL", bash: "Bash", sh: "Shell", yaml: "YAML", json: "JSON", javascript: "JavaScript", js: "JavaScript", html: "HTML", css: "CSS", markdown: "Markdown", julia: "Julia" };
    document.querySelectorAll(".code-copy-outer-scaffold").forEach((wrap) => {
      const pre = wrap.querySelector("pre.sourceCode");
      if (!pre || wrap.querySelector(".code-lang")) return;
      const lang = [...pre.classList].find((c) => !["sourceCode", "code-with-copy", "numberSource", "number-lines"].includes(c));
      if (!lang) return;
      const tag = document.createElement("span");
      tag.className = "code-lang"; tag.textContent = names[lang.toLowerCase()] || lang;
      wrap.appendChild(tag);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initLanguages();
    initHeroRise();
    initPageHeadRise();
    if (!("onpagereveal" in window) || !window.__vt || window.__vt.revealed) startBlurFade();
    else window.__vt.cb = startBlurFade;
    initTableScroll();
    drawCovers(document);
    initDrawer();
    initPlainCopy();
    initRelated();
    initTabs();
    initFolders();
    initProjectPaging();
    initPressButton();
    initArticle();
    initBackToTop();
    initLightbox();
    initTocGlass();
    initNavPill();
    initDrawerTap();
    initCodeLabels();
    initThemeToggle();
    initLogo();
    initRefract();
    keepPlace();
    document.documentElement.classList.remove("place-wait");
  });


  // Search: one piece of glass from the round button to the result card. The card is laid out at its real size and only
  // uncovered (clip-path), so nothing in it is ever stretched; a thin ring carries the border and the shadow along the moving
  // edge. The same move opens it, makes it taller or shorter as results change, and folds it back into the button.
  // Result rows come up one after another, rows that stay glide to their new place, and the highlight slides between rows.
  (function initSearchMotion() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canLinear = window.CSS && CSS.supports("transition-timing-function", "linear(0, 1)");
    // critically damped spring: quick start, long soft landing, no bounce
    const SPRING = canLinear
      ? "linear(" + Array.from({ length: 41 }, (_, i) => { const x = i / 40 * 8.5; return (i === 40 ? 1 : 1 - (1 + x) * Math.exp(-x)).toFixed(4); }).join(", ") + ")"
      : "cubic-bezier(.22, .7, .16, 1)";
    const RADIUS = 32;
    let from = null, st = null;                                                   // st: everything about the open card
    const grab = (e) => {
      const b = e.target.closest && e.target.closest(".aa-DetachedSearchButton");
      if (b) from = b.getBoundingClientRect();
    };
    document.addEventListener("pointerdown", grab, true);
    document.addEventListener("click", grab, true);
    const headerButton = () => document.querySelector("#quarto-header .aa-DetachedSearchButton");
    const rectOf = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; };

    // Every open starts with an empty search box (Quarto keeps the last query otherwise)
    const clearQuery = (overlay) => {
      const input = overlay.querySelector(".aa-Input");
      if (input && input.value) {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    const track = (an) => { st.anims.add(an); an.finished.then(() => { if (st && an.effect && an.effect.getTiming().fill === "none") st.anims.delete(an); }, () => {}); return an; };

    /* ---- the glass edge ---- */
    const still = () => {                                                         // the card is at rest: back to its plain styles
      const box = st.box;
      if (st.move) { st.move.forEach((an) => an.cancel()); st.move = null; }
      if (st.ring) { st.ring.remove(); st.ring = st.ghost = null; }
      box.classList.remove("sx-moving");
      ["height", "backdrop-filter"].forEach((k) => box.style.removeProperty(k));
      redrawGlass(box);
    };
    const spot = (q) => `translate(${q[0]}px, ${q[1]}px)`;
    // a and b: rectangles on screen, with corner radius rad; the card is moved so that its top right corner follows them
    const morph = (a, b, dur, opts = {}) => {
      const box = st.box;
      if (st.ghost) { const g = getComputedStyle(st.ghost.el); st.ghost.at = { transform: g.transform, opacity: g.opacity }; }         // a new target mid-way: carry on from here
      if (st.move) { st.move.forEach((an) => an.cancel()); st.move = null; }
      if (!st.ring) {
        const cs = getComputedStyle(box), ring = document.createElement("div");
        ring.className = "sx-ring"; ring.setAttribute("aria-hidden", "true");
        ring.style.borderColor = cs.borderTopColor; ring.style.boxShadow = cs.boxShadow;
        st.overlay.appendChild(ring); st.ring = ring;
      }
      box.classList.add("sx-moving");
      box.style.setProperty("height", Math.max(a.h, b.h, opts.keep || 0) + "px", "important");
      const c = st.home, H = box.offsetHeight;
      const clip = (v) => ({ transform: `translate(${v.l + v.w - c.l - c.w}px, ${v.t - c.t}px)`,
        clipPath: `inset(0px 0px ${Math.max(0, H - v.h)}px ${Math.max(0, c.w - v.w)}px round ${v.r}px)` });
      const edge = (v) => ({ transform: `translate(${v.l}px, ${v.t}px)`, width: v.w + "px", height: v.h + "px", borderRadius: v.r + "px" });
      const time = { duration: dur, easing: opts.easing || SPRING, fill: "both", delay: opts.delay || 0 };
      st.move = [box.animate([clip(a), clip(b)], time), st.ring.animate([edge(a), edge(b)], time)];
      if (opts.icon) {                                                            // the magnifier rides along the left end
        if (st.ghost) st.ghost.el.remove();
        const g = opts.icon.cloneNode(true), size = opts.icon.getBoundingClientRect();
        g.removeAttribute("id"); g.setAttribute("class", "sx-icon"); st.ring.appendChild(g);
        g.style.width = size.width + "px"; g.style.height = size.height + "px"; g.style.color = getComputedStyle(opts.icon).color;
        const dim = +getComputedStyle(opts.icon).opacity || 1, inField = st.closing;   // strong in the button, softer in the search field
        st.ghost = { el: g, icon: opts.icon, at: { transform: spot(opts.iconAt[0]), opacity: inField ? dim : 1 }, to: { transform: spot(opts.iconAt[1]), opacity: inField ? 1 : dim } };
      }
      if (st.ghost) {
        const { el, icon, at, to } = st.ghost;
        st.move.push(el.animate([at, to], time), icon.animate([{ opacity: 0 }, { opacity: 0 }], time));
      }
      const own = st.move;
      own[0].onfinish = () => { if (st && st.move === own) { if (opts.done) opts.done(); else still(); } };
    };
    const shown = () => st.ring ? Object.assign(rectOf(st.ring), { r: parseFloat(getComputedStyle(st.ring).borderTopLeftRadius) || RADIUS })
      : { l: st.home.l, t: st.home.t, w: st.home.w, h: st.h, r: RADIUS };
    // where the magnifier sits inside the ring (1 px border): in the middle of the button, or in the search field
    const iconSpots = (icon, btn) => {
      const i = icon.getBoundingClientRect(), b = st.box.getBoundingClientRect();
      return [[(btn.w - i.width) / 2 - 1, (btn.h - i.height) / 2 - 1], [i.left - b.left - 1, i.top - b.top - 1]];
    };

    /* ---- rows ---- */
    const rowsOf = () => [...st.box.querySelectorAll(".aa-SourceHeader, .aa-Item")];
    const keyOf = (row, seen) => {
      const a = row.querySelector("a[href]");
      let k = a ? a.getAttribute("href").replace(/\?q=[^#]*/, "") : row.classList.contains("aa-SourceHeader") ? "head" : "more";
      if (k === "more") k = seen.last + "|more"; else if (k !== "head") seen.last = k;
      return k;
    };
    const phone = () => matchMedia("(max-width: 991.98px)").matches;
    const updateRows = () => {
      const rows = rowsOf(), seen = { last: "" }, now = new Map(), before = st.rows, view = st.h + 40, wasEmpty = !before.size;
      const scroller = st.box.querySelector(".aa-PanelLayout");
      if (!scroller) { st.rows = now; return false; }
      const top0 = scroller.getBoundingClientRect().top - scroller.scrollTop;
      rows.forEach((row) => {                                                     // measure first, with running moves taken out
        const k = keyOf(row, seen), run = st.running.get(row);
        if (run && run.key !== k) { run.an.cancel(); st.running.delete(row); }
      });
      seen.last = "";
      const m = rows.map((row) => { const k = keyOf(row, seen); let y = 0; for (let e = row; e && e !== scroller; e = e.offsetParent) y += e.offsetTop; return { row, k, y }; });
      const same = m.length === before.size && m.every((x) => before.get(x.k) === x.y);
      m.forEach((x) => now.set(x.k, x.y));
      st.rows = now;
      if (same) return false;
      let n = 0;
      m.forEach(({ row, k, y }) => {
        if (y - scroller.scrollTop > innerHeight) return;                         // out of sight
        const old = before.get(k);
        if (old === undefined || wasEmpty || Math.abs(old - y) > 60) {             // new, or too far away to glide past the others
          const blur = phone() ? {} : { filter: "blur(5px)" }, clear = phone() ? {} : { filter: "blur(0px)" };
          const an = track(row.animate([Object.assign({ opacity: 0, transform: "translateY(16px)" }, blur), Object.assign({ opacity: 1, transform: "none" }, clear)],
            { duration: 520, delay: 40 + Math.min(n++, 9) * 38, easing: SPRING, fill: "backwards" }));
          st.running.set(row, { an, key: k });
        } else if (Math.abs(old - y) > 1) {
          track(row.animate([{ transform: `translateY(${old - y}px)` }, { transform: "none" }], { duration: 480, easing: SPRING, composite: "accumulate" }));
        }
      });
      return true;
    };

    /* ---- the highlight that slides between rows ---- */
    const movePill = (jump, row) => {
      const scroller = st.box.querySelector(".aa-PanelLayout"), item = (row || st.box).querySelector(row ? ".search-item" : '.aa-Item[aria-selected="true"] .search-item');
      let pill = st.pill;
      if (!scroller || !item) { if (pill) pill.style.opacity = "0"; st.pillAt = null; return; }
      if (!pill) { pill = st.pill = document.createElement("div"); pill.className = "sx-pill"; pill.setAttribute("aria-hidden", "true"); }
      if (pill.parentNode !== scroller) { scroller.appendChild(pill); st.box.classList.add("sx-has-pill"); jump = true; }
      let x = 0, y = 0;
      for (let e = item; e && e !== scroller; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      const to = { transform: `translate(${x}px, ${y}px)`, height: item.offsetHeight + "px" };
      const old = st.pillAt, cs = getComputedStyle(pill);
      const now = old ? { transform: cs.transform, height: cs.height } : null;
      if (old && old.y === y && old.h === item.offsetHeight && !jump) return;
      pill.getAnimations().forEach((an) => an.cancel());
      pill.style.opacity = "1"; pill.style.width = item.offsetWidth + "px"; pill.style.height = to.height; pill.style.transform = to.transform;
      st.pillAt = { y, h: item.offsetHeight };
      if (!now) pill.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160, easing: "ease-out", fill: "backwards" });
      else pill.animate([now, to], performance.now() - st.mouse < 250
        ? { duration: 130, easing: "cubic-bezier(.1, .8, .3, 1)" }                // under the mouse: stays with the pointer, moves off at full speed
        : { duration: 300, easing: "cubic-bezier(.2, .75, .2, 1)" });             // arrow keys: a visible glide
    };

    // Results changed: measured and set up before the browser paints, so nothing jumps first
    const changed = (muts) => {
      if (!st || st.closing) return;
      if (muts.every((m) => m.type === "attributes")) { movePill(false); return; }
      if (muts.every((m) => m.type !== "attributes" && (m.target === st.pill || [...m.addedNodes, ...m.removedNodes].every((n) => n === st.pill) && m.addedNodes.length + m.removedNodes.length > 0))) return;
      const box = st.box, a = shown();
      const held = box.style.getPropertyValue("height");
      box.style.removeProperty("height");
      const h = box.offsetHeight;
      if (held) box.style.setProperty("height", held, "important");
      const first = st.h;
      st.h = h;
      updateRows();
      movePill(false);
      if (Math.abs(h - first) < 1) return;
      const b = { l: st.home.l, t: st.home.t, w: st.home.w, h, r: RADIUS };
      morph(a, b, st.opening && performance.now() < st.opening ? 620 : 560);
    };

    const cleanup = () => {                                                       // Quarto puts the same card back on the next search: leave nothing on it
      if (!st) return;
      const s0 = st;
      s0.watch.disconnect(); s0.box.removeEventListener("pointermove", s0.follow);
      still();
      s0.anims.forEach((an) => an.cancel());
      if (s0.pill) s0.pill.remove();
      s0.box.classList.remove("sx-has-pill");
      st = null;
    };

    const open = (overlay) => {
      cleanup();
      clearQuery(overlay);
      const box = overlay.querySelector(".aa-DetachedContainer");
      if (reduce || !box) return;
      const c = rectOf(box);
      if (!c.w) return;
      st = { overlay, box, home: c, h: c.h, ring: null, ghost: null, move: null, pill: null, pillAt: null, mouse: -1e9, rows: new Map(), running: new WeakMap(), anims: new Set(), closing: false };
      st.watch = new MutationObserver(changed);
      const mine = st;                                                            // the highlight goes straight to the row under the mouse
      box.addEventListener("pointermove", mine.follow = (e) => {
        if (st !== mine || e.pointerType !== "mouse" || st.closing) return;
        const row = e.target.closest(".aa-Item");
        if (row) { st.mouse = performance.now(); if (st.pill) movePill(false, row); }
      }, { passive: true });
      st.watch.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
      const hb = headerButton(), btn = from ? { l: from.left, t: from.top, w: from.width, h: from.height } : hb ? rectOf(hb) : null;
      from = null;
      track(overlay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out", pseudoElement: "::before" }));
      if (!btn || !btn.w || btn.t + btn.h < 0) {                                  // opened from the keyboard with the header out of sight
        track(box.animate([{ opacity: 0, transform: "translateY(-14px)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: SPRING }));
        return;
      }
      if (hb) st.hide = track(hb.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" }));
      st.opening = performance.now() + 620;
      const icon = box.querySelector(".aa-SubmitIcon"), spots = icon && iconSpots(icon, btn);
      morph(Object.assign(btn, { r: btn.h / 2 }), Object.assign({}, c, { r: RADIUS }), 620, icon ? { icon, iconAt: spots } : {});
      const form = box.querySelector(".aa-DetachedFormContainer");
      if (form) track(form.animate([{ opacity: 0 }, { opacity: 0, offset: .16 }, { opacity: 1, offset: .6 }, { opacity: 1 }], { duration: 620, easing: "linear" }));
    };
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.removedNodes) if (st && n === st.overlay) cleanup();
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains("aa-DetachedOverlay")) requestAnimationFrame(() => open(n));
      }
    }).observe(document.body, { childList: true });

    // Closing (Cancel, Esc or a tap outside): the content fades, the glass folds back into the button, then the search closes for real
    let passThrough = false;
    const collapse = () => {
      const overlay = document.querySelector(".aa-DetachedOverlay");
      const cancel = overlay && overlay.querySelector(".aa-DetachedCancelButton");
      if (reduce || !cancel || !st || st.overlay !== overlay) return false;
      if (st.closing) return true;
      st.closing = true;
      const finish = () => { passThrough = true; cancel.click(); passThrough = false; cleanup(); };
      const { box } = st, hb = headerButton(), btn = hb && rectOf(hb);
      const D = 480;
      [...box.children].forEach((el) => track(el.animate([{ opacity: 0 }], { duration: 170, easing: "ease-out", fill: "forwards" })));
      track(overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 80, easing: "ease-in-out", fill: "both", pseudoElement: "::before" }));
      if (btn && btn.w && btn.t + btn.h > 0) {
        const icon = box.querySelector(".aa-SubmitIcon"), spots = icon && iconSpots(icon, btn).reverse();
        morph(shown(), Object.assign(btn, { r: btn.h / 2 }), D, Object.assign({ delay: 60, keep: box.offsetHeight, done: finish }, icon ? { icon, iconAt: spots } : {}));
      } else {
        track(box.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-14px)" }], { duration: 260, easing: "ease-in", fill: "forwards" })).onfinish = finish;
      }
      return true;
    };
    const intercept = (e) => { if (!passThrough && collapse()) { e.preventDefault(); e.stopImmediatePropagation(); } };
    document.addEventListener("click", (e) => {
      if (passThrough || !document.body.classList.contains("aa-Detached")) return;
      if (e.target.closest(".aa-DetachedCancelButton") || e.target.classList.contains("aa-DetachedOverlay")) intercept(e);
    }, true);
    ["mousedown", "pointerdown", "touchstart"].forEach((t) => document.addEventListener(t, (e) => {
      if (!passThrough && document.body.classList.contains("aa-Detached") && e.target.classList && e.target.classList.contains("aa-DetachedOverlay")) intercept(e);
    }, { capture: true, passive: false }));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.body.classList.contains("aa-Detached")) intercept(e);
    }, true);
  })();
})();
