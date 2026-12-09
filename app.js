(() => {
  const { items, featured } = window.PORTFOLIO_WORKS;
  const byId = Object.fromEntries(items.map((w) => [w.id, w]));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------------
     Menu: hamburger ⇄ ×, drawer slides in from the right
     ------------------------------------------------------------------ */
  const menuBtn = document.getElementById("menuBtn");
  const drawer = document.getElementById("drawer");
  const backdrop = document.getElementById("drawerBackdrop");
  let menuOpen = false;

  function setMenu(open, { restoreFocus = true } = {}) {
    if (open === menuOpen) return;
    menuOpen = open;
    drawer.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    document.body.classList.toggle("nav-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
    drawer.setAttribute("aria-hidden", String(!open));
    if (open) {
      drawer.removeAttribute("inert");
      const first = drawer.querySelector("a");
      if (first) first.focus({ preventScroll: true });
    } else {
      drawer.setAttribute("inert", "");
      if (restoreFocus) menuBtn.focus({ preventScroll: true });
    }
  }

  menuBtn.addEventListener("click", () => setMenu(!menuOpen));
  backdrop.addEventListener("click", () => setMenu(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOpen) setMenu(false);
    // keep Tab cycling inside the open drawer (+ the × button)
    if (e.key === "Tab" && menuOpen) {
      const ring = [menuBtn, ...drawer.querySelectorAll("a")];
      const i = ring.indexOf(document.activeElement);
      const next = e.shiftKey
        ? (i <= 0 ? ring.length - 1 : i - 1)
        : (i === -1 || i === ring.length - 1 ? 0 : i + 1);
      e.preventDefault();
      ring[next].focus({ preventScroll: true });
    }
  });

  /* ------------------------------------------------------------------
     Anchor navigation: smooth scroll with offset, mark current section
     ------------------------------------------------------------------ */
  const navLinks = [...drawer.querySelectorAll('a[href^="#"]')];
  const TOPBAR_OFFSET = 64;
  const anchorLinks = [...document.querySelectorAll('a[href^="#"]')];

  function targetFor(hash) {
    const el = document.querySelector(hash);
    if (!el) return null;
    // section anchors land on the red "// SECTION" bar just above them
    const prev = el.previousElementSibling;
    if (prev && prev.classList.contains("section-bar")) return prev;
    return el;
  }

  anchorLinks.forEach((a) => {
    a.addEventListener("click", (e) => {
      const hash = a.getAttribute("href");
      if (!hash || hash.length < 2) return;
      const target = targetFor(hash);
      if (!target) return;
      e.preventDefault();
      if (menuOpen) setMenu(false, { restoreFocus: false });
      // land the section bar just below the fixed top bar
      const offset = hash === "#hero" ? 0 : TOPBAR_OFFSET;
      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - offset
      );
      window.scrollTo({
        top,
        behavior: reduceMotion.matches ? "auto" : "smooth",
      });
      history.replaceState(null, "", hash);
    });
  });

  // current section indicator in the drawer
  const sections = ["hero", "douyin", "xhs", "grok", "about"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    const visible = new Map();
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => visible.set(en.target.id, en.intersectionRatio));
        let best = null;
        let bestRatio = 0;
        sections.forEach((s) => {
          const r = visible.get(s.id) || 0;
          if (r > bestRatio) {
            bestRatio = r;
            best = s.id;
          }
        });
        navLinks.forEach((a) => {
          const on = a.getAttribute("href") === "#" + best;
          if (on) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      },
      { threshold: [0, 0.15, 0.3, 0.5, 0.75, 1], rootMargin: "-20% 0px -40% 0px" }
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* ------------------------------------------------------------------
     Cards
     ------------------------------------------------------------------ */
  const KIND = { video: "视频", carousel: "图文" };

  function cardHTML(work, tilt = false) {
    if (tilt) {
      return `<button class="tilt-card" data-id="${work.id}" type="button" aria-label="打开：${work.title}">
        <span class="tag">${work.platform}</span>
        <img src="${work.cover}" alt="" loading="lazy" />
        <span class="cap">${work.title}</span>
      </button>`;
    }
    return `<button class="work-card" data-id="${work.id}" type="button" aria-label="打开：${work.title}">
      <div class="thumb"><img src="${work.cover}" alt="" loading="lazy" /></div>
      <div class="body">
        <div class="platform">${[work.platform, KIND[work.type]].filter(Boolean).join(" · ")}</div>
        <h3>${work.title}</h3>
        <div class="date">${work.date}</div>
      </div>
    </button>`;
  }

  const hero = document.getElementById("heroCards");
  hero.innerHTML = featured.map((id) => cardHTML(byId[id], true)).join("");

  const xhs = items.filter((w) => w.platform === "小红书");
  const grok = items.filter((w) => w.platform === "Grok");
  const douyin = items.filter((w) => w.platform === "抖音");

  document.getElementById("xhsGrid").innerHTML = xhs.map((w) => cardHTML(w)).join("");
  document.getElementById("grokGrid").innerHTML = grok.map((w) => cardHTML(w)).join("");
  document.getElementById("douyinGrid").innerHTML = douyin.map((w) => cardHTML(w)).join("");

  /* ------------------------------------------------------------------
     Player dialog with prev / next (buttons, ← → keys, swipe on touch)
     ------------------------------------------------------------------ */
  const player = document.getElementById("player");
  const playerBody = player.querySelector(".player-body");
  const playerVideo = document.getElementById("playerVideo");
  const playerGallery = document.getElementById("playerGallery");
  const playerTitle = document.getElementById("playerTitle");
  const playerSub = document.getElementById("playerSub");
  const playerLink = document.getElementById("playerLink");
  const playerPrev = document.getElementById("playerPrev");
  const playerNext = document.getElementById("playerNext");
  const playerCount = document.getElementById("playerCount");

  // navigation order = page order: 抖音 → 小红书 → Grok
  const order = [...douyin, ...xhs, ...grok];
  let currentIndex = -1;
  let lastTrigger = null;

  function renderWork(work) {
    playerTitle.textContent = work.title;
    playerSub.textContent = [work.platform, KIND[work.type], work.date]
      .filter(Boolean)
      .join(" · ");
    if (work.url) {
      playerLink.href = work.url;
      playerLink.hidden = false;
    } else {
      playerLink.hidden = true;
      playerLink.removeAttribute("href");
    }
    if (work.video) {
      playerGallery.hidden = true;
      playerGallery.innerHTML = "";
      playerVideo.hidden = false;
      playerVideo.poster = work.cover || "";
      playerVideo.src = work.video;
      playerVideo.play().catch(() => {});
    } else {
      playerVideo.pause();
      playerVideo.removeAttribute("src");
      playerVideo.hidden = true;
      playerGallery.hidden = false;
      playerGallery.innerHTML = `<img class="player-cover" src="${work.cover}" alt="${work.title}" />`;
    }
    playerCount.textContent = `${currentIndex + 1} / ${order.length}`;
  }

  function openWork(work, trigger) {
    currentIndex = order.findIndex((w) => w.id === work.id);
    lastTrigger = trigger || null;
    renderWork(work);
    if (!player.open) player.showModal();
  }

  function step(delta) {
    if (!player.open || order.length < 2) return;
    currentIndex = (currentIndex + delta + order.length) % order.length;
    playerVideo.pause();
    renderWork(order[currentIndex]);
    if (!reduceMotion.matches) {
      playerBody.classList.remove("is-swapping");
      void playerBody.offsetWidth; // restart the swap animation
      playerBody.classList.add("is-swapping");
    }
  }

  playerPrev.addEventListener("click", () => step(-1));
  playerNext.addEventListener("click", () => step(1));

  player.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    // leave arrows to the video's own controls (seek) when it has focus
    if (e.target === playerVideo) return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  });

  // click on the backdrop closes
  player.addEventListener("click", (e) => {
    if (e.target === player) player.close();
  });

  player.addEventListener("close", () => {
    playerVideo.pause();
    playerVideo.removeAttribute("src");
    playerBody.classList.remove("is-swapping");
    if (lastTrigger && document.contains(lastTrigger)) {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  });

  // horizontal swipe on touch devices
  let swipe = null;
  playerBody.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch") return;
      if (e.target.closest("video, a, button")) return;
      swipe = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    },
    { passive: true }
  );
  playerBody.addEventListener(
    "pointerup",
    (e) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      const dt = Math.max(1, Date.now() - swipe.t);
      swipe = null;
      const velocity = Math.abs(dx) / dt;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) return; // vertical scroll intent
      if (Math.abs(dx) > 60 || (Math.abs(dx) > 24 && velocity > 0.11)) {
        step(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  document.body.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-id]");
    if (!btn) return;
    const work = byId[btn.dataset.id];
    if (work) openWork(work, btn);
  });

  /* ------------------------------------------------------------------
     Scroll reveal (once per element, staggered within a group)
     ------------------------------------------------------------------ */
  const revealTargets = [];
  document.querySelectorAll(".section-bar").forEach((el) => revealTargets.push(el));
  document.querySelectorAll(".works-intro, .about h2, .about p, .about-list").forEach((el) =>
    revealTargets.push(el)
  );
  document.querySelectorAll(".card-grid, .card-row-3d").forEach((group) => {
    [...group.children].forEach((card, i) => {
      // non-uniform stagger, capped so long grids never feel slow
      const delay = Math.min(i, 7) * 45 + (i > 3 ? 10 : 0);
      card.style.setProperty("--reveal-delay", `${delay}ms`);
      revealTargets.push(card);
    });
  });

  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    revealTargets.forEach((el) => el.classList.add("reveal"));
    document.documentElement.classList.add("js");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target;
          el.classList.add("is-in");
          io.unobserve(el);
          // drop the reveal classes after it finishes so hover transitions are untouched
          const done = () => {
            el.classList.remove("reveal", "is-in");
            el.style.removeProperty("--reveal-delay");
          };
          el.addEventListener("transitionend", done, { once: true });
          setTimeout(done, 1400);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );
    revealTargets.forEach((el) => io.observe(el));
  }
})();
