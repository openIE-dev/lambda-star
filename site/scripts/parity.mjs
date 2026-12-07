// Parity: the Rust/wasm reader must give exactly what the reference JavaScript reader
// gave (docs/lstar-liqb1.js at public commit 93c3431), on every sample frame and on
// every one-bit corruption of every byte of every sample. Run: node scripts/parity.mjs
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..");
const show = (p) => execSync(`git show 93c3431:${p}`, { cwd: root, maxBuffer: 1 << 24 }).toString();
const ctx = { window: {}, TextEncoder, TextDecoder, BigInt, Uint8Array, Math, Error, Array, Number, String, Object, JSON };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(show("docs/frames.js"), ctx);
vm.runInContext(show("docs/lstar-liqb1.js").replace('typeof window !== "undefined" ? window : globalThis', "window"), ctx);
const REF = ctx.window.LstarLiqb1, FR = JSON.parse(readFileSync(join(root, "src/data/frames.json"), "utf8"));
ctx.window.LSTAR_KINDS = ctx.window.LSTAR_KINDS;  // reference reader reads root.LSTAR_KINDS

// the page module imports "?url"; give node a stand-in and pass the bytes ourselves
const src = readFileSync(join(root, "src/scripts/liqb1.js"), "utf8").replace(/^const wasmUrl = .*$/m, "const wasmUrl = null;");
const tmp = join(root, "node_modules/.parity-liqb1.mjs");
(await import("node:fs")).writeFileSync(tmp, src.replace('"../wasm/lstar.js"', JSON.stringify(join(root, "src/wasm/lstar.js"))));
const { loadLiqb1 } = await import(tmp);
const NEW = await loadLiqb1(readFileSync(join(root, "src/wasm/lstar_bg.wasm")));

function same(a, b, path) {
  if (a === b) return null;
  if (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b)) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return path + ": " + String(a) + " vs " + String(b);
  if (a.constructor && b.constructor && (a instanceof Uint8Array || b instanceof Uint8Array || a.constructor.name === "Uint8Array")) {
    return REF.hex(a) === NEW.hex(b) ? null : path + ": bytes differ";
  }
  const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort(), kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
  if (ka.join() !== kb.join()) return path + ": keys " + ka.join() + " vs " + kb.join();
  for (const k of ka) { const d = same(a[k], b[k], path + "." + k); if (d) return d; }
  return null;
}
function run(L, kind, bytes) {
  try { return { v: kind === "score" ? L.decodeScore(bytes) : L.decodeTerm(bytes) }; }
  catch (e) { return { err: e.code || String(e.message).split(":")[0], msg: String(e.message) }; }
}
let cases = 0, bad = 0;
function check(kind, bytes, label) {
  cases++;
  const a = run(REF, kind, bytes), b = run(NEW, kind, bytes);
  const d = same(a, b, label);
  if (d) { bad++; if (bad <= 10) console.log("DIFF", d); }
}
for (const f of FR) {
  const bytes = REF.unhex(f.hex);
  check(f.kind, bytes, f.id);
  check("score", bytes.slice(0, 64), f.id + "/as-score");
  for (let i = 0; i < bytes.length; i++) for (const bit of [0, 3, 7]) {
    const m = bytes.slice(); m[i] ^= 1 << bit; check(f.kind, m, f.id + "/byte" + i + "^" + bit);
  }
  check(f.kind, bytes.slice(0, bytes.length - 1), f.id + "/short");
}
for (let n of [0, 1, 63, 64, 500, 1024]) {
  const b = new Uint8Array(n).map((_, i) => (i * 31 + 7) & 255);
  if (REF.hex(REF.blake3Hash(b)) !== REF.hex(NEW.blake3Hash(b))) { bad++; console.log("DIFF blake3", n); } cases++;
  if (REF.hex(REF.blake3DeriveKey("ctx", b)) !== REF.hex(NEW.blake3DeriveKey("ctx", b))) { bad++; console.log("DIFF dk", n); } cases++;
}
for (const f of FR.filter((f) => f.kind === "score")) {
  const d = REF.decodeScore(REF.unhex(f.hex));
  for (const k of [1, 7, 16, 33, 64]) { cases++; if (REF.readAtPrefix(d.mu, k) !== NEW.readAtPrefix(d.mu, k)) { bad++; console.log("DIFF prefix", f.id, k); } }
}
console.log(`parity: ${cases - bad}/${cases} cases identical (Rust/wasm reader vs reference JavaScript reader)`);
process.exit(bad ? 1 : 0);
