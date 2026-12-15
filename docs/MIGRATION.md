# Migration map: website runtime -> specs

Source (reference implementation, read-only):
`~/t27-uikit-dd5ffc664/apps/website/public/widgets/` (repo `trinity`, branch
`fix/nn-sigmoid-parking`, HEAD `b178f81a2`). Every row below was read from the
source file named; nothing here is written from memory.

## factory.js (1012 lines) -> four specs

| Source construct (factory.js) | Lands in |
|---|---|
| `DEFAULT_PLATE` / `DEFAULT_WORD` option objects | `particle_emitter.t27` K_* knobs; `particle_kit.t27` emit SSOT |
| `themeFromWidget`, `normalizeTheme`, `registerTheme`, `getTheme`, `resolveTheme` | `particle_emitter.t27` THEME_REQUIRED / THEME_OPTIONAL schema + online theme cases |
| `isGold`, `isBlack`, `lift` (ink policy for the bake) | `particle_bake.t27` B2 INK_FORCED |
| `spacingFor` (FOV/aspect/sample-grid math) | `particle_bake.t27` K_SPACING_* + formula comment |
| `cloudHold` (`?phase=cloud` query flag) | `particle_emitter.t27` CASE cloud_hold (host flag, not a knob) |
| `attach` (bake canvas + `captureStream` + hidden video target) | `particle_lifecycle.ecsm.t27` Idle -> Clouding (`bake_first within 200`) |
| `bakeSvg` (clone, kill CSS pose, force ink, explicit size) | `particle_bake.t27` B1/B3/B4 |
| `item.flush` (contain-fit + safe pads + luma crush + `requestFrame`) | `particle_bake.t27` B5/B7, K_SAFE_*, K_LUMA_CRUSH |
| `hidePlate` (live text transparent, kept for bake) | `particle_bake.t27` B2 (live hidden, bake ink forced) |
| `keepWebGLBuffer` (`getContext` monkey patch, `?proof=1`) | removed practice -> `particle_emitter.t27` I21 NO_GLOBAL_POLLUTION |
| `shootGather` (proof screenshots to `window.__gatherShots`) | host-side diagnostic only; not emitter law |
| `plateOptions` (spacing, fill aspect from live shell box) | `particle_cloud.t27` plate knobs + `particle_bake.t27` spacing |
| `armLivingScreen` (ResizeObserver/viewport reflow; never mid-gather) | `particle_emitter.t27` CASE resize; `particle_morph.t27` I9 |
| `startOne` / `startPlates` (video play, init fallback) | `particle_lifecycle.ecsm.t27` deadlines DLR_GATHER_MS / K_START_INIT_FALLBACK_MS |
| `grainFor` / `startWords` (word fields, fit-to-bar sizing) | `particle_emitter.t27` K_WORD_* + CASE morph_words |
| morph queue (`morphKey`, `morphBusy`, `morphPending`, `MORPH_COALESCE_MS`) | `particle_morph.t27` I6/I7/I26/I27/I28 + K_MORPH_COALESCE_MS |
| `morphScene` / `morphTo` / `rewritePrimaryFromSvg` / `rewritePrimaryMarkup` | `particle_morph.t27` API_MORPH_SCENE / API_MORPH_TO, I14 BAKE_OWN_VIEWBOX |
| `installGlobals` (`window.T27Dust`, `window.T27DustFactory`) | `particle_emitter.t27` I21 (opt-in only) |

## particles-gl.js (3822 lines) -> particle_cloud.t27 + budget

| Source construct | Lands in |
|---|---|
| options object (`target`, `particleSize`, `sampling`, `cloud`, `cloudShape`, `cloudArms`, `cloudTwist`, `cloudFill`, `cloudFillAspect`, `cloudDrift`, `gather`, `cloudHold`, `gatherMs`, `displaceStrength`, `displaceRadius`, `velocityInfluence`, `returnSpeed`, `morphHomeSnap`, `videoUpdateRate`) | `particle_cloud.t27` K_* + `particle_emitter.t27` budget (I22) |
| galaxy spawn (exponential disk + arms + twist + thickness) | `particle_cloud.t27` spawnGalaxy law, C1 seeded |
| home sampling from the video target (pixel -> homes) | `particle_bake.t27` B5/B6 + `particle_cloud.t27` C3 |
| gather/morph lerp between two home buffers | `particle_morph.t27` I12/I13/I15 |
| pointer displacement + return spring | `particle_cloud.t27` forces, C7 pure step |
| `reflowCloud` (resize) | `particle_emitter.t27` CASE resize |
| cleanup (or its absence) | `particle_emitter.t27` I18 DESTROY_COMPLETE |

## scene.js (846 lines) -> NOT emitter law

`sceneFromSlide` is the sigmoid lesson's slide composer (lesson content). The
emitter consumes its output shape (`{ viewBox, html }`), nothing more. Two of
its exports are law and are referenced by `particle_morph.t27`:
`easeScroll` (smootherstep, I11) and `blendScenes` (crossfade of two scenes,
I15 REQUIRE_SCRUB_CROSSFADE). `metrics`, `stackBoxes`, `artSigmoidLive` and
the sigmoid math stay lesson-side.

## lesson-shell.js (2805 lines) -> host contract

Verified by integration analysis (subagent, full read): the shell drives dust
purely through DOM side effects plus five `T27Dust` functions —
`mount(root)`, `morphScene({key, viewBox, html})` (single morph channel, must
return a Promise), `morphTo(svg)` (plate late-bind), `flush`, `words` — and the
`window.__dustReady` promise (which the shell does not await; it polls for the
canvas). Boot chrome is `data-ls-boot="1"` with `BOOT_MAX_MS` (4200) as the
ceiling and `.ls-boot` > `img.ls-boot-mark` as the logo. That contract is
`particle_emitter.t27` API_* + `particle_kit.t27` BOOT_*; nothing from the
shell's UI (tabs, tutor, deck) is emitter law.

## nn-kit.js / dsp-kit.js

Verified: zero dust references (0 grep hits for `T27Dust|createDust|morphTo|
morphScene|particlesGL|dustBundle|__dustReady`). Their only coupling is
`dsp-kit.js` importing `installLessonShell` from `lesson-shell.js`. Not part
of this migration.

## Behavior debts found in the reference (fixed in the law)

1. `attach()` appends a hidden `<video>` and a capture track that are never
   removed; the 180 ms flush loop, ResizeObserver and window listeners are
   never torn down -> I18/I29.
2. `startOne` swallows `video.play()` rejection and init errors -> I24.
3. No `prefers-reduced-motion` branch anywhere -> I19.
4. No seed constant for cloud spawn exists in factory.js (the engine's spawn
   RNG is audited separately) -> I20 makes the seed explicit.
5. `keepWebGLBuffer` monkey-patches `HTMLCanvasElement.prototype.getContext`
   process-wide for a `?proof=1` flag -> I21.
6. The 180 ms poll re-bakes an unchanged SVG (guarded only by an XML string
   compare) -> I28 counter coalesce.
7. Particle count is an emergent property of spacing math with no cap -> I22
   `K_MAX_PARTICLES`.