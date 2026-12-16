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

## The engine: `nn-relu/vendor/particlesGL.js` is the live source (audit-verified)

`particles-gl.js` (3822 lines, the path listed in the original brief) is a
**stale artifact**: an esbuild-minified bundle of Three.js + `particles-gl@1.0.6`
(legacy build). Verified by grep on this disk (2026-12-16):

| Marker | `particles-gl.js` | `nn-relu/vendor/particlesGL.js` | `dust/dust.bundle.js` (served) |
|---|---|---|---|
| `scatterCloudPositions` | 0 | 3 | 3 |
| `reflowCloud` | 0 | 4 | 7 |
| `pairInkHomes` | 0 | 2 | 2 |
| `__dustStory` | 0 | 11 | 12 |

The served bundle embeds the **vendor** engine (2086 lines, unminified); the
legacy build is referenced only by `scripts/bundle-particles-gl.mjs` and is
loaded by nothing. Its engine has no cloud, no gather, no morph, no
`reflowCloud` — it silently ignores 11 of the options the factory passes. The
mapping below is therefore to the **vendor** engine.

### vendor engine (2086 lines) -> particle_cloud.t27 + particle_bake.t27 + budget

| Source construct (vendor, with line refs) | Lands in |
|---|---|
| options at vendor `2030-2058`: `cloud 1.05` (on by default), `cloudShape` disk/galaxy/nebula, `cloudArms 3` (clamped 2-7), `cloudTwist 2.55`, `cloudAspect 0.56`, `cloudFill 1.14`, `cloudFillAspect 16/9`, `cloudDrift 0.00042`, `morphHomeSnap` (default 1) | `particle_cloud.t27` K_* (theme overrides 1.42/3.12/0.00068 stay theme-side) |
| `scatterCloudPositions` `1280` (disk / galaxy / nebula), exponential disk `rd=0.34` reject `r>1.12` | `particle_cloud.t27` K_DISK_RD_E2 / K_DISK_REJECT_E2 |
| galaxy mix `1280`: 0.24 starfield / 0.07 bulge / 0.31 arms / 0.22 rings / 0.09 halo / 0.07 clumps | `particle_cloud.t27` K_GALAXY_MIX (per-mille) |
| ambient haze + star fields `1516-1582`: `max(700, min(5600, ink*1.20))` | `particle_cloud.t27` K_AMBIENT_* |
| `pairInkHomes` (OT sort-pair, Cuturi-0/McCann) `1187`; `pixelToFrustum` `1268`; `frustumScale` `1166` | `particle_morph.t27` I13; `particle_bake.t27` spacing |
| sampling thresholds: init `brightness 80 / max-channel 50`, live refresh `48/36` | `particle_bake.t27` K_SAMPLE_* (inconsistency kept as measured) |
| engine bake canvas long side 2048 (separate from factory bake 1920) | `particle_bake.t27` K_ENGINE_BAKE_LONG |
| cloud/gather/finale phases (hold `cloudHold`, gather `gatherMs`, freeze until `gatherUntil+900ms`, quintic + per-grain stagger, cohesion `0.014*(1-|t-0.5|*2)`) | `particle_cloud.t27` C2 + `particle_lifecycle.ecsm.t27` deadlines |
| `applyGlitchEffect` `425-685` (home relax / poke / cloud / gather branches) | `particle_cloud.t27` C7 pure step |
| `reflowCloud({cloudFillAspect, pulse:true})` + `__dustStory`, `__dustPhaseLog` globals | `particle_emitter.t27` CASE resize + I21 (globals become opt-in) |
| renderer: fov 75, z 1.15, pixelRatio `min(dpr,2)`, `alphaTest 0.12`, `depthWrite:false`, 64px sprite | `particle_cloud.t27` (renderer is thin glue; knobs pinned) |
| resize: debounce 120 ms, 8 px thresholds, visualViewport tracked | `particle_emitter.t27` CASE resize |
| licensing banner: commercial use on t27.ai needs a NaughtyDuk licence | reason the rewrite exists; no minified code ships |

### Reference-engine defects found by the audit (fixed in the law)

1. `options.gather` (bare) is never read — cloud/gather phases key purely off
   `Number(options.cloud) > 0`; `gather:true/false` is inert.
2. `scatterCloudPositions(positions, cloud, options)` ignores its `cloud`
   parameter.
3. `isTextCanvas` (`1489`) computed and unused; `createCharacterSprite`
   duplicated as an unused instance method (`1901`).
4. Init vs live sampling thresholds differ (80/50 vs 48/36) — kept as measured
   in `particle_bake.t27`, to be harmonized by decision, not by copying.
5. Hit-testing uses the hidden `<video>` rect (vendor prefers
   `renderer.domElement`); `getStackingProperties` ancestor walk stops at
   `document.body`; `on` is shallow-merged; the handle returns before `init()`
   resolves; one touch pokes every stacked system; displacement re-rolls its
   jitter every frame (never converges).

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

Audit additions from the shell read (call sites with line refs in the report):

- `mount`: shell 514/516 (TV boot), 1618 (2.5 s desktop fallback when no canvas
  under the shell), 1959 (`ensureDustField`); `morphScene`: shell 1970 only;
  `morphTo`: shell 1952 only (late-bind story plate into a live pool);
  `flush`: shell 1978 (fallback path); `words`: shell 2684 with a 24x150 ms
  retry when the bundle is not up yet.
- Contract gap found: `window.__dustReady` exists (factory 830) but the shell
  never awaits it — the boot gate polls for a canvas instead. The emitter
  exposes `ready` as a first-class API constant (API_READY).
- Shell duplication debts: `sigmaOf`/`slopeOf`/`clampTutorX`/`fmtTutor` mirror
  scene.js math; `DECK_BEATS`/`DECK_AFFORD` mirror the scene tables;
  `morphKeyFor` + scrub-threshold math mirror the factory queue; shelf
  snapshot/lang-strip logic overlaps `bakeSvg`. Retry timers (2.5 s force-mount,
  `setInterval` MutationObserver pairs) are shell-side workarounds the
  emitter's lifecycle door replaces.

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