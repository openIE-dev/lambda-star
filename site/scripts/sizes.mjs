// What each page costs to load: HTML + CSS + JS (+ the wasm reader where a page uses it),
// raw / gzip -9 / brotli. Compared with the hand-written site at public commit 93c3431.
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), out = join(root, "../docs");
const gz = (b) => gzipSync(b, { level: 9 }).length;
const br = (b) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const kb = (n) => (n / 1024).toFixed(1).padStart(6) + " KB";

// static imports load with the page; import("…") chunks and the wasm load only when needed
function deps(file, seen, lazy, isLazy) {
  if (seen.has(file) || lazy.has(file) || !existsSync(file)) return; (isLazy ? lazy : seen).add(file);
  if (!/\.(js|css)$/.test(file)) return;
  const s = readFileSync(file, "utf8");
  for (const m of s.matchAll(/(import\(\s*)?["'(]\.?\.?\/?(?:_assets\/)?([\w.-]+\.(?:js|css|wasm))["')]/g)) {
    const dyn = isLazy || !!m[1] || m[2].endsWith(".wasm") || /__vite__mapDeps|const __vite__/.test(s.slice(Math.max(0, m.index - 40), m.index));
    deps(join(out, "_assets", m[2]), seen, lazy, dyn);
  }
}
function page(html) {
  const seen = new Set([join(out, html)]), lz = new Set(), s = readFileSync(join(out, html), "utf8");
  for (const m of s.matchAll(/(?:href|src)="\/?(_assets\/[\w.-]+\.(?:js|css))"/g)) deps(join(out, m[1]), seen, lz, false);
  const eager = [...seen], lazy = [...lz].filter((f) => !seen.has(f)), files = eager.concat(lazy);
  const sum = (fs, fn) => fs.reduce((a, f) => a + fn(readFileSync(f)), 0);
  return { eager: [sum(eager, (b) => b.length), sum(eager, gz), sum(eager, br)], lazy: [sum(lazy, (b) => b.length), sum(lazy, gz), sum(lazy, br)], files };
}
function old(files) {
  const bufs = files.map((f) => execSync(`git show 93c3431:docs/${f}`, { cwd: root, maxBuffer: 1 << 24 }));
  return [bufs.reduce((a, b) => a + b.length, 0), bufs.reduce((a, b) => a + gz(b), 0), bufs.reduce((a, b) => a + br(b), 0)];
}
const OLD = { "index.html": ["index.html", "site.css", "site.js"], "engineers.html": ["engineers.html", "site.css", "eng.css", "frames.js", "lstar-liqb1.js", "hero.js", "site.js"], "status.html": ["status.html", "site.css", "eng.css", "site.js"] };
console.log("\npage            new: html+css+js (raw / gzip / brotli)         + on demand: reader + wasm (raw / gzip / brotli)     was (raw / gzip / brotli)");
for (const p of Object.keys(OLD)) {
  const n = page(p), o = old(OLD[p]);
  console.log(p.padEnd(16), n.eager.map(kb).join(" /"), "   +", n.lazy[0] ? n.lazy.map(kb).join(" /") : "        none           ", "   ", o.map(kb).join(" /"));
}
