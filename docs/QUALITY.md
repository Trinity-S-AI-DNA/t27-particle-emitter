# Quality practices

## What changed versus the website runtime

The reference implementation (`apps/website/public/widgets/dust/factory.js`,
`particles-gl.js`, `lesson-shell.js`, gHashTag/trinity) works, but it is
hand-written JavaScript that carries its own law in comments. This repo keeps
the law and fixes the practice:

| # | Practice (new invariant) | Website runtime | This repo |
|---|---|---|---|
| 1 | Spec is SSOT (I23) | knobs duplicated in `.t27` + JS + bundle | every knob in one `.t27`; artifacts emitted |
| 2 | Deterministic cloud (I20) | spawn not seeded; two mounts differ | seeded `mulberry32`, `K_SEED_DEFAULT` pinned |
| 3 | Complete destroy (I18) | video/track/RAF/listeners leak after unmount | `destroy()` releases GL, track, rAF, observers, URLs, listeners |
| 4 | Reduced motion (I19) | cloud drifts and morphs regardless | `prefers-reduced-motion`: static gather, no drift/poke |
| 5 | No global pollution (I21) | `window.T27Dust`, `window.__dustReady`, `window.__gatherShots`, monkey-patched `getContext` | no `window.*` unless `installGlobals()` is called explicitly |
| 6 | Bounded budget (I22) | particle count implicit in spacing math | explicit `K_MAX_PARTICLES` cap + per-frame work bound |
| 7 | No silent catch (I24) | `catch (_) {}` around flush, tainted canvas, RO setup | structured logger injected; every failure reaches `Failed` state (I24) |
| 8 | Typed options (I25) | any object accepted as a theme | theme validated against `THEME_REQUIRED` at mount; invalid theme is refused |
| 9 | Queue drain on destroy (I29) | pending morphs race after unmount | destroy drains the queue; superseded jobs resolve, never reject (I27) |
| 10 | Counter coalesce (I28) | 180 ms poll re-bakes unchanged SVG | identical scene hash inside `K_MORPH_COALESCE_MS` is dropped |
| 11 | Generated tests | spec asserts live in `.t27`, JS tests separate | one `t27c test-report` run covers every spec test block |
| 12 | Lifecycle as ECSM | implicit states across `mount/startOne/startPlates` | explicit fail-closed machine with deadlines (`particle_lifecycle.ecsm.t27`) |

## Evidence

Measured on this machine (macOS arm64, 2026-12-16), reproducible by the CI
workflow (`.github/workflows/spec-tests.yml`):

- **Toolchain**: `t27c 0.5.2` built from the canonical compiler repo
  (`Trinity-S-AI-DNA/t27` bootstrap, pinned `ac6e2574`), Zig `0.16.0`.
- **Spec tests** (`t27c test-report`, one run per spec):

  | Spec | Tests | Pass | FAIL | Rate |
  |---|---|---|---|---|
  | particle_emitter.t27 | 6 | 6 | 0 | 100% |
  | particle_bake.t27 | 2 | 2 | 0 | 100% |
  | particle_cloud.t27 | 2 | 2 | 0 | 100% |
  | particle_morph.t27 | 4 | 4 | 0 | 100% |
  | particle_kit.t27 | 4 | 4 | 0 | 100% |
  | particle_lifecycle.ecsm.t27 | 4 | 4 | 0 | 100% |
  | **total** | **22** | **22** | **0** | **100%** |

- **Negative control** (the gate bites, not vacuous): a scratch copy of
  `particle_kit.t27` with `K_CLOUD_HOLD_MS` changed 280 -> 999 fails
  `kit_first_paint` (rate drops to 75%) — asserts are evaluated at runtime.
- **Golden reference**: `docs/reference/nn-sigmoid-golden-1280-dpr1.png` and
  `20261215-readability-baseline.json` are the measured receipts of the
  reference implementation (scene tokens, sampled pixel counts, sha256) from
  `~/receipt-nn-sigmoid/golden/`. Any port must match these numbers before it
  claims behavior parity.
- **ASCII law (L3)**: `grep -rP '[^\x00-\x7F]' specs/` returns nothing; CI
  enforces it.

## Review checklist (for any change to this repo)

1. Law change -> spec change first (`specs/*.t27`), never a runtime patch.
2. Every new knob gets a `K_` constant, a default in the kit spec, and an
   assert that pins its range.
3. Every new state/transition gets events, guards, deadlines and tests in
   `particle_lifecycle.ecsm.t27` (7 checks per forward transition, ECSM law).
4. A number is a measurement only with its command, file or source.
5. No commit of anything hand-written in JS/TS/Rust/Python/shell.

## Open debts (tracked as issues)

- `t27c` test-run gate on macOS arm64 (installer URL 404 at time of writing).
- Runtime GPU engine lowers from the specs (`particle_cloud.t27` forces are
  spec-level; the GL program is emitted runtime glue).
- Reference-parity verification run against the golden frame once the runtime
  artifacts are generated.