import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  computeFaceSdfLighting,
  evaluateAnimeFaceSdfPixel,
  type AnimeExpressionId,
} from './animeFaceShader';
import {
  buildSculptedAnimeCraniumGeo,
  buildStudioHairRibbonGeo,
  getAnimeExpressionPose,
  KAEL_HEAD_PALETTE,
  MASTER_HEAD_PALETTE,
  MIRA_HEAD_PALETTE,
} from './animeHeadRig';
import {
  ALL_PATCH_FX_PRESET_IDS,
  computeFxPoolAllocation,
  computeSpriteFrameUv,
  PATCH_FX_CATALOG,
  sampleFxCurve,
  stepFxParticleMath,
  type PatchFxParticleMathState,
} from './patchFxEngine';
import {
  applyCapsuleCollider,
  computeAnimeImpactCamera,
  computeChainRibbonFrames,
  computeFlightBankingPose,
  computeLandingSquashStretch,
  computeWallStandPose,
  createSecondOrderSpring,
  createVerletChain,
  PONYTAIL_VERLET_PRESET,
  SCARF_VERLET_PRESET,
  selectCombatExpression,
  solveTwoBoneIk2D,
  stepSecondOrderSpring,
  stepVerletChain,
} from './animeMotionRig';
import {
  computePortraitCameraFrame,
  PORTRAIT_CAMERA_MODES,
  PORTRAIT_MODE_CYCLE,
} from './animePortraitCast';

// ---------------------------------------------------------------------------
// 1. SDF ANIME FACE SHADING & PROCEDURAL MAP TESTS
// ---------------------------------------------------------------------------

test('computeFaceSdfLighting: front-lit face stays brightly lit with low SDF threshold', () => {
  const res = computeFaceSdfLighting(0, -1, 1, 0, 0, -1);
  assert.ok(res.frontDot > 0.99, `expected frontDot > 0.99, got ${res.frontDot}`);
  assert.ok(res.threshold <= 0.08, `expected low threshold <= 0.08, got ${res.threshold}`);
  assert.ok(res.backlitFactor < 0.05);
});

test('computeFaceSdfLighting: flips SDF U cleanly between left and right side lighting', () => {
  const rightLit = computeFaceSdfLighting(0, -1, 1, 0, 1, 0);
  const leftLit = computeFaceSdfLighting(0, -1, 1, 0, -1, 0);
  assert.equal(rightLit.flipU, false);
  assert.equal(leftLit.flipU, true);
  assert.ok(Math.abs(rightLit.threshold - leftLit.threshold) < 1e-5);
  assert.ok(rightLit.threshold > 0.42 && rightLit.threshold < 0.56);
});

test('computeFaceSdfLighting: strongly backlit face raises threshold and backlitFactor', () => {
  const backlit = computeFaceSdfLighting(0, -1, 1, 0, 0, 1);
  assert.ok(backlit.frontDot < -0.99);
  assert.ok(backlit.threshold >= 0.9, `expected high threshold >= 0.9, got ${backlit.threshold}`);
  assert.ok(backlit.backlitFactor >= 0.95);
});

test('evaluateAnimeFaceSdfPixel: stays smooth, bounded, and NaN-free across entire UV grid', () => {
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let iy = 0; iy <= 20; iy++) {
    for (let ix = 0; ix <= 20; ix++) {
      const u = ix / 20;
      const v = iy / 20;
      const val = evaluateAnimeFaceSdfPixel(u, v);
      assert.ok(Number.isFinite(val), `NaN/Inf SDF at (${u}, ${v})`);
      assert.ok(val >= 0 && val <= 1, `out-of-range SDF ${val} at (${u}, ${v})`);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }
  assert.ok(maxVal - minVal > 0.45, `expected full SDF sweep range > 0.45, got ${maxVal - minVal}`);
});

// ---------------------------------------------------------------------------
// 2. SCULPTED 3D ANIME CRANIUM, HAIR GEOMETRY & EXPRESSION POSE TESTS
// ---------------------------------------------------------------------------

test('buildSculptedAnimeCraniumGeo: produces valid, NaN-free sculpted 3D anatomy with orbital recesses', () => {
  const geo = buildSculptedAnimeCraniumGeo(0.146);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;

  assert.ok(pos.count > 1800, `expected high-res anime head > 1800 verts, got ${pos.count}`);
  assert.equal(pos.count, norm.count);
  assert.equal(pos.count, uv.count);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    assert.ok(
      Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z),
      `non-finite vertex position at index ${i}`,
    );
    assert.ok(
      Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz),
      `non-finite vertex normal at index ${i}`,
    );
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(nLen - 1) < 0.05, `expected unit normal at ${i}, got len ${nLen}`);

    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  // Head should be symmetric left/right and elongated vertically with crisp chin
  assert.ok(Math.abs(maxX + minX) < 0.015, `expected symmetric X bounds, got [${minX}, ${maxX}]`);
  assert.ok(maxY - minY > 0.25, `expected realistic head height > 0.25m, got ${maxY - minY}`);
  assert.ok(minZ < -0.11, `expected forward face projection < -0.11m, got ${minZ}`);
  geo.dispose();
});

test('buildStudioHairRibbonGeo: generates tapered, NaN-free anime hair blade geometry', () => {
  const geo = buildStudioHairRibbonGeo(
    [
      new THREE.Vector3(0, 0.16, -0.04),
      new THREE.Vector3(0.02, 0.1, -0.13),
      new THREE.Vector3(0.03, 0.01, -0.15),
      new THREE.Vector3(0.01, -0.07, -0.13),
    ],
    0.042,
    0.018,
  );
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  assert.ok(pos.count > 30);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
    assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)));
  }
  geo.dispose();
});

test('getAnimeExpressionPose & palettes: all 6 anime expression states and 3 cast palettes are well-defined', () => {
  const allExpressions: AnimeExpressionId[] = [
    'calm',
    'focused',
    'fierce',
    'smirk',
    'awaken',
    'hurt',
  ];
  for (const expr of allExpressions) {
    const pose = getAnimeExpressionPose(expr);
    assert.ok(Number.isFinite(pose.leftBrowTilt));
    assert.ok(Number.isFinite(pose.rightBrowTilt));
    assert.ok(Number.isFinite(pose.leftBrowY));
    assert.ok(pose.eyelidClose >= 0 && pose.eyelidClose <= 1);
    assert.ok(pose.pupilScale > 0.5 && pose.pupilScale < 1.5);
    assert.ok(pose.awakenGlow >= 0 && pose.awakenGlow <= 1);
  }
  assert.equal(KAEL_HEAD_PALETTE.hasScar, true);
  assert.equal(KAEL_HEAD_PALETTE.hasEarring, true);
  assert.equal(MIRA_HEAD_PALETTE.hasScar, false);
  assert.equal(MASTER_HEAD_PALETTE.name, 'Grandmaster');
});

// ---------------------------------------------------------------------------
// 3. PATCH STYLIZED ANIME FX ENGINE PURE MATH TESTS
// ---------------------------------------------------------------------------

test('PATCH_FX_CATALOG: provides >= 24 distinct valid stylized anime FX presets', () => {
  assert.ok(
    ALL_PATCH_FX_PRESET_IDS.length >= 24,
    `expected >= 24 FX presets, got ${ALL_PATCH_FX_PRESET_IDS.length}`,
  );
  for (const id of ALL_PATCH_FX_PRESET_IDS) {
    const p = PATCH_FX_CATALOG[id];
    assert.equal(p.id, id);
    assert.ok(p.frames >= 4 && p.frames <= 16);
    assert.ok(p.durationMin > 0 && p.durationMax >= p.durationMin);
    assert.ok(p.scaleStartMin > 0 && p.scaleStartMax >= p.scaleStartMin);
    assert.ok(p.burstCountMin >= 1 && p.burstCountMax >= p.burstCountMin);
  }
});

test('computeFxPoolAllocation & computeSpriteFrameUv: scale cleanly for GPU vs Software GL', () => {
  const gpu = computeFxPoolAllocation(false);
  const sw = computeFxPoolAllocation(true);
  assert.ok(gpu.billboardSlots > sw.billboardSlots);
  assert.ok(gpu.frameResolution >= sw.frameResolution);

  const startSlice = computeSpriteFrameUv(0.0, 8);
  assert.equal(startSlice.frameIndex, 0);
  assert.equal(startSlice.uOffset, 0);
  assert.equal(startSlice.uScale, 0.125);

  const endSlice = computeSpriteFrameUv(1.0, 8);
  assert.equal(endSlice.frameIndex, 7);
  assert.ok(Math.abs(endSlice.uOffset - 0.875) < 1e-6);
});

test('stepFxParticleMath: integrates drag, gravity, scale easing, fade curves, and expiry cleanly', () => {
  const state: PatchFxParticleMathState = {
    active: true,
    age: 0,
    duration: 0.4,
    px: 0,
    py: 2,
    pz: 0,
    vx: 10,
    vy: 5,
    vz: 0,
    scaleStart: 1.0,
    scaleEnd: 2.0,
    rotation: 0,
    spin: 2.0,
    gravity: 9.8,
    drag: 2.0,
    fadeInFrac: 0.1,
    fadeOutFrac: 0.6,
    frames: 8,
  };

  const s1 = stepFxParticleMath(state, 0.04);
  assert.equal(s1.expired, false);
  assert.ok(state.px > 0.35);
  assert.ok(state.vx < 10, 'drag should slow horizontal velocity');
  assert.ok(s1.scale > 1.0 && s1.scale < 2.0);
  assert.ok(s1.alpha > 0.8);

  // Step through remaining duration until expiry
  let finalSample = s1;
  for (let i = 0; i < 15; i++) {
    finalSample = stepFxParticleMath(state, 0.04);
  }
  assert.equal(finalSample.expired, true);
  assert.equal(state.active, false);
  assert.equal(finalSample.alpha, 0);

  // Curve checks
  assert.equal(sampleFxCurve(0, 'punch_out'), 0);
  assert.equal(sampleFxCurve(1, 'punch_out'), 1);
  assert.ok(sampleFxCurve(0.5, 'bell_flash') > 0.99);
});

// ---------------------------------------------------------------------------
// 4. ANIME MOTION RIG: VERLET CLOTH, SPRINGS, EXPRESSION DIRECTOR & IK TESTS
// ---------------------------------------------------------------------------

test('Verlet scarf & ponytail chains: root stays pinned, constraints hold, wind whips tail back', () => {
  const scarf = createVerletChain(SCARF_VERLET_PRESET, { x: 0, y: 1.4, z: 0.1 });
  const torsoCollider = {
    ax: 0,
    ay: 0.9,
    az: 0,
    bx: 0,
    by: 1.45,
    bz: 0,
    radius: 0.22,
  };

  // Simulate strong backward wind (+Z) for 1.0s
  for (let i = 0; i < 60; i++) {
    stepVerletChain(
      scarf,
      1 / 60,
      { x: 0, y: 1.4, z: 0.1 },
      { x: 0, y: 0.5, z: 24 },
      [torsoCollider],
    );
  }

  // Root node remains pinned exactly at anchor
  assert.equal(scarf.nodes[0].x, 0);
  assert.equal(scarf.nodes[0].y, 1.4);
  assert.equal(scarf.nodes[0].z, 0.1);

  // Tip node trails far behind along +Z and stays NaN-free
  const tip = scarf.nodes[scarf.nodes.length - 1];
  assert.ok(Number.isFinite(tip.x) && Number.isFinite(tip.y) && Number.isFinite(tip.z));
  assert.ok(tip.z > 0.65, `expected wind-whipped scarf tip Z > 0.65, got ${tip.z}`);

  // All consecutive segment lengths stay within 8% of target length
  for (let i = 0; i < scarf.nodes.length - 1; i++) {
    const a = scarf.nodes[i];
    const b = scarf.nodes[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(
      Math.abs(d - SCARF_VERLET_PRESET.segmentLength) < 0.025,
      `segment ${i} length drifted: ${d} vs ${SCARF_VERLET_PRESET.segmentLength}`,
    );
  }

  // Ribbon frames should form clean unit orthonormal triads
  const frames = computeChainRibbonFrames(scarf.nodes);
  assert.equal(frames.length, scarf.nodes.length);
  for (const fr of frames) {
    const dotTN =
      fr.tangent.x * fr.normal.x + fr.tangent.y * fr.normal.y + fr.tangent.z * fr.normal.z;
    assert.ok(Math.abs(dotTN) < 1e-4, `expected tangent ⟂ normal, dot=${dotTN}`);
  }

  // Capsule push-out verification on isolated node
  const insideNode = { x: 0, y: 1.1, z: 0.05, prevX: 0, prevY: 1.1, prevZ: 0.05, invMass: 1 };
  const hit = applyCapsuleCollider(insideNode, torsoCollider);
  assert.equal(hit, true);
  assert.ok(Math.hypot(insideNode.x, insideNode.z) >= torsoCollider.radius - 1e-4);

  // Ponytail chain initializes cleanly too
  const pony = createVerletChain(PONYTAIL_VERLET_PRESET, { x: 0, y: 1.72, z: 0.14 });
  assert.equal(pony.nodes.length, PONYTAIL_VERLET_PRESET.nodeCount);
});

test('SecondOrderSpring & Landing Squash-Stretch: converge smoothly and preserve volume', () => {
  const spring = createSecondOrderSpring(0, 5.0, 0.7);
  for (let i = 0; i < 90; i++) {
    stepSecondOrderSpring(spring, 1.0, 1 / 60);
  }
  assert.ok(Math.abs(spring.value - 1.0) < 0.02, `spring failed to settle: ${spring.value}`);

  const squash = computeLandingSquashStretch(22, 0.08);
  assert.equal(squash.settled, false);
  assert.ok(squash.scaleY < 1.0, `expected landing squash scaleY < 1, got ${squash.scaleY}`);
  const vol = squash.scaleY * squash.scaleXZ * squash.scaleXZ;
  assert.ok(Math.abs(vol - 1.0) < 1e-5, `expected volume preservation ≈ 1, got ${vol}`);

  const settled = computeLandingSquashStretch(22, 0.6);
  assert.equal(settled.settled, true);
  assert.equal(settled.scaleY, 1);
});

test('selectCombatExpression: picks expressive anime acting for every combat state', () => {
  const base = {
    slashTimer: 0,
    boosting: false,
    isColossus: false,
    hitTimer: 0,
    speed: 0,
    grounded: true,
    wallRunning: false,
    wallStanding: false,
    comboCount: 0,
    timeSinceKill: 10,
    inDojo: true,
    hasLockedTarget: false,
    targetYawOffset: 0,
    targetPitchOffset: 0,
  };

  assert.equal(selectCombatExpression(base).expression, 'calm');
  assert.equal(selectCombatExpression({ ...base, hitTimer: 0.25 }).expression, 'hurt');
  assert.equal(selectCombatExpression({ ...base, isColossus: true }).expression, 'awaken');
  assert.equal(selectCombatExpression({ ...base, slashTimer: 0.2 }).expression, 'fierce');
  assert.equal(
    selectCombatExpression({ ...base, comboCount: 5, timeSinceKill: 0.8 }).expression,
    'smirk',
  );
  assert.equal(selectCombatExpression({ ...base, boosting: true, speed: 45 }).expression, 'focused');

  const gazing = selectCombatExpression({
    ...base,
    hasLockedTarget: true,
    targetYawOffset: 0.5,
    targetPitchOffset: -0.25,
  });
  assert.ok(gazing.gazeX > 0.3);
  assert.ok(gazing.gazeY < -0.15);
});

test('solveTwoBoneIk2D, computeFlightBankingPose, computeWallStandPose & computeAnimeImpactCamera', () => {
  const upper = 0.44;
  const lower = 0.44;
  const tx = 0.18;
  const ty = -0.68;
  const ik = solveTwoBoneIk2D(tx, ty, upper, lower, true);
  assert.equal(ik.reachable, true);

  // Forward kinematics check: verify end effector hits target (tx, ty) accurately!
  const kneeX = Math.sin(ik.hipAngleRad) * upper;
  const kneeY = -Math.cos(ik.hipAngleRad) * upper;
  const footX = kneeX + Math.sin(ik.hipAngleRad + ik.kneeAngleRad) * lower;
  const footY = kneeY - Math.cos(ik.hipAngleRad + ik.kneeAngleRad) * lower;
  assert.ok(
    Math.hypot(footX - tx, footY - ty) < 0.01,
    `2-bone IK FK mismatch: (${footX.toFixed(3)}, ${footY.toFixed(3)}) vs (${tx}, ${ty})`,
  );

  const bank = computeFlightBankingPose(42, 4, 2.2, true, true);
  assert.ok(bank.pitchRad > 0.7);
  assert.ok(bank.rollRad < -0.4);
  assert.ok(bank.headCounterPitchRad < 0);

  const wallPose = computeWallStandPose({ x: 1, y: 0, z: 0 }, 1.0);
  assert.ok(wallPose.cloakHangDir.y < -0.8);

  const camHit = computeAnimeImpactCamera({
    elapsedSinceHit: 0.06,
    duration: 0.28,
    severity: 1.0,
    slashSign: 1,
  });
  assert.equal(camHit.active, true);
  assert.ok(camHit.fovDeltaDeg < -1.0);
  assert.ok(camHit.rollDeltaRad > 0.01);
});

// ---------------------------------------------------------------------------
// 5. STUDIO PORTRAIT CAMERA FRAMING TESTS
// ---------------------------------------------------------------------------

test('computePortraitCameraFrame: always frames directly in front of hero face across all modes', () => {
  const heroPos = { x: 4, y: 0, z: 22 };
  const heroForward = { x: 0, y: 0, z: 1 }; // facing +Z

  for (const mode of PORTRAIT_MODE_CYCLE) {
    assert.ok(PORTRAIT_CAMERA_MODES[mode]);
    const frame = computePortraitCameraFrame(heroPos, heroForward, mode, 1.2, 16 / 9);
    assert.ok(
      Number.isFinite(frame.position.x) &&
        Number.isFinite(frame.position.y) &&
        Number.isFinite(frame.position.z),
    );
    // Camera must be positioned in front of hero (+Z side)
    assert.ok(
      frame.position.z > heroPos.z + 0.4,
      `mode ${mode} placed camera behind hero: camZ=${frame.position.z} vs heroZ=${heroPos.z}`,
    );
  }

  // Face close-up must sit much closer to Kael's head than full hero view
  const heroFrame = computePortraitCameraFrame(heroPos, heroForward, 'hero_full', 0, 16 / 9);
  const closeFrame = computePortraitCameraFrame(heroPos, heroForward, 'face_closeup', 0, 16 / 9);
  const dHero = new THREE.Vector3(
    heroFrame.position.x - heroPos.x,
    heroFrame.position.y - 1.64,
    heroFrame.position.z - heroPos.z,
  ).length();
  const dClose = new THREE.Vector3(
    closeFrame.position.x - heroPos.x,
    closeFrame.position.y - 1.64,
    closeFrame.position.z - heroPos.z,
  ).length();
  assert.ok(dClose < dHero * 0.45, `expected close-up (${dClose}) < 0.45x hero (${dHero})`);

  // Narrow portrait aspect ratio should pull camera back gracefully
  const desktopClose = computePortraitCameraFrame(heroPos, heroForward, 'hero_full', 0, 16 / 9);
  const mobileClose = computePortraitCameraFrame(heroPos, heroForward, 'hero_full', 0, 9 / 16);
  assert.ok(mobileClose.position.z > desktopClose.position.z);
});
