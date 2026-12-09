/* "Probe the field": the frames the Λ* program plate wrote, read here. Pick a moment, a scale and a block, and the
   frames that answered the read appear byte by byte. Flip any byte and the frame is read again: its header, its
   handle against the table, its seal (SHA-256, as in the program). Nothing is sent anywhere. */
import plateTxt from "../data/plate.txt?raw";
import { parseField, queryIndex, frameOffset, readFrame, heatPaths, SHADES, CH, ROWS } from "../lib/probe.mjs";

const fig = document.getElementById("probe");
if (fig) {
  const NS = "http://www.w3.org/2000/svg";
  const field = parseField(plateTxt);
  const svg = document.getElementById("pf"), heatG = document.getElementById("pf-heat"), gridP = document.getElementById("pf-grid"), sel = document.getElementById("pf-sel");
  const host = document.getElementById("pb"), readout = document.getElementById("pb-read"), verdict = document.getElementById("pb-verdict");
  const reset = document.getElementById("pb-reset"), bound = document.getElementById("pb-bound"), where = document.getElementById("pf-where");
  const WORD = { hdr: "the frame's own header", root: "what it means", flux: "how it changes", epist: "how sure we are", tempo: "when it happens", joule: "what it costs", seal: "its seal" };
  let bin = null, base = null, w = null, j = 2, s = 3, b = 26, kind = 0, shownStep = 2;
  const cells = [...host.querySelectorAll(".tf-b")];
  const h2 = (n) => (n < 16 ? "0" : "") + n.toString(16);

  async function sha16(bytes) { return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).subarray(0, 16); }
  const same = (a, b2) => a.every((x, i) => x === b2[i]);
  async function seals(v) {
    const cat = new Uint8Array(64); cat.set(v.subarray(128, 176)); cat.set(v.subarray(112, 128), 48);
    return [same(await sha16(v.slice(0, 48)), v.subarray(48, 64)), same(await sha16(v.slice(64, 112)), v.subarray(112, 128)), same(await sha16(cat), v.subarray(176, 192))];
  }
  const OFF = () => [0, 64, 128][kind];

  function drawField() {
    if (shownStep !== j) {
      heatG.replaceChildren();
      for (const p of heatPaths(field[j].cells)) { const e = document.createElementNS(NS, "path"); e.setAttribute("d", p.d); e.setAttribute("fill", SHADES[p.o]); heatG.appendChild(e); }
      shownStep = j;
    }
    const n = 1 << s, z = 64 / n; let d = "";
    for (let i = 1; i < n; i++) d += `M${i * z} 0V64M0 ${i * z}H64`;
    gridP.setAttribute("d", d);
    sel.setAttribute("x", (b % n) * z); sel.setAttribute("y", Math.floor(b / n) * z); sel.setAttribute("width", z); sel.setAttribute("height", z);
    where.textContent = `After step ${[8, 32, 64][j]}, scale ${s} (${n} × ${n} blocks), block ${b % n}, ${Math.floor(b / n)}.`;
    svg.setAttribute("aria-label", `The plate after step ${[8, 32, 64][j]}. Selected block ${b % n}, ${Math.floor(b / n)} of ${n} by ${n}. Arrow keys move it.`);
  }

  let pending = 0;
  async function paint(changed) {
    const ticket = ++pending;
    const o = OFF();
    cells.forEach((c, i) => {
      c.textContent = h2(w[o + i]);
      const diff = w[o + i] !== base[o + i];
      c.classList.toggle("diff", diff);
      c.setAttribute("aria-label", "byte " + i + ", " + WORD[CH(i)] + ", " + h2(w[o + i]) + (diff ? ", changed" : ""));
    });
    if (changed >= 0) { cells[changed].classList.remove("pulse"); void cells[changed].offsetWidth; cells[changed].classList.add("pulse"); }
    const sl = await seals(w);
    if (ticket !== pending) return;
    const q = queryIndex(j, s, b), r = readFrame(w, kind, q, sl);
    fig.classList.toggle("refused", !r.ok || !r.sealOk);
    if (r.ok) {
      for (const k of Object.keys(r.rows)) { const v = readout.querySelector('[data-ch="' + k + '"] .v'); if (v && v.textContent !== r.rows[k]) v.textContent = r.rows[k]; }
      const clean = same(w, base);
      verdict.textContent = clean ? "The frame reads clean, and its seal holds." : r.sealOk ? "The frame reads, and its seal still holds." : "The frame reads, but its seal is broken. A receiver refuses it.";
    } else {
      verdict.textContent = "The reader refuses this frame: " + r.why + ".";
    }
  }

  function choose() { const o = frameOffset(queryIndex(j, s, b)); base = bin.slice(o, o + 192); w = base.slice(); drawField(); paint(-1); }
  function setGroup(name, val) { fig.querySelectorAll(`[data-${name}]`).forEach((e) => e.setAttribute("aria-pressed", String(e.dataset[name] === String(val)))); }

  function wire() {
    fig.querySelectorAll("[data-step]").forEach((e) => e.addEventListener("click", () => { j = Number(e.dataset.step); setGroup("step", j); choose(); }));
    fig.querySelectorAll("[data-scale]").forEach((e) => e.addEventListener("click", () => {
      const ns = Number(e.dataset.scale), n0 = 1 << s, n1 = 1 << ns, bx = b % n0, by = Math.floor(b / n0);
      b = Math.floor(by * n1 / n0) * n1 + Math.floor(bx * n1 / n0); s = ns; setGroup("scale", s); choose();
    }));
    fig.querySelectorAll("[data-kind]").forEach((e) => e.addEventListener("click", () => { kind = Number(e.dataset.kind); setGroup("kind", kind); paint(-1); }));
    cells.forEach((c, i) => c.addEventListener("click", () => { w[OFF() + i] ^= 1 << ((i * 5) & 7); paint(i); }));
    host.addEventListener("keydown", (e) => {
      const i = cells.indexOf(document.activeElement); if (i < 0) return;
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key];
      if (d) { e.preventDefault(); cells[(i + d + 64) % 64].focus(); }
    });
    reset.addEventListener("click", () => { w = base.slice(); paint(-1); });
    svg.addEventListener("click", (e) => {
      const r = svg.getBoundingClientRect(), n = 1 << s;
      const bx = Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n)), by = Math.min(n - 1, Math.floor((e.clientY - r.top) / r.height * n));
      b = by * n + bx; choose();
    });
    svg.addEventListener("keydown", (e) => {
      const n = 1 << s, d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const bx = Math.min(n - 1, Math.max(0, (b % n) + d[0])), by = Math.min(n - 1, Math.max(0, Math.floor(b / n) + d[1]));
      b = by * n + bx; choose();
    });
  }

  async function begin() {
    try {
      const res = await fetch(new URL("data/plate.bin", document.baseURI));
      if (!res.ok) throw new Error("HTTP " + res.status);
      bin = new Uint8Array(await res.arrayBuffer());
      const m = new Uint8Array(34 + 8 * ROWS.length); m[32] = 1; ROWS.forEach((r, i) => r.forEach((x, k) => { m[34 + 8 * i + k] = x; }));
      const hb = new Uint8Array(await crypto.subtle.digest("SHA-256", m));
      const ok = same(hb, bin.subarray(8, 40)) && bin[40] === ROWS.length;
      bound.textContent = ok ? `The stream opens with its binding: the SHA-256 of the ${ROWS.length}-row table it was written against matches, here, in your browser.` : "The stream's binding does not match its table.";
      wire(); fig.classList.add("live"); host.removeAttribute("aria-busy"); choose();
    } catch (e) { verdict.textContent = "The frames could not be loaded in this browser (" + e.message + ")."; }
  }
  host.setAttribute("aria-busy", "true");
  if (!("IntersectionObserver" in window) || !window.crypto || !crypto.subtle) begin();
  else { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); begin(); } }, { rootMargin: "800px 0px" }); io.observe(fig); }
}
