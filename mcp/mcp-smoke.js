// SPDX-License-Identifier: Apache-2.0
// mcp-smoke.js -- local verification for the tuner MCP server.
// Spawns mcp/tuner-mcp.js over stdio, speaks newline-delimited JSON-RPC, and
// exercises every tool against the live browser bridge.
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const proc = spawn(process.execPath, [path.join(__dirname, "tuner-mcp.js")], { stdio: ["pipe", "pipe", "pipe"] });
// the smoke is deterministic: it waits for the server's own "browser connected"
// line (the retrying page bridges into this exact server) before any tool call
let connected = false;
proc.stderr.on("data", (c) => {
  const s = String(c);
  if (s.includes("bridge: browser connected")) connected = true;
});
let buf = "";
const waiting = new Map();
proc.stdout.on("data", (c) => {
  buf += c;
  let nl;
  while ((nl = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  }
});
let nextId = 1;
const rpc = (method, params) => new Promise((resolve) => {
  const id = nextId++;
  waiting.set(id, resolve);
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
});
const call = (name, args) => rpc("tools/call", { name, arguments: args }).then((r) => {
  const text = r.result && r.result.content && r.result.content[0] && r.result.content[0].text;
  return text ? JSON.parse(text) : { ok: false, error: "no content" };
});

(async () => {
  await new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => (connected || Date.now() - t0 > 25000 ? resolve() : setTimeout(tick, 250));
    tick();
  });
  if (!connected) { console.log("FAIL: no browser bridged -- load the demo page first"); proc.kill(); process.exit(1); }
  const init = await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
  console.log("initialize:", init.result && init.result.serverInfo && init.result.serverInfo.name);
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const list = await rpc("tools/list", {});
  console.log("tools:", list.result.tools.map((t) => t.name).join(","));

  let fails = 0;
  const step = (label, r, check) => {
    const ok = check(r);
    if (!ok) fails++;
    console.log((ok ? "PASS " : "FAIL ") + label + " -> " + JSON.stringify(r).slice(0, 160));
  };
  const st0 = await call("tuner_state", {});
  step("tuner_state", st0, (r) => r.ok === true && r.knobs && r.knobs.cloud !== undefined);

  const set1 = await call("tuner_set", { knob: "cloud", value: 2.5 });
  step("tuner_set cloud=2.5", set1, (r) => r.ok === true && r.knobs.cloud === 2.5);

  const batch = await call("tuner_batch", { values: { particleSize: 0.009, cloudHold: 1150, returnSpeed: 0.7 } });
  step("tuner_batch", batch, (r) => r.ok === true && r.knobs.particleSize === 0.009 && r.knobs.cloudHold === 1150 && r.knobs.returnSpeed === 0.7);

  const save = await call("preset_save", { name: "smoke-preset" });
  step("preset_save", save, (r) => r.ok === true);

  const list2 = await call("preset_list", {});
  step("preset_list", list2, (r) => r.ok === true && r.presets.includes("smoke-preset"));

  const back = await call("tuner_batch", { values: { cloud: 1.05 } });
  step("reset cloud", back, (r) => r.ok === true);

  const load = await call("preset_load", { name: "smoke-preset" });
  step("preset_load", load, (r) => r.ok === true && r.knobs.cloud === 2.5);

  const del = await call("preset_delete", { name: "smoke-preset" });
  step("preset_delete", del, (r) => r.ok === true);

  console.log(fails ? "MCP-SMOKE: " + fails + " FAILURES" : "MCP-SMOKE: all pass");
  proc.kill();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("ERR", e.message); proc.kill(); process.exit(1); });