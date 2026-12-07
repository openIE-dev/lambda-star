/* Λ* engineers page: the frame reader and the Act 1 widget. The reader itself is
   Rust compiled to WebAssembly (site/wasm); this file draws what it reports. */
import FR from "../data/frames.json";
import { loadLiqb1 } from "./liqb1.js";

function start(L) {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function h2(n) { return (n < 16 ? "0" : "") + n.toString(16); }
  function hex64(v) { var s = v.toString(16); while (s.length < 16) s = "0" + s; return "0x" + s; }

  var state = { i: 0, bytes: null, tampered: false, node: 0 };

  /* ---------- tabs ---------- */
  var tabs = $("tabs");
  FR.forEach(function (f, i) {
    var li = el("li"); var b = el("button", "tab", esc(f.id)); b.type = "button"; b.setAttribute("role", "tab");
    b.addEventListener("click", function () { select(i); }); li.appendChild(b); tabs.appendChild(li);
  });
  function select(i) {
    state.i = i; state.bytes = L.unhex(FR[i].hex); state.tampered = false; state.node = -1;
    Array.prototype.forEach.call(tabs.querySelectorAll(".tab"), function (b, k) { b.setAttribute("aria-selected", k === i ? "true" : "false"); });
    render();
  }

  /* ---------- byte bar and dump ---------- */
  var SEGS = [["header", "0\u20138", "--c-hdr", 8], ["@root", "8\u201316", "--c-root", 8], ["@flux", "16\u201324", "--c-flux", 8],
              ["@epist \u03bc", "24\u201332", "--c-mu", 8], ["@epist \u03bb", "32\u201340", "--c-lam", 8], ["@tempo+@joule", "40\u201348", "--c-tj", 8], ["integrity", "48\u201364", "--c-int", 16]];
  function bar() {
    var d = el("div", "bytebar"); d.setAttribute("role", "img");
    d.setAttribute("aria-label", "The 64 bytes of the frame, split into header, root, flux, evidence for, evidence against, tempo and joule, and integrity");
    SEGS.forEach(function (s) { var x = el("div", "bseg" + (s[3] === 16 ? " s-i" : ""), "<b>" + esc(s[0]) + "</b><span>" + s[1] + "</span>"); x.style.setProperty("--c", "var(" + s[2] + ")"); d.appendChild(x); });
    return d;
  }
  function dump(bytes, changed) {
    var pre = el("div", "dump"); pre.setAttribute("aria-hidden", "true");
    var out = "";
    for (var row = 0; row < 8; row++) {
      var seg = SEGS[Math.min(row, 5)]; if (row >= 6) seg = SEGS[6];
      var colorVar = row === 0 ? "--c-hdr" : row === 1 ? "--c-root" : row === 2 ? "--c-flux" : row === 3 ? "--c-mu" : row === 4 ? "--c-lam" : row === 5 ? "--c-tj" : "--c-int";
      var s = "";
      for (var k = 0; k < 8; k++) { var idx = row * 8 + k; var b = h2(bytes[idx]); s += (changed && changed.indexOf(idx) >= 0 ? "<b style='text-decoration:underline'>" + b + "</b>" : b) + " "; }
      out += "<span class='off'>" + (row * 8 < 10 ? "0" : "") + (row * 8) + "</span><span class='w' style='--c:var(" + colorVar + ")'>" + s + "</span>\n";
    }
    pre.innerHTML = out; return pre;
  }

  /* ---------- SCORE view ---------- */
  function gradeTag(m) {
    var cls = m === "measured_j" ? "g-mea" : m === "reported_j" ? "g-rep" : m === "est_j" ? "g-est" : "g-none";
    var word = m === "measured_j" ? "shunt grade required" : m === "reported_j" ? "counter grade required" : m === "est_j" ? "model grade" : "unmetered";
    return "<span class='grade-tag " + cls + "'>" + esc(m) + " \u00b7 " + word + "</span>";
  }
  function fmtCoupling(q) { return (q / 65536).toFixed(4).replace(/0+$/, "").replace(/\.$/, ""); }
  function lanes(d) {
    var g = el("div", "lanes"); g.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 64; i++) {
      var bit = 1n << BigInt(i), m = !!(d.mu & bit), l = !!(d.lambda & bit);
      g.appendChild(el("i", "lane" + (m && l ? " b" : m ? " m" : l ? " l" : "")));
    }
    // 64 lanes laid out 16 wide x 4 high
    return g;
  }
  function fluxlanes(d) {
    var g = el("div", "lanes"); g.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 64; i++) g.appendChild(el("i", "lane" + ((d.flux >> BigInt(i)) & 1n ? " f" : "")));
    return g;
  }
  function renderScore(root, f, bytes) {
    var d, err = null;
    try { d = L.decodeScore(bytes); } catch (e) { err = e; }
    root.appendChild(bar());
    root.appendChild(dump(bytes, state.tampered ? [5] : null));
    var pre = el("pre", "srcpre"); pre.appendChild(el("code", null, esc(f.source))); root.appendChild(pre);
    if (err) {
      var box = el("div", "panel"); box.appendChild(el("h4", null, "Decoder refuses this frame"));
      box.appendChild(el("p", "msg bad", "<code>" + esc(err.message) + "</code>"));
      box.appendChild(el("p", "fine", "A frame that is not in canonical form is rejected, never guessed at. Restore the original to read it again."));
      root.appendChild(box); return;
    }
    var cards = el("div", "cards");
    // COST
    var c1 = el("div", "card"); c1.appendChild(el("h3", null, "Cost")); c1.appendChild(el("p", "q", "what it may spend, and who may vouch for it"));
    if (d.jouleFlag) {
      c1.appendChild(el("p", "big", "\u2264 " + d.ceilingUj + " \u00b5J"));
      c1.appendChild(el("div", "kv", "<b>meter grade that must discharge it</b>" + gradeTag(d.meter)));
      c1.appendChild(el("div", "kv", "<b>when the ceiling binds</b>" + esc(d.viscosity)));
      c1.appendChild(el("div", "kv", "<b>capability byte</b><code>0b" + ("00000000" + d.byte7.toString(2)).slice(-8) + "</code>"));
      c1.appendChild(el("p", "fine", "A ceiling and a required grade, not a reading. A model never stands in for a counter, or a counter for a shunt."));
    } else {
      c1.appendChild(el("p", "big", "unmetered"));
      c1.appendChild(el("div", "kv", "<b>meter grade</b>" + gradeTag("unmetered")));
      c1.appendChild(el("p", "fine", "No @joule clause on this frame. It declares no energy claim, so none is made."));
    }
    cards.appendChild(c1);
    // CAUSE
    var c2 = el("div", "card"); c2.appendChild(el("h3", null, "Cause")); c2.appendChild(el("p", "q", "what produced it"));
    c2.appendChild(el("div", "kv", "<b>causal key prefix (bytes 48\u201364)</b><code>" + L.hex(d.prefix) + "</code>"));
    var keyOk = f.rootKey ? L.verifyScoreRootKey(bytes, f.rootKey) : null;
    if (keyOk !== null) c2.appendChild(el("div", "kv", "<b>checked here</b>" + (keyOk ? "<span class='good'>matches the root key it was derived from</span>" : "<span class='bad'>does not match its root key</span>")));
    c2.appendChild(el("div", "kv", "<b>root opcodes</b><code>" + d.rootOps.map(h2).join(" ") + "</code>"));
    c2.appendChild(el("div", "kv", "<b>timing</b>phase " + d.phase + " ps \u00b7 coupling " + fmtCoupling(d.coupling)));
    if (d.senseFlag) c2.appendChild(el("div", "kv", "<b>sensed through</b>" + (d.carrier ? esc(d.carrier) : "carrier code " + d.carrierCode)));
    c2.appendChild(el("p", "fine", "The prefix covers the root tier. A whole program gets a prefix over every byte; see the program view."));
    cards.appendChild(c2);
    // CERTAINTY
    var c3 = el("div", "card"); c3.appendChild(el("h3", null, "Certainty")); c3.appendChild(el("p", "q", "how sure it is"));
    c3.appendChild(el("div", "verdict v-" + d.intent, d.intent));
    c3.appendChild(lanes(d));
    c3.appendChild(el("div", "legend", "<span><i style='background:var(--c-mu)'></i>for</span><span><i style='background:var(--c-lam)'></i>against</span><span><i style='background:linear-gradient(135deg,var(--c-mu) 50%,var(--c-lam) 50%)'></i>both</span><span><i></i>none</span>"));
    c3.appendChild(el("div", "kv", "<b>evidence</b>for " + d.muLanes + " \u00b7 against " + d.lamLanes + " \u00b7 both " + d.bothLanes + " of 64 lanes"));
    c3.appendChild(el("p", "fine", d.intent === "tension" ? "Lanes where evidence for and against overlap are kept as tension. They are not averaged away." : d.intent === "affirmed" ? "Four-valued evidence: a commit proceeds only when it is affirmed." : "Four-valued evidence: unsettled, affirmed, refuted, or in tension."));
    cards.appendChild(c3);
    root.appendChild(cards);

    // flux + progressive read
    var fx = el("div", "two");
    var pa = el("div", "panel"); pa.appendChild(el("h4", null, "Representation (@flux)"));
    pa.appendChild(fluxlanes(d));
    pa.appendChild(el("p", "kv", "<b>stochastic plane</b>" + d.fluxOnes + " of 64 bits set \u00b7 density " + (d.fluxOnes / 64 * 100).toFixed(1) + "%"));
    var pb = el("div", "panel"); pb.appendChild(el("h4", null, "Read at a shorter prefix"));
    var out = el("p", "kv"); var sel = el("input", "slider"); sel.type = "range"; sel.min = 0; sel.max = 3; sel.step = 1; sel.value = 3; sel.setAttribute("aria-label", "Prefix length in bits");
    var ks = [8, 16, 32, 64];
    function upd() { var k = ks[+sel.value]; out.innerHTML = "<b>prefix " + k + " bits</b>reads " + (L.readAtPrefix(d.flux, k) / 100).toFixed(2) + "% (parts per 10,000: " + L.readAtPrefix(d.flux, k) + ")"; }
    sel.addEventListener("input", upd); upd(); pb.appendChild(sel); pb.appendChild(out);
    pb.appendChild(el("p", "fine", "The same bits, read shorter: precision traded for work. Energy per bit is not claimed here; it has not been measured."));
    fx.appendChild(pa); fx.appendChild(pb); root.appendChild(fx);

    // checks
    var ul = el("ul", "checks");
    ul.appendChild(el("li", "y", "length 64, magic <code>LIQB</code>, family <code>0x01</code> (SCORE), canonical form"));
    ul.appendChild(el("li", "y", "reserved bits and unused bytes are zero; meter class is 0..3"));
    ul.appendChild(el("li", "i", "sha256 <span class='hashline' id='shaline'>computing\u2026</span>"));
    root.appendChild(ul);
    shaCheck(bytes, f.sha256, $("shaline"));
    // tamper
    var row = el("div", "row");
    var t = el("button", "btn", state.tampered ? "Restore the frame" : "Set a reserved bit"); t.type = "button";
    t.addEventListener("click", function () {
      if (state.tampered) { state.bytes = L.unhex(f.hex); state.tampered = false; }
      else { var b = L.unhex(f.hex); b[5] |= 0b1100; state.bytes = b; state.tampered = true; }
      render();
    });
    row.appendChild(t); row.appendChild(el("span", "msg", "Sets the viscosity tag to the retired value <code>0b11</code>; a conforming decoder refuses it."));
    root.appendChild(row);
  }

  function shaCheck(bytes, want, node) {
    if (!node) return;
    if (!(window.crypto && crypto.subtle)) { node.textContent = "not available in this context"; return; }
    crypto.subtle.digest("SHA-256", bytes).then(function (buf) {
      var got = L.hex(new Uint8Array(buf));
      node.innerHTML = esc(got.slice(0, 16)) + "\u2026 " + (got === want ? "<span class='good'>equals the pinned conformance value</span>" : "<span class='bad'>differs from the pinned conformance value (frame was modified)</span>");
    });
  }

  /* ---------- TERM view ---------- */
  function renderTerm(root, f, bytes) {
    var t = L.decodeTerm(bytes);
    var head = el("div", "kv", "<b>program identity (integrity prefix of the final frame)</b><span class='rootid'>" + t.rootDigest + "</span>");
    root.appendChild(head);
    var grid = el("div", "termgrid");
    var tree = el("div", "tree"); tree.setAttribute("role", "listbox"); tree.setAttribute("aria-label", "Frames of the program stream, as a tree");
    var order = [];
    function walk(rec, depth) { order.push([rec, depth]); rec.children.forEach(function (c) { walk(c, depth + 1); }); }
    walk(t.rootNode, 0);
    if (state.node < 0 || state.node >= t.frames.length) state.node = t.rootNode.index;
    var detail = el("div", "detail");
    function showDetail(rec) {
      var h = "<h4>frame " + rec.index + " \u00b7 " + esc(rec.kind) + "</h4><dl>";
      function r(k, v) { h += "<dt>" + k + "</dt><dd>" + v + "</dd>"; }
      r("integrity", rec.integrity === "ok" ? "<span class='good'>prefix verified (Merkle over body and children)</span>" : "<span class='bad'>prefix mismatch</span>");
      r("prefix", L.hex(rec.prefix));
      r("opcode", rec.opcode + " \u00b7 atom " + rec.atom);
      if (rec.name != null) r("name", esc(rec.name));
      if (rec.text != null) r("text", esc(rec.text));
      if (rec.valuePresent) r("value", String(rec.value));
      r("skeleton slot", rec.slot);
      r("operand", "0x" + ("0000" + rec.operand.toString(16)).slice(-4) + (rec.tier ? " \u00b7 tier " + rec.tier : ""));
      if (rec.sense) r("@sense", "carrier " + esc(rec.sense.carrier || "none") + " \u00b7 stage " + esc(rec.sense.stage));
      if (rec.tier === "joule") r("@joule summary", "meter " + esc(rec.meter) + " \u00b7 ceiling about " + (rec.jouleCeilingJ * 1e6).toFixed(0) + " \u00b5J (the exact value is the quantity child)");
      r("evidence \u03bc / \u03bb", hex64(rec.mu) + " / " + hex64(rec.lambda));
      r("children", rec.arity);
      detail.innerHTML = h + "</dl>";
    }
    order.forEach(function (o) {
      var rec = o[0], depth = o[1];
      var b = el("button", "tnode"); b.type = "button"; b.setAttribute("role", "option");
      var label = "<span class='k'>" + esc(rec.kind) + "</span>";
      if (rec.name != null) label += " <span class='nm'>" + esc(rec.name) + "</span>";
      if (rec.text != null) label += " <span class='tx'>\"" + esc(rec.text) + "\"</span>";
      if (rec.valuePresent) label += " <span class='tx'>" + rec.value + "</span>";
      if (rec.sense) label += " <span class='nm'>" + esc(rec.sense.stage) + (rec.sense.carrier ? "/" + esc(rec.sense.carrier) : "") + "</span>";
      b.innerHTML = "<span class='fi'>" + (rec.index < 10 ? " " : "") + rec.index + "</span>" + "\u00a0\u00a0".repeat(depth) + label + " <span class='" + (rec.ok ? "ok'>\u2713" : "bad'>\u2717") + "</span>";
      b.setAttribute("aria-current", rec.index === state.node ? "true" : "false");
      b.addEventListener("click", function () { state.node = rec.index; Array.prototype.forEach.call(tree.children, function (c) { c.setAttribute("aria-current", "false"); }); b.setAttribute("aria-current", "true"); showDetail(rec); });
      tree.appendChild(b);
    });
    grid.appendChild(tree); grid.appendChild(detail); root.appendChild(grid);
    showDetail(t.frames[state.node]);
    var ul = el("ul", "checks");
    ul.appendChild(el("li", t.ok ? "y" : "n", t.ok ? "all " + t.count + " frames verify; stream reduces to one Module (" + t.nodes + " nodes)" : "frame " + t.firstBad + " fails its integrity prefix: " + esc(t.frames[t.firstBad].problems.join(", "))));
    ul.appendChild(el("li", "i", "sha256 <span class='hashline' id='shaline'>computing\u2026</span>"));
    root.appendChild(ul);
    shaCheck(bytes, f.sha256, $("shaline"));
    var row = el("div", "row");
    var b = el("button", "btn", state.tampered ? "Restore the stream" : "Flip one bit"); b.type = "button";
    b.addEventListener("click", function () {
      if (state.tampered) { state.bytes = L.unhex(f.hex); state.tampered = false; }
      else { var x = L.unhex(f.hex), at = 2 * 64 + 20; x[at] ^= 1; state.bytes = x; state.tampered = true; state.node = 2; }
      render();
    });
    row.appendChild(b); row.appendChild(el("span", "msg" + (state.tampered ? " bad" : ""), state.tampered ? "Bit flipped at byte 148 (frame 2, @flux word). The change is caught and located." : "Flips one bit inside frame 2. Every byte of every frame is covered, so the change cannot hide."));
    root.appendChild(row);
  }

  function render() {
    var f = FR[state.i], host = $("panel");
    host.innerHTML = "";
    host.appendChild(el("p", "blurb", esc(f.blurb)));
    if (f.kind === "score") renderScore(host, f, state.bytes); else renderTerm(host, f, state.bytes);
  }
  (function () { var q = new URLSearchParams(location.search), n = parseInt(q.get('frame') || '0', 10); select(n >= 0 && n < FR.length ? n : 0); if (q.get('tamper') === '1') { var b = document.querySelector('#panel .row .btn'); if (b) b.click(); } })();

  /* ---------- Act 1 widget: the radio-energy rule the checker enforces today ---------- */
  var NJ_PER_BIT = 20, CEIL_NJ = 50000, MAXBITS = 9600;
  var sl = $("bits"), outc = $("a1code"), outv = $("a1verdict"), bar1 = $("a1bar");
  function a1() {
    var bits = +sl.value, v = L.admit(bits, NJ_PER_BIT, CEIL_NJ), nj = v.cost, over = v.refused;   /* the rule runs in Rust */
    $("a1bits").textContent = bits.toLocaleString("en-US");
    outc.innerHTML = "<span class='kw'>fn</span> <span class='fn'>send_raw</span>(r: &amp;Cap[Radio[Ble1M]], w: &amp;[i32; 320]) ! {Radio}\n" +
      "    <span class='at'>@sense</span>(stage = transmit, link = ble_1m, link_bits = 20000, <b>air_bits = " + bits + "</b>, j_per_bit = 20nJ)\n" +
      "    <span class='at'>@tempo</span>(period = 20ms)\n    <span class='at'>@joule</span>(&lt;= 50uJ, meter = est_j)\n{ r.send_frame(w) }";
    var us = nj / 1000;
    outv.className = "verdictline " + (over ? "bad" : "good");
    outv.textContent = (over ? "\u2717 refused: " : "\u2713 accepted: ") + bits + " bits \u00d7 20 nJ = " + us.toFixed(1) + " \u00b5J " + (over ? "> " : "\u2264 ") + "50 \u00b5J ceiling";
    bar1.firstElementChild.style.width = Math.min(100, nj / (MAXBITS * NJ_PER_BIT) * 100) + "%";
    bar1.firstElementChild.className = over ? "over" : "";
  }
  sl.addEventListener("input", a1); a1();
}

const panel = document.getElementById("panel");
if (panel) {
  panel.setAttribute("aria-busy", "true");
  loadLiqb1().then((L) => { panel.removeAttribute("aria-busy"); start(L); },
    (e) => { panel.removeAttribute("aria-busy"); panel.textContent = "The frame reader could not start in this browser (" + e.message + ")."; });
}
