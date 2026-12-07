/* "Touch a frame": a real 64-byte frame on an 8 × 8 grid. Flip any bit and the Rust
   reader (WebAssembly, in this page) reads it again. When nobody is touching it, the
   frame walks through a fixed tour of flips, as a pure function of the shared clock. */
import { addScene, still } from "./scenes.js";

/* the reference frame "act_safe" (the same bytes the engineers page reader opens first) */
const SAMPLE = {
  hex: "4c4951420101400f3126000000000000ddddddddddddddddffffffffffffffff00000000000000004030fa000020640075826d4f9f7e1f1735e86677a6a73796",
  rootKey: "75826d4f9f7e1f1735e86677a6a737960a65ab841aba48c3e3c8acbed9998b8c",
};

const host = document.getElementById("tf");
if (host) {
  const sample = SAMPLE;
  const readout = document.getElementById("tf-read");
  const verdict = document.getElementById("tf-verdict");
  const reset = document.getElementById("tf-reset");
  const fig = host.closest("figure");
  const CH = (b) => (b < 8 ? "hdr" : b < 16 ? "root" : b < 24 ? "flux" : b < 40 ? "epist" : b < 44 ? "joule" : b < 48 ? "tempo" : "seal");
  const WORD = { hdr: "the frame's own header", root: "what it means", flux: "how it changes", epist: "how sure we are", tempo: "when it happens", joule: "what it costs", seal: "its seal" };
  const TOUR = [[33, 2], [43, 0], [17, 5], [52, 5], [1, 1]];   /* tension, cost, change, seal, header */
  const STEP = 2.6;
  let L = null, base = null, bytes = null, touched = false, shown = "", cells = [];

  for (let b = 0; b < 64; b++) {
    const c = document.createElement("button");
    c.type = "button"; c.className = "tf-b"; c.dataset.ch = CH(b); c.style.setProperty("--i", b);
    c.addEventListener("click", () => { touched = true; flip(b, (b * 5) & 7); });
    host.appendChild(c); cells.push(c);
  }
  host.addEventListener("keydown", (e) => {
    const i = cells.indexOf(document.activeElement); if (i < 0) return;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key];
    if (d) { e.preventDefault(); cells[(i + d + 64) % 64].focus(); }
  });
  reset.addEventListener("click", () => { touched = true; bytes = base.slice(); paint(-1); });

  function flip(b, bit) { bytes[b] ^= 1 << bit; paint(b); }
  const h2 = (n) => (n < 16 ? "0" : "") + n.toString(16);
  const SURE = { affirmed: "sure: the evidence agrees", tension: "torn: evidence for and against", refuted: "ruled out", unsettled: "not yet known" };

  function read() {
    try {
      const d = L.decodeScore(bytes);
      return { ok: true, rows: {
        root: d.rootOps.length + " operations",
        flux: d.fluxOnes + " of 64 change bits on",
        epist: SURE[d.intent] || d.intent,
        tempo: "step " + d.phase + ", coupled at " + d.coupling,
        joule: "a declared ceiling of " + d.ceilingUj + " µJ",
        seal: L.verifyScoreRootKey(bytes, sample.rootKey) ? "matches its source" : "no longer matches its source",
      } };
    } catch (e) { return { ok: false, code: e.code, msg: e.message.replace(/^[A-Z0-9-]+: /, "") }; }
  }
  let prev = {};
  function paint(changed) {
    cells.forEach((c, b) => {
      c.textContent = h2(bytes[b]);
      const diff = bytes[b] !== base[b];
      c.classList.toggle("diff", diff);
      c.setAttribute("aria-label", "byte " + b + ", " + WORD[CH(b)] + ", " + h2(bytes[b]) + (diff ? ", changed" : ""));
    });
    if (changed >= 0) { cells[changed].classList.remove("pulse"); void cells[changed].offsetWidth; cells[changed].classList.add("pulse"); }
    const r = read(), key = JSON.stringify(r);
    if (key === shown) return; shown = key;
    fig.classList.toggle("refused", !r.ok);
    if (r.ok) {
      for (const k of Object.keys(r.rows)) {
        const row = readout.querySelector('[data-ch="' + k + '"] .v');
        if (row.textContent !== r.rows[k]) { row.textContent = r.rows[k]; if (prev[k] !== undefined) { row.parentNode.classList.remove("chg"); void row.offsetWidth; row.parentNode.classList.add("chg"); } }
      }
      prev = r.rows;
      const sealed = r.rows.seal.startsWith("matches"), same = bytes.every((x, i) => x === base[i]);
      verdict.textContent = same ? "The frame reads clean." : sealed ? "The frame still reads. Its meaning changed." : "The frame reads, but its seal is broken.";
    } else {
      verdict.innerHTML = "";
      verdict.append("The reader refuses this frame: " + r.msg + ". ");
      const c = document.createElement("code"); c.textContent = r.code; verdict.append(c);
    }
  }

  function tourAt(t) {
    if (touched || !L) return;
    const k = Math.floor(t / STEP), on = k % 2 === 1, stop = TOUR[Math.floor(k / 2) % TOUR.length];
    const want = base.slice(); if (on) want[stop[0]] ^= 1 << stop[1];
    if (want.some((x, i) => x !== bytes[i])) { bytes = want; paint(on ? stop[0] : -1); }
  }

  function begin() {
    import("./liqb1.js").then((m) => m.loadLiqb1()).then((api) => {
      L = api; base = L.unhex(sample.hex); bytes = base.slice(); paint(-1);
      host.removeAttribute("aria-busy");
      const g = document.getElementById("gauge");
      if (g) g.dispatchEvent(new CustomEvent("lstar:core", { detail: L }));
      const frozen = new URLSearchParams(location.search).has("t");
      if (!still() || frozen) addScene(fig, tourAt);
    }, (e) => { verdict.textContent = "The frame reader could not start in this browser (" + e.message + ")."; });
  }
  host.setAttribute("aria-busy", "true");
  if (new URLSearchParams(location.search).has("t") || !("IntersectionObserver" in window)) begin();
  else {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); begin(); } }, { rootMargin: "900px 0px" });
    io.observe(fig);
  }
}
