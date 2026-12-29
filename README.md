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
## Live tuner (ECSM)

The browser tuner applies knobs **online** — no page reload — through a real
state machine, not ad-hoc JS:

- `specs/particle_tuner.ecsm.t27` — the SSOT machine, in the exact
  `t27-ecsm-core` grammar (`machine/state/on/when/do/within/goto`), 8
  transitions over 6 states, with `pub const` bounds. Path:
  `idle -> patching -> engaging -> live`; a breached bound, a failed
  action, or an unadmissible event **fails closed** into `failed`, retries
  bounded by `RETRY_MAX`, exhaustion lands in `dead` (terminal).
- `runtime/tuner-machine.js` — dependency-free browser/node consumer:
  parses the spec text, runs guards and host actions, measures each action
  and judges it with the **`decide_line` door** (inclusive bound,
  fail-closed). Guards and actions are host-injected, so the same runtime
  serves the browser tuner and the headless evidence run.
- Wiring in the browser: `begin_patch` patches engine options in place
  (and the svg text attrs when a bake knob — fontSize/fontFamily — moved),
  `bake` waits one beat on the factory's own 180 ms re-bake loop (a direct
  `flush()` call races that loop's `busy` flag and can stall), `engage`
  re-inits the engine and lets it settle. `fontSize`/`fontFamily` are bake
  knobs (they live in the bake raster, not in the engine options) — which
  is why the machine has a bake step at all.
- `evidence/particle_tuner_ecsm/` — headless run against the real spec and
  the real runtime: `TRACE.jsonl` / `DECIDED.jsonl` (byte-exact against the
  frozen `kv_control_ecsm` format: compact JSON, alphabetical keys) and
  `DECISION.json`. Two deliberate bake breaches (1051 ms > 800 ms bound)
  redden as `fail` and land in `failed`; the bounded retry recovers to
  `live`; exhaustion terminates in `dead`.

Browser verdict (this session, demo at :8939): `idle->patching (0 ms) ->
patching->engaging (609 ms, loop bake) -> engaging->live (1922 ms)`,
`fontSize 40->90` and `cloud 1.05->2.5` applied with **no reload** and no
failed step.

## The law runs as WASM

`t27c gen-wasm` lowers each spec's **fn bodies** into `generated/<name>.wat`
(this repo: wabt compiles them to `generated/<name>.wasm`). The host links the
modules and reads every number through them — a host that restates a knob in
JS is a defect, the same way a host that writes logic beside the wasm.

- `specs/particle_*.t27` carry the law as `pub fn`s (accessors + scalar math:
  crush/luma, spacing step, safe frame, clamps, `smootherstep`/`lerp`)
  alongside the consts — the consts stay the SSOT, the accessors are the only
  door. No fn delegates to another fn and no trig is emitted (fail-closed by
  design), so galaxy positions stay host-side with wasm-supplied constants.
- `runtime/t27-law.js` — browser/node loader: instantiates the five modules,
  throws on a missing module or a missing value (fail-closed).
- `evidence/law-gate.js` — calls every law fn and checks 24 values against the
  spec (24/24 pass): `crush(90)=false / crush(91)=true`, `size_world(68)=0.0068`,
  `pad_top_px(1400)=72`, `smootherstep(0)=0 / smootherstep(1)=1`, spacing step,
  clamps.
- Browser verdict (demo at :8939): all five modules load, the mount is fed
  from them (`sampling 3`, `particleSize 0.0022`, `cloudHold 280`, `gatherMs
  1200` — read through `law.kit.k_*()`), the tuner seeds from the same wasm
  law, and knob applies still run through the ECSM. No JS law number anywhere
  on that path.

## Used by `t27-apps-factory`

Reading surfaces in apps built by [`Trinity-S-AI-DNA/t27-apps-factory`](https://github.com/Trinity-S-AI-DNA/t27-apps-factory) (`specs/factory_core.t27`) are drawn by this star-dust particle engine over real, accessible DOM text.

Related repos: [`t27`](https://github.com/Trinity-S-AI-DNA/t27) · [`t27-ui-kit`](https://github.com/Trinity-S-AI-DNA/t27-ui-kit) · [`t27-ecsm-core`](https://github.com/Trinity-S-AI-DNA/t27-ecsm-core) · [`t27-agents-harness`](https://github.com/Trinity-S-AI-DNA/t27-agents-harness) · [`t27os-ladder`](https://github.com/Trinity-S-AI-DNA/t27os-ladder)
