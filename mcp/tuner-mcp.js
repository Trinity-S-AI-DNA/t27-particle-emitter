// SPDX-License-Identifier: Apache-2.0
// tuner-mcp.js -- MCP server for the live dust tuner.
// Speaks MCP (stdio, newline-delimited JSON-RPC 2.0, hand-rolled: no deps but
// `ws` for the browser bridge). The demo page connects to the bridge on
// BRIDGE_PORT and applies every command through its ECSM machine, exactly as
// a human drag would. Presets are files under presets/.
//
// Tools:
//   tuner_state              -> machine state, knobs, presets
//   tuner_set      {knob,value}
//   tuner_batch    {values:{...}}
//   preset_save    {name}   | preset_load {name} | preset_list | preset_delete {name}
//
// Fail-closed: no browser on the bridge -> the tool reports it, nothing applies.
"use strict";
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const BRIDGE_PORT = Number(process.env.TUNER_BRIDGE_PORT || 8940);
const PRESET_DIR = path.join(__dirname, "presets");

// ---- the browser bridge ------------------------------------------------------
let page = null; // the demo page socket
const pending = new Map();
const wss = new WebSocketServer({ port: BRIDGE_PORT });
wss.on("connection", (ws) => {
  page = ws;
  process.stderr.write("bridge: browser connected\n");
  ws.on("message", (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  ws.on("close", () => { if (page === ws) page = null; });
});
const onPage = (payload, timeoutMs) => new Promise((resolve) => {
  if (!page || page.readyState !== 1) return resolve({ ok: false, error: "no browser on the bridge" });
  const id = String(Math.random()).slice(2, 10);
  const timer = setTimeout(() => { pending.delete(id); resolve({ ok: false, error: "bridge timeout" }); }, timeoutMs || 8000);
  pending.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
  page.send(JSON.stringify(Object.assign({ id }, payload)));
});

// ---- presets -----------------------------------------------------------------
const readPreset = (name) => {
  const file = path.join(PRESET_DIR, name.replace(/[^\w.-]/g, "_") + ".json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
};
const presetFiles = () => fs.existsSync(PRESET_DIR)
  ? fs.readdirSync(PRESET_DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""))
  : [];

// ---- tools --------------------------------------------------------------------
const TOOLS = [
  { name: "tuner_state", description: "Live tuner state: machine state, current knob values, saved presets.", inputSchema: { type: "object", properties: {} } },
  { name: "tuner_set", description: "Set one knob online (applied through the ECSM machine by the live page).", inputSchema: { type: "object", properties: { knob: { type: "string" }, value: { type: "number" } }, required: ["knob", "value"] } },
  { name: "tuner_batch", description: "Set several knobs at once online.", inputSchema: { type: "object", properties: { values: { type: "object" } }, required: ["values"] } },
  { name: "preset_save", description: "Save the CURRENT live knob values as a named preset.", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "preset_load", description: "Apply a saved preset to the live tuner.", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "preset_list", description: "List saved presets.", inputSchema: { type: "object", properties: {} } },
  { name: "preset_delete", description: "Delete a preset.", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
];

async function callTool(name, args) {
  if (name === "tuner_state") {
    const r = await onPage({ op: "get" });
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true, machine: r.machine, knobs: r.knobs, presets: presetFiles() };
  }
  if (name === "tuner_set" || name === "tuner_batch") {
    const values = name === "tuner_set" ? { [args.knob]: args.value } : args.values;
    const r = await onPage({ op: "set", values }, 15000);
    return r.ok ? { ok: true, machine: r.machine, knobs: r.knobs } : { ok: false, error: r.error };
  }
  if (name === "preset_save") {
    const r = await onPage({ op: "get" });
    if (!r.ok) return { ok: false, error: r.error };
    const file = path.join(PRESET_DIR, args.name.replace(/[^\w.-]/g, "_") + ".json");
    fs.mkdirSync(PRESET_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ name: args.name, knobs: r.knobs, savedAt: new Date().toISOString() }, null, 2) + "\n");
    return { ok: true, saved: args.name, knobs: r.knobs };
  }
  if (name === "preset_load") {
    const p = readPreset(args.name);
    if (!p) return { ok: false, error: "no such preset: " + args.name };
    const r = await onPage({ op: "set", values: p.knobs }, 15000);
    return r.ok ? { ok: true, loaded: args.name, machine: r.machine, knobs: r.knobs } : { ok: false, error: r.error };
  }
  if (name === "preset_list") return { ok: true, presets: presetFiles() };
  if (name === "preset_delete") {
    const file = path.join(PRESET_DIR, args.name.replace(/[^\w.-]/g, "_") + ".json");
    if (!fs.existsSync(file)) return { ok: false, error: "no such preset: " + args.name };
    fs.unlinkSync(file);
    return { ok: true, deleted: args.name };
  }
  return { ok: false, error: "unknown tool: " + name };
}

// ---- MCP stdio (newline-delimited JSON-RPC 2.0) --------------------------------
const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    (async () => {
      if (msg.method === "initialize") {
        return send({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "t27-dust-tuner", version: "1.0.0" } } });
      }
      if (msg.method === "tools/list") {
        return send({ jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } });
      }
      if (msg.method === "tools/call") {
        try {
          const r = await callTool(msg.params.name, msg.params.arguments || {});
          return send({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: JSON.stringify(r) }], isError: !r.ok } });
        } catch (e) {
          return send({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: String(e.message) }], isError: true } });
        }
      }
      if (msg.id !== undefined) return send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "method not found: " + msg.method } });
    })();
  }
});
process.stderr.write("t27-dust-tuner MCP ready; bridge ws://127.0.0.1:" + BRIDGE_PORT + "\n");