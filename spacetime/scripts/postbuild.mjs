// After astro build:
//  * drop the empty content-layer stubs Astro leaves in the output;
//  * make page links to /_assets/ relative (the same files then serve from a domain root or a sub-path);
//  * refuse the build if a page carries inline code: a <style> element, a style="" attribute, an on…= handler,
//    or a <script> without src (the family rule: no inline code, so a strict CSP can hold);
//  * print what each page costs to load (HTML + CSS + JS, raw and gzip -9).
import { rmSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
const out = new URL("../docs/", import.meta.url);
for (const f of ["content-assets.mjs", "content-modules.mjs"]) rmSync(new URL(f, out), { force: true });
const pages = readdirSync(out).filter((f) => f.endsWith(".html"));
let bad = 0;
for (const f of pages) {
  const u = new URL(f, out), s = readFileSync(u, "utf8"), t = s.replaceAll('="/_assets/', '="_assets/');
  if (t !== s) writeFileSync(u, t);
  const checks = [
    [/<style[\s>]/i, "a <style> element"],
    [/\sstyle\s*=/i, "a style attribute"],
    [/\son[a-z]+\s*=/i, "an on… handler"],
    [/<script(?![^>]*\ssrc=)[^>]*>/i, "a <script> without src"],
  ];
  for (const [re, what] of checks) if (re.test(t)) { console.error(`postbuild: ${f} has ${what}`); bad++; }
}
const assets = new URL("_assets/", out);
if (existsSync(assets)) for (const f of readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const u = new URL(f, assets), s = readFileSync(u, "utf8");
  const t = s.replace(/new URL\("\/_assets\/([\w.-]+)",import\.meta\.url\)/g, 'new URL("$1",import.meta.url)');
  if (t !== s) writeFileSync(u, t);
}
const kb = (n) => (n / 1024).toFixed(1).padStart(6) + " KB";
for (const f of pages) {
  const html = readFileSync(new URL(f, out), "utf8");
  const files = [new URL(f, out)];
  for (const m of html.matchAll(/(?:href|src)="(_assets\/[\w.-]+\.(?:js|css))"/g)) files.push(new URL(m[1], out));
  const raw = files.reduce((a, u) => a + readFileSync(u).length, 0), gz = files.reduce((a, u) => a + gzipSync(readFileSync(u), { level: 9 }).length, 0);
  console.log(`${f.padEnd(14)} ${kb(raw)} raw ${kb(gz)} gzip (HTML, CSS, JS)`);
}
if (bad) { console.error(`postbuild: ${bad} inline-code finding(s); refusing the build`); process.exit(1); }
