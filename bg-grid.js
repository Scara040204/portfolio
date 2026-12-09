/* Background: grid of gray squares that swell up around the pointer
   and fall off toward the surroundings. Fine pointer only; still under reduced motion. */
(() => {
  const canvas = document.getElementById("bgGrid");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const CELL = 58;    // grid pitch
  const GAP = 7;      // gap between squares
  const SIZE = CELL - GAP;
  const RADIUS = 240; // spread of the swell
  const LIFT = 14;     // upward shift of the top face
  const GROW = 2.5;     // outward growth of the top face
  const DEPTH = 16;     // front-face thickness at the centre
  const BASE = 12;    // resting gray
  const PEAK = 70;    // gray at the centre of the swell

  let dpr = 1, W = 0, H = 0, cols = 0, rows = 0, offX = 0, offY = 0;
  const lift = new Map(); // key "gr:c" -> current swell value (page-anchored rows)

  let px = -9999, py = -9999; // pointer, viewport coords
  let active = false;
  let instant = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / CELL) + 1;
    rows = Math.ceil(H / CELL) + 2;
    offX = (W - (cols - 1) * CELL) / 2 + GAP / 2;
    offY = GAP / 2;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sy = window.scrollY;
    const firstRow = Math.floor(sy / CELL) - 1;
    const shift = sy - firstRow * CELL;
    const denom = RADIUS * RADIUS * 0.5;
    let unsettled = false;

    // pass 1: update swell values
    const cells = [];
    for (let i = 0; i <= rows; i++) {
      const gr = firstRow + i;
      const y = offY + i * CELL - shift;
      for (let c = 0; c < cols; c++) {
        const x = offX + c * CELL;
        const cx = x + SIZE / 2;
        const cy = y + SIZE / 2;
        let target = 0;
        if (active) {
          const dx = cx - px;
          const dy = cy - py;
          target = Math.exp(-(dx * dx + dy * dy) / denom);
        }
        const key = gr + ":" + c;
        let v = lift.get(key) || 0;
        if (instant || reduceMotion.matches) {
          v = target;
        } else {
          const k = target > v ? 0.2 : 0.07;
          v += (target - v) * k;
          if (Math.abs(target - v) > 0.004) unsettled = true;
        }
        if (v < 0.003 && target === 0) { v = 0; lift.delete(key); }
        else lift.set(key, v);
        cells.push({ x, y, v });
      }
    }

    // pass 2: paint resting tiles first
    for (const t of cells) {
      if (t.v > 0.01) continue;
      ctx.fillStyle = `rgb(${BASE},${BASE},${BASE})`;
      ctx.fillRect(t.x, t.y, SIZE, SIZE);
    }

    // pass 3: raised blocks from the bottom row upward, so each block's
    // front face overlaps the block below it and reads as standing out
    const raised = cells.filter((t) => t.v > 0.01).sort((p, q) => q.y - p.y);
    for (const t of raised) {
      const v = t.v;
      const l = LIFT * v;
      const grow = GROW * v;
      const g = Math.round(BASE + (PEAK - BASE) * v);
      const sx = t.x - grow;
      const sw = SIZE + grow * 2;
      const topY = t.y - l - grow;          // top edge of the raised top face
      const topH = SIZE + grow * 2;
      const botY = topY + topH;             // bottom edge of the top face
      const depth = DEPTH * v;              // visible thickness of the front face

      // shadow cast below the block
      ctx.fillStyle = `rgba(0,0,0,${(0.75 * v).toFixed(3)})`;
      ctx.fillRect(sx + 3, botY + depth, sw - 2, 5);

      // front face
      const fa = Math.round(g * 0.50), fb = Math.round(g * 0.26);
      const grad = ctx.createLinearGradient(0, botY, 0, botY + depth);
      grad.addColorStop(0, `rgb(${fa},${fa},${fa})`);
      grad.addColorStop(1, `rgb(${fb},${fb},${fb})`);
      ctx.fillStyle = grad;
      ctx.fillRect(sx, botY, sw, depth);

      // top face
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(sx, topY, sw, topH);
      // top-edge highlight
      ctx.fillStyle = `rgba(255,255,255,${(0.14 * v).toFixed(3)})`;
      ctx.fillRect(sx, topY, sw, 1.2);
    }
    return unsettled;
  }

  let raf = 0;
  function loop() {
    raf = 0;
    const unsettled = draw();
    if (unsettled) raf = requestAnimationFrame(loop);
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(loop);
  }

  window.addEventListener("pointermove", (e) => {
    if (!finePointer.matches || reduceMotion.matches || e.pointerType === "touch") return;
    px = e.clientX;
    py = e.clientY;
    active = true;
    kick();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    active = false;
    kick();
  });
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", () => { resize(); kick(); });

  // preview helper: drive the pointer from outside (used for demo recordings)
  window.__bgGridPointer = (x, y) => {
    if (x == null) { active = false; } else { px = x; py = y; active = true; }
    kick();
  };

  // still-image helper for previews: ?gridmouse=x,y (viewport px)
  const q = new URLSearchParams(location.search).get("gridmouse");
  resize();
  if (q && !reduceMotion.matches) {
    const [a, b] = q.split(",").map(Number);
    px = a; py = b; active = true; instant = true;
  }
  draw();
})();
