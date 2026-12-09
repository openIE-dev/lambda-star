/* Λ* page animations. Hand-made SVG; every frame is a pure function of time t (and, in
   the hero, of where the pointer last rested), so the drawing is deterministic.
   ?t=<seconds> freezes the clock at t (used for previews). */
var pending = [], adder = null;
/** Add a drawing to the shared clock: draw(t) is called with the same t as every other scene. */
export function addScene(node, draw) { if (adder) adder(node, draw); else pending.push([node, draw]); }
/** True when motion is off: reduced motion, or a frozen ?t= preview. */
export function still() { var q = new URLSearchParams(location.search); return q.has("t") || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }

export function boot() {
  if (window.__lsBooted) return; window.__lsBooted = true;
  var NS = "http://www.w3.org/2000/svg";
  var C = ["var(--root)", "var(--flux)", "var(--epist)", "var(--tempo)", "var(--joule)"];
  var WORDS = ["what it means", "how it changes", "how sure we are", "when it happens", "what it costs"];
  var TAU = Math.PI * 2;
  var q = new URLSearchParams(location.search);
  var FROZEN = q.has("t") ? parseFloat(q.get("t")) || 0 : null;
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STILL = FROZEN !== null || REDUCED;
  var T_STILL = FROZEN !== null ? FROZEN : 2.4;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) {
      if (k !== "style") { e.setAttribute(k, attrs[k]); continue; }
      // "prop:value; prop:value" through the CSSOM, never cssText or a style attribute (strict CSP)
      attrs[k].split(";").forEach(function (d) {
        var i = d.indexOf(":");
        if (i > 0) e.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim());
      });
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  function smooth(a, b, x) { var s = Math.min(1, Math.max(0, (x - a) / (b - a))); return s * s * (3 - 2 * s); }
  function lerp(a, b, s) { return a + (b - a) * s; }
  function frac(x) { return x - Math.floor(x); }
  function pathD(fn, n) {
    var d = "";
    for (var j = 0; j <= n; j++) { var p = fn(j / n); d += (j ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }
    return d;
  }

  var scenes = [];
  var NARROW = window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
  function scene(svg, draw) { if (svg) scenes.push({ svg: svg, draw: draw, visible: true }); }
  /* heat, for the drawings that show a field: white through amber to red */
  function heat(v) {
    var a = [255, 255, 255], b = [233, 168, 40], c = [220, 79, 55], d = [150, 30, 30], k, p, q;
    if (v < 0.4) { k = v / 0.4; p = a; q = b; } else if (v < 0.8) { k = (v - 0.4) / 0.4; p = b; q = c; } else { k = (v - 0.8) / 0.2; p = c; q = d; }
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(lerp(p[i], q[i], Math.min(1, k))); }).join(",") + ")";
  }
  function ring(cx, cy, r, a0, a1) {
    var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    return "M" + x0.toFixed(1) + " " + y0.toFixed(1) + "A" + r.toFixed(1) + " " + r.toFixed(1) + " 0 0 1 " + x1.toFixed(1) + " " + y1.toFixed(1);
  }

  /* ---------- hero: the six threads crossing a field that a mass bends ---------- */
  (function () {
    var svg = document.getElementById("hero-field"); if (!svg) return;
    var grid = el("g", { fill: "none", "stroke-width": 1, style: "stroke:#e2e3e8" }, svg);
    var rowsP = [], colsP = [], r, c;
    for (r = 0; r <= 9; r++) rowsP.push(el("path", {}, grid));
    for (c = 0; c <= 24; c++) colsP.push(el("path", {}, grid));
    var glow = el("g", { opacity: 0.16 }, svg);
    var halos = C.map(function (col) { return el("path", { fill: "none", "stroke-width": 9, "stroke-linecap": "round", style: "stroke:" + col }, glow); });
    var lines = C.map(function (col) { return el("path", { fill: "none", "stroke-width": 2, "stroke-linecap": "round", style: "stroke:" + col }, svg); });
    var sparks = C.map(function (col) { return el("circle", { r: 4.5, style: "fill:" + col }, svg); });
    var senseLine = el("path", { fill: "none", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-dasharray": "3 8", opacity: 0.75, style: "stroke:var(--sense)" }, svg);
    var mass = el("circle", { r: 7, style: "fill:var(--ink)" }, svg);
    var mx = 720, my = 290, tx = 720, ty = 290, follow = 0, tf = 0, lastT = 0;
    var hero = svg.parentNode;
    if (!STILL && hero && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      hero.addEventListener("pointermove", function (e) {
        var rc = svg.getBoundingClientRect();
        tx = (e.clientX - rc.left) / rc.width * 1440; ty = (e.clientY - rc.top) / rc.height * 520; tf = 1;
      });
      hero.addEventListener("pointerleave", function () { tf = 0; });
    }
    function warp(x, y) {
      var dx = x - mx, dy = y - my, r2 = dx * dx + dy * dy, rr = Math.sqrt(r2) + 1, k = Math.min(0.45 * rr, 44 * Math.exp(-r2 / 90000));
      return [x - dx / rr * k, y - dy / rr * k + 0.5 * k];
    }
    function Y(i, u, t) {
      var env = Math.sin(Math.PI * u);
      return 290 + (i - 2) * 24 * (1 - 0.6 * env) + 46 * env * Math.sin(TAU * (1.3 * u) - 0.35 * t + i * TAU / 5);
    }
    scene(svg, function (t) {
      var dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      var k = 1 - Math.exp(-dt * 4);
      var ax = 720 + 300 * Math.sin(0.11 * t), ay = 300 + 50 * Math.sin(0.17 * t + 1);
      follow = lerp(follow, tf, k);
      mx = lerp(mx, lerp(ax, tx, follow), STILL ? 1 : k); my = lerp(my, lerp(ay, ty, follow), STILL ? 1 : k);
      rowsP.forEach(function (p, j) { var y = 25 + j * 52; p.setAttribute("d", pathD(function (u) { return warp(u * 1440, y); }, 60)); });
      colsP.forEach(function (p, j) { var x = j * 60; p.setAttribute("d", pathD(function (u) { return warp(x, u * 520); }, 30)); });
      lines.forEach(function (p, i) {
        var d = pathD(function (u) { return warp(u * 1440, Y(i, u, t)); }, 140);
        p.setAttribute("d", d); halos[i].setAttribute("d", d);
        var u = frac(t * 0.045 + i * 0.013), w = warp(u * 1440, Y(i, u, t));
        sparks[i].setAttribute("cx", w[0].toFixed(1)); sparks[i].setAttribute("cy", w[1].toFixed(1));
        sparks[i].setAttribute("opacity", (Math.sin(Math.PI * u) * 0.9).toFixed(3));
      });
      senseLine.setAttribute("d", pathD(function (u) {
        var env = Math.sin(Math.PI * u);
        return warp(u * 1440, 290 + 46 * env * Math.sin(TAU * (1.3 * u) - 0.35 * t + Math.PI));
      }, 140));
      var mw = warp(mx, my); mass.setAttribute("cx", mw[0].toFixed(1)); mass.setAttribute("cy", mw[1].toFixed(1));
    });
  })();

  /* ---------- every point carries six ---------- */
  (function () {
    var svg = document.getElementById("points"); if (!svg) return;
    var NX = 11, NY = 6, pts = [], i, j;
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
      var x = 100 + i * 80, y = 90 + j * 88, g = el("g", {}, svg);
      pts.push({ x: x, y: y,
        arcs: C.map(function (col) { return el("path", { fill: "none", "stroke-width": 3.2, "stroke-linecap": "round", style: "stroke:" + col }, g); }),
        sense: el("circle", { cx: x, cy: y, fill: "none", "stroke-width": 1.2, "stroke-dasharray": "2 4", style: "stroke:var(--sense)" }, g),
        arrow: el("path", { fill: "none", "stroke-width": 1.8, "stroke-linecap": "round", style: "stroke:var(--ink)" }, g) });
    }
    function field(x, y, t) {
      var cx = 500 + 280 * Math.sin(0.23 * t), cy = 310 + 110 * Math.sin(0.31 * t + 0.7);
      var dx = x - cx, dy = y - cy, f = Math.exp(-(dx * dx + dy * dy) / (2 * 170 * 170));
      return [f, dx * f / (170 * 170), dy * f / (170 * 170)];
    }
    scene(svg, function (t) {
      pts.forEach(function (p) {
        var F = field(p.x, p.y, t), R = 8 + 16 * F[0];
        p.arcs.forEach(function (a, k) { var a0 = -Math.PI / 2 + k * TAU / 5 + 0.14, a1 = a0 + TAU / 5 - 0.28; a.setAttribute("d", ring(p.x, p.y, R, a0, a1)); });
        p.sense.setAttribute("r", (R + 5).toFixed(1));
        var gx = F[1], gy = F[2], m = Math.sqrt(gx * gx + gy * gy) * 170 * 4.2, L = Math.min(30, 60 * m);
        var ux = gx / (Math.sqrt(gx * gx + gy * gy) + 1e-9), uy = gy / (Math.sqrt(gx * gx + gy * gy) + 1e-9);
        var x0 = p.x + ux * (R + 7), y0 = p.y + uy * (R + 7), x1 = x0 + ux * L, y1 = y0 + uy * L;
        var hx = x1 - ux * 6, hy = y1 - uy * 6;
        p.arrow.setAttribute("d", L < 3 ? "" : "M" + x0.toFixed(1) + " " + y0.toFixed(1) + "L" + x1.toFixed(1) + " " + y1.toFixed(1) +
          "M" + (hx - uy * 4).toFixed(1) + " " + (hy + ux * 4).toFixed(1) + "L" + x1.toFixed(1) + " " + y1.toFixed(1) + "L" + (hx + uy * 4).toFixed(1) + " " + (hy - ux * 4).toFixed(1));
      });
    });
  })();

  /* ---------- contrast: flattened against whole ---------- */
  function mini(id, whole) {
    var svg = document.getElementById(id); if (!svg) return;
    var N = 5, cells = [], i, j;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var g = el("g", {}, svg);
      cells.push({ i: i, j: j, g: g,
        dot: el("circle", { r: 7, style: "fill:#b9b9c0" }, g),
        arcs: C.map(function (col) { return el("path", { fill: "none", "stroke-width": 2.6, "stroke-linecap": "round", style: "stroke:" + col }, g); }) });
    }
    var boxes = el("g", { fill: "none", "stroke-width": 1.4, style: "stroke:var(--root)" }, svg);
    var sq = [];
    if (whole) [1, 2, 4].forEach(function (n) { for (var a = 0; a < n; a++) for (var b = 0; b < n; b++) sq.push({ n: n, e: el("rect", { x: 60 + a * 300 / n, y: 40 + b * 300 / n, width: 300 / n, height: 300 / n, rx: 6 }, boxes) }); });
    var label = el("text", { x: 210, y: 430, "text-anchor": "middle", class: "svg-label" }, svg);
    label.textContent = whole ? "every scale, every channel" : "an array of numbers";
    scene(svg, function (t) {
      var ph = frac((t + 3) / 9), s = whole ? 0 : smooth(0.18, 0.5, ph) * (1 - smooth(0.82, 0.98, ph));
      cells.forEach(function (c, k) {
        var gx = 90 + c.i * 60, gy = 70 + c.j * 60, fx = 32 + k * 14.5, fy = 380;
        var x = lerp(gx, fx, s), y = lerp(gy, fy, s), R = lerp(13, 4, s);
        c.dot.setAttribute("cx", x.toFixed(1)); c.dot.setAttribute("cy", y.toFixed(1)); c.dot.setAttribute("r", lerp(4, 5.5, s).toFixed(1));
        c.arcs.forEach(function (a, n) { var a0 = -Math.PI / 2 + n * TAU / 5 + 0.2, a1 = a0 + TAU / 5 - 0.4; a.setAttribute("d", ring(x, y, R, a0, a1)); a.setAttribute("opacity", (1 - s).toFixed(3)); });
      });
      if (whole) { var lv = Math.floor(frac(t / 6) * 3); sq.forEach(function (q) { q.e.setAttribute("opacity", q.n === [1, 2, 4][lv] ? 0.9 : 0.12); }); }
    });
  }
  mini("lossy", false);
  mini("whole", true);

  /* ---------- one value, every scale ---------- */
  (function () {
    var svg = document.getElementById("scales"); if (!svg) return;
    var LV = [16, 8, 4, 2, 1], H = 120, W = 230, layers = [];
    function P(u, v, h) { return [500 + (u - v) * W, 560 + (u + v) * W * 0.42 - h]; }
    function poly(u0, v0, du, dv, h) { var a = P(u0, v0, h), b = P(u0 + du, v0, h), c = P(u0 + du, v0 + dv, h), d = P(u0, v0 + dv, h); return "M" + a.join(" ") + "L" + b.join(" ") + "L" + c.join(" ") + "L" + d.join(" ") + "Z"; }
    LV.forEach(function (n, l) {
      var g = el("g", { "stroke-width": 0.6, style: "stroke:#e3e3e6" }, svg), cells = [];
      for (var b = 0; b < n; b++) for (var a = 0; a < n; a++) cells.push(el("path", { d: poly(a / n, b / n, 1 / n, 1 / n, l * H) }, g));
      el("path", { d: poly(0, 0, 1, 1, l * H), fill: "none", "stroke-width": 1.2, style: "stroke:#b9b9c0" }, svg);
      layers.push({ n: n, cells: cells });
    });
    var probe = el("path", { fill: "none", "stroke-width": 2, "stroke-dasharray": "4 5", style: "stroke:var(--ink)" }, svg);
    var hits = LV.map(function () { return el("path", { fill: "none", "stroke-width": 2.4, style: "stroke:var(--ink)" }, svg); });
    var dots = LV.map(function () { return el("circle", { r: 4.5, style: "fill:var(--ink)" }, svg); });
    scene(svg, function (t) {
      var cx = 0.5 + 0.28 * Math.sin(0.27 * t), cy = 0.5 + 0.24 * Math.sin(0.33 * t + 1.1), fine = [], a, b;
      for (b = 0; b < 16; b++) for (a = 0; a < 16; a++) {
        var dx = (a + 0.5) / 16 - cx, dy = (b + 0.5) / 16 - cy;
        fine.push(Math.exp(-(dx * dx + dy * dy) / 0.02) + 0.6 * Math.exp(-((dx + 0.3) * (dx + 0.3) + (dy - 0.25) * (dy - 0.25)) / 0.01));
      }
      var fineMax = Math.max.apply(null, fine) || 1, prev = fine, pu = 0.5 + 0.3 * Math.sin(0.19 * t + 2), pv = 0.5 + 0.3 * Math.cos(0.23 * t);
      layers.forEach(function (L, l) {
        var vals = prev;
        if (l > 0) { vals = []; var m = L.n * 2; for (b = 0; b < L.n; b++) for (a = 0; a < L.n; a++) vals.push(prev[2 * b * m + 2 * a] + prev[2 * b * m + 2 * a + 1] + prev[(2 * b + 1) * m + 2 * a] + prev[(2 * b + 1) * m + 2 * a + 1]); }
        var area = (16 / L.n) * (16 / L.n);   /* shade by the block's average, so every scale shows the same field */
        L.cells.forEach(function (c, k) { c.setAttribute("fill", heat(Math.min(1, vals[k] / area / fineMax))); });
        var ca = Math.min(L.n - 1, Math.floor(pu * L.n)), cb = Math.min(L.n - 1, Math.floor(pv * L.n));
        hits[l].setAttribute("d", poly(ca / L.n, cb / L.n, 1 / L.n, 1 / L.n, l * H));
        var q = P(pu, pv, l * H); dots[l].setAttribute("cx", q[0].toFixed(1)); dots[l].setAttribute("cy", q[1].toFixed(1));
        prev = vals;
      });
      var top = P(pu, pv, 4 * H + 40), bot = P(pu, pv, -20);
      probe.setAttribute("d", "M" + bot.join(" ") + "L" + top.join(" "));
    });
  })();

  /* ---------- a view is a step of evaluation ---------- */
  (function () {
    var svg = document.getElementById("view"); if (!svg) return;
    var panels = [{ cx: 260, turn: false }, { cx: 740, turn: true }];
    panels.forEach(function (P) {
      P.frame = el("rect", { x: -170, y: -170, width: 340, height: 340, rx: 26, fill: "#fff", "stroke-width": 1.4, style: "stroke:#cfcfd5" }, svg);
      P.items = [];
      for (var j = 0; j < 5; j++) for (var i = 0; i < 5; i++) {
        var x = -120 + i * 60, y = -120 + j * 60, g = el("g", {}, svg);
        P.items.push({ x: x, y: y, dot: el("circle", { style: "fill:var(--epist)" }, g),
          ghost: P.turn ? el("path", { fill: "none", "stroke-width": 2, "stroke-dasharray": "3 3", style: "stroke:var(--joule)" }, g) : null,
          arrow: el("path", { fill: "none", "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round", style: "stroke:var(--flux-ink)" }, g) });
      }
    });
    function arrowD(x, y, ux, uy, L) {
      var x1 = x + ux * L, y1 = y + uy * L, hx = x1 - ux * 7, hy = y1 - uy * 7;
      return "M" + x.toFixed(1) + " " + y.toFixed(1) + "L" + x1.toFixed(1) + " " + y1.toFixed(1) + "M" + (hx - uy * 5).toFixed(1) + " " + (hy + ux * 5).toFixed(1) + "L" + x1.toFixed(1) + " " + y1.toFixed(1) + "L" + (hx + uy * 5).toFixed(1) + " " + (hy - ux * 5).toFixed(1);
    }
    scene(svg, function (t) {
      var ph = frac(t / 10), ang = (Math.PI / 2) * smooth(0.12, 0.42, ph) * (1 - smooth(0.7, 0.95, ph));
      panels.forEach(function (P) {
        var a = P.turn ? ang : 0, ca = Math.cos(a), sa = Math.sin(a), cy = 220;
        P.frame.setAttribute("transform", "translate(" + P.cx + " " + cy + ") rotate(" + (a * 180 / Math.PI).toFixed(2) + ")");
        P.items.forEach(function (it) {
          var vx = -it.y - 20, vy = it.x * 0.8, m = Math.sqrt(vx * vx + vy * vy) + 1e-9, ux = vx / m, uy = vy / m;
          var d = 0.35 + 0.65 * Math.exp(-((it.x - 30) * (it.x - 30) + (it.y + 20) * (it.y + 20)) / 9000);
          var X = P.cx + it.x * ca - it.y * sa, Yy = cy + it.x * sa + it.y * ca;
          it.dot.setAttribute("cx", X.toFixed(1)); it.dot.setAttribute("cy", Yy.toFixed(1)); it.dot.setAttribute("r", (2.5 + 5 * d).toFixed(1));
          var rx = ux * ca - uy * sa, ry = ux * sa + uy * ca;
          it.arrow.setAttribute("d", arrowD(X, Yy, rx, ry, 30));
          if (it.ghost) it.ghost.setAttribute("d", a > 0.05 ? arrowD(X, Yy, ux, uy, 30) : "");
        });
      });
    });
  })();

  /* ---------- every part keeps its name: one point of space, two times ---------- */
  (function () {
    var svg = document.getElementById("worlds"); if (!svg) return;
    el("rect", { x: 120, y: 30, width: 760, height: 400, rx: 24, fill: "#fff", "stroke-width": 1.2, style: "stroke:#d6d6dc" }, svg);
    var A = { p0: [190, 110], p1: [810, 370], s0: 0.05, s1: 0.75, col: "var(--root)", name: "a" };
    var B = { p0: [210, 380], p1: [790, 90], s0: 0.3, s1: 0.98, col: "var(--flux)", name: "b" };
    /* where the two paths cross, and when each part passes it */
    var d1 = [A.p1[0] - A.p0[0], A.p1[1] - A.p0[1]], d2 = [B.p1[0] - B.p0[0], B.p1[1] - B.p0[1]];
    var den = d1[0] * d2[1] - d1[1] * d2[0], ta = ((B.p0[0] - A.p0[0]) * d2[1] - (B.p0[1] - A.p0[1]) * d2[0]) / den;
    var tb = ((B.p0[0] - A.p0[0]) * d1[1] - (B.p0[1] - A.p0[1]) * d1[0]) / den, X = [A.p0[0] + ta * d1[0], A.p0[1] + ta * d1[1]];
    A.pass = A.s0 + ta * (A.s1 - A.s0); B.pass = B.s0 + tb * (B.s1 - B.s0);
    var TL = function (s) { return 160 + s * 680; };
    el("line", { x1: 160, y1: 500, x2: 840, y2: 500, "stroke-width": 1.6, style: "stroke:#c9c9cf" }, svg);
    var tl = el("text", { x: 848, y: 505, class: "svg-small" }, svg); tl.textContent = "time";
    [A, B].forEach(function (o) {
      el("line", { x1: o.p0[0], y1: o.p0[1], x2: o.p1[0], y2: o.p1[1], "stroke-width": 1.4, "stroke-dasharray": "3 7", style: "stroke:" + o.col }, svg);
      o.trail = el("path", { fill: "none", "stroke-width": 4, "stroke-linecap": "round", style: "stroke:" + o.col }, svg);
      o.dot = el("circle", { r: 9, style: "fill:" + o.col }, svg);
      o.lab = el("text", { class: "svg-label", style: "fill:" + o.col + ";font-weight:600" }, svg); o.lab.textContent = o.name;
      o.tick = el("circle", { cx: TL(o.pass), cy: 500, r: 7, style: "fill:" + o.col }, svg);
      var t = el("text", { x: TL(o.pass), y: 534, "text-anchor": "middle", class: "svg-small" }, svg); t.textContent = o.name + " passes";
    });
    var ring = el("circle", { cx: X[0], cy: X[1], r: 13, fill: "none", "stroke-width": 3, style: "stroke:var(--tempo)" }, svg);
    var now = el("line", { y1: 484, y2: 516, "stroke-width": 2, style: "stroke:var(--ink)" }, svg);
    function at(o, s) { var k = Math.min(1, Math.max(0, (s - o.s0) / (o.s1 - o.s0))); return [lerp(o.p0[0], o.p1[0], k), lerp(o.p0[1], o.p1[1], k)]; }
    scene(svg, function (t) {
      var s = Math.min(1, frac((t + 3) / 11) * 1.12);
      [A, B].forEach(function (o) {
        var q = at(o, s);
        o.trail.setAttribute("d", "M" + o.p0[0] + " " + o.p0[1] + "L" + q[0].toFixed(1) + " " + q[1].toFixed(1));
        o.dot.setAttribute("cx", q[0].toFixed(1)); o.dot.setAttribute("cy", q[1].toFixed(1));
        o.lab.setAttribute("x", (q[0] + 14).toFixed(1)); o.lab.setAttribute("y", (q[1] - 12).toFixed(1));
        o.tick.setAttribute("opacity", s >= o.pass ? 1 : 0.25);
      });
      now.setAttribute("x1", TL(s).toFixed(1)); now.setAttribute("x2", TL(s).toFixed(1));
      var near = Math.min(Math.abs(s - A.pass), Math.abs(s - B.pass));
      ring.setAttribute("r", (13 + 8 * Math.max(0, 1 - near * 25)).toFixed(1));
    });
  })();

  /* ---------- any order, one answer ---------- */
  (function () {
    var svg = document.getElementById("order"); if (!svg) return;
    var name = document.getElementById("order-name"), words = document.getElementById("order-words");
    var N = 8, S = 34, X0 = 40, Y0 = 20, i;
    var g = el("g", { fill: "#fff", "stroke-width": 1, style: "stroke:#dcdce0" }, svg);
    for (i = 0; i < N * N; i++) el("rect", { x: X0 + (i % N) * S, y: Y0 + Math.floor(i / N) * S, width: S, height: S }, g);
    var path = el("path", { fill: "none", "stroke-width": 2.6, "stroke-linejoin": "round", "stroke-linecap": "round", style: "stroke:var(--root)" }, svg);
    var head = el("circle", { r: 6, style: "fill:var(--root)" }, svg);
    function morton(k) { var x = 0, y = 0; for (var b = 0; b < 3; b++) { x |= ((k >> (2 * b)) & 1) << b; y |= ((k >> (2 * b + 1)) & 1) << b; } return [x, y]; }
    var rnd = []; for (i = 0; i < N * N; i++) rnd.push(i);
    var seed = 7; for (i = rnd.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) % 2147483648; var j = seed % (i + 1), tmp = rnd[i]; rnd[i] = rnd[j]; rnd[j] = tmp; }
    var ORD = [
      { n: "Random points", w: "22.19", at: function (k) { return [rnd[k] % N, Math.floor(rnd[k] / N)]; } },
      { n: "Row order", w: "1.05", at: function (k) { return [k % N, Math.floor(k / N)]; } },
      { n: "Morton order", w: "0.18", at: morton },
    ];
    var shown = -1;
    scene(svg, function (t) {
      var o = Math.floor(t / 5) % ORD.length, ph = Math.min(1, frac(t / 5) / 0.8), n = Math.max(1, Math.round(ph * N * N));
      var pts = []; for (var k = 0; k < n; k++) { var c = ORD[o].at(k); pts.push([X0 + c[0] * S + S / 2, Y0 + c[1] * S + S / 2]); }
      path.setAttribute("d", "M" + pts.map(function (p) { return p[0] + " " + p[1]; }).join("L"));
      var h = pts[pts.length - 1]; head.setAttribute("cx", h[0]); head.setAttribute("cy", h[1]);
      if (o !== shown && name && words) { shown = o; name.textContent = ORD[o].n; words.textContent = ORD[o].w; }
    });
  })();
  /* ---------- clock ---------- */
  var io = null, clockT = STILL ? T_STILL : 0;
  function drawAll(t) { clockT = t; scenes.forEach(function (s) { if (s.visible) s.draw(t); }); }
  adder = function (node, draw) {
    var s = { svg: node, draw: draw, visible: true }; scenes.push(s);
    if (io) io.observe(node);
    draw(clockT);
  };
  if (STILL) {
    scenes.forEach(function (s) { s.draw(T_STILL); });
    if (FROZEN !== null) window.lambdaStarDrawAt = function (t) { clockT = t; scenes.forEach(function (s) { s.draw(t); }); };
  } else {
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { scenes.forEach(function (s) { if (s.svg === e.target) s.visible = e.isIntersecting; }); });
      }, { rootMargin: "120px" });
      scenes.forEach(function (s) { io.observe(s.svg); });
    }
    var t0 = performance.now();
    scenes.forEach(function (s) { s.draw(0); });
    (function loop(now) { if (!document.hidden) drawAll((now - t0) / 1000); requestAnimationFrame(loop); })(t0);
  }
  pending.splice(0).forEach(function (a) { adder(a[0], a[1]); });

  /* ---------- gentle reveal ---------- */
  if (!STILL && "IntersectionObserver" in window) {
    var items = document.querySelectorAll(".lead, .stage, .pair, .close, .page-hero, .gates, .hashes, .chan-cards, .runs-list");
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(items, function (n) { n.classList.add("reveal"); ro.observe(n); });
  }
}
