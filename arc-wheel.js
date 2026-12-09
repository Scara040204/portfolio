/* Side arc "wheels": a light-gray gradient arc along each side edge, with the
   section labels (首页 / 小红书 / Grok 短片 / 抖音 / 关于) arranged along it.
   Scrolling turns the wheel (one CSS transform on the tick ring, labels are
   repositioned along the arc) so the current section's label sits at the
   vertical middle, next to a fixed marker.
   Labels are SVG <text>, drawn in the same coordinate space as the arc.
   Reduced motion: positions follow the scroll directly, no easing. */
(() => {
  const wheels = [...document.querySelectorAll(".arc-wheel")];
  if (!wheels.length) return;
  const SVG = "http://www.w3.org/2000/svg";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = window.matchMedia("(max-width: 860px)");
  // below this width the side gutters are too narrow for horizontal labels,
  // so only the current section is named, written vertically beside the rim
  const compact = window.matchMedia("(max-width: 1399px)");

  const SECTIONS = [
    { id: "hero", label: "首页" },
    { id: "douyin", label: "抖音" },
    { id: "xhs", label: "小红书" },
    { id: "grok", label: "Grok 短片" },
    { id: "about", label: "关于" },
  ].filter((s) => document.getElementById(s.id));
  const N = SECTIONS.length;
  const MINOR_PER_SECTION = 4;
  const TOPBAR_OFFSET = 64;

  let geo = null;
  let anchors = [];

  const mk = (name, attrs = {}) => {
    const n = document.createElementNS(SVG, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };

  function geometry() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (narrow.matches) {
      // phones: very flat rim hugging the edge (≤ ~8px inward), vertical current label
      return { W, H, cy: H / 2, R: 14000, step: 2.2, inset: 2, tick: 3, labelGap: 4, labels: true, vertical: true };
    }
    if (compact.matches) {
      return {
        W, H, cy: H / 2,
        R: Math.max(4000, H * 5),
        step: 2.2,
        inset: 3,
        tick: 3,
        labelGap: 3,
        labels: true,
        vertical: true,
      };
    }
    return {
      W, H, cy: H / 2,
      R: Math.max(2600, H * 3.2),
      step: 3.4, // ≈150px between neighbouring section labels on the arc
      inset: 18,
      tick: 8,
      labelGap: 14,
      labels: true,
      vertical: false,
    };
  }

  function build(wheel) {
    const side = wheel.dataset.side === "right" ? "right" : "left";
    const svg = wheel.querySelector("svg");
    svg.innerHTML = "";
    const { W, H, R, step, inset, tick } = geo;
    const gid = "arcFade-" + side;

    const defs = mk("defs");
    const grad = mk("linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 0, y2: H });
    [[0, 0], [0.18, 0.3], [0.5, 0.75], [0.82, 0.3], [1, 0]].forEach(([o, a]) =>
      grad.appendChild(mk("stop", { offset: o, "stop-color": "#dcdcdc", "stop-opacity": a }))
    );
    defs.appendChild(grad);
    svg.appendChild(defs);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    // Wheel centre is inside the page, so the rim bulges OUT toward the edge:
    // closest to the edge at the vertical middle, curving inward toward top/bottom.
    const dir = side === "left" ? 1 : -1; // inward direction
    const rimMid = side === "left" ? inset : W - inset;
    const cx = rimMid + dir * R;

    svg.appendChild(mk("circle", { cx, cy: geo.cy, r: R, fill: "none", stroke: `url(#${gid})`, "stroke-width": 1 }));

    // rotating ring of ticks (one transform for the whole ring)
    const rotor = mk("g", { class: "arc-rotor" });
    rotor.style.transformOrigin = `${cx}px ${geo.cy}px`;
    const addTick = (k, major) => {
      const len = major ? tick * 1.7 : tick;
      const a = (k * step * Math.PI) / 180;
      const rx = cx - dir * R * Math.cos(a);
      const ry = geo.cy + R * Math.sin(a);
      const ex = rx + dir * len * Math.cos(a);
      const ey = ry - len * Math.sin(a);
      rotor.appendChild(
        mk("line", {
          x1: rx.toFixed(2), y1: ry.toFixed(2), x2: ex.toFixed(2), y2: ey.toFixed(2),
          stroke: `url(#${gid})`,
          "stroke-width": major ? 1.4 : 1,
          class: major ? "arc-tick is-major" : "arc-tick",
        })
      );
    };
    const perMinor = step / MINOR_PER_SECTION;
    const span = Math.ceil((H / 2 / R) * (180 / Math.PI) / perMinor) + 2;
    for (let m = -span; m <= span + (N - 1) * MINOR_PER_SECTION; m++) {
      addTick(m / MINOR_PER_SECTION, m % MINOR_PER_SECTION === 0);
    }
    svg.appendChild(rotor);

    // fixed marker: small triangle at the middle pointing inward
    const m0 = rimMid + dir * (tick * 1.7 + 4);
    svg.appendChild(
      mk("path", {
        d: `M${m0} ${geo.cy - 3.5} L${m0 + dir * 5.5} ${geo.cy} L${m0} ${geo.cy + 3.5} Z`,
        class: "arc-marker",
      })
    );

    const labels = [];
    if (geo.labels) {
      const g = mk("g", { class: "arc-labels" });
      SECTIONS.forEach((s, i) => {
        const a = mk("a", { href: "#" + s.id, class: "arc-label" });
        const t = mk("text", { "dominant-baseline": "central" });
        if (geo.vertical) {
          // vertical writing: characters stacked top → bottom
          t.setAttribute("class", "is-vertical");
          t.setAttribute("text-anchor", "middle");
          t.textContent = s.label;
        } else {
          t.setAttribute("text-anchor", side === "left" ? "start" : "end");
          const idx = mk("tspan", { class: "arc-idx" });
          idx.textContent = String(i).padStart(2, "0");
          const txt = mk("tspan", { class: "arc-txt", dx: side === "left" ? 7 : -7 });
          txt.textContent = s.label;
          if (side === "left") t.append(idx, txt);
          else t.append(txt, idx);
        }
        if (side === "right") {
          // decorative mirror: keep it out of the tab order / accessibility tree
          a.setAttribute("tabindex", "-1");
          a.setAttribute("aria-hidden", "true");
        }
        a.appendChild(t);
        g.appendChild(a);
        labels.push({ node: a, text: t, i });
      });
      svg.appendChild(g);
    }

    wheel._arc = { side, cx, dir, rimMid, rotor, labels };
  }

  function measureAnchors() {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    anchors = SECTIONS.map((s) => {
      if (s.id === "hero") return 0;
      const sec = document.getElementById(s.id);
      const prev = sec.previousElementSibling;
      const t = prev && prev.classList.contains("section-bar") ? prev : sec;
      return Math.max(0, t.getBoundingClientRect().top + window.scrollY - TOPBAR_OFFSET);
    });
    // the last section may never reach the top: the page bottom stands for it
    for (let i = 1; i < anchors.length; i++) {
      anchors[i] = Math.min(anchors[i], maxScroll);
      if (anchors[i] <= anchors[i - 1]) anchors[i] = anchors[i - 1] + 1;
    }
  }

  function progress() {
    const y = window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (y >= maxScroll - 2) return N - 1;
    if (y <= anchors[0]) return 0;
    for (let i = 0; i < N - 1; i++) {
      if (y < anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
    }
    return N - 1;
  }

  function render(p) {
    const { step, tick, labelGap } = geo;
    wheels.forEach((wheel) => {
      const a = wheel._arc;
      if (!a) return;
      a.rotor.style.transform = `rotate(${(-p * step).toFixed(3)}deg)`;
      a.labels.forEach(({ node, text, i }) => {
        const d = i - p;
        const rad = (d * step * Math.PI) / 180;
        const rimX = a.cx - a.dir * geo.R * Math.cos(rad);
        const y = geo.cy + geo.R * Math.sin(rad);
        const x = rimX + a.dir * (tick * 1.7 + labelGap);
        text.setAttribute("x", x.toFixed(2));
        text.setAttribute("y", y.toFixed(2));
        const dist = Math.abs(d);
        const cur = dist < 0.5;
        if (geo.vertical) {
          // only the current section is named; it fades in as it reaches the middle
          node.style.opacity = Math.max(0, 1 - dist / 0.5).toFixed(3);
        } else {
          const fade = Math.max(0, 1 - dist / 2.6);
          node.style.opacity = (cur ? 1 : 0.7 * fade).toFixed(3);
        }
        const clickable = geo.vertical ? cur : Math.max(0, 1 - dist / 2.6) >= 0.1;
        node.style.pointerEvents = clickable ? "auto" : "none";
        node.classList.toggle("is-current", cur);
        if (cur) node.setAttribute("aria-current", "true");
        else node.removeAttribute("aria-current");
      });
    });
  }

  let target = 0;
  let shown = 0;
  let raf = 0;
  function loop() {
    const diff = target - shown;
    if (Math.abs(diff) < 0.0008 || reduceMotion.matches) {
      shown = target;
      raf = 0;
      render(shown);
      return;
    }
    shown += diff * 0.18;
    render(shown);
    raf = requestAnimationFrame(loop);
  }
  function update() {
    target = progress();
    if (reduceMotion.matches) {
      shown = target;
      render(shown);
      return;
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function rebuild() {
    geo = geometry();
    wheels.forEach(build);
    measureAnchors();
    shown = target = progress();
    render(shown);
  }

  /* clicking a wheel label jumps to its section (same landing as the menu) */
  document.addEventListener("click", (e) => {
    const link = e.target.closest(".arc-label");
    if (!link) return;
    const hash = link.getAttribute("href");
    const sec = hash && document.querySelector(hash);
    if (!sec) return;
    e.preventDefault();
    const prev = sec.previousElementSibling;
    const t = prev && prev.classList.contains("section-bar") ? prev : sec;
    const top = hash === "#hero" ? 0 : Math.max(0, t.getBoundingClientRect().top + window.scrollY - TOPBAR_OFFSET);
    window.scrollTo({ top, behavior: reduceMotion.matches ? "auto" : "smooth" });
    history.replaceState(null, "", hash);
  });

  let resizeT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(rebuild, 120);
  });
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("load", () => {
    measureAnchors();
    update();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measureAnchors();
      render(shown);
    });
  }
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      measureAnchors();
      update();
    }).observe(document.body);
  }

  rebuild();
})();
