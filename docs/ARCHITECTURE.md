# Architecture

## Layer map

```text
+-------------------------------------------------------------+
| specs/*.t27            AUTHORED LAW (this repo, .t27 only)   |
|   particle_emitter     API, invariants, knobs, cases         |
|   particle_bake        SVG -> binary ink raster              |
|   particle_cloud       seeded galaxy spawn + forces          |
|   particle_morph       home lerp, OT pairing, queue law      |
|   particle_kit         emit SSOT for the host contract       |
|   particle_lifecycle   ECSM machine (decide door)            |
+-------------------------------------------------------------+
                              |  t27c (canonical compiler)
                              v
+-------------------------------------------------------------+
| generated/             EMITTED ARTIFACTS (never hand-edited) |
|   particle_emitter.js  declarations, t27c gen-js             |
|   particle_bake.js     declarations, t27c gen-js             |
|   particle_cloud.js    declarations, t27c gen-js             |
|   particle_morph.js    declarations, t27c gen-js             |
|   particle_kit.js      host contract, t27c gen-js            |
|   particle_lifecycle   fixtures + door constants, gen-js    |
+-------------------------------------------------------------+
                              |  host imports generated artifacts
                              v
+-------------------------------------------------------------+
| runtime                emitted runtime + GPU engine glue     |
|   (consumes the door and the contract; hosts the WebGL      |
|    field, the bake pipeline and the resize/reflow loops)    |
+-------------------------------------------------------------+
```

The website's old runtime had one file doing all three layers at once
(`factory.js`: theme registry + DOM attach + bake + queue + globals). Here the
law of each layer is a separate spec, and each spec is testable alone.

## Module boundaries (carved by the specs)

| Boundary | Spec | Responsibility |
|---|---|---|
| Theme | `particle_emitter.t27` (THEME_REQUIRED/THEME_OPTIONAL) | normalize/validate/resolve themes; `themeFromWidget` online themes |
| Bake | `particle_bake.t27` | clone, kill CSS pose, force ink, raster at `K_CANVAS_LONG`, luma crush, safe-frame contain-fit, sample every `K_SAMPLING`-th pixel |
| Cloud | `particle_cloud.t27` | seeded `mulberry32` galaxy spawn (arms/twist/disk), drift, pointer poke, spring home |
| Morph | `particle_morph.t27` | smootherstep once, sort-yx pairing (Sinkhorn-0), lerp homes, noise `sin(pi*s)`, depth-1 queue, coalesce, same-key noop, supersede |
| Field/GL | `particle_cloud.t27` + `particle_emitter.t27` (budget) | one pool, constant count, `K_MAX_PARTICLES` cap, per-frame bounded work |
| Host | `particle_lifecycle.ecsm.t27` | mount/flush/words/destroy lifecycle as a fail-closed state machine with deadlines |
| Boot chrome | `particle_kit.t27` (BOOT_*) | boot overlay is optional host chrome; `BOOT_MAX_MS` is a ceiling, the normal close is the factory's first-frame event |

## Data flow (first paint)

```text
mount(root)
  -> lifecycle door: Idle --(mount, target_visible)--> Clouding   [bake_first within 200]
  -> bake: SVG clone -> ink raster -> homes H0 (sampled)
  -> cloud: seeded spawn C0 (same pool, one buffer)
  -> render: cloud holds K_CLOUD_HOLD_MS
  -> cloud_elapsed/cloud_held -> Gathering   [gather within 1200]
  -> homes lerp C0 -> H0 (OT-paired, spring settle)
  -> homes_locked/spring_settled -> Formed
```

## Data flow (morph)

```text
morphScene({key, viewBox, html})
  -> key noop?  resolve            (I7 / CASE same_key)
  -> running?   supersede pending   (I26 / CASE rapid_morph, queue depth 1)
  -> rewrite primary plate markup -> flush rebake -> homes H1
  -> OT re-pair H0->H1 by (y,x)     (I13)
  -> lerp homes by smootherstep(t)  (I12 / I15, continuous in t)
  -> homes_locked -> Formed         (I9, spring settle, no hard snap below commit)
```

## What is deliberately NOT ported

- `scene.js` (sigmoid slide composer) is lesson content, not emitter law. It
  stays in the website; the emitter only needs `{ viewBox, html }` scenes.
- Lesson shell chrome (tabs, tutor rail, boot copy) stays host-side; the
  emitter contract is the five API functions plus the boot overlay knobs.