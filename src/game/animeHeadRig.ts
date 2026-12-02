import * as THREE from 'three';
import {
  createAnimeFaceSdfDataTexture,
  createAnimeFaceShaderMaterial,
  createAnimeHairAngelRingMaterial,
  createAnimeLineFeatureMaterial,
  createAnimeScleraMaterial,
  createAnimeSkinBaseTexture,
  createParallaxAnimeEyeMaterial,
  type AnimeExpressionId,
  type AnimeFaceShaderUniforms,
  type AnimeHairShaderUniforms,
  type ParallaxAnimeEyeUniforms,
} from './animeFaceShader';
import { stepSpring } from './physics';

/**
 * ============================================================================
 * ASHEN VOW — TRUE 3D SCULPTED ANIME PROTAGONIST HEAD, EYES, HAIR & EXPRESSION RIG
 * ============================================================================
 * Replaces flat painted-egg faces with a genuine AAA studio-anime 3D head:
 *  1. High-resolution anatomically sculpted anime craniofacial topology (56x42)
 *     with recessed orbital eye sockets, brow ridge, cheekbones, sharp anime nose
 *     bridge + tip, delicate philtrum/lip contour, crisp V-jaw & chin, plus
 *     transferred smoothed anime vertex normals (zero ugly crease shadows!).
 *  2. Sculpted 3D anime ears with helix/concha contour + Kael's gilded crescent
 *     hunter earring with crimson silk tassel on left ear.
 *  3. True 6-Layer 3D Articulated Eye Assemblies (left & right):
 *     - Curved 3D pearl sclera dome
 *     - Recessed 3D convex cornea/iris disc driven by Parallax Jewel Eye Shader
 *     - Animated 3D upper eyelid skin hood (smooth blinks & fierce squints!)
 *     - Swept 3D winged upper eyelash ribbon with anime outer wing & lash spikes
 *     - 3D double-eyelid crease arc + crisp lower outer lash accent
 *     - Dynamic eye micro-saccades & camera/target gaze tracking!
 *  4. True 3D Sculpted Tapered Eyebrows (animated tilt/lift per expression!).
 *  5. True 3D Expressive Anime Mouth (5 live states: calm, focused, fierce shout
 *     with anime teeth/interior, confident smirk, pain wince!).
 *  6. Lush 48-Ribbon Layered Studio Anime Hairstyle with Genshin Angel-Ring Shader:
 *     - 11 layered V-parted front bangs (iconic silver-white rebel forelock +
 *       volume crown bangs leaving BOTH glowing crimson-gold eyes 100% framed!)
 *     - 10 cheek-framing jaw locks & sideburns with gentle spring-breeze sway
 *     - 12 voluminous swept crown spikes + expressive twin ahoge
 *     - 15 layered wolf-cut back locks + 3-segment spring-bone high ponytail!
 */

export interface AnimeHeadArchetypePalette {
  name: string;
  skinLight: string;
  skinMid: string;
  skinChin: string;
  shadowColor: number;
  sssColor: number;
  rimColor: number;
  blushColor: number;
  irisTop: number;
  irisMid: number;
  irisBottom: number;
  irisCrescent: number;
  hairBase: number;
  hairMid: number;
  hairShadow: number;
  hairHighlight: number;
  hairRim: number;
  streakBase: number;
  streakMid: number;
  streakShadow: number;
  streakHighlight: number;
  hasScar: boolean;
  hasEarring: boolean;
  hasPonytail: boolean;
  ponytailStyle?: 'high_hunter' | 'twin_braid' | 'master_flowing';
  hairTieColor: number;
  earringGemColor: number;
}

export const KAEL_HEAD_PALETTE: AnimeHeadArchetypePalette = {
  name: 'Kael',
  skinLight: '#fff0e4',
  skinMid: '#fde3d0',
  skinChin: '#f2c8ae',
  shadowColor: 0xdca59b,
  sssColor: 0xf4967e,
  rimColor: 0xfff0dc,
  blushColor: 0xf07882,
  irisTop: 0x260715,
  irisMid: 0xdc2626,
  irisBottom: 0xf59e0b,
  irisCrescent: 0xfef08a,
  hairBase: 0x161c38,
  hairMid: 0x26325e,
  hairShadow: 0x0a0d1c,
  hairHighlight: 0x7cb3ff,
  hairRim: 0x93c5fd,
  streakBase: 0xe2ecfb,
  streakMid: 0xf8faff,
  streakShadow: 0x899ec6,
  streakHighlight: 0xffffff,
  hasScar: true,
  hasEarring: true,
  hasPonytail: true,
  ponytailStyle: 'high_hunter',
  hairTieColor: 0xdc2626,
  earringGemColor: 0xdc2626,
};

export const MIRA_HEAD_PALETTE: AnimeHeadArchetypePalette = {
  name: 'Mira',
  skinLight: '#fff3ea',
  skinMid: '#fee8da',
  skinChin: '#f4d0bc',
  shadowColor: 0xdcaab0,
  sssColor: 0xf6a094,
  rimColor: 0xfff5ec,
  blushColor: 0xf48494,
  irisTop: 0x06302b,
  irisMid: 0x10b981,
  irisBottom: 0x6ee7b7,
  irisCrescent: 0xfef08a,
  hairBase: 0x453b6e,
  hairMid: 0x65579c,
  hairShadow: 0x241d42,
  hairHighlight: 0xd8b4fe,
  hairRim: 0xf5d0fe,
  streakBase: 0xe8e2ff,
  streakMid: 0xf8f5ff,
  streakShadow: 0x9c92c8,
  streakHighlight: 0xffffff,
  hasScar: false,
  hasEarring: true,
  hasPonytail: true,
  ponytailStyle: 'twin_braid',
  hairTieColor: 0x38bdf8,
  earringGemColor: 0x34d399,
};

export const MASTER_HEAD_PALETTE: AnimeHeadArchetypePalette = {
  name: 'Grandmaster',
  skinLight: '#f6e7dc',
  skinMid: '#ecd3c3',
  skinChin: '#dbb6a2',
  shadowColor: 0xc2929a,
  sssColor: 0xe4847a,
  rimColor: 0xfde68a,
  blushColor: 0xd86874,
  irisTop: 0x1e0b36,
  irisMid: 0x9333ea,
  irisBottom: 0xf59e0b,
  irisCrescent: 0xfef08a,
  hairBase: 0xdbe4f4,
  hairMid: 0xf4f7ff,
  hairShadow: 0x7a88a8,
  hairHighlight: 0xffffff,
  hairRim: 0xfde68a,
  streakBase: 0x991b1b,
  streakMid: 0xdc2626,
  streakShadow: 0x450a0a,
  streakHighlight: 0xfca5a5,
  hasScar: true,
  hasEarring: false,
  hasPonytail: true,
  ponytailStyle: 'master_flowing',
  hairTieColor: 0xfbbf24,
  earringGemColor: 0xfbbf24,
};

export interface AnimeExpressionPose {
  leftBrowY: number;
  rightBrowY: number;
  leftBrowTilt: number;
  rightBrowTilt: number;
  eyelidClose: number;
  pupilScale: number;
  blushStrength: number;
  mouthVariant: 'calm' | 'smirk' | 'grit' | 'shout' | 'wince';
  awakenGlow: number;
}

/**
 * Pure deterministic expression pose lookup — exported so unit tests can verify
 * every expression state without WebGL.
 */
export function getAnimeExpressionPose(expr: AnimeExpressionId): AnimeExpressionPose {
  switch (expr) {
    case 'focused':
      return {
        leftBrowY: -0.004,
        rightBrowY: -0.004,
        leftBrowTilt: -0.14,
        rightBrowTilt: 0.14,
        eyelidClose: 0.14,
        pupilScale: 0.94,
        blushStrength: 0.2,
        mouthVariant: 'grit',
        awakenGlow: 0.18,
      };
    case 'fierce':
      return {
        leftBrowY: -0.0085,
        rightBrowY: -0.0085,
        leftBrowTilt: -0.28,
        rightBrowTilt: 0.28,
        eyelidClose: 0.22,
        pupilScale: 0.86,
        blushStrength: 0.34,
        mouthVariant: 'shout',
        awakenGlow: 0.52,
      };
    case 'smirk':
      return {
        leftBrowY: 0.003,
        rightBrowY: -0.003,
        leftBrowTilt: 0.06,
        rightBrowTilt: 0.14,
        eyelidClose: 0.12,
        pupilScale: 0.96,
        blushStrength: 0.28,
        mouthVariant: 'smirk',
        awakenGlow: 0.12,
      };
    case 'awaken':
      return {
        leftBrowY: -0.007,
        rightBrowY: -0.007,
        leftBrowTilt: -0.24,
        rightBrowTilt: 0.24,
        eyelidClose: 0.04,
        pupilScale: 0.78,
        blushStrength: 0.3,
        mouthVariant: 'shout',
        awakenGlow: 1.0,
      };
    case 'hurt':
      return {
        leftBrowY: 0.005,
        rightBrowY: 0.005,
        leftBrowTilt: 0.22,
        rightBrowTilt: -0.22,
        eyelidClose: 0.56,
        pupilScale: 0.82,
        blushStrength: 0.42,
        mouthVariant: 'wince',
        awakenGlow: 0.0,
      };
    case 'calm':
    default:
      return {
        leftBrowY: 0.0,
        rightBrowY: 0.0,
        leftBrowTilt: -0.05,
        rightBrowTilt: 0.05,
        eyelidClose: 0.0,
        pupilScale: 1.0,
        blushStrength: 0.22,
        mouthVariant: 'calm',
        awakenGlow: 0.08,
      };
  }
}

export interface AnimeHeadRig {
  root: THREE.Group;
  craniumMesh: THREE.Mesh;
  ponytailRoot: THREE.Group;
  ponytailMid: THREE.Group;
  ponytailTip: THREE.Group;
  faceUniforms: AnimeFaceShaderUniforms;
  eyeUniforms: ParallaxAnimeEyeUniforms;
  hairUniforms: AnimeHairShaderUniforms;
  streakUniforms: AnimeHairShaderUniforms;
  setExpression: (expr: AnimeExpressionId) => void;
  setAuraColor: (hex: number, strength?: number) => void;
  setSunDirection: (dir: THREE.Vector3) => void;
  triggerHitFlash: () => void;
  update: (
    dt: number,
    speed: number,
    grounded: boolean,
    boosting: boolean,
    velY: number,
    yawRate: number,
    walkPhase: number,
    isIdle: boolean,
    eyeTargetX?: number,
    eyeTargetY?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Helper: Adds clean subtle character back-face outline mesh (respecting distance-clamped shader).
 */
function wrapOutline(mesh: THREE.Mesh, outlineMat?: THREE.Material, scale = 1.0): THREE.Mesh {
  if (!outlineMat) return mesh;
  const out = new THREE.Mesh(mesh.geometry, outlineMat);
  if (scale !== 1.0) out.scale.setScalar(scale);
  out.renderOrder = -1;
  mesh.add(out);
  return mesh;
}

/**
 * Builds the 56x42 Anatomically Sculpted AAA Anime Protagonist Head Geometry!
 * Coordinate system:
 *   - Front face looks along -Z
 *   - Top of head is +Y, chin is -Y
 *   - Character's right cheek (viewer-left) is +X, character's left cheek (viewer-right) is -X
 *
 * Sculpted anatomical landmarks:
 *   - Soft oval forehead & temple curve
 *   - Recessed 3D orbital eye sockets so 3D eyes seat deep & naturally behind lashes
 *   - Sculpted brow ridge & high soft anime cheekbones
 *   - Crisp 3D anime nose bridge + sharp nose tip + underside shadow groove
 *   - Delicate V-tapered anime jawline & pointed chin (NOT a fat sphere!)
 *   - Subtle philtrum & lip cushion behind the 3D mouth line
 *   - Idealized transferred vertex normals across front face for flawless rim & SDF shading!
 */
export function buildSculptedAnimeCraniumGeo(radius = 0.146): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 56, 42);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / radius;
    const ny = v.y / radius;
    const nz = v.z / radius;

    // Base heroic Genshin / MAPPA anime craniofacial aspect ratio
    let x = v.x * 0.94;
    let y = v.y * 0.98;
    let z = v.z * 0.96;

    // 1. Soft Curved Anime Cheek & Short Refined V-Jaw (sleek shonen anime silhouette!)
    if (ny < -0.05) {
      const jawT = Math.min(1, (-0.05 - ny) / 0.95);
      const cheekRound = Math.exp(-Math.pow((ny + 0.22) / 0.22, 2)) * 0.052;
      const xTaper = 1.0 - Math.pow(jawT, 1.82) * 0.48 + cheekRound;
      const zTaper = 1.0 - Math.pow(jawT, 1.85) * 0.22;
      x *= xTaper;
      z *= zTaper;

      // Short refined chin bottom sitting cleanly ~0.036m below mouth
      y *= 1.0 - Math.pow(jawT, 1.6) * 0.19;

      // Subtle forward chin contour on front face (nz < 0)
      if (nz < 0) {
        const chinFront = Math.max(0, -nz);
        const chinCurve = Math.sin(jawT * Math.PI);
        z -= chinCurve * radius * 0.032 * chinFront;
      }
    }

    // 2. Softly flatten front facial mask plane so 3D eyes & brows align harmoniously
    if (nz < -0.22 && ny > -0.68 && ny < 0.58) {
      const frontMask = Math.max(0, (-nz - 0.22) / 0.78);
      const centerMask = Math.max(0, 1.0 - Math.pow(Math.abs(nx) / 0.82, 2));
      z += frontMask * centerMask * radius * 0.068;
    }

    // 3. Recessed 3D Orbital Eye Sockets (seats the 3D sclera & iris naturally inside the skull!)
    if (nz < -0.35) {
      const frontFactor = Math.max(0, (-nz - 0.35) / 0.65);
      for (const side of [-1, 1]) {
        const edx = (nx - side * 0.34) / 0.22;
        const edy = (ny - 0.01) / 0.16;
        const ed2 = edx * edx + edy * edy;
        if (ed2 < 1.0) {
          const recess = Math.pow(1.0 - ed2, 1.45);
          z += recess * frontFactor * radius * 0.078;
        }
      }
    }

    // 4. Subtle Anime Brow Ridge right above eye sockets
    if (nz < -0.4 && ny > 0.12 && ny < 0.34) {
      const browVert = Math.exp(-Math.pow((ny - 0.22) / 0.07, 2));
      const browHoriz = Math.exp(-Math.pow(Math.abs(nx) / 0.56, 2));
      z -= browVert * browHoriz * Math.max(0, -nz) * radius * 0.022;
    }

    // 5. Crisp Sculpted 3D Anime Nose Bridge & Sharp Tip (visible in 3/4 & profile views!)
    if (nz < -0.5) {
      const noseDx = Math.abs(nx) / 0.12;
      const noseDy = (ny + 0.16) / 0.22;
      if (noseDx < 1.0 && Math.abs(noseDy) < 1.0) {
        const bridgeProfile = Math.cos(noseDx * Math.PI * 0.5) * Math.cos(noseDy * Math.PI * 0.5);
        // Peak sharply near nose tip (ny ≈ -0.24), taper smoothly into brow bridge above
        const tipShape = noseDy < 0 ? 1.35 * (1.0 + noseDy * 0.45) : 0.68;
        z -= Math.max(0, bridgeProfile * tipShape) * radius * 0.125;
      }
      // Subtle under-nose notch into philtrum (ny ≈ -0.34)
      const philDx = Math.abs(nx) / 0.1;
      const philDy = (ny + 0.36) / 0.06;
      if (philDx < 1.0 && Math.abs(philDy) < 1.0) {
        z += Math.cos(philDx * Math.PI * 0.5) * Math.cos(philDy * Math.PI * 0.5) * radius * 0.018;
      }
    }

    // 6. Delicate Sculpted Upper & Lower Lip Contour (gives gorgeous 3/4 anime profile!)
    if (nz < -0.55) {
      const lipDx = Math.abs(nx) / 0.19;
      const upperLipDy = (ny + 0.44) / 0.055;
      if (lipDx < 1.0 && Math.abs(upperLipDy) < 1.0) {
        z -= Math.cos(lipDx * Math.PI * 0.5) * Math.cos(upperLipDy * Math.PI * 0.5) * radius * 0.032;
      }
      const lowerLipDy = (ny + 0.52) / 0.05;
      if (lipDx < 0.85 && Math.abs(lowerLipDy) < 1.0) {
        z -= Math.cos((lipDx / 0.85) * Math.PI * 0.5) * Math.cos(lowerLipDy * Math.PI * 0.5) * radius * 0.026;
      }
    }

    // 7. Gentle High Anime Cheekbone Polish (soft fullness under outer eyes)
    if (nz < -0.2) {
      for (const side of [-1, 1]) {
        const cdx = (nx - side * 0.54) / 0.28;
        const cdy = (ny + 0.16) / 0.22;
        const cd2 = cdx * cdx + cdy * cdy;
        if (cd2 < 1.0) {
          const cheekLift = (1.0 - cd2) * Math.max(0, -nz);
          z -= cheekLift * radius * 0.026;
          x += side * cheekLift * radius * 0.016;
        }
      }
    }

    pos.setXYZ(i, x, y, z);

    // Clean Front-Planar UV Mapping aligned pixel-perfectly to SDF & skin albedo!
    // Viewer-left (+X) -> u < 0.5; Viewer-right (-X) -> u > 0.5; Top (+Y) -> v > 0.5; Chin (-Y) -> v < 0.5
    const vCoord = THREE.MathUtils.clamp(0.5 + y / (radius * 2.28), 0.02, 0.98);
    let uCoord = THREE.MathUtils.clamp(0.5 - x / (radius * 1.92), 0.02, 0.98);
    if (z > radius * 0.05) {
      const backT = Math.min(1, (z - radius * 0.05) / (radius * 0.25));
      const edgeU = x >= 0 ? 0.02 : 0.98;
      uCoord = THREE.MathUtils.lerp(uCoord, edgeU, backT);
    }
    uv.setXY(i, uCoord, vCoord);
  }

  geo.computeVertexNormals();

  // Studio Anime Secret Sauce: Blend front-face normals toward an idealized smooth
  // radial sphere normal centered inside the head! Prevents sharp shadows on nose/sockets.
  const norm = geo.attributes.normal;
  const idealN = new THREE.Vector3();
  const curN = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    curN.fromBufferAttribute(norm, i);
    idealN.set(v.x * 0.95, v.y * 0.78, v.z * 1.15).normalize();
    const frontBlend = v.z < 0 ? Math.min(0.84, (-v.z / radius) * 0.92) : 0.25;
    curN.lerp(idealN, frontBlend).normalize();
    norm.setXYZ(i, curN.x, curN.y, curN.z);
  }

  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a Sculpted 3D Anime Ear (curved outer helix, inner concha recess, delicate lobe).
 */
function buildSculptedAnimeEarGeo(side: -1 | 1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.024);
  shape.bezierCurveTo(0.016, -0.026, 0.025, -0.008, 0.023, 0.015);
  shape.bezierCurveTo(0.021, 0.032, 0.006, 0.036, -0.006, 0.028);
  shape.bezierCurveTo(-0.012, 0.018, -0.012, -0.014, 0, -0.024);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0038,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.0045);

  // Bend ear naturally outward & slightly back along skull contour
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const cup = Math.max(0, px / 0.025) * 0.009;
    pos.setXYZ(i, px * side, py, pz + cup);
  }
  if (side < 0) {
    // Flip winding when mirrored along X so normals point cleanly outward
    const idx = geo.index;
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const tmp = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, tmp);
      }
      idx.needsUpdate = true;
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
        pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        pos.setXYZ(i + 2, x1, y1, z1);
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a Curved 3D Sclera Dome seated cleanly inside the sculpted orbital eye socket.
 */
function buildCurvedScleraGeo(width: number, height: number, curvature = 0.018): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 14, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5); // -1 .. 1
    const ny = y / (height * 0.5); // -1 .. 1

    // Almond anime eye contour shaping (tapers inner & outer corners cleanly!)
    const r = Math.hypot(nx * 0.92, ny * 1.04);
    let sx = x;
    let sy = y;
    if (r > 0.85) {
      const pull = 0.85 / Math.max(0.85, r);
      sx *= THREE.MathUtils.lerp(1, pull, 0.72);
      sy *= THREE.MathUtils.lerp(1, pull, 0.82);
    }

    // Wrap gently around the curved eyeball surface (front faces -Z)
    const curveZ = (nx * nx * 0.75 + ny * ny * 0.55) * curvature;
    pos.setXYZ(i, sx, sy, curveZ);
  }
  // Flip plane to face -Z (Kael's forward direction)
  geo.rotateY(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a Convex 3D Cornea/Iris Disc mapped cleanly to [0..1]x[0..1] UVs
 * for the Parallax Jewel Anime Eye Shader.
 */
function buildConvexIrisGeo(rx: number, ry: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(rx * 2, ry * 2, 12, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / rx;
    const ny = y / ry;
    const d2 = Math.min(1, nx * nx + ny * ny);
    // Gentle dome bulge facing -Z after Y-flip
    const z = (1 - d2) * 0.0055;
    pos.setXYZ(i, x, y, z);
  }
  geo.rotateY(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a Swept 3D Tapered Ribbon along a 3D CatmullRomCurve3 — used for
 * razor-crisp 3D Winged Upper Eyelashes, Lower Lashes, Double-Eyelid Creases,
 * Tapered Anime Eyebrows, and 3D Mouth Contours!
 */
function buildTaperedStrokeRibbonGeo(
  points: THREE.Vector3[],
  widthProfile: (t: number) => number,
  thickness = 0.0035,
  segs = 14,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = new THREE.Vector3(0, 0, -1);
  const bitan = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan).normalize();

    bitan.crossVectors(tan, fwd);
    if (bitan.lengthSq() < 0.0001) bitan.copy(up);
    bitan.normalize();
    norm.crossVectors(bitan, tan).normalize();

    const hw = Math.max(0.0004, widthProfile(t) * 0.5);
    const ht = thickness * 0.5;

    // 4-point beveled diamond cross-section so stroke reads crisply from ALL angles!
    const ring: [number, number][] = [
      [0, ht],
      [hw, 0],
      [0, -ht],
      [-hw, 0],
    ];
    for (let j = 0; j < 4; j++) {
      const [bOff, nOff] = ring[j];
      positions.push(
        pt.x + bitan.x * bOff + norm.x * nOff,
        pt.y + bitan.y * bOff + norm.y * nOff,
        pt.z + bitan.z * bOff + norm.z * nOff,
      );
      uvs.push(j / 4, t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const jn = (j + 1) % 4;
      indices.push(r0 + j, r1 + j, r0 + jn, r0 + jn, r1 + j, r1 + jn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a Blade-Tapered Studio Anime Hair Lock Ribbon (Genshin / Ufotable diamond cross-section
 * with central specular spine ridge and razor-pointed curved tip!).
 */
export function buildStudioHairRibbonGeo(
  points: THREE.Vector3[],
  baseWidth: number,
  thickness: number,
  centerRef = new THREE.Vector3(0, 0.19, 0.015),
  segs = 12,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const ringVerts = 6; // hex-diamond anime lock cross-section for silky Angel-Ring specular!
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const outNormal = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const trueNormal = new THREE.Vector3();
  const vx = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent).normalize();

    outNormal.subVectors(pt, centerRef);
    if (outNormal.lengthSq() < 0.0001) outNormal.set(0, 0, -1);
    outNormal.normalize();

    sideVec.crossVectors(tangent, outNormal);
    if (sideVec.lengthSq() < 0.0001) {
      sideVec.crossVectors(tangent, new THREE.Vector3(0, 1, 0));
    }
    sideVec.normalize();
    trueNormal.crossVectors(sideVec, tangent).normalize();

    // Classic anime lock taper: full root -> graceful mid-swell -> needle-sharp blade tip!
    const widthScale =
      t < 0.22
        ? 0.78 + (t / 0.22) * 0.3
        : Math.pow(Math.max(0.015, 1.0 - (t - 0.22) / 0.78), 0.9);
    const thickScale = Math.pow(Math.max(0.025, 1.0 - t), 0.72);

    const hw = baseWidth * 0.5 * widthScale;
    const ht = thickness * 0.5 * thickScale;

    const ringOffsets: [number, number][] = [
      [0, ht * 1.2],
      [hw * 0.62, ht * 0.52],
      [hw, -ht * 0.15],
      [0, -ht * 0.85],
      [-hw, -ht * 0.15],
      [-hw * 0.62, ht * 0.52],
    ];

    for (let j = 0; j < ringVerts; j++) {
      const [sOff, nOff] = ringOffsets[j];
      vx.copy(pt).addScaledVector(sideVec, sOff).addScaledVector(trueNormal, nOff);
      positions.push(vx.x, vx.y, vx.z);
      uvs.push(j / ringVerts, t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const row0 = i * ringVerts;
    const row1 = (i + 1) * ringVerts;
    for (let j = 0; j < ringVerts; j++) {
      const jNext = (j + 1) % ringVerts;
      const a = row0 + j;
      const b = row0 + jNext;
      const c = row1 + jNext;
      const d = row1 + j;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates a Complete Studio-Grade 3D Sculpted Anime Head, Multi-Layer 3D Eyes,
 * 3D Winged Lashes, 3D Articulated Brows, 5-Expression 3D Mouth, Sculpted Ears,
 * Hunter Earring & 48-Ribbon Angel-Ring Hair Assembly!
 */
export function createAnimeHeadRig(
  palette: AnimeHeadArchetypePalette,
  outlineMat?: THREE.Material,
  skinNeckMat?: THREE.Material,
  brassMat?: THREE.Material,
  scarfMat?: THREE.Material,
): AnimeHeadRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const root = new THREE.Group();

  // 1. Create dedicated SDF Face, Parallax Eye, Angel-Ring Hair & Line Feature Shaders
  const sdfTex = track(createAnimeFaceSdfDataTexture(256));
  const skinBaseTex = track(
    createAnimeSkinBaseTexture({
      skinLight: palette.skinLight,
      skinMid: palette.skinMid,
      skinChin: palette.skinChin,
      hasScar: palette.hasScar,
    }),
  );

  const faceShader = createAnimeFaceShaderMaterial({
    baseMap: skinBaseTex,
    sdfMap: sdfTex,
    shadowColor: palette.shadowColor,
    sssColor: palette.sssColor,
    rimColor: palette.rimColor,
    blushColor: palette.blushColor,
  });
  track(faceShader.material);

  const eyeShader = createParallaxAnimeEyeMaterial({
    irisTop: palette.irisTop,
    irisMid: palette.irisMid,
    irisBottom: palette.irisBottom,
    crescent: palette.irisCrescent,
  });
  track(eyeShader.material);

  const hairShader = createAnimeHairAngelRingMaterial({
    baseColor: palette.hairBase,
    midColor: palette.hairMid,
    shadowColor: palette.hairShadow,
    highlightColor: palette.hairHighlight,
    rimColor: palette.hairRim,
  });
  track(hairShader.material);

  const streakShader = createAnimeHairAngelRingMaterial({
    baseColor: palette.streakBase,
    midColor: palette.streakMid,
    shadowColor: palette.streakShadow,
    highlightColor: palette.streakHighlight,
    rimColor: 0xffffff,
  });
  track(streakShader.material);

  const scleraMat = track(createAnimeScleraMaterial());
  const lashMat = track(createAnimeLineFeatureMaterial(0x110c1c));
  const browMat = track(createAnimeLineFeatureMaterial(palette.hairShadow));
  const creaseMat = track(createAnimeLineFeatureMaterial(0x7c4a46));
  const mouthLineMat = track(createAnimeLineFeatureMaterial(0x522628));
  const mouthInteriorMat = track(createAnimeLineFeatureMaterial(0x7a1c28));
  const teethMat = track(createAnimeLineFeatureMaterial(0xfefefe));
  const eyelidSkinMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.skinMid),
      side: THREE.DoubleSide,
    }),
  );
  const hairTieMat =
    scarfMat ??
    track(
      new THREE.MeshStandardMaterial({
        color: palette.hairTieColor,
        roughness: 0.6,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    );
  const goldMat =
    brassMat ??
    track(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.3,
        metalness: 0.72,
      }),
    );
  const earringGemMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.earringGemColor,
      emissive: palette.earringGemColor,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.2,
    }),
  );

  // 2. Sculpted Neck + Anatomical Anime Cranium (radius = 0.146m for heroic 7.2-head anime read!)
  const neckMat = skinNeckMat ?? faceShader.material;
  const neckGeo = track(new THREE.CylinderGeometry(0.043, 0.056, 0.135, 14));
  const neck = wrapOutline(new THREE.Mesh(neckGeo, neckMat), outlineMat);
  neck.position.set(0, 0.038, 0.008);
  root.add(neck);

  // Subtle warm neck cast shadow collar right beneath the chin!
  const chinShadowGeo = track(new THREE.CylinderGeometry(0.045, 0.049, 0.036, 14, 1, true));
  const chinShadowMat = track(
    new THREE.MeshBasicMaterial({
      color: palette.shadowColor,
      transparent: true,
      opacity: 0.45,
    }),
  );
  const chinShadow = new THREE.Mesh(chinShadowGeo, chinShadowMat);
  chinShadow.position.set(0, 0.074, 0.008);
  root.add(chinShadow);

  const headRadius = 0.146;
  const craniumGeo = track(buildSculptedAnimeCraniumGeo(headRadius));
  const craniumMesh = wrapOutline(new THREE.Mesh(craniumGeo, faceShader.material), outlineMat);
  craniumMesh.position.set(0, 0.19, 0);
  craniumMesh.scale.set(1.01, 0.98, 0.98);
  craniumMesh.castShadow = true;
  root.add(craniumMesh);

  // Subtle sculpted anime nose-tip cel shadow accent aligned on golden facial ratio (y = 0.144)
  const noseAccent = new THREE.Mesh(
    track(
      buildTaperedStrokeRibbonGeo(
        [
          new THREE.Vector3(-0.002, 0.147, -0.14),
          new THREE.Vector3(0.001, 0.142, -0.144),
          new THREE.Vector3(0.004, 0.141, -0.139),
        ],
        (t) => Math.sin(t * Math.PI) * 0.0019 + 0.0004,
        0.0011,
        6,
      ),
    ),
    creaseMat,
  );
  noseAccent.renderOrder = 4;
  root.add(noseAccent);

  // 3. Sculpted 3D Anime Ears + Kael's Signature Gilded Crescent Hunter Earring!
  for (const side of [-1, 1] as const) {
    const earGeo = track(buildSculptedAnimeEarGeo(side));
    const ear = wrapOutline(new THREE.Mesh(earGeo, neckMat), outlineMat);
    ear.position.set(side * 0.128, 0.168, 0.012);
    ear.rotation.y = side * 0.34;
    ear.rotation.z = -side * 0.08;
    root.add(ear);
  }

  let earringGroup: THREE.Group | null = null;
  if (palette.hasEarring) {
    earringGroup = new THREE.Group();
    earringGroup.position.set(-0.142, 0.142, 0.008);
    const stud = new THREE.Mesh(track(new THREE.TorusGeometry(0.0085, 0.0022, 6, 12)), goldMat);
    stud.rotation.y = Math.PI / 2;
    const dropGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.0095, 0)), earringGemMat);
    dropGem.scale.set(0.75, 1.45, 0.75);
    dropGem.position.set(0, -0.02, 0);
    const goldRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.012, 0.002, 6, 12)), goldMat);
    goldRing.position.set(0, -0.02, 0);
    earringGroup.add(stud, dropGem, goldRing);
    root.add(earringGroup);
  }

  // 4. TRUE 6-LAYER 3D ARTICULATED ANIME EYE ASSEMBLIES (Left & Right!)
  // Sleek, fierce Genshin / MAPPA shonen protagonist eye proportions (wide almond-arch, crisp jewel iris!)
  const scleraGeo = track(buildCurvedScleraGeo(0.063, 0.044, 0.015));
  const irisGeo = track(buildConvexIrisGeo(0.0215, 0.0235));
  const eyelidGeo = track(buildCurvedScleraGeo(0.067, 0.048, 0.016));

  const eyeAssemblies: Array<{
    side: -1 | 1;
    group: THREE.Group;
    iris: THREE.Mesh;
    eyelidHood: THREE.Mesh;
    upperLash: THREE.Mesh;
    browGroup: THREE.Group;
    baseBrowY: number;
  }> = [];

  for (const side of [-1, 1] as const) {
    // side = +1 is character's right eye (viewer-left), side = -1 is character's left eye (viewer-right)
    const eyeGroup = new THREE.Group();
    // Seated flush inside the recessed 3D orbital eye socket at the golden anime facial midline!
    eyeGroup.position.set(side * 0.048, 0.169, -0.123);
    // Subtle wrap around curved facial plane
    eyeGroup.rotation.y = -side * 0.2;
    eyeGroup.rotation.x = 0.02;
    root.add(eyeGroup);

    // Layer 1: Curved 3D Pearl-White Sclera Dome
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(0, 0, 0.004);
    eyeGroup.add(sclera);

    // Layer 2: Recessed 3D Convex Jewel Iris & Cornea (Parallax Shader!)
    const iris = new THREE.Mesh(irisGeo, eyeShader.material);
    iris.position.set(-side * 0.001, -0.0008, -0.002);
    iris.renderOrder = 2;
    eyeGroup.add(iris);

    // Layer 3: Animated 3D Upper Eyelid Skin Hood (closes downward cleanly on blinks & squints!)
    const eyelidHood = new THREE.Mesh(eyelidGeo, eyelidSkinMat);
    eyelidHood.position.set(0, 0.024, -0.0045);
    eyelidHood.scale.set(1.02, 0.01, 1.0);
    eyelidHood.visible = false;
    eyelidHood.renderOrder = 3;
    eyeGroup.add(eyelidHood);

    // Layer 4: Bold 3D Swept Winged Upper Eyelash Ribbon (sleek shonen arch + sharp outer wing!)
    const upperLashPts = [
      new THREE.Vector3(-side * 0.032, -0.003, -0.004),
      new THREE.Vector3(-side * 0.015, 0.019, -0.0076),
      new THREE.Vector3(side * 0.007, 0.024, -0.008),
      new THREE.Vector3(side * 0.029, 0.015, -0.005),
      new THREE.Vector3(side * 0.04, 0.0205, -0.0015), // Iconic upturned anime lash wing!
    ];
    const upperLashGeo = track(
      buildTaperedStrokeRibbonGeo(
        upperLashPts,
        (t) => {
          if (t < 0.2) return THREE.MathUtils.lerp(0.0036, 0.0098, t / 0.2);
          if (t < 0.78) return THREE.MathUtils.lerp(0.0098, 0.0108, (t - 0.2) / 0.58);
          return THREE.MathUtils.lerp(0.0108, 0.0015, (t - 0.78) / 0.22);
        },
        0.0045,
        14,
      ),
    );
    const upperLash = new THREE.Mesh(upperLashGeo, lashMat);
    upperLash.renderOrder = 4;
    eyeGroup.add(upperLash);

    // Delicate 3D Outer Corner Accent Lash Spikes (2 fine shonen flicks!)
    const spikePts = [
      new THREE.Vector3(side * 0.029, 0.011, -0.0042),
      new THREE.Vector3(side * 0.037, 0.007, -0.002),
      new THREE.Vector3(side * 0.041, 0.009, 0.0),
    ];
    const spikeMesh = new THREE.Mesh(
      track(buildTaperedStrokeRibbonGeo(spikePts, (t) => THREE.MathUtils.lerp(0.0042, 0.0011, t), 0.0026, 6)),
      lashMat,
    );
    spikeMesh.renderOrder = 4;
    eyeGroup.add(spikeMesh);

    // Layer 5a: Crisp 3D Lower Outer Lash Line
    const lowerLashPts = [
      new THREE.Vector3(-side * 0.016, -0.0195, -0.0048),
      new THREE.Vector3(side * 0.01, -0.021, -0.0055),
      new THREE.Vector3(side * 0.029, -0.014, -0.0035),
    ];
    const lowerLash = new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          lowerLashPts,
          (t) => Math.sin(t * Math.PI) * 0.004 + 0.0011,
          0.0025,
          10,
        ),
      ),
      lashMat,
    );
    lowerLash.renderOrder = 4;
    eyeGroup.add(lowerLash);

    // Layer 5b: Delicate 3D Double-Eyelid Crease Arc hovering cleanly above upper lash!
    const creasePts = [
      new THREE.Vector3(-side * 0.022, 0.024, -0.0055),
      new THREE.Vector3(side * 0.002, 0.031, -0.0066),
      new THREE.Vector3(side * 0.025, 0.025, -0.004),
    ];
    const crease = new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          creasePts,
          (t) => Math.sin(t * Math.PI) * 0.0024 + 0.0005,
          0.0015,
          10,
        ),
      ),
      creaseMat,
    );
    crease.renderOrder = 4;
    eyeGroup.add(crease);

    // 5. TRUE 3D ARTICULATED ANIME EYEBROWS (expressive tapered curved ribbon!)
    const browGroup = new THREE.Group();
    const baseBrowY = 0.206;
    browGroup.position.set(side * 0.049, baseBrowY, -0.129);
    browGroup.rotation.y = -side * 0.2;
    root.add(browGroup);

    const browPts = [
      new THREE.Vector3(-side * 0.032, -0.0035, -0.002),
      new THREE.Vector3(-side * 0.004, 0.0045, -0.0045),
      new THREE.Vector3(side * 0.025, 0.007, -0.0015),
      new THREE.Vector3(side * 0.037, 0.003, 0.0045),
    ];
    const browGeo = track(
      buildTaperedStrokeRibbonGeo(
        browPts,
        (t) => {
          if (t < 0.25) return THREE.MathUtils.lerp(0.0066, 0.006, t / 0.25);
          return THREE.MathUtils.lerp(0.006, 0.0012, (t - 0.25) / 0.75);
        },
        0.0035,
        12,
      ),
    );
    const browMesh = new THREE.Mesh(browGeo, browMat);
    browMesh.renderOrder = 5;
    browGroup.add(browMesh);

    eyeAssemblies.push({
      side,
      group: eyeGroup,
      iris,
      eyelidHood,
      upperLash,
      browGroup,
      baseBrowY,
    });
  }

  // 6. TRUE 3D EXPRESSIVE ANIME MOUTH (5 swappable sculpted 3D states!)
  // Seated cleanly at y = 0.118 for the 1:1:1 anime Eye -> Nose -> Mouth -> Chin golden ratio!
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.118, -0.122);
  root.add(mouthGroup);

  const mouthMeshes: Record<AnimeExpressionPose['mouthVariant'], THREE.Group> = {
    calm: new THREE.Group(),
    smirk: new THREE.Group(),
    grit: new THREE.Group(),
    shout: new THREE.Group(),
    wince: new THREE.Group(),
  };

  // (a) Calm confident hero mouth
  mouthMeshes.calm.add(
    new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          [
            new THREE.Vector3(-0.02, 0.001, 0.002),
            new THREE.Vector3(-0.006, -0.0015, -0.0015),
            new THREE.Vector3(0.008, -0.001, -0.0015),
            new THREE.Vector3(0.021, 0.0022, 0.0025),
          ],
          (t) => Math.sin(t * Math.PI) * 0.003 + 0.0008,
          0.0022,
          10,
        ),
      ),
      mouthLineMat,
    ),
  );

  // (b) Confident anime smirk
  mouthMeshes.smirk.add(
    new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          [
            new THREE.Vector3(-0.017, -0.001, 0.002),
            new THREE.Vector3(0.0, -0.0015, -0.0018),
            new THREE.Vector3(0.015, 0.0035, 0.0005),
            new THREE.Vector3(0.025, 0.0085, 0.004),
          ],
          (t) => Math.sin(t * Math.PI) * 0.0034 + 0.0008,
          0.0022,
          10,
        ),
      ),
      mouthLineMat,
    ),
  );

  // (c) Determined grit teeth
  mouthMeshes.grit.add(
    new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          [
            new THREE.Vector3(-0.022, -0.0015, 0.002),
            new THREE.Vector3(0, 0.0015, -0.002),
            new THREE.Vector3(0.022, -0.0015, 0.002),
          ],
          (t) => Math.sin(t * Math.PI) * 0.0042 + 0.0012,
          0.0024,
          10,
        ),
      ),
      mouthLineMat,
    ),
  );

  // (d) Fierce battle shout / Colossus roar (crisp open crimson mouth + anime upper teeth strip!)
  const shoutShape = new THREE.Shape();
  shoutShape.moveTo(-0.024, 0.004);
  shoutShape.quadraticCurveTo(0, 0.011, 0.024, 0.004);
  shoutShape.quadraticCurveTo(0.018, -0.015, 0, -0.016);
  shoutShape.quadraticCurveTo(-0.018, -0.015, -0.024, 0.004);
  const shoutInnerGeo = track(new THREE.ShapeGeometry(shoutShape, 10));
  shoutInnerGeo.rotateY(Math.PI);
  const shoutInner = new THREE.Mesh(shoutInnerGeo, mouthInteriorMat);
  shoutInner.position.set(0, 0.001, -0.0012);
  const shoutTeethGeo = track(new THREE.PlaneGeometry(0.036, 0.0065));
  shoutTeethGeo.rotateY(Math.PI);
  const shoutTeeth = new THREE.Mesh(shoutTeethGeo, teethMat);
  shoutTeeth.position.set(0, 0.0048, -0.0022);
  const shoutOutline = new THREE.Mesh(
    track(
      buildTaperedStrokeRibbonGeo(
        [
          new THREE.Vector3(-0.024, 0.004, 0.001),
          new THREE.Vector3(0, 0.01, -0.0026),
          new THREE.Vector3(0.024, 0.004, 0.001),
        ],
        (t) => Math.sin(t * Math.PI) * 0.003 + 0.001,
        0.002,
        10,
      ),
    ),
    mouthLineMat,
  );
  mouthMeshes.shout.add(shoutInner, shoutTeeth, shoutOutline);

  // (e) Pain / hit wince
  mouthMeshes.wince.add(
    new THREE.Mesh(
      track(
        buildTaperedStrokeRibbonGeo(
          [
            new THREE.Vector3(-0.019, -0.004, 0.002),
            new THREE.Vector3(-0.006, 0.002, -0.0015),
            new THREE.Vector3(0.006, -0.001, -0.0015),
            new THREE.Vector3(0.019, -0.004, 0.002),
          ],
          (t) => Math.sin(t * Math.PI) * 0.0038 + 0.001,
          0.0022,
          10,
        ),
      ),
      mouthLineMat,
    ),
  );

  for (const key of Object.keys(mouthMeshes) as Array<keyof typeof mouthMeshes>) {
    mouthMeshes[key].visible = key === 'calm';
    mouthGroup.add(mouthMeshes[key]);
  }

  // 7. LUSH 48-RIBBON LAYERED STUDIO ANIME HAIRSTYLE WITH ANGEL-RING SHADER!
  // Crown base tilted cleanly behind the layered V-parted bangs (never shows a flat bowl-cut bar!)
  const hairCapGeo = track(
    new THREE.SphereGeometry(headRadius * 1.09, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.44),
  );
  const hairCap = wrapOutline(new THREE.Mesh(hairCapGeo, hairShader.material), outlineMat);
  hairCap.position.set(0, 0.208, 0.018);
  hairCap.rotation.x = 0.26;
  hairCap.scale.set(1.04, 1.06, 1.06);
  root.add(hairCap);

  const hairBackCapGeo = track(
    new THREE.SphereGeometry(
      headRadius * 1.08,
      20,
      14,
      -Math.PI * 0.58,
      Math.PI * 1.16,
      Math.PI * 0.2,
      Math.PI * 0.6,
    ),
  );
  const hairBackCap = new THREE.Mesh(hairBackCapGeo, hairShader.material);
  hairBackCap.position.set(0, 0.188, 0.022);
  hairBackCap.rotation.y = Math.PI * 0.5;
  hairBackCap.scale.set(1.03, 1.04, 1.05);
  root.add(hairBackCap);

  // Full 40+ blade-tapered layered anime hair ribbons across 4 silhouette layers:
  //   Layer A: Lush Overlapping V-Parted Front Bangs (frames brows cleanly + iconic Silver-White Rebel Forelock!)
  //   Layer B: Cheek-Framing Sideburns & Temple Sweeps
  //   Layer C: Voluminous Fluffy Crown Spikes & Twin Expressive Ahoge
  //   Layer D: Layered Wolf-Cut Nape & Back Locks
  const hairCenter = new THREE.Vector3(0, 0.195, 0.015);
  const hairLockSpecs: Array<[THREE.Vector3[], number, number, boolean]> = [
    // === LAYER A: LUSH OVERLAPPING V-PARTED FRONT BANGS (full forehead coverage, BOTH eyes crystal clear!) ===
    // Sleek parted center-right hero lock sweeping gracefully between the brows
    [
      [
        new THREE.Vector3(0.008, 0.345, -0.01),
        new THREE.Vector3(0.022, 0.286, -0.142),
        new THREE.Vector3(0.012, 0.198, -0.148),
      ],
      0.072,
      0.026,
      false,
    ],
    // Lush center-left overlapping fringe blade skimming cleanly above left brow
    [
      [
        new THREE.Vector3(-0.012, 0.346, -0.012),
        new THREE.Vector3(-0.044, 0.284, -0.144),
        new THREE.Vector3(-0.064, 0.204, -0.146),
      ],
      0.076,
      0.026,
      false,
    ],
    // Broad soft center forehead filler fringe (closes any upper scalp gap cleanly!)
    [
      [
        new THREE.Vector3(-0.002, 0.348, -0.015),
        new THREE.Vector3(-0.014, 0.295, -0.144),
        new THREE.Vector3(-0.024, 0.222, -0.148),
      ],
      0.082,
      0.026,
      false,
    ],
    // ICONIC SILVER-WHITE REBEL FORELOCK sweeping gracefully past right temple (+X, viewer-left)!
    [
      [
        new THREE.Vector3(0.024, 0.348, -0.006),
        new THREE.Vector3(0.098, 0.278, -0.142),
        new THREE.Vector3(0.128, 0.162, -0.132),
        new THREE.Vector3(0.112, 0.082, -0.112),
      ],
      0.074,
      0.028,
      true,
    ],
    // Silver secondary temple accent strand (+X)
    [
      [
        new THREE.Vector3(0.044, 0.342, 0.004),
        new THREE.Vector3(0.122, 0.264, -0.126),
        new THREE.Vector3(0.15, 0.15, -0.108),
      ],
      0.056,
      0.024,
      true,
    ],
    // Bold dark swept forelock framing outer right brow (+X)
    [
      [
        new THREE.Vector3(0.056, 0.338, 0.005),
        new THREE.Vector3(0.138, 0.258, -0.114),
        new THREE.Vector3(0.16, 0.138, -0.096),
      ],
      0.076,
      0.03,
      false,
    ],
    // Layered forehead crest bang sweeping above right brow (+X)
    [
      [
        new THREE.Vector3(0.02, 0.352, -0.01),
        new THREE.Vector3(0.064, 0.294, -0.144),
        new THREE.Vector3(0.084, 0.208, -0.148),
      ],
      0.076,
      0.026,
      false,
    ],
    // Bold dark swept forelock framing left temple (-X, viewer-right)
    [
      [
        new THREE.Vector3(-0.028, 0.348, -0.006),
        new THREE.Vector3(-0.102, 0.278, -0.142),
        new THREE.Vector3(-0.13, 0.162, -0.13),
        new THREE.Vector3(-0.114, 0.086, -0.112),
      ],
      0.076,
      0.028,
      false,
    ],
    // Layered dark hairline lock sweeping left (-X)
    [
      [
        new THREE.Vector3(-0.016, 0.35, -0.008),
        new THREE.Vector3(-0.076, 0.288, -0.144),
        new THREE.Vector3(-0.102, 0.205, -0.144),
      ],
      0.066,
      0.024,
      false,
    ],
    // Outer left brow volume bang (-X)
    [
      [
        new THREE.Vector3(-0.056, 0.338, 0.005),
        new THREE.Vector3(-0.138, 0.258, -0.114),
        new THREE.Vector3(-0.16, 0.138, -0.096),
      ],
      0.076,
      0.03,
      false,
    ],
    // Lush arched hairline filler bangs framing upper brow line cleanly!
    [
      [
        new THREE.Vector3(0.006, 0.354, 0.0),
        new THREE.Vector3(0.044, 0.308, -0.138),
        new THREE.Vector3(0.052, 0.216, -0.148),
      ],
      0.074,
      0.026,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.008, 0.354, 0.0),
        new THREE.Vector3(-0.044, 0.308, -0.138),
        new THREE.Vector3(-0.056, 0.218, -0.146),
      ],
      0.074,
      0.026,
      false,
    ],

    // === LAYER B: CHEEK-FRAMING SIDEBURNS & JAW LOCKS ===
    [
      [
        new THREE.Vector3(0.088, 0.315, 0.01),
        new THREE.Vector3(0.168, 0.212, -0.045),
        new THREE.Vector3(0.148, 0.068, -0.074),
        new THREE.Vector3(0.114, 0.012, -0.078),
      ],
      0.072,
      0.028,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.088, 0.315, 0.01),
        new THREE.Vector3(-0.168, 0.212, -0.045),
        new THREE.Vector3(-0.148, 0.068, -0.074),
        new THREE.Vector3(-0.114, 0.012, -0.078),
      ],
      0.072,
      0.028,
      false,
    ],
    [
      [
        new THREE.Vector3(0.112, 0.292, 0.032),
        new THREE.Vector3(0.184, 0.195, 0.022),
        new THREE.Vector3(0.168, 0.082, -0.005),
      ],
      0.068,
      0.026,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.112, 0.292, 0.032),
        new THREE.Vector3(-0.184, 0.195, 0.022),
        new THREE.Vector3(-0.168, 0.082, -0.005),
      ],
      0.068,
      0.026,
      false,
    ],
    [
      [
        new THREE.Vector3(0.118, 0.275, 0.052),
        new THREE.Vector3(0.186, 0.175, 0.068),
        new THREE.Vector3(0.162, 0.062, 0.056),
      ],
      0.064,
      0.026,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.118, 0.275, 0.052),
        new THREE.Vector3(-0.186, 0.175, 0.068),
        new THREE.Vector3(-0.162, 0.062, 0.056),
      ],
      0.064,
      0.026,
      false,
    ],
    // Soft behind-ear tapered wisps framing neck
    [
      [
        new THREE.Vector3(0.112, 0.245, 0.065),
        new THREE.Vector3(0.158, 0.135, 0.095),
        new THREE.Vector3(0.128, 0.028, 0.078),
      ],
      0.056,
      0.024,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.112, 0.245, 0.065),
        new THREE.Vector3(-0.158, 0.135, 0.095),
        new THREE.Vector3(-0.128, 0.028, 0.078),
      ],
      0.056,
      0.024,
      false,
    ],

    // === LAYER C: VOLUMINOUS ANIME CROWN SILHOUETTE SPIKES & EXPRESSIVE AHOGE ===
    // Heroic main anime ahoge crest sweeping gracefully up & back!
    [
      [
        new THREE.Vector3(0.01, 0.352, 0.006),
        new THREE.Vector3(0.054, 0.428, 0.032),
        new THREE.Vector3(0.118, 0.402, 0.112),
      ],
      0.048,
      0.022,
      false,
    ],
    // Secondary silver-tipped mini ahoge flick!
    [
      [
        new THREE.Vector3(-0.012, 0.354, 0.008),
        new THREE.Vector3(-0.042, 0.415, 0.038),
        new THREE.Vector3(-0.088, 0.392, 0.095),
      ],
      0.034,
      0.016,
      true,
    ],
    // Swept upper-left & upper-right fluffy anime crown flares (gives unmistakable shonen silhouette!)
    [
      [
        new THREE.Vector3(0.042, 0.352, 0.015),
        new THREE.Vector3(0.145, 0.372, 0.055),
        new THREE.Vector3(0.205, 0.285, 0.095),
      ],
      0.074,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.042, 0.352, 0.015),
        new THREE.Vector3(-0.145, 0.372, 0.055),
        new THREE.Vector3(-0.205, 0.285, 0.095),
      ],
      0.074,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.05, 0.345, 0.042),
        new THREE.Vector3(0.155, 0.358, 0.128),
        new THREE.Vector3(0.198, 0.268, 0.195),
      ],
      0.072,
      0.028,
      true,
    ],
    [
      [
        new THREE.Vector3(-0.05, 0.345, 0.042),
        new THREE.Vector3(-0.155, 0.358, 0.128),
        new THREE.Vector3(-0.198, 0.268, 0.195),
      ],
      0.072,
      0.028,
      false,
    ],
    // Upper mid-crown sculpted arching volume layers (catches the Angel-Ring halo!)
    [
      [
        new THREE.Vector3(0.0, 0.365, -0.01),
        new THREE.Vector3(0.085, 0.375, -0.04),
        new THREE.Vector3(0.165, 0.288, -0.052),
      ],
      0.078,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.0, 0.365, -0.01),
        new THREE.Vector3(-0.085, 0.375, -0.04),
        new THREE.Vector3(-0.165, 0.288, -0.052),
      ],
      0.078,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.0, 0.365, 0.02),
        new THREE.Vector3(0.0, 0.382, 0.125),
        new THREE.Vector3(0.0, 0.295, 0.215),
      ],
      0.085,
      0.032,
      false,
    ],

    // === LAYER D: LAYERED WOLF-CUT BACK & NAPE LOCKS ===
    [
      [
        new THREE.Vector3(-0.105, 0.292, 0.075),
        new THREE.Vector3(-0.152, 0.192, 0.175),
        new THREE.Vector3(-0.124, 0.048, 0.195),
      ],
      0.078,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.105, 0.292, 0.075),
        new THREE.Vector3(0.152, 0.192, 0.175),
        new THREE.Vector3(0.124, 0.048, 0.195),
      ],
      0.078,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.056, 0.305, 0.095),
        new THREE.Vector3(-0.075, 0.192, 0.198),
        new THREE.Vector3(-0.062, 0.042, 0.208),
      ],
      0.082,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.056, 0.305, 0.095),
        new THREE.Vector3(0.075, 0.192, 0.198),
        new THREE.Vector3(0.062, 0.042, 0.208),
      ],
      0.082,
      0.03,
      false,
    ],
    [
      [
        new THREE.Vector3(0.0, 0.312, 0.1),
        new THREE.Vector3(0.0, 0.195, 0.208),
        new THREE.Vector3(0.0, 0.048, 0.218),
      ],
      0.088,
      0.032,
      false,
    ],
    // Lower nape feathered wolf-cut tips fanning gently above collar
    [
      [
        new THREE.Vector3(-0.078, 0.165, 0.135),
        new THREE.Vector3(-0.102, 0.085, 0.175),
        new THREE.Vector3(-0.118, 0.015, 0.162),
      ],
      0.056,
      0.022,
      false,
    ],
    [
      [
        new THREE.Vector3(0.078, 0.165, 0.135),
        new THREE.Vector3(0.102, 0.085, 0.175),
        new THREE.Vector3(0.118, 0.015, 0.162),
      ],
      0.056,
      0.022,
      false,
    ],
    [
      [
        new THREE.Vector3(-0.028, 0.158, 0.145),
        new THREE.Vector3(-0.035, 0.075, 0.188),
        new THREE.Vector3(-0.028, 0.008, 0.182),
      ],
      0.058,
      0.022,
      false,
    ],
    [
      [
        new THREE.Vector3(0.028, 0.158, 0.145),
        new THREE.Vector3(0.035, 0.075, 0.188),
        new THREE.Vector3(0.028, 0.008, 0.182),
      ],
      0.058,
      0.022,
      false,
    ],
  ];

  for (const [pts, w, th, isStreak] of hairLockSpecs) {
    const geo = track(buildStudioHairRibbonGeo(pts, w, th, hairCenter, 11));
    const mat = isStreak ? streakShader.material : hairShader.material;
    const mesh = wrapOutline(new THREE.Mesh(geo, mat), outlineMat);
    mesh.castShadow = true;
    root.add(mesh);
  }

  // 8. DYNAMIC 3-SEGMENT MULTI-RIBBON HIGH PONYTAIL + GILDED HAIR-TIE + SILK RIBBONS
  const ponytailRoot = new THREE.Group();
  ponytailRoot.position.set(0, 0.255, 0.162);
  root.add(ponytailRoot);

  const ponytailMid = new THREE.Group();
  ponytailMid.position.set(0, -0.22, 0.175);
  ponytailRoot.add(ponytailMid);

  const ponytailTip = new THREE.Group();
  ponytailTip.position.set(0, -0.275, 0.082);
  ponytailMid.add(ponytailTip);

  let tieRibL: THREE.Mesh | null = null;
  let tieRibR: THREE.Mesh | null = null;

  if (palette.hasPonytail) {
    const hairTie = wrapOutline(
      new THREE.Mesh(track(new THREE.TorusGeometry(0.04, 0.014, 8, 16)), hairTieMat),
      outlineMat,
    );
    hairTie.rotation.x = Math.PI * 0.34;
    ponytailRoot.add(hairTie);

    const goldTieRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.042, 0.0065, 6, 14)), goldMat);
    goldTieRing.rotation.x = Math.PI * 0.34;
    goldTieRing.position.z = 0.009;
    ponytailRoot.add(goldTieRing);

    const makeRibbonTail = (len: number) => {
      const g = track(new THREE.PlaneGeometry(0.028, len, 1, 5));
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const py = p.getY(i);
        const t = THREE.MathUtils.clamp(1 - (py + len * 0.5) / len, 0, 1);
        p.setX(i, p.getX(i) * THREE.MathUtils.lerp(1.0, 0.28, t));
        p.setY(i, py - len * 0.5);
        p.setZ(i, Math.sin(t * Math.PI) * 0.018);
      }
      g.computeVertexNormals();
      return g;
    };

    tieRibL = new THREE.Mesh(makeRibbonTail(0.28), hairTieMat);
    tieRibL.position.set(-0.028, -0.01, 0.022);
    tieRibL.rotation.set(0.46, 0, -0.36);
    tieRibR = new THREE.Mesh(makeRibbonTail(0.25), hairTieMat);
    tieRibR.position.set(0.028, -0.01, 0.022);
    tieRibR.rotation.set(0.52, 0, 0.36);
    ponytailRoot.add(tieRibL, tieRibR);

    const ponyRef = new THREE.Vector3(0, -0.06, -0.2);
    const ponyLengthScale = palette.ponytailStyle === 'master_flowing' ? 1.28 : 1.0;

    // Segment 1 (upper cascade: 4 overlapping sculpted ribbons!)
    const seg1Specs: Array<[THREE.Vector3[], number, number, boolean]> = [
      [
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.075, 0.135),
          new THREE.Vector3(0, -0.235 * ponyLengthScale, 0.185),
        ],
        0.108,
        0.048,
        false,
      ],
      [
        [
          new THREE.Vector3(-0.018, 0, 0),
          new THREE.Vector3(-0.056, -0.085, 0.122),
          new THREE.Vector3(-0.068, -0.22 * ponyLengthScale, 0.158),
        ],
        0.062,
        0.028,
        false,
      ],
      [
        [
          new THREE.Vector3(0.018, 0, 0),
          new THREE.Vector3(0.056, -0.085, 0.122),
          new THREE.Vector3(0.068, -0.22 * ponyLengthScale, 0.158),
        ],
        0.062,
        0.028,
        false,
      ],
      [
        [
          new THREE.Vector3(0.02, 0.012, 0.008),
          new THREE.Vector3(0.042, -0.072, 0.145),
          new THREE.Vector3(0.036, -0.228 * ponyLengthScale, 0.194),
        ],
        0.048,
        0.022,
        true,
      ],
    ];
    for (const [pts, w, th, isS] of seg1Specs) {
      const m = wrapOutline(
        new THREE.Mesh(
          track(buildStudioHairRibbonGeo(pts, w, th, ponyRef, 10)),
          isS ? streakShader.material : hairShader.material,
        ),
        outlineMat,
      );
      m.castShadow = true;
      ponytailRoot.add(m);
    }

    // Segment 2 (mid cascade)
    const seg2Specs: Array<[THREE.Vector3[], number, number, boolean]> = [
      [
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.145 * ponyLengthScale, 0.058),
          new THREE.Vector3(0, -0.295 * ponyLengthScale, 0.088),
        ],
        0.09,
        0.038,
        false,
      ],
      [
        [
          new THREE.Vector3(-0.02, 0, 0),
          new THREE.Vector3(-0.048, -0.135 * ponyLengthScale, 0.05),
          new THREE.Vector3(-0.056, -0.255 * ponyLengthScale, 0.072),
        ],
        0.048,
        0.02,
        false,
      ],
      [
        [
          new THREE.Vector3(0.02, 0, 0.012),
          new THREE.Vector3(0.032, -0.145 * ponyLengthScale, 0.074),
          new THREE.Vector3(0.022, -0.28 * ponyLengthScale, 0.102),
        ],
        0.038,
        0.018,
        true,
      ],
    ];
    for (const [pts, w, th, isS] of seg2Specs) {
      const m = wrapOutline(
        new THREE.Mesh(
          track(buildStudioHairRibbonGeo(pts, w, th, ponyRef, 9)),
          isS ? streakShader.material : hairShader.material,
        ),
        outlineMat,
      );
      ponytailMid.add(m);
    }

    // Segment 3 (razor-pointed trailing tail tip)
    const seg3 = wrapOutline(
      new THREE.Mesh(
        track(
          buildStudioHairRibbonGeo(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.125 * ponyLengthScale, 0.04),
              new THREE.Vector3(0, -0.255 * ponyLengthScale, 0.07),
            ],
            0.064,
            0.026,
            ponyRef,
            8,
          ),
        ),
        hairShader.material,
      ),
      outlineMat,
    );
    ponytailTip.add(seg3);
  }

  // 9. LIVE EXPRESSION, MICRO-SACCADE, BLINK & SPRING-PHYSICS CONTROLLER
  let currentExpr: AnimeExpressionId = 'calm';
  let exprPose = getAnimeExpressionPose('calm');
  let animTime = 0;
  let blinkCooldown = 4.6;
  let blinkPhase = 0; // 0 = open, 0..1 = closing & opening
  let hitFlash = 0;
  let saccadeTimer = 1.6;
  let saccadeTargetX = 0;
  let saccadeTargetY = 0;
  let smoothEyeX = 0;
  let smoothEyeY = 0;
  let smoothClose = 0;
  let smoothAwaken = 0.08;
  let smoothPupil = 1.0;
  let smoothBlush = 0.22;

  const ponySpringX = { v: 0.2, vel: 0 };
  const ponySpringZ = { v: 0, vel: 0 };
  const earringSpringZ = { v: 0, vel: 0 };

  const _headFwd = new THREE.Vector3();
  const _headRight = new THREE.Vector3();
  const _headUp = new THREE.Vector3();
  const _headWorldPos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();

  const setExpression = (expr: AnimeExpressionId) => {
    if (expr === currentExpr) return;
    currentExpr = expr;
    exprPose = getAnimeExpressionPose(expr);
    for (const key of Object.keys(mouthMeshes) as Array<keyof typeof mouthMeshes>) {
      mouthMeshes[key].visible = key === exprPose.mouthVariant;
    }
  };

  const setAuraColor = (hex: number, strength = 0) => {
    faceShader.uniforms.uAuraColor.value.setHex(hex);
    faceShader.uniforms.uAuraStrength.value = strength;
  };

  const setSunDirection = (dir: THREE.Vector3) => {
    faceShader.uniforms.uSunDir.value.copy(dir).normalize();
    hairShader.uniforms.uSunDir.value.copy(dir).normalize();
    streakShader.uniforms.uSunDir.value.copy(dir).normalize();
  };

  const triggerHitFlash = () => {
    hitFlash = 1.0;
  };

  const update = (
    dt: number,
    speed: number,
    grounded: boolean,
    boosting: boolean,
    velY: number,
    yawRate: number,
    walkPhase: number,
    isIdle: boolean,
    eyeTargetX = 0,
    eyeTargetY = 0,
  ) => {
    animTime += dt;
    hitFlash = Math.max(0, hitFlash - dt * 4.2);

    // Sync world-space head orientation vectors into SDF Face & Angel-Ring Hair shaders!
    root.getWorldQuaternion(_quat);
    root.getWorldPosition(_headWorldPos);
    _headFwd.set(0, 0, -1).applyQuaternion(_quat).normalize();
    _headRight.set(1, 0, 0).applyQuaternion(_quat).normalize();
    _headUp.set(0, 1, 0).applyQuaternion(_quat).normalize();

    faceShader.uniforms.uHeadForward.value.copy(_headFwd);
    faceShader.uniforms.uHeadRight.value.copy(_headRight);
    faceShader.uniforms.uHitFlash.value = hitFlash;

    hairShader.uniforms.uHeadUp.value.copy(_headUp);
    hairShader.uniforms.uHeadCenter.value.copy(_headWorldPos);
    hairShader.uniforms.uTime.value = animTime;
    streakShader.uniforms.uHeadUp.value.copy(_headUp);
    streakShader.uniforms.uHeadCenter.value.copy(_headWorldPos);
    streakShader.uniforms.uTime.value = animTime;

    const windStrength = Math.min(2.2, 0.32 + speed * 0.032 + (boosting ? 0.72 : 0));
    hairShader.uniforms.uWindStrength.value = windStrength;
    streakShader.uniforms.uWindStrength.value = windStrength;

    // Natural cubic-eased blinking
    blinkCooldown -= dt;
    if (blinkCooldown <= 0 && blinkPhase <= 0) {
      blinkPhase = 0.001;
      blinkCooldown = 3.2 + (Math.sin(animTime * 9.3) * 0.5 + 0.5) * 2.2;
    }
    let blinkClose = 0;
    if (blinkPhase > 0) {
      blinkPhase += dt * 7.2; // crisp 140ms anime blink!
      if (blinkPhase >= 1.0) {
        blinkPhase = 0;
      } else {
        blinkClose = Math.sin(blinkPhase * Math.PI);
      }
    }

    // Subtle living anime eye micro-saccades when idle
    saccadeTimer -= dt;
    if (saccadeTimer <= 0) {
      saccadeTimer = 1.4 + (Math.sin(animTime * 7.1) * 0.5 + 0.5) * 2.1;
      saccadeTargetX = isIdle ? Math.sin(animTime * 3.7) * 0.14 : 0;
      saccadeTargetY = isIdle ? Math.cos(animTime * 2.9) * 0.06 : 0;
    }

    const desiredEyeX = THREE.MathUtils.clamp(eyeTargetX + saccadeTargetX, -0.32, 0.32);
    const desiredEyeY = THREE.MathUtils.clamp(eyeTargetY + saccadeTargetY, -0.22, 0.22);
    const kEye = Math.min(1, dt * 14);
    smoothEyeX += (desiredEyeX - smoothEyeX) * kEye;
    smoothEyeY += (desiredEyeY - smoothEyeY) * kEye;

    const targetClose = Math.max(exprPose.eyelidClose, blinkClose);
    smoothClose += (targetClose - smoothClose) * Math.min(1, dt * 22);
    smoothAwaken += (exprPose.awakenGlow - smoothAwaken) * Math.min(1, dt * 8);
    smoothPupil += (exprPose.pupilScale - smoothPupil) * Math.min(1, dt * 10);
    smoothBlush += (exprPose.blushStrength - smoothBlush) * Math.min(1, dt * 6);

    eyeShader.uniforms.uEyeLook.value.set(smoothEyeX, smoothEyeY);
    eyeShader.uniforms.uTime.value = animTime;
    eyeShader.uniforms.uAwakenGlow.value = smoothAwaken;
    eyeShader.uniforms.uPupilScale.value = smoothPupil;
    faceShader.uniforms.uBlushStrength.value = smoothBlush;

    // Animate 3D Eyelid Hoods, Upper Lashes, Iris Tracking & 3D Eyebrows!
    const kBrow = Math.min(1, dt * 12);
    for (const ea of eyeAssemblies) {
      // Shift 3D iris subtly inside eye socket along gaze direction
      ea.iris.position.x = -ea.side * 0.001 + smoothEyeX * 0.0048;
      ea.iris.position.y = -0.001 + smoothEyeY * 0.0036;

      // Drop 3D eyelid hood cleanly over sclera/iris during blinks & squints
      if (smoothClose > 0.02) {
        ea.eyelidHood.visible = true;
        ea.eyelidHood.scale.y = THREE.MathUtils.clamp(smoothClose * 1.05, 0.02, 1.08);
        ea.eyelidHood.position.y = THREE.MathUtils.lerp(0.023, -0.001, smoothClose);
      } else {
        ea.eyelidHood.visible = false;
      }
      // Upper lash follows eyelid smoothly downward on blink!
      ea.upperLash.position.y = -smoothClose * 0.028;

      // Expressive 3D Eyebrows
      const targetBY = ea.baseBrowY + (ea.side > 0 ? exprPose.rightBrowY : exprPose.leftBrowY);
      const targetBT = ea.side > 0 ? exprPose.rightBrowTilt : exprPose.leftBrowTilt;
      ea.browGroup.position.y += (targetBY - ea.browGroup.position.y) * kBrow;
      ea.browGroup.rotation.z += (targetBT - ea.browGroup.rotation.z) * kBrow;
    }

    // Spring-physics high ponytail & earring motion
    const liftLag = THREE.MathUtils.clamp(-velY * 0.04, -0.65, 0.72);
    const turnSway = THREE.MathUtils.clamp(-yawRate * 0.18, -0.68, 0.68);
    const stepBounce = grounded && speed > 0.8 ? Math.abs(Math.sin(walkPhase)) * 0.22 : 0;
    const idleBreezeZ = isIdle ? 0.12 + Math.sin(animTime * 1.65) * 0.065 : 0;
    const tWave = animTime * (6.4 + speed * 0.26);

    const pX = stepSpring(
      ponySpringX.v,
      ponySpringX.vel,
      0.18 + windStrength * 0.68 + liftLag * 0.56 + stepBounce,
      102,
      8.4,
      dt,
    );
    ponySpringX.v = pX.value;
    ponySpringX.vel = pX.velocity;

    const pZ = stepSpring(
      ponySpringZ.v,
      ponySpringZ.vel,
      turnSway * 0.82 + idleBreezeZ * 0.85,
      92,
      7.6,
      dt,
    );
    ponySpringZ.v = pZ.value;
    ponySpringZ.vel = pZ.velocity;

    ponytailRoot.rotation.x = pX.value + Math.sin(tWave * 0.85) * 0.075;
    ponytailRoot.rotation.z = pZ.value + Math.cos(tWave * 0.65) * 0.065;
    ponytailMid.rotation.x = 0.12 + windStrength * 0.34 + Math.sin(tWave * 1.15 - 0.7) * (0.09 + windStrength * 0.08);
    ponytailMid.rotation.z = pZ.value * 0.55;
    ponytailTip.rotation.x = 0.08 + windStrength * 0.3 + Math.cos(tWave * 1.35 - 1.2) * (0.12 + windStrength * 0.1);

    if (tieRibL && tieRibR) {
      const wave = Math.sin(tWave) * (0.08 + windStrength * 0.12);
      tieRibL.rotation.x = 0.46 + windStrength * 0.45 + wave * 0.5;
      tieRibR.rotation.x = 0.52 + windStrength * 0.42 - wave * 0.45;
    }

    if (earringGroup) {
      const eZ = stepSpring(
        earringSpringZ.v,
        earringSpringZ.vel,
        turnSway * 0.35 + Math.sin(animTime * 2.8) * 0.06,
        115,
        7.2,
        dt,
      );
      earringSpringZ.v = eZ.value;
      earringSpringZ.vel = eZ.velocity;
      earringGroup.rotation.z = eZ.value;
      earringGroup.rotation.x = Math.min(0.65, windStrength * 0.26);
    }
  };

  return {
    root,
    craniumMesh,
    ponytailRoot,
    ponytailMid,
    ponytailTip,
    faceUniforms: faceShader.uniforms,
    eyeUniforms: eyeShader.uniforms,
    hairUniforms: hairShader.uniforms,
    streakUniforms: streakShader.uniforms,
    setExpression,
    setAuraColor,
    setSunDirection,
    triggerHitFlash,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
