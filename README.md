# Lambda Star (Λ*)

Lambda Star is a programming language in which energy, authority, and evidence are part of the program, and are checked by the compiler. It is a research language, still in pre-release.

The design treats C and C++ as special cases: the goal is that anything those languages can express is expressible in Λ*, and that Λ* adds constructs they do not have as first-class values — energy budgets, capabilities, and deterministic, evidence-gated effects. The bit-level foundation is the Universal Coding Basis (UCB) v2.3.0 64-atom nucleus. Programs are serialized in the 64-byte LIQB1 wire format, which is the canonical serialization, not an afterthought. Six phase-locked channels — `@root`, `@flux`, `@epist`, `@tempo`, `@joule`, and `@sense` — are native language constructs. The 64-byte frame holds them in five channel fields; `@sense`, the physical signal chain, is packed into those existing fields and does not add a sixth word.

This repository is the public home of Λ*. The first drop is this README and the [language site](docs/index.html). The specification, compiler, and proofs will be promoted here in later, tagged steps.

**Site:** [lambdastar.org](https://lambdastar.org/), also at [openie-dev.github.io/lambda-star](https://openie-dev.github.io/lambda-star/). Sources are in [`site/`](site/) (Astro, with the frame reader in Rust compiled to WebAssembly); [`docs/`](docs/) is the built output that both are served from.

## Status

Λ* is a research language and is pre-release. It is not a production toolchain.

As of 6 December 2026 (America/New_York):

- The self-reproducing compiler chain has a current record of **202 / 202** tests passing (run 48, finished 1:23 PM). The compiler rebuilds itself to a fixed point, and that result was identical across seven independent interpreters.
- A firmware loader and a microkernel written in Λ* boot in an emulator. They have not been run on hardware.
- **Zero C or C++ in the build or run path** is a design rule, including the host of the bootstrap seed. The path today is transitional and does not yet meet that rule.
- Energy is a first-class, typed constraint, with evidence grades `est_j`, `reported_j`, and `measured_j`. Experiments at the `reported_j` grade exist. **`measured_j` results are pending.**

The [status page](https://openie-dev.github.io/lambda-star/status.html) lists these gates with dates. Full artifacts will be promoted later.

## How this repo grows

Λ* follows an open-core model in the spirit of Zig: development proceeds in a private core, and this public repository receives work only when it is ready to stand in public.

Each promotion is gated and tagged. An item is copied here when it is listed for release, when its checks pass, and when it meets the project's public rules — among them, that the language is named only as Λ* / Lambda Star, and that a claim carries its evidence grade. The public tree is meant to show the language getting better, with evidence behind each step, not a live dump of work in progress.

Later promotions are expected to include the language specification and grammar, the LIQB1 frame format and its conformance tests, a public decision log, and compiler and energy proof artifacts.

## License

This project is licensed under either of

* [Apache License, Version 2.0](LICENSE-APACHE) or https://www.apache.org/licenses/LICENSE-2.0
* [MIT license](LICENSE-MIT) or https://opensource.org/licenses/MIT

at your option.

### Contribution

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project shall be dual licensed as above, without any additional terms or conditions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [NOTICE](NOTICE).

Copyright (c) 2026 Voyage Tracable, LLC.
