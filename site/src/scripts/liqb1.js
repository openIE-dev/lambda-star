/* Λ* LIQB1 frame reader, page side. The decoding, the refusal codes and the BLAKE3
   integrity checks all run in Rust compiled to WebAssembly (site/wasm). This file
   only turns the Rust output into page objects: u64 fields become BigInt, f64 fields
   arrive as exact IEEE-754 bits, and TERM children are linked back into a tree. */
import init, * as W from "../wasm/lstar.js";
/* relative to this module, so the site works at / (lambdastar.org) and under /lambda-star/ (GitHub Pages) */
const wasmUrl = new URL("../wasm/lstar_bg.wasm", import.meta.url);

export const METERS = ["unmetered", "est_j", "reported_j", "measured_j", "floor_j"];
export const CARRIERS = ["deictic_ray", "optical_gaze", "semg_spike", "neural_ern", "opm_meg_fus", "interoceptive", "scene_context",
  "electrode_potential", "photon", "pressure", "acceleration", "magnetic_flux", "temperature", "current", "strain", "chemical"];
export const STAGES = ["none", "transducer", "recorder", "sample", "reduce", "code", "transmit", "actuate"];
export const LANDAUER_J = 2.870979e-21;

const U64 = ["root", "flux", "mu", "lambda", "tj"];

export function hex(b) { return Array.prototype.map.call(b, (x) => (x < 16 ? "0" : "") + x.toString(16)).join(""); }
export function unhex(h) { const o = new Uint8Array(h.length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(2 * i, 2), 16); return o; }
function f64(bitsHex) { const dv = new DataView(new ArrayBuffer(8)); dv.setBigUint64(0, BigInt("0x" + bitsHex)); return dv.getFloat64(0); }
function big(o) { for (const k of U64) if (typeof o[k] === "string") o[k] = BigInt(o[k]); return o; }
function refusal(e) {
  const s = String(e && e.message ? e.message : e), i = s.indexOf(": ");
  const x = new Error(s); x.code = i > 0 ? s.slice(0, i) : "E-LIQB"; return x;
}

function decodeScore(f) {
  let d;
  try { d = JSON.parse(W.decodeScore(f)); } catch (e) { throw refusal(e); }
  big(d);
  d.prefix = f.slice(48, 64);
  return d;
}

function decodeTerm(stream) {
  let r;
  try { r = JSON.parse(W.decodeTerm(stream)); } catch (e) { throw refusal(e); }
  const items = [];
  const frames = r.frames.map((fr) => {
    const base = fr.index * 64, f = stream.slice(base, base + 64);
    const rec = { index: fr.index, bytes: f, ok: fr.ok, problems: fr.problems, cls: fr.cls, clsName: fr.clsName };
    if (fr.payloadStart !== undefined) rec.payload = f.slice(fr.payloadStart, fr.payloadEnd);
    if (fr.integrity !== null) rec.integrity = fr.integrity;
    rec.prefix = f.slice(48, 64);
    if (fr.cls === 0) {
      for (const k of ["opcode", "kind", "atom", "valuePresent", "negative", "unitCode", "arity", "operand"]) rec[k] = fr[k];
      for (const k of ["flux", "mu", "lambda", "tj"]) rec[k] = BigInt(fr[k]);
      for (const k of ["slot", "coupling", "jouleQ88", "meterCode", "depth"]) rec[k] = fr[k];
      rec.kids = fr.kids.map((i) => items[i]);
      if (fr.tier !== undefined) rec.tier = fr.tier;
      if (fr.sense !== undefined) rec.sense = fr.sense;
      if (fr.jouleCeilingJ !== undefined) rec.jouleCeilingJ = f64(fr.jouleCeilingJ);
      if (fr.meter !== undefined) rec.meter = fr.meter;
      rec.name = fr.name; rec.text = fr.text;
      if (rec.valuePresent) rec.value = (rec.negative ? -1n : 1n) * rec.flux;
      rec.children = rec.kids.filter((k) => k.cls === 0).map((k) => k.node);
      rec.mass = fr.mass;
      items[fr.index] = { cls: 0, prefix: rec.prefix, node: rec, mass: rec.mass };
    } else {
      items[fr.index] = { cls: fr.cls, prefix: rec.prefix, payload: rec.payload, mass: 1 };
    }
    return rec;
  });
  return { profile: "TERM", version: r.version, frames, count: r.count, nodes: r.nodes, ok: r.ok, firstBad: r.firstBad,
    rootDigest: r.rootDigest, rootNode: frames[frames.length - 1] };
}

function api() {
  return {
    decodeScore, decodeTerm, hex, unhex, METERS, CARRIERS, STAGES, LANDAUER_J,
    readAtPrefix: (plane, k) => W.readAtPrefix(BigInt.asUintN(64, plane), k),
    verifyScoreRootKey: (f, rootKeyHex) => hex(f.slice(48, 64)) === rootKeyHex.slice(0, 32),
    blake3Hash: (b) => { try { return W.blake3Hash(b); } catch (e) { throw new Error(String(e)); } },
    blake3DeriveKey: (c, b) => { try { return W.blake3DeriveKey(c, b); } catch (e) { throw new Error(String(e)); } },
    admit: (units, perUnit, ceiling) => { const v = W.admit(units, perUnit, BigInt(ceiling)); return { cost: Number(v & ((1n << 63n) - 1n)), refused: v >> 63n === 1n }; },
    budgetBar: (work, n, budget) => W.budgetBar(work, n, budget),
  };
}

let ready = null;
/** Load the Rust reader once. `source` lets tests pass the wasm bytes directly. */
export function loadLiqb1(source) {
  if (!ready) ready = init({ module_or_path: source || wasmUrl }).then(api);
  return ready;
}
