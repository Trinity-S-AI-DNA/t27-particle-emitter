# t27 dust tuner — MCP server

Online control of the live dust tuner: apply knobs to the RUNNING page
(through its ECSM machine) and keep named presets on disk.

## Run

```sh
# 1. the bridge + tools (stdio MCP server; the browser bridge listens on 8940)
node mcp/tuner-mcp.js

# 2. the live page (its client reconnects to the bridge until it is up)
#    open the demo (runtime/tuner-demo.html) served with generated/ and runtime/
#    beside it, e.g. http://127.0.0.1:8939/

# 3. local verification (spawns its own server, waits for the browser bridge,
#    exercises every tool): 
node mcp/mcp-smoke.js
```

## Use from an agent (Claude / Hermes)

As a stdio MCP server in the client config:

```json
{
  "mcpServers": {
    "t27-dust-tuner": {
      "command": "node",
      "args": ["/absolute/path/to/t27-particle-emitter/mcp/tuner-mcp.js"],
      "env": { "TUNER_BRIDGE_PORT": "8940" }
    }
  }
}
```

## Tools

| tool | arguments | effect |
|---|---|---|
| `tuner_state` | — | machine state, all knob values, preset names |
| `tuner_set` | `{knob, value}` | apply one knob online (the page runs it through the ECSM) |
| `tuner_batch` | `{values: {knob: value, ...}}` | apply several at once |
| `preset_save` | `{name}` | save the CURRENT live values as `presets/<name>.json` |
| `preset_load` | `{name}` | apply a preset to the live tuner |
| `preset_list` | — | preset names |
| `preset_delete` | `{name}` | delete a preset |

Fail-closed: no browser on the bridge → the tool reports it and nothing is
applied; the page itself refuses any knob that is not a law knob or the tuner
state, and every apply runs through `specs/particle_tuner.ecsm.t27`
(`idle -> patching -> engaging -> live`, bounded retries, `dead` terminal).

## Verified locally (this session)

`mcp-smoke.js` — all 8 checks pass: state read, single set, batch set, preset
save / list / load / delete, each round-tripped through the live page; the
engine options in the browser matched the applied values (`cloud 2.5`,
`particleSize 0.009`, `cloudHold 1150`).