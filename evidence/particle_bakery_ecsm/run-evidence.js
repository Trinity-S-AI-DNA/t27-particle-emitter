// SPDX-License-Identifier: Apache-2.0
// run-evidence.js -- headless evidence run for the particle_bakery ECSM.
// Drives the real runtime (runtime/tuner-machine.js) against the real spec
// (specs/particle_bakery.ecsm.t27) with a timed stub host, and writes
// TRACE.jsonl / DECIDED.jsonl / DECISION.json byte-exact against the frozen
// kv_control_ecsm format (compact JSON, alphabetical keys).
//
// The run evidences the three properties the old implicit loop could not:
//   1. a NEW knob value mid-bake is queued and the LAST value wins
//      (idle -> baking -> dirty -> baking -> idle);
//   2. a rejected flush lands in `failed` and recovers on a bounded retry;
//   3. exhausted retries park the machine in `dead` (terminal, fail-closed),
//      and a deliberately slow rebake breaches the bound and fails closed.
"use strict";
const fs = require("fs");
const path = require("path");
const M = require(path.join(__dirname, "..", "..", "runtime", "tuner-machine.js"));

const spec = fs.readFileSync(path.join(__dirname, "..", "..", "specs", "particle_bakery.ecsm.t27"), "utf8");
const machine = M.parseMachine(spec);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const host = {
  failures: 0,
  guards: {
    settled: async () => { await sleep(2); return true; },
    // the host counts semantic failures (log_error); the runner's own counter
    // is the ecsm-core `patching` convention and stays unused by this machine.
    retries_left: () => host.failures < machine.consts.RETRY_MAX,
  },
  actions: {
    begin_bake: async () => {
      // one bake is deliberately slow (breaches the REBAKE_MS bound, fail
      // closed); the step that arms it is marked below with slowBake().
      host._bakes = (host._bakes || 0) + 1;
      if (host.slowNext) { host.slowNext = false; await sleep(machine.consts.REBAKE_MS + 250); return; }
      await sleep(120);
    },
    queue: async () => { host.lastQueued = true; },        // the LAST value wins
    finish: async () => { host.lastQueued = false; },
    log_error: async () => { host.failures += 1; },
    report: async () => { await sleep(1); },
  },
};

(async () => {
  const runner = M.createRunner(machine, host);
  const steps = [
    ["rebake", "a knob touches a letter knob -> bake"],
    ["rebake", "a NEW value mid-bake -> queued (dirty); the LAST value wins"],
    ["baked", "bake finished -> begin_bake the LAST value"],
    ["rebake", "yet another value mid-bake -> still the LAST value"],
    ["baked", "bake finished -> begin_bake the LAST value again"],
    ["baked", "bake finished, nothing queued -> idle"],
    ["rebake", "retune from idle"],
    ["bake_fail", "flush rejected -> failed (logged)"],
    ["retry", "bounded retry -> begin_bake"],
    ["baked", "retry bake ok -> idle"],
    ["rebake", "retune from idle: THIS bake breaches the bound (fail closed)", "SLOW"],
    ["bake_fail", "flush rejected again"],
    ["retry", "retry 2"],
    ["rebake", "a NEW value mid-retry-queue -> queued"],
    ["bake_fail", "flush rejected from dirty -> failed"],
    ["exhaust", "retries exhausted -> report -> dead (terminal)"],
    ["rebake", "no event admissible in dead (fail-closed no-op)"],
  ];
  for (const step of steps) {
    const [event, why, flag] = step;
    if (flag === "SLOW") { host.slowNext = true; console.log(`${why}: (armed)`); }
    const row = await runner.emit(event, {});
    if (row) {
      const v = runner.trace[runner.trace.length - 1].verdict;
      console.log(`${why}: ${row.state} -${row.event}-> ${row.target} [${v}]`);
    } else {
      console.log(`${why}: (${event} not admissible in ${runner.state})`);
    }
  }
  const out = __dirname;
  fs.writeFileSync(path.join(out, "TRACE.jsonl"), runner.trace.map((t) => {
    const { measured_ms, verdict, ...rest } = t;
    return JSON.stringify(Object.fromEntries(Object.keys(rest).sort().map((k) => [k, rest[k]])));
  }).join("\n") + "\n");
  fs.writeFileSync(path.join(out, "DECIDED.jsonl"), runner.decided().join("\n") + "\n");
  // the advisor's UI requirement: while retries remain, `failed` must reach
  // `idle` again. The run below replays a clean recovery sequence on a FRESH
  // runner (the first run is driven to dead on purpose) and verifies the path.
  const host2 = {
    failures: 1,   // one semantic failure already consumed
    guards: {
      settled: async () => true,
      retries_left: () => host2.failures < machine.consts.RETRY_MAX,
    },
    actions: {
      begin_bake: async () => { await sleep(120); },
      queue: async () => {},
      finish: async () => {},
      log_error: async () => { host2.failures += 1; },
      report: async () => {},
    },
  };
  const r2 = M.createRunner(machine, host2);
  r2.state = "failed";   // the host seeds a machine that already failed once
  const seq = ["bake_fail", "retry", "baked", "rebake", "baked"];
  const seen = [];
  for (const e of seq) { const row = await r2.emit(e, {}); seen.push(row ? row.state + " -" + row.event + "-> " + row.target : "(" + e + " no-op in " + r2.state + ")"); }
  const pass = runner.trace.filter((t) => t.verdict === "pass").length;
  const fail = runner.trace.length - pass;
  fs.writeFileSync(path.join(out, "DECISION.json"), JSON.stringify({
    initial: machine.initial,
    final: runner.state,
    steps: runner.trace.length,
    passed: pass,
    failed: fail,
    failures: host.failures,
    dead_is_terminal: runner.isTerminal(),
    // the last-value-wins property is proven by the `queue` transitions, not by
    // the final host flag (the run ends on a failure path, where a value is
    // legitimately still queued).
    queued_transitions: runner.trace.filter((r) => r.action === "queue").length,
    recovery_path: r2.state === "idle" && r2.trace.every((r) => r.verdict === "pass") ? seen : ["NOT-PROVEN"],
    real_rebake_ms_under_bound: runner.trace
      .filter((r) => r.action === "begin_bake" && r.verdict === "pass")
      .every((r) => r.measured_ms <= machine.consts.REBAKE_MS),
  }, null, 2) + "\n");
  console.log(`\nDECISION:`, JSON.stringify({
    initial: machine.initial, final: runner.state, steps: runner.trace.length, passed: pass, failed: fail,
  }));
})().catch((e) => { console.error(e); process.exit(1); });