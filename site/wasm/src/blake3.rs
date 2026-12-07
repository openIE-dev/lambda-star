//! BLAKE3 for inputs of at most one chunk (1024 bytes): `hash` and `derive_key`.
//! A frame body plus its children's prefixes always fits one chunk, so this is
//! all the reader needs. Checked against the reference `blake3` crate in tests.

const IV: [u32; 8] = [
    0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19,
];
const PERM: [usize; 16] = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const CHUNK_START: u32 = 1;
const CHUNK_END: u32 = 2;
const ROOT: u32 = 8;
const DERIVE_KEY_CONTEXT: u32 = 32;
const DERIVE_KEY_MATERIAL: u32 = 64;
pub const CHUNK_LEN: usize = 1024;

#[inline(always)]
fn g(s: &mut [u32; 16], a: usize, b: usize, c: usize, d: usize, mx: u32, my: u32) {
    s[a] = s[a].wrapping_add(s[b]).wrapping_add(mx);
    s[d] = (s[d] ^ s[a]).rotate_right(16);
    s[c] = s[c].wrapping_add(s[d]);
    s[b] = (s[b] ^ s[c]).rotate_right(12);
    s[a] = s[a].wrapping_add(s[b]).wrapping_add(my);
    s[d] = (s[d] ^ s[a]).rotate_right(8);
    s[c] = s[c].wrapping_add(s[d]);
    s[b] = (s[b] ^ s[c]).rotate_right(7);
}

fn compress(cv: &[u32; 8], block: &[u32; 16], block_len: u32, flags: u32) -> [u32; 16] {
    let mut s = [
        cv[0], cv[1], cv[2], cv[3], cv[4], cv[5], cv[6], cv[7], IV[0], IV[1], IV[2], IV[3], 0, 0,
        block_len, flags,
    ];
    let mut m = *block;
    for r in 0..7 {
        g(&mut s, 0, 4, 8, 12, m[0], m[1]);
        g(&mut s, 1, 5, 9, 13, m[2], m[3]);
        g(&mut s, 2, 6, 10, 14, m[4], m[5]);
        g(&mut s, 3, 7, 11, 15, m[6], m[7]);
        g(&mut s, 0, 5, 10, 15, m[8], m[9]);
        g(&mut s, 1, 6, 11, 12, m[10], m[11]);
        g(&mut s, 2, 7, 8, 13, m[12], m[13]);
        g(&mut s, 3, 4, 9, 14, m[14], m[15]);
        if r < 6 {
            let mut p = [0u32; 16];
            for i in 0..16 {
                p[i] = m[PERM[i]];
            }
            m = p;
        }
    }
    for j in 0..8 {
        s[j] ^= s[j + 8];
        s[j + 8] ^= cv[j];
    }
    s
}

fn words(bytes: &[u8]) -> [u32; 16] {
    let mut w = [0u32; 16];
    for (i, b) in bytes.iter().enumerate().take(64) {
        w[i >> 2] |= (*b as u32) << (8 * (i & 3));
    }
    w
}

fn chunk_hash(key: &[u32; 8], input: &[u8], mode: u32) -> [u8; 32] {
    debug_assert!(input.len() <= CHUNK_LEN);
    let n = input.len();
    let nb = n.div_ceil(64).max(1);
    let mut cv = *key;
    let mut out = [0u32; 16];
    for b in 0..nb {
        let off = b * 64;
        let len = (n - off).min(64);
        let mut fl = mode;
        if b == 0 {
            fl |= CHUNK_START;
        }
        if b == nb - 1 {
            fl |= CHUNK_END | ROOT;
        }
        let res = compress(&cv, &words(&input[off..off + len]), len as u32, fl);
        if b == nb - 1 {
            out = res;
        } else {
            cv.copy_from_slice(&res[..8]);
        }
    }
    let mut o = [0u8; 32];
    for i in 0..32 {
        o[i] = (out[i >> 2] >> (8 * (i & 3))) as u8;
    }
    o
}

/// BLAKE3 hash of at most 1024 bytes. `None` if the input is longer.
pub fn hash(input: &[u8]) -> Option<[u8; 32]> {
    (input.len() <= CHUNK_LEN).then(|| chunk_hash(&IV, input, 0))
}

/// BLAKE3 derive_key(context, material), material of at most 1024 bytes.
pub fn derive_key(context: &str, material: &[u8]) -> Option<[u8; 32]> {
    if material.len() > CHUNK_LEN || context.len() > CHUNK_LEN {
        return None;
    }
    let ck = chunk_hash(&IV, context.as_bytes(), DERIVE_KEY_CONTEXT);
    let mut key = [0u32; 8];
    for i in 0..32 {
        key[i >> 2] |= (ck[i] as u32) << (8 * (i & 3));
    }
    Some(chunk_hash(&key, material, DERIVE_KEY_MATERIAL))
}
