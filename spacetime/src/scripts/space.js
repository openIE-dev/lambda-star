// The two live figures on the Spacetime page. Both read the same files the build drew from, so what moves is the
// test programs' own data. No inline code: this is an external module, and every style change is a class or an SVG
// attribute. ?t=<0..1> freezes the move at t (for stills). Motion follows prefers-reduced-motion.
import moveTxt from "../data/move.txt?raw";
import crossTxt from "../data/crossings.txt?raw";
import fieldTxt from "../data/field.txt?raw";
import { parseMove, parseCrossings, parseField, at, fieldPaths } from "../lib/space.mjs";

const NS = "http://www.w3.org/2000/svg";
const query = new URLSearchParams(location.search);
const frozen = query.has("t") ? Math.min(1, Math.max(0, parseFloat(query.get("t")) || 0)) : null;
const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

// teal (the caterpillar) to violet (the butterfly)
const A = [15, 154, 150], B = [138, 85, 212];
const mix = (t) => `rgb(${A.map((a, k) => Math.round(a + (B[k] - a) * t)).join(",")})`;

function moveFigure() {
  const fig = document.getElementById("move-fig");
  if (!fig) return;
  const g = document.getElementById("mv-now"), slider = document.getElementById("mv-t");
  const play = document.getElementById("mv-play"), read = document.getElementById("mv-read");
  const moves = parseMove(moveTxt), cross = parseCrossings(crossTxt);
  const rings = cross.map((c) => el("circle", { cx: c.x.toFixed(1), cy: c.y.toFixed(1), r: "6", class: "mv-ring" }, g));
  const dots = moves.map(() => el("circle", { r: "6.5", class: "mv-dot" }, g));
  const pos = new Float64Array(moves.length * 2);
  let t = 1, raf = 0, t0 = 0;

  function draw(next) {
    t = next;
    const fill = mix(t);
    moves.forEach((m, k) => {
      const [x, y] = at(m, t);
      pos[2 * k] = x; pos[2 * k + 1] = y;
      dots[k].setAttribute("cx", x.toFixed(1));
      dots[k].setAttribute("cy", y.toFixed(1));
      dots[k].setAttribute("fill", fill);
    });
    let passed = 0;
    cross.forEach((c, k) => {
      const done = Math.max(c.t, c.u) <= t;
      rings[k].classList.toggle("on", done);
      if (done) passed++;
    });
    // the nearest two labels at this instant (the test's check proves this is never 0)
    let best = Infinity;
    for (let i = 0; i < moves.length; i++)
      for (let j = i + 1; j < moves.length; j++) {
        const dx = pos[2 * i] - pos[2 * j], dy = pos[2 * i + 1] - pos[2 * j + 1], d = dx * dx + dy * dy;
        if (d < best) best = d;
      }
    const pct = Math.round(t * 100);
    slider.value = String(Math.round(t * 1000));
    slider.setAttribute("aria-valuetext", `${pct}% of the move, ${passed} of 90 crossings passed`);
    read.textContent = t >= 1
      ? "The whole move: 90 crossings in space, none at one time."
      : `${pct}% of the move. ${passed} of 90 crossings passed. Nearest two labels now: ${Math.sqrt(best).toFixed(1)} grid units apart.`;
  }

  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    fig.classList.remove("playing");
    play.textContent = "Play the move";
  }
  function frame(now) {
    if (!t0) t0 = now;
    const s = Math.min(1, (now - t0) / 7000);
    draw(s * s * (3 - 2 * s));
    if (s < 1) raf = requestAnimationFrame(frame); else stop();
  }
  function start() {
    stop(); t0 = 0;
    fig.classList.add("playing");
    play.textContent = "Pause";
    raf = requestAnimationFrame(frame);
  }

  play.addEventListener("click", () => { if (raf) stop(); else start(); });
  slider.addEventListener("input", () => { stop(); draw(Number(slider.value) / 1000); });

  fig.classList.add("live");
  draw(frozen ?? 1);
  // One entrance: the move plays once when the page opens, unless motion is reduced or the clock is frozen.
  if (frozen === null && !reduced) setTimeout(start, 700);
}

function fieldFigure() {
  const fig = document.getElementById("field-fig");
  if (!fig) return;
  const field = parseField(fieldTxt);
  const groups = [document.getElementById("fd-cat"), document.getElementById("fd-bfy")];
  const read = document.getElementById("field-read");
  const scaleButtons = [...fig.querySelectorAll(".scale-b")], formButtons = [...fig.querySelectorAll(".seg-b")];
  let scale = 6, form = "both";

  function render() {
    groups.forEach((g, f) => {
      g.replaceChildren();
      for (const p of fieldPaths(field, f, scale)) el("path", { d: p.d, "fill-opacity": String(p.o) }, g);
    });
    fig.dataset.show = form;
    scaleButtons.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.scale) === scale)));
    formButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.form === form)));
    const n = 1 << scale;
    const nz = (f) => field[f][scale].filter((x) => x).length;
    const parts = [];
    if (form !== "bfy") parts.push(`Caterpillar: ${nz(0)} blocks not 0.`);
    if (form !== "cat") parts.push(`Butterfly: ${nz(1)} blocks not 0.`);
    read.textContent = `Scale ${scale}: ${n} × ${n} blocks. ${parts.join(" ")}`;
  }
  scaleButtons.forEach((b) => b.addEventListener("click", () => { scale = Number(b.dataset.scale); render(); }));
  formButtons.forEach((b) => b.addEventListener("click", () => { form = b.dataset.form; render(); }));
  fig.classList.add("live");
}

moveFigure();
fieldFigure();
