# t27-particle-emitter

**Any SVG drawing becomes a living cloud of stardust — the law rewritten in `.t27`.**

This repository is the spec-first home of the T27 particle emitter: the star-dust
engine that paints a full-bleed galactic cloud on first paint and then *gathers*
the same particle field into whatever drawing a lesson beats out — a sigmoid
curve, a spec boot diagram, a logo, a word. It is a rewrite, not a fork: the
runtime law that lived as hand-edited JavaScript in the lesson website
(`apps/website/public/widgets/dust/factory.js`, `particles-gl.js`, `scene.js`)
now lives as `.t27` specs, and every artifact a host runs is generated from them.

## Language law

Authored code in this repository is **`.t27` only** (owner rule, restated
2026-12-06, `t27os-ladder/AGENTS.md` "Language law"). No hand-written JS, TS,
Rust, Python or shell enters this repo. JavaScript doors, contracts and traces
are *emitted* by the canonical compiler (`t27c`) from the specs here; the
runtime consumes generated artifacts, never this text and never hand copies.

## What is here

| Path | What it is |
|---|---|
| `specs/particle_emitter.t27` | Core law: API contract, invariants I18-I25, story, knobs, cases |
| `specs/particle_bake.t27` | Bake law: SVG drawing -> crisp binary ink raster (B1-B8) |
| `specs/particle_cloud.t27` | Cloud law: seeded galaxy spawn + forces (C1-C7) |
| `specs/particle_morph.t27` | Morph law: I1-I17 (ported) + I26-I29 (new), cases, citations |
| `specs/particle_kit.t27` | Emit SSOT for the host contract (first paint, boot, hygiene) |
| `specs/particle_lifecycle.ecsm.t27` | ECSM lifecycle: the machine as Full/Rejected conformance fixtures |
| `generated/` | ESM declarations emitted by `t27c gen-js` (do not edit; CI keeps them in sync) |
| `docs/ARCHITECTURE.md` | Layer map: specs -> t27c -> artifacts -> host |
| `docs/QUALITY.md` | Quality practices, and what changed versus the website runtime |
| `docs/MIGRATION.md` | File-by-file mapping from the lesson website to these specs |
| `docs/reference/` | Golden frame + readability receipts of the reference implementation |

## The emitter in one paragraph

`createEmitter(theme)` returns `mount / flush / morphScene / morphTo / words /
destroy / ready`. On mount, the target SVG is baked to a binary ink raster
(luma-crushed, safe-framed, sampled every Nth pixel) and the particle pool is
seeded into a galaxy cloud (`cloudShape: "galaxy"`, arms, twist — all from
`particle_cloud.t27`). The cloud holds `K_CLOUD_HOLD_MS`, then gathers into the
bake as homes via the OT-paired lerp of `particle_morph.t27` (McCann/Cuturi/
Lasseter — displacement interpolation, Sinkhorn-0 pairing, one smootherstep).
`morphScene({ key, viewBox, html })` re-bakes and re-homes the *same* pool:
serial, depth-1 coalesced, same-key noop, newer supersedes pending.
`destroy()` releases everything: GL context, capture tracks, rAF, observers,
object URLs, listeners.

## Status

Specs verified with the canonical compiler (`t27c 0.5.2` + Zig 0.16.0):
**22/22 tests pass, 0 FAIL**, negative control reddens a test on a broken
knob (see `docs/QUALITY.md`, "Evidence"). The declarations modules under
`generated/` are `t27c gen-js` output, imported by `node` in CI; nothing in
this repo is hand-written JavaScript.

## Law lineage

- Law ported from `specs/theme/dust_theme_factory.t27`,
  `dust_scene_transition.t27`, `dust_ui_kit.t27`, `dust_lesson_layout.t27`
  (apps/website, Trinity) — invariants I1-I17 keep their numbering.
- ECSM shape per `Trinity-S-AI-DNA/t27-ecsm-core` (`kv_control.machine.t27`).
- Scientific basis: McCann 1997 (displacement interpolation), Cuturi 2013
  (Sinkhorn distances), Lasseter 1987 + Perlin smootherstep.

## License

Apache-2.0. `phi^2 + 1/phi^2 = 3 | TRINITY`