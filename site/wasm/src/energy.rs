//! The energy-admission rule, as the site pictures it. Integer arithmetic only,
//! so every reader gets the same verdict. Costs here are illustrative units,
//! not measurements.

/// Admission verdict for work of `units` at `per_unit` against `ceiling`.
/// Returns the total cost, with bit 63 set when the work is refused.
pub fn admit(units: u32, per_unit: u32, ceiling: u64) -> u64 {
    let cost = units as u64 * per_unit as u64;
    if cost > ceiling { cost | 1 << 63 } else { cost }
}

/// The landing-page budget bar: `n` blocks, work in permille, budget in permille.
/// Returns, per block, 0 = unlit, 1 = lit under the budget, 2 = lit past it,
/// plus a final byte: 1 if the build is refused.
pub fn budget_bar(work_permille: u32, n: u32, budget_permille: u32) -> Vec<u8> {
    let n = n.clamp(1, 256);
    // fill = 0.08 + 0.92 * work, in permille, rounded to whole blocks.
    let fill = 80 + 92 * work_permille.min(1000) / 100;
    let on = (fill * n + 500) / 1000;
    let mut out = Vec::with_capacity(n as usize + 1);
    for b in 0..n {
        let lit = b < on;
        // block centre (b + 0.5)/n past the budget?
        let past = (2 * b + 1) * 1000 > 2 * budget_permille * n;
        out.push(if !lit { 0 } else if past { 2 } else { 1 });
    }
    out.push((fill > budget_permille) as u8);
    out
}
