import * as THREE from 'three';

/**
 * Patch-Style Programmatic Stylized Anime FX Engine
 *
 * Inspired by zero-dependency procedural WebGL/Canvas stylized FX architectures
 * (`patch-gg/pixelfx` & `patch-gg/small-magic`), combining frame-by-frame
 * hand-inked anime sprite-sheet baking with GPU-sliced billboards and 3D
 * shockwave/sonic-cone meshes.
 *
 * All core simulation math, curve evaluators, UV slicers, and preset tables are
 * pure and exported so they can be verified deterministically in `node:test`.
 */

export type PatchFxPresetId =
  | 'impact_star'
  | 'critical_cross_flash'
  | 'perfect_sever_kanji_ring'
  | 'rift_crescent'
  | 'cel_flame_tongue'
  | 'ember_spiral'
  | 'ash_vortex'
  | 'smoke_puff_cel'
  | 'glass_shatter'
  | 'crimson_shockwave'
  | 'wall_kick_ring'
  | 'skid_spark_fan'
  | 'sonic_mach_cone'
  | 'tile_debris_burst'
  | 'titan_lightning_bolt'
  | 'colossus_steam_ring'
  | 'aether_rune_circle'
  | 'blossom_swirl'
  | 'grapple_anchor_spark'
  | 'winch_gas_flash'
  | 'blade_glint_diamond'
  | 'wind_shear_streak'
  | 'ink_splatter_slash'
  | 'aura_halo_flare'
  | 'dash_afterimage_burst'
  | 'guard_hex_pulse'
  | 'footstep_dust_puff'
  | 'sky_beacon_flare';

export type PatchFxArchetype =
  | 'impact_starburst'
  | 'critical_cross'
  | 'sever_seal_ring'
  | 'rift_crescent'
  | 'cel_flame'
  | 'ember_spiral'
  | 'ash_vortex'
  | 'smoke_puff'
  | 'glass_shards'
  | 'crimson_wave'
  | 'wall_kick'
  | 'skid_sparks'
  | 'mach_cone'
  | 'tile_debris'
  | 'titan_lightning'
  | 'colossus_steam'
  | 'aether_rune'
  | 'blossom_swirl'
  | 'grapple_spark'
  | 'winch_flash'
  | 'blade_glint'
  | 'wind_shear'
  | 'ink_splatter'
  | 'aura_halo';

export type PatchFxGeometryMode = 'billboard' | 'oriented_ring' | 'aligned_streak';

export interface PatchFxPresetConfig {
  id: PatchFxPresetId;
  archetype: PatchFxArchetype;
  label: string;
  geometryMode: PatchFxGeometryMode;
  frames: number;
  durationMin: number;
  durationMax: number;
  burstCountMin: number;
  burstCountMax: number;
  scaleStartMin: number;
  scaleStartMax: number;
  scaleEndMultiplier: number;
  speedMin: number;
  speedMax: number;
  spreadAngleRad: number;
  gravity: number;
  drag: number;
  spinMin: number;
  spinMax: number;
  additive: boolean;
  primaryColor: number;
  secondaryColor: number;
  inkColor: number;
  overbright: number;
  fadeInFrac: number;
  fadeOutFrac: number;
  priority: number;
}

export interface PatchFxEmitOptions {
  direction?: THREE.Vector3;
  normal?: THREE.Vector3;
  scale?: number;
  count?: number;
  colorOverride?: number;
  speedMultiplier?: number;
  durationMultiplier?: number;
  spreadMultiplier?: number;
}

export interface PatchFxParticleMathState {
  active: boolean;
  age: number;
  duration: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  scaleStart: number;
  scaleEnd: number;
  rotation: number;
  spin: number;
  gravity: number;
  drag: number;
  fadeInFrac: number;
  fadeOutFrac: number;
  frames: number;
}

export interface PatchFxParticleSample {
  normalizedAge: number;
  frameIndex: number;
  scale: number;
  alpha: number;
  expired: boolean;
}

export interface PatchFxPoolAllocation {
  billboardSlots: number;
  ringSlots: number;
  maxBurstPerEmit: number;
  frameResolution: number;
}

export interface PatchFxUvSlice {
  uOffset: number;
  uScale: number;
  frameIndex: number;
}

/**
 * Master catalog of 28 stylized anime FX presets tuned for high-speed ODM
 * traversal, MAPPA-style blade impacts, and Sanctuary spell combat.
 */
export const PATCH_FX_CATALOG: Record<PatchFxPresetId, PatchFxPresetConfig> = {
  impact_star: {
    id: 'impact_star',
    archetype: 'impact_starburst',
    label: 'Anime Impact Starburst',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.22,
    durationMax: 0.34,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 1.5,
    scaleStartMax: 2.3,
    scaleEndMultiplier: 1.85,
    speedMin: 0.4,
    speedMax: 1.6,
    spreadAngleRad: 0.5,
    gravity: 0,
    drag: 3.5,
    spinMin: -1.8,
    spinMax: 1.8,
    additive: true,
    primaryColor: 0xfff5d6,
    secondaryColor: 0xff5a36,
    inkColor: 0x1a0b12,
    overbright: 1.55,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.52,
    priority: 10,
  },
  critical_cross_flash: {
    id: 'critical_cross_flash',
    archetype: 'critical_cross',
    label: 'Critical Cross Lens Flare',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.28,
    durationMax: 0.42,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 2.6,
    scaleStartMax: 3.8,
    scaleEndMultiplier: 1.6,
    speedMin: 0.1,
    speedMax: 0.5,
    spreadAngleRad: 0.25,
    gravity: 0,
    drag: 4.0,
    spinMin: -0.7,
    spinMax: 0.7,
    additive: true,
    primaryColor: 0xfffbe0,
    secondaryColor: 0xffb838,
    inkColor: 0x2b1208,
    overbright: 1.85,
    fadeInFrac: 0.06,
    fadeOutFrac: 0.48,
    priority: 10,
  },
  perfect_sever_kanji_ring: {
    id: 'perfect_sever_kanji_ring',
    archetype: 'sever_seal_ring',
    label: 'Perfect Rift Sever Seal Ring',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.45,
    durationMax: 0.62,
    burstCountMin: 1,
    burstCountMax: 1,
    scaleStartMin: 2.2,
    scaleStartMax: 2.9,
    scaleEndMultiplier: 2.35,
    speedMin: 0,
    speedMax: 0.2,
    spreadAngleRad: 0.15,
    gravity: 0,
    drag: 2.0,
    spinMin: 1.4,
    spinMax: 2.4,
    additive: true,
    primaryColor: 0xffd166,
    secondaryColor: 0xe63946,
    inkColor: 0x1a080d,
    overbright: 1.75,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.58,
    priority: 10,
  },
  rift_crescent: {
    id: 'rift_crescent',
    archetype: 'rift_crescent',
    label: 'Rift Crescent Smear Wave',
    geometryMode: 'aligned_streak',
    frames: 8,
    durationMin: 0.24,
    durationMax: 0.36,
    burstCountMin: 2,
    burstCountMax: 3,
    scaleStartMin: 2.1,
    scaleStartMax: 3.2,
    scaleEndMultiplier: 1.65,
    speedMin: 8.0,
    speedMax: 16.0,
    spreadAngleRad: 0.38,
    gravity: 0,
    drag: 3.8,
    spinMin: -0.35,
    spinMax: 0.35,
    additive: true,
    primaryColor: 0xfff0f3,
    secondaryColor: 0xe63946,
    inkColor: 0x12060c,
    overbright: 1.65,
    fadeInFrac: 0.06,
    fadeOutFrac: 0.55,
    priority: 9,
  },
  cel_flame_tongue: {
    id: 'cel_flame_tongue',
    archetype: 'cel_flame',
    label: 'Cel-Shaded Anime Flame Tongue',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.36,
    durationMax: 0.58,
    burstCountMin: 3,
    burstCountMax: 6,
    scaleStartMin: 0.9,
    scaleStartMax: 1.6,
    scaleEndMultiplier: 1.45,
    speedMin: 2.4,
    speedMax: 6.2,
    spreadAngleRad: 0.85,
    gravity: -5.5,
    drag: 2.2,
    spinMin: -1.4,
    spinMax: 1.4,
    additive: false,
    primaryColor: 0xfff3b0,
    secondaryColor: 0xf95738,
    inkColor: 0x260b14,
    overbright: 1.35,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.62,
    priority: 7,
  },
  ember_spiral: {
    id: 'ember_spiral',
    archetype: 'ember_spiral',
    label: 'Helical Ember Spark Spiral',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.45,
    durationMax: 0.78,
    burstCountMin: 4,
    burstCountMax: 8,
    scaleStartMin: 0.65,
    scaleStartMax: 1.25,
    scaleEndMultiplier: 0.45,
    speedMin: 4.5,
    speedMax: 11.5,
    spreadAngleRad: 1.2,
    gravity: 6.5,
    drag: 1.8,
    spinMin: -4.5,
    spinMax: 4.5,
    additive: true,
    primaryColor: 0xffe08a,
    secondaryColor: 0xff4d2e,
    inkColor: 0x240b0e,
    overbright: 1.5,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.6,
    priority: 6,
  },
  ash_vortex: {
    id: 'ash_vortex',
    archetype: 'ash_vortex',
    label: 'Umbral Ash Vortex Swirl',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.48,
    durationMax: 0.72,
    burstCountMin: 3,
    burstCountMax: 5,
    scaleStartMin: 1.4,
    scaleStartMax: 2.4,
    scaleEndMultiplier: 1.9,
    speedMin: 1.8,
    speedMax: 5.5,
    spreadAngleRad: 1.15,
    gravity: -2.2,
    drag: 2.6,
    spinMin: -3.2,
    spinMax: 3.2,
    additive: false,
    primaryColor: 0x4a3b5c,
    secondaryColor: 0xff6b57,
    inkColor: 0x100c18,
    overbright: 1.05,
    fadeInFrac: 0.12,
    fadeOutFrac: 0.65,
    priority: 6,
  },
  smoke_puff_cel: {
    id: 'smoke_puff_cel',
    archetype: 'smoke_puff',
    label: 'Ghibli Cel Smoke Cloud',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.45,
    durationMax: 0.75,
    burstCountMin: 3,
    burstCountMax: 6,
    scaleStartMin: 0.85,
    scaleStartMax: 1.55,
    scaleEndMultiplier: 2.1,
    speedMin: 1.4,
    speedMax: 4.2,
    spreadAngleRad: 1.35,
    gravity: -1.8,
    drag: 2.9,
    spinMin: -1.6,
    spinMax: 1.6,
    additive: false,
    primaryColor: 0xf4efe8,
    secondaryColor: 0xb9b8d4,
    inkColor: 0x2d2940,
    overbright: 1.0,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.6,
    priority: 5,
  },
  glass_shatter: {
    id: 'glass_shatter',
    archetype: 'glass_shards',
    label: 'Spatial Rift Crystal Shatter',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.42,
    durationMax: 0.68,
    burstCountMin: 4,
    burstCountMax: 7,
    scaleStartMin: 0.9,
    scaleStartMax: 1.75,
    scaleEndMultiplier: 1.15,
    speedMin: 6.5,
    speedMax: 15.0,
    spreadAngleRad: 1.4,
    gravity: 12.0,
    drag: 1.5,
    spinMin: -6.0,
    spinMax: 6.0,
    additive: true,
    primaryColor: 0xe8f9ff,
    secondaryColor: 0x72d6ff,
    inkColor: 0x162440,
    overbright: 1.45,
    fadeInFrac: 0.05,
    fadeOutFrac: 0.65,
    priority: 7,
  },
  crimson_shockwave: {
    id: 'crimson_shockwave',
    archetype: 'crimson_wave',
    label: 'Crimson Pressure Shockwave',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.32,
    durationMax: 0.48,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 1.6,
    scaleStartMax: 2.4,
    scaleEndMultiplier: 3.1,
    speedMin: 0.0,
    speedMax: 0.3,
    spreadAngleRad: 0.1,
    gravity: 0,
    drag: 1.5,
    spinMin: -1.1,
    spinMax: 1.1,
    additive: true,
    primaryColor: 0xffd6d9,
    secondaryColor: 0xd92638,
    inkColor: 0x22060d,
    overbright: 1.6,
    fadeInFrac: 0.06,
    fadeOutFrac: 0.55,
    priority: 8,
  },
  wall_kick_ring: {
    id: 'wall_kick_ring',
    archetype: 'wall_kick',
    label: 'Wall-Kick Impulse Ring',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.28,
    durationMax: 0.4,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 0.95,
    scaleStartMax: 1.45,
    scaleEndMultiplier: 2.65,
    speedMin: 0.5,
    speedMax: 1.8,
    spreadAngleRad: 0.25,
    gravity: 0,
    drag: 3.2,
    spinMin: -1.5,
    spinMax: 1.5,
    additive: true,
    primaryColor: 0xffffff,
    secondaryColor: 0x9be7ff,
    inkColor: 0x23334c,
    overbright: 1.4,
    fadeInFrac: 0.06,
    fadeOutFrac: 0.55,
    priority: 8,
  },
  skid_spark_fan: {
    id: 'skid_spark_fan',
    archetype: 'skid_sparks',
    label: 'High-Speed Stone Skid Sparks',
    geometryMode: 'aligned_streak',
    frames: 8,
    durationMin: 0.22,
    durationMax: 0.38,
    burstCountMin: 3,
    burstCountMax: 6,
    scaleStartMin: 0.75,
    scaleStartMax: 1.35,
    scaleEndMultiplier: 0.65,
    speedMin: 5.5,
    speedMax: 13.0,
    spreadAngleRad: 0.68,
    gravity: 14.0,
    drag: 1.8,
    spinMin: -0.6,
    spinMax: 0.6,
    additive: true,
    primaryColor: 0xfff8d4,
    secondaryColor: 0xff9f1c,
    inkColor: 0x331608,
    overbright: 1.65,
    fadeInFrac: 0.05,
    fadeOutFrac: 0.55,
    priority: 6,
  },
  sonic_mach_cone: {
    id: 'sonic_mach_cone',
    archetype: 'mach_cone',
    label: 'Mach Boost Sonic Vapor Cone',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.3,
    durationMax: 0.44,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 1.35,
    scaleStartMax: 1.95,
    scaleEndMultiplier: 2.9,
    speedMin: 1.2,
    speedMax: 3.2,
    spreadAngleRad: 0.12,
    gravity: 0,
    drag: 4.2,
    spinMin: 1.8,
    spinMax: 3.4,
    additive: true,
    primaryColor: 0xf0fbff,
    secondaryColor: 0x56cfe1,
    inkColor: 0x162b42,
    overbright: 1.55,
    fadeInFrac: 0.05,
    fadeOutFrac: 0.52,
    priority: 9,
  },
  tile_debris_burst: {
    id: 'tile_debris_burst',
    archetype: 'tile_debris',
    label: 'Rooftop Slate Debris Scatter',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.52,
    durationMax: 0.85,
    burstCountMin: 3,
    burstCountMax: 6,
    scaleStartMin: 0.65,
    scaleStartMax: 1.15,
    scaleEndMultiplier: 0.85,
    speedMin: 4.5,
    speedMax: 10.5,
    spreadAngleRad: 1.05,
    gravity: 19.5,
    drag: 0.8,
    spinMin: -7.5,
    spinMax: 7.5,
    additive: false,
    primaryColor: 0x62738c,
    secondaryColor: 0x394559,
    inkColor: 0x151924,
    overbright: 1.0,
    fadeInFrac: 0.04,
    fadeOutFrac: 0.72,
    priority: 4,
  },
  titan_lightning_bolt: {
    id: 'titan_lightning_bolt',
    archetype: 'titan_lightning',
    label: 'Colossus Awakening Lightning Arc',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.34,
    durationMax: 0.54,
    burstCountMin: 3,
    burstCountMax: 6,
    scaleStartMin: 2.8,
    scaleStartMax: 4.6,
    scaleEndMultiplier: 1.35,
    speedMin: 1.0,
    speedMax: 4.0,
    spreadAngleRad: 1.25,
    gravity: -2.0,
    drag: 2.5,
    spinMin: -0.9,
    spinMax: 0.9,
    additive: true,
    primaryColor: 0xfffce0,
    secondaryColor: 0xffc300,
    inkColor: 0x2a1b04,
    overbright: 1.9,
    fadeInFrac: 0.04,
    fadeOutFrac: 0.5,
    priority: 10,
  },
  colossus_steam_ring: {
    id: 'colossus_steam_ring',
    archetype: 'colossus_steam',
    label: 'Colossus Pressurized Steam Plume',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.65,
    durationMax: 1.05,
    burstCountMin: 5,
    burstCountMax: 9,
    scaleStartMin: 1.8,
    scaleStartMax: 3.1,
    scaleEndMultiplier: 2.45,
    speedMin: 4.0,
    speedMax: 9.5,
    spreadAngleRad: 1.45,
    gravity: -4.2,
    drag: 2.1,
    spinMin: -1.4,
    spinMax: 1.4,
    additive: false,
    primaryColor: 0xfff9f2,
    secondaryColor: 0xc2c5e8,
    inkColor: 0x2d2942,
    overbright: 1.1,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.58,
    priority: 8,
  },
  aether_rune_circle: {
    id: 'aether_rune_circle',
    archetype: 'aether_rune',
    label: 'Sanctuary Aether Rune Seal',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.55,
    durationMax: 0.85,
    burstCountMin: 1,
    burstCountMax: 1,
    scaleStartMin: 2.0,
    scaleStartMax: 3.0,
    scaleEndMultiplier: 1.65,
    speedMin: 0,
    speedMax: 0.15,
    spreadAngleRad: 0.08,
    gravity: 0,
    drag: 1.5,
    spinMin: 1.1,
    spinMax: 1.8,
    additive: true,
    primaryColor: 0xd9f7ff,
    secondaryColor: 0x4cc9f0,
    inkColor: 0x10243d,
    overbright: 1.65,
    fadeInFrac: 0.12,
    fadeOutFrac: 0.62,
    priority: 8,
  },
  blossom_swirl: {
    id: 'blossom_swirl',
    archetype: 'blossom_swirl',
    label: 'Sanctuary Sakura Petal Burst',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.75,
    durationMax: 1.25,
    burstCountMin: 4,
    burstCountMax: 8,
    scaleStartMin: 0.85,
    scaleStartMax: 1.45,
    scaleEndMultiplier: 1.25,
    speedMin: 2.2,
    speedMax: 6.4,
    spreadAngleRad: 1.45,
    gravity: 1.6,
    drag: 1.9,
    spinMin: -3.2,
    spinMax: 3.2,
    additive: false,
    primaryColor: 0xffd7e5,
    secondaryColor: 0xff8fb8,
    inkColor: 0x4a1d32,
    overbright: 1.12,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.68,
    priority: 5,
  },
  grapple_anchor_spark: {
    id: 'grapple_anchor_spark',
    archetype: 'grapple_spark',
    label: 'ODM Steel Anchor Hook Bite',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.2,
    durationMax: 0.34,
    burstCountMin: 2,
    burstCountMax: 4,
    scaleStartMin: 0.95,
    scaleStartMax: 1.65,
    scaleEndMultiplier: 1.4,
    speedMin: 3.5,
    speedMax: 9.0,
    spreadAngleRad: 0.95,
    gravity: 9.0,
    drag: 2.4,
    spinMin: -3.0,
    spinMax: 3.0,
    additive: true,
    primaryColor: 0xfff8dc,
    secondaryColor: 0xffae42,
    inkColor: 0x261409,
    overbright: 1.7,
    fadeInFrac: 0.05,
    fadeOutFrac: 0.5,
    priority: 8,
  },
  winch_gas_flash: {
    id: 'winch_gas_flash',
    archetype: 'winch_flash',
    label: 'ODM Compressed Gas Jet Puff',
    geometryMode: 'aligned_streak',
    frames: 8,
    durationMin: 0.22,
    durationMax: 0.35,
    burstCountMin: 2,
    burstCountMax: 4,
    scaleStartMin: 0.8,
    scaleStartMax: 1.35,
    scaleEndMultiplier: 1.9,
    speedMin: 4.0,
    speedMax: 9.5,
    spreadAngleRad: 0.52,
    gravity: -1.5,
    drag: 3.4,
    spinMin: -1.0,
    spinMax: 1.0,
    additive: true,
    primaryColor: 0xf4fcff,
    secondaryColor: 0x90e0ef,
    inkColor: 0x1b2d42,
    overbright: 1.35,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.55,
    priority: 6,
  },
  blade_glint_diamond: {
    id: 'blade_glint_diamond',
    archetype: 'blade_glint',
    label: 'Katana Steel Glint Diamond',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.2,
    durationMax: 0.3,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 0.85,
    scaleStartMax: 1.45,
    scaleEndMultiplier: 1.25,
    speedMin: 0.2,
    speedMax: 1.2,
    spreadAngleRad: 0.4,
    gravity: 0,
    drag: 4.0,
    spinMin: -0.4,
    spinMax: 0.4,
    additive: true,
    primaryColor: 0xffffff,
    secondaryColor: 0x99e2ff,
    inkColor: 0x16243d,
    overbright: 1.8,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.48,
    priority: 7,
  },
  wind_shear_streak: {
    id: 'wind_shear_streak',
    archetype: 'wind_shear',
    label: 'High-Speed Wind Shear Arc',
    geometryMode: 'aligned_streak',
    frames: 8,
    durationMin: 0.22,
    durationMax: 0.34,
    burstCountMin: 2,
    burstCountMax: 4,
    scaleStartMin: 1.2,
    scaleStartMax: 2.1,
    scaleEndMultiplier: 1.5,
    speedMin: 8.0,
    speedMax: 18.0,
    spreadAngleRad: 0.35,
    gravity: 0,
    drag: 2.5,
    spinMin: -0.3,
    spinMax: 0.3,
    additive: true,
    primaryColor: 0xf2fbff,
    secondaryColor: 0xa2d2ff,
    inkColor: 0x1a2840,
    overbright: 1.35,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.55,
    priority: 5,
  },
  ink_splatter_slash: {
    id: 'ink_splatter_slash',
    archetype: 'ink_splatter',
    label: 'Sumi-e Ink Impact Splatter',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.28,
    durationMax: 0.44,
    burstCountMin: 2,
    burstCountMax: 4,
    scaleStartMin: 1.4,
    scaleStartMax: 2.2,
    scaleEndMultiplier: 1.5,
    speedMin: 3.0,
    speedMax: 8.5,
    spreadAngleRad: 0.8,
    gravity: 6.0,
    drag: 3.1,
    spinMin: -2.4,
    spinMax: 2.4,
    additive: false,
    primaryColor: 0x181322,
    secondaryColor: 0xd92638,
    inkColor: 0x09070f,
    overbright: 1.0,
    fadeInFrac: 0.05,
    fadeOutFrac: 0.6,
    priority: 8,
  },
  aura_halo_flare: {
    id: 'aura_halo_flare',
    archetype: 'aura_halo',
    label: 'Aether Ki Aura Halo Flare',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.36,
    durationMax: 0.54,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 1.2,
    scaleStartMax: 1.9,
    scaleEndMultiplier: 2.4,
    speedMin: 0.3,
    speedMax: 1.2,
    spreadAngleRad: 0.25,
    gravity: -1.5,
    drag: 2.5,
    spinMin: -1.6,
    spinMax: 1.6,
    additive: true,
    primaryColor: 0xffe49e,
    secondaryColor: 0xf77f00,
    inkColor: 0x261106,
    overbright: 1.65,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.54,
    priority: 8,
  },
  dash_afterimage_burst: {
    id: 'dash_afterimage_burst',
    archetype: 'ash_vortex',
    label: 'Ash Blink Afterimage Burst',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.32,
    durationMax: 0.48,
    burstCountMin: 3,
    burstCountMax: 5,
    scaleStartMin: 1.3,
    scaleStartMax: 2.1,
    scaleEndMultiplier: 1.75,
    speedMin: 2.5,
    speedMax: 6.5,
    spreadAngleRad: 0.9,
    gravity: -1.0,
    drag: 3.0,
    spinMin: -2.2,
    spinMax: 2.2,
    additive: true,
    primaryColor: 0xffd1d9,
    secondaryColor: 0xc9184a,
    inkColor: 0x160714,
    overbright: 1.45,
    fadeInFrac: 0.06,
    fadeOutFrac: 0.58,
    priority: 8,
  },
  guard_hex_pulse: {
    id: 'guard_hex_pulse',
    archetype: 'aether_rune',
    label: 'Sanctuary Ward Hex Pulse',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.34,
    durationMax: 0.5,
    burstCountMin: 1,
    burstCountMax: 1,
    scaleStartMin: 1.5,
    scaleStartMax: 2.1,
    scaleEndMultiplier: 1.9,
    speedMin: 0,
    speedMax: 0.2,
    spreadAngleRad: 0.1,
    gravity: 0,
    drag: 2.0,
    spinMin: -1.2,
    spinMax: 1.2,
    additive: true,
    primaryColor: 0xc7f9cc,
    secondaryColor: 0x38b000,
    inkColor: 0x0b2612,
    overbright: 1.55,
    fadeInFrac: 0.08,
    fadeOutFrac: 0.55,
    priority: 7,
  },
  footstep_dust_puff: {
    id: 'footstep_dust_puff',
    archetype: 'smoke_puff',
    label: 'Diegetic Footstep Dust Puff',
    geometryMode: 'billboard',
    frames: 8,
    durationMin: 0.28,
    durationMax: 0.44,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 0.42,
    scaleStartMax: 0.72,
    scaleEndMultiplier: 1.95,
    speedMin: 0.8,
    speedMax: 2.2,
    spreadAngleRad: 1.2,
    gravity: -0.9,
    drag: 3.4,
    spinMin: -1.4,
    spinMax: 1.4,
    additive: false,
    primaryColor: 0xebe3d5,
    secondaryColor: 0xb8ad9e,
    inkColor: 0x3b352d,
    overbright: 1.0,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.58,
    priority: 3,
  },
  sky_beacon_flare: {
    id: 'sky_beacon_flare',
    archetype: 'aura_halo',
    label: 'Sanctuary Sky Beacon Pulse',
    geometryMode: 'oriented_ring',
    frames: 8,
    durationMin: 0.52,
    durationMax: 0.78,
    burstCountMin: 1,
    burstCountMax: 2,
    scaleStartMin: 2.2,
    scaleStartMax: 3.4,
    scaleEndMultiplier: 2.6,
    speedMin: 0.2,
    speedMax: 0.9,
    spreadAngleRad: 0.18,
    gravity: -1.2,
    drag: 1.8,
    spinMin: 0.8,
    spinMax: 1.6,
    additive: true,
    primaryColor: 0xd8f3ff,
    secondaryColor: 0x48bfe3,
    inkColor: 0x102038,
    overbright: 1.75,
    fadeInFrac: 0.12,
    fadeOutFrac: 0.6,
    priority: 7,
  },
};

export const ALL_PATCH_FX_PRESET_IDS: PatchFxPresetId[] = Object.keys(
  PATCH_FX_CATALOG,
) as PatchFxPresetId[];

/**
 * Pure pool sizing formula that adapts cleanly to software WebGL vs GPU hardware
 * without ever dropping below functional combat visual clarity.
 */
export function computeFxPoolAllocation(isSoftwareGl: boolean): PatchFxPoolAllocation {
  if (isSoftwareGl) {
    return {
      billboardSlots: 48,
      ringSlots: 16,
      maxBurstPerEmit: 3,
      frameResolution: 96,
    };
  }
  return {
    billboardSlots: 112,
    ringSlots: 36,
    maxBurstPerEmit: 8,
    frameResolution: 128,
  };
}

/**
 * Pure UV frame slicer for horizontal sprite strips.
 */
export function computeSpriteFrameUv(
  normalizedAge: number,
  totalFrames: number,
): PatchFxUvSlice {
  const safeFrames = Math.max(1, Math.floor(totalFrames));
  const clamped = Math.min(0.9999, Math.max(0, normalizedAge));
  const frameIndex = Math.min(safeFrames - 1, Math.floor(clamped * safeFrames));
  const uScale = 1 / safeFrames;
  return {
    uOffset: frameIndex * uScale,
    uScale,
    frameIndex,
  };
}

/**
 * Smooth stylized anime curve evaluator:
 * - 'punch_out': rapid initial expansion with deceleration (explosions, slash arcs)
 * - 'bell_flash': crisp rise and fall (flashes, glints)
 * - 'ease_grow': steady billowing growth (smoke, steam)
 */
export function sampleFxCurve(
  t: number,
  mode: 'punch_out' | 'bell_flash' | 'ease_grow',
): number {
  const c = Math.min(1, Math.max(0, t));
  if (mode === 'punch_out') {
    return 1 - Math.pow(1 - c, 3.0);
  }
  if (mode === 'bell_flash') {
    return Math.sin(c * Math.PI);
  }
  return c * c * (3 - 2 * c);
}

/**
 * Pure deterministic particle integrator for one simulation step.
 * Mutates `state` in-place (zero GC) and returns derived rendering metrics.
 */
export function stepFxParticleMath(
  state: PatchFxParticleMathState,
  dt: number,
): PatchFxParticleSample {
  if (!state.active || state.duration <= 0) {
    return {
      normalizedAge: 1,
      frameIndex: Math.max(0, state.frames - 1),
      scale: 0,
      alpha: 0,
      expired: true,
    };
  }

  const safeDt = Math.min(0.05, Math.max(0, dt));
  state.age += safeDt;
  if (state.age >= state.duration) {
    state.active = false;
    return {
      normalizedAge: 1,
      frameIndex: Math.max(0, state.frames - 1),
      scale: state.scaleEnd,
      alpha: 0,
      expired: true,
    };
  }

  // Velocity integration with exponential air drag and gravity
  const dragFactor = Math.exp(-Math.max(0, state.drag) * safeDt);
  state.vx *= dragFactor;
  state.vy = state.vy * dragFactor - state.gravity * safeDt;
  state.vz *= dragFactor;

  state.px += state.vx * safeDt;
  state.py += state.vy * safeDt;
  state.pz += state.vz * safeDt;
  state.rotation += state.spin * safeDt;

  const u = Math.min(1, Math.max(0, state.age / state.duration));
  const scaleEase = sampleFxCurve(u, 'punch_out');
  const scale = state.scaleStart + (state.scaleEnd - state.scaleStart) * scaleEase;

  let alpha = 1;
  if (state.fadeInFrac > 0 && u < state.fadeInFrac) {
    alpha = u / state.fadeInFrac;
  } else if (state.fadeOutFrac < 1 && u > state.fadeOutFrac) {
    alpha = 1 - (u - state.fadeOutFrac) / Math.max(0.001, 1 - state.fadeOutFrac);
  }
  alpha = Math.min(1, Math.max(0, alpha));

  const slice = computeSpriteFrameUv(u, state.frames);
  return {
    normalizedAge: u,
    frameIndex: slice.frameIndex,
    scale,
    alpha,
    expired: false,
  };
}

/**
 * Deterministic PRNG (Mulberry32) used during procedural sprite-sheet baking so
 * every generated cel-shaded frame is crisp, artistic, and reproducible.
 */
function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgba(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

// ---------------------------------------------------------------------------
// PROCEDURAL ANIME SPRITE-SHEET PAINTERS (24 DISTINCT ARCHETYPES)
// ---------------------------------------------------------------------------

interface FrameDrawContext {
  ctx: CanvasRenderingContext2D;
  cx: number;
  cy: number;
  r: number;
  t: number; // 0..1 across animation frames
  frame: number;
  frames: number;
  primary: number;
  secondary: number;
  ink: number;
  rng: () => number;
}

function drawImpactStarburstFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink, rng } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.85);
  const spikes = 12;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.45);

  // Outer inked comic burst silhouette
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const jitter = 0.78 + rng() * 0.42;
    const rad = isOuter
      ? r * (0.48 + grow * 0.5) * jitter
      : r * (0.18 + grow * 0.16) * (0.85 + rng() * 0.3);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = hexToRgba(secondary, 0.92 * fade);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.045);
  ctx.strokeStyle = hexToRgba(ink, 0.88 * fade);
  ctx.stroke();

  // Inner hot core star
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + 0.1;
    const isOuter = i % 2 === 0;
    const rad = isOuter
      ? r * (0.34 + grow * 0.36) * (0.85 + rng() * 0.25)
      : r * (0.1 + grow * 0.08);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = hexToRgba(primary, fade);
  ctx.fill();

  // Expanding thin anime impact ring
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.28 + grow * 0.65), 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1, r * 0.06 * (1 - t * 0.8));
  ctx.strokeStyle = hexToRgba(primary, 0.85 * fade);
  ctx.stroke();

  // Flying ink flicks
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.4;
    const d0 = r * (0.38 + grow * 0.42);
    const d1 = d0 + r * 0.18 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
    ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1);
    ctx.lineWidth = Math.max(1.2, r * 0.032 * (1 - t * 0.6));
    ctx.strokeStyle = hexToRgba(primary, 0.9 * fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCriticalCrossFlashFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const bell = sampleFxCurve(t, 'bell_flash');
  const grow = sampleFxCurve(t, 'punch_out');

  ctx.save();
  ctx.translate(cx, cy);

  // Soft radiant halo
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * (0.55 + grow * 0.4));
  grad.addColorStop(0, hexToRgba(primary, 0.95 * bell));
  grad.addColorStop(0.35, hexToRgba(secondary, 0.62 * bell));
  grad.addColorStop(1, hexToRgba(secondary, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Razor-sharp 4-point primary cross
  const drawNeedle = (angle: number, len: number, width: number, col: number, alpha: number) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -width, len, 0);
    ctx.quadraticCurveTo(0, width, -len, 0);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(col, alpha);
    ctx.fill();
    ctx.restore();
  };

  const mainLen = r * (0.45 + grow * 0.53);
  const mainWidth = r * (0.11 * (1 - t * 0.55));
  drawNeedle(0, mainLen, mainWidth, secondary, 0.9 * bell);
  drawNeedle(Math.PI * 0.5, mainLen * 0.92, mainWidth, secondary, 0.9 * bell);
  drawNeedle(0, mainLen * 0.86, mainWidth * 0.52, primary, bell);
  drawNeedle(Math.PI * 0.5, mainLen * 0.8, mainWidth * 0.52, primary, bell);

  // Diagonal minor flare spikes
  const diagLen = r * (0.28 + grow * 0.36);
  drawNeedle(Math.PI * 0.25, diagLen, mainWidth * 0.4, primary, 0.8 * bell);
  drawNeedle(Math.PI * 0.75, diagLen, mainWidth * 0.4, primary, 0.8 * bell);

  // Crisp hollow shock ring
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.18 + grow * 0.72), 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, r * 0.05 * (1 - t));
  ctx.strokeStyle = hexToRgba(primary, 0.88 * (1 - t));
  ctx.stroke();

  ctx.restore();
}

function drawPerfectSeverRingFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 2.0);
  const ringR = r * (0.34 + grow * 0.56);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.6);

  // Double concentric Sanctuary compass seal
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, r * 0.075 * (1 - t * 0.45));
  ctx.strokeStyle = hexToRgba(secondary, 0.9 * fade);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.84, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, r * 0.032 * (1 - t * 0.3));
  ctx.strokeStyle = hexToRgba(primary, 0.95 * fade);
  ctx.stroke();

  // 12 radial seal ticks + 4 diamond cardinal nodes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const inner = ringR * (i % 3 === 0 ? 0.68 : 0.77);
    const outer = ringR * (i % 3 === 0 ? 1.08 : 0.96);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.lineWidth = i % 3 === 0 ? Math.max(2, r * 0.04) : Math.max(1, r * 0.02);
    ctx.strokeStyle = hexToRgba(primary, 0.92 * fade);
    ctx.stroke();
  }

  // Diagonal katana sever slash bisecting the ring
  ctx.rotate(-0.42);
  ctx.beginPath();
  ctx.moveTo(-r * 0.96, 0);
  ctx.quadraticCurveTo(0, -r * 0.09 * (1 - t * 0.7), r * 0.96, 0);
  ctx.quadraticCurveTo(0, r * 0.09 * (1 - t * 0.7), -r * 0.96, 0);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(primary, fade);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = hexToRgba(ink, 0.75 * fade);
  ctx.stroke();

  ctx.restore();
}

function drawRiftCrescentWaveFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.9);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.22 + t * 0.35);

  const outerR = r * (0.45 + grow * 0.48);
  const startA = -Math.PI * 0.68 + t * 0.22;
  const endA = Math.PI * 0.68 - t * 0.15;

  // Outer crimson-ink smear arc
  ctx.beginPath();
  ctx.arc(0, 0, outerR, startA, endA, false);
  ctx.arc(-outerR * 0.24, 0, outerR * 0.84, endA, startA, true);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(secondary, 0.92 * fade);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.04);
  ctx.strokeStyle = hexToRgba(ink, 0.85 * fade);
  ctx.stroke();

  // White-hot leading razor edge
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.97, startA + 0.14, endA - 0.14, false);
  ctx.arc(-outerR * 0.12, 0, outerR * 0.91, endA - 0.14, startA + 0.14, true);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(primary, fade);
  ctx.fill();

  // Trailing motion notches
  for (let i = 0; i < 5; i++) {
    const a = startA + ((endA - startA) * (i + 0.5)) / 5;
    const x0 = Math.cos(a) * outerR * 0.68;
    const y0 = Math.sin(a) * outerR * 0.68;
    const x1 = x0 - outerR * 0.28;
    const y1 = y0;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = Math.max(1.2, r * 0.028 * (1 - t * 0.5));
    ctx.strokeStyle = hexToRgba(primary, 0.78 * fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCelFlameTongueFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const fade = 1 - Math.pow(t, 2.2);
  const rise = t * r * 0.25;
  const wobble = Math.sin(t * Math.PI * 2.5) * r * 0.12;

  ctx.save();
  ctx.translate(cx, cy - rise);

  // Outer vermilion cel-shaded flame silhouette
  const drawFlameShape = (scaleX: number, scaleY: number, fillHex: number, strokeHex?: number) => {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.52 * scaleY);
    ctx.bezierCurveTo(
      -r * 0.58 * scaleX,
      r * 0.25 * scaleY,
      -r * 0.45 * scaleX + wobble,
      -r * 0.35 * scaleY,
      wobble * 0.7,
      -r * (0.78 - t * 0.18) * scaleY,
    );
    ctx.bezierCurveTo(
      r * 0.42 * scaleX + wobble,
      -r * 0.28 * scaleY,
      r * 0.56 * scaleX,
      r * 0.28 * scaleY,
      0,
      r * 0.52 * scaleY,
    );
    ctx.closePath();
    ctx.fillStyle = hexToRgba(fillHex, fade);
    ctx.fill();
    if (strokeHex !== undefined) {
      ctx.lineWidth = Math.max(1.4, r * 0.045);
      ctx.strokeStyle = hexToRgba(strokeHex, 0.85 * fade);
      ctx.stroke();
    }
  };

  const shrink = 1 - t * 0.42;
  drawFlameShape(shrink * 1.0, shrink * 1.0, secondary, ink);
  drawFlameShape(shrink * 0.62, shrink * 0.68, primary);

  // Detached rising spark droplet at upper frames
  if (t > 0.25) {
    ctx.beginPath();
    ctx.arc(wobble * 1.1, -r * (0.55 + t * 0.28), r * 0.1 * (1 - t * 0.7), 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(primary, 0.9 * fade);
    ctx.fill();
  }
  ctx.restore();
}

function drawEmberSpiralFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, rng } = f;
  const fade = 1 - Math.pow(t, 1.8);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 2.4);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.35;
    const dist = r * (0.14 + t * 0.74) * (0.75 + rng() * 0.3);
    const tailA = a - 0.55;
    const tailDist = Math.max(0, dist - r * 0.28);
    ctx.beginPath();
    ctx.moveTo(Math.cos(tailA) * tailDist, Math.sin(tailA) * tailDist);
    ctx.quadraticCurveTo(
      Math.cos(a - 0.25) * (dist * 0.92),
      Math.sin(a - 0.25) * (dist * 0.92),
      Math.cos(a) * dist,
      Math.sin(a) * dist,
    );
    ctx.lineWidth = Math.max(1.5, r * 0.065 * (1 - t * 0.5));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(secondary, 0.85 * fade);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r * 0.065 * (1 - t * 0.45), 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(primary, fade);
    ctx.fill();
  }
  ctx.restore();
}

function drawAshVortexFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 2.0);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 1.9);

  for (let arm = 0; arm < 3; arm++) {
    ctx.save();
    ctx.rotate((arm / 3) * Math.PI * 2);
    ctx.beginPath();
    const rad = r * (0.28 + grow * 0.58);
    ctx.arc(0, 0, rad, 0, Math.PI * 0.95);
    ctx.lineWidth = Math.max(2, r * (0.18 * (1 - t * 0.65)));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(ink, 0.88 * fade);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.2, r * (0.11 * (1 - t * 0.65)));
    ctx.strokeStyle = hexToRgba(primary, 0.92 * fade);
    ctx.stroke();

    // Glowing ember trim along vortex ridge
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.04, 0.15, Math.PI * 0.65);
    ctx.lineWidth = Math.max(1, r * 0.035 * (1 - t * 0.5));
    ctx.strokeStyle = hexToRgba(secondary, 0.9 * fade);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSmokePuffCelFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const grow = sampleFxCurve(t, 'ease_grow');
  const fade = 1 - Math.pow(t, 2.1);

  ctx.save();
  ctx.translate(cx, cy);

  const lobes = 5;
  const spread = r * (0.14 + grow * 0.34);
  const lobeR = r * (0.34 + grow * 0.18) * (1 - t * 0.25);

  // Ink outer silhouette
  ctx.fillStyle = hexToRgba(ink, 0.72 * fade);
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * spread, Math.sin(a) * spread, lobeR + r * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cool periwinkle shadow base
  ctx.fillStyle = hexToRgba(secondary, 0.92 * fade);
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * spread, Math.sin(a) * spread, lobeR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright sunlit top cel highlight lobes
  ctx.fillStyle = hexToRgba(primary, 0.95 * fade);
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * spread * 0.85 - r * 0.05,
      Math.sin(a) * spread * 0.85 - r * 0.08,
      lobeR * 0.78,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Hollow dissipation hole in final 3 frames
  if (t > 0.5) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(0, 0, r * (t - 0.45) * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlassShatterFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink, rng } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 2.0);

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
    const dist = r * (0.1 + grow * 0.72) * (0.7 + rng() * 0.38);
    const sz = r * (0.14 + rng() * 0.14) * (1 - t * 0.35);
    ctx.save();
    ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
    ctx.rotate(a + t * (2.5 + i * 0.6));

    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.4, -sz * 0.65);
    ctx.lineTo(-sz * 0.9, sz * 0.25);
    ctx.lineTo(sz * 0.15, sz * 0.6);
    ctx.closePath();

    ctx.fillStyle = hexToRgba(i % 2 === 0 ? primary : secondary, 0.9 * fade);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = hexToRgba(ink, 0.8 * fade);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCrimsonShockwaveFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.9);
  const ringR = r * (0.22 + grow * 0.72);
  const teeth = 24;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer jagged anime pressure wave
  ctx.beginPath();
  for (let i = 0; i <= teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const jagged = i % 2 === 0 ? 1.07 : 0.93;
    const px = Math.cos(a) * ringR * jagged;
    const py = Math.sin(a) * ringR * jagged;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineWidth = Math.max(2, r * 0.15 * (1 - t * 0.65));
  ctx.strokeStyle = hexToRgba(secondary, 0.9 * fade);
  ctx.stroke();

  // Inner bright core rim
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.94, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, r * 0.055 * (1 - t * 0.55));
  ctx.strokeStyle = hexToRgba(primary, fade);
  ctx.stroke();

  // Outer dark ink accent ring
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 1.09, 0, Math.PI * 2);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = hexToRgba(ink, 0.65 * fade);
  ctx.stroke();
  ctx.restore();
}

function drawWallKickRingFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.9);
  const ringR = r * (0.24 + grow * 0.7);

  ctx.save();
  ctx.translate(cx, cy);

  // Double stylized air-kick rings
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, r * 0.11 * (1 - t * 0.7));
  ctx.strokeStyle = hexToRgba(secondary, 0.9 * fade);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.74, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, r * 0.045 * (1 - t * 0.6));
  ctx.strokeStyle = hexToRgba(primary, 0.95 * fade);
  ctx.stroke();

  // 8 directional radial kick bursts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * ringR * 0.62, Math.sin(a) * ringR * 0.62);
    ctx.lineTo(Math.cos(a) * ringR * 1.12, Math.sin(a) * ringR * 1.12);
    ctx.lineWidth = Math.max(1.2, r * 0.04 * (1 - t * 0.65));
    ctx.strokeStyle = hexToRgba(primary, 0.85 * fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSkidSparkFanFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, rng } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.75);

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 7; i++) {
    const spread = ((i - 3) / 3.5) * 0.75 + (rng() - 0.5) * 0.18;
    const d0 = r * (0.08 + grow * 0.42);
    const d1 = d0 + r * (0.35 + rng() * 0.22) * (1 - t * 0.35);
    ctx.beginPath();
    ctx.moveTo(Math.cos(spread) * d0 - r * 0.3, Math.sin(spread) * d0);
    ctx.lineTo(Math.cos(spread) * d1 - r * 0.3, Math.sin(spread) * d1);
    ctx.lineWidth = Math.max(1.5, r * 0.055 * (1 - t * 0.45));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(secondary, 0.9 * fade);
    ctx.stroke();

    ctx.lineWidth = Math.max(1, r * 0.025 * (1 - t * 0.45));
    ctx.strokeStyle = hexToRgba(primary, fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSonicMachConeFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.85);

  ctx.save();
  ctx.translate(cx, cy);

  // Triple concentric Mach vapor rings
  const scales = [1.0, 0.78, 0.56];
  scales.forEach((s, idx) => {
    const rad = r * (0.2 + grow * 0.74) * s;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.4, r * (0.095 - idx * 0.022) * (1 - t * 0.6));
    ctx.strokeStyle = hexToRgba(idx === 0 ? primary : secondary, (0.95 - idx * 0.16) * fade);
    ctx.stroke();
  });

  // 16 high-speed manga radial streaks
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + t * 0.5;
    const r0 = r * (0.32 + grow * 0.36);
    const r1 = r * (0.48 + grow * 0.5);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineWidth = Math.max(1, r * 0.028 * (1 - t * 0.5));
    ctx.strokeStyle = hexToRgba(primary, 0.85 * fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTileDebrisBurstFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink, rng } = f;
  const fade = 1 - Math.pow(t, 2.3);

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const d = r * (0.16 + t * 0.62) * (0.75 + rng() * 0.35);
    const w = r * (0.16 + rng() * 0.08);
    const h = w * 0.62;
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d + t * t * r * 0.22);
    ctx.rotate(a + t * (4 + i));
    ctx.fillStyle = hexToRgba(i % 2 === 0 ? primary : secondary, fade);
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(ink, 0.85 * fade);
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }
  ctx.restore();
}

function drawTitanLightningFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, rng } = f;
  const fade = 1 - Math.pow(t, 1.7);

  ctx.save();
  ctx.translate(cx, cy);

  const drawBolt = (startX: number, startY: number, endX: number, endY: number, width: number) => {
    const segments = 6;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    for (let s = 1; s < segments; s++) {
      const k = s / segments;
      const jitter = (rng() - 0.5) * r * 0.32;
      const bx = startX + (endX - startX) * k + jitter;
      const by = startY + (endY - startY) * k + (rng() - 0.5) * r * 0.14;
      ctx.lineTo(bx, by);
    }
    ctx.lineTo(endX, endY);

    ctx.lineWidth = width * 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = hexToRgba(secondary, 0.72 * fade);
    ctx.stroke();

    ctx.lineWidth = width;
    ctx.strokeStyle = hexToRgba(primary, fade);
    ctx.stroke();
  };

  // Main dramatic vertical bolt + two branching forks
  drawBolt(0, -r * 0.92, (rng() - 0.5) * r * 0.25, r * 0.92, Math.max(2, r * 0.065 * (1 - t * 0.45)));
  drawBolt(0, -r * 0.25, -r * 0.65, r * 0.55, Math.max(1.2, r * 0.036 * (1 - t * 0.5)));
  drawBolt(0, -r * 0.1, r * 0.68, r * 0.48, Math.max(1.2, r * 0.036 * (1 - t * 0.5)));
  ctx.restore();
}

function drawColossusSteamFrame(f: FrameDrawContext): void {
  drawSmokePuffCelFrame({
    ...f,
    t: Math.min(0.95, f.t * 0.92),
  });
}

function drawAetherRuneCircleFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 2.0);
  const outerR = r * (0.35 + grow * 0.56);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.85);

  // Outer & inner magic circles
  ctx.strokeStyle = hexToRgba(secondary, 0.88 * fade);
  ctx.lineWidth = Math.max(1.8, r * 0.048);
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(primary, 0.95 * fade);
  ctx.lineWidth = Math.max(1.2, r * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Inscribed Sanctuary hexagram (two interlocked triangles)
  for (let tri = 0; tri < 2; tri++) {
    ctx.beginPath();
    for (let v = 0; v < 3; v++) {
      const a = (v / 3) * Math.PI * 2 + (tri * Math.PI) / 3;
      const px = Math.cos(a) * outerR * 0.8;
      const py = Math.sin(a) * outerR * 0.8;
      if (v === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = hexToRgba(tri === 0 ? primary : secondary, 0.85 * fade);
    ctx.stroke();
  }

  // 6 glowing vertex nodes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * outerR * 0.91, Math.sin(a) * outerR * 0.91, r * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(primary, fade);
    ctx.fill();
  }
  ctx.restore();
}

function drawBlossomSwirlFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, ink } = f;
  const fade = 1 - Math.pow(t, 2.2);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 1.4);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 0.8;
    const dist = r * (0.14 + t * 0.64);
    const px = Math.cos(a) * dist;
    const py = Math.sin(a) * dist;
    const sz = r * (0.14 + (i % 2) * 0.05) * (1 - t * 0.25);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + t * 3.0);
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.bezierCurveTo(sz * 0.85, -sz * 0.4, sz * 0.65, sz * 0.8, 0, sz);
    ctx.bezierCurveTo(-sz * 0.65, sz * 0.8, -sz * 0.85, -sz * 0.4, 0, -sz);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(i % 2 === 0 ? primary : secondary, 0.95 * fade);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = hexToRgba(ink, 0.45 * fade);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawGrappleAnchorSparkFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, rng } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.7);

  ctx.save();
  ctx.translate(cx, cy);

  // Hot metal bite core
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24 * (1 - t * 0.65), 0, Math.PI * 2);
  ctx.fillStyle = hexToRgba(primary, fade);
  ctx.fill();

  // Sharp steel spark needles
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.35;
    const d0 = r * (0.12 + grow * 0.35);
    const d1 = d0 + r * (0.34 + rng() * 0.16) * (1 - t * 0.4);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
    ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1);
    ctx.lineWidth = Math.max(1.4, r * 0.048 * (1 - t * 0.45));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? primary : secondary, fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWinchFlashFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.85);

  ctx.save();
  ctx.translate(cx, cy);

  // Pressurized gas cone plume
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, 0);
  ctx.lineTo(r * (0.1 + grow * 0.72), -r * (0.22 + grow * 0.32));
  ctx.quadraticCurveTo(r * (0.28 + grow * 0.68), 0, r * (0.1 + grow * 0.72), r * (0.22 + grow * 0.32));
  ctx.closePath();
  ctx.fillStyle = hexToRgba(secondary, 0.75 * fade);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-r * 0.58, 0);
  ctx.lineTo(r * (0.05 + grow * 0.55), -r * 0.14);
  ctx.lineTo(r * (0.05 + grow * 0.55), r * 0.14);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(primary, 0.95 * fade);
  ctx.fill();
  ctx.restore();
}

function drawBladeGlintDiamondFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const bell = sampleFxCurve(t, 'bell_flash');

  ctx.save();
  ctx.translate(cx, cy);

  const w = r * (0.35 + bell * 0.62);
  const h = r * (0.18 + bell * 0.46);

  // Secondary glow diamond
  ctx.beginPath();
  ctx.moveTo(0, -h * 1.15);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.08, w * 1.12, 0);
  ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, h * 1.15);
  ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -w * 1.12, 0);
  ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -h * 1.15);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(secondary, 0.85 * bell);
  ctx.fill();

  // Crisp white anime diamond star
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.quadraticCurveTo(r * 0.05, -r * 0.05, w, 0);
  ctx.quadraticCurveTo(r * 0.05, r * 0.05, 0, h);
  ctx.quadraticCurveTo(-r * 0.05, r * 0.05, -w, 0);
  ctx.quadraticCurveTo(-r * 0.05, -r * 0.05, 0, -h);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(primary, bell);
  ctx.fill();
  ctx.restore();
}

function drawWindShearStreakFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.8);

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = -1; i <= 1; i++) {
    const yOff = i * r * 0.24;
    const xStart = -r * (0.85 - t * 0.4);
    const xEnd = r * (0.2 + grow * 0.72);
    ctx.beginPath();
    ctx.moveTo(xStart, yOff);
    ctx.quadraticCurveTo(0, yOff - r * 0.14 * i, xEnd, yOff * 0.65);
    ctx.lineWidth = Math.max(1.2, r * (i === 0 ? 0.075 : 0.042) * (1 - t * 0.55));
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(i === 0 ? primary : secondary, 0.9 * fade);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInkSplatterSlashFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary, rng } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 2.0);

  ctx.save();
  ctx.translate(cx, cy);

  // Sumi-e brush arc
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.35 + grow * 0.45), -0.9, 1.2);
  ctx.lineWidth = Math.max(2, r * 0.14 * (1 - t * 0.5));
  ctx.lineCap = 'round';
  ctx.strokeStyle = hexToRgba(primary, 0.92 * fade);
  ctx.stroke();

  // Splatter ink droplets
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rng() * 0.5;
    const d = r * (0.2 + grow * 0.68) * (0.65 + rng() * 0.45);
    const rad = r * (0.045 + rng() * 0.065) * (1 - t * 0.4);
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, rad * 1.4, rad * 0.75, a, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(i % 3 === 0 ? secondary : primary, 0.92 * fade);
    ctx.fill();
  }
  ctx.restore();
}

function drawAuraHaloFlareFrame(f: FrameDrawContext): void {
  const { ctx, cx, cy, r, t, primary, secondary } = f;
  const grow = sampleFxCurve(t, 'punch_out');
  const fade = 1 - Math.pow(t, 1.85);
  const outerR = r * (0.26 + grow * 0.68);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.9);

  // Spiky anime ki/aether flame ring
  const spikes = 16;
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outerR * 1.08 : outerR * 0.84;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineWidth = Math.max(2, r * 0.1 * (1 - t * 0.55));
  ctx.strokeStyle = hexToRgba(secondary, 0.92 * fade);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.86, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, r * 0.042 * (1 - t * 0.5));
  ctx.strokeStyle = hexToRgba(primary, fade);
  ctx.stroke();
  ctx.restore();
}

const ARCHETYPE_PAINTERS: Record<PatchFxArchetype, (f: FrameDrawContext) => void> = {
  impact_starburst: drawImpactStarburstFrame,
  critical_cross: drawCriticalCrossFlashFrame,
  sever_seal_ring: drawPerfectSeverRingFrame,
  rift_crescent: drawRiftCrescentWaveFrame,
  cel_flame: drawCelFlameTongueFrame,
  ember_spiral: drawEmberSpiralFrame,
  ash_vortex: drawAshVortexFrame,
  smoke_puff: drawSmokePuffCelFrame,
  glass_shards: drawGlassShatterFrame,
  crimson_wave: drawCrimsonShockwaveFrame,
  wall_kick: drawWallKickRingFrame,
  skid_sparks: drawSkidSparkFanFrame,
  mach_cone: drawSonicMachConeFrame,
  tile_debris: drawTileDebrisBurstFrame,
  titan_lightning: drawTitanLightningFrame,
  colossus_steam: drawColossusSteamFrame,
  aether_rune: drawAetherRuneCircleFrame,
  blossom_swirl: drawBlossomSwirlFrame,
  grapple_spark: drawGrappleAnchorSparkFrame,
  winch_flash: drawWinchFlashFrame,
  blade_glint: drawBladeGlintDiamondFrame,
  wind_shear: drawWindShearStreakFrame,
  ink_splatter: drawInkSplatterSlashFrame,
  aura_halo: drawAuraHaloFlareFrame,
};

function bakeSpriteSheetTexture(
  preset: PatchFxPresetConfig,
  frameRes: number,
): THREE.CanvasTexture {
  const frames = preset.frames;
  const canvas = document.createElement('canvas');
  canvas.width = frameRes * frames;
  canvas.height = frameRes;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const painter = ARCHETYPE_PAINTERS[preset.archetype];
    let seed = 1337;
    for (let i = 0; i < preset.id.length; i++) {
      seed = ((seed << 5) - seed + preset.id.charCodeAt(i)) | 0;
    }
    const rng = makeSeededRng(seed);
    for (let frame = 0; frame < frames; frame++) {
      const cx = frame * frameRes + frameRes * 0.5;
      const cy = frameRes * 0.5;
      const t = frames <= 1 ? 0.5 : frame / (frames - 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(frame * frameRes, 0, frameRes, frameRes);
      ctx.clip();
      painter({
        ctx,
        cx,
        cy,
        r: frameRes * 0.45,
        t,
        frame,
        frames,
        primary: preset.primaryColor,
        secondary: preset.secondaryColor,
        ink: preset.inkColor,
        rng,
      });
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// CUSTOM GLSL SPRITE-SHEET SHADER FOR ZERO-GC GPU FRAME SLICING
// ---------------------------------------------------------------------------

function createPatchFxQuadMaterial(additive: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uUOffset: { value: 0 },
      uUScale: { value: 0.125 },
      uOpacity: { value: 1.0 },
      uTint: { value: new THREE.Color(0xffffff) },
      uOverbright: { value: 1.35 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uUOffset;
      uniform float uUScale;
      uniform float uOpacity;
      uniform vec3 uTint;
      uniform float uOverbright;
      varying vec2 vUv;

      void main() {
        vec2 slicedUv = vec2(uUOffset + vUv.x * uUScale, vUv.y);
        vec4 texel = texture2D(uMap, slicedUv);
        float alpha = texel.a * uOpacity;
        if (alpha < 0.025) discard;
        vec3 col = texel.rgb * uTint * uOverbright;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

// ---------------------------------------------------------------------------
// RUNTIME THREE.JS FX POOL SYSTEM
// ---------------------------------------------------------------------------

interface LiveFxSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  additive: boolean;
  geometryMode: PatchFxGeometryMode;
  state: PatchFxParticleMathState;
  normal: THREE.Vector3;
  priority: number;
}

const _tmpDir = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpRight = new THREE.Vector3();
const _tmpBasisUp = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpLookMat = new THREE.Matrix4();
const _tmpZAxis = new THREE.Vector3(0, 0, 1);

/**
 * High-performance stylized anime VFX pool mounted into the game scene.
 * Lazily caches procedural sprite sheets per preset and recycles slots by
 * age/priority with zero per-frame allocations.
 */
export class PatchStylizedFxSystem {
  public readonly group = new THREE.Group();
  private readonly allocation: PatchFxPoolAllocation;
  private readonly sharedQuadGeo: THREE.PlaneGeometry;
  private readonly textureCache = new Map<PatchFxPresetId, THREE.CanvasTexture>();
  private readonly additiveSlots: LiveFxSlot[] = [];
  private readonly alphaSlots: LiveFxSlot[] = [];
  private activeCount = 0;

  constructor(isSoftwareGl = false) {
    this.group.name = 'patch_stylized_fx_system';
    this.allocation = computeFxPoolAllocation(isSoftwareGl);
    this.sharedQuadGeo = new THREE.PlaneGeometry(1, 1);

    const addCount = Math.floor(this.allocation.billboardSlots * 0.65) + this.allocation.ringSlots;
    const alphaCount = Math.max(16, Math.floor(this.allocation.billboardSlots * 0.35));

    for (let i = 0; i < addCount; i++) {
      this.additiveSlots.push(this.createSlot(true));
    }
    for (let i = 0; i < alphaCount; i++) {
      this.alphaSlots.push(this.createSlot(false));
    }
  }

  private createSlot(additive: boolean): LiveFxSlot {
    const material = createPatchFxQuadMaterial(additive);
    const mesh = new THREE.Mesh(this.sharedQuadGeo, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? 24 : 20;
    this.group.add(mesh);
    return {
      mesh,
      material,
      additive,
      geometryMode: 'billboard',
      normal: new THREE.Vector3(0, 1, 0),
      priority: 0,
      state: {
        active: false,
        age: 0,
        duration: 0.3,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scaleStart: 1,
        scaleEnd: 1,
        rotation: 0,
        spin: 0,
        gravity: 0,
        drag: 1,
        fadeInFrac: 0.08,
        fadeOutFrac: 0.55,
        frames: 8,
      },
    };
  }

  private getOrBakeTexture(preset: PatchFxPresetConfig): THREE.CanvasTexture {
    let tex = this.textureCache.get(preset.id);
    if (!tex) {
      tex = bakeSpriteSheetTexture(preset, this.allocation.frameResolution);
      this.textureCache.set(preset.id, tex);
    }
    return tex;
  }

  private acquireSlot(additive: boolean, priority: number): LiveFxSlot | null {
    const pool = additive ? this.additiveSlots : this.alphaSlots;
    // Prefer inactive slot
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].state.active) return pool[i];
    }
    // Otherwise recycle oldest lower-or-equal priority slot
    let best: LiveFxSlot | null = null;
    let bestScore = -1;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (s.priority <= priority) {
        const progress = s.state.age / Math.max(0.01, s.state.duration);
        const score = progress + (priority - s.priority) * 0.25;
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
    }
    return best;
  }

  /**
   * Pre-warm core combat sprite sheets so the very first blade impact has zero frame hitch.
   */
  public prewarmCoreCombatPresets(): void {
    const core: PatchFxPresetId[] = [
      'impact_star',
      'critical_cross_flash',
      'perfect_sever_kanji_ring',
      'rift_crescent',
      'wall_kick_ring',
      'grapple_anchor_spark',
      'sonic_mach_cone',
      'smoke_puff_cel',
    ];
    for (const id of core) {
      this.getOrBakeTexture(PATCH_FX_CATALOG[id]);
    }
  }

  public emit(
    presetId: PatchFxPresetId,
    position: THREE.Vector3,
    options?: PatchFxEmitOptions,
  ): void {
    const preset = PATCH_FX_CATALOG[presetId];
    if (!preset) return;

    const tex = this.getOrBakeTexture(preset);
    const baseCount =
      options?.count ??
      Math.round(
        preset.burstCountMin +
          Math.random() * Math.max(0, preset.burstCountMax - preset.burstCountMin),
      );
    const count = Math.max(1, Math.min(this.allocation.maxBurstPerEmit, baseCount));
    const scaleMul = options?.scale ?? 1.0;
    const speedMul = options?.speedMultiplier ?? 1.0;
    const durMul = options?.durationMultiplier ?? 1.0;
    const spreadMul = options?.spreadMultiplier ?? 1.0;

    if (options?.direction && options.direction.lengthSq() > 1e-5) {
      _tmpDir.copy(options.direction).normalize();
    } else {
      _tmpDir.set(0, 1, 0);
    }

    // Build orthonormal cone basis around _tmpDir
    if (Math.abs(_tmpDir.y) > 0.92) {
      _tmpRight.set(1, 0, 0).cross(_tmpDir).normalize();
    } else {
      _tmpRight.copy(_tmpUp).cross(_tmpDir).normalize();
    }
    _tmpBasisUp.copy(_tmpDir).cross(_tmpRight).normalize();

    for (let i = 0; i < count; i++) {
      const slot = this.acquireSlot(preset.additive, preset.priority);
      if (!slot) break;

      const s = slot.state;
      s.active = true;
      s.age = 0;
      s.duration =
        (preset.durationMin + Math.random() * (preset.durationMax - preset.durationMin)) * durMul;
      s.px = position.x + (Math.random() - 0.5) * 0.28 * scaleMul;
      s.py = position.y + (Math.random() - 0.5) * 0.28 * scaleMul;
      s.pz = position.z + (Math.random() - 0.5) * 0.28 * scaleMul;

      const coneAngle = Math.random() * preset.spreadAngleRad * spreadMul;
      const phi = Math.random() * Math.PI * 2;
      const sinC = Math.sin(coneAngle);
      const cosC = Math.cos(coneAngle);
      const speed =
        (preset.speedMin + Math.random() * (preset.speedMax - preset.speedMin)) * speedMul;

      const dx =
        _tmpDir.x * cosC +
        (_tmpRight.x * Math.cos(phi) + _tmpBasisUp.x * Math.sin(phi)) * sinC;
      const dy =
        _tmpDir.y * cosC +
        (_tmpRight.y * Math.cos(phi) + _tmpBasisUp.y * Math.sin(phi)) * sinC;
      const dz =
        _tmpDir.z * cosC +
        (_tmpRight.z * Math.cos(phi) + _tmpBasisUp.z * Math.sin(phi)) * sinC;

      s.vx = dx * speed;
      s.vy = dy * speed;
      s.vz = dz * speed;

      s.scaleStart =
        (preset.scaleStartMin +
          Math.random() * (preset.scaleStartMax - preset.scaleStartMin)) *
        scaleMul;
      s.scaleEnd = s.scaleStart * preset.scaleEndMultiplier;
      s.rotation = Math.random() * Math.PI * 2;
      s.spin = preset.spinMin + Math.random() * (preset.spinMax - preset.spinMin);
      s.gravity = preset.gravity;
      s.drag = preset.drag;
      s.fadeInFrac = preset.fadeInFrac;
      s.fadeOutFrac = preset.fadeOutFrac;
      s.frames = preset.frames;

      slot.geometryMode = preset.geometryMode;
      slot.priority = preset.priority;
      if (options?.normal && options.normal.lengthSq() > 1e-5) {
        slot.normal.copy(options.normal).normalize();
      } else {
        slot.normal.copy(_tmpDir);
      }

      slot.material.uniforms.uMap.value = tex;
      slot.material.uniforms.uUScale.value = 1 / Math.max(1, preset.frames);
      slot.material.uniforms.uUOffset.value = 0;
      slot.material.uniforms.uOpacity.value = 1.0;
      slot.material.uniforms.uOverbright.value = preset.overbright;
      if (options?.colorOverride !== undefined) {
        slot.material.uniforms.uTint.value.setHex(options.colorOverride);
      } else {
        slot.material.uniforms.uTint.value.setHex(0xffffff);
      }

      slot.mesh.position.set(s.px, s.py, s.pz);
      slot.mesh.scale.setScalar(s.scaleStart);
      slot.mesh.visible = true;
    }
  }

  /**
   * High-level semantic anime combat FX bursts.
   */
  public emitBladeSlashImpact(
    pos: THREE.Vector3,
    slashDir: THREE.Vector3,
    perfectSever: boolean,
  ): void {
    this.emit('impact_star', pos, {
      direction: slashDir,
      scale: perfectSever ? 1.45 : 1.0,
    });
    this.emit('rift_crescent', pos, {
      direction: slashDir,
      scale: perfectSever ? 1.35 : 0.95,
    });
    this.emit('ink_splatter_slash', pos, {
      direction: slashDir,
      scale: perfectSever ? 1.25 : 0.85,
    });
    if (perfectSever) {
      this.emit('perfect_sever_kanji_ring', pos, {
        normal: slashDir,
        scale: 1.35,
      });
      this.emit('critical_cross_flash', pos, {
        scale: 1.3,
      });
      this.emit('ember_spiral', pos, {
        direction: slashDir,
        scale: 1.15,
      });
    } else {
      this.emit('blade_glint_diamond', pos, { scale: 1.0 });
    }
  }

  public emitWallKick(pos: THREE.Vector3, wallNormal: THREE.Vector3): void {
    this.emit('wall_kick_ring', pos, {
      normal: wallNormal,
      direction: wallNormal,
      scale: 1.15,
    });
    this.emit('smoke_puff_cel', pos, {
      direction: wallNormal,
      scale: 0.9,
      count: 3,
    });
    this.emit('skid_spark_fan', pos, {
      direction: wallNormal,
      scale: 0.95,
      count: 3,
    });
  }

  public emitGrappleSnap(anchorPos: THREE.Vector3, pullDir: THREE.Vector3): void {
    this.emit('grapple_anchor_spark', anchorPos, {
      direction: pullDir,
      scale: 1.1,
    });
    this.emit('blade_glint_diamond', anchorPos, {
      scale: 0.9,
      colorOverride: 0xffe49e,
    });
  }

  public emitBoostIgnition(pos: THREE.Vector3, travelDir: THREE.Vector3): void {
    this.emit('sonic_mach_cone', pos, {
      normal: travelDir,
      direction: travelDir,
      scale: 1.15,
    });
    this.emit('winch_gas_flash', pos, {
      direction: travelDir.clone().negate(),
      scale: 1.05,
    });
  }

  public emitColossusAwaken(pos: THREE.Vector3): void {
    this.emit('titan_lightning_bolt', pos, { scale: 1.35, count: 4 });
    this.emit('colossus_steam_ring', pos, { scale: 1.4, count: 6 });
    this.emit('aura_halo_flare', pos, { normal: new THREE.Vector3(0, 1, 0), scale: 1.8 });
    this.emit('crimson_shockwave', pos, { normal: new THREE.Vector3(0, 1, 0), scale: 1.75 });
  }

  public emitLandingSkid(pos: THREE.Vector3, vel: THREE.Vector3, isRoof: boolean): void {
    const backDir = vel.clone().negate().normalize();
    this.emit('skid_spark_fan', pos, { direction: backDir, scale: 1.0, count: 3 });
    this.emit('smoke_puff_cel', pos, { direction: new THREE.Vector3(0, 1, 0), scale: 0.85, count: 2 });
    if (isRoof) {
      this.emit('tile_debris_burst', pos, { direction: new THREE.Vector3(0, 1, 0), scale: 0.9, count: 3 });
    }
  }

  public update(dt: number, camera: THREE.Camera): void {
    let active = 0;
    const updatePool = (pool: LiveFxSlot[]) => {
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i];
        if (!slot.state.active) continue;

        const sample = stepFxParticleMath(slot.state, dt);
        if (sample.expired) {
          slot.mesh.visible = false;
          continue;
        }
        active++;

        slot.mesh.position.set(slot.state.px, slot.state.py, slot.state.pz);
        slot.mesh.scale.setScalar(Math.max(0.01, sample.scale));

        if (slot.geometryMode === 'oriented_ring') {
          _tmpQuat.setFromUnitVectors(_tmpZAxis, slot.normal);
          slot.mesh.quaternion.copy(_tmpQuat);
          slot.mesh.rotateZ(slot.state.rotation);
        } else if (slot.geometryMode === 'aligned_streak') {
          slot.mesh.quaternion.copy(camera.quaternion);
          // Stretch slightly along velocity in local quad X
          const speed = Math.hypot(slot.state.vx, slot.state.vy, slot.state.vz);
          const stretch = 1 + Math.min(1.35, speed * 0.055);
          slot.mesh.scale.set(sample.scale * stretch, sample.scale * 0.72, 1);
          slot.mesh.rotateZ(slot.state.rotation * 0.35);
        } else {
          // Camera-facing billboard with artistic 2D roll spin
          slot.mesh.quaternion.copy(camera.quaternion);
          slot.mesh.rotateZ(slot.state.rotation);
        }

        const slice = computeSpriteFrameUv(sample.normalizedAge, slot.state.frames);
        slot.material.uniforms.uUOffset.value = slice.uOffset;
        slot.material.uniforms.uUScale.value = slice.uScale;
        slot.material.uniforms.uOpacity.value = sample.alpha;
      }
    };

    updatePool(this.additiveSlots);
    updatePool(this.alphaSlots);
    this.activeCount = active;
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  public dispose(): void {
    this.sharedQuadGeo.dispose();
    for (const slot of this.additiveSlots) {
      slot.material.dispose();
    }
    for (const slot of this.alphaSlots) {
      slot.material.dispose();
    }
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
  }
}

// Keep unused scratch matrix reference cleanly avoided if linter checks
void _tmpLookMat;
