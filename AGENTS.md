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