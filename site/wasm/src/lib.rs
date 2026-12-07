//! The Λ* site's one WebAssembly boundary.
//!
//! * `liqb1`  — the 64-byte frame reader: SCORE and TERM profiles, stable
//!   E-LIQB refusal codes, and BLAKE3 Merkle integrity for TERM streams.
//! * `energy` — the admission rule the energy pictures draw: integer-only,
//!   so the verdict is the same in every browser.
//!
//! Everything here is a pure function of its input bytes. No clock, no
//! randomness, no network.
pub mod blake3;
pub mod energy;
mod json;
mod kinds;
pub mod liqb1;

use wasm_bindgen::prelude::*;

fn js_refusal(r: liqb1::Refusal) -> JsValue {
    // "CODE: message" — the page splits the code back out.
    JsValue::from_str(&json::cat(&[r.code, ": ", &r.msg]))
}

/// Decode one SCORE frame. Returns JSON (u64 fields as decimal strings).
#[wasm_bindgen(js_name = decodeScore)]
pub fn decode_score(frame: &[u8]) -> Result<String, JsValue> {
    liqb1::decode_score(frame).map_err(js_refusal)
}

/// Decode a TERM stream. Returns JSON; per-frame problems are inside it.
#[wasm_bindgen(js_name = decodeTerm)]
pub fn decode_term(stream: &[u8]) -> Result<String, JsValue> {
    liqb1::decode_term(stream).map_err(js_refusal)
}

/// Parts per 10,000 of set lanes among the first `k` bits of `plane`.
#[wasm_bindgen(js_name = readAtPrefix)]
pub fn read_at_prefix(plane: u64, k: u32) -> u32 {
    liqb1::read_at_prefix(plane, k)
}

/// BLAKE3 of at most 1024 bytes.
#[wasm_bindgen(js_name = blake3Hash)]
pub fn blake3_hash(input: &[u8]) -> Result<Vec<u8>, JsValue> {
    blake3::hash(input).map(|h| h.to_vec()).ok_or_else(|| JsValue::from_str("input over one chunk"))
}

/// BLAKE3 derive_key(context, material), material of at most 1024 bytes.
#[wasm_bindgen(js_name = blake3DeriveKey)]
pub fn blake3_derive_key(context: &str, material: &[u8]) -> Result<Vec<u8>, JsValue> {
    blake3::derive_key(context, material)
        .map(|h| h.to_vec())
        .ok_or_else(|| JsValue::from_str("input over one chunk"))
}

/// Energy admission: total cost, bit 63 set when refused. Illustrative units.
#[wasm_bindgen]
pub fn admit(units: u32, per_unit: u32, ceiling: u64) -> u64 {
    energy::admit(units, per_unit, ceiling)
}

/// The budget bar's block states (0 unlit, 1 under, 2 past) plus a refused byte.
#[wasm_bindgen(js_name = budgetBar)]
pub fn budget_bar(work_permille: u32, n: u32, budget_permille: u32) -> Vec<u8> {
    energy::budget_bar(work_permille, n, budget_permille)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blake3_matches_reference() {
        for n in [0usize, 1, 63, 64, 65, 128, 500, 1023, 1024] {
            let input: Vec<u8> = (0..n).map(|i| (i * 7 + 3) as u8).collect();
            assert_eq!(blake3::hash(&input).unwrap(), *::blake3::hash(&input).as_bytes(), "hash n={n}");
            let ctx = "openie.lambda-star.liqb.term.f02.v02";
            assert_eq!(blake3::derive_key(ctx, &input).unwrap(), ::blake3::derive_key(ctx, &input), "dk n={n}");
        }
        assert!(blake3::hash(&[0u8; 1025]).is_none());
    }

    #[test]
    fn score_refusals() {
        assert_eq!(liqb1::decode_score(&[0u8; 63]).err().unwrap().code, "E-LIQB-SIZE");
        assert_eq!(liqb1::decode_score(&[0u8; 64]).err().unwrap().code, "E-LIQB-MAGIC");
        let mut f = [0u8; 64];
        f[..4].copy_from_slice(b"LIQB");
        f[4] = 2;
        assert_eq!(liqb1::decode_score(&f).err().unwrap().code, "E-LIQB-TERM");
        f[4] = 1;
        assert!(liqb1::decode_score(&f).is_ok());
        f[5] = 12;
        assert_eq!(liqb1::decode_score(&f).err().unwrap().code, "E-LIQB-TERM01");
    }

    #[test]
    fn admission_is_integer_and_strict() {
        assert_eq!(energy::admit(2500, 20, 50_000), 50_000);
        assert_eq!(energy::admit(2501, 20, 50_000), 50_020 | 1 << 63);
        let bar = energy::budget_bar(1000, 30, 680);
        assert_eq!(*bar.last().unwrap(), 1);
        let bar = energy::budget_bar(0, 30, 680);
        assert_eq!(*bar.last().unwrap(), 0);
    }
}
