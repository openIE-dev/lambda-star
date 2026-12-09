# spacetime.lambdastar.org

The Λ* Spacetime site, one page. It is built on lambdastar.org's own code: the layout and `site.css` are copied
from `../site`, and `scenes.js` keeps that site's clock, helpers and gentle reveal with Spacetime's own
scenes. Static pages built with Astro.

```
spacetime/
  src/pages/index.astro    the language: space kept whole, six channels at every point, every scale, a probe
                           answered as 64-byte frames, views as evaluation, identity carried, order as schedule
  src/scripts/scenes.js    illustrative scenes, each a pure function of time t (?t=<seconds> freezes them)
  src/scripts/probe.js     "Probe one": real frames, read in the browser; flip a byte and the seal is checked
  src/lib/probe.mjs        the PROBE-profile reader, used at build time and in the browser
  src/data/                plate.txt (the plate's field)
  public/data/             plate.bin (3,025 frames) and plate.txt, as the Λ* program plate wrote them
  scripts/postbuild.mjs    relative asset links; refuses inline code; prints page weights
```

The frames come from `lambda-star-system/src/continuum/plate` in the core repository (commit `9565fc0`). Both of c1's
code generators write the same bytes. The page reads them with its own reader, written apart from the program, and the
build stops if they do not read clean.

## Build

Build on the build host, never on the dev Mac:

    pnpm install --frozen-lockfile && pnpm build

Deploy with `site-ops/deploy/deploy.sh --prebuilt lambdastar-spacetime`.
