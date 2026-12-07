//! LIQB1: the Λ* 64-byte frame. Two profiles:
//!   SCORE (family 0x01): one utterance frame, decode only.
//!   TERM  (family 0x02): a program as a post-order stream, one frame per node,
//!                        each frame sealed by a BLAKE3 Merkle prefix over its children.
//! Field layout follows the Λ* specification, section 2 (LIQB1).
use crate::blake3;
use crate::json::{cat, num, J};
use crate::kinds::KINDS;

pub const METERS: [&str; 5] = ["unmetered", "est_j", "reported_j", "measured_j", "floor_j"];
const EVIDENCE: [&str; 4] = ["Unmetered", "ModelledPrior", "ReportedCounter", "MeasuredShunt"];
pub const CARRIERS: [&str; 16] = [
    "deictic_ray", "optical_gaze", "semg_spike", "neural_ern", "opm_meg_fus", "interoceptive",
    "scene_context", "electrode_potential", "photon", "pressure", "acceleration", "magnetic_flux",
    "temperature", "current", "strain", "chemical",
];
pub const STAGES: [&str; 8] =
    ["none", "transducer", "recorder", "sample", "reduce", "code", "transmit", "actuate"];
/// 1 Lu in joules (exact by convention).
pub const LANDAUER_J: f64 = 2.870979e-21;
const MAGIC: [u8; 4] = *b"LIQB";

fn tier_name(n: u16) -> Option<&'static str> {
    match n {
        1 => Some("root"),
        2 => Some("flux"),
        3 => Some("epist"),
        4 => Some("tempo"),
        5 => Some("joule"),
        6 => Some("sense"),
        _ => None,
    }
}
fn term_context(version: u8) -> Option<&'static str> {
    match version {
        1 => Some("openie.lambda-star.liqb.term.f02.v01"),
        2 => Some("openie.lambda-star.liqb.term.f02.v02"),
        _ => None,
    }
}

#[inline]
fn u64le(b: &[u8], off: usize) -> u64 {
    let mut a = [0u8; 8];
    a.copy_from_slice(&b[off..off + 8]);
    u64::from_le_bytes(a)
}
pub fn hex(b: &[u8]) -> String {
    const H: &[u8; 16] = b"0123456789abcdef";
    let mut s = String::with_capacity(b.len() * 2);
    for x in b {
        s.push(H[(x >> 4) as usize] as char);
        s.push(H[(x & 15) as usize] as char);
    }
    s
}

/// Lower-case hex without leading zeros, as JavaScript's toString(16).
fn hexn(b: u8) -> String {
    let h = hex(&[b]);
    if b < 16 { h[1..].to_string() } else { h }
}

pub struct Refusal {
    pub code: &'static str,
    pub msg: String,
}
fn refuse(code: &'static str, msg: impl Into<String>) -> Refusal {
    Refusal { code, msg: msg.into() }
}

/// Decode one SCORE frame into JSON, or refuse with a stable E-LIQB code.
pub fn decode_score(f: &[u8]) -> Result<String, Refusal> {
    if f.len() != 64 {
        return Err(refuse("E-LIQB-SIZE", cat(&["a SCORE frame is exactly 64 bytes, got ", &num(f.len() as u64)])));
    }
    if f[0..4] != MAGIC {
        return Err(refuse("E-LIQB-MAGIC", "not a LIQB frame"));
    }
    if f[4] == 2 {
        return Err(refuse("E-LIQB-TERM", "family 0x02 is the TERM profile; the SCORE decoder stops"));
    }
    if f[4] != 1 {
        return Err(refuse("E-LIQB-FAMILY", cat(&["unknown LIQB family 0x", &hexn(f[4])])));
    }
    let flags = f[5];
    if flags & 12 == 12 {
        return Err(refuse("E-LIQB-TERM01", "viscosity tag 0b11 is a retired discriminator"));
    }
    let jp = flags & 1 != 0;
    let sp = flags & 2 != 0;
    let tag = (flags >> 2) & 3;
    let tj = u64le(f, 40);
    let cls = ((tj >> 12) & 15) as usize;
    if cls > 3 || (!jp && cls != 0) {
        return Err(refuse(
            "E-LIQB-CLASS",
            cat(&["meter class ", &num(cls as u64), " is not canonical (0..3, and 0 with no @joule)"]),
        ));
    }
    if !sp && (flags >> 4) != 0 {
        return Err(refuse("E-LIQB-UNUSED", "carrier bits set with no @sense"));
    }
    if (!jp || tag == 1 || tag == 2) && f[6] != 0 {
        return Err(refuse("E-LIQB-UNUSED", "byte 6 is set but unused here"));
    }
    if !jp && f[7] != 0 {
        return Err(refuse("E-LIQB-UNUSED", "byte 7 is set but there is no @joule"));
    }
    let carrier_code = sp.then_some(flags >> 4);
    let root = u64le(f, 8);
    let flux = u64le(f, 16);
    let mu = u64le(f, 24);
    let lambda = u64le(f, 32);

    let mut j = J::new();
    j.open();
    j.str("profile", "SCORE");
    j.num("flags", flags as i64);
    j.bool("jouleFlag", jp);
    j.bool("senseFlag", sp);
    j.num("viscTag", tag as i64);
    let carrier = match carrier_code {
        Some(c) if (1..=7).contains(&c) => Some(CARRIERS[c as usize - 1]),
        _ => None,
    };
    j.opt_str("carrier", carrier);
    match carrier_code {
        Some(c) => j.num("carrierCode", c as i64),
        None => j.null("carrierCode"),
    }
    j.num("byte6", f[6] as i64);
    j.num("byte7", f[7] as i64);
    j.u64("root", root);
    j.u64("flux", flux);
    j.u64("mu", mu);
    j.u64("lambda", lambda);
    j.u64("tj", tj);
    j.num("phase", ((tj >> 48) & 0xFFFF) as i64);
    j.num("coupling", ((tj >> 32) & 0xFFFF) as i64);
    j.num("ceilingUj", ((tj >> 16) & 0xFFFF) as i64);
    j.num("meterCode", cls as i64);
    j.num("streamBits", (tj & 0xFFF) as i64);
    j.str("meter", if jp { METERS[cls] } else { "unmetered" });
    j.str("evidence", if jp { EVIDENCE[cls] } else { "Unmetered" });
    if !jp {
        j.null("viscosity");
    } else if tag == 1 {
        j.str("viscosity", "full depth");
    } else if tag == 2 {
        j.str("viscosity", "immediate freeze");
    } else {
        j.str("viscosity", &cat(&["adaptive prefix ", &num(f[6] as u64), " bits"]));
    }
    j.arr_k("rootOps");
    for i in 0..8 {
        let o = (root >> (8 * i)) & 255;
        if o != 0 {
            j.num_item(o as i64);
        }
    }
    j.end_arr();
    let ov = mu & lambda;
    let intent = if ov != 0 {
        "tension"
    } else if lambda != 0 {
        "refuted"
    } else if mu != 0 {
        "affirmed"
    } else {
        "unsettled"
    };
    j.str("intent", intent);
    j.num("muLanes", mu.count_ones() as i64);
    j.num("lamLanes", lambda.count_ones() as i64);
    j.num("bothLanes", ov.count_ones() as i64);
    j.num("fluxOnes", flux.count_ones() as i64);
    j.close();
    Ok(j.s)
}

/// Progressive precision: the share of set lanes in the first k bits, parts per 10,000.
pub fn read_at_prefix(plane: u64, k: u32) -> u32 {
    if k == 0 {
        return 0;
    }
    let mask = if k >= 64 { u64::MAX } else { (1u64 << k) - 1 };
    ((plane & mask).count_ones() as u64 * 10000 / k as u64) as u32
}

#[derive(Clone)]
struct Item {
    cls: u8,
    frame: usize,
    prefix: [u8; 16],
    mass: u64,
    payload: Option<(usize, usize)>, // (start, end) in the stream
}

/// Decode a TERM stream into JSON. Problems are reported per frame; the stream
/// is refused outright only when its length is not a positive multiple of 64.
pub fn decode_term(stream: &[u8]) -> Result<String, Refusal> {
    if stream.is_empty() || stream.len() % 64 != 0 {
        return Err(refuse(
            "E-LIQB-STREAM",
            cat(&["stream length must be a positive multiple of 64, got ", &num(stream.len() as u64)]),
        ));
    }
    let n = stream.len() / 64;
    let mut stack: Vec<Item> = Vec::new();
    let mut version: Option<u8> = None;
    let mut first_bad: i64 = -1;
    let mut all_ok = true;
    let mut nodes = 0i64;
    let mut last_kind_module = false;
    let mut j = J::new();
    j.open();
    j.str("profile", "TERM");
    j.arr_k("frames");
    for fi in 0..n {
        let base = fi * 64;
        let f = &stream[base..base + 64];
        let mut problems: Vec<String> = Vec::new();
        if f[0..4] != MAGIC {
            problems.push("bad magic".into());
        }
        if f[4] != 2 {
            problems.push(cat(&["family 0x", &hexn(f[4]), " is not TERM"]));
        }
        let v = *version.get_or_insert(f[5]);
        if f[5] != v {
            problems.push("mixed TERM versions".into());
        }
        if f[5] != 1 && f[5] != 2 {
            problems.push(cat(&["unsupported TERM version ", &num(f[5] as u64)]));
        }
        let cls = f[6];
        let cls_name = ["NODE", "DATA", "SYM", "EXT"].get(cls as usize).copied().unwrap_or("?");
        let mut kids: Vec<Item> = Vec::new();
        let mut arity = 0usize;
        let mut payload = None;
        if cls == 0 {
            arity = ((u64le(f, 8) >> 32) & 0xFFFF) as usize;
            if arity > stack.len() {
                problems.push("arity underflow".into());
                arity = stack.len();
            }
            kids = stack.split_off(stack.len() - arity);
        } else if (1..=3).contains(&cls) {
            let len = f[7] as usize;
            payload = Some((base + 8, base + (8 + len).min(64)));
        } else {
            problems.push(cat(&["unknown frame class ", &num(cls as u64)]));
        }
        let mut pre = [0u8; 16];
        pre.copy_from_slice(&f[48..64]);
        let mut integrity: Option<&str> = None;
        if let Some(ctx) = term_context(v) {
            let mut mat = Vec::with_capacity(48 + 16 * kids.len());
            mat.extend_from_slice(&f[..48]);
            for k in &kids {
                mat.extend_from_slice(&k.prefix);
            }
            integrity = Some(match blake3::derive_key(ctx, &mat) {
                None => "unchecked",
                Some(d) if d[..16] == pre => "ok",
                Some(_) => "mismatch",
            });
            if integrity == Some("mismatch") {
                problems.push("integrity prefix mismatch".into());
            }
        }

        j.open();
        j.num("index", fi as i64);
        j.num("cls", cls as i64);
        j.str("clsName", cls_name);
        if let Some((a, b)) = payload {
            j.num("payloadStart", (a - base) as i64);
            j.num("payloadEnd", (b - base) as i64);
        }
        j.opt_str("integrity", integrity);
        j.arr_k("kids");
        for k in &kids {
            j.num_item(k.frame as i64);
        }
        j.end_arr();
        let is_node = cls == 0;
        let mut kind_is_module = false;
        if is_node {
            nodes += 1;
            let r = u64le(f, 8);
            let tj = u64le(f, 40);
            let op = (r & 255) as usize;
            let kind: String = if op >= 1 && op <= KINDS.len() {
                KINDS[op - 1].to_string()
            } else {
                cat(&["opcode ", &num(op as u64)])
            };
            kind_is_module = kind == "Module";
            j.num("opcode", op as i64);
            j.str("kind", &kind);
            j.num("atom", ((r >> 8) & 63) as i64);
            let value_present = (r >> 14) & 1 == 1;
            j.bool("valuePresent", value_present);
            j.bool("negative", (r >> 15) & 1 == 1);
            j.num("unitCode", ((r >> 16) & 0xFFFF) as i64);
            j.num("arity", arity as i64);
            let operand = ((r >> 48) & 0xFFFF) as u16;
            j.num("operand", operand as i64);
            j.u64("flux", u64le(f, 16));
            j.u64("mu", u64le(f, 24));
            j.u64("lambda", u64le(f, 32));
            j.u64("tj", tj);
            j.num("slot", ((tj >> 48) & 0xFFFF) as i64);
            j.num("coupling", ((tj >> 32) & 0xFFFF) as i64);
            let q88 = ((tj >> 16) & 0xFFFF) as u32;
            j.num("jouleQ88", q88 as i64);
            let meter_code = ((tj >> 12) & 15) as usize;
            j.num("meterCode", meter_code as i64);
            j.num("depth", (tj & 0xFFF) as i64);
            if kind == "TierClause" {
                let t = operand & 7;
                let tier = tier_name(t).map(str::to_string).unwrap_or_else(|| cat(&["tier ", &num(t as u64)]));
                j.str("tier", &tier);
                if v == 2 && t == 6 {
                    j.open_k("sense");
                    if operand & 8 != 0 {
                        j.str("carrier", CARRIERS[((operand >> 4) & 15) as usize]);
                    } else {
                        j.null("carrier");
                    }
                    j.str("stage", STAGES[((operand >> 8) & 7) as usize]);
                    j.close();
                }
                if tier == "joule" {
                    // Summary only; the exact ceiling is in the Qty child.
                    j.f64_bits("jouleCeilingJ", (q88 as f64 / 256.0).exp2() * LANDAUER_J);
                    if let Some(m) = METERS.get(meter_code) {
                        j.str("meter", m);
                    }
                }
            }
            let mut name: Vec<u8> = Vec::new();
            let mut text: Vec<u8> = Vec::new();
            let (mut has_name, mut has_text) = (false, false);
            for k in &kids {
                if let Some((a, b)) = k.payload {
                    if k.cls == 2 {
                        has_name = true;
                        name.extend_from_slice(&stream[a..b]);
                    } else if k.cls == 1 {
                        has_text = true;
                        text.extend_from_slice(&stream[a..b]);
                    }
                }
            }
            if has_name {
                j.str("name", &String::from_utf8_lossy(&name));
            } else {
                j.null("name");
            }
            if has_text {
                j.str("text", &String::from_utf8_lossy(&text));
            } else {
                j.null("text");
            }
            let mass = 1 + kids.iter().map(|k| k.mass).sum::<u64>();
            j.num("mass", mass as i64);
            stack.push(Item { cls: 0, frame: fi, prefix: pre, mass, payload: None });
        } else {
            stack.push(Item { cls, frame: fi, prefix: pre, mass: 1, payload });
        }
        j.arr_k("problems");
        for p in &problems {
            j.str_item(p);
        }
        j.end_arr();
        let ok = problems.is_empty();
        j.bool("ok", ok);
        j.close();
        if !ok {
            all_ok = false;
            if first_bad < 0 {
                first_bad = fi as i64;
            }
        }
        if fi == n - 1 {
            last_kind_module = kind_is_module;
        }
    }
    j.end_arr();
    let ok_all = all_ok && stack.len() == 1 && stack[0].cls == 0 && last_kind_module;
    match version {
        Some(v) => j.num("version", v as i64),
        None => j.null("version"),
    }
    j.num("count", n as i64);
    j.num("nodes", nodes);
    j.bool("ok", ok_all);
    j.num("firstBad", first_bad);
    j.str("rootDigest", &hex(&stream[stream.len() - 16..]));
    j.close();
    Ok(j.s)
}
