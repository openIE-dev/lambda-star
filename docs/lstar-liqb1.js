/* Lambda Star (Λ*) LIQB1 frame decoder. Plain JavaScript, no dependencies, no build step.
   Reads the two 64-byte frame profiles:
     SCORE (family 0x01) - an utterance frame; decode only.
     TERM  (family 0x02) - a program as a post-order stream, one frame per node, Merkle integrity.
   Includes a single-chunk BLAKE3 (hash and derive_key) so TERM integrity is checked here, in your browser.
   Layouts follow the Λ* specification, section 2 (LIQB1). */
(function (root) {
  "use strict";

  /* ---------- BLAKE3, inputs up to 1024 bytes (one chunk) ---------- */
  var IV = [0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19];
  var PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
  var CHUNK_START = 1, CHUNK_END = 2, ROOT = 8, DERIVE_KEY_CONTEXT = 32, DERIVE_KEY_MATERIAL = 64;

  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function g(s, a, b, c, d, mx, my) {
    s[a] = (s[a] + s[b] + mx) >>> 0; s[d] = rotr(s[d] ^ s[a], 16);
    s[c] = (s[c] + s[d]) >>> 0;      s[b] = rotr(s[b] ^ s[c], 12);
    s[a] = (s[a] + s[b] + my) >>> 0; s[d] = rotr(s[d] ^ s[a], 8);
    s[c] = (s[c] + s[d]) >>> 0;      s[b] = rotr(s[b] ^ s[c], 7);
  }
  function compress(cv, block, counter, blockLen, flags) {
    var s = [cv[0], cv[1], cv[2], cv[3], cv[4], cv[5], cv[6], cv[7], IV[0], IV[1], IV[2], IV[3],
             counter >>> 0, 0, blockLen, flags];
    var m = block.slice();
    for (var r = 0; r < 7; r++) {
      g(s, 0, 4, 8, 12, m[0], m[1]);  g(s, 1, 5, 9, 13, m[2], m[3]);
      g(s, 2, 6, 10, 14, m[4], m[5]);  g(s, 3, 7, 11, 15, m[6], m[7]);
      g(s, 0, 5, 10, 15, m[8], m[9]);  g(s, 1, 6, 11, 12, m[10], m[11]);
      g(s, 2, 7, 8, 13, m[12], m[13]); g(s, 3, 4, 9, 14, m[14], m[15]);
      if (r < 6) { var p = new Array(16); for (var i = 0; i < 16; i++) p[i] = m[PERM[i]]; m = p; }
    }
    for (var j = 0; j < 8; j++) { s[j] = (s[j] ^ s[j + 8]) >>> 0; s[j + 8] = (s[j + 8] ^ cv[j]) >>> 0; }
    return s;
  }
  function words(bytes, off, len) {
    var w = new Array(16).fill(0);
    for (var i = 0; i < len; i++) w[i >> 2] |= bytes[off + i] << (8 * (i & 3));
    return w.map(function (x) { return x >>> 0; });
  }
  function toBytes(w, n) {
    var out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = (w[i >> 2] >>> (8 * (i & 3))) & 255;
    return out;
  }
  function chunkHash(key, input, mode) {                       // input.length <= 1024
    var cv = key.slice(), n = input.length, nb = Math.max(1, Math.ceil(n / 64)), out;
    for (var b = 0; b < nb; b++) {
      var off = b * 64, len = Math.min(64, n - off), fl = mode;
      if (b === 0) fl |= CHUNK_START;
      if (b === nb - 1) fl |= CHUNK_END | ROOT;
      var res = compress(cv, words(input, off, len), 0, len, fl);
      if (b === nb - 1) out = res; else cv = res.slice(0, 8);
    }
    return toBytes(out.slice(0, 8), 32);
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function blake3Hash(input) {
    if (input.length > 1024) throw new Error("input over one chunk");
    return chunkHash(IV, input, 0);
  }
  function blake3DeriveKey(context, material) {
    if (material.length > 1024) throw new Error("input over one chunk");
    var ck = chunkHash(IV, utf8(context), DERIVE_KEY_CONTEXT);
    return chunkHash(words(ck, 0, 32).slice(0, 8), material, DERIVE_KEY_MATERIAL);
  }

  /* ---------- helpers ---------- */
  function hex(b) { return Array.prototype.map.call(b, function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join(""); }
  function unhex(h) { var o = new Uint8Array(h.length / 2); for (var i = 0; i < o.length; i++) o[i] = parseInt(h.substr(2 * i, 2), 16); return o; }
  function u64(b, off) { var v = 0n; for (var i = 7; i >= 0; i--) v = (v << 8n) | BigInt(b[off + i]); return v; }
  function popcount(v) { var c = 0; while (v) { c += Number(v & 1n); v >>= 1n; } return c; }
  function eq(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

  var METERS = ["unmetered", "est_j", "reported_j", "measured_j", "floor_j"];
  var EVIDENCE = { 0: "Unmetered", 1: "ModelledPrior", 2: "ReportedCounter", 3: "MeasuredShunt" };
  var CARRIERS = ["deictic_ray", "optical_gaze", "semg_spike", "neural_ern", "opm_meg_fus", "interoceptive", "scene_context",
                  "electrode_potential", "photon", "pressure", "acceleration", "magnetic_flux", "temperature", "current", "strain", "chemical"];
  var STAGES = ["none", "transducer", "recorder", "sample", "reduce", "code", "transmit", "actuate"];
  var TIERS = { 1: "root", 2: "flux", 3: "epist", 4: "tempo", 5: "joule", 6: "sense" };
  var LANDAUER_J = 2.870979e-21;                                // 1 Lu, joules (exact by convention)
  var TERM_CONTEXT = { 1: "openie.lambda-star.liqb.term.f02.v01", 2: "openie.lambda-star.liqb.term.f02.v02" };

  /* ---------- SCORE profile ---------- */
  function decodeScore(f) {
    var e = function (code, msg) { var x = new Error(code + ": " + msg); x.code = code; return x; };
    if (f.length !== 64) throw e("E-LIQB-SIZE", "a SCORE frame is exactly 64 bytes, got " + f.length);
    if (f[0] !== 0x4C || f[1] !== 0x49 || f[2] !== 0x51 || f[3] !== 0x42) throw e("E-LIQB-MAGIC", "not a LIQB frame");
    if (f[4] === 2) throw e("E-LIQB-TERM", "family 0x02 is the TERM profile; the SCORE decoder stops");
    if (f[4] !== 1) throw e("E-LIQB-FAMILY", "unknown LIQB family 0x" + f[4].toString(16));
    var flags = f[5];
    if ((flags & 12) === 12) throw e("E-LIQB-TERM01", "viscosity tag 0b11 is a retired discriminator");
    var jp = !!(flags & 1), sp = !!(flags & 2), tag = (flags >> 2) & 3;
    var tj = u64(f, 40), cls = Number((tj >> 12n) & 15n);
    if (cls > 3 || (!jp && cls)) throw e("E-LIQB-CLASS", "meter class " + cls + " is not canonical (0..3, and 0 with no @joule)");
    if (!sp && (flags >> 4)) throw e("E-LIQB-UNUSED", "carrier bits set with no @sense");
    if ((!jp || tag === 1 || tag === 2) && f[6]) throw e("E-LIQB-UNUSED", "byte 6 is set but unused here");
    if (!jp && f[7]) throw e("E-LIQB-UNUSED", "byte 7 is set but there is no @joule");
    var carrierCode = sp ? (flags >> 4) : null;
    var d = {
      profile: "SCORE", flags: flags, jouleFlag: jp, senseFlag: sp, viscTag: tag,
      carrier: sp && carrierCode >= 1 && carrierCode <= 7 ? CARRIERS[carrierCode - 1] : null, carrierCode: carrierCode,
      byte6: f[6], byte7: f[7],
      root: u64(f, 8), flux: u64(f, 16), mu: u64(f, 24), lambda: u64(f, 32), tj: tj,
      prefix: f.slice(48, 64),
      phase: Number((tj >> 48n) & 0xFFFFn), coupling: Number((tj >> 32n) & 0xFFFFn),
      ceilingUj: Number((tj >> 16n) & 0xFFFFn), meterCode: cls, streamBits: Number(tj & 0xFFFn)
    };
    d.meter = jp ? METERS[cls] : "unmetered";
    d.evidence = jp ? EVIDENCE[cls] : "Unmetered";
    d.viscosity = !jp ? null : tag === 1 ? "full depth" : tag === 2 ? "immediate freeze" : "adaptive prefix " + f[6] + " bits";
    d.rootOps = []; for (var i = 0; i < 8; i++) { var o = Number((d.root >> BigInt(8 * i)) & 255n); if (o) d.rootOps.push(o); }
    var ov = d.mu & d.lambda;
    d.intent = ov ? "tension" : d.lambda ? "refuted" : d.mu ? "affirmed" : "unsettled";
    d.muLanes = popcount(d.mu); d.lamLanes = popcount(d.lambda); d.bothLanes = popcount(ov); d.fluxOnes = popcount(d.flux);
    return d;
  }
  function readAtPrefix(plane, k) {                              // progressive precision, parts per 10,000
    var mask = k >= 64 ? (1n << 64n) - 1n : (1n << BigInt(k)) - 1n;
    return Math.floor(popcount(plane & mask) * 10000 / k);
  }
  function verifyScoreRootKey(f, rootKeyHex) {                  // prefix = first 16 bytes of the causal root key
    return hex(f.slice(48, 64)) === rootKeyHex.slice(0, 32);
  }

  /* ---------- TERM profile ---------- */
  function decodeTerm(stream, opts) {
    opts = opts || {};
    var kinds = root.LSTAR_KINDS || [];
    if (stream.length === 0 || stream.length % 64) throw new Error("E-LIQB-STREAM: stream length must be a positive multiple of 64, got " + stream.length);
    var n = stream.length / 64, frames = [], stack = [], version = null, firstBad = -1;
    for (var fi = 0; fi < n; fi++) {
      var f = stream.slice(fi * 64, fi * 64 + 64);
      var rec = { index: fi, bytes: f, ok: true, problems: [] };
      if (f[0] !== 0x4C || f[1] !== 0x49 || f[2] !== 0x51 || f[3] !== 0x42) { rec.problems.push("bad magic"); }
      if (f[4] !== 2) rec.problems.push("family 0x" + f[4].toString(16) + " is not TERM");
      if (version === null) version = f[5];
      if (f[5] !== version) rec.problems.push("mixed TERM versions");
      if (f[5] !== 1 && f[5] !== 2) rec.problems.push("unsupported TERM version " + f[5]);
      var cls = f[6]; rec.cls = cls; rec.clsName = ["NODE", "DATA", "SYM", "EXT"][cls] || "?";
      var body = f.slice(0, 48), pre = f.slice(48, 64), kids = [], arity = 0;
      if (cls === 0) {
        var rw = u64(f, 8); arity = Number((rw >> 32n) & 0xFFFFn);
        if (arity > stack.length) { rec.problems.push("arity underflow"); arity = stack.length; }
        kids = stack.splice(stack.length - arity, arity);
      } else if (cls >= 1 && cls <= 3) {
        var len = f[7];
        rec.payload = f.slice(8, 8 + len);
      } else rec.problems.push("unknown frame class " + cls);
      var ctx = TERM_CONTEXT[version];
      if (ctx) {
        var mat = new Uint8Array(48 + 16 * kids.length);
        mat.set(body, 0); kids.forEach(function (k, i) { mat.set(k.prefix, 48 + 16 * i); });
        if (mat.length > 1024) rec.integrity = "unchecked";
        else rec.integrity = eq(blake3DeriveKey(ctx, mat).slice(0, 16), pre) ? "ok" : "mismatch";
        if (rec.integrity === "mismatch") rec.problems.push("integrity prefix mismatch");
      }
      rec.prefix = pre;
      if (cls === 0) {
        var r = u64(f, 8), tj = u64(f, 40), op = Number(r & 255n);
        rec.opcode = op; rec.kind = kinds[op - 1] || ("opcode " + op);
        rec.atom = Number((r >> 8n) & 63n); rec.valuePresent = !!((r >> 14n) & 1n); rec.negative = !!((r >> 15n) & 1n);
        rec.unitCode = Number((r >> 16n) & 0xFFFFn); rec.arity = arity; rec.operand = Number((r >> 48n) & 0xFFFFn);
        rec.flux = u64(f, 16); rec.mu = u64(f, 24); rec.lambda = u64(f, 32); rec.tj = tj;
        rec.slot = Number((tj >> 48n) & 0xFFFFn); rec.coupling = Number((tj >> 32n) & 0xFFFFn);
        rec.jouleQ88 = Number((tj >> 16n) & 0xFFFFn); rec.meterCode = Number((tj >> 12n) & 15n); rec.depth = Number(tj & 0xFFFn);
        rec.kids = kids;
        var tier = (rec.kind === "TierClause" || rec.kind === "Tiered") ? rec.operand & 7 : 0;
        if (rec.kind === "TierClause") {
          rec.tier = TIERS[rec.operand & 7] || ("tier " + (rec.operand & 7));
          if (version === 2 && (rec.operand & 7) === 6) {
            rec.sense = { carrier: (rec.operand & 8) ? CARRIERS[(rec.operand >> 4) & 15] : null,
                          stage: STAGES[(rec.operand >> 8) & 7] };
          }
          if (rec.tier === "joule") {
            rec.jouleCeilingJ = Math.pow(2, rec.jouleQ88 / 256) * LANDAUER_J;   // summary only; exact value is in the Qty child
            rec.meter = METERS[rec.meterCode];
          }
        }
        var names = [], texts = [];
        kids.forEach(function (k) { if (k.cls === 2) names.push(k); else if (k.cls === 1) texts.push(k); });
        var dec = new TextDecoder();
        rec.name = names.length ? dec.decode(concat(names.map(function (k) { return k.payload; }))) : null;
        rec.text = texts.length ? dec.decode(concat(texts.map(function (k) { return k.payload; }))) : null;
        if (rec.valuePresent) rec.value = (rec.negative ? -1n : 1n) * rec.flux;
        rec.children = kids.filter(function (k) { return k.cls === 0; }).map(function (k) { return k.node; });
        rec.mass = 1 + kids.reduce(function (a, k) { return a + (k.mass || 1); }, 0);
        stack.push({ cls: 0, prefix: pre, node: rec, mass: rec.mass });
      } else {
        stack.push({ cls: cls, prefix: pre, payload: rec.payload, mass: 1 });
      }
      rec.ok = rec.problems.length === 0;
      if (!rec.ok && firstBad < 0) firstBad = fi;
      frames.push(rec);
    }
    var okAll = frames.every(function (x) { return x.ok; }) && stack.length === 1 && stack[0].cls === 0 && frames[n - 1].kind === "Module";
    return { profile: "TERM", version: version, frames: frames, count: n, nodes: frames.filter(function (x) { return x.cls === 0; }).length,
             ok: okAll, firstBad: firstBad, rootDigest: hex(frames[n - 1].prefix), rootNode: frames[n - 1] };
  }
  function concat(arrs) { var len = arrs.reduce(function (a, b) { return a + b.length; }, 0), o = new Uint8Array(len), p = 0; arrs.forEach(function (a) { o.set(a, p); p += a.length; }); return o; }

  root.LstarLiqb1 = { blake3Hash: blake3Hash, blake3DeriveKey: blake3DeriveKey, decodeScore: decodeScore, decodeTerm: decodeTerm,
                      readAtPrefix: readAtPrefix, verifyScoreRootKey: verifyScoreRootKey, hex: hex, unhex: unhex,
                      METERS: METERS, CARRIERS: CARRIERS, STAGES: STAGES, LANDAUER_J: LANDAUER_J };
  if (typeof module !== "undefined") module.exports = root.LstarLiqb1;
})(typeof window !== "undefined" ? window : globalThis);
