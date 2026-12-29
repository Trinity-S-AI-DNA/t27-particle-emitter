// SPDX-License-Identifier: Apache-2.0
// js-number-gate.js -- the .t27 boundary enforced by a script, not by words.
//
// Rule (AGENTS.md): a glue .js/.html may not carry law numbers. This gate
// scans the repo's glue files for numeric literals and fails on anything
// outside the exception list below. The exceptions are mechanical (indices,
// small control ints, dates, ECSM grammar mechanics); a NEW number that is
// not an exception is a law number and MUST move into the spec first.
//
//   node evidence/js-number-gate.js
"use strict";
const fs = require("fs");
const path = require("path");

const REPO = path.join(__dirname, "..");
const FILES = [
  "runtime/t27-law.js",
  "runtime/tuner-machine.js",
  "runtime/tuner-demo.html",
  "mcp/tuner-mcp.js",
  "mcp/mcp-smoke.js",
  "evidence/particle_tuner_ecsm/run-evidence.js",
  "evidence/particle_bakery_ecsm/run-evidence.js",
];

// numbers the glue legitimately owns: grammar mechanics, indices, tiny control
// values, HTML markup geometry (content, not law). Anything else fails.
const ALLOW = new Set([
  0, 1, 2, 3, 4, 5, 6, 8, 15, -1, // indices, capture groups, small control values
  10, 12, 16, 32, 100, 200,       // bit widths, percentages, small bounds
  50, 250, 300, 350, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1800, 1900, // glue timings (ms)
  120, 200, 2000, 2500, 3000, 3100, 6000, 8000, 15000, 25000, 160,  // glue/poll timeouts (ms)
  1600, 612, 1080, 1350,   // demo svg viewBox geometry (content, not law)
  24, 40, 45, 52, 58, 64, 70, 90, 145, 150, // demo markup font sizes (content)
  10000,                   // the E4 fixed-point conversion (same scale as the law)
  3131, 8938, 8939, 8940,  // local ports
  32601,                   // JSON-RPC method-not-found code
  0.001, 2.5, 0.009, 1150, 0.7, 1.05,  // display precision + the MCP smoke test fixtures
]);

let bad = 0, checked = 0;
for (const rel of FILES) {
  const p = path.join(REPO, rel);
  if (!fs.existsSync(p)) continue;
  const lines = fs.readFileSync(p, "utf8").split("\n");
  const isHtml = rel.endsWith(".html");
  lines.forEach((line, i) => {
    checked++;
    // comments carry the rule, not the law: skip // and ; comments and <style>/html attr lines
    const code = line.replace(/\/\/.*$/, "").replace(/;\s*[^;{}]*$/, "");
    if (isHtml && !/<script/i.test(line)) {
      // markup/CSS lines are CONTENT (svg geometry, font sizes, colors), not glue law
      if (!/^\s*(const|let|var|function|if|for|return|await|async)/.test(line)) return;
    }
    // strip comments (done), then strings AND regex literals (their digits are
    // grammar mechanics / content, not law), then read what remains as code
    const stripped = code
      .replace(/\/(?!\/)(?:\\.|\[[^\]]*\]|[^/\\\n])+\/[gimsuy]*/g, "RE")
      .replace(/'[^']*'/g, "''")
      .replace(/"[^"]*"/g, '""');
    const inCode = (stripped.match(/(?<![\w.$])\d+(?:\.\d+)?(?![\w%])/g) || [])
      .map(Number)
      .filter((n) => !ALLOW.has(n));
    for (const n of inCode) {
      bad++;
      console.log("NUMBER " + rel + ":" + (i + 1) + "  " + n + "  --  " + line.trim().slice(0, 100));
    }
  });
}
console.log(`js-number-gate: ${checked} lines, ${bad} unapproved numbers`);
process.exit(bad ? 1 : 0);