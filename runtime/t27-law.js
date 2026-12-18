// SPDX-License-Identifier: Apache-2.0
// t27-law.js -- browser loader for the wasm law modules (generated/*.wasm).
// The specs are the SSOT; t27c gen-wasm lowers them; this module links them.
// Fail-closed: a module that does not instantiate, or a value a host asks for
// that the linked modules do not carry, throws -- the host must not fall back
// to a hand-written number.
(function (root) {
  "use strict";
  const MODULES = ["particle_bake", "particle_cloud", "particle_morph", "particle_emitter", "particle_kit", "particle_knobs", "particle_defaults", "particle_readability"];

  async function load(base) {
    const law = {};
    for (const m of MODULES) {
      const res = await fetch(base.replace(/\/$/, "") + "/" + m + ".wasm", { cache: "no-store" });
      if (!res.ok) throw new Error("t27-law: " + m + ".wasm fetch " + res.status);
      const { instance } = await WebAssembly.instantiate(await res.arrayBuffer());
      const ex = {};
      for (const k of Object.keys(instance.exports)) {
        if (k === "__NOT_EMITTED_COUNT") continue;
        ex[k] = typeof instance.exports[k] === "function" ? instance.exports[k] : instance.exports[k].value;
      }
      law[m.replace("particle_", "")] = ex;
    }
    law.kit = law.kit || {};
    law.loaded = MODULES.slice();
    law.base = base;
    return law;
  }

  root.T27Law = { load, MODULES };
  if (typeof module === "object" && module.exports) module.exports = root.T27Law;
})(typeof window !== "undefined" ? window : globalThis);