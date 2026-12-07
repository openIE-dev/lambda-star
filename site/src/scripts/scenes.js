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
    for (var k in attrs) { if (k === "style") e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]); }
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
  /* on narrow screens, crop the wide drawings so their words stay readable */
  if (window.matchMedia && window.matchMedia("(max-width: 720px)").matches) {
    [["braid", "70 50 860 840"], ["stack", "190 60 620 420"], ["gauge", "60 40 880 210"], ["depths", "40 20 920 340"]].forEach(function (v) {
      var s = document.getElementById(v[0]); if (s) s.setAttribute("viewBox", v[1]);
    });
  }
  function scene(svg, draw) { if (svg) scenes.push({ svg: svg, draw: draw, visible: true }); }

  /* ---------- hero threads ---------- */
  (function () {
    var svg = document.getElementById("hero-threads"); if (!svg) return;
    var glow = el("g", { opacity: 0.18 }, svg);
    var halos = C.map(function (c) { return el("path", { fill: "none", "stroke-width": 9, "stroke-linecap": "round", style: "stroke:" + c }, glow); });
    var lines = C.map(function (c) { return el("path", { fill: "none", "stroke-width": 2, "stroke-linecap": "round", style: "stroke:" + c }, svg); });
    var sparks = C.map(function (c) { return el("circle", { r: 4.5, style: "fill:" + c }, svg); });
    var senseLine = el("path", { fill: "none", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-dasharray": "3 8", opacity: 0.75, style: "stroke:var(--sense)" }, svg);
    var senseSpark = el("circle", { r: 3.4, fill: "none", "stroke-width": 1.3, style: "stroke:var(--sense)" }, svg);
    /* the pointer gathers the threads where it rests; they relax when it leaves */
    var px = 0.5, py = 0.5, pull = 0, tx = 0.5, ty = 0.5, tp = 0, lastT = 0;
    var hero = svg.parentNode;
    if (q.has("pull")) { var pp = q.get("pull").split(","); tx = +pp[0] || 0.5; ty = +pp[1] || 0.5; tp = 1; }
    if (!STILL && hero && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      hero.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; tp = 1;
      });
      hero.addEventListener("pointerleave", function () { tp = 0; });
    }
    function Y(i, u, t) {
      var env = Math.sin(Math.PI * u);
      var y = 300 + (i - 2) * 26 * (1 - 0.7 * env) + 60 * env * Math.sin(TAU * (1.3 * u) - 0.35 * t + i * TAU / 5);
      var g = pull * Math.exp(-Math.pow((u - px) / 0.16, 2));
      return lerp(y, 520 * py + (i - 2) * 7, 0.62 * g);
    }
    scene(svg, function (t) {
      var dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      var k = 1 - Math.exp(-dt * 5);
      px = lerp(px, tx, k); py = lerp(py, ty, k); pull = lerp(pull, tp, k * 0.8);
      lines.forEach(function (p, i) {
        var d = pathD(function (u) { return [u * 1440, Y(i, u, t)]; }, 140);
        p.setAttribute("d", d); halos[i].setAttribute("d", d);
        var u = frac(t * 0.045 + i * 0.013);           /* sparks travel together: in step */
        sparks[i].setAttribute("cx", (u * 1440).toFixed(1)); sparks[i].setAttribute("cy", Y(i, u, t).toFixed(1));
        sparks[i].setAttribute("opacity", (Math.sin(Math.PI * u) * 0.9).toFixed(3));
      });
      /* sixth dotted thread: @sense, weaving through the five rather than taking its own band */
      function Ys(u) {
        var env = Math.sin(Math.PI * u);
        var y = 300 + 60 * env * Math.sin(TAU * (1.3 * u) - 0.35 * t + Math.PI);
        var g = pull * Math.exp(-Math.pow((u - px) / 0.16, 2));
        return lerp(y, 520 * py, 0.62 * g);
      }
      senseLine.setAttribute("d", pathD(function (u) { return [u * 1440, Ys(u)]; }, 140));
      var us = frac(t * 0.045 + 0.065);
      senseSpark.setAttribute("cx", (us * 1440).toFixed(1));
      senseSpark.setAttribute("cy", Ys(us).toFixed(1));
      senseSpark.setAttribute("opacity", (Math.sin(Math.PI * us) * 0.85).toFixed(3));
    });
  })();

  /* ---------- centerpiece: six channels to silicon ---------- */
  (function () {
    var svg = document.getElementById("braid"); if (!svg) return;
    var SENSE = "var(--sense)";
    var XS = [100, 250, 400, 550, 700];          /* five field channels */
    var XS_S = 850;                              /* @sense: a sixth start, no sixth field */
    var TARGET = [300, 380, 500, 600, 640];      /* midpoints of the five frame fields */
    function P(i, u, t) {
      var xe = 500 + (i - 2) * 16;
      if (u <= 0.6) {
        var s = u / 0.6, c = smooth(0, 0.62, s);
        var A = 40 * smooth(0.3, 0.66, s) * (1 - smooth(0.86, 1, s));   /* braid where the streams meet */
        return [lerp(XS[i], xe, c) + A * Math.sin(TAU * 2.2 * s - 1.5 * t + i * TAU / 5), 92 + 448 * s];
      }
      if (u <= 0.7) return [xe, 540 + 160 * (u - 0.6) / 0.1];
      var s3 = (u - 0.7) / 0.3;
      return [lerp(xe, TARGET[i], smooth(0, 1, s3)), 700 + 96 * s3];
    }
    /* @sense travels with the five, weaves across the chip, then splits into the existing fields */
    function PSense(u, t, branch) {
      var xe = 500;
      if (u <= 0.6) {
        var s = u / 0.6, c = smooth(0, 0.62, s);
        var A = 40 * smooth(0.3, 0.66, s) * (1 - smooth(0.86, 1, s));
        var w = A * Math.sin(TAU * 2.2 * s - 1.5 * t + Math.PI) + 16 * Math.sin(TAU * 1.15 * s - t);
        return [lerp(XS_S, xe, c) + w, 92 + 448 * s];
      }
      if (u <= 0.7) {
        var s2 = (u - 0.6) / 0.1;
        return [xe + 28 * Math.sin(TAU * s2 - 1.5 * t), 540 + 160 * s2];
      }
      var s3 = (u - 0.7) / 0.3;
      var tgt = branch >= 0 ? TARGET[branch] : 500;
      return [lerp(xe, tgt, smooth(0, 1, s3)), 700 + 96 * s3];
    }
    var gGhost = el("g", { opacity: 0.09 }, svg), gLine = el("g", {}, svg);
    var ghosts = [], lines = [], dots = [];
    C.forEach(function (c, i) {
      el("circle", { cx: XS[i], cy: 84, r: 4, style: "fill:" + c }, svg);
      ghosts.push(el("path", { "class": "gh", fill: "none", "stroke-width": 12, "stroke-linecap": "round", style: "stroke:" + c }, gGhost));
      lines.push(el("path", { "class": "ln", fill: "none", "stroke-width": 3, "stroke-linecap": "round", opacity: 0.9, style: "stroke:" + c }, gLine));
    });
    el("circle", { cx: XS_S, cy: 84, r: 4, fill: "none", "stroke-width": 1.6, "stroke-dasharray": "2 2", style: "stroke:" + SENSE }, svg);
    var senseMain = el("path", { "class": "ln sense", fill: "none", "stroke-width": 2, "stroke-linecap": "round", "stroke-dasharray": "3 7", opacity: 0.9, style: "stroke:" + SENSE }, gLine);
    var senseGhost = el("path", { "class": "gh", fill: "none", "stroke-width": 10, "stroke-linecap": "round", "stroke-dasharray": "3 7", style: "stroke:" + SENSE }, gGhost);
    var branches = TARGET.map(function () {
      return el("path", { "class": "ln sense-branch", fill: "none", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-dasharray": "2 6", opacity: 0.7, style: "stroke:" + SENSE }, gLine);
    });
    /* chip */
    var chip = el("g", {}, svg);
    for (var k = 0; k < 7; k++) {
      var px = 428 + k * 24;
      el("line", { x1: px, y1: 528, x2: px, y2: 540, stroke: "#c9c9c4", "stroke-width": 4, "stroke-linecap": "round" }, chip);
      el("line", { x1: px, y1: 700, x2: px, y2: 712, stroke: "#c9c9c4", "stroke-width": 4, "stroke-linecap": "round" }, chip);
    }
    for (var m = 0; m < 5; m++) {
      var py = 562 + m * 29;
      el("line", { x1: 398, y1: py, x2: 410, y2: py, stroke: "#c9c9c4", "stroke-width": 4, "stroke-linecap": "round" }, chip);
      el("line", { x1: 590, y1: py, x2: 602, y2: py, stroke: "#c9c9c4", "stroke-width": 4, "stroke-linecap": "round" }, chip);
    }
    el("rect", { x: 410, y: 540, width: 180, height: 160, rx: 20, fill: "#ffffff", stroke: "#d4d4cf", "stroke-width": 1.5 }, chip);
    var die = el("rect", { x: 440, y: 570, width: 120, height: 100, rx: 10, fill: "#1b1b1d" }, chip);
    var lanes = C.map(function (c, i) { return el("rect", { x: 500 + (i - 2) * 16 - 3, y: 578, width: 6, height: 84, rx: 3, style: "fill:" + c }, chip); });
    el("text", { x: 386, y: 625, "text-anchor": "end", "class": "svg-small" }, svg).textContent = "silicon";
    /* frame: five field groups plus header and integrity; no sixth segment */
    var cells = [];
    for (var b = 0; b < 64; b++) {
      var col = b < 8 ? "#c4c4ca" : b < 16 ? C[0] : b < 24 ? C[1] : b < 40 ? C[2] : b < 44 ? C[4] : b < 48 ? C[3] : "#b3b3bb";
      var ch = b < 8 ? -1 : b < 16 ? 0 : b < 24 ? 1 : b < 40 ? 2 : b < 44 ? 4 : b < 48 ? 3 : -1;
      cells.push({ ch: ch, r: el("rect", { x: 180 + b * 10, y: 800, width: 8, height: 30, rx: 2, style: "fill:" + col }, svg) });
    }
    el("text", { x: 500, y: 872, "text-anchor": "middle", "class": "svg-small" }, svg).textContent = "one 64-byte frame";
    var gDot = el("g", {}, svg);
    var K = 3;
    C.forEach(function (c, i) {
      for (var k = 0; k < K; k++) {
        dots.push({ i: i, k: k, halo: el("circle", { r: 12, opacity: 0.16, style: "fill:" + c }, gDot), core: el("circle", { r: 5.5, style: "fill:" + c }, gDot) });
      }
    });
    var senseDots = [];
    for (var k = 0; k < K; k++) {
      senseDots.push({ k: k, halo: el("circle", { r: 10, fill: "none", "stroke-width": 1.4, "stroke-dasharray": "2 2", style: "stroke:" + SENSE }, gDot), core: el("circle", { r: 3.6, fill: "none", "stroke-width": 1.5, style: "stroke:" + SENSE }, gDot) });
    }
    var branchDots = [];
    for (var i = 0; i < 5; i++) {
      branchDots.push({ i: i, halo: el("circle", { r: 7, fill: "none", "stroke-width": 1, "stroke-dasharray": "1.5 2", style: "stroke:" + SENSE }, gDot), core: el("circle", { r: 2.8, fill: "none", "stroke-width": 1.3, style: "stroke:" + SENSE }, gDot) });
    }
    var SPEED = 0.11;
    scene(svg, function (t) {
      for (var i = 0; i < 5; i++) {
        var d = pathD(function (u) { return P(i, u, t); }, 110);
        lines[i].setAttribute("d", d); ghosts[i].setAttribute("d", d);
      }
      var dMain = pathD(function (u) { return PSense(Math.min(u, 0.7), t, -1); }, 90);
      senseMain.setAttribute("d", dMain); senseGhost.setAttribute("d", dMain);
      branches.forEach(function (br, i) {
        br.setAttribute("d", pathD(function (u) { return PSense(0.7 + 0.3 * u, t, i); }, 40));
      });
      var flash = 0, inChip = 0;
      dots.forEach(function (o) {
        var u = frac(t * SPEED + o.k / K);          /* same u for all five: lockstep */
        var p = P(o.i, u, t);
        var vis = smooth(0, 0.04, u) * (1 - smooth(0.97, 1, u));
        o.core.setAttribute("cx", p[0]); o.core.setAttribute("cy", p[1]); o.core.setAttribute("opacity", vis);
        o.halo.setAttribute("cx", p[0]); o.halo.setAttribute("cy", p[1]); o.halo.setAttribute("opacity", 0.16 * vis);
        if (o.i === 0) {
          flash = Math.max(flash, Math.exp(-u * 9) , Math.exp(-(1 - u) * 60));
          inChip = Math.max(inChip, smooth(0.57, 0.62, u) * (1 - smooth(0.68, 0.73, u)));
        }
      });
      senseDots.forEach(function (o) {
        var u = frac(t * SPEED + o.k / K);
        var uMain = Math.min(u, 0.7);
        var p = PSense(uMain, t, -1);
        var vis = smooth(0, 0.04, u) * (1 - smooth(0.68, 0.74, u));
        o.core.setAttribute("cx", p[0]); o.core.setAttribute("cy", p[1]); o.core.setAttribute("opacity", vis);
        o.halo.setAttribute("cx", p[0]); o.halo.setAttribute("cy", p[1]); o.halo.setAttribute("opacity", 0.85 * vis);
      });
      /* one spark per field, in step, after the thread has passed the chip */
      var uB = frac(t * SPEED);
      var visB = smooth(0.7, 0.76, uB) * (1 - smooth(0.97, 1, uB));
      branchDots.forEach(function (o) {
        var p = PSense(Math.max(uB, 0.7), t, o.i);
        o.core.setAttribute("cx", p[0]); o.core.setAttribute("cy", p[1]); o.core.setAttribute("opacity", visB);
        o.halo.setAttribute("cx", p[0]); o.halo.setAttribute("cy", p[1]); o.halo.setAttribute("opacity", 0.8 * visB);
      });
      cells.forEach(function (c) { c.r.setAttribute("opacity", (0.26 + 0.74 * flash * (c.ch < 0 ? 0.75 : 1)).toFixed(3)); });
      lanes.forEach(function (l) { l.setAttribute("opacity", (0.35 + 0.65 * inChip).toFixed(3)); });
      die.setAttribute("fill", inChip > 0.5 ? "#232330" : "#1b1b1d");
    });
  })();

  /* ---------- contrast: ordinary code vs Λ* ---------- */
  function mini(id, keepAll) {
    var svg = document.getElementById(id); if (!svg) return;
    var SENSE = "var(--sense)";
    var XS = [50, 114, 178, 242, 306];
    var XS_S = 370;
    var defs = el("defs", {}, svg);
    function P(i, u, t) {
      var xe = 210 + (i - 2) * 12;
      if (u <= 0.75) {
        var s = u / 0.75, c = smooth(0, 0.95, s);
        var A = 18 * Math.sin(Math.PI * s) * c;
        return [lerp(XS[i], xe, c) + A * Math.sin(TAU * 1.4 * s - 1.5 * t + i * TAU / 5), 40 + 290 * s];
      }
      return [xe, 330 + 60 * (u - 0.75) / 0.25];
    }
    function PSense(u, t) {
      var xe = 210;
      if (u <= 0.75) {
        var s = u / 0.75, c = smooth(0, 0.95, s);
        var A = 18 * Math.sin(Math.PI * s) * c;
        var w = A * Math.sin(TAU * 1.4 * s - 1.5 * t + Math.PI) + 8 * Math.sin(TAU * s - t);
        return [lerp(XS_S, xe, c) + w, 40 + 290 * s];
      }
      /* after arriving, dissolve across the five lanes rather than taking a sixth */
      var s3 = (u - 0.75) / 0.25;
      return [xe + 24 * Math.sin(TAU * 0.5 * s3), 330 + 60 * s3];
    }
    var lines = [], dots = [], fadeAt = [];
    C.forEach(function (c, i) {
      el("circle", { cx: XS[i], cy: 32, r: 4, style: "fill:" + c }, svg);
      var lost = !keepAll && i !== 0;
      var end = 0.22 + i * 0.07;        /* where each lost stream has faded away (as a fraction of the path) */
      fadeAt.push(lost ? end : 2);
      var stroke = "stroke:" + c;
      if (lost) {
        var g = el("linearGradient", { id: id + "g" + i, gradientUnits: "userSpaceOnUse", x1: 0, y1: 40, x2: 0, y2: 40 + 290 * end / 0.75 }, defs);
        el("stop", { offset: "0", "stop-opacity": 1, style: "stop-color:" + c }, g);
        el("stop", { offset: "1", "stop-opacity": 0, style: "stop-color:" + c }, g);
        stroke = "stroke:url(#" + id + "g" + i + ")";
      }
      lines.push(el("path", { fill: "none", "stroke-width": 3, "stroke-linecap": "round", style: stroke }, svg));
    });
    el("circle", { cx: XS_S, cy: 32, r: 4, fill: "none", "stroke-width": 1.5, "stroke-dasharray": "2 2", style: "stroke:" + SENSE }, svg);
    var senseFade = keepAll ? 2 : 0.20 + 5 * 0.07;
    var senseStroke = "stroke:" + SENSE;
    if (!keepAll) {
      var gs = el("linearGradient", { id: id + "gs", gradientUnits: "userSpaceOnUse", x1: 0, y1: 40, x2: 0, y2: 40 + 290 * senseFade / 0.75 }, defs);
      el("stop", { offset: "0", "stop-opacity": 1, style: "stop-color:" + SENSE }, gs);
      el("stop", { offset: "1", "stop-opacity": 0, style: "stop-color:" + SENSE }, gs);
      senseStroke = "stroke:url(#" + id + "gs)";
    }
    var senseLine = el("path", { fill: "none", "stroke-width": 2, "stroke-linecap": "round", "stroke-dasharray": "3 6", style: senseStroke }, svg);
    el("rect", { x: 150, y: 330, width: 120, height: 80, rx: 14, fill: "#ffffff", stroke: "#d4d4cf", "stroke-width": 1.5 }, svg);
    el("rect", { x: 168, y: 344, width: 84, height: 52, rx: 8, fill: "#1b1b1d" }, svg);
    var lanes = C.map(function (c, i) {
      return el("rect", { x: 210 + (i - 2) * 12 - 2.5, y: 350, width: 5, height: 40, rx: 2.5, style: "fill:" + c, opacity: (keepAll || i === 0) ? 1 : 0.08 }, svg);
    });
    el("text", { x: 210, y: 445, "text-anchor": "middle", "class": "svg-small" }, svg).textContent = keepAll ? "six of six arrive" : "one of six arrives";
    C.forEach(function (c, i) {
      for (var k = 0; k < 2; k++) dots.push({ i: i, k: k, e: el("circle", { r: 5, style: "fill:" + c }, svg) });
    });
    var senseDots = [];
    for (var k = 0; k < 2; k++) senseDots.push({ k: k, e: el("circle", { r: 3.4, fill: "none", "stroke-width": 1.4, style: "stroke:" + SENSE }, svg) });
    scene(svg, function (t) {
      for (var i = 0; i < 5; i++) {
        var lim = Math.min(1, fadeAt[i]);   /* a lost stream is drawn only until it has faded out */
        lines[i].setAttribute("d", pathD(function (u) { return P(i, u * lim, t); }, 70));
      }
      var slim = Math.min(1, senseFade);
      senseLine.setAttribute("d", pathD(function (u) { return PSense(u * slim, t); }, 70));
      dots.forEach(function (o) {
        var u = frac(t * 0.14 + o.k / 2);
        var p = P(o.i, u, t);
        var vis = smooth(0, 0.05, u) * (1 - smooth(0.9, 0.98, u));
        if (fadeAt[o.i] < 2) vis *= 1 - smooth(fadeAt[o.i] * 0.5, fadeAt[o.i], u);
        o.e.setAttribute("cx", p[0]); o.e.setAttribute("cy", p[1]); o.e.setAttribute("opacity", vis.toFixed(3));
      });
      senseDots.forEach(function (o) {
        var u = frac(t * 0.14 + o.k / 2);
        var p = PSense(u, t);
        var vis = smooth(0, 0.05, u) * (1 - smooth(0.9, 0.98, u));
        if (senseFade < 2) vis *= 1 - smooth(senseFade * 0.5, senseFade, u);
        o.e.setAttribute("cx", p[0]); o.e.setAttribute("cy", p[1]); o.e.setAttribute("opacity", vis.toFixed(3));
      });
    });
  }

  mini("lossy", false);
  mini("whole", true);

  /* ---------- one form, all the way down ---------- */
  (function () {
    var svg = document.getElementById("depths"); if (!svg) return;
    var spots = [{ x: 150, y: 140, s: 1 }, { x: 400, y: 190, s: 0.82 }, { x: 640, y: 236, s: 0.67 }, { x: 860, y: 276, s: 0.55 }];
    var names = ["written", "checked", "running", "recorded"];
    var conn = el("path", { fill: "none", stroke: "#d8d8d3", "stroke-width": 1.5, "stroke-dasharray": "2 8", "stroke-linecap": "round",
      d: "M150 140 C 270 140, 290 190, 400 190 S 540 236, 640 236 S 780 276, 860 276" }, svg);
    var spark = el("circle", { r: 5, fill: "#1b1b1d" }, svg);
    var groups = spots.map(function (sp, n) {
      var g = el("g", { transform: "translate(" + sp.x + " " + sp.y + ") scale(" + sp.s + ")" }, svg);
      el("circle", { cx: 0, cy: 0, r: 96, fill: "#ffffff", stroke: "#e6e6e1", "stroke-width": 1.5 / sp.s }, g);
      var ps = C.map(function (c) { return el("path", { fill: "none", "stroke-width": 3.2 / sp.s * 0.9, "stroke-linecap": "round", style: "stroke:" + c }, g); });
      var senseP = el("path", { fill: "none", "stroke-width": 2 / sp.s, "stroke-linecap": "round", "stroke-dasharray": (3 / sp.s) + " " + (6 / sp.s), style: "stroke:var(--sense)" }, g);
      el("text", { x: 0, y: 132 / 1, "text-anchor": "middle", "class": "svg-label", style: "font-size:calc(var(--dl, 17px) / " + sp.s + ")" }, g).textContent = names[n];
      return { g: g, ps: ps, senseP: senseP, ring: g.firstChild };
    });
    var len = conn.getTotalLength ? conn.getTotalLength() : 0;
    scene(svg, function (t) {
      groups.forEach(function (G) {
        G.ps.forEach(function (p, i) {
          p.setAttribute("d", pathD(function (u) {
            var x = -64 + 128 * u, env = Math.sin(Math.PI * u);
            return [x, 30 * env * Math.sin(TAU * 1.5 * u - 1.2 * t + i * TAU / 5) + (i - 2) * 3 * (1 - env)];
          }, 48));
        });
        G.senseP.setAttribute("d", pathD(function (u) {
          var x = -64 + 128 * u, env = Math.sin(Math.PI * u);
          return [x, 30 * env * Math.sin(TAU * 1.5 * u - 1.2 * t + Math.PI)];
        }, 48));
      });
      if (len) {
        var f = frac(t * 0.16), pt = conn.getPointAtLength(f * len);
        spark.setAttribute("cx", pt.x); spark.setAttribute("cy", pt.y);
        spark.setAttribute("opacity", (smooth(0, 0.06, f) * (1 - smooth(0.94, 1, f))).toFixed(3));
      }
    });
  })();

  /* ---------- energy you can see (illustrative) ---------- */
  (function () {
    var svg = document.getElementById("gauge"); if (!svg) return;
    var input = document.getElementById("work"), verdict = document.getElementById("verdict");
    var X0 = 80, W = 840, BUDGET = 0.68, N = 30, gap = 4, bw = (W - gap * (N - 1)) / N;
    el("rect", { x: X0 - 10, y: 96, width: W + 20, height: 64, rx: 20, fill: "#ffffff", stroke: "#e2e2dd", "stroke-width": 1.5 }, svg);
    var blocks = [];
    for (var b = 0; b < N; b++) blocks.push(el("rect", { x: X0 + b * (bw + gap), y: 108, width: bw, height: 40, rx: 6 }, svg));
    var bx = X0 + W * BUDGET - gap / 2;
    el("line", { x1: bx, y1: 70, x2: bx, y2: 186, stroke: "#1b1b1d", "stroke-width": 2, "stroke-dasharray": "1 6", "stroke-linecap": "round" }, svg);
    el("text", { x: bx, y: 56, "text-anchor": "middle", "class": "svg-label" }, svg).textContent = "budget";
    var badge = el("g", { transform: "translate(500 222)" }, svg);
    var badgeBg = el("rect", { x: -150, y: -22, width: 300, height: 44, rx: 22 }, badge);
    var badgeTx = el("text", { x: 0, y: 6, "text-anchor": "middle", style: "font:600 18px var(--sans);fill:#fff" }, badge);
    var manual = false, value = parseFloat(input.value) / 100;
    input.addEventListener("input", function () { manual = true; value = parseFloat(input.value) / 100; paint(); });
    var core = null;
    svg.addEventListener("lstar:core", function (e) { core = e.detail; paint(); });
    function paint() {
      var fill = 0.08 + 0.92 * value, on = Math.round(fill * N), over = fill > BUDGET + 1e-6, st = null;
      if (core) { st = core.budgetBar(Math.round(value * 1000), N, Math.round(BUDGET * 1000)); over = st[N] === 1; }
      blocks.forEach(function (r, b) {
        var lit = st ? st[b] > 0 : b < on, past = st ? st[b] === 2 || (!lit && (b + 0.5) / N > BUDGET) : (b + 0.5) / N > BUDGET;
        r.style.fill = !lit ? "#ededea" : past ? "var(--joule)" : "var(--flux)";
        r.setAttribute("opacity", lit ? (past ? 1 : 0.55 + 0.45 * b / N).toFixed(2) : 1);
      });
      badgeBg.style.fill = over ? "var(--joule-ink)" : "var(--flux-ink)";
      badgeTx.textContent = over ? "Refused before it runs" : "Fits the budget";
      var msg = over ? "Over budget. The compiler refuses this build before it runs." : "Within budget. The build goes ahead.";
      if (verdict.textContent !== msg) verdict.textContent = msg;
      verdict.classList.toggle("over", over);
    }
    scene(svg, function (t) {
      if (!manual && !STILL) {
        value = 0.25 + 0.6 * (0.5 - 0.5 * Math.cos(TAU * t / 11));
        input.value = Math.round(value * 100);
      }
      paint();
    });
  })();

  /* ---------- every layer replaceable ---------- */
  (function () {
    var svg = document.getElementById("stack"); if (!svg) return;
    var names = ["power-on", "kernel", "compiler", "language", "your program"];
    var dotc = ["#9a9aa2", C[1], C[2], C[0], C[4]];
    var plates = names.map(function (nm, k) {
      var y = 400 - k * 82;
      var g = el("g", {}, svg);
      el("rect", { x: 230, y: y + 6, width: 540, height: 62, rx: 18, fill: "#000", opacity: 0.04 }, g);
      var r = el("rect", { x: 230, y: y, width: 540, height: 62, rx: 18, fill: "#ffffff", stroke: "#dcdcd6", "stroke-width": 1.5 }, g);
      el("circle", { cx: 268, cy: y + 31, r: 7, style: "fill:" + dotc[k] }, g);
      el("text", { x: 292, y: y + 37, "class": "svg-label", style: "fill:#1b1b1d" }, g).textContent = nm;
      return { g: g, r: r };
    });
    var inG = el("g", { opacity: 0 }, svg);
    var inR = el("rect", { x: 230, y: 0, width: 540, height: 62, rx: 18, fill: "#ffffff", stroke: "#4a56d6", "stroke-width": 2, "stroke-dasharray": "6 6" }, inG);
    var inD = el("circle", { cx: 268, cy: 31, r: 7 }, inG);
    var inT = el("text", { x: 292, y: 37, "class": "svg-label", style: "fill:#4a56d6" }, inG);
    function incoming(k, dx, op) {
      inR.setAttribute("y", 400 - k * 82); inD.setAttribute("cy", 400 - k * 82 + 31); inT.setAttribute("y", 400 - k * 82 + 37);
      inD.style.fill = dotc[k]; inT.textContent = "new " + names[k];
      inG.setAttribute("transform", "translate(" + dx.toFixed(1) + " 0)"); inG.setAttribute("opacity", op.toFixed(3));
    }
    var PER = 3.6;
    scene(svg, function (t) {
      var cyc = Math.floor(t / PER), ph = frac(t / PER), active = ((cyc % 5) + 5) % 5;
      plates.forEach(function (p, k) {
        var dx = 0, op = 1, hl = 0;
        if (k === active && !STILL) {
          if (ph < 0.32) { var s = smooth(0, 0.32, ph); dx = 420 * s; op = 1 - s; }
          else if (ph < 0.48) { op = 0; }
          else if (ph < 0.8) { var s2 = smooth(0.48, 0.8, ph); op = 0; incoming(k, -420 * (1 - s2), s2); }
          else { op = 0; incoming(k, 0, 1); hl = 1 - smooth(0.8, 1, ph); if (ph > 0.97) { op = 1; inG.setAttribute("opacity", 0); } }
          if (ph < 0.48) inG.setAttribute("opacity", 0);
        }
        if (STILL && k === 2) { dx = 200; op = 0.3; incoming(2, -50, 1); }
        p.g.setAttribute("transform", "translate(" + dx.toFixed(1) + " 0)");
        p.g.setAttribute("opacity", op.toFixed(3));
        p.r.setAttribute("stroke", hl > 0.01 ? "#4a56d6" : "#dcdcd6");
        p.r.setAttribute("stroke-width", (1.5 + hl).toFixed(2));
      });
    });
  })();

  /* ================= inner pages ================= */
  var NARROW = window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
  function txt(parent, x, y, s, cls, extra) {
    var a = { x: x, y: y, "class": cls || "svg-label" };
    for (var k in extra || {}) a[k] = extra[k];
    var e = el("text", a, parent); e.textContent = s; return e;
  }
  var INK = ["var(--root-ink)", "var(--flux-ink)", "var(--epist-ink)", "var(--tempo-ink)", "var(--joule-ink)"];
  var TECH = ["@root", "@flux", "@epist", "@tempo", "@joule"];
  var PLAIN = ["structure", "representation", "evidence", "order and time", "energy"];

  /* channel model: one region, six channels; five lanes in lockstep, @sense riding across */
  (function () {
    var svg = document.getElementById("tiers"); if (!svg) return;
    var W = NARROW ? 560 : 1000, H = 470, fs = NARROW ? 21 : 17;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var rx0 = NARROW ? 10 : 40, rx1 = NARROW ? 170 : 330, lx0 = NARROW ? 220 : 420, lx1 = W - (NARROW ? 10 : 30);
    var ys = [70, 150, 230, 310, 390];
    el("rect", { x: rx0, y: 40, width: rx1 - rx0, height: 380, rx: 22, fill: "#ffffff", stroke: "#e2e2dd", "stroke-width": 1.5 }, svg);
    txt(svg, rx0 + 22, 76, "region", "svg-tiny", { style: "font-size:" + (fs - 3) + "px" });
    var bars = [];
    for (var b = 0; b < 9; b++) {
      var w = (rx1 - rx0 - 44) * [0.8, 0.55, 0.7, 0.4, 0.75, 0.6, 0.5, 0.68, 0.3][b];
      bars.push(el("rect", { x: rx0 + 22 + (b % 3 === 1 ? 18 : 0), y: 100 + b * 34, width: w, height: 12, rx: 6, fill: "#e6e6e2" }, svg));
    }
    var dots = [];
    C.forEach(function (c, i) {
      var y = ys[i];
      el("path", { d: "M" + rx1 + " " + (230) + " C " + (rx1 + 50) + " 230, " + (lx0 - 60) + " " + y + ", " + lx0 + " " + y, fill: "none", "stroke-width": 2, opacity: 0.35, style: "stroke:" + c }, svg);
      el("line", { x1: lx0, y1: y, x2: lx1, y2: y, "stroke-width": 3, "stroke-linecap": "round", opacity: 0.9, style: "stroke:" + c }, svg);
      txt(svg, lx0, y - 16, TECH[i], "svg-mono", { style: "fill:" + INK[i] + ";font-weight:600;font-size:" + (fs) + "px" });
      txt(svg, lx0 + (NARROW ? 88 : 80), y - 16, PLAIN[i], "svg-tiny", { style: "font-size:" + (fs - 2) + "px" });
      for (var k = 0; k < 3; k++) dots.push({ i: i, k: k, e: el("circle", { r: 5.5, style: "fill:" + c }, svg) });
    });
    var sense = el("path", { fill: "none", stroke: "#1b1b1d", "stroke-width": 1.6, "stroke-dasharray": "2 7", "stroke-linecap": "round", opacity: 0.55 }, svg);
    var sx0 = lx0 + (lx1 - lx0) * 0.55;
    var capX = NARROW ? (lx0 + lx1) / 2 : lx0;
    var capA = NARROW ? "middle" : "start";
    var capS = "font-size:" + (fs - 3) + "px";
    txt(svg, capX, 428, "@sense rides across,", "svg-tiny", { style: capS, "text-anchor": capA });
    txt(svg, capX, 448, "packed into the same fields", "svg-tiny", { style: capS, "text-anchor": capA });
    scene(svg, function (t) {
      dots.forEach(function (o) {
        var u = frac(t * 0.12 + o.k / 3);
        o.e.setAttribute("cx", lerp(lx0, lx1, u)); o.e.setAttribute("cy", ys[o.i]);
        o.e.setAttribute("opacity", (smooth(0, 0.06, u) * (1 - smooth(0.92, 1, u))).toFixed(3));
      });
      var row = Math.floor(frac(t * 0.12) * 9);
      bars.forEach(function (r, n) { r.setAttribute("fill", n === row ? "#c9cdf3" : "#e6e6e2"); });
      sense.setAttribute("d", pathD(function (u) {
        var y = lerp(40, 420, u);
        return [sx0 + 26 * Math.sin(TAU * 1.5 * u - 1.2 * t), y];
      }, 60));
    });
  })();

  /* 64-byte frame as an 8 x 8 byte map */
  (function () {
    var svg = document.getElementById("bytemap"); if (!svg) return;
    var W = NARROW ? 560 : 1000, P = NARROW ? 42 : 56, gx = NARROW ? 36 : 230, gy = 20, fs = NARROW ? 19 : 16;
    var H = gy + 8 * P + 20;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var ROWS = [
      ["header", "magic LIQB, version, kind", "#c4c4ca", "#5e5e63"], ["@root", "structure", C[0], INK[0]], ["@flux", "representation", C[1], INK[1]],
      ["@epist μ", "evidence for", C[2], INK[2]], ["@epist λ", "evidence against", "#b18ae6", INK[2]], ["@joule · @tempo", "energy, then time", null, "#5e5e63"],
      ["integrity", "16-byte prefix", "#9d9da6"], ["", "", "#9d9da6"]];
    var cells = [];
    for (var r = 0; r < 8; r++) {
      txt(svg, gx - 12, gy + r * P + P / 2 + 5, (r * 8 < 10 ? "0" : "") + r * 8, "svg-tiny", { "text-anchor": "end", style: "font-family:var(--mono);font-size:" + (fs - 3) + "px" });
      for (var k = 0; k < 8; k++) {
        var col = (r === 0 && k < 4) ? "#6c6c72" : ROWS[r][2] || (k < 4 ? C[4] : C[3]);   /* little-endian: bytes 40–43 carry the cost fields, 44–47 the time fields */
        var rc = el("rect", { x: gx + k * P, y: gy + r * P, width: P - 5, height: P - 5, rx: NARROW ? 7 : 9, style: "fill:" + col }, svg);
        cells.push(rc);
        if (r === 0 && k < 4) txt(svg, gx + k * P + (P - 5) / 2, gy + P / 2 + 3, "LIQB"[k], "svg-mono", { "text-anchor": "middle", style: "fill:#fff;font-weight:700;font-size:" + (fs + 2) + "px" });
      }
      if (ROWS[r][0]) {
        var lx = gx + 8 * P + (NARROW ? 14 : 24), ly = gy + r * P + P / 2;
        var span = r === 6 ? P / 2 : 0;
        txt(svg, lx, ly + span - 1 + (NARROW ? 0 : -2), ROWS[r][0], "svg-mono", { style: "font-weight:600;font-size:" + fs + "px;fill:" + (ROWS[r][3] || "#5e5e63") });
        var rng = r * 8 + "–" + (r === 6 ? 64 : r * 8 + 8);
        txt(svg, lx, ly + span + fs + (NARROW ? 0 : -2), NARROW ? rng : ROWS[r][1] + "  ·  " + rng, "svg-tiny", { style: "font-size:" + (fs - 3) + "px" });
      }
    }
    scene(svg, function (t) {
      var at = Math.floor(frac(t * 0.09) * 64);
      cells.forEach(function (c, n) {
        var d = (at - n + 64) % 64;
        c.setAttribute("opacity", (0.42 + 0.58 * Math.exp(-d / 6)).toFixed(3));
      });
    });
  })();

  /* meter grades that never promote */
  (function () {
    var svg = document.getElementById("grades"); if (!svg) return;
    var G = [["est_j", "modelled", C[3], INK[3]], ["reported_j", "counter", C[0], INK[0]], ["measured_j", "shunt", C[1], INK[1]]];
    var W = NARROW ? 560 : 1000, H = NARROW ? 470 : 220, fs = NARROW ? 22 : 18;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var pos = NARROW ? [[280, 70], [280, 235], [280, 400]] : [[170, 100], [500, 100], [830, 100]];
    var bw = NARROW ? 300 : 230, bh = 70;
    G.forEach(function (g, i) {
      var x = pos[i][0], y = pos[i][1];
      el("rect", { x: x - bw / 2, y: y - bh / 2, width: bw, height: bh, rx: 35, fill: "#ffffff", "stroke-width": 2, style: "stroke:" + g[2] }, svg);
      txt(svg, x, y + 2, g[0], "svg-mono", { "text-anchor": "middle", style: "font-weight:600;font-size:" + fs + "px;fill:" + g[3] });
      txt(svg, x, y + 24, g[1], "svg-tiny", { "text-anchor": "middle", style: "font-size:" + (fs - 5) + "px" });
    });
    var marks = [];
    for (var i = 0; i < 2; i++) {
      var a = pos[i], b = pos[i + 1];
      var x1 = NARROW ? a[0] : a[0] + bw / 2 + 14, y1 = NARROW ? a[1] + bh / 2 + 12 : a[1], x2 = NARROW ? b[0] : b[0] - bw / 2 - 14, y2 = NARROW ? b[1] - bh / 2 - 12 : b[1];
      el("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: "#c9c9c4", "stroke-width": 2, "stroke-dasharray": "3 6", "stroke-linecap": "round" }, svg);
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var g2 = el("g", { transform: "translate(" + mx + " " + my + ")" }, svg);
      el("circle", { r: 17, fill: "#ffffff", stroke: "var(--joule)", "stroke-width": 2 }, g2);
      el("path", { d: "M-6 -6 L6 6 M6 -6 L-6 6", stroke: "var(--joule)", "stroke-width": 2.4, "stroke-linecap": "round" }, g2);
      marks.push(g2);
    }
    txt(svg, W / 2, NARROW ? 160 : 190, "a weaker grade never stands in for a stronger one", "svg-tiny", { "text-anchor": "middle", style: "font-size:" + (fs - 4) + "px" + (NARROW ? ";display:none" : "") });
    scene(svg, function (t) {
      marks.forEach(function (m, i) {
        var p = 1 + 0.08 * Math.max(0, Math.sin(TAU * (t * 0.25 - i * 0.5)));
        var tr = m.getAttribute("transform").replace(/ scale\([^)]*\)/, "");
        m.setAttribute("transform", tr + " scale(" + p.toFixed(3) + ")");
      });
    });
  })();

  /* seven interpreters, one hash */
  (function () {
    var svg = document.getElementById("seven"); if (!svg) return;
    var names = ["CPython 3.10", "CPython 3.11", "CPython 3.12", "CPython 3.13", "CPython 3.14", "CPython 3.15", "PyPy"];
    var W = NARROW ? 560 : 1000, H = 380, fs = NARROW ? 19 : 15;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var px0 = NARROW ? 10 : 60, pw = NARROW ? 190 : 210, hx = NARROW ? 420 : 760, hy = 190;
    var paths = [];
    names.forEach(function (n, i) {
      var y = 40 + i * 50;
      el("rect", { x: px0, y: y - 18, width: pw, height: 36, rx: 18, fill: "#ffffff", stroke: "#e2e2dd", "stroke-width": 1.5 }, svg);
      txt(svg, px0 + 18, y + 5, n, "svg-mono", { style: "font-size:" + fs + "px" });
      paths.push(el("path", { d: "M" + (px0 + pw) + " " + y + " C " + (px0 + pw + 120) + " " + y + ", " + (hx - 160) + " " + hy + ", " + (hx - 70) + " " + hy, fill: "none", stroke: "#d6d6d1", "stroke-width": 1.6 }, svg));
    });
    el("circle", { cx: hx, cy: hy, r: 70, fill: "#17171a" }, svg);
    txt(svg, hx, hy - 6, "96c44420…", "svg-mono", { "text-anchor": "middle", style: "fill:#fff;font-weight:600;font-size:" + (fs + 1) + "px" });
    txt(svg, hx, hy + 18, "one compiler", "svg-tiny", { "text-anchor": "middle", style: "fill:#b9b9c2;font-size:" + (fs - 2) + "px" });
    var dots = paths.map(function () { return el("circle", { r: 5, fill: "var(--flux)" }, svg); });
    var lens = paths.map(function (p) { return p.getTotalLength ? p.getTotalLength() : 0; });
    scene(svg, function (t) {
      var u = frac(t * 0.22);
      dots.forEach(function (d, i) {
        if (!lens[i]) return;
        var pt = paths[i].getPointAtLength(u * lens[i]);
        d.setAttribute("cx", pt.x); d.setAttribute("cy", pt.y);
        d.setAttribute("opacity", (smooth(0, 0.08, u) * (1 - smooth(0.9, 1, u))).toFixed(3));
      });
    });
  })();

  /* seed -> c1a -> c1b -> c1c, fixed point */
  (function () {
    var svg = document.getElementById("chain"); if (!svg) return;
    var W = NARROW ? 560 : 1000, H = 170, fs = NARROW ? 20 : 17;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var N = ["seed", "c1a", "c1b", "c1c"], step = (W - 40) / 4, nw = NARROW ? 110 : 170;
    var xs = N.map(function (_, i) { return 20 + step * i + step / 2; });
    var pulses = [];
    N.forEach(function (n, i) {
      if (i) {
        el("line", { x1: xs[i - 1] + nw / 2 + 6, y1: 70, x2: xs[i] - nw / 2 - 10, y2: 70, stroke: "#c9c9c4", "stroke-width": 2 }, svg);
        el("path", { d: "M" + (xs[i] - nw / 2 - 16) + " 64 L" + (xs[i] - nw / 2 - 8) + " 70 L" + (xs[i] - nw / 2 - 16) + " 76", fill: "none", stroke: "#c9c9c4", "stroke-width": 2 }, svg);
      }
      var fp = i >= 2;
      pulses.push(el("rect", { x: xs[i] - nw / 2, y: 40, width: nw, height: 60, rx: 30, fill: fp ? "#17171a" : "#ffffff", stroke: fp ? "#17171a" : "#e2e2dd", "stroke-width": 1.5 }, svg));
      txt(svg, xs[i], 76, n, "svg-mono", { "text-anchor": "middle", style: "font-weight:600;font-size:" + fs + "px;fill:" + (fp ? "#fff" : "#1b1b1d") });
    });
    el("path", { d: "M" + (xs[2] - nw / 2 + 10) + " 116 Q " + ((xs[2] + xs[3]) / 2) + " 140, " + (xs[3] + nw / 2 - 10) + " 116", fill: "none", stroke: "var(--flux)", "stroke-width": 2 }, svg);
    txt(svg, (xs[2] + xs[3]) / 2, 160, "identical · fixed point", "svg-tiny", { "text-anchor": "middle", style: "fill:var(--ok);font-weight:600;font-size:" + (fs - 3) + "px" });
    scene(svg, function (t) {
      var a = Math.floor(frac(t * 0.3) * 4);
      pulses.forEach(function (p, i) { p.setAttribute("stroke-width", i === a ? 3.5 : 1.5); p.setAttribute("stroke", i === a ? "#4a56d6" : (i >= 2 ? "#17171a" : "#e2e2dd")); });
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
    var items = document.querySelectorAll(".lead, .stage, .pair, .close, .page-hero, .cards2, .compare, .code-stack, .gates, .reader, .refs-x, .timeline, .hashes, .grade-cards, .deps, .chan-cards, .refusals");
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(items, function (n) { n.classList.add("reveal"); ro.observe(n); });
  }
}
