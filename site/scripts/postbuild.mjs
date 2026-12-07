// After astro build:
//  * drop the two empty content-layer stubs Astro leaves in the output;
//  * make page links to /_assets/ relative, so the same files serve from the domain root
//    (lambdastar.org) and from a sub-path (GitHub Pages at /lambda-star/). Every page
//    sits at the top level, so "_assets/..." resolves the same way in both places.
import { rmSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const out = new URL("../../docs/", import.meta.url);
for (const f of ["content-assets.mjs", "content-modules.mjs"]) rmSync(new URL(f, out), { force: true });
for (const f of readdirSync(out).filter((f) => f.endsWith(".html"))) {
  const u = new URL(f, out), s = readFileSync(u, "utf8"), t = s.replaceAll('="/_assets/', '="_assets/');
  if (t !== s) writeFileSync(u, t);
}
// Inside the chunks (which live in _assets/), asset URLs built from import.meta.url
// become plain sibling names for the same reason.
const assets = new URL("_assets/", out);
for (const f of readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const u = new URL(f, assets), s = readFileSync(u, "utf8");
  const t = s.replace(/new URL\("\/_assets\/([\w.-]+)",import\.meta\.url\)/g, 'new URL("$1",import.meta.url)');
  if (t !== s) writeFileSync(u, t);
}
