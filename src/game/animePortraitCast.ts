import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import type { AnimeExpressionId } from './animeFaceShader';
import {
  createAnimeHeadRig,
  MASTER_HEAD_PALETTE,
  MIRA_HEAD_PALETTE,
  type AnimeHeadRig,
} from './animeHeadRig';

/**
 * ============================================================================
 * ASHEN VOW — STUDIO ANIME CHARACTER CAST, PORTRAIT FRAMING & DOJO PROPS
 * ============================================================================
 * 1. Studio Title-Screen Portrait Camera Framing System (`hero_full`,
 *    `face_closeup`, `side_profile`, `action_low`) with pure math exported for
 *    unit tests and responsive aspect-ratio adaptation.
 * 2. Full 3D Sculpted Anime NPC: Dojo Instructor Mira (`createInstructorMiraNpc`)
 *    standing beside the Umbral Dojo shrine with her own 3D SDF head, emerald-gold
 *    parallax eyes, braided violet-silver Angel-Ring hair, layered Sanctuary robes,
 *    wooden training bokken, glowing Aether scroll, orbiting lantern spirit, and
 *    warm live head/gaze tracking as Kael approaches.
 * 3. Academy Master Boss Sculpted 3D Anime Head & Shattered-Crown Visor
 *    (`createAcademyMasterPortraitHead`) upgrading human-scale & titan-scale
 *    boss encounters with expressive anime faces & silver-crimson flowing hair.
 * 4. Animated Sanctuary Dojo Shrine Atmosphere Props (wind-chime spirit arch,
 *    floating rune training halo, drifting brass shrine lanterns).
 */

// ---------------------------------------------------------------------------
// 1. STUDIO PORTRAIT CAMERA MODES & PURE FRAMING MATH
// ---------------------------------------------------------------------------

export type PortraitCameraMode =
  | 'hero_full'
  | 'face_closeup'
  | 'side_profile'
  | 'action_low';

export interface PortraitCameraPreset {
  id: PortraitCameraMode;
  label: string;
  forwardDistance: number; // meters in front of hero face
  rightOffset: number; // meters to viewer-right (so UI sits cleanly on one side)
  cameraHeightOffset: number; // relative to hero feet
  targetHeightOffset: number; // look-at Y relative to hero feet
  targetRightOffset: number;
  fovDeg: number;
  orbitSwayRad: number;
  bobAmplitude: number;
  recommendedExpression: AnimeExpressionId;
}

export interface PortraitVec3 {
  x: number;
  y: number;
  z: number;
}

export interface PortraitCameraFrame {
  position: PortraitVec3;
  target: PortraitVec3;
  fovDeg: number;
}

export const PORTRAIT_CAMERA_MODES: Record<PortraitCameraMode, PortraitCameraPreset> = {
  hero_full: {
    id: 'hero_full',
    label: 'Hero View',
    forwardDistance: 3.15,
    rightOffset: -0.42,
    cameraHeightOffset: 1.56,
    targetHeightOffset: 1.44,
    targetRightOffset: -0.58,
    fovDeg: 38,
    orbitSwayRad: 0.07,
    bobAmplitude: 0.02,
    recommendedExpression: 'focused',
  },
  face_closeup: {
    id: 'face_closeup',
    label: 'Face Close-Up',
    forwardDistance: 0.84,
    rightOffset: 0.08,
    cameraHeightOffset: 1.91,
    targetHeightOffset: 1.89,
    targetRightOffset: -0.15,
    fovDeg: 32,
    orbitSwayRad: 0.08,
    bobAmplitude: 0.006,
    recommendedExpression: 'smirk',
  },
  side_profile: {
    id: 'side_profile',
    label: '3/4 Profile',
    forwardDistance: 1.08,
    rightOffset: 0.68,
    cameraHeightOffset: 1.9,
    targetHeightOffset: 1.87,
    targetRightOffset: -0.16,
    fovDeg: 34,
    orbitSwayRad: 0.05,
    bobAmplitude: 0.009,
    recommendedExpression: 'calm',
  },
  action_low: {
    id: 'action_low',
    label: 'Battle Stance',
    forwardDistance: 2.45,
    rightOffset: -0.48,
    cameraHeightOffset: 1.14,
    targetHeightOffset: 1.54,
    targetRightOffset: -0.52,
    fovDeg: 44,
    orbitSwayRad: 0.08,
    bobAmplitude: 0.018,
    recommendedExpression: 'fierce',
  },
};

export const PORTRAIT_MODE_CYCLE: PortraitCameraMode[] = [
  'hero_full',
  'face_closeup',
  'side_profile',
  'action_low',
];

/**
 * Pure camera framing math that positions the Title Screen camera reliably
 * in front of Kael's sculpted face regardless of world yaw or viewport aspect.
 *
 * `heroForward` is the world-space horizontal unit vector that Kael's face
 * looks toward.
 */
export function computePortraitCameraFrame(
  heroPos: PortraitVec3,
  heroForward: PortraitVec3,
  mode: PortraitCameraMode,
  elapsedSec: number,
  aspect = 16 / 9,
): PortraitCameraFrame {
  const preset = PORTRAIT_CAMERA_MODES[mode] ?? PORTRAIT_CAMERA_MODES.hero_full;

  // Normalize horizontal forward
  const fLen = Math.hypot(heroForward.x, heroForward.z) || 1;
  const fx = heroForward.x / fLen;
  const fz = heroForward.z / fLen;

  // Viewer-right axis when camera stands in front of hero looking back (-fx, -fz):
  // cameraRight = normalize(cameraForward x worldUp) = (-fx, 0, -fz) x (0, 1, 0) = (fz, 0, -fx)!
  const rx = fz;
  const rz = -fx;

  // Gentle studio breathing sway around front axis
  const sway = Math.sin(elapsedSec * 0.65) * preset.orbitSwayRad;
  const cosS = Math.cos(sway);
  const sinS = Math.sin(sway);

  // Pull back subtly on narrow portrait screens so character never clips edges
  const safeAspect = Math.max(0.45, Math.min(2.6, aspect));
  const portraitCompensation = safeAspect < 1.0 ? 1 + (1 - safeAspect) * 0.38 : 1;

  const baseDist = preset.forwardDistance * portraitCompensation;
  const baseRight = preset.rightOffset * (safeAspect < 1.0 ? 0.45 : 1);

  // Rotate (baseDist along forward, baseRight along right) by sway
  const rotDist = baseDist * cosS - baseRight * sinS;
  const rotRight = baseDist * sinS + baseRight * cosS;

  const bob = Math.sin(elapsedSec * 1.15) * preset.bobAmplitude;

  const posX = heroPos.x + fx * rotDist + rx * rotRight;
  const posY = heroPos.y + preset.cameraHeightOffset + bob;
  const posZ = heroPos.z + fz * rotDist + rz * rotRight;

  const targetRight = preset.targetRightOffset * (safeAspect < 1.0 ? 0.35 : 1);
  const targetX = heroPos.x + rx * targetRight;
  const targetY = heroPos.y + preset.targetHeightOffset;
  const targetZ = heroPos.z + rz * targetRight;

  return {
    position: { x: posX, y: posY, z: posZ },
    target: { x: targetX, y: targetY, z: targetZ },
    fovDeg: preset.fovDeg,
  };
}

// ---------------------------------------------------------------------------
// 2. FULL 3D SCULPTED ANIME NPC: DOJO INSTRUCTOR MIRA
// ---------------------------------------------------------------------------

export interface InstructorMiraNpc {
  group: THREE.Group;
  headRig: AnimeHeadRig;
  setSunDirection: (dir: THREE.Vector3) => void;
  update: (dt: number, playerPos: THREE.Vector3, elapsedSec: number) => void;
  dispose: () => void;
}

function makePaintedScrollTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Warm aged parchment background
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#f8f0dc');
    bg.addColorStop(0.5, '#efe2c3');
    bg.addColorStop(1, '#e6d3ad');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    // Ornate emerald & gold borders
    ctx.strokeStyle = '#1b5e58';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 484);
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 208, 464);

    // Glowing cyan Sanctuary rune sigil in center
    ctx.save();
    ctx.translate(128, 210);
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.lineTo(Math.cos(a + (Math.PI * 2) / 3) * 48, Math.sin(a + (Math.PI * 2) / 3) * 48);
      ctx.stroke();
    }
    ctx.restore();

    // Stylized vertical brush calligraphy lines
    ctx.fillStyle = '#1f2937';
    const cols = [62, 102, 154, 194];
    cols.forEach((x, idx) => {
      for (let row = 0; row < 6; row++) {
        const y = 315 + row * 24;
        const w = 12 + ((idx + row * 3) % 8);
        ctx.fillRect(x - w * 0.5, y, w, 4);
        ctx.fillRect(x - 2, y - 4, 4, 13);
      }
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeHaoriPatternTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Rich indigo-midnight Sanctuary scholar silk
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1e2648');
    grad.addColorStop(0.62, '#17374b');
    grad.addColorStop(1, '#134e4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle woven geometric asanoha diamond sheen
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.16)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 16, y);
        ctx.lineTo(x + 32, y + 16);
        ctx.lineTo(x + 16, y + 32);
        ctx.lineTo(x, y + 16);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Gold embroidered hem trim along bottom edge
    ctx.fillStyle = '#d4a24c';
    ctx.fillRect(0, 234, 256, 7);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 244, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to mount a subtle crisp anime ink outline on an NPC mesh.
 */
function addNpcOutline(mesh: THREE.Mesh, outlineMat: THREE.Material, scale = 1.0): THREE.Mesh {
  const out = new THREE.Mesh(mesh.geometry, outlineMat);
  if (scale !== 1.0) out.scale.setScalar(scale);
  out.renderOrder = -1;
  mesh.add(out);
  return mesh;
}

/**
 * Builds Scholar & Dojo Instructor Mira as a full, expressive 3D anime character
 * standing beside the Umbral Dojo shrine.
 */
export function createInstructorMiraNpc(mats: GameMaterialLibrary): InstructorMiraNpc {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const group = new THREE.Group();
  group.name = 'npc_instructor_mira';
  const outlineMat = mats.characterInkOutline;

  // Dedicated stylized cloth & prop materials
  const haoriTex = track(makeHaoriPatternTexture());
  const haoriMat = track(
    new THREE.MeshStandardMaterial({
      map: haoriTex,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const hakamaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4eee0,
      roughness: 0.8,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const obiMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc22b44,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const tealTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x064e3b,
      emissiveIntensity: 0.35,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  const bokkenWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b5a34,
      roughness: 0.62,
      metalness: 0.05,
    }),
  );
  const scrollTex = track(makePaintedScrollTexture());
  const scrollMat = track(
    new THREE.MeshStandardMaterial({
      map: scrollTex,
      emissive: 0x0d9488,
      emissiveIntensity: 0.22,
      roughness: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  const lanternSpiritMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa7f3d0,
      emissive: 0x34d399,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );

  // Soft contact grounding shadow disc beneath Mira's boots
  const shadowDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.56, 20)),
    mats.contactShadow,
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Root animated body rig (breathes & sways smoothly)
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // 1. Boots & Lower Legs
  const bootGeo = track(new THREE.CylinderGeometry(0.052, 0.062, 0.24, 10));
  const footGeo = track(new THREE.BoxGeometry(0.095, 0.068, 0.2));
  [-1, 1].forEach((side) => {
    const legX = side * 0.105;
    const boot = addNpcOutline(new THREE.Mesh(bootGeo, mats.scoutLeather), outlineMat);
    boot.position.set(legX, 0.14, 0.01);
    boot.castShadow = true;
    bodyRoot.add(boot);

    const foot = addNpcOutline(new THREE.Mesh(footGeo, mats.scoutLeather), outlineMat);
    foot.position.set(legX, 0.036, -0.04);
    foot.castShadow = true;
    bodyRoot.add(foot);
  });

  // 2. Pleated Sanctuary Hakama Skirt (gracefully flared silhouette)
  const hakamaGeo = track(new THREE.CylinderGeometry(0.165, 0.34, 0.76, 16, 4, false));
  const hPos = hakamaGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    const angle = Math.atan2(z, x);
    const pleat = Math.sin(angle * 10) * 0.014 * (0.5 - y / 0.76);
    const rad = Math.hypot(x, z) || 1;
    hPos.setX(i, x + (x / rad) * pleat);
    hPos.setZ(i, z + (z / rad) * pleat);
  }
  hakamaGeo.computeVertexNormals();
  const hakama = addNpcOutline(new THREE.Mesh(hakamaGeo, hakamaMat), outlineMat);
  hakama.position.set(0, 0.56, 0);
  hakama.castShadow = true;
  hakama.receiveShadow = true;
  bodyRoot.add(hakama);

  // Decorative front haori apron split panels
  const panelGeo = track(new THREE.BoxGeometry(0.15, 0.56, 0.025));
  [-1, 1].forEach((side) => {
    const panel = addNpcOutline(new THREE.Mesh(panelGeo, haoriMat), outlineMat);
    panel.position.set(side * 0.135, 0.63, -0.18);
    panel.rotation.z = -side * 0.08;
    panel.rotation.x = -0.12;
    bodyRoot.add(panel);
  });

  // 3. Upper Torso & Layered Instructor Haori Coat
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.94, 0);
  bodyRoot.add(torsoGroup);

  const waistBelt = addNpcOutline(
    new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.175, 0.14, 14)), obiMat),
    outlineMat,
  );
  waistBelt.position.set(0, 0.03, 0);
  torsoGroup.add(waistBelt);

  // Gold Sanctuary Obi Sash Bow at Back
  const bowCenter = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 0.1, 0.08)),
    mats.brassAccent,
  );
  bowCenter.position.set(0, 0.03, 0.18);
  torsoGroup.add(bowCenter);

  [-1, 1].forEach((side) => {
    const bowLoop = addNpcOutline(
      new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.045)), obiMat),
      outlineMat,
    );
    bowLoop.position.set(side * 0.11, 0.03, 0.2);
    bowLoop.rotation.z = side * 0.22;
    bowLoop.rotation.y = -side * 0.26;
    torsoGroup.add(bowLoop);
  });

  // Tailored torso bodice + crossed anime kimono collar
  const chestGeo = track(new THREE.CylinderGeometry(0.155, 0.14, 0.42, 14));
  const chest = addNpcOutline(new THREE.Mesh(chestGeo, haoriMat), outlineMat);
  chest.position.set(0, 0.27, 0);
  chest.scale.set(1.06, 1.0, 0.84);
  chest.castShadow = true;
  torsoGroup.add(chest);

  // Inner white collar V-lapel & emerald broach pin
  const lapelGeo = track(new THREE.BoxGeometry(0.055, 0.24, 0.025));
  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(lapelGeo, hakamaMat);
    lapel.position.set(side * 0.045, 0.36, -0.13);
    lapel.rotation.z = side * 0.32;
    torsoGroup.add(lapel);
  });
  const broach = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.032, 0)), tealTrimMat);
  broach.position.set(0, 0.32, -0.145);
  torsoGroup.add(broach);

  // Flowing back haori cape tail
  const haoriBackGeo = track(new THREE.PlaneGeometry(0.46, 0.82, 6, 8));
  const hbPos = haoriBackGeo.attributes.position;
  for (let i = 0; i < hbPos.count; i++) {
    const x = hbPos.getX(i);
    const y = hbPos.getY(i);
    const v = 0.5 - y / 0.82; // 0 top -> 1 bottom
    hbPos.setX(i, x * (0.72 + v * 0.56));
    hbPos.setZ(i, Math.sin(v * Math.PI * 0.7) * 0.09 + v * 0.16);
  }
  haoriBackGeo.computeVertexNormals();
  const haoriBack = addNpcOutline(new THREE.Mesh(haoriBackGeo, haoriMat), outlineMat);
  haoriBack.position.set(0, 0.08, 0.15);
  haoriBack.castShadow = true;
  torsoGroup.add(haoriBack);

  // 4. Sculpted Neck & True 3D Anime Head Rig (MIRA_HEAD_PALETTE!)
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.06, 0.13, 10)),
    mats.scoutSkin,
  );
  neck.position.set(0, 0.51, -0.01);
  torsoGroup.add(neck);

  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, 0.655, -0.015);
  torsoGroup.add(headAnchor);

  const headRig = createAnimeHeadRig(
    MIRA_HEAD_PALETTE,
    outlineMat,
    mats.scoutSkin,
    mats.brassAccent,
    obiMat,
  );
  headRig.root.scale.setScalar(0.96);
  headRig.setExpression('calm');
  headAnchor.add(headRig.root);

  // Scholar Mira's Ornate Gilded Crescent Hairpin
  const hairpinGroup = new THREE.Group();
  hairpinGroup.position.set(-0.11, 0.095, -0.03);
  hairpinGroup.rotation.set(0.15, 0.35, -0.45);
  const pinBar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.006, 0.004, 0.16, 6)),
    mats.brassAccent,
  );
  pinBar.rotation.z = Math.PI * 0.5;
  hairpinGroup.add(pinBar);
  const pinGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.022, 0)), tealTrimMat);
  pinGem.position.set(-0.04, 0.012, 0);
  hairpinGroup.add(pinGem);
  headRig.root.add(hairpinGroup);

  // 5. Arms, Flowing Kimono Sleeves, Wooden Bokken & Glowing Aether Scroll
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.21, 0.43, 0);
  torsoGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.21, 0.43, 0);
  torsoGroup.add(rightArmPivot);

  const sleeveGeo = track(new THREE.ConeGeometry(0.145, 0.44, 10, 1, false));
  const forearmGeo = track(new THREE.CylinderGeometry(0.036, 0.03, 0.24, 8));
  const handGeo = track(new THREE.SphereGeometry(0.04, 8, 8));

  // Left arm (viewer right): gently cradling unrolled Aether Training Scroll
  const lSleeve = addNpcOutline(new THREE.Mesh(sleeveGeo, haoriMat), outlineMat);
  lSleeve.position.set(-0.02, -0.2, -0.04);
  lSleeve.rotation.set(0.28, 0, -0.14);
  leftArmPivot.add(lSleeve);

  const lForearm = new THREE.Mesh(forearmGeo, mats.scoutSkin);
  lForearm.position.set(-0.02, -0.34, -0.16);
  lForearm.rotation.x = Math.PI * 0.38;
  leftArmPivot.add(lForearm);

  const lHand = new THREE.Mesh(handGeo, mats.scoutSkin);
  lHand.position.set(-0.02, -0.36, -0.27);
  leftArmPivot.add(lHand);

  // Unrolled Aether Training Scroll in Mira's left hand
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(-0.03, -0.34, -0.34);
  scrollGroup.rotation.set(0.32, 0.25, 0.14);
  const scrollSheet = new THREE.Mesh(track(new THREE.PlaneGeometry(0.24, 0.42)), scrollMat);
  scrollGroup.add(scrollSheet);
  const rollerGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8));
  [-0.21, 0.21].forEach((ry) => {
    const roller = new THREE.Mesh(rollerGeo, mats.brassAccent);
    roller.rotation.z = Math.PI * 0.5;
    roller.position.y = ry;
    scrollGroup.add(roller);
  });
  leftArmPivot.add(scrollGroup);

  // Right arm (viewer left): holding wooden Dojo Bokken Katana upright
  const rSleeve = addNpcOutline(new THREE.Mesh(sleeveGeo, haoriMat), outlineMat);
  rSleeve.position.set(0.02, -0.2, -0.03);
  rSleeve.rotation.set(0.18, 0, 0.14);
  rightArmPivot.add(rSleeve);

  const rForearm = new THREE.Mesh(forearmGeo, mats.scoutSkin);
  rForearm.position.set(0.04, -0.35, -0.12);
  rForearm.rotation.x = Math.PI * 0.25;
  rightArmPivot.add(rForearm);

  const rHand = new THREE.Mesh(handGeo, mats.scoutSkin);
  rHand.position.set(0.05, -0.4, -0.21);
  rightArmPivot.add(rHand);

  // Wooden Training Bokken resting calmly in Mira's right hand
  const bokkenGroup = new THREE.Group();
  bokkenGroup.position.set(0.07, -0.39, -0.22);
  bokkenGroup.rotation.set(0.18, 0, -0.08);
  const bokkenBlade = addNpcOutline(
    new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.96, 0.046)), bokkenWoodMat),
    outlineMat,
  );
  bokkenBlade.position.y = 0.28;
  bokkenGroup.add(bokkenBlade);
  const bokkenGuard = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 10)),
    mats.brassAccent,
  );
  bokkenGuard.position.y = -0.18;
  bokkenGroup.add(bokkenGuard);
  const bokkenHilt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.02, 0.26, 8)),
    obiMat,
  );
  bokkenHilt.position.y = -0.31;
  bokkenGroup.add(bokkenHilt);
  rightArmPivot.add(bokkenGroup);

  // 6. Floating Sanctuary Brass Lantern Spirit orbiting calmly beside Mira
  const spiritLanternGroup = new THREE.Group();
  spiritLanternGroup.position.set(0.58, 1.82, -0.15);
  const lanternCore = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.095, 1)),
    lanternSpiritMat,
  );
  spiritLanternGroup.add(lanternCore);
  const lanternRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.145, 0.014, 8, 24)),
    mats.brassAccent,
  );
  lanternRing.rotation.x = Math.PI * 0.42;
  spiritLanternGroup.add(lanternRing);
  const lanternOuterRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.185, 0.008, 6, 24)),
    tealTrimMat,
  );
  lanternOuterRing.rotation.y = Math.PI * 0.35;
  spiritLanternGroup.add(lanternOuterRing);
  group.add(spiritLanternGroup);

  // Reusable math vectors for smooth live head tracking
  const _toPlayer = new THREE.Vector3();
  const _worldPos = new THREE.Vector3();
  const _invQuat = new THREE.Quaternion();
  let smoothedHeadYaw = 0;
  let smoothedHeadPitch = 0;
  let lastExpr: AnimeExpressionId = 'calm';

  const setSunDirection = (dir: THREE.Vector3) => {
    headRig.setSunDirection(dir);
  };

  const update = (dt: number, playerPos: THREE.Vector3, elapsedSec: number) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Gentle anime breathing & haori wind sway
    bodyRoot.position.y = Math.sin(elapsedSec * 1.9) * 0.014;
    haoriBack.rotation.x = 0.06 + Math.sin(elapsedSec * 2.2) * 0.035;
    leftArmPivot.rotation.x = Math.sin(elapsedSec * 1.6) * 0.04;
    rightArmPivot.rotation.x = -Math.sin(elapsedSec * 1.4) * 0.03;

    // Orbiting Sanctuary lantern spirit
    spiritLanternGroup.position.x = 0.56 + Math.cos(elapsedSec * 1.1) * 0.08;
    spiritLanternGroup.position.y = 1.82 + Math.sin(elapsedSec * 2.3) * 0.11;
    spiritLanternGroup.position.z = -0.14 + Math.sin(elapsedSec * 1.1) * 0.08;
    lanternCore.rotation.y = elapsedSec * 1.4;
    lanternRing.rotation.z = elapsedSec * 1.1;
    lanternOuterRing.rotation.x = elapsedSec * 0.85;

    // Smooth head & parallax eye tracking toward Kael when nearby
    group.getWorldPosition(_worldPos);
    _toPlayer.copy(playerPos).sub(_worldPos);
    const dist = _toPlayer.length();

    let targetYaw = Math.sin(elapsedSec * 0.45) * 0.08;
    let targetPitch = 0;
    let eyeX = 0;
    let eyeY = 0;

    if (dist < 26 && dist > 0.4) {
      // Transform vector to Mira's local space (her face looks along -Z)
      _invQuat.copy(group.quaternion).invert();
      _toPlayer.applyQuaternion(_invQuat);
      // In local space where forward is -Z, yaw toward player is atan2(-x, -z)
      const rawYaw = Math.atan2(-_toPlayer.x, -_toPlayer.z);
      if (Math.abs(rawYaw) < 1.35) {
        targetYaw = THREE.MathUtils.clamp(rawYaw * 0.68, -0.62, 0.62);
        const horiz = Math.max(0.5, Math.hypot(_toPlayer.x, _toPlayer.z));
        const rawPitch = Math.atan2(_toPlayer.y - 1.55, horiz);
        targetPitch = THREE.MathUtils.clamp(rawPitch * 0.55, -0.32, 0.36);
        eyeX = THREE.MathUtils.clamp(rawYaw * 0.55, -0.75, 0.75);
        eyeY = THREE.MathUtils.clamp(rawPitch * 0.6, -0.5, 0.5);
      }
    }

    const alpha = 1 - Math.exp(-5.5 * safeDt);
    smoothedHeadYaw += (targetYaw - smoothedHeadYaw) * alpha;
    smoothedHeadPitch += (targetPitch - smoothedHeadPitch) * alpha;

    headAnchor.rotation.y = smoothedHeadYaw;
    headAnchor.rotation.x = smoothedHeadPitch;

    // Warm encouraging smile when Kael stands close in the dojo
    const desiredExpr: AnimeExpressionId = dist < 9.5 ? 'smirk' : 'calm';
    if (desiredExpr !== lastExpr) {
      headRig.setExpression(desiredExpr);
      lastExpr = desiredExpr;
    }

    headRig.update(safeDt, 0.6, true, false, 0, 0, elapsedSec * 1.4, true, eyeX, eyeY);
  };

  const dispose = () => {
    headRig.dispose();
    for (const d of disposables) d.dispose();
  };

  return { group, headRig, setSunDirection, update, dispose };
}

// ---------------------------------------------------------------------------
// 3. ACADEMY MASTER BOSS 3D ANIME PORTRAIT HEAD & SHATTERED-CROWN VISOR
// ---------------------------------------------------------------------------

export interface AcademyMasterPortraitHead {
  root: THREE.Group;
  headRig: AnimeHeadRig;
  update: (dt: number, enraged: boolean, elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Builds an imposing studio-anime sculpted head & half-shattered gilded obsidian
 * Sanctum visor crown for Academy Master bosses!
 */
export function createAcademyMasterPortraitHead(
  mats: GameMaterialLibrary,
  scale = 1.0,
): AcademyMasterPortraitHead {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const headRig = createAnimeHeadRig(
    MASTER_HEAD_PALETTE,
    mats.characterInkOutline,
    mats.scoutSkin,
    mats.brassAccent,
    mats.masterCloak,
  );
  headRig.setExpression('smirk');
  root.add(headRig.root);

  // Half-shattered gilded obsidian Sanctum brow visor & ceremonial crescent horns
  const visorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161224,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const sigilGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xa855f7,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );

  // Swept asymmetrical half-mask crest framing upper forehead (keeps eyes visible!)
  const browCrown = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.145, 0.016, 8, 22, Math.PI * 0.92)),
    visorMat,
  );
  browCrown.position.set(0, 0.095, -0.015);
  browCrown.rotation.set(Math.PI * 0.56, 0, Math.PI * 0.04);
  headRig.root.add(browCrown);

  // Twin sweeping gilded obsidian ceremonial crown horns
  const hornGeo = track(new THREE.ConeGeometry(0.022, 0.19, 6));
  [-1, 1].forEach((side) => {
    const horn = new THREE.Mesh(hornGeo, mats.brassAccent);
    horn.position.set(side * 0.115, 0.165, -0.06);
    horn.rotation.set(-0.34, 0, -side * 0.46);
    headRig.root.add(horn);

    const innerBlade = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.014, 0.12, 5)),
      visorMat,
    );
    innerBlade.position.set(side * 0.078, 0.15, -0.085);
    innerBlade.rotation.set(-0.22, 0, -side * 0.24);
    headRig.root.add(innerBlade);
  });

  // Glowing Sanctum diamond forehead sigil
  const foreheadSigil = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.022, 0)),
    sigilGlowMat,
  );
  foreheadSigil.scale.set(0.7, 1.35, 0.45);
  foreheadSigil.position.set(0, 0.096, -0.148);
  headRig.root.add(foreheadSigil);

  let currentExpr: AnimeExpressionId = 'smirk';
  const update = (dt: number, enraged: boolean, elapsedSec: number) => {
    const desired: AnimeExpressionId = enraged ? 'awaken' : 'smirk';
    if (desired !== currentExpr) {
      headRig.setExpression(desired);
      currentExpr = desired;
    }
    sigilGlowMat.emissiveIntensity = enraged
      ? 2.2 + Math.sin(elapsedSec * 9) * 0.6
      : 1.2 + Math.sin(elapsedSec * 3) * 0.3;
    headRig.update(dt, enraged ? 18 : 4, true, enraged, 0, 0, elapsedSec * 2.5, !enraged, 0, 0);
  };

  const dispose = () => {
    headRig.dispose();
    for (const d of disposables) d.dispose();
  };

  return { root, headRig, update, dispose };
}

// ---------------------------------------------------------------------------
// 4. ANIMATED DOJO SHRINE ATMOSPHERE PROPS (WIND CHIMES, RUNE HALO, LANTERNS)
// ---------------------------------------------------------------------------

export interface DojoShrineAtmosphereRig {
  group: THREE.Group;
  update: (dt: number, elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Creates a bespoke Sanctuary Dojo shrine vignette flanking Instructor Mira:
 * a lacquered vermilion wind-chime rack with swaying silk talismans, a rotating
 * translucent cyan Aether training ring hovering over a stone plinth, and warm
 * glowing shrine paper lanterns.
 */
export function createDojoShrineAtmosphereProps(
  mats: GameMaterialLibrary,
): DojoShrineAtmosphereRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const group = new THREE.Group();
  group.name = 'dojo_shrine_atmosphere_props';

  const talismanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.16,
      roughness: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  const runeRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const paperLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.15,
      roughness: 0.6,
    }),
  );

  // 1. Stone Plinth with Hovering Rotating Sanctuary Aether Rune Ring
  const plinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.62, 0.78, 0.56, 8)),
    mats.stoneWall,
  );
  plinth.position.set(1.65, 0.28, -0.35);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const runeGroup = new THREE.Group();
  runeGroup.position.set(1.65, 1.48, -0.35);
  const outerRune = new THREE.Mesh(
    track(new THREE.RingGeometry(0.46, 0.54, 24)),
    runeRingMat,
  );
  runeGroup.add(outerRune);
  const innerRune = new THREE.Mesh(
    track(new THREE.RingGeometry(0.26, 0.31, 6)),
    runeRingMat,
  );
  runeGroup.add(innerRune);
  const crystalCore = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.14, 0)),
    mats.aetherCore,
  );
  runeGroup.add(crystalCore);
  group.add(runeGroup);

  // 2. Lacquered Vermilion Wind-Chime Stand with 4 Swaying Silk Talismans
  const standGroup = new THREE.Group();
  standGroup.position.set(-1.55, 0, -0.45);
  const postGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 2.35, 8));
  [-0.78, 0.78].forEach((px) => {
    const post = new THREE.Mesh(postGeo, mats.vermilionWood);
    post.position.set(px, 1.175, 0);
    post.castShadow = true;
    standGroup.add(post);
  });
  const topBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.92, 0.09, 0.11)),
    mats.vermilionWood,
  );
  topBeam.position.set(0, 2.28, 0);
  topBeam.castShadow = true;
  standGroup.add(topBeam);

  const talismans: THREE.Mesh[] = [];
  const chimeGeo = track(new THREE.CylinderGeometry(0.036, 0.045, 0.09, 8));
  const slipGeo = track(new THREE.PlaneGeometry(0.085, 0.34));
  for (let i = 0; i < 4; i++) {
    const cx = -0.54 + i * 0.36;
    const bell = new THREE.Mesh(chimeGeo, mats.brassAccent);
    bell.position.set(cx, 2.12, 0);
    standGroup.add(bell);

    const slip = new THREE.Mesh(slipGeo, talismanMat);
    slip.position.set(cx, 1.88, 0);
    standGroup.add(slip);
    talismans.push(slip);
  }
  group.add(standGroup);

  // 3. Pair of Warm Paper Shrine Lanterns flanking the shrine edge
  const lanterns: THREE.Group[] = [];
  const lanternBodyGeo = track(new THREE.SphereGeometry(0.18, 12, 10));
  const capGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 8));
  [
    { x: -1.65, y: 1.98, z: 0.45 },
    { x: 1.72, y: 1.95, z: 0.48 },
  ].forEach((cfg) => {
    const lGrp = new THREE.Group();
    lGrp.position.set(cfg.x, cfg.y, cfg.z);
    const body = new THREE.Mesh(lanternBodyGeo, paperLanternMat);
    body.scale.set(0.95, 1.25, 0.95);
    lGrp.add(body);
    const topCap = new THREE.Mesh(capGeo, mats.darkTimber);
    topCap.position.y = 0.22;
    lGrp.add(topCap);
    const botCap = new THREE.Mesh(capGeo, mats.darkTimber);
    botCap.position.y = -0.22;
    lGrp.add(botCap);
    group.add(lGrp);
    lanterns.push(lGrp);
  });

  const update = (_dt: number, elapsedSec: number) => {
    runeGroup.position.y = 1.48 + Math.sin(elapsedSec * 2.1) * 0.1;
    outerRune.rotation.z = elapsedSec * 0.65;
    innerRune.rotation.z = -elapsedSec * 1.15;
    crystalCore.rotation.y = elapsedSec * 1.45;
    crystalCore.rotation.x = Math.sin(elapsedSec * 1.2) * 0.25;

    for (let i = 0; i < talismans.length; i++) {
      talismans[i].rotation.x = Math.sin(elapsedSec * 2.6 + i * 0.85) * 0.24;
      talismans[i].rotation.z = Math.cos(elapsedSec * 1.9 + i * 0.6) * 0.12;
    }

    for (let i = 0; i < lanterns.length; i++) {
      lanterns[i].position.y = 1.96 + Math.sin(elapsedSec * 1.8 + i * 1.7) * 0.05;
      lanterns[i].rotation.z = Math.sin(elapsedSec * 1.3 + i) * 0.06;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, update, dispose };
}
