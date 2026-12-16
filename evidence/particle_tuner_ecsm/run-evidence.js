// SPDX-License-Identifier: Apache-2.0
// run-evidence.js -- headless evidence run for the particle_tuner ECSM.
// Drives the real runtime (runtime/tuner-machine.js) against the real spec
// (specs/particle_tuner.ecsm.t27) with a timed stub host, and writes
// TRACE.jsonl / DECIDED.jsonl / DECISION.json byte-exact against the frozen
// kv_control_ecsm format (compact JSON, alphabetical keys). A slow stub
// deliberately breaches the bake bound so the fail-closed path is evidenced.
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("../../runtime/tuner-machine.js");

const spec = fs.readFileSync(path.join(__dirname, "..", "..", "specs", "particle_tuner.ecsm.t27"), "utf8");
const machine = M.parseMachine(spec);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const host = {
  guards: {
    settled: async () => { await sleep(2); return true; },
    retries_left: (c, r) => r.retries < machine.consts.RETRY_MAX,
  },
  actions: {
    begin_patch: async () => { await sleep(5); },
    bake: async () => {
      // bakes 1 and 3 are late on purpose (breach the bound, fail closed);
      // the retry bake is normal, proving the bounded-retry recovery.
      host._bakes = (host._bakes || 0) + 1;
      if (host._bakes === 1 || host._bakes === 3) { await sleep(machine.consts.BAKE_MS + 250); return; }
      await sleep(200);
    },
    engage: async () => { await sleep(1900); },
    report: async () => { await sleep(1); },
  },
};

(async () => {
  const runner = M.createRunner(machine, host);
  const steps = [
    ["change", "from idle"],
    ["rebake_ready", "bake breaches the bound -> fail closed"],
    ["change", "bounded retry from failed"],
    ["rebake_ready", "retry bake ok"],
    ["settle", "engage"],
    ["change", "retune from live"],
    ["rebake_ready", "bake breaches again -> failed"],
    ["exhaust", "report then dead (retries exhausted)"],
  ];
  for (const [event, why] of steps) {
    const row = await runner.emit(event, {});
    if (row) {
      const v = runner.trace[runner.trace.length - 1].verdict;
      console.log(`${why}: ${row.state} -${row.event}-> ${row.target} [${v}]`);
    } else {
      console.log(`${why}: (${event} not admissible in ${runner.state})`);
    }
  }
  const out = path.join(__dirname);
  fs.writeFileSync(path.join(out, "TRACE.jsonl"), runner.trace.map((t) => {
    const { measured_ms, verdict, ...rest } = t;
    return JSON.stringify(Object.fromEntries(Object.keys(rest).sort().map((k) => [k, rest[k]])));
  }).join("\n") + "\n");
  fs.writeFileSync(path.join(out, "DECIDED.jsonl"), runner.decided().join("\n") + "\n");
  fs.writeFileSync(path.join(out, "DECISION.json"), JSON.stringify({
    machine: runner.machine, initial: machine.initial, final: runner.state,
    steps: runner.trace.length,
    passed: runner.trace.filter((t) => t.verdict === "pass").length,
    failed: runner.trace.filter((t) => t.verdict === "fail").length,
  }, null, 2) + "\n");
  console.log(`final state: ${runner.state} (${runner.trace.filter((t) => t.verdict === "pass").length} pass / ${runner.trace.filter((t) => t.verdict === "fail").length} fail)`);
})();