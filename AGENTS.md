// AGENTS.md -- operating law for this repo (particle emitter).
//
// READ THIS BEFORE TOUCHING ANY FILE. The law is not HTML, not JS, not CSS.

## The law is .t27, executed as WASM

- Every law number and every law computation lives in `specs/*.t27` and is
  executed as `generated/*.wasm` (`t27c gen-wasm` lowers the spec fn bodies;
  the browser/node hosts link them with `runtime/t27-law.js`, fail-closed).
- **A host that restates a law number in JS, HTML, CSS, or a config file is a
  defect.** An agent that finds such an artifact DELETES it (or reports it),
  and NEVER adds one. Hand-written numbers are how agents keep "tuping":
  they re-read the HTML, re-type the numbers into JS, and fork the law.
- The only hand-written JavaScript allowed here is THIN GLUE, and it carries
  no law numbers: `runtime/t27-law.js` (loader), `runtime/tuner-machine.js`
  (the ECSM grammar port of `specs/particle_tuner.ecsm.t27`),
  `runtime/tuner-demo.html` (the control surface: wheel + bridge client),
  `mcp/tuner-mcp.js` + `mcp/mcp-smoke.js` (tools + verification).
- The website's generated JS contract files (`dust-ui-kit.contract.js` and
  friends) are HTML-era artifacts: the factory must link the wasm law
  modules instead, and those files are replaced, never edited.

## Which .js files may exist (the owner's rule, restated)

**"У нас всё на .t27" means: everything that is LAW is .t27, executed as wasm.
A .js file is legitimate ONLY if it carries no law numbers at all.** The
allowed set in this repo:

- `runtime/t27-law.js` -- the wasm loader (no numbers).
- `runtime/tuner-machine.js` -- the ECSM grammar port: it parses the spec
  TEXT, so the machine's states/bounds/guards stay in `specs/*.t27`.
- `runtime/tuner-demo.html` -- the control surface (wheel + bridge client).
- `mcp/tuner-mcp.js` + `mcp/mcp-smoke.js` -- tools + verification.

Anything else in .js that holds a number the system obeys is a DEFECT and is
deleted or moved into the spec. Concretely, the rule bites like this:

- A knob's RANGE, step, default, bound (= WATCHDOG_MS), or guard value lives
  in `specs/*.t27`; the JS reads it from the wasm (e.g. the bakery machine's
  `WATCHDOG_MS` is a spec const, not a literal in the demo).
- Runtime CONTROL FLOW (a bake loop, a try/catch, DOM wiring) has no numbers
  of its own: hardening the loop with a `catch` adds no law value and is
  glue. The moment such code needs a number, the number goes into the spec
  FIRST and the code reads it from the law.
- KNOWN VIOLATION, fix next (noted, not hidden): the demo's `TUNE` list
  (slider ranges/steps/defaults for the 15 knobs) still lives inside
  `runtime/tuner-demo.html` as literals. It moves into
  `specs/particle_knobs.t27` -> wasm, and the panel seeds its rows from the
  law. Until then, treat any NEW knob as a spec-first change.

## Change the law here, nowhere else

## Change the law here, nowhere else

1. Edit `specs/<name>.t27` (the fn bodies are the law).
2. `t27c parse` (clean) and `t27c gen-wasm specs/<name>.t27 > generated/<name>.wat`,
   wabt-compile to `generated/<name>.wasm`.
3. `node evidence/law-gate.js` — every law fn checked (24/24 expected).
4. `node evidence/particle_tuner_ecsm/run-evidence.js` — the ECSM evidence
   (TRACE/DECIDED, breaches red).
5. Browser check: `runtime/tuner-demo.html` served beside `generated/` and
   `runtime/`; the badge must read `[.. law:wasm]` and the engine options must
   match the wasm values.
6. MCP check: `node mcp/mcp-smoke.js` — all tools pass against the live page.

## Boundaries

- No fn delegates to another fn and no trig is emitted (the gen-wasm backend
  is fail-closed): galaxy positions stay host-side, fed by wasm constants.
- No new knobs in JS. If a knob is missing from the law, it goes into the
  spec first, then wasm, then the host.
- No `updateOptions`-style live mutation of law values; applies run through
  the ECSM machine so bounds and failures are recorded.

phi^2 + 1/phi^2 = 3 | TRINITY