// Reading the frames the Λ* program `plate` wrote (lambda-star-system/src/continuum/plate). Pure functions, used at
// build time (the first frame is on the page before any script runs) and in the browser (touch any byte).
// The PROBE profile (family 0x03, version 1; proposed with D-384):
//   0..4 "LIQB"; 4 family 3; 5 version 1; 6 class (0 VALUE, 1 DATA); 7 a DATA frame's payload length
//   8..16 @root: bits 0-15 handle, 32-35 representation (0 scalar, 1 vector), 36-39 component, 40-47 d, 48-55 arity,
//         56 present, 57 negative;  16..24 @flux: a magnitude;  24..40 @epist: 0 (exact);
//   40..48 @tempo+@joule: bits 48-63 the query's index, the rest 0 (not metered);
//   48..64 seal: SHA-256(bytes 0..48, then the children's seals)[0..16]

export const STEPS = [8, 32, 64];
export const SCALES = [2, 3, 4];
/** The resolution table as plate interned it: heat (a scalar) and heat flow (a 2-vector) at scales 2, 3 and 4. */
export const ROWS = [2, 3, 4].flatMap((s) => [[0, 0, s, 0, 0, 1, 0, 0], [1, 0, s, 0, 0, 1, 0, 18]]);
export const FORMS = ["heat", "heat flow"];

/** plate.txt: one line per snapshot, the step and then the heat of all 4,096 cells in row order. */
export function parseField(txt) {
  return txt.trim().split("\n").map((l) => { const v = l.trim().split(/\s+/).map(Number); return { step: v[0], cells: v.slice(1) }; });
}

/** Query index of block b (row order) at scale s after snapshot j, in the order plate wrote them. */
export function queryIndex(j, s, b) {
  let q = j * (16 + 64 + 256);
  for (let k = 2; k < s; k++) q += 1 << (2 * k);
  return q + b;
}
export function queryOf(q) {
  const j = Math.floor(q / 336); let r = q % 336, s = 2;
  while (r >= 1 << (2 * s)) { r -= 1 << (2 * s); s++; }
  const n = 1 << s;
  return { j, step: STEPS[j], s, b: r, bx: r % n, by: Math.floor(r / n) };
}
/** Byte offset in plate.bin of query q's three frames: heat VALUE, heat-flow DATA, heat-flow VALUE. */
export const frameOffset = (q) => 64 * (1 + 3 * q);

const u64 = (b, o) => { let w = 0n; for (let i = 7; i >= 0; i--) w = (w << 8n) | BigInt(b[o + i]); return w; };
const smag = (w) => (w >= 1n << 63n ? -Number(w - (1n << 63n)) : Number(w));

/** Reads one frame of a query's three (kind 0 heat, 1 its data, 2 heat flow) from bytes w (192 bytes, the three frames).
 *  Returns { ok, why } or the six channel readings. Seals are checked separately (sealed: [bool, bool, bool]). */
export function readFrame(w, kind, wantQ, sealed) {
  const o = [0, 64, 128][kind === 0 ? 0 : kind === 1 ? 1 : 2];
  const f = w.subarray(o, o + 64);
  if (f[0] !== 76 || f[1] !== 73 || f[2] !== 81 || f[3] !== 66) return { ok: false, why: "it does not start with LIQB, so it is not a frame" };
  if (f[4] !== 3 || f[5] !== 1) return { ok: false, why: "its header names family " + f[4] + ", version " + f[5] + ", not a probe frame" };
  const cls = f[6];
  if (kind === 1) {
    if (cls !== 1 || f[7] !== 16) return { ok: false, why: "a data frame of two components must say class 1, length 16" };
    const vx = smag(u64(f, 8)), vy = smag(u64(f, 16));
    return { ok: true, rows: {
      root: "the payload of the heat-flow frame after it",
      flux: "two components: " + fmtN(vx) + " to the right, " + fmtN(vy) + " downward",
      epist: "exact: the store holds every value", tempo: "carried by the frame after it", joule: "not metered",
      seal: sealed[1] ? "intact" : "broken: the bytes no longer match the seal" }, sealOk: sealed[1] };
  }
  if (cls !== 0) return { ok: false, why: "it says class " + cls + " where a value frame must say 0" };
  const root = u64(f, 8), h = Number(root & 0xffffn), rep = Number((root >> 32n) & 15n), d = Number((root >> 40n) & 255n);
  const arity = Number((root >> 48n) & 255n), neg = (root >> 57n) & 1n;
  if (h >= ROWS.length) return { ok: false, why: "its handle " + h + " names no row: the table has " + ROWS.length };
  const row = ROWS[h], rowVec = row[7] === 18;
  if (rowVec !== (rep === 1)) return { ok: false, why: "its row says " + (rowVec ? "a 2-vector" : "a scalar") + ", the frame says " + (rep === 1 ? "a vector" : "a scalar") };
  if (rowVec && (d !== 2 || arity !== 1)) return { ok: false, why: "a 2-vector must name d = 2 and one child frame" };
  const tj = u64(f, 40), q = Number(tj >> 48n), Q = queryOf(q), n = 1 << Q.s;
  const meaning = FORMS[row[0]] + " at scale " + row[2] + " (" + (1 << row[2]) + " × " + (1 << row[2]) + "), as given, version " + row[5] + "; handle " + h;
  const when = q === wantQ ? "after step " + Q.step + " (query " + q + ")" : "query " + q + ", after step " + Q.step + ": not the block asked for";
  const epist = u64(f, 24) === 0n && u64(f, 32) === 0n ? "exact: the store holds every value" : "evidence words set: not what the program wrote";
  const joule = (tj & 0xffffffffffffn) === 0n ? "not metered" : "a cost field set: not what the program wrote";
  const flux = rowVec ? "a 2-vector, carried in the data frame before it" : fmtN((neg ? -1 : 1) * Number(u64(f, 16))) + " units of heat in the block";
  const sealOk = rowVec ? sealed[2] && sealed[1] : sealed[0];
  return { ok: true, q, rows: { root: meaning, flux, epist, tempo: when, joule,
    seal: sealOk ? "intact" : rowVec && !sealed[1] ? "broken: its child no longer matches" : "broken: the bytes no longer match the seal" }, sealOk, block: [Q.bx, Q.by, n] };
}
export const fmtN = (v) => v.toLocaleString("en-US");

/** Heat at the finest scale as SVG paths in a 64 x 64 box, cells grouped into 12 shades (white to red). */
export function heatPaths(cells) {
  const max = Math.max(...cells) || 1, buckets = new Map();
  cells.forEach((v, k) => {
    if (v <= 0) return;
    const o = Math.min(11, Math.floor(Math.sqrt(v / max) * 12));
    buckets.set(o, (buckets.get(o) || "") + `M${k % 64} ${Math.floor(k / 64)}h1v1h-1z`);
  });
  return [...buckets].sort((a, b) => a[0] - b[0]).map(([o, d]) => ({ o, d }));
}
/** The twelve shades: white through amber to red. */
export const SHADES = Array.from({ length: 12 }, (_, i) => {
  const v = (i + 1) / 12, a = [253, 246, 232], b = [233, 168, 40], c = [220, 79, 55], e = [140, 28, 28];
  const [p, q, k] = v < 0.45 ? [a, b, v / 0.45] : v < 0.8 ? [b, c, (v - 0.45) / 0.35] : [c, e, (v - 0.8) / 0.2];
  return `rgb(${p.map((x, i2) => Math.round(x + (q[i2] - x) * k)).join(",")})`;
});
/** Which channel a byte belongs to, as lambdastar.org colours them. */
export const CH = (b) => (b < 8 ? "hdr" : b < 16 ? "root" : b < 24 ? "flux" : b < 40 ? "epist" : b < 44 ? "joule" : b < 48 ? "tempo" : "seal");
