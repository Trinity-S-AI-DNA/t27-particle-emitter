// SPDX-License-Identifier: Apache-2.0
// law-gate.js -- every law fn in generated/ is called and checked here.
// The specs are the SSOT; this gate proves the wasm modules carry them.
"use strict";
const fs = require("fs");
const path = require("path");

const SPECS = ["particle_bake", "particle_cloud", "particle_morph", "particle_emitter", "particle_kit", "particle_knobs", "particle_defaults", "particle_readability"];
const law = {};

(async () => {
  for (const s of SPECS) {
    const { instance } = await WebAssembly.instantiate(fs.readFileSync(path.join(__dirname, "..", "generated", s + ".wasm")));
    const ex = {};
    for (const k of Object.keys(instance.exports)) {
      if (k === "__NOT_EMITTED_COUNT") continue;
      ex[k] = typeof instance.exports[k] === "function" ? instance.exports[k] : instance.exports[k].value;
    }
    law[s] = ex;
  }
  const kit = law.particle_kit, bake = law.particle_bake, cloud = law.particle_cloud, morph = law.particle_morph, em = law.particle_emitter, knobs = law.particle_knobs, def = law.particle_defaults, rd = law.particle_readability;

  let checks = 0, bad = 0;
  const eq = (name, got, want) => {
    checks++;
    const ok = Math.abs(Number(got) - Number(want)) < 1e-12 || got === want;
    if (!ok) { bad++; console.log("MISMATCH " + name + ": got " + got + " want " + want); }
  };
  // kit: contract values as law
  eq("kit.k_sampling", kit.k_sampling(), 2);
  eq("kit.k_particle_size_e4", kit.k_particle_size_e4(), 68);
  eq("kit.size_world(68)", kit.size_world(68), 0.0068);
  eq("kit.k_cloud_hold_ms", kit.k_cloud_hold_ms(), 280);
  eq("kit.k_gather_ms", kit.k_gather_ms(), 1200);
  eq("kit.influence_world(8)", kit.influence_world(8), 0.08);
  // defaults: the owner-approved STARTING values (seed order: URL > saved > defaults > law)
  eq("defaults.d_particle_size_e4", def.d_particle_size_e4(), 23);
  eq("defaults.d_sampling", def.d_sampling(), 3);
  eq("defaults.d_cloud_hold_ms", def.d_cloud_hold_ms(), 1960);
  eq("defaults.d_gather_ms", def.d_gather_ms(), 1200);
  eq("defaults.d_cloud_e2", def.d_cloud_e2(), 105);
  eq("defaults.d_cloud_fill_e2", def.d_cloud_fill_e2(), 216);
  eq("defaults.d_cloud_drift_e5", def.d_cloud_drift_e5(), 28);
  eq("defaults.d_cloud_twist_e2", def.d_cloud_twist_e2(), 394);
  eq("defaults.d_cloud_arms", def.d_cloud_arms(), 7);
  eq("defaults.d_return_speed_e2", def.d_return_speed_e2(), 55);
  eq("defaults.d_velocity_influence_e2", def.d_velocity_influence_e2(), 42);
  eq("defaults.d_displace_strength_e2", def.d_displace_strength_e2(), 61);
  eq("defaults.d_displace_radius_e4", def.d_displace_radius_e4(), 2800);
  eq("defaults.d_font_size", def.d_font_size(), 149);
  eq("defaults.d_weight", def.d_weight(), 560);
  eq("defaults.d_letter_spacing_e4", def.d_letter_spacing_e4(), 4000);
  eq("defaults.d_slant", def.d_slant(), 0);
  eq("defaults.d_width_scale_e2", def.d_width_scale_e2(), 100);
  // readability: the letters' legibility envelope (measured, see the module header)
  eq("read.k_read_sampling_max", rd.k_read_sampling_max(), 1);
  eq("read.k_letter_grain_max_e4", rd.k_letter_grain_max_e4(), 1070);
  eq("read.k_read_k_e3", rd.k_read_k_e3(), 350);
  eq("read.k_read_hole_open_pct", rd.k_read_hole_open_pct(), 50);
  // knobs: the panel's row ranges read from this module (no literals in JS)
  eq("knobs.k_font_size_lo", knobs.k_knob_font_size_lo(), 24);
  eq("knobs.k_font_size_hi", knobs.k_knob_font_size_hi(), 150);
  eq("knobs.k_font_size_step", knobs.k_knob_font_size_step(), 1);
  eq("knobs.k_weight_lo", knobs.k_knob_weight_lo(), 300);
  eq("knobs.k_weight_hi", knobs.k_knob_weight_hi(), 800);
  eq("knobs.k_weight_step", knobs.k_knob_weight_step(), 10);
  eq("knobs.k_particle_size_lo_e4", knobs.k_knob_particle_size_lo_e4(), 5);
  eq("knobs.k_particle_size_hi_e4", knobs.k_knob_particle_size_hi_e4(), 200);
  eq("knobs.k_sampling_lo", knobs.k_knob_sampling_lo(), 1);
  eq("knobs.k_sampling_hi", knobs.k_knob_sampling_hi(), 4);
  eq("knobs.k_cloud_drift_hi_e5", knobs.k_knob_cloud_drift_hi_e5(), 50);
  eq("knobs.k_displace_radius_hi_e4", knobs.k_knob_displace_radius_hi_e4(), 4000);
  eq("knobs.k_displace_radius_step_e4", knobs.k_knob_displace_radius_step_e4(), 50);
  // bake: crush, ink, spacing, safe frame
  eq("bake.k_luma_crush", bake.k_luma_crush(), 90);
  eq("bake.crush(90)", bake.crush(90), false);
  eq("bake.crush(91)", bake.crush(91), true);
  eq("bake.luma(236,242,248)", Math.round(bake.luma(236, 242, 248)), 241);
  eq("bake.k_sampling", bake.k_sampling(), 2);
  eq("bake.k_canvas_long", bake.k_canvas_long(), 1920);
  eq("bake.pad_top_px(720)", bake.pad_top_px(720), 56);
  eq("bake.pad_top_px(1400)", bake.pad_top_px(1400), 72);
  eq("bake.pad_bottom_px(720)", bake.pad_bottom_px(720), 112);
  eq("bake.pad_bottom_px(1400)", bake.pad_bottom_px(1400), 200);
  eq("bake.clamp_e2(1,2,8)", bake.clamp_e2(1, 2, 8), 2);
  eq("bake.clamp_e2(9,2,8)", bake.clamp_e2(9, 2, 8), 8);
  // spacing_step: 756x413 viewport, sample 2200x1201, factor 22e-2 (law value)
  const step = bake.spacing_step(3.234, 1.769, 2200, 1201, 22);
  eq("bake.spacing_step", Math.round(step * 1e6), Math.round((Math.min(3.234 / 2200, 1.769 / 1201) * 0.22) * 1e6));
  // cloud / morph / emitter: clamp + easing law
  eq("cloud.clamp_e2(12,4,8)", cloud.clamp_e2(12, 4, 8), 8);
  eq("morph.smootherstep(0)", morph.smootherstep(0), 0);
  eq("morph.smootherstep(1)", morph.smootherstep(1), 1);
  eq("morph.lerp(1,3,0.5)", morph.lerp(1, 3, 0.5), 2);
  eq("emitter.clamp_e2(390,0,50)", em.clamp_e2(390, 0, 50), 50);
  console.log("law-gate: " + (checks - bad) + "/" + checks + " checks pass" + (bad ? " -- " + bad + " MISMATCH" : ""));
  const fnCount = SPECS.reduce((n, s) => n + Object.keys(law[s]).length, 0);
  console.log("law surface: " + fnCount + " fns across " + SPECS.length + " wasm modules");
  if (bad) process.exit(1);
})().catch((e) => { console.log("ERR", e.message); process.exit(1); });