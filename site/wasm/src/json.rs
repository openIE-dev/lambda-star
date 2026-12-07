//! A very small JSON writer: enough for the reader's output, no serde in the wasm.

pub struct J {
    pub s: String,
    first: Vec<bool>,
}

impl J {
    pub fn new() -> Self {
        J { s: String::with_capacity(4096), first: Vec::new() }
    }
    fn sep(&mut self) {
        if let Some(f) = self.first.last_mut() {
            if *f {
                *f = false;
            } else {
                self.s.push(',');
            }
        }
    }
    fn key(&mut self, k: &str) {
        self.sep();
        self.str_raw(k);
        self.s.push(':');
    }
    fn str_raw(&mut self, v: &str) {
        self.s.push('"');
        for c in v.chars() {
            match c {
                '"' => self.s.push_str("\\\""),
                '\\' => self.s.push_str("\\\\"),
                '\n' => self.s.push_str("\\n"),
                '\r' => self.s.push_str("\\r"),
                '\t' => self.s.push_str("\\t"),
                c if (c as u32) < 0x20 => {
                    self.s.push_str("\\u00");
                    self.s.push_str(&crate::liqb1::hex(&[c as u8]));
                }
                c => self.s.push(c),
            }
        }
        self.s.push('"');
    }
    pub fn open(&mut self) {
        self.sep();
        self.s.push('{');
        self.first.push(true);
    }
    pub fn open_k(&mut self, k: &str) {
        self.key(k);
        self.s.push('{');
        self.first.push(true);
    }
    pub fn close(&mut self) {
        self.first.pop();
        self.s.push('}');
    }
    pub fn arr_k(&mut self, k: &str) {
        self.key(k);
        self.s.push('[');
        self.first.push(true);
    }
    pub fn arr(&mut self) {
        self.sep();
        self.s.push('[');
        self.first.push(true);
    }
    pub fn end_arr(&mut self) {
        self.first.pop();
        self.s.push(']');
    }
    pub fn str(&mut self, k: &str, v: &str) {
        self.key(k);
        self.str_raw(v);
    }
    pub fn str_item(&mut self, v: &str) {
        self.sep();
        self.str_raw(v);
    }
    pub fn opt_str(&mut self, k: &str, v: Option<&str>) {
        match v {
            Some(v) => self.str(k, v),
            None => self.null(k),
        }
    }
    pub fn null(&mut self, k: &str) {
        self.key(k);
        self.s.push_str("null");
    }
    pub fn num(&mut self, k: &str, v: i64) {
        self.key(k);
        push_int(&mut self.s, v);
    }
    pub fn num_item(&mut self, v: i64) {
        self.sep();
        push_int(&mut self.s, v);
    }
    /// f64 values travel as their IEEE-754 bits (hex), so nothing is lost on the way.
    pub fn f64_bits(&mut self, k: &str, v: f64) {
        self.key(k);
        self.s.push('"');
        self.s.push_str(&crate::liqb1::hex(&v.to_bits().to_be_bytes()));
        self.s.push('"');
    }
    pub fn bool(&mut self, k: &str, v: bool) {
        self.key(k);
        self.s.push_str(if v { "true" } else { "false" });
    }
    /// u64 values travel as decimal strings; the page turns them into BigInt.
    pub fn u64(&mut self, k: &str, v: u64) {
        self.key(k);
        self.s.push('"');
        push_uint(&mut self.s, v);
        self.s.push('"');
    }
}

pub fn push_uint(s: &mut String, mut v: u64) {
    let mut buf = [0u8; 20];
    let mut i = 20;
    loop {
        i -= 1;
        buf[i] = b'0' + (v % 10) as u8;
        v /= 10;
        if v == 0 {
            break;
        }
    }
    for &b in &buf[i..] {
        s.push(b as char);
    }
}
pub fn push_int(s: &mut String, v: i64) {
    if v < 0 {
        s.push('-');
    }
    push_uint(s, v.unsigned_abs());
}
/// Join pieces with numbers, without core::fmt (keeps the wasm small).
pub fn cat(parts: &[&str]) -> String {
    parts.concat()
}
pub fn num(v: u64) -> String {
    let mut s = String::new();
    push_uint(&mut s, v);
    s
}
