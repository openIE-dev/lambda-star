#!/bin/sh
# Build the site's one WASM boundary (site/wasm, Rust) into src/wasm, where Vite
# picks it up and gives it a content-hashed name. Toolchain is pinned by
# wasm/rust-toolchain.toml. The output is committed, so `pnpm build` needs no Rust.
set -eu
cd "$(dirname "$0")/../wasm"
wasm-pack build --release --target web --no-typescript --no-pack \
  --out-dir ../src/wasm --out-name lstar
rm -f ../src/wasm/.gitignore
ls -l ../src/wasm
