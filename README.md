# Lambda Star (Λ*) and Spacetime

Λ* is a research programming language for expressing what a computation may do, how much energy it may use and what evidence supports its results. Spacetime explores how a program can read the same physical field at several scales.

## Try the two demos

| Demo | What to try |
|---|---|
| [Λ* frame reader](https://lambdastar.org/engineers.html#reader) | Pick a sample and inspect how a 64-byte frame encodes its value and context. The reader runs in your browser. |
| [Spacetime heat plate](https://spacetime.lambdastar.org/#probe-sec) | Select a block to read its heat and flow. Flip a byte and watch the integrity check fail. |

The plate is a simulation. Its seal lets you check whether the bytes changed. A physical measurement would also need a sensor, a calibration and a record of when the reading was taken.

## Engineering update · 14 December 2026

Compiler run 71 passed all 310 top-level checks. A separate experiment recovered a simulated plate reading after a restart of Λk in a virtual machine. The [dated results](https://lambdastar.org/status.html#dec14) describe both restart points and the limits of that test. Physical boot remains open.

## What fits in a frame?

A Λ* frame is 64 bytes. Five fields describe structure (`@root`), representation and precision (`@flux`), evidence (`@epist`), time (`@tempo`) and energy (`@joule`). A sixth channel, `@sense`, shares those fields to describe the link to the physical world. The bit-level foundation is the [Universal Coding Basis v2.3.0](https://github.com/openIE-dev/universal-coding-basis/tree/v2.3.0).

## Explore the project

- [Language overview](https://lambdastar.org/) and [engineering notes](https://lambdastar.org/engineers.html)
- [Dated results and evidence grades](https://lambdastar.org/status.html)
- [Language site and frame reader](https://github.com/openIE-dev/lambda-star/tree/main/site) and [Spacetime demo and sample data](https://github.com/openIE-dev/lambda-star/tree/spacetime/spacetime)

Development of both projects continues privately. This repository showcases selected demonstrations and dated results. Before release, each promotion requires checks, a tag and an evidence grade for each claim. Λ* is pre-release.

## License

This project is licensed under either of

* [Apache License, Version 2.0](LICENSE-APACHE) or https://www.apache.org/licenses/LICENSE-2.0
* [MIT license](LICENSE-MIT) or https://opensource.org/licenses/MIT

at your option.

### Contribution

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project shall be dual licensed as above, without any additional terms or conditions.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [NOTICE](NOTICE).

Copyright (c) 2026 Voyage Tracable, LLC.
