# spacetime.lambdastar.org

The Λ* Spacetime site. Static pages built with Astro, in the main site's style (`../site`). Every picture is drawn
from files the Λ* test programs write, so the pages show the programs' own output, not a redrawing of it.

```
spacetime/
  astro.config.mjs     static output into ./docs (what the deploy ships)
  src/data/            move.txt, crossings.txt (transport), field.txt (stores): written by the Λ* programs
                       runs/*.txt: each test's output, copied unedited
  src/lib/space.mjs    parsing and geometry, used at build time (pictures at first paint) and in the browser
  src/scripts/space.js the two live figures: play or scrub the move; read the field at a scale or a form
  src/pages/           index.astro (the idea, with evidence), runs.astro (what runs, output unedited)
  public/data/         the three data files, served for download
  scripts/postbuild.mjs relative asset links; refuses inline code; prints page weights
```

The data files come from the core repository's `lambda-star-system/src/continuum/` (commit `67a8a5e`), built by
c1 under both code generators with identical output. `index.astro` stops the build if the data no longer matches
the recorded run (128 labels, 90 crossings, 104 moving cells, the vector rule right everywhere and the scalar rule
wrong everywhere).

## Build

```sh
pnpm install --frozen-lockfile
pnpm build        # writes ./docs and prints what each page costs to load
```

Build on the build host, never on the dev Mac. `?t=<0..1>` on the landing page freezes the move at t.
