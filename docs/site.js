/* Λ* landing page animations. Hand-made SVG, plain JavaScript, no dependencies.
   Every frame is a pure function of time t, so the drawing is deterministic.
   ?t=<seconds> freezes the clock at t (used for previews). */
(function () {
  "use strict";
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
    [["braid", "120 60 760 830"], ["stack", "190 60 620 420"], ["gauge", "60 40 880 210"], ["depths", "40 20 920 340"]].forEach(function (v) {
      var s = document.getElementById(v[0]); if (s) s.setAttribute("viewBox", v[1]);
    });
  }
  function scene(svg, draw) { if (svg) scenes.push({ svg: svg, draw: draw, visible: true }); }

  /* ---------- hero threads ---------- */
  (function () {
    var svg = document.getElementById("hero-threads"); if (!svg) return;
    var lines = C.map(function (c) { return el("path", { fill: "none", "stroke-width": 2, "stroke-linecap": "round", style: "stroke:" + c }, svg); });
    scene(svg, function (t) {
      lines.forEach(function (p, i) {
        p.setAttribute("d", pathD(function (u) {
          var x = u * 1440;
          var env = Math.sin(Math.PI * u);
          var y = 300 + (i - 2) * 26 * (1 - 0.7 * env) + 60 * env * Math.sin(TAU * (1.3 * u) - 0.35 * t + i * TAU / 5);
          return [x, y];
        }, 120));
      });
    });
  })();

  /* ---------- centerpiece: five channels to silicon ---------- */
  (function () {
    var svg = document.getElementById("braid"); if (!svg) return;
    var XS = [140, 320, 500, 680, 860];
    var TARGET = [300, 380, 500, 600, 640];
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
    var gGhost = el("g", { opacity: 0.09 }, svg), gLine = el("g", {}, svg);
    var ghosts = [], lines = [], dots = [];
    C.forEach(function (c, i) {
      el("text", { x: XS[i], y: 52, "text-anchor": "middle", "class": "svg-label top" }, svg).textContent = WORDS[i];
      el("circle", { cx: XS[i], cy: 84, r: 4, style: "fill:" + c }, svg);
      ghosts.push(el("path", { "class": "gh", fill: "none", "stroke-width": 12, "stroke-linecap": "round", style: "stroke:" + c }, gGhost));
      lines.push(el("path", { "class": "ln", fill: "none", "stroke-width": 3, "stroke-linecap": "round", opacity: 0.9, style: "stroke:" + c }, gLine));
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
    /* frame */
    var cells = [];
    for (var b = 0; b < 64; b++) {
      var col = b < 8 ? "#c4c4ca" : b < 16 ? C[0] : b < 24 ? C[1] : b < 40 ? C[2] : b < 44 ? C[3] : b < 48 ? C[4] : "#b3b3bb";
      var ch = b < 8 ? -1 : b < 16 ? 0 : b < 24 ? 1 : b < 40 ? 2 : b < 44 ? 3 : b < 48 ? 4 : -1;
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
    var SPEED = 0.11;
    scene(svg, function (t) {
      for (var i = 0; i < 5; i++) {
        var d = pathD(function (u) { return P(i, u, t); }, 110);
        lines[i].setAttribute("d", d); ghosts[i].setAttribute("d", d);
      }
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
      cells.forEach(function (c) { c.r.setAttribute("opacity", (0.26 + 0.74 * flash * (c.ch < 0 ? 0.75 : 1)).toFixed(3)); });
      lanes.forEach(function (l) { l.setAttribute("opacity", (0.35 + 0.65 * inChip).toFixed(3)); });
      die.setAttribute("fill", inChip > 0.5 ? "#232330" : "#1b1b1d");
    });
  })();

  /* ---------- contrast: ordinary code vs Λ* ---------- */
  function mini(id, keepAll) {
    var svg = document.getElementById(id); if (!svg) return;
    var XS = [70, 140, 210, 280, 350];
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
    el("rect", { x: 150, y: 330, width: 120, height: 80, rx: 14, fill: "#ffffff", stroke: "#d4d4cf", "stroke-width": 1.5 }, svg);
    el("rect", { x: 168, y: 344, width: 84, height: 52, rx: 8, fill: "#1b1b1d" }, svg);
    var lanes = C.map(function (c, i) {
      return el("rect", { x: 210 + (i - 2) * 12 - 2.5, y: 350, width: 5, height: 40, rx: 2.5, style: "fill:" + c, opacity: (keepAll || i === 0) ? 1 : 0.08 }, svg);
    });
    el("text", { x: 210, y: 445, "text-anchor": "middle", "class": "svg-small" }, svg).textContent = keepAll ? "five of five arrive" : "one of five arrives";
    C.forEach(function (c, i) {
      for (var k = 0; k < 2; k++) dots.push({ i: i, k: k, e: el("circle", { r: 5, style: "fill:" + c }, svg) });
    });
    scene(svg, function (t) {
      for (var i = 0; i < 5; i++) {
        var lim = Math.min(1, fadeAt[i]);   /* a lost stream is drawn only until it has faded out */
        lines[i].setAttribute("d", pathD(function (u) { return P(i, u * lim, t); }, 70));
      }
      dots.forEach(function (o) {
        var u = frac(t * 0.14 + o.k / 2);
        var p = P(o.i, u, t);
        var vis = smooth(0, 0.05, u) * (1 - smooth(0.9, 0.98, u));
        if (fadeAt[o.i] < 2) vis *= 1 - smooth(fadeAt[o.i] * 0.5, fadeAt[o.i], u);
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
      el("text", { x: 0, y: 132 / 1, "text-anchor": "middle", "class": "svg-label", style: "font-size:calc(var(--dl, 17px) / " + sp.s + ")" }, g).textContent = names[n];
      return { g: g, ps: ps, ring: g.firstChild };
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
    function paint() {
      var fill = 0.08 + 0.92 * value, on = Math.round(fill * N), over = fill > BUDGET + 1e-6;
      blocks.forEach(function (r, b) {
        var lit = b < on, past = (b + 0.5) / N > BUDGET;
        r.style.fill = !lit ? "#ededea" : past ? "var(--joule)" : "var(--flux)";
        r.setAttribute("opacity", lit ? (past ? 1 : 0.55 + 0.45 * b / N).toFixed(2) : 1);
      });
      badgeBg.style.fill = over ? "var(--joule)" : "var(--flux)";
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

  /* ---------- clock ---------- */
  function drawAll(t) { scenes.forEach(function (s) { if (s.visible) s.draw(t); }); }
  if (STILL) {
    scenes.forEach(function (s) { s.draw(T_STILL); });
    if (FROZEN !== null) window.lambdaStarDrawAt = function (t) { scenes.forEach(function (s) { s.draw(t); }); };
  } else {
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { scenes.forEach(function (s) { if (s.svg === e.target) s.visible = e.isIntersecting; }); });
      }, { rootMargin: "120px" });
      scenes.forEach(function (s) { io.observe(s.svg); });
    }
    var t0 = performance.now();
    scenes.forEach(function (s) { s.draw(0); });
    (function loop(now) { if (!document.hidden) drawAll((now - t0) / 1000); requestAnimationFrame(loop); })(t0);
  }

  /* ---------- gentle reveal ---------- */
  if (!STILL && "IntersectionObserver" in window) {
    var items = document.querySelectorAll(".lead, .stage, .pair, .close");
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(items, function (n) { n.classList.add("reveal"); ro.observe(n); });
  }
})();
