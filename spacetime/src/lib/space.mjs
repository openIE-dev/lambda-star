// Parsing and geometry for the data the Λ* test programs write (src/data/*.txt).
// Used twice: at build time, to draw every picture into the page (so it is there at first
// paint, with no script), and in the browser, to move it. Pure functions only.

/** "a/b" or "a" to a number. */
export function frac(s) {
  const k = s.indexOf("/");
  return k < 0 ? Number(s) : Number(s.slice(0, k)) / Number(s.slice(k + 1));
}

/** move.txt: label i of the caterpillar at (ax, ay) goes to target j of the butterfly at (bx, by), on the 1024 grid. */
export function parseMove(txt) {
  return txt.trim().split("\n").map((l) => {
    const [i, j, ax, ay, bx, by] = l.trim().split(/\s+/).map(Number);
    return { i, j, ax, ay, bx, by };
  });
}

/** crossings.txt: labels i and j pass the point (x, y) at times t and u of the move (exact fractions). */
export function parseCrossings(txt) {
  return txt.trim().split("\n").map((l) => {
    const [i, j, t, u, x, y] = l.trim().split(/\s+/);
    return { i: Number(i), j: Number(j), t: frac(t), u: frac(u), x: frac(x), y: frac(y) };
  });
}

/** field.txt: field[form][scale] = the 4^scale block sums of that scale, in row order, as the sparse tree returns them. */
export function parseField(txt) {
  const f = [[], []];
  for (const l of txt.trim().split("\n")) {
    const v = l.trim().split(/\s+/).map(Number);
    f[v[0]][v[1]] = v.slice(2);
  }
  return f;
}

/** Where a label is at time t (0..1): on the straight line. */
export function at(m, t) { return [m.ax + (m.bx - m.ax) * t, m.ay + (m.by - m.ay) * t]; }

/** The quarter turn of the 1024 grid used by the flux test: (x, y) -> (1023 - y, x). */
export function turn(x, y) { return [1023 - y, x]; }

/** The move's velocity on 64 x 64 cells (cell side 16): per cell, the count of labels starting there and the sum of
 *  their displacements. The same deposit the flux test makes. */
export function deposit(moves) {
  const cells = new Map();
  for (const m of moves) {
    const c = Math.floor(m.ay / 16) * 64 + Math.floor(m.ax / 16);
    const e = cells.get(c) || { c, n: 0, vx: 0, vy: 0 };
    e.n += 1; e.vx += m.bx - m.ax; e.vy += m.by - m.ay;
    cells.set(c, e);
  }
  return cells;
}

/** The flux test's comparison, redone on the program's own move: the view of the velocity through the quarter turn
 *  against the velocity of the turned move. Returns the cells that move and how many differ under each rule. */
export function quarterTurn(moves) {
  const given = deposit(moves);
  const turned = deposit(moves.map((m) => {
    const [ax, ay] = turn(m.ax, m.ay), [bx, by] = turn(m.bx, m.by);
    return { ...m, ax, ay, bx, by };
  }));
  const rows = [];
  let vectorBad = 0, scalarBad = 0;
  for (const e of turned.values()) {
    if (e.vx === 0 && e.vy === 0) continue;
    // turned cell (cx', cy') comes from the given cell (cy', 63 - cx')
    const cx = e.c % 64, cy = Math.floor(e.c / 64);
    const src = given.get((63 - cx) * 64 + cy) || { n: 0, vx: 0, vy: 0 };
    const vec = [-src.vy, src.vx], sca = [src.vx, src.vy];
    if (vec[0] !== e.vx || vec[1] !== e.vy) vectorBad++;
    if (sca[0] !== e.vx || sca[1] !== e.vy) scalarBad++;
    rows.push({ cx, cy, n: e.n, truth: [e.vx, e.vy], vec, sca });
  }
  return { rows, vectorBad, scalarBad };
}

/** Which butterfly part target j is: 0 the body (0..15), then wings 1..4 of 28 targets each. */
export function part(j) { return j < 16 ? 0 : 1 + Math.floor((j - 16) / 28); }

/** Numbers as the pages print them. */
export const fmt = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/** One form at one scale as SVG paths in a 64 x 64 box: blocks that are not 0, grouped into ten shades. */
export function fieldPaths(field, f, s) {
  const v = field[f][s], n = 1 << s, w = 64 / n, max = Math.max(...v);
  const buckets = new Map();
  v.forEach((x, k) => {
    if (!x) return;
    const o = Math.max(1, Math.round((x / max) * 10));
    const bx = (k % n) * w, by = Math.floor(k / n) * w;
    buckets.set(o, (buckets.get(o) || "") + `M${bx} ${by}h${w}v${w}h-${w}z`);
  });
  return [...buckets].sort((a, b) => a[0] - b[0]).map(([o, d]) => ({ o: o / 10, d }));
}

const r1 = (n) => Math.round(n * 10) / 10;

/** Arrows from cell centres (cell side 16) by the average motion v / n: one path of shafts, one of filled heads. */
export function arrows(rows, key) {
  let line = "", head = "";
  for (const r of rows) {
    const v = r[key], x0 = r.cx * 16 + 8, y0 = r.cy * 16 + 8, x1 = x0 + v[0] / r.n, y1 = y0 + v[1] / r.n;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1) continue;
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len, h = Math.min(14, len * 0.45), w = h * 0.5;
    const bx = x1 - ux * h, by = y1 - uy * h;
    line += `M${r1(x0)} ${r1(y0)}L${r1(bx)} ${r1(by)}`;
    head += `M${r1(x1)} ${r1(y1)}L${r1(bx - uy * w)} ${r1(by + ux * w)}L${r1(bx + uy * w)} ${r1(by - ux * w)}z`;
  }
  return { line, head };
}

/** The box around every arrow's two ends, padded: an SVG viewBox. */
export function arrowBox(rows, keys, pad = 16) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rows) for (const k of keys) {
    const a = [r.cx * 16 + 8, r.cy * 16 + 8], b = [a[0] + r[k][0] / r.n, a[1] + r[k][1] / r.n];
    for (const [x, y] of [a, b]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  return `${Math.floor(x0 - pad)} ${Math.floor(y0 - pad)} ${Math.ceil(x1 - x0 + 2 * pad)} ${Math.ceil(y1 - y0 + 2 * pad)}`;
}
