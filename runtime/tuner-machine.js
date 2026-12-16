// SPDX-License-Identifier: Apache-2.0
// tuner-machine.js -- browser consumer for the particle_tuner ECSM.
// A dependency-free port of the t27-ecsm-core grammar (machine/state/on/when/
// do/within/goto) with the decide_line door (inclusive bound, fail-closed).
// Reads the SPEC TEXT (specs/particle_tuner.ecsm.t27) -- the spec is the SSOT;
// this file only consumes it. Guards and actions are host-provided, so the
// same runtime serves the browser tuner and the node evidence run.

(function (root) {
  "use strict";

  // ---- the door (ecsm_door.decide_line): inclusive bound, fail-closed -------
  function decide_line(measured_ms, bound_ms) {
    return measured_ms <= bound_ms;
  }

  // ---- grammar reader (same bytes ecsm_machine.t27 walks) ------------------
  // comments `//...` stripped; one grammar line each.
  function stripComments(text) {
    return String(text)
      .split("\n")
      .map((l) => l.replace(/\/\/.*$/, ""))
      .join("\n");
  }

  function parseMachine(text) {
    const src = stripComments(text);
    const mName = src.match(/machine\s+([A-Za-z0-9_]+)\s*\{/);
    if (!mName) throw new Error("ecsm: no machine declaration");
    const body = src.slice(src.indexOf("{", mName.index) + 1, src.lastIndexOf("}"));
    const rows = [];
    const lineRe =
      /on\s+([A-Za-z0-9_]+)(?:\s+when\s+(true|false|!?[A-Za-z0-9_]+))?\s+do\s+([A-Za-z0-9_]+)\s+within\s+([0-9]+|[A-Za-z0-9_]+)\s+goto\s+([A-Za-z0-9_]+)\s*;/g;
    const stateRe = /state\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
    const consts = {};
    for (const cm of src.matchAll(/(?:pub\s+)?const\s+([A-Za-z0-9_]+)\s*:\s*\w+\s*=\s*(\d+)\s*;/g)) {
      consts[cm[1]] = Number(cm[2]);
    }
    let initial = null;
    for (const im of src.matchAll(/initial\s+([A-Za-z0-9_]+)\s*;/g)) initial = im[1];
    let sm;
    while ((sm = stateRe.exec(body)) !== null) {
      const state = sm[1];
      let lm;
      while ((lm = lineRe.exec(sm[2])) !== null) {
        const bound = /^\d+$/.test(lm[4]) ? Number(lm[4]) : consts[lm[4]];
        if (bound === undefined) throw new Error("ecsm: unresolved bound " + lm[4]);
        rows.push({
          machine: mName[1],
          state,
          event: lm[1],
          guard: lm[2] || "true",
          action: lm[3],
          bound_ms: bound,
          target: lm[5],
        });
      }
    }
    if (!initial) throw new Error("ecsm: no initial state");
    if (!rows.length) throw new Error("ecsm: no transitions");
    return { machine: mName[1], initial, rows, consts };
  }

  // ---- runtime ---------------------------------------------------------------
  // host: { guards: {name: async fn(c) -> bool}, actions: {name: async fn(c)} }
  // Emitted events run the row; the action is measured against its bound.
  // A breach, an unguarded miss, or an action throw fails closed into `failed`.
  function createRunner(machine, host) {
    const rows = machine.rows;
    const terminal = new Set(
      rows.filter((r, i, a) => a.findIndex((x) => x.state === r.state) === i)
        .map((r) => r.state)
        .filter((s) => rows.every((r) => r.state !== s)),
    );
    const runner = {
      machine: machine.machine,
      state: machine.initial,
      retries: 0,
      trace: [],
      isTerminal() { return runner.state === "dead"; },
      reset() { runner.state = machine.initial; runner.retries = 0; },
    };
    async function guardOk(row, ctx) {
      if (row.guard === "true") return true;
      if (row.guard === "false") return false;
      const neg = row.guard.startsWith("!");
      const name = neg ? row.guard.slice(1) : row.guard;
      const fn = host.guards && host.guards[name];
      if (!fn) throw new Error("ecsm: unknown guard " + name);
      const ok = await fn(ctx, runner);
      return neg ? !ok : ok;
    }
    runner.emit = async function emit(event, ctx) {
      const row = rows.find((r) => r.state === runner.state && r.event === event);
      if (!row) return null; // no such event in this state: fail-closed no-op
      if (!(await guardOk(row, ctx))) return null;
      const fn = host.actions && host.actions[row.action];
      if (!fn) throw new Error("ecsm: unknown action " + row.action);
      const t0 = (root.performance ? root.performance.now() : Date.now());
      try {
        await fn(ctx, runner);
      } catch (err) {
        const measured = (root.performance ? root.performance.now() : Date.now()) - t0;
        runner.trace.push({ ...row, measured_ms: Math.round(measured), verdict: "fail", error: String(err && err.message) });
        runner.state = "failed";
        return row;
      }
      const measured = (root.performance ? root.performance.now() : Date.now()) - t0;
      const ok = decide_line(measured, row.bound_ms);
      runner.trace.push({ ...row, measured_ms: Math.round(measured), verdict: ok ? "pass" : "fail" });
      if (!ok) { runner.state = "failed"; return row; }
      runner.retries = row.target === "patching" ? runner.retries + 1 : 0;
      runner.state = row.target;
      return row;
    };
    // byte-exact against the frozen ecsm artifacts: compact JSON, alphabetical keys.
    runner.decided = function decided() {
      return runner.trace.map((r) => {
        const { measured_ms, verdict, ...rest } = r;
        const o = { ...rest };
        if (measured_ms !== undefined) o.measured_ms = measured_ms;
        if (verdict !== undefined) o.verdict = verdict;
        return JSON.stringify(Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])));
      });
    };
    return runner;
  }

  root.EcsmTunerMachine = { parseMachine, createRunner, decide_line };
  if (typeof module === "object" && module.exports) module.exports = root.EcsmTunerMachine;
})(typeof window !== "undefined" ? window : globalThis);