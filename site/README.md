# lambdastar.org

The Λ* site. Static pages built with Astro; the frame reader is Rust compiled to WebAssembly.

```
site/
  astro.config.mjs     static output, written straight into ../docs (what the site serves)
  src/layouts/         one layout: header, footer, the shared animation clock
  src/pages/           index.astro, engineers.astro, status.astro → index.html, engineers.html, status.html
  src/styles/          hand-written CSS (no framework, no webfonts, no CDN)
  src/scripts/         scenes.js  every drawing as a pure function of time t
                       touch.js   "Touch a frame": a real 64-byte frame you can flip bits in
                       reader.js  the engineers-page frame reader
                       liqb1.js   page side of the Rust reader (BigInt, tree linking)
  src/wasm/            built WebAssembly (committed, so a page build needs no Rust)
  src/data/            the reference frames the reader opens
  wasm/                the Rust crate: LIQB1 SCORE and TERM decoding, BLAKE3 integrity,
                       the energy-admission rule
  scripts/             build-wasm.sh, postbuild.mjs, parity.mjs, sizes.mjs
```

## Build

```sh
pnpm install
pnpm wasm      # only after changing site/wasm (needs Rust 1.96 and wasm-pack)
pnpm build     # writes ../docs and prints what each page costs to load
pnpm test      # Rust tests, then the Rust reader against the reference JavaScript reader
```

`?t=<seconds>` on any page freezes the clock at t, for stills and films.
Motion follows `prefers-reduced-motion`.
