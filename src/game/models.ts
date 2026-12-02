import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import { stepSpring } from './physics';
import type { SpellCutId, TitanArchetype } from './types';
import {
  createAnimeHeadRig,
  KAEL_HEAD_PALETTE,
  type AnimeHeadRig,
} from './animeHeadRig';
import { selectCombatExpression } from './animeMotionRig';
import { createAcademyMasterPortraitHead } from './animePortraitCast';

export function addInkOutline(
  mesh: THREE.Mesh,
  outlineMat: THREE.Material,
  _thickness = 1.045,
): THREE.Mesh {
  const shell = new THREE.Mesh(mesh.geometry, outlineMat);
  // Screen-space distance-clamped extrusion shader handles exact thickness cleanly!
  shell.scale.setScalar(1.001);
  shell.castShadow = false;
  shell.receiveShadow = false;
  shell.raycast = () => {};
  mesh.add(shell);
  return mesh;
}

/**
 * Transfers vertex normals of a foliage puff to point smoothly outward from the unified canopy center,
 * blended subtly with organic surface lump normals — eliminates "plastic ball" sphere shading in favor of
 * soft Makoto Shinkai / Ghibli anime foliage clouds!
 */
export function applyCanopyTransferredNormals(
  geo: THREE.BufferGeometry,
  localOffset: THREE.Vector3,
  canopyCenter: THREE.Vector3,
  scaleVec: THREE.Vector3,
): THREE.BufferGeometry {
  const g = geo.clone();
  const pos = g.attributes.position;
  // Subtle organic lumpiness so crowns aren't smooth spheres
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const bump =
      1.0 +
      0.13 * Math.sin(v.x * 3.7 + localOffset.x) * Math.cos(v.z * 3.5 + localOffset.z) +
      0.08 * Math.sin(v.y * 4.3 + localOffset.y);
    v.multiplyScalar(bump);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const norm = g.attributes.normal;
  const worldV = new THREE.Vector3();
  const radialN = new THREE.Vector3();
  const localN = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    worldV.set(
      localOffset.x + v.x * scaleVec.x,
      localOffset.y + v.y * scaleVec.y,
      localOffset.z + v.z * scaleVec.z,
    );
    radialN.subVectors(worldV, canopyCenter);
    // Gently lift normals slightly upward so crowns catch sunlit anime top-band cleanly
    radialN.y += 0.45;
    if (radialN.lengthSq() < 0.0001) radialN.set(0, 1, 0);
    else radialN.normalize();
    localN.fromBufferAttribute(norm, i);
    radialN.lerp(localN, 0.22).normalize();
    norm.setXYZ(i, radialN.x, radialN.y, radialN.z);
  }
  norm.needsUpdate = true;
  return g;
}

/**
 * Adds razor-crisp 2D hand-inked manga/anime architectural edge linework to buildings & props.
 */
export function addInkEdges(
  mesh: THREE.Mesh,
  lineMat: THREE.LineBasicMaterial,
  thresholdAngle = 22,
): THREE.Mesh {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new THREE.LineSegments(edges, lineMat);
  lines.scale.setScalar(1.003);
  lines.raycast = () => {};
  mesh.add(lines);
  return mesh;
}

function makeSculptedLimbGeo(
  length: number,
  topR: number,
  midR: number,
  botR: number,
  segments = 14,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -length),
    new THREE.Vector2(botR * 0.88, -length * 0.96),
    new THREE.Vector2(botR, -length * 0.85),
    new THREE.Vector2(midR * 0.94, -length * 0.62),
    new THREE.Vector2(midR * 1.06, -length * 0.38),
    new THREE.Vector2(topR, -length * 0.14),
    new THREE.Vector2(topR * 0.82, -length * 0.03),
    new THREE.Vector2(0.001, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedTorsoGeo(height: number, radiusScale = 1.0, segments = 18): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.17 * radiusScale, height * 0.04),
    new THREE.Vector2(0.195 * radiusScale, height * 0.18),
    new THREE.Vector2(0.155 * radiusScale, height * 0.38),
    new THREE.Vector2(0.21 * radiusScale, height * 0.66),
    new THREE.Vector2(0.245 * radiusScale, height * 0.86),
    new THREE.Vector2(0.19 * radiusScale, height * 0.96),
    new THREE.Vector2(0.075 * radiusScale, height),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.scale(1.06, 1.0, 0.68);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedHeadGeo(radius: number, segments = 18): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -radius * 1.08),
    new THREE.Vector2(radius * 0.4, -radius * 0.92),
    new THREE.Vector2(radius * 0.78, -radius * 0.54),
    new THREE.Vector2(radius * 0.95, -radius * 0.08),
    new THREE.Vector2(radius * 0.98, radius * 0.35),
    new THREE.Vector2(radius * 0.82, radius * 0.78),
    new THREE.Vector2(radius * 0.44, radius * 1.02),
    new THREE.Vector2(0.001, radius * 1.08),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.scale(0.92, 1.0, 0.98);
  geo.computeVertexNormals();
  return geo;
}

function makeHairLockMesh(
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  outlineMat?: THREE.Material,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 10;
  const radial = 6;
  const geo = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, center);
    const taper = t < 0.25 ? 0.72 + t * 1.15 : Math.max(0.06, 1.0 - (t - 0.25) / 0.75);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(taper).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  if (outlineMat) addInkOutline(mesh, outlineMat, 1.08);
  return mesh;
}

function makeUmbralPodGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.075, -0.095);
  shape.lineTo(0.075, -0.095);
  shape.lineTo(0.095, 0.045);
  shape.lineTo(0.045, 0.125);
  shape.lineTo(-0.045, 0.125);
  shape.lineTo(-0.095, 0.045);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.39);
  geo.computeVertexNormals();
  return geo;
}

function makeRiftBladeGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.032);
  s.lineTo(0.86, -0.036);
  s.lineTo(1.22, 0.032); // swept katana-style anime riftblade tip
  s.lineTo(0.92, 0.04);
  s.lineTo(0, 0.028);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.007, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function makePauldronGeo(scale = 1.0): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08 * scale, -0.05 * scale);
  shape.lineTo(0.11 * scale, -0.03 * scale);
  shape.lineTo(0.14 * scale, 0.05 * scale);
  shape.lineTo(-0.04 * scale, 0.08 * scale);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16 * scale,
    bevelEnabled: true,
    bevelThickness: 0.014 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.08 * scale);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted AAA Anime Protagonist Head Geometry with crisp V-jaw, subtle cheekbones,
 * slight 3D anime nose ridge, flattened front cel-shading plane, and clean front-planar
 * UV projection aligned pixel-perfectly to drawAnimeHunterFace (faces -Z).
 */
function makeAnimeHeadGeo(radius: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 30, 22);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / radius;
    const ny = v.y / radius;
    const nz = v.z / radius;

    // Slight vertical elongation & narrow temple/jaw silhouette
    let x = v.x * 0.91;
    let y = v.y * 1.05;
    let z = v.z * 0.96;

    // Taper lower half into an athletic anime V-jaw & crisp chin
    if (ny < 0.05) {
      const jawT = Math.min(1, (0.05 - ny) / 1.05);
      const jawCurve = Math.pow(jawT, 1.38);
      const xScale = 1.0 - jawCurve * 0.44;
      const zScale = 1.0 - jawCurve * 0.18;
      x *= xScale;
      z *= zScale;
      // Subtle forward anime chin point (z < 0 is front)
      if (nz < 0) {
        z -= Math.sin(jawT * Math.PI) * radius * 0.065 * Math.max(0, -nz);
      }
      // Pull bottom-center slightly down for crisp anime chin tip
      if (ny < -0.55) {
        y -= (Math.abs(ny) - 0.55) * radius * 0.14;
      }
    }

    // Gently flatten front face plane so cel-shading lights the face evenly like 2D anime
    if (nz < -0.25 && ny > -0.62 && ny < 0.52) {
      const flatBlend = Math.max(0, (-nz - 0.25) / 0.75) * (1 - Math.min(1, Math.abs(nx) * 1.15));
      z += flatBlend * radius * 0.055;
    }

    // Subtle sculpted 3D anime nose ridge for crisp 3/4-view cel highlights
    const noseDx = Math.abs(nx) / 0.13;
    const noseDy = (ny + 0.19) / 0.22;
    if (nz < -0.55 && noseDx < 1.0 && Math.abs(noseDy) < 1.0) {
      const noseProfile = Math.cos(noseDx * Math.PI * 0.5) * Math.cos(noseDy * Math.PI * 0.5);
      // Peak just above nose tip
      const tipBias = noseDy < 0 ? 1.15 : 0.75;
      z -= noseProfile * tipBias * radius * 0.085;
    }

    pos.setXYZ(i, x, y, z);

    // Front-planar UV projection (viewer-left is +X -> u < 0.5; viewer-right is -X -> u > 0.5)
    // Back of cranium smoothly clamps to clean skin edge (u = 0.02 or 0.98) so zero seam & zero mirrored eyes!
    const vCoord = THREE.MathUtils.clamp(0.5 + y / (radius * 2.28), 0.03, 0.97);
    let uCoord = THREE.MathUtils.clamp(0.5 - x / (radius * 2.02), 0.03, 0.97);
    if (z > radius * 0.06) {
      const backT = Math.min(1, (z - radius * 0.06) / (radius * 0.22));
      const edgeU = x >= 0 ? 0.02 : 0.98;
      uCoord = THREE.MathUtils.lerp(uCoord, edgeU, backT);
    }
    uv.setXY(i, uCoord, vCoord);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Blade-tapered flattened diamond-cross-section anime hair ribbon (Genshin / Demon Slayer style).
 * Eliminates blobby round tube-worm hair in favor of razor-crisp swept anime locks with a center highlight ridge!
 */
function makeAnimeHairRibbon(
  points: THREE.Vector3[],
  baseWidth: number,
  thickness: number,
  mat: THREE.Material,
  outlineMat?: THREE.Material,
  centerRef = new THREE.Vector3(0, 0.2, 0.02),
  segs = 11,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const ringVerts = 4; // diamond cross-section: outer-ridge, right-edge, inner-face, left-edge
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

    // Orient ribbon flat against skull radial normal so it sweeps cleanly without twisting
    outNormal.subVectors(pt, centerRef);
    if (outNormal.lengthSq() < 0.0001) outNormal.set(0, 0, -1);
    outNormal.normalize();

    sideVec.crossVectors(tangent, outNormal);
    if (sideVec.lengthSq() < 0.0001) {
      sideVec.crossVectors(tangent, new THREE.Vector3(0, 1, 0));
    }
    sideVec.normalize();
    trueNormal.crossVectors(sideVec, tangent).normalize();

    // Classic anime lock taper: full root -> slight mid-swell -> needle-sharp curved tip
    const widthScale =
      t < 0.24 ? 0.8 + (t / 0.24) * 0.28 : Math.pow(Math.max(0.02, 1.0 - (t - 0.24) / 0.76), 0.92);
    const thickScale = Math.pow(Math.max(0.03, 1.0 - t), 0.75);

    const hw = baseWidth * 0.5 * widthScale;
    const ht = thickness * 0.5 * thickScale;

    // 4 diamond vertices per ring
    const ringOffsets: [number, number][] = [
      [0, ht * 1.18], // outer specular crest
      [hw, -ht * 0.15], // right razor edge
      [0, -ht * 0.85], // inner underside
      [-hw, -ht * 0.15], // left razor edge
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

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  if (outlineMat) addInkOutline(mesh, outlineMat, 1.02);
  return mesh;
}

/**
 * Curved multi-layered hunter shoulder pauldron hugging the deltoid cleanly.
 */
function makeCurvedHunterPauldronGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.114, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  geo.scale(1.16, 0.72, 1.04);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered swallowtail / scarf ribbon cloth panel with organic curved hem and pointed tip.
 */
function makeTaperedClothGeo(
  topWidth: number,
  bottomWidth: number,
  length: number,
  swallowSplit = false,
): THREE.BufferGeometry {
  const segX = swallowSplit ? 4 : 2;
  const segY = 7;
  const geo = new THREE.PlaneGeometry(1, length, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i); // -0.5 .. 0.5
    const py = pos.getY(i); // -length/2 .. +length/2
    const t = THREE.MathUtils.clamp(1 - (py + length * 0.5) / length, 0, 1); // 0 at top, 1 at bottom
    const w = THREE.MathUtils.lerp(topWidth, bottomWidth, Math.pow(t, 0.85));
    let yOff = py - length * 0.5;
    if (swallowSplit && t > 0.72) {
      // Pointed swallowtail center tip (V-cut outer edges)
      const edgeT = Math.abs(px) * 2; // 0 center, 1 edge
      yOff += edgeT * (t - 0.72) * length * 0.42;
    } else if (!swallowSplit && t > 0.78) {
      // Asymmetric scarf pennant slant
      yOff += (px + 0.5) * (t - 0.78) * length * 0.52;
    }
    // Gentle outward anatomical drape curve
    const zCurve = Math.sin(t * Math.PI * 0.85) * 0.028 + t * t * 0.032;
    pos.setXYZ(i, px * w, yOff, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D combat boot foot (beveled vamp, armored toe cap, defined heel & sole arch).
 */
function makeSculptedBootFootGeo(): THREE.ExtrudeGeometry {
  // Side profile in XY (X = forward along -Z after rotation, Y = height)
  const s = new THREE.Shape();
  s.moveTo(-0.072, 0.0); // heel back bottom
  s.lineTo(0.145, 0.0); // flat sole to toe
  s.lineTo(0.168, 0.018); // upturned boot toe tip
  s.lineTo(0.155, 0.052); // armored toe cap top
  s.lineTo(0.065, 0.078); // sloped vamp / instep
  s.lineTo(0.018, 0.118); // front ankle collar
  s.lineTo(-0.064, 0.115); // rear ankle collar
  s.lineTo(-0.076, 0.048); // heel counter
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.084,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.042);
  // Rotate so +X profile points forward along -Z (Kael's forward direction)
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sleek aerodynamic Umbral Rig Hip Scabbard (tapered hexagonal housing instead of chunky box).
 */
function makeAerodynamicPodGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.052, -0.072);
  shape.lineTo(0.052, -0.072);
  shape.lineTo(0.068, 0.025);
  shape.lineTo(0.034, 0.092);
  shape.lineTo(-0.034, 0.092);
  shape.lineTo(-0.068, 0.025);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.34);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Dual-layer Katana Riftblade: brushed steel spine + luminous spell-infused cutting edge!
 */
function makeKatanaRiftBladeGeos(): { spine: THREE.ExtrudeGeometry; edge: THREE.ExtrudeGeometry } {
  const spineShape = new THREE.Shape();
  spineShape.moveTo(0, -0.012);
  spineShape.lineTo(0.92, -0.015);
  spineShape.lineTo(1.22, 0.032);
  spineShape.lineTo(0.96, 0.036);
  spineShape.lineTo(0, 0.024);
  spineShape.closePath();

  const spine = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  spine.rotateY(Math.PI / 2);
  spine.translate(-0.006, 0, 0);
  spine.computeVertexNormals();

  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(0.02, -0.036);
  edgeShape.lineTo(0.9, -0.04);
  edgeShape.lineTo(1.26, 0.03);
  edgeShape.lineTo(0.93, -0.01);
  edgeShape.lineTo(0.02, -0.01);
  edgeShape.closePath();

  const edge = new THREE.ExtrudeGeometry(edgeShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  edge.rotateY(Math.PI / 2);
  edge.translate(-0.003, 0, 0);
  edge.computeVertexNormals();

  return { spine, edge };
}

/**
 * Sculpted 3D Jacket Lapel Wing (left or right).
 */
function makeJacketLapelGeo(side: -1 | 1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(side * 0.072, 0.25);
  s.lineTo(side * 0.135, 0.21);
  s.lineTo(side * 0.095, 0.12);
  s.lineTo(side * 0.112, 0.09);
  s.lineTo(side * 0.025, -0.04);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.008);
  geo.computeVertexNormals();
  return geo;
}

export interface ScoutRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  headRig: AnimeHeadRig;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cloakUpper: THREE.Mesh;
  cloakLower: THREE.Mesh;
  leftBlade: THREE.Mesh;
  rightBlade: THREE.Mesh;
  leftSlashArc: THREE.Mesh;
  rightSlashArc: THREE.Mesh;
  gasPlume: THREE.Mesh;
  leftHipAnchor: THREE.Object3D;
  rightHipAnchor: THREE.Object3D;
  shadowDisc: THREE.Mesh;
  setSpellTint: (spell: SpellCutId) => void;
  triggerVaultFlip: () => void;
  triggerHookRecoil: (side: 'left' | 'right') => void;
  triggerSkid: () => void;
  updateAnimation: (
    dt: number,
    speed: number,
    grounded: boolean,
    boosting: boolean,
    slashTimer: number,
    isSpin: boolean,
    leanX: number,
    leanZ: number,
    bladeRatio: number,
    velY?: number,
    yawRate?: number,
    aimPitch?: number,
    wallStanding?: boolean,
  ) => void;
}

/**
 * AAA Anime Protagonist ("Kael" — Veilridge Umbral Rig Hunter).
 * Heroic 7.5-head anime proportions, front-planar sculpted anime head with expressive crimson-gold eyes
 * & Oakhaven cheek scar, 20+ blade-tapered silver-streaked hair ribbons, tailored 3D-lapel midnight jacket
 * over crisp ivory collar, cross-chest ODM harness, multi-layered crimson scarf + twin spring tails,
 * curved hunter pauldrons, 4-panel crimson-lined swallowtail coat-tails, Ashen Vow crest cape,
 * aerodynamic hip scabbards, dual-material katana Riftblades, sculpted gloved hands & knee-high boots!
 */
export function createScoutCharacter(mats: GameMaterialLibrary): ScoutRig {
  const charOutline = mats.characterInkOutline;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  // Exact foot grounding: 1.12 (bodyPivot) - 0.02 (hip) - 0.52 (knee) - 0.58 (boot sole) = 0.00!
  bodyPivot.position.y = 1.12;
  root.add(bodyPivot);

  // =========================================================================
  // 1. HEROIC ATHLETIC TORSO, IVORY INNER SHIRT, 3D LAPELS & CROSS-CHEST HARNESS
  // =========================================================================
  const torsoGeo = makeSculptedTorsoGeo(0.62, 0.94, 20);
  const torso = addInkOutline(new THREE.Mesh(torsoGeo, mats.scoutJacket), charOutline);
  torso.position.y = -0.02;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Crisp ivory V-neck inner shirt panel & high stand collar visible through open lapels
  const innerShirtGeo = new THREE.CylinderGeometry(0.115, 0.075, 0.36, 12, 1, true, Math.PI * 0.74, Math.PI * 0.52);
  const innerShirt = new THREE.Mesh(innerShirtGeo, mats.scoutWhiteShirt);
  innerShirt.position.set(0, 0.41, -0.055);
  innerShirt.scale.set(1.05, 1, 0.92);
  bodyPivot.add(innerShirt);

  const innerNeckCollar = addInkOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.094, 0.095, 14, 1, true), mats.scoutWhiteShirt),
    charOutline,
  );
  innerNeckCollar.position.set(0, 0.595, -0.005);
  bodyPivot.add(innerNeckCollar);

  // Sculpted 3D Jacket Lapels with crimson under-trim & gilded lapel pins
  for (const s of [-1, 1] as const) {
    const lapel = addInkOutline(new THREE.Mesh(makeJacketLapelGeo(s), mats.scoutJacket), charOutline);
    lapel.position.set(s * 0.015, 0.31, -0.145);
    lapel.rotation.y = s * 0.24;
    lapel.rotation.x = -0.08;
    bodyPivot.add(lapel);

    // Gold lapel edge accent + academy rank stud
    const lapelPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), mats.brassAccent);
    lapelPin.position.set(s * 0.095, 0.495, -0.152);
    bodyPivot.add(lapelPin);
  }

  // High upturned rear obsidian jacket collar framing the scarf & neck
  const rearCollar = addInkOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.128, 0.13, 14, 1, true, -Math.PI * 0.56, Math.PI * 1.12),
      mats.scoutCloakPlain,
    ),
    charOutline,
  );
  rearCollar.position.set(0, 0.585, 0.022);
  bodyPivot.add(rearCollar);

  // 3D Cross-Chest Leather ODM Harness Straps + Glowing Sternum Aether Clasp!
  for (const s of [-1, 1] as const) {
    const strap = addInkOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.018), mats.scoutLeather),
      charOutline,
    );
    strap.position.set(0, 0.31, -0.148);
    strap.rotation.z = s * 0.54;
    bodyPivot.add(strap);

    // Back X-harness strap
    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.54, 0.018), mats.scoutLeather);
    backStrap.position.set(0, 0.31, 0.135);
    backStrap.rotation.z = s * 0.52;
    bodyPivot.add(backStrap);

    // Rib buckle hardware
    const chestBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.024), mats.brassAccent);
    chestBuckle.position.set(s * 0.12, 0.19, -0.138);
    chestBuckle.rotation.z = s * 0.54;
    bodyPivot.add(chestBuckle);
  }

  // Central gilded Aether sternum clasp where the cross-straps intersect
  const sternumRing = addInkOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 8), mats.brassAccent),
    charOutline,
  );
  sternumRing.rotation.x = Math.PI / 2;
  sternumRing.position.set(0, 0.315, -0.158);
  bodyPivot.add(sternumRing);

  const sternumGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), mats.aetherCore);
  sternumGem.position.set(0, 0.315, -0.168);
  bodyPivot.add(sternumGem);

  // =========================================================================
  // 2. MULTI-LAYERED CRIMSON BATTLE SCARF + DRAPE KNOT + TWIN SPRING TAILS
  // =========================================================================
  const scarfWrapLower = addInkOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.036, 10, 18), mats.scoutScarf),
    charOutline,
  );
  scarfWrapLower.rotation.x = Math.PI * 0.47;
  scarfWrapLower.rotation.y = 0.08;
  scarfWrapLower.scale.set(1.06, 0.96, 1.0);
  scarfWrapLower.position.set(0, 0.565, -0.005);
  bodyPivot.add(scarfWrapLower);

  const scarfWrapUpper = addInkOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.031, 10, 18), mats.scoutScarf),
    charOutline,
  );
  scarfWrapUpper.rotation.x = Math.PI * 0.52;
  scarfWrapUpper.rotation.y = -0.1;
  scarfWrapUpper.position.set(0.004, 0.602, -0.008);
  bodyPivot.add(scarfWrapUpper);

  // Sculpted front-left scarf knot + short front drape fold
  const scarfKnot = addInkOutline(
    new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), mats.scoutScarf),
    charOutline,
  );
  scarfKnot.scale.set(1.15, 0.85, 0.8);
  scarfKnot.position.set(-0.075, 0.545, -0.105);
  bodyPivot.add(scarfKnot);

  const scarfFrontDrapeGeo = makeTaperedClothGeo(0.085, 0.045, 0.24, false);
  const scarfFrontDrape = new THREE.Mesh(scarfFrontDrapeGeo, mats.scoutScarf);
  scarfFrontDrape.position.set(-0.082, 0.535, -0.135);
  scarfFrontDrape.rotation.z = -0.18;
  scarfFrontDrape.rotation.x = -0.14;
  bodyPivot.add(scarfFrontDrape);

  // Twin long tapered spring-animated crimson scarf tails trailing over left/right back
  const scarfTailGeoA = makeTaperedClothGeo(0.115, 0.055, 0.54, false);
  const scarfTailGeoB = makeTaperedClothGeo(0.095, 0.042, 0.48, false);

  const scarfTailA = new THREE.Mesh(scarfTailGeoA, mats.scoutScarf);
  scarfTailA.position.set(-0.08, 0.575, 0.145);
  scarfTailA.rotation.x = 0.26;
  scarfTailA.rotation.z = -0.14;
  bodyPivot.add(scarfTailA);

  const scarfTailA2 = new THREE.Mesh(makeTaperedClothGeo(0.055, 0.018, 0.46, false), mats.scoutScarf);
  scarfTailA2.position.set(0, -0.52, 0.032);
  scarfTailA.add(scarfTailA2);

  const scarfTailB = new THREE.Mesh(scarfTailGeoB, mats.scoutScarf);
  scarfTailB.position.set(0.075, 0.565, 0.14);
  scarfTailB.rotation.x = 0.32;
  scarfTailB.rotation.z = 0.16;
  bodyPivot.add(scarfTailB);

  const scarfTailB2 = new THREE.Mesh(makeTaperedClothGeo(0.042, 0.014, 0.42, false), mats.scoutScarf);
  scarfTailB2.position.set(0, -0.46, 0.028);
  scarfTailB.add(scarfTailB2);

  // =========================================================================
  // 3. CURVED HUNTER PAULDRONS + GILDED CLASP ASHEN VOW BACK CREST CAPE
  //    (NO lampshade shoulder cone — chest, lapels & scarf stay 100% sleek & visible!)
  // =========================================================================
  const curvedPaulGeo = makeCurvedHunterPauldronGeo();
  for (const s of [-1, 1] as const) {
    const paulGroup = new THREE.Group();
    paulGroup.position.set(s * 0.228, 0.545, -0.005);
    paulGroup.rotation.z = -s * 0.36;
    paulGroup.rotation.y = 0;

    const mainPlate = addInkOutline(new THREE.Mesh(curvedPaulGeo, mats.odmSteel), charOutline);
    mainPlate.castShadow = true;
    paulGroup.add(mainPlate);

    // Lower overlapping crimson-trimmed guard plate
    const subPlate = addInkOutline(new THREE.Mesh(curvedPaulGeo, mats.scoutJacket), charOutline);
    subPlate.scale.set(0.92, 0.86, 0.94);
    subPlate.position.set(0, -0.038, 0);
    paulGroup.add(subPlate);

    // Gold crest rim across top of pauldron
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 6, 16, Math.PI * 2), mats.brassAccent);
    goldRim.rotation.x = Math.PI * 0.5;
    goldRim.position.set(0, 0.036, 0);
    paulGroup.add(goldRim);

    bodyPivot.add(paulGroup);

    // Gilded cape clasp medallion at upper collar/shoulder front
    const clasp = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 6), mats.brassAccent),
      charOutline,
    );
    clasp.rotation.x = Math.PI / 2;
    clasp.position.set(s * 0.165, 0.555, -0.105);
    bodyPivot.add(clasp);
  }

  // Flowing crimson left-shoulder silk ribbon attached below left pauldron
  const shoulderRibbon = new THREE.Mesh(makeTaperedClothGeo(0.056, 0.018, 0.58, false), mats.scoutScarf);
  shoulderRibbon.position.set(-0.275, 0.515, 0.045);
  shoulderRibbon.rotation.z = -0.2;
  bodyPivot.add(shoulderRibbon);

  // Curved Back Crest Cape anchored cleanly behind shoulder blades (zero chest clipping!)
  const cloakUpperGeo = new THREE.CylinderGeometry(0.24, 0.36, 0.64, 16, 2, true, -Math.PI * 0.36, Math.PI * 0.72);
  cloakUpperGeo.translate(0, -0.32, -0.18);
  const cloakUpper = new THREE.Mesh(cloakUpperGeo, mats.scoutCloak);
  cloakUpper.position.set(0, 0.565, 0.175);
  cloakUpper.castShadow = true;
  bodyPivot.add(cloakUpper);

  const cloakLowerGeo = new THREE.CylinderGeometry(0.36, 0.49, 0.48, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
  cloakLowerGeo.translate(0, -0.24, -0.18);
  const cloakLower = new THREE.Mesh(cloakLowerGeo, mats.scoutCloakPlain);
  cloakLower.position.set(0, -0.62, 0.0);
  cloakUpper.add(cloakLower);

  // =========================================================================
  // 4. ORNATE BELT, 4-PANEL CRIMSON-LINED SWALLOWTAIL COAT-TAILS & SPINE TURBINE
  // =========================================================================
  const belt = addInkOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.028, 8, 22), mats.scoutLeather),
    charOutline,
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.74, 1);
  belt.position.y = 0.055;
  bodyPivot.add(belt);

  // Double-plated gilded waist buckle
  const waistBuckle = addInkOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.058, 0.024), mats.brassAccent),
    charOutline,
  );
  waistBuckle.position.set(0, 0.055, -0.135);
  bodyPivot.add(waistBuckle);

  // Tactical side leather pouches on belt
  for (const s of [-1, 1] as const) {
    const pouch = addInkOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.075), mats.scoutLeather),
      charOutline,
    );
    pouch.position.set(s * 0.185, 0.035, -0.05);
    pouch.rotation.y = s * 0.35;
    bodyPivot.add(pouch);
  }

  // 4-panel articulated swallowtail combat coat-tails (obsidian outer + crimson silk inner lining!)
  const rearTailGeo = makeTaperedClothGeo(0.19, 0.24, 0.64, true);
  const sideFlapGeo = makeTaperedClothGeo(0.14, 0.16, 0.44, true);

  const makeLinedTail = (geo: THREE.BufferGeometry) => {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(geo, mats.scoutCloakPlain);
    outer.castShadow = true;
    const inner = new THREE.Mesh(geo, mats.scoutCrimsonInner);
    inner.position.z = -0.005;
    inner.scale.set(0.95, 0.98, 1);
    g.add(outer, inner);
    return g;
  };

  const coatTailL = makeLinedTail(rearTailGeo);
  coatTailL.position.set(-0.115, 0.045, 0.115);
  coatTailL.rotation.y = -0.34;
  bodyPivot.add(coatTailL);

  const coatTailR = makeLinedTail(rearTailGeo);
  coatTailR.position.set(0.115, 0.045, 0.115);
  coatTailR.rotation.y = 0.34;
  bodyPivot.add(coatTailR);

  const coatFlapL = makeLinedTail(sideFlapGeo);
  coatFlapL.position.set(-0.175, 0.045, -0.02);
  coatFlapL.rotation.y = -Math.PI * 0.46;
  bodyPivot.add(coatFlapL);

  const coatFlapR = makeLinedTail(sideFlapGeo);
  coatFlapR.position.set(0.175, 0.045, -0.02);
  coatFlapR.rotation.y = Math.PI * 0.46;
  bodyPivot.add(coatFlapR);

  // Spinning Aether-Core Umbral Spine Turbine
  const turbineGroup = new THREE.Group();
  turbineGroup.position.set(0, 0.075, 0.175);
  const turbineCore = addInkOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.102, 0.21, 14), mats.odmSteel),
    charOutline,
  );
  turbineCore.rotation.x = Math.PI / 2;
  const turbineRing = new THREE.Group();
  turbineRing.position.z = 0.105;
  const haloTorus = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.015, 8, 16), mats.brassAccent);
  turbineRing.add(haloTorus);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.048, 0.015), mats.aetherCore);
    const a = (i / 4) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.102, Math.sin(a) * 0.102, 0);
    fin.rotation.z = a;
    turbineRing.add(fin);
  }
  const reactorOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 1), mats.aetherCore);
  reactorOrb.position.z = 0.108;
  turbineGroup.add(turbineCore, turbineRing, reactorOrb);
  bodyPivot.add(turbineGroup);

  // Pressurized Aether thruster plume
  const gasPlumeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const gasPlume = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.45, 12), gasPlumeMat);
  gasPlume.rotation.x = Math.PI / 2;
  gasPlume.position.set(0, 0.075, 0.92);
  bodyPivot.add(gasPlume);

  // =========================================================================
  // 5. SLEEK AERODYNAMIC UMBRAL RIG HIP SCABBARDS + WINCH REELS + AETHER VIALS
  // =========================================================================
  const aeroPodGeo = makeAerodynamicPodGeo();
  const makeHipGear = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.245, -0.055, 0.045);
    g.rotation.x = -0.26;
    g.rotation.z = side * 0.14;
    g.rotation.y = side * 0.08;

    const pod = addInkOutline(new THREE.Mesh(aeroPodGeo, mats.odmSteel), charOutline);
    pod.castShadow = true;
    g.add(pod);

    // Sleek gilded spine rail
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.62), mats.brassAccent);
    trim.position.set(0, 0.088, 0);
    g.add(trim);

    // Side brass grapple winch reel
    const winch = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 12), mats.brassAccent),
      charOutline,
    );
    winch.rotation.z = Math.PI / 2;
    winch.position.set(side * 0.068, 0.02, -0.24);
    g.add(winch);

    // Luminous Aether Core Vial tucked neatly along outer flank
    const vial = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.42, 6, 10), mats.aetherCore);
    vial.rotation.x = Math.PI / 2;
    vial.position.set(side * 0.048, 0.045, 0.02);
    g.add(vial);

    // 4 fanned spare Riftblade tips protruding cleanly from front sheath
    for (let b = 0; b < 4; b++) {
      const spareTip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.038, 0.16), mats.bladeSteel);
      spareTip.position.set((b - 1.5) * 0.018, -0.015, -0.36);
      g.add(spareTip);
    }

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.03, 0.06, 0.24),
      new THREE.Vector3(-side * 0.07, 0.1, 0.31),
      new THREE.Vector3(-side * 0.22, 0.09, 0.15),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.012, 6, false), mats.scoutLeather);
    g.add(hose);
    return g;
  };
  bodyPivot.add(makeHipGear(-1), makeHipGear(1));

  const leftHipAnchor = new THREE.Object3D();
  leftHipAnchor.position.set(-0.29, 0.02, -0.3);
  bodyPivot.add(leftHipAnchor);

  const rightHipAnchor = new THREE.Object3D();
  rightHipAnchor.position.set(0.29, 0.02, -0.3);
  bodyPivot.add(rightHipAnchor);

  // =========================================================================
  // 6. TRUE AAA STUDIO 3D SCULPTED ANIME HEAD, PARALLAX EYES, 3D LASHES & ANGEL-RING HAIR
  // =========================================================================
  const headRig = createAnimeHeadRig(
    KAEL_HEAD_PALETTE,
    charOutline,
    mats.scoutSkin,
    mats.brassAccent,
    mats.scoutScarf,
  );
  const head = headRig.root;
  head.position.set(0, 0.592, 0);
  bodyPivot.add(head);

  // =========================================================================
  // 7. ATHLETIC ARMS, ARMORED GAUNTLETS, SCULPTED GLOVED HANDS & DUAL-MATERIAL KATANA RIFTBLADES
  // =========================================================================
  const upperArmGeo = makeSculptedLimbGeo(0.32, 0.058, 0.054, 0.044, 14);
  const forearmGeo = makeSculptedLimbGeo(0.3, 0.048, 0.046, 0.036, 14);
  const katanaGeos = makeKatanaRiftBladeGeos();
  const slashArcGeo = new THREE.RingGeometry(0.88, 1.38, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.228, 0.525, 0);

    const upper = addInkOutline(new THREE.Mesh(upperArmGeo, mats.scoutJacket), charOutline);
    upper.castShadow = true;
    arm.add(upper);

    // Subtle crimson elbow wrap accent
    const elbowBand = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12), mats.scoutScarf);
    elbowBand.rotation.x = Math.PI / 2;
    elbowBand.position.y = -0.29;
    arm.add(elbowBand);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.31, 0);
    forearmPivot.rotation.x = 0.42;
    arm.add(forearmPivot);

    // Sculpted dark-steel hunter vambrace with crimson wrist-band & gold cuff
    const forearm = addInkOutline(new THREE.Mesh(forearmGeo, mats.odmSteel), charOutline);
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const vambraceRidge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.2, 0.042), mats.brassAccent);
    vambraceRidge.position.set(side * 0.032, -0.145, 0.01);
    forearmPivot.add(vambraceRidge);

    const cuff = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.048, 12), mats.brassAccent),
      charOutline,
    );
    cuff.position.y = -0.265;
    forearmPivot.add(cuff);

    // Sculpted gloved anime hand (beveled palm + curled finger block + thumb — zero sphere blob!)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.315, -0.02);
    const palm = addInkOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.062), mats.scoutLeather),
      charOutline,
    );
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.044), mats.scoutLeather);
    fingers.position.set(-side * 0.012, -0.032, -0.036);
    fingers.rotation.x = 0.45;
    const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.022, 0.018), mats.brassAccent);
    knucklePlate.position.set(0, -0.008, -0.034);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.034, 4, 6), mats.scoutLeather);
    thumb.position.set(-side * 0.028, 0.005, -0.024);
    thumb.rotation.x = 0.65;
    thumb.rotation.z = side * 0.35;
    handGroup.add(palm, fingers, knucklePlate, thumb);
    forearmPivot.add(handGroup);

    // ODM Trigger-Grip Katana Hilt + Ornate Diamond Gold Tsuba Guard + Glowing Pommel Gem
    const hilt = addInkOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.21), mats.odmSteel),
      charOutline,
    );
    hilt.position.set(0, -0.33, -0.095);
    forearmPivot.add(hilt);

    const triggerLever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.075), mats.brassAccent);
    triggerLever.position.set(0, -0.375, -0.12);
    triggerLever.rotation.x = 0.28;
    forearmPivot.add(triggerLever);

    const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), mats.aetherCore);
    pommelGem.position.set(0, -0.33, 0.018);
    forearmPivot.add(pommelGem);

    const tsuba = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.018, 4), mats.brassAccent),
      charOutline,
    );
    tsuba.rotation.x = Math.PI / 2;
    tsuba.scale.set(0.76, 1, 1.24);
    tsuba.position.set(0, -0.322, -0.2);
    forearmPivot.add(tsuba);

    // Dual-material Katana Riftblade: brushed steel spine + glowing spell cutting edge!
    const blade = addInkOutline(new THREE.Mesh(katanaGeos.spine, mats.bladeSteel), charOutline);
    blade.position.set(0, -0.322, -0.21);
    blade.castShadow = true;

    const bladeGlowEdge = new THREE.Mesh(katanaGeos.edge, mats.bladeEdgeGlow);
    blade.add(bladeGlowEdge);
    forearmPivot.add(blade);

    const slashMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: mats.slashTrailTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const slashArc = new THREE.Mesh(slashArcGeo, slashMat);
    slashArc.position.set(0, -0.322, -0.36);
    slashArc.rotation.x = Math.PI / 2;
    forearmPivot.add(slashArc);

    return { arm, forearmPivot, blade, slashArc };
  };

  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  bodyPivot.add(leftA.arm, rightA.arm);

  // =========================================================================
  // 8. LONG ATHLETIC LEGS, CROSSED THIGH STRAPS, ARMORED KNEES & SCULPTED KNEE-HIGH COMBAT BOOTS
  // =========================================================================
  const thighGeo = makeSculptedLimbGeo(0.54, 0.088, 0.078, 0.058, 16);
  const bootShaftGeo = makeSculptedLimbGeo(0.49, 0.064, 0.066, 0.048, 16);
  const bootFootGeo = makeSculptedBootFootGeo();

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105, -0.02, 0);

    const thigh = addInkOutline(new THREE.Mesh(thighGeo, mats.scoutTrousers), charOutline);
    thigh.castShadow = true;
    leg.add(thigh);

    // Crossed leather ODM thigh harness straps with brass buckle
    const thighStrapUpper = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), mats.scoutLeather);
    thighStrapUpper.rotation.x = Math.PI / 2 + 0.18;
    thighStrapUpper.position.y = -0.16;
    const thighStrapLower = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.011, 6, 16), mats.scoutLeather);
    thighStrapLower.rotation.x = Math.PI / 2 - 0.16;
    thighStrapLower.position.y = -0.27;
    const thighBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.022), mats.brassAccent);
    thighBuckle.position.set(side * 0.078, -0.21, -0.02);
    leg.add(thighStrapUpper, thighStrapLower, thighBuckle);

    // Articulated knee pivot (y = -0.52)
    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.52, 0);
    leg.add(shinPivot);

    // Hexagonal armored hunter knee guard with gilded diamond crest
    const kneePlate = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.115, 6), mats.odmSteel),
      charOutline,
    );
    kneePlate.scale.set(1.05, 1.0, 0.65);
    kneePlate.position.set(0, -0.01, -0.046);
    shinPivot.add(kneePlate);

    const kneeCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), mats.brassAccent);
    kneeCrest.scale.set(0.8, 1.2, 0.5);
    kneeCrest.position.set(0, -0.005, -0.078);
    shinPivot.add(kneeCrest);

    // Flared knee-high combat boot top cuff + crimson trim band + brass shin buckle
    const bootCuff = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.075, 14), mats.scoutLeather),
      charOutline,
    );
    bootCuff.position.set(0, -0.072, 0);
    shinPivot.add(bootCuff);

    const bootCrimsonBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0755, 0.071, 0.022, 14), mats.scoutScarf);
    bootCrimsonBand.position.set(0, -0.048, 0);
    shinPivot.add(bootCrimsonBand);

    const bootShaft = addInkOutline(new THREE.Mesh(bootShaftGeo, mats.scoutLeather), charOutline);
    bootShaft.position.y = -0.04;
    bootShaft.castShadow = true;
    shinPivot.add(bootShaft);

    // Front steel shin armor plate + ankle strap
    const shinGuard = addInkOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.24, 0.032), mats.odmSteel),
      charOutline,
    );
    shinGuard.position.set(0, -0.25, -0.048);
    shinPivot.add(shinGuard);

    const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.01, 6, 14), mats.brassAccent);
    ankleStrap.rotation.x = Math.PI / 2;
    ankleStrap.position.y = -0.455;
    shinPivot.add(ankleStrap);

    // Sculpted 3D combat boot foot (bottom of sole sits at y = -0.58 -> world y = 0.00!)
    const bootFoot = addInkOutline(new THREE.Mesh(bootFootGeo, mats.scoutLeather), charOutline);
    bootFoot.position.set(0, -0.58, -0.005);
    bootFoot.castShadow = true;
    shinPivot.add(bootFoot);

    // Armored steel toe cap highlight
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.034, 0.046), mats.odmSteel);
    toeCap.position.set(0, -0.548, -0.145);
    shinPivot.add(toeCap);

    return { leg, shinPivot };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  bodyPivot.add(leftL.leg, rightL.leg);

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.82, 16), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.022;
  root.add(shadowDisc);

  let walkPhase = 0;
  let spinAngle = 0;
  let flipTimer = 0;
  let skidTimer = 0;
  let recoilTimer = 0;
  let recoilSide = 1;
  let wasGrounded = true;
  let landSquash = 0;
  let animTime = 0;
  let smoothVelY = 0;
  let smoothYawRate = 0;
  let prevSpeed = 0;

  // Damped harmonic spring bone states for Kael's cloak, scarves, ribbons & 4-panel coat-tails!
  const springs = {
    cloakX: { v: 0.22, vel: 0 },
    cloakZ: { v: 0, vel: 0 },
    cloakLowX: { v: 0.14, vel: 0 },
    scarfAX: { v: 0.34, vel: 0 },
    scarfBX: { v: 0.38, vel: 0 },
    ribbonX: { v: 0.28, vel: 0 },
    coatX: { v: 0.2, vel: 0 },
  };

  const triggerVaultFlip = () => {
    flipTimer = 0.44;
  };

  const triggerHookRecoil = (side: 'left' | 'right') => {
    recoilTimer = 0.18;
    recoilSide = side === 'left' ? -1 : 1;
  };

  const triggerSkid = () => {
    skidTimer = 0.38;
    landSquash = 1.15;
  };

  const setSpellTint = (spell: SpellCutId) => {
    const hex = spell === 'ash_blink' ? 0xc084fc : spell === 'crimson_arc' ? 0xf87171 : 0x38bdf8;
    const edgeHex = spell === 'ash_blink' ? 0xd8b4fe : spell === 'crimson_arc' ? 0xfca5a5 : 0x7dd3fc;
    mats.bladeSteel.emissive.setHex(hex);
    mats.bladeEdgeGlow.color.setHex(edgeHex);
    mats.bladeEdgeGlow.emissive.setHex(hex);
    mats.aetherCore.emissive.setHex(hex);
    (leftA.slashArc.material as THREE.MeshBasicMaterial).color.setHex(hex);
    (rightA.slashArc.material as THREE.MeshBasicMaterial).color.setHex(hex);
    gasPlumeMat.color.setHex(hex);
    headRig.setAuraColor(hex, 0.22);
  };

  const BASE_HIP_Y = 1.12;

  const updateAnimation = (
    dt: number,
    speed: number,
    grounded: boolean,
    boosting: boolean,
    slashTimer: number,
    isSpin: boolean,
    leanX: number,
    leanZ: number,
    bladeRatio: number,
    velY = 0,
    yawRate = 0,
    aimPitch = 0,
    wallStanding = false,
  ) => {
    animTime += dt;
    const speedDelta = (speed - prevSpeed) / Math.max(0.004, dt);
    prevSpeed = speed;
    const accelImpulse = THREE.MathUtils.clamp(speedDelta * 0.012, -0.85, 0.95);

    const bladeScaleZ = bladeRatio <= 0.01 ? 0.24 : 0.5 + 0.5 * bladeRatio;
    leftA.blade.scale.z = bladeScaleZ;
    rightA.blade.scale.z = bladeScaleZ;

    smoothVelY += (Math.max(-24, Math.min(24, velY)) - smoothVelY) * Math.min(1, dt * 10);
    smoothYawRate += (Math.max(-6, Math.min(6, yawRate)) - smoothYawRate) * Math.min(1, dt * 9);

    turbineRing.rotation.z += dt * (2.4 + speed * 0.24 + (boosting ? 8.5 : 0));
    reactorOrb.rotation.y += dt * 3.1;
    reactorOrb.rotation.x += dt * 1.9;

    if (grounded && !wasGrounded) {
      landSquash = Math.max(landSquash, 1.0);
    }
    wasGrounded = grounded;
    landSquash = Math.max(0, landSquash - dt * 5.2);
    skidTimer = Math.max(0, skidTimer - dt);
    recoilTimer = Math.max(0, recoilTimer - dt);

    const isIdle = grounded && speed < 0.8 && skidTimer <= 0 && !wallStanding;
    const speedRatio = Math.min(1.6, speed / 32);
    const breathChest = isIdle ? Math.sin(animTime * 2.4) * 0.015 : 0;
    const stretchY =
      flipTimer > 0
        ? 1.08
        : skidTimer > 0
          ? 0.85
          : slashTimer > 0
            ? 1.06
            : boosting
              ? 1.14
              : 1.0 - landSquash * 0.17 + (!grounded && !wallStanding ? speedRatio * 0.07 : breathChest);
    const stretchXZ = 1.0 / Math.sqrt(Math.max(0.74, stretchY));
    bodyPivot.scale.set(stretchXZ, stretchY, stretchXZ);

    // Living heroic wind breeze even at idle so cloak, scarf, coat-tails & ponytail flow cinematically!
    const windStrength = Math.min(2.2, 0.36 + speed * 0.032 + (boosting ? 0.68 : 0));
    const tWave = animTime * (6.8 + speed * 0.28);
    const wave = Math.sin(tWave) * (0.075 + windStrength * 0.13);
    const wave2 = Math.cos(tWave * 1.38 - 0.8) * (0.1 + windStrength * 0.16);
    const liftLag = THREE.MathUtils.clamp(-smoothVelY * 0.042, -0.68, 0.78);
    const turnSway = THREE.MathUtils.clamp(-smoothYawRate * 0.2, -0.72, 0.72);
    const idleBreezeZ = isIdle ? 0.14 + Math.sin(animTime * 1.6) * 0.07 : 0;

    const stepS = (s: { v: number; vel: number }, target: number, k: number, d: number) => {
      const next = stepSpring(s.v, s.vel, target, k, d, dt);
      s.v = next.value;
      s.vel = next.velocity;
      return next.value;
    };

    const cloakTargetX = Math.max(-0.2, 0.18 + windStrength * 0.68 + liftLag * 0.55 + accelImpulse * 0.38);
    const cX = stepS(springs.cloakX, cloakTargetX, 78, 8.2);
    const cZ = stepS(springs.cloakZ, turnSway * 0.52 + idleBreezeZ, 72, 7.6);
    const cLowX = stepS(springs.cloakLowX, 0.14 + windStrength * 0.44 - wave * 0.8 + liftLag * 0.35, 64, 6.8);

    cloakUpper.rotation.x = cX + wave * 0.5;
    cloakUpper.rotation.z = cZ;
    cloakLower.rotation.x = cLowX;

    const sAX = stepS(springs.scarfAX, 0.32 + windStrength * 0.88 + liftLag * 0.55 + accelImpulse * 0.45, 92, 7.4);
    const sBX = stepS(springs.scarfBX, 0.36 + windStrength * 0.84 + liftLag * 0.48 + accelImpulse * 0.42, 86, 7.1);
    scarfTailA.rotation.x = sAX + wave * 0.85;
    scarfTailA.rotation.z = -0.16 + cZ * 1.35 + Math.sin(tWave * 0.75) * (0.1 + windStrength * 0.1);
    scarfTailA2.rotation.x = 0.18 + windStrength * 0.46 + wave2;
    scarfTailB.rotation.x = sBX + Math.cos(tWave * 1.1) * (0.12 + windStrength * 0.1);
    scarfTailB.rotation.z = 0.16 + cZ * 1.25 + Math.cos(tWave * 0.8) * (0.1 + windStrength * 0.1);
    scarfTailB2.rotation.x = 0.2 + windStrength * 0.42 - wave2 * 0.85;
    scarfFrontDrape.rotation.z = -0.18 + cZ * 0.55 + wave * 0.25;

    const coatXVal = stepS(springs.coatX, 0.18 + windStrength * 0.62 + liftLag * 0.42 + accelImpulse * 0.32, 84, 8.4);
    coatTailL.rotation.x = coatXVal + wave * 0.65;
    coatTailL.rotation.z = -0.14 + cZ * 0.9;
    coatTailR.rotation.x = coatXVal - wave * 0.6;
    coatTailR.rotation.z = 0.14 + cZ * 0.9;
    coatFlapL.rotation.z = -0.16 - windStrength * 0.22 + wave * 0.35;
    coatFlapR.rotation.z = 0.16 + windStrength * 0.22 - wave * 0.35;

    const ribX = stepS(springs.ribbonX, 0.24 + windStrength * 0.92 + liftLag * 0.55 + accelImpulse * 0.5, 96, 6.9);
    shoulderRibbon.rotation.x = ribX + wave2 * 0.7;
    shoulderRibbon.rotation.z = -0.2 + cZ * 1.5 + Math.sin(tWave * 0.9) * 0.14;

    // Live 3D Sculpted Anime Head update: dynamic expressions, SDF face shadows, blinks, gaze & spring ponytail!
    const mood = selectCombatExpression({
      slashTimer,
      boosting,
      isColossus: false,
      hitTimer: 0,
      speed,
      grounded,
      wallRunning: false,
      wallStanding,
      comboCount: 0,
      timeSinceKill: 10,
      inDojo: isIdle,
      hasLockedTarget: false,
      targetYawOffset: 0,
      targetPitchOffset: 0,
    });
    if (!isIdle) {
      headRig.setExpression(mood.expression);
    }
    headRig.update(
      dt,
      speed,
      grounded,
      boosting,
      smoothVelY,
      smoothYawRate,
      walkPhase,
      isIdle,
      mood.gazeX,
      mood.gazeY,
    );

    const targetPlume = boosting ? 0.92 : speed > 28 && !grounded ? 0.32 : 0;
    gasPlumeMat.opacity += (targetPlume - gasPlumeMat.opacity) * Math.min(1, dt * 16);
    gasPlume.scale.set(
      0.85 + Math.random() * 0.35,
      boosting ? 1.35 + Math.random() * 0.6 : 0.45,
      0.85 + Math.random() * 0.35,
    );

    const recoilPulse = recoilTimer > 0 ? Math.sin((recoilTimer / 0.18) * Math.PI) : 0;

    // Velocity-Based Banking, Aero Dive Pitch, Wall-Standing, Skid & Heroic Contrapposto Idle!
    if (slashTimer > 0 && isSpin) {
      spinAngle += dt * 31;
      bodyPivot.rotation.z = spinAngle;
      bodyPivot.rotation.x = 0.42;
      bodyPivot.rotation.y = Math.sin(spinAngle * 0.5) * 0.25;
      bodyPivot.position.y = BASE_HIP_Y + 0.02;
      bodyPivot.position.z += (0 - bodyPivot.position.z) * Math.min(1, dt * 16);
    } else if (flipTimer > 0) {
      flipTimer = Math.max(0, flipTimer - dt);
      const flipProgress = 1 - flipTimer / 0.44;
      bodyPivot.rotation.x = -flipProgress * Math.PI * 2;
      bodyPivot.rotation.z += (leanZ - bodyPivot.rotation.z) * Math.min(1, dt * 10);
      bodyPivot.rotation.y *= Math.exp(-12 * dt);
      bodyPivot.position.y = BASE_HIP_Y + Math.sin(flipProgress * Math.PI) * 0.22;
      bodyPivot.position.z += (0 - bodyPivot.position.z) * Math.min(1, dt * 16);
    } else if (wallStanding) {
      // Iconic perpendicular anime Wall-Standing! Boots press squarely onto vertical wall (-Z), head points out (+Z = +wallNormal), chest faces UP toward rooftop!
      spinAngle = 0;
      const wallBob = speed > 1.2 ? Math.abs(Math.sin(walkPhase)) * 0.07 : Math.sin(animTime * 2.4) * 0.018;
      bodyPivot.position.y = 0.96 + wallBob;
      bodyPivot.position.x = 0;
      bodyPivot.position.z += (0.5 - bodyPivot.position.z) * Math.min(1, dt * 18);
      bodyPivot.rotation.x += (Math.PI * 0.47 - bodyPivot.rotation.x) * Math.min(1, dt * 16);
      bodyPivot.rotation.z += (leanZ * 0.45 - bodyPivot.rotation.z) * Math.min(1, dt * 12);
      bodyPivot.rotation.y += (0 - bodyPivot.rotation.y) * Math.min(1, dt * 12);
    } else if (skidTimer > 0 && grounded) {
      spinAngle = 0;
      bodyPivot.position.y = BASE_HIP_Y - 0.24;
      bodyPivot.position.x = 0;
      bodyPivot.position.z += (0 - bodyPivot.position.z) * Math.min(1, dt * 16);
      bodyPivot.rotation.x += (0.48 - bodyPivot.rotation.x) * Math.min(1, dt * 16);
      bodyPivot.rotation.z += (-0.28 - bodyPivot.rotation.z) * Math.min(1, dt * 14);
      bodyPivot.rotation.y += (0.42 - bodyPivot.rotation.y) * Math.min(1, dt * 14);
    } else {
      spinAngle = 0;
      const runBob = grounded && speed > 0.8 ? Math.abs(Math.sin(walkPhase)) * 0.08 : Math.sin(animTime * 2.4) * 0.022;
      const idleWeightShift = isIdle ? 0.022 + Math.sin(animTime * 1.2) * 0.016 : 0;
      bodyPivot.position.y = BASE_HIP_Y + (isIdle ? -0.02 : 0) + runBob - landSquash * 0.16;
      bodyPivot.position.x = idleWeightShift;
      bodyPivot.position.z += (0 - bodyPivot.position.z) * Math.min(1, dt * 16);

      const boostPitch = !grounded ? THREE.MathUtils.clamp((speed - 14) * 0.015 + (boosting ? 0.34 : 0), 0, 0.92) : 0;
      const targetPitch =
        grounded && speed > 3
          ? 0.24 * Math.min(1, speed / 12)
          : isIdle
            ? 0.045
            : THREE.MathUtils.clamp(leanX + boostPitch - recoilPulse * 0.18, -0.45, 1.08);
      const targetRoll = isIdle
        ? -0.045 - Math.sin(animTime * 1.2) * 0.015
        : THREE.MathUtils.clamp(leanZ + recoilPulse * recoilSide * 0.14, -0.78, 0.78);

      bodyPivot.rotation.z += (targetRoll - bodyPivot.rotation.z) * Math.min(1, dt * 12);
      bodyPivot.rotation.x += (targetPitch - bodyPivot.rotation.x) * Math.min(1, dt * 12);
      // Heroic 3/4 swordsman contrapposto torso angle at idle instead of flat facing-forward box!
      const targetTwist =
        grounded && speed > 1
          ? Math.sin(walkPhase) * 0.14
          : isIdle
            ? 0.24 + Math.sin(animTime * 1.2) * 0.04
            : -targetRoll * 0.42 + recoilPulse * recoilSide * 0.22;
      bodyPivot.rotation.y += (targetTwist - bodyPivot.rotation.y) * Math.min(1, dt * 10);
    }

    // Expressive head tracking (counter-rotates against contrapposto torso so Kael locks eyes heroically forward!)
    const idleGlanceY = isIdle ? -0.22 + Math.sin(animTime * 0.85) * 0.12 : 0;
    const idleTiltZ = isIdle ? 0.04 + Math.sin(animTime * 0.85) * 0.035 : 0;
    const targetHeadPitch = wallStanding
      ? -0.18
      : THREE.MathUtils.clamp(-bodyPivot.rotation.x * 0.65 - aimPitch * 0.45 + (isIdle ? -0.02 : 0), -0.68, 0.52);
    const targetHeadYaw = THREE.MathUtils.clamp(idleGlanceY - smoothYawRate * 0.08, -0.45, 0.45);
    head.rotation.x += (targetHeadPitch - head.rotation.x) * Math.min(1, dt * 10);
    head.rotation.y += (targetHeadYaw - head.rotation.y) * Math.min(1, dt * 8);
    head.rotation.z += ((-bodyPivot.rotation.z * 0.28 + idleTiltZ) - head.rotation.z) * Math.min(1, dt * 10);

    // Wide luminous anime blade smear arcs & expressive 2-stage arm/elbow choreography
    const arcAlpha = slashTimer > 0 ? Math.min(0.95, slashTimer * 3.4) : 0;
    (leftA.slashArc.material as THREE.MeshBasicMaterial).opacity = arcAlpha;
    (rightA.slashArc.material as THREE.MeshBasicMaterial).opacity = arcAlpha;
    const arcScale = slashTimer > 0 ? 1.25 + (1 - Math.min(1, slashTimer / 0.38)) * 0.45 : 1.0;
    leftA.slashArc.scale.setScalar(arcScale);
    rightA.slashArc.scale.setScalar(arcScale);

    if (slashTimer > 0) {
      const p = 1 - Math.min(1, slashTimer / 0.38);
      const snap = Math.sin(p * Math.PI * 2.5);
      leftA.arm.rotation.set(-1.62 + snap * 1.32, 0.58, -1.02);
      rightA.arm.rotation.set(-1.62 - snap * 1.32, -0.58, 1.02);
      leftA.forearmPivot.rotation.x = 0.2 + Math.abs(snap) * 0.48;
      rightA.forearmPivot.rotation.x = 0.2 + Math.abs(snap) * 0.48;
      leftA.slashArc.rotation.z = p * Math.PI * 2.1;
      rightA.slashArc.rotation.z = -p * Math.PI * 2.1;
    } else if (wallStanding) {
      if (speed > 1.2) {
        const climbSwing = Math.sin(walkPhase) * 0.65;
        leftA.arm.rotation.set(0.32 + climbSwing, 0.14, -0.34);
        rightA.arm.rotation.set(0.32 - climbSwing, -0.14, 0.34);
        leftA.forearmPivot.rotation.x = 0.58;
        rightA.forearmPivot.rotation.x = 0.58;
      } else {
        // Heroic poised wall-stand guard stance (boots planted squarely on wall!)
        const breath = Math.sin(animTime * 2.4) * 0.04;
        leftA.arm.rotation.set(0.24 + breath, 0.26, -0.42);
        rightA.arm.rotation.set(0.42 - breath, -0.22, 0.46);
        leftA.forearmPivot.rotation.x = -0.58;
        rightA.forearmPivot.rotation.x = -0.28;
      }
    } else if (skidTimer > 0 && grounded) {
      leftA.arm.rotation.set(0.65, 0.3, -0.95);
      rightA.arm.rotation.set(-0.72, -0.25, 0.65);
      leftA.forearmPivot.rotation.x = 0.2;
      rightA.forearmPivot.rotation.x = -0.45;
    } else if (!grounded) {
      const boostSpread = boosting ? 0.34 : 0;
      const lKick = recoilSide < 0 ? recoilPulse * 0.45 : 0;
      const rKick = recoilSide > 0 ? recoilPulse * 0.45 : 0;
      leftA.arm.rotation.set(0.98 + boostSpread - lKick, 0.34, -0.82 - boostSpread * 0.42);
      rightA.arm.rotation.set(0.98 + boostSpread - rKick, -0.34, 0.82 + boostSpread * 0.42);
      leftA.forearmPivot.rotation.x = 0.25;
      rightA.forearmPivot.rotation.x = 0.25;
    } else if (speed > 0.8) {
      const amp = Math.min(1, speed / 11) * 0.85;
      leftA.arm.rotation.set(Math.sin(walkPhase) * amp + 0.35, 0.12, -0.26);
      rightA.arm.rotation.set(-Math.sin(walkPhase) * amp + 0.35, -0.12, 0.26);
      leftA.forearmPivot.rotation.x = 0.65;
      rightA.forearmPivot.rotation.x = 0.65;
    } else {
      // Dramatic asymmetrical anime hunter idle stance (right katana swept low-wide, left poised guard!)
      const breath = Math.sin(animTime * 2.4) * 0.055;
      const sway = Math.cos(animTime * 1.2) * 0.04;
      leftA.arm.rotation.set(0.16 + breath, 0.32 + sway, -0.36 - breath * 0.25);
      rightA.arm.rotation.set(0.46 - breath, -0.18 + sway, 0.42 + breath * 0.25);
      leftA.forearmPivot.rotation.x = -0.86 + breath * 0.3;
      rightA.forearmPivot.rotation.x = -0.26 - breath * 0.25;
    }

    // Articulated hip + knee choreography (contrapposto stance, sprint knee-drive, wall-run, skid, air-tuck!)
    if (flipTimer > 0) {
      leftL.leg.rotation.set(-1.18, 0, 0);
      rightL.leg.rotation.set(-1.08, 0, 0);
      leftL.shinPivot.rotation.x = 1.78;
      rightL.shinPivot.rotation.x = 1.68;
    } else if (wallStanding) {
      if (speed > 1.2) {
        walkPhase += speed * dt * 1.25;
        const wStride = Math.min(1, speed / 10) * 0.78;
        const lSin = Math.sin(walkPhase);
        leftL.leg.rotation.set(lSin * wStride, 0, -0.05);
        rightL.leg.rotation.set(-lSin * wStride, 0, 0.05);
        leftL.shinPivot.rotation.x = Math.max(0.14, (-lSin * 0.5 + 0.55) * wStride * 1.15);
        rightL.shinPivot.rotation.x = Math.max(0.14, (lSin * 0.5 + 0.55) * wStride * 1.15);
      } else {
        // Stationary wall-stand: both boots planted firmly & perpendicularly onto the vertical wall!
        leftL.leg.rotation.set(-0.18, 0, -0.09);
        rightL.leg.rotation.set(0.12, 0, 0.09);
        leftL.shinPivot.rotation.x = 0.24;
        rightL.shinPivot.rotation.x = 0.16;
      }
    } else if (skidTimer > 0 && grounded) {
      leftL.leg.rotation.set(-0.92, 0, -0.08);
      rightL.leg.rotation.set(0.56, 0, 0.08);
      leftL.shinPivot.rotation.x = 1.25;
      rightL.shinPivot.rotation.x = 0.88;
    } else if (grounded && speed > 0.6) {
      walkPhase += speed * dt * 1.25;
      const stride = Math.min(1, speed / 10) * 0.88;
      const lSin = Math.sin(walkPhase);
      const rSin = -lSin;
      leftL.leg.rotation.set(lSin * stride, 0, -0.02);
      rightL.leg.rotation.set(rSin * stride, 0, 0.02);
      leftL.shinPivot.rotation.x = Math.max(0.08, (-lSin * 0.5 + 0.55) * stride * 1.25);
      rightL.shinPivot.rotation.x = Math.max(0.08, (-rSin * 0.5 + 0.55) * stride * 1.25);
    } else if (!grounded) {
      const tuck = boosting ? 0.98 : 0.72;
      leftL.leg.rotation.x += (-tuck - leftL.leg.rotation.x) * Math.min(1, dt * 11);
      rightL.leg.rotation.x += (0.52 - rightL.leg.rotation.x) * Math.min(1, dt * 11);
      leftL.leg.rotation.z += (-0.06 - leftL.leg.rotation.z) * Math.min(1, dt * 10);
      rightL.leg.rotation.z += (0.06 - rightL.leg.rotation.z) * Math.min(1, dt * 10);
      leftL.shinPivot.rotation.x += (1.38 - leftL.shinPivot.rotation.x) * Math.min(1, dt * 11);
      rightL.shinPivot.rotation.x += (0.62 - rightL.shinPivot.rotation.x) * Math.min(1, dt * 11);
    } else {
      // Heroic anime contrapposto idle stance (front left boot stepped out, back right boot braced!)
      const shift = Math.sin(animTime * 1.2) * 0.025;
      leftL.leg.rotation.x += ((-0.16 + shift) - leftL.leg.rotation.x) * Math.min(1, dt * 8);
      rightL.leg.rotation.x += ((0.14 - shift) - rightL.leg.rotation.x) * Math.min(1, dt * 8);
      leftL.leg.rotation.z += (-0.095 - leftL.leg.rotation.z) * Math.min(1, dt * 8);
      rightL.leg.rotation.z += (0.085 - rightL.leg.rotation.z) * Math.min(1, dt * 8);
      leftL.shinPivot.rotation.x += ((0.22 + landSquash * 0.45) - leftL.shinPivot.rotation.x) * Math.min(1, dt * 10);
      rightL.shinPivot.rotation.x += ((0.1 + landSquash * 0.45) - rightL.shinPivot.rotation.x) * Math.min(1, dt * 10);
    }
  };

  return {
    root,
    bodyPivot,
    head,
    headRig,
    leftArm: leftA.arm,
    rightArm: rightA.arm,
    leftLeg: leftL.leg,
    rightLeg: rightL.leg,
    cloakUpper,
    cloakLower,
    leftBlade: leftA.blade,
    rightBlade: rightA.blade,
    leftSlashArc: leftA.slashArc,
    rightSlashArc: rightA.slashArc,
    gasPlume,
    leftHipAnchor,
    rightHipAnchor,
    shadowDisc,
    setSpellTint,
    triggerVaultFlip,
    triggerHookRecoil,
    triggerSkid,
    updateAnimation,
  };
}

export interface PlayableColossusRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  shockwaveRing: THREE.Mesh;
  updateAnimation: (
    dt: number,
    speed: number,
    grounded: boolean,
    slamTimer: number,
    slamSide: number,
  ) => void;
}

/**
 * Towering 14-Meter Playable Ashen Colossus (Player's Titan Awakening Form [G]!).
 * Volcanic obsidian musculature with glowing magma veins, horned bone crown, jagged shoulder armor,
 * heavy glowing gauntlets, and earth-shattering haymaker/slam shockwaves!
 */
export function createPlayableColossus(mats: GameMaterialLibrary): PlayableColossusRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scale = 1.38; // ~14 meters tall!
  const torsoGeo = makeSculptedTorsoGeo(4.3 * scale, 7.2 * scale, 18);
  const torso = addInkOutline(new THREE.Mesh(torsoGeo, mats.colossusSkin), mats.inkOutline, 1.035);
  torso.position.y = 4.0 * scale;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Glowing molten core crest on chest
  const coreCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.75 * scale, 0), mats.colossusGlow);
  coreCrest.position.set(0, 6.9 * scale, -1.05 * scale);
  coreCrest.scale.set(1.1, 1.35, 0.55);
  bodyGroup.add(coreCrest);

  // Dorsal volcanic magma spine crystals along back (iconic 3rd-person hero silhouette!)
  const spineCrystalGeo = new THREE.ConeGeometry(0.32 * scale, 1.35 * scale, 5);
  for (let i = 0; i < 5; i++) {
    const fin = addInkOutline(new THREE.Mesh(spineCrystalGeo, mats.colossusGlow), mats.inkOutline, 1.06);
    const t = i / 4;
    fin.position.set(0, (7.7 - t * 3.1) * scale, (0.95 + Math.sin(t * Math.PI) * 0.28) * scale);
    fin.rotation.x = Math.PI * 0.38;
    fin.scale.setScalar(1.05 - Math.abs(t - 0.35) * 0.45);
    bodyGroup.add(fin);
  }

  // Sculpted obsidian war-skirt tassets around waist
  const tassetGeo = new THREE.BoxGeometry(1.15 * scale, 1.65 * scale, 0.24 * scale);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tasset = addInkOutline(new THREE.Mesh(tassetGeo, mats.colossusArmor), mats.inkOutline, 1.04);
    tasset.position.set(Math.sin(a) * 1.25 * scale, 4.05 * scale, Math.cos(a) * 1.05 * scale);
    tasset.rotation.y = a;
    tasset.rotation.x = 0.22;
    bodyGroup.add(tasset);
  }

  // Jagged forged-obsidian shoulder pauldrons + upward magma horns
  const paulGeo = makePauldronGeo(10.5 * scale);
  for (const s of [-1, 1]) {
    const paul = addInkOutline(new THREE.Mesh(paulGeo, mats.colossusArmor), mats.inkOutline, 1.045);
    paul.position.set(s * 1.95 * scale, 7.75 * scale, 0);
    paul.scale.x = s;
    paul.rotation.z = -s * 0.25;
    bodyGroup.add(paul);

    const shoulderSpike = addInkOutline(
      new THREE.Mesh(new THREE.ConeGeometry(0.28 * scale, 1.35 * scale, 5), mats.colossusGlow),
      mats.inkOutline,
      1.05,
    );
    shoulderSpike.position.set(s * 2.25 * scale, 8.45 * scale, 0.1 * scale);
    shoulderSpike.rotation.z = -s * 0.45;
    bodyGroup.add(shoulderSpike);
  }

  // Head + Swept Obsidian-Bone Horns + Glowing Furnace Eyes (faces -Z to match player forward!)
  const head = new THREE.Group();
  head.position.set(0, 8.2 * scale, 0);
  bodyGroup.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scale, 0.78 * scale, 1.0 * scale, 12), mats.colossusSkin);
  neck.position.y = 0.38 * scale;
  head.add(neck);

  const cranium = addInkOutline(
    new THREE.Mesh(makeSculptedHeadGeo(0.95 * scale, 18), mats.colossusFace),
    mats.inkOutline,
    1.04,
  );
  cranium.position.y = 1.56 * scale;
  cranium.rotation.y = 0; // faces -Z (player forward!)
  cranium.castShadow = true;
  head.add(cranium);

  // Twin curved demon-king bone horns sweeping back
  for (const s of [-1, 1]) {
    head.add(
      makeHairLockMesh(
        [
          new THREE.Vector3(s * 0.55 * scale, 2.05 * scale, -0.25 * scale),
          new THREE.Vector3(s * 1.15 * scale, 2.65 * scale, 0.15 * scale),
          new THREE.Vector3(s * 1.35 * scale, 3.25 * scale, 0.82 * scale),
        ],
        0.24 * scale,
        mats.colossusArmor,
        mats.inkOutline,
      ),
    );
  }

  // Fiery swept mane locks behind head
  for (let i = -2; i <= 2; i++) {
    head.add(
      makeHairLockMesh(
        [
          new THREE.Vector3(i * 0.32 * scale, 2.25 * scale, 0.25 * scale),
          new THREE.Vector3(i * 0.45 * scale, 1.85 * scale, 1.05 * scale),
          new THREE.Vector3(i * 0.5 * scale, 1.05 * scale, 1.32 * scale),
        ],
        0.2 * scale,
        mats.colossusGlow,
        mats.inkOutline,
      ),
    );
  }

  // Massive Sculpted Arms & Glowing Molten Fists
  const upperArmGeo = makeSculptedLimbGeo(2.2 * scale, 0.56 * scale, 0.62 * scale, 0.44 * scale, 12);
  const lowerArmGeo = makeSculptedLimbGeo(2.25 * scale, 0.48 * scale, 0.56 * scale, 0.38 * scale, 12);
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.98 * scale, 7.65 * scale, 0);
    const upper = addInkOutline(new THREE.Mesh(upperArmGeo, mats.colossusSkin), mats.inkOutline, 1.04);
    upper.castShadow = true;
    const lower = addInkOutline(new THREE.Mesh(lowerArmGeo, mats.colossusArmor), mats.inkOutline, 1.04);
    lower.position.y = -2.1 * scale;
    lower.castShadow = true;
    const fist = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(0.62 * scale, 0), mats.colossusGlow), mats.inkOutline, 1.05);
    fist.position.y = -4.35 * scale;
    arm.add(upper, lower, fist);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Massive Muscular Legs
  const thighGeo = makeSculptedLimbGeo(2.2 * scale, 0.72 * scale, 0.68 * scale, 0.48 * scale, 14);
  const shinGeo = makeSculptedLimbGeo(2.1 * scale, 0.52 * scale, 0.56 * scale, 0.38 * scale, 14);
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.8 * scale, 4.2 * scale, 0);
    const thigh = addInkOutline(new THREE.Mesh(thighGeo, mats.colossusSkin), mats.inkOutline, 1.04);
    const shin = addInkOutline(new THREE.Mesh(shinGeo, mats.colossusArmor), mats.inkOutline, 1.04);
    shin.position.y = -2.1 * scale;
    leg.add(thigh, shin);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockwaveRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 5.2, 32), shockMat);
  shockwaveRing.rotation.x = -Math.PI / 2;
  shockwaveRing.position.y = 0.14;
  root.add(shockwaveRing);

  let stridePhase = 0;

  const updateAnimation = (
    dt: number,
    speed: number,
    grounded: boolean,
    slamTimer: number,
    slamSide: number,
  ) => {
    if (grounded && speed > 0.8) {
      stridePhase += speed * dt * 0.32;
      const amp = Math.min(1, speed / 20) * 0.62;
      leftLeg.rotation.x = Math.sin(stridePhase) * amp;
      rightLeg.rotation.x = -Math.sin(stridePhase) * amp;
      bodyGroup.position.y = Math.abs(Math.sin(stridePhase)) * 0.45;
    } else if (!grounded) {
      leftLeg.rotation.x = -0.35;
      rightLeg.rotation.x = 0.32;
      bodyGroup.position.y = 0;
    } else {
      leftLeg.rotation.x *= Math.exp(-8 * dt);
      rightLeg.rotation.x *= Math.exp(-8 * dt);
      bodyGroup.position.y = Math.sin(performance.now() * 0.003) * 0.12;
    }

    if (slamTimer > 0) {
      const p = 1 - Math.min(1, slamTimer / 0.42);
      const punch = Math.sin(p * Math.PI);
      const squash = 1.0 + Math.sin(p * Math.PI) * 0.08;
      bodyGroup.scale.set(1.0 / Math.sqrt(squash), squash, 1.0 / Math.sqrt(squash));
      head.rotation.x = -0.26 * punch;
      // Positive rotation.x swings hanging arms FORWARD toward -Z (into enemies!)
      if (slamSide < 0) {
        leftArm.rotation.set(1.92 * punch, 0.3, -0.34);
        rightArm.rotation.set(-0.48, 0, 0.3);
        bodyGroup.rotation.y = -0.46 * punch;
        bodyGroup.rotation.x = 0.2 * punch;
      } else {
        rightArm.rotation.set(1.92 * punch, -0.3, 0.34);
        leftArm.rotation.set(-0.48, 0, -0.3);
        bodyGroup.rotation.y = 0.46 * punch;
        bodyGroup.rotation.x = 0.2 * punch;
      }
      shockMat.opacity = (1 - p) * 0.9;
      shockwaveRing.scale.setScalar(1 + p * 4.4);
    } else {
      bodyGroup.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 10));
      bodyGroup.rotation.y *= Math.exp(-10 * dt);
      bodyGroup.rotation.x *= Math.exp(-10 * dt);
      head.rotation.x *= Math.exp(-8 * dt);
      shockMat.opacity = 0;
      shockwaveRing.scale.setScalar(1);
      const armAmp = Math.min(1, speed / 18) * 0.62;
      leftArm.rotation.set(-Math.sin(stridePhase) * armAmp - 0.16, 0, -0.2);
      rightArm.rotation.set(Math.sin(stridePhase) * armAmp - 0.16, 0, 0.2);
    }
    coreCrest.scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.1);
  };

  return {
    root,
    bodyGroup,
    shockwaveRing,
    updateAnimation,
  };
}

export interface TitanRig {
  id: string;
  archetype: TitanArchetype;
  displayName: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  napeMesh: THREE.Mesh;
  napeHalo: THREE.Mesh;
  warningRing: THREE.Mesh;
  height: number;
  bodyRadius: number;
  napeRadius: number;
  hitMeshes: THREE.Mesh[];
  getNapeWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getBodyCenterWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  setFlash: (intensity: number) => void;
  setNapePulse: (pulse: number) => void;
}

/**
 * Original Dark-Fantasy Hollowborn, Ironbound Academy Constructs, and Crimson Academy Masters!
 */
export function createTitanMesh(
  id: string,
  archetype: TitanArchetype,
  height: number,
  mats: GameMaterialLibrary,
  displayName?: string,
): TitanRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scale = height / 10.0;
  const hitMeshes: THREE.Mesh[] = [];
  const registerHit = (m: THREE.Mesh) => {
    m.userData.titanId = id;
    hitMeshes.push(m);
    return m;
  };

  const isConstruct = archetype === 'iron_construct';
  const isMaster = archetype === 'academy_master';
  const isSovereign = archetype === 'abyssal_sovereign';

  const skinBase = isConstruct
    ? mats.dummyWood.clone()
    : isMaster
      ? mats.masterArmor.clone()
      : isSovereign
        ? mats.titanMuscle.clone()
        : archetype === 'rift_reaver'
          ? mats.titanAbnormalSkin.clone()
          : archetype === 'cinder_brute'
            ? mats.titanSkinDark.clone()
            : mats.titanSkin.clone();

  const faceMat = isConstruct
    ? mats.dummyFace
    : isMaster
      ? mats.masterFace
      : isSovereign
        ? mats.titanFaceBoss
        : archetype === 'rift_reaver'
          ? mats.titanFaceAbnormal
          : mats.titanFaceStalker;

  const widthMul =
    archetype === 'cinder_brute'
      ? 1.24
      : isSovereign
        ? 1.32
        : isMaster
          ? 1.12
          : archetype === 'rift_reaver'
            ? 0.94
            : 1.05;

  let chestMesh: THREE.Mesh;
  if (isConstruct) {
    // Stylized Anime Dojo Demon-Automaton (sculpted lacquered armor plates, braided bamboo-iron ribs, samurai pauldrons!)
    const torsoGeo = makeSculptedTorsoGeo(4.1 * scale, 5.8 * scale, 14);
    const torso = registerHit(addInkOutline(new THREE.Mesh(torsoGeo, skinBase), mats.inkOutline, 1.03));
    torso.position.y = 4.0 * scale;
    torso.rotation.y = Math.PI;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);
    chestMesh = torso;

    // Crimson lacquered samurai chest cuirass & gold emblem crest
    const plate = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(2.35 * scale, 1.85 * scale, 1.72 * scale), mats.vermilionWood),
      mats.inkEdgeLine,
    );
    plate.position.set(0, 6.7 * scale, 0.08 * scale);
    plate.castShadow = true;
    bodyGroup.add(plate);

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45 * scale, 0), mats.brassAccent);
    crest.position.set(0, 6.85 * scale, 1.0 * scale);
    crest.scale.set(1.1, 1.3, 0.4);
    bodyGroup.add(crest);

    // Layered angular shoulder pauldrons so the training monster has an unmistakable anime silhouette!
    const paulGeo = makePauldronGeo(8.8 * scale);
    for (const s of [-1, 1]) {
      const paul = addInkOutline(new THREE.Mesh(paulGeo, mats.vermilionWood), mats.inkOutline, 1.04);
      paul.position.set(s * 1.58 * scale, 7.65 * scale, 0);
      paul.scale.x = s;
      paul.rotation.z = -s * 0.22;
      bodyGroup.add(paul);
    }

    // Armored dojo tasset skirt + timber sled struts at base
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tasset = addInkEdges(
        new THREE.Mesh(new THREE.BoxGeometry(0.95 * scale, 1.45 * scale, 0.22 * scale), mats.darkTimber),
        mats.inkEdgeLine,
      );
      tasset.position.set(Math.sin(a) * 1.05 * scale, 4.15 * scale, Math.cos(a) * 0.9 * scale);
      tasset.rotation.y = a;
      tasset.rotation.x = 0.2;
      bodyGroup.add(tasset);
    }
  } else {
    const torsoGeo = makeSculptedTorsoGeo(4.25 * scale, 6.2 * widthMul * scale, 18);
    const torso = registerHit(addInkOutline(new THREE.Mesh(torsoGeo, skinBase), mats.inkOutline, 1.035));
    torso.position.y = 3.95 * scale;
    torso.rotation.y = Math.PI;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);
    chestMesh = torso;

    // Stylized Anime Silhouette Armor Plates, Dorsal Spine Fins & Waist Tassets on ALL Hollowborn!
    const shoulderArmorMat = isMaster ? mats.brassAccent : mats.titanArmorPlate;
    const paulGeo = makePauldronGeo((isSovereign ? 10.2 : 8.6) * scale);
    for (const s of [-1, 1]) {
      const paul = addInkOutline(new THREE.Mesh(paulGeo, shoulderArmorMat), mats.inkOutline, 1.04);
      paul.position.set(s * 1.56 * widthMul * scale, 7.62 * scale, 0);
      paul.scale.x = s;
      paul.rotation.z = -s * 0.24;
      bodyGroup.add(paul);
    }

    // Angular dorsal obsidian spine ridges down the back framing the glowing nape weak point!
    const finGeo = new THREE.ConeGeometry(0.24 * scale, 0.95 * scale, 4);
    for (let i = 0; i < 4; i++) {
      const fin = addInkOutline(new THREE.Mesh(finGeo, shoulderArmorMat), mats.inkOutline, 1.04);
      fin.position.set(0, (6.8 - i * 0.72) * scale, -(0.92 + Math.sin((i / 3) * Math.PI) * 0.16) * scale);
      fin.rotation.x = -Math.PI * 0.42;
      bodyGroup.add(fin);
    }

    // Flowing Crimson Cloak for Academy Masters!
    if (isMaster) {
      const capeGeo = new THREE.CylinderGeometry(1.5 * scale, 2.4 * scale, 5.2 * scale, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
      const cape = new THREE.Mesh(capeGeo, mats.masterCloak);
      cape.position.set(0, 5.2 * scale, -0.45 * scale);
      cape.rotation.y = Math.PI;
      bodyGroup.add(cape);
    }

    // Layered Bone-White Armor Carapace for the Abyssal Sovereign
    if (isSovereign) {
      const plateShape = new THREE.Shape();
      plateShape.moveTo(-1.15 * widthMul * scale, -0.75 * scale);
      plateShape.lineTo(1.15 * widthMul * scale, -0.75 * scale);
      plateShape.lineTo(1.52 * widthMul * scale, 0.45 * scale);
      plateShape.lineTo(0.85 * widthMul * scale, 0.95 * scale);
      plateShape.lineTo(-0.85 * widthMul * scale, 0.95 * scale);
      plateShape.lineTo(-1.52 * widthMul * scale, 0.45 * scale);
      plateShape.closePath();

      const cuirassGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 1.55 * scale,
        bevelEnabled: true,
        bevelThickness: 0.14 * scale,
        bevelSize: 0.12 * scale,
        bevelSegments: 2,
      });
      cuirassGeo.translate(0, 0, -0.77 * scale);
      const chestCuirass = registerHit(
        addInkOutline(new THREE.Mesh(cuirassGeo, mats.titanArmorPlate), mats.inkOutline, 1.04),
      );
      chestCuirass.position.set(0, 6.85 * scale, 0.06 * scale);
      chestCuirass.castShadow = true;
      bodyGroup.add(chestCuirass);
    }
  }

  // 2. Sculpted Head, Neck, Oni/Hollow Horn Crown & Pulsing Emissive Rear Core Seal (Nape Weak Point)
  const head = new THREE.Group();
  head.position.set(0, 8.1 * scale, 0);
  bodyGroup.add(head);

  const neck = registerHit(
    new THREE.Mesh(new THREE.CylinderGeometry(0.48 * scale, 0.68 * scale, 0.96 * scale, 12), skinBase),
  );
  neck.position.y = 0.35 * scale;
  head.add(neck);

  // Pulsing Emissive Weak-Point Nape Core + Outer Flanking Halo Ring!
  const napeMat = (isConstruct ? mats.dummyTargetRed : mats.titanNapeGlow).clone();
  const napeMesh = registerHit(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.46 * scale, 0.64 * scale, 6, 10), napeMat),
  );
  napeMesh.position.set(0, 0.46 * scale, -0.62 * scale);
  napeMesh.scale.set(1.22, 1.05, 0.62);
  napeMesh.userData.isNape = true;
  head.add(napeMesh);

  const napeHaloMat = new THREE.MeshBasicMaterial({
    color: isConstruct ? 0xfbbf24 : 0xff4d6d,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const napeHalo = new THREE.Mesh(new THREE.RingGeometry(0.62 * scale, 0.88 * scale, 18), napeHaloMat);
  napeHalo.position.set(0, 0.46 * scale, -0.88 * scale);
  head.add(napeHalo);

  if (isMaster) {
    const masterHead = createAcademyMasterPortraitHead(mats, 5.4 * scale);
    masterHead.root.position.y = 0.55 * scale;
    masterHead.root.rotation.y = Math.PI; // front face on +Z
    head.add(masterHead.root);
    registerHit(masterHead.headRig.craniumMesh);
  } else {
    const headGeo = makeSculptedHeadGeo(0.92 * scale, 18);
    const cranium = registerHit(addInkOutline(new THREE.Mesh(headGeo, faceMat), mats.inkOutline, 1.04));
    cranium.position.y = 1.54 * scale;
    cranium.rotation.y = Math.PI; // front face on +Z
    cranium.castShadow = true;
    head.add(cranium);
  }

  if (isConstruct) {
    // Stylized Samurai Kabuto Crescent Crest + Lacquered Demon Horns on the Dojo Training Construct!
    for (const s of [-1, 1]) {
      const horn = addInkOutline(
        new THREE.Mesh(new THREE.ConeGeometry(0.2 * scale, 1.25 * scale, 5), mats.brassAccent),
        mats.inkOutline,
        1.05,
      );
      horn.position.set(s * 0.68 * scale, 2.35 * scale, 0.35 * scale);
      horn.rotation.z = -s * 0.55;
      horn.rotation.x = 0.25;
      head.add(horn);
    }
    const kabutoRim = addInkEdges(
      new THREE.Mesh(new THREE.CylinderGeometry(1.08 * scale, 1.28 * scale, 0.42 * scale, 8), mats.vermilionWood),
      mats.inkEdgeLine,
    );
    kabutoRim.position.set(0, 2.02 * scale, 0);
    head.add(kabutoRim);
  } else {
    const maneMat = isMaster
      ? mats.brassAccent
      : isSovereign
        ? mats.titanArmorPlate
        : mats.titanHair;
    if (!isSovereign && !isMaster) {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.94 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
        maneMat,
      );
      crown.position.set(0, 1.8 * scale, -0.06 * scale);
      crown.scale.set(0.96, 0.94, 1.04);
      head.add(crown);
    }

    // Dramatic horned crown / tendrils on Hollowborn & Academy Masters
    const lockCount = archetype === 'rift_reaver' ? 9 : isMaster ? 6 : 7;
    for (let i = 0; i < lockCount; i++) {
      const a = -Math.PI * 0.72 + (i / (lockCount - 1)) * Math.PI * 1.44;
      const sx = Math.sin(a) * 0.8 * scale;
      const sz = -Math.cos(a) * 0.8 * scale;
      head.add(
        makeHairLockMesh(
          [
            new THREE.Vector3(sx * 0.62, 2.26 * scale, sz * 0.62),
            new THREE.Vector3(sx * 1.18, isMaster || isSovereign ? 2.85 * scale : 1.72 * scale, sz * 1.15),
            new THREE.Vector3(
              sx * 1.32,
              isMaster || isSovereign ? 3.25 * scale : 1.05 * scale,
              sz * (isMaster || isSovereign ? 1.4 : 1.28),
            ),
          ],
          (isMaster ? 0.16 : 0.21) * scale,
          maneMat,
          mats.inkOutline,
        ),
      );
    }
  }

  // 3. Sculpted Arms (+ Twin Glowing Greatswords for Academy Masters!)
  const armLen = archetype === 'cinder_brute' ? 4.4 : 3.95;
  const upperArmGeo = makeSculptedLimbGeo(armLen * 0.5 * scale, 0.48 * scale, 0.52 * scale, 0.36 * scale, 12);
  const lowerArmGeo = makeSculptedLimbGeo(armLen * 0.5 * scale, 0.38 * scale, 0.42 * scale, 0.28 * scale, 12);
  const armLowerMat = isSovereign ? mats.titanArmorPlate : isMaster ? mats.brassAccent : skinBase;

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.56 * widthMul * scale, 7.64 * scale, 0);

    const upper = registerHit(addInkOutline(new THREE.Mesh(upperArmGeo, skinBase), mats.inkOutline, 1.04));
    upper.castShadow = true;
    arm.add(upper);

    const lower = registerHit(addInkOutline(new THREE.Mesh(lowerArmGeo, armLowerMat), mats.inkOutline, 1.04));
    lower.position.y = -(armLen * 0.48) * scale;
    lower.castShadow = true;
    arm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.38 * scale, 10, 8), skinBase);
    hand.position.y = -(armLen * 0.98) * scale;
    hand.scale.set(0.85, 1.25, 0.65);
    arm.add(hand);

    if (isMaster) {
      // Giant glowing crimson-gold Master Greatsword!
      const masterSword = addInkOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.45 * scale, 4.4 * scale), mats.colossusGlow),
        mats.inkOutline,
        1.06,
      );
      masterSword.position.set(0, -(armLen * 1.02) * scale, 1.9 * scale);
      arm.add(masterSword);
    }

    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // 4. Sculpted Legs
  const thighGeo = makeSculptedLimbGeo(2.15 * scale, 0.62 * scale, 0.58 * scale, 0.42 * scale, 14);
  const shinGeo = makeSculptedLimbGeo(2.05 * scale, 0.44 * scale, 0.48 * scale, 0.32 * scale, 14);
  const legLowerMat = isSovereign ? mats.titanArmorPlate : skinBase;

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.66 * widthMul * scale, 4.18 * scale, 0);

    const thigh = registerHit(addInkOutline(new THREE.Mesh(thighGeo, skinBase), mats.inkOutline, 1.04));
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = registerHit(addInkOutline(new THREE.Mesh(shinGeo, legLowerMat), mats.inkOutline, 1.04));
    shin.position.y = -2.06 * scale;
    shin.castShadow = true;
    leg.add(shin);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.85 * scale, 18), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const warnMat = new THREE.MeshBasicMaterial({
    color: isMaster ? 0xe879f9 : 0xf97316,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warningRing = new THREE.Mesh(new THREE.RingGeometry(2.4 * scale, 4.8 * scale, 28), warnMat);
  warningRing.rotation.x = -Math.PI / 2;
  warningRing.position.y = 0.08;
  root.add(warningRing);

  const origEmissive = skinBase.emissive.clone();
  const origEmissiveInt = skinBase.emissiveIntensity;

  const defaultName =
    archetype === 'iron_construct'
      ? 'IRON CONSTRUCT'
      : archetype === 'academy_master'
        ? 'ACADEMY MASTER'
        : archetype === 'abyssal_sovereign'
          ? 'ABYSSAL SOVEREIGN'
          : archetype === 'rift_reaver'
            ? 'RIFT REAVER'
            : archetype === 'cinder_brute'
              ? 'CINDER BRUTE'
              : 'HOLLOW STALKER';

  return {
    id,
    archetype,
    displayName: displayName ?? defaultName,
    root,
    bodyGroup,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    napeMesh,
    napeHalo,
    warningRing,
    height,
    bodyRadius: 2.35 * scale,
    napeRadius: Math.max(1.5, 1.7 * scale),
    hitMeshes,
    getNapeWorldPos: (out: THREE.Vector3) => napeMesh.getWorldPosition(out),
    getBodyCenterWorldPos: (out: THREE.Vector3) => chestMesh.getWorldPosition(out),
    setFlash: (intensity: number) => {
      if (intensity > 0.01) {
        skinBase.emissive.setHex(0xffffff);
        skinBase.emissiveIntensity = intensity * 0.85;
      } else {
        skinBase.emissive.copy(origEmissive);
        skinBase.emissiveIntensity = origEmissiveInt;
      }
    },
    setNapePulse: (pulse: number) => {
      const p = Math.max(0.4, Math.min(2.6, pulse));
      napeMat.emissiveIntensity = 1.15 * p;
      napeHalo.scale.setScalar(0.88 + p * 0.28);
      napeHaloMat.opacity = Math.min(0.96, 0.34 + p * 0.3);
    },
  };
}

/**
 * Floating Exploration Forbidden Rune Relic (placed atop towers, spires & rooftops!)
 */
export function createRelicCrystal(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const crystal = addInkOutline(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mats.relicCrystal),
    mats.inkOutline,
    1.08,
  );
  crystal.scale.set(0.78, 1.35, 0.78);
  g.add(crystal);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.09, 8, 24), mats.relicRing);
  ring.rotation.x = Math.PI * 0.35;
  g.add(ring);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.85, 24, 10, 1, true), mats.relicBeam);
  beam.position.y = 10;
  g.add(beam);

  return g;
}

export function createTownHouse(
  w: number,
  h: number,
  d: number,
  mats: GameMaterialLibrary,
  useSlateRoof = false,
): THREE.Group {
  const group = new THREE.Group();

  // Contact Ambient Occlusion base skirt grounding the stone foundation onto the cobblestone!
  const aoSkirt = new THREE.Mesh(new THREE.PlaneGeometry(w + 3.4, d + 3.4), mats.aoContactDecal);
  aoSkirt.rotation.x = -Math.PI / 2;
  aoSkirt.position.y = 0.03;
  group.add(aoSkirt);

  const baseH = h * 0.44;
  const base = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), mats.stoneWall), mats.inkEdgeLine);
  base.position.y = baseH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const upperW = w + 0.65;
  const upperD = d + 0.65;
  const upperH = h * 0.56;
  const upper = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(upperW, upperH, upperD), mats.stuccoTimber),
    mats.inkEdgeLine,
  );
  upper.position.y = baseH + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  // 3D Extruded Half-Timber Corner Posts & Horizontal Cornice Beams (real silhouette depth!)
  const trim = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(upperW + 0.34, 0.42, upperD + 0.34), mats.darkTimber),
    mats.inkEdgeLine,
  );
  trim.position.y = baseH;
  group.add(trim);

  const topTrim = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(upperW + 0.45, 0.38, upperD + 0.45), mats.darkTimber),
    mats.inkEdgeLine,
  );
  topTrim.position.y = h - 0.16;
  group.add(topTrim);

  // 4 extruded corner timber columns + diagonal corbel brackets supporting the upper overhang!
  const postGeo = new THREE.BoxGeometry(0.42, upperH + 0.2, 0.42);
  const bracketGeo = new THREE.BoxGeometry(0.32, 1.15, 0.38);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.darkTimber);
      post.position.set(sx * (upperW / 2 + 0.04), baseH + upperH / 2, sz * (upperD / 2 + 0.04));
      group.add(post);

      const bracket = new THREE.Mesh(bracketGeo, mats.darkTimber);
      bracket.position.set(sx * (w / 2 + 0.12), baseH - 0.42, sz * (d / 2 + 0.12));
      bracket.rotation.z = -sx * 0.42;
      bracket.rotation.x = sz * 0.42;
      group.add(bracket);
    }
  }

  // Overhanging pitched roof with wide eaves + chimney cap
  const roofH = Math.max(3.8, Math.min(6.6, w * 0.5));
  const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.8, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roofMat = useSlateRoof ? mats.slateRoof : mats.terracottaRoof;
  const roof = addInkEdges(new THREE.Mesh(roofGeo, roofMat), mats.inkEdgeLine, 18);
  roof.scale.set((w + 1.8) / (Math.max(w, d) * 1.07), 1, (d + 1.8) / (Math.max(w, d) * 1.07));
  roof.position.y = h + roofH / 2 - 0.15;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Small cantilevered wooden balcony & striped street-level awning
  const balconyDeck = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.24, 1.35), mats.darkTimber),
    mats.inkEdgeLine,
  );
  balconyDeck.position.set(0, baseH + 0.12, upperD / 2 + 0.62);
  const balconyRail = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.85, 0.16), mats.darkTimber),
    mats.inkEdgeLine,
  );
  balconyRail.position.set(0, baseH + 0.62, upperD / 2 + 1.22);
  group.add(balconyDeck, balconyRail);

  const awningMat = useSlateRoof ? mats.pennantCyan : mats.pennantRed;
  const awning = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, 0.18, 1.65), awningMat),
    mats.inkEdgeLine,
  );
  awning.position.set(0, baseH * 0.72, d / 2 + 0.74);
  awning.rotation.x = 0.3;
  group.add(awning);

  // Recessed timber front door with stone step
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.0, 0.26), mats.darkTimber);
  doorFrame.position.set(0, 1.5, d / 2 + 0.08);
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.9), mats.ivoryMarble);
  doorStep.position.set(0, 0.16, d / 2 + 0.42);
  group.add(doorFrame, doorStep);

  const chimney = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(1.25, roofH * 0.92, 1.25), mats.stoneWall),
    mats.inkEdgeLine,
  );
  chimney.position.set(w * 0.24, h + roofH * 0.6, -d * 0.18);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 1.55), mats.darkTimber);
  chimneyCap.position.set(w * 0.24, h + roofH * 1.05, -d * 0.18);
  group.add(chimney, chimneyCap);

  // Recessed glowing windows with 3D sill ledges & timber shutters
  const winGeo = new THREE.BoxGeometry(1.3, 1.7, 0.12);
  const frameGeo = new THREE.BoxGeometry(1.66, 2.04, 0.26);
  const sillGeo = new THREE.BoxGeometry(1.9, 0.2, 0.42);
  for (const zSign of [-1, 1]) {
    for (const xOff of [-w * 0.25, w * 0.25]) {
      const f = addInkEdges(new THREE.Mesh(frameGeo, mats.darkTimber), mats.inkEdgeLine);
      f.position.set(xOff, baseH + upperH * 0.52, zSign * (upperD / 2 + 0.08));
      group.add(f);
      const pane = new THREE.Mesh(winGeo, mats.windowGlass);
      pane.position.set(xOff, baseH + upperH * 0.52, zSign * (upperD / 2 + 0.16));
      group.add(pane);
      const sill = new THREE.Mesh(sillGeo, mats.ivoryMarble);
      sill.position.set(xOff, baseH + upperH * 0.52 - 1.06, zSign * (upperD / 2 + 0.2));
      group.add(sill);
    }
  }

  return group;
}

export function createStreetLantern(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = addInkEdges(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.7, 8), mats.stoneWall), mats.inkEdgeLine);
  base.position.y = 0.35;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8), mats.darkTimber);
  post.position.y = 2.6;
  const housing = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.48), mats.lanternGlow), mats.inkEdgeLine);
  housing.position.y = 4.95;
  const cap = addInkEdges(new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.38, 4), mats.darkTimber), mats.inkEdgeLine);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 5.42;
  g.add(base, post, housing, cap);
  return g;
}

export function createBellTower(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const plinth = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.5, 9.6), mats.stoneWall), mats.inkEdgeLine);
  plinth.position.y = 2.25;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const shaft = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(7.6, 22, 7.6), mats.stoneWall), mats.inkEdgeLine);
  shaft.position.y = 15.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const galleryFloor = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.7, 8.8), mats.darkTimber),
    mats.inkEdgeLine,
  );
  galleryFloor.position.y = 26.8;
  g.add(galleryFloor);

  for (const sx of [-3.4, 3.4]) {
    for (const sz of [-3.4, 3.4]) {
      const col = addInkEdges(
        new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.2, 0.75), mats.darkTimber),
        mats.inkEdgeLine,
      );
      col.position.set(sx, 29.6, sz);
      g.add(col);
    }
  }

  const bell = addInkOutline(
    new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.2, 12), mats.brassAccent),
    mats.inkOutline,
    1.06,
  );
  bell.position.y = 29.4;
  g.add(bell);

  const spire = addInkEdges(
    new THREE.Mesh(new THREE.ConeGeometry(6.2, 11.5, 4), mats.terracottaRoof),
    mats.inkEdgeLine,
    18,
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 37.8;
  spire.castShadow = true;
  g.add(spire);

  const clockMat = new THREE.MeshStandardMaterial({ color: 0xfef5df, roughness: 0.55 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x161124, roughness: 0.6 });
  const dialGeo = new THREE.CylinderGeometry(1.85, 1.85, 0.2, 16);
  dialGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(2.12, 2.12, 0.14, 16);
  rimGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(Math.sin(angle) * 3.84, 22.5, Math.cos(angle) * 3.84);
    rim.rotation.y = angle;
    const dial = new THREE.Mesh(dialGeo, clockMat);
    dial.position.set(Math.sin(angle) * 3.88, 22.5, Math.cos(angle) * 3.88);
    dial.rotation.y = angle;
    g.add(rim, dial);
  }

  return g;
}

export function createTrainingTower(height: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const baseW = 4.6;
  const postGeo = new THREE.BoxGeometry(0.55, height, 0.55);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = addInkEdges(new THREE.Mesh(postGeo, mats.darkTimber), mats.inkEdgeLine);
      post.position.set(sx * (baseW / 2), height / 2, sz * (baseW / 2));
      post.castShadow = true;
      g.add(post);
    }
  }
  const levels = [height * 0.45, height];
  for (const ly of levels) {
    const deck = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(baseW + 1.2, 0.55, baseW + 1.2), mats.stoneWall),
      mats.inkEdgeLine,
    );
    deck.position.y = ly;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
  }
  const cap = addInkEdges(
    new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.8, 4), mats.terracottaRoof),
    mats.inkEdgeLine,
    18,
  );
  cap.rotation.y = Math.PI / 4;
  cap.position.y = height + 2.1;
  cap.castShadow = true;
  g.add(cap);

  return g;
}

export function createGiantRedwood(
  trunkRadius: number,
  height: number,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();

  const trunk = addInkOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(trunkRadius * 0.68, trunkRadius * 1.18, height, 10),
      mats.redwoodBark,
    ),
    mats.inkOutline,
    1.035,
  );
  trunk.position.y = height / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    const rootButtress = addInkOutline(
      new THREE.Mesh(
        new THREE.ConeGeometry(trunkRadius * 0.72, 7.5, 6),
        mats.redwoodBark,
      ),
      mats.inkOutline,
      1.04,
    );
    rootButtress.position.set(Math.cos(a) * trunkRadius * 0.85, 3.2, Math.sin(a) * trunkRadius * 0.85);
    rootButtress.rotation.z = -Math.cos(a) * 0.25;
    rootButtress.rotation.x = Math.sin(a) * 0.25;
    g.add(rootButtress);
  }

  for (let i = 0; i < 3; i++) {
    const crownY = height * (0.64 + i * 0.16);
    const crownR = trunkRadius * (4.6 - i * 0.9);
    const crown = addInkOutline(
      new THREE.Mesh(new THREE.ConeGeometry(crownR, 14 - i * 2, 8), mats.foliageGreen),
      mats.inkOutline,
      1.03,
    );
    crown.position.y = crownY;
    crown.castShadow = true;
    g.add(crown);
  }

  return g;
}

export function createSupplyDepot(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const pallet = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 3.2), mats.darkTimber), mats.inkEdgeLine);
  pallet.position.y = 0.18;
  pallet.receiveShadow = true;
  g.add(pallet);

  const crate1 = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.3), mats.supplyCrate), mats.inkEdgeLine);
  crate1.position.set(-0.9, 0.9, -0.4);
  crate1.castShadow = true;
  g.add(crate1);

  const crate2 = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 1.2), mats.supplyCrate), mats.inkEdgeLine);
  crate2.position.set(0.95, 0.82, 0.35);
  crate2.castShadow = true;
  g.add(crate2);

  for (let i = 0; i < 3; i++) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.5, 10), mats.gasCanister);
    cyl.position.set(-0.6 + i * 0.55, 1.1, 0.85);
    g.add(cyl);
  }

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1.1, 22, 10, 1, true), mats.supplyBeacon);
  beacon.position.y = 11.2;
  g.add(beacon);

  return g;
}

/**
 * Tiered Sunlit Anime Fountain Courtyard Centerpiece with animated cel water & crystal spire
 */
export function createFountainPlaza(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const outerRim = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.1, 0.85, 12), mats.stoneWall),
    mats.inkEdgeLine,
  );
  outerRim.position.y = 0.42;
  outerRim.receiveShadow = true;
  g.add(outerRim);

  const waterPool = new THREE.Mesh(new THREE.CircleGeometry(5.1, 24), mats.fountainWater);
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.y = 0.87;
  g.add(waterPool);

  const centerPedestal = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.6, 2.7, 10), mats.stoneWall),
    mats.inkEdgeLine,
  );
  centerPedestal.position.y = 1.65;
  centerPedestal.castShadow = true;
  g.add(centerPedestal);

  const upperBasin = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.3, 0.65, 10), mats.stoneWall),
    mats.inkEdgeLine,
  );
  upperBasin.position.y = 3.1;
  g.add(upperBasin);

  const upperWater = new THREE.Mesh(new THREE.CircleGeometry(2.05, 18), mats.fountainWater);
  upperWater.rotation.x = -Math.PI / 2;
  upperWater.position.y = 3.45;
  g.add(upperWater);

  // Gleaming cyan-gold water crystal jet at crown
  const spireJet = addInkOutline(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), mats.relicCrystal),
    mats.inkOutline,
    1.08,
  );
  spireJet.position.y = 4.65;
  spireJet.scale.set(0.75, 1.6, 0.75);
  spireJet.name = 'fountainSpire';
  g.add(spireJet);

  // 4 playful curved water arcs spraying into the lower pool
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 1.1, 3.45, Math.sin(a) * 1.1),
      new THREE.Vector3(Math.cos(a) * 2.5, 4.15, Math.sin(a) * 2.5),
      new THREE.Vector3(Math.cos(a) * 3.7, 0.9, Math.sin(a) * 3.7),
    ]);
    const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.09, 6, false), sprayMat);
    g.add(arc);
  }

  return g;
}

/**
 * Elevated Arched Stone & Timber Skybridge spanning across streets/towers for vertical swing lines!
 */
export function createSkyBridge(
  spanLength: number,
  deckHeight: number,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();

  const deck = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(spanLength, 0.95, 4.2), mats.stoneWall),
    mats.inkEdgeLine,
  );
  deck.position.y = deckHeight;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Timber safety balustrades + brass lanterns
  for (const zSide of [-1.95, 1.95]) {
    const rail = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(spanLength, 1.05, 0.3), mats.darkTimber),
      mats.inkEdgeLine,
    );
    rail.position.set(0, deckHeight + 0.95, zSide);
    g.add(rail);
  }

  // Graceful under-arch ribs so players can swing right underneath!
  const archSpan = Math.min(spanLength * 0.42, 12);
  for (const xSide of [-1, 1]) {
    const strut = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(archSpan, 1.2, 3.6), mats.stoneWall),
      mats.inkEdgeLine,
    );
    strut.position.set(xSide * (spanLength * 0.34), deckHeight - 2.3, 0);
    strut.rotation.z = -xSide * 0.36;
    g.add(strut);
  }

  // Twin glowing bridge lanterns at center
  for (const zSide of [-1.95, 1.95]) {
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.lanternGlow);
    lamp.position.set(0, deckHeight + 2.1, zSide);
    g.add(lamp);
  }

  return g;
}

/**
 * Festive Wind-Fluttering Anime Bunting Pennants strung between buildings & towers!
 */
export function createPennantString(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const mid = new THREE.Vector3().lerpVectors(p1, p2, 0.5);
  const dist = p1.distanceTo(p2);
  mid.y -= Math.min(3.4, dist * 0.085);

  const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 5, false), mats.darkTimber);
  g.add(rope);

  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.55, 0, 0, 0.55, 0, 0, 0, -1.25, 0],
      3,
    ),
  );
  flagGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
  flagGeo.computeVertexNormals();

  const palette = [mats.pennantRed, mats.pennantGold, mats.pennantCyan];
  const count = Math.max(5, Math.min(14, Math.floor(dist / 3.4)));
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const yaw = Math.atan2(dir.x, dir.z) + Math.PI / 2;

  for (let i = 1; i < count; i++) {
    const t = i / count;
    const pos = curve.getPoint(t);
    const flag = new THREE.Mesh(flagGeo, palette[i % palette.length]);
    flag.position.copy(pos);
    flag.rotation.y = yaw;
    g.add(flag);
  }

  return g;
}

/**
 * Playful Swirling Anime Wind-Geyser Updraft Launch Pad (launches Kael skyward!)
 */
export function createWindUpdraftPad(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const ringBase = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.32, 12), mats.stoneWall),
    mats.inkEdgeLine,
  );
  ringBase.position.y = 0.16;
  ringBase.receiveShadow = true;
  g.add(ringBase);

  const runeDisc = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 2.3, 18),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    }),
  );
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = 0.35;
  g.add(runeDisc);

  const windRingMat = new THREE.MeshBasicMaterial({
    color: 0xa7f3d0,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.65 - i * 0.18, 0.08, 6, 20), windRingMat);
    r.rotation.x = Math.PI / 2;
    r.position.y = 1.2 + i * 2.2;
    r.name = `updraftRing_${i}`;
    g.add(r);
  }

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.1, 10, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  column.position.y = 5.1;
  g.add(column);

  return g;
}

/**
 * Ornate Glowing Aether Zone-Transfer Portal Archway (fly/walk in to travel seamlessly between places!)
 */
export function createTransferPortal(accentHex: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Twin carved stone portal pillars + crowned rune arch
  for (const s of [-1, 1]) {
    const pillar = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(1.25, 7.2, 1.35), mats.stoneWall),
      mats.inkEdgeLine,
    );
    pillar.position.set(s * 2.75, 3.6, 0);
    pillar.castShadow = true;
    g.add(pillar);

    const crystal = addInkOutline(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(0.46, 0),
        new THREE.MeshBasicMaterial({ color: accentHex }),
      ),
      mats.inkOutline,
      1.1,
    );
    crystal.position.set(s * 2.75, 7.75, 0);
    g.add(crystal);
  }

  const arch = addInkEdges(
    new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.55, 8, 18, Math.PI), mats.stoneWall),
    mats.inkEdgeLine,
  );
  arch.position.set(0, 6.6, 0);
  g.add(arch);

  const stepBase = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 0.45, 12), mats.stoneWall),
    mats.inkEdgeLine,
  );
  stepBase.position.y = 0.22;
  g.add(stepBase);

  // Animated swirling 2D cel-shaded Aether Portal Vortex
  const vortexMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float swirl = sin(ang * 4.0 + r * 9.0 - uTime * 4.8);
        float band = smoothstep(-0.15, 0.35, swirl);
        float core = 1.0 - smoothstep(0.12, 0.42, r);
        float rim = smoothstep(0.76, 0.96, r);
        vec3 col = mix(uColor * 0.48, uColor * 1.45, band);
        col = mix(col, vec3(1.0, 0.98, 0.92), clamp(core * 0.85 + rim * 0.65, 0.0, 1.0));
        float alpha = (1.0 - smoothstep(0.88, 1.0, r)) * 0.92;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const vortex = new THREE.Mesh(new THREE.CircleGeometry(2.45, 24), vortexMat);
  vortex.scale.set(0.95, 1.38, 1);
  vortex.position.set(0, 3.85, 0);
  vortex.name = 'portalVortex';
  g.add(vortex);

  // Rising beacon beam so portals are unmistakable landmarks from anywhere in the sky!
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.8, 34, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.y = 17;
  g.add(beam);

  return g;
}

/**
 * 1. Blossoming Pink Sakura Cherry-Blossom Tree with Transferred Outward Canopy Normals (Soft Anime Clouds!)
 *    + Ground Contact AO + Fallen Cherry Blossom Petal Decal + Foreground Camera-Fade Tag!
 */
export function createSakuraTree(mats: GameMaterialLibrary, scale = 1.0): THREE.Group {
  const tree = new THREE.Group();

  // Soft dark contact AO + fallen pink sakura petals scattered around the marble planter!
  const aoDisc = new THREE.Mesh(new THREE.CircleGeometry(3.75, 18), mats.aoContactDecal);
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.025;
  tree.add(aoDisc);

  const petalRing = new THREE.Mesh(new THREE.CircleGeometry(4.6, 16), mats.fallenPetalDecal);
  petalRing.rotation.x = -Math.PI / 2;
  petalRing.position.y = 0.035;
  tree.add(petalRing);

  const planter = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 0.55, 10), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  planter.position.y = 0.27;
  planter.castShadow = true;
  planter.receiveShadow = true;
  tree.add(planter);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.12, 10), mats.forestGround);
  soil.position.y = 0.55;
  tree.add(soil);

  const trunk = addInkOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.64, 5.2, 7), mats.redwoodBark),
    mats.inkOutline,
    1.04,
  );
  trunk.position.set(0, 2.9, 0);
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const bL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.1, 6), mats.redwoodBark);
  bL.position.set(-1.1, 4.9, 0.35);
  bL.rotation.z = 0.68;
  const bR = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.9, 6), mats.redwoodBark);
  bR.position.set(1.15, 4.65, -0.3);
  bR.rotation.z = -0.62;
  tree.add(bL, bR);

  // Sculpted organic multi-lobe canopy using transferred outward normals -> shades like soft anime clouds!
  const basePuff = new THREE.IcosahedronGeometry(1.0, 2);
  const canopyCenter = new THREE.Vector3(0, 6.2, 0);
  const puffs: Array<[number, number, number, number, number, number]> = [
    [0, 6.9, 0, 2.3, 1.55, 2.2],
    [-2.05, 5.85, 0.65, 1.9, 1.32, 1.85],
    [1.98, 5.7, -0.55, 1.92, 1.32, 1.8],
    [0.2, 5.95, 1.85, 1.78, 1.25, 1.72],
    [-0.35, 6.1, -1.78, 1.72, 1.22, 1.72],
    [-1.35, 7.15, -1.12, 1.58, 1.18, 1.55],
    [1.38, 7.08, 1.05, 1.52, 1.18, 1.5],
    [0.1, 7.98, -0.1, 1.48, 1.08, 1.48],
    [-2.45, 5.4, -0.8, 1.3, 0.96, 1.3],
    [2.38, 5.35, 0.95, 1.28, 0.95, 1.28],
  ];
  const canopyGroup = new THREE.Group();
  canopyGroup.userData.fadeableCanopy = true;
  for (const [px, py, pz, sx, sy, sz] of puffs) {
    const sculptedGeo = applyCanopyTransferredNormals(
      basePuff,
      new THREE.Vector3(px, py, pz),
      canopyCenter,
      new THREE.Vector3(sx, sy, sz),
    );
    const puff = addInkOutline(new THREE.Mesh(sculptedGeo, mats.sakuraBlossom), mats.inkOutline, 1.03);
    puff.position.set(px, py, pz);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    puff.userData.fadeableCanopy = true;
    canopyGroup.add(puff);
  }
  tree.add(canopyGroup);

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * 2. Grand Astral Orrery Rotunda (Veilridge Sky-Sanctuary Centerpiece with 3 spinning golden rings!)
 */
export function createAstralOrrery(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Sunlit tiered white-marble dais
  const step1 = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.6, 0.9, 16), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  step1.position.y = 0.45;
  step1.receiveShadow = true;
  const step2 = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(9.4, 10.2, 0.9, 16), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  step2.position.y = 1.35;
  step2.receiveShadow = true;
  g.add(step1, step2);

  // Shimmering turquoise mirror pool inside the marble ring
  const water = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.18, 24), mats.canalWater);
  water.position.y = 1.84;
  g.add(water);

  // 8 Tall white-marble fluted columns supporting an open cobalt & gold celestial dome
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 8.6;
    const cz = Math.sin(a) * 8.6;
    const col = addInkEdges(
      new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 12.5, 8), mats.ivoryMarble),
      mats.inkEdgeLine,
    );
    col.position.set(cx, 8.0, cz);
    col.castShadow = true;
    g.add(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.3), mats.brassAccent);
    cap.position.set(cx, 14.3, cz);
    g.add(cap);
  }

  const archRing = addInkEdges(
    new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.72, 8, 24), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  archRing.rotation.x = Math.PI / 2;
  archRing.position.y = 14.7;
  g.add(archRing);

  const cobaltDome = addInkEdges(
    new THREE.Mesh(new THREE.SphereGeometry(8.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), mats.slateRoof),
    mats.inkEdgeLine,
    24,
  );
  cobaltDome.position.y = 14.9;
  g.add(cobaltDome);

  // 3 Giant rotating golden celestial Orrery rings crowning the dome!
  const ringConfigs: Array<[number, number, number]> = [
    [6.6, 0.24, 0.4],
    [5.1, 0.2, -0.55],
    [3.6, 0.16, 0.75],
  ];
  ringConfigs.forEach(([rad, tube, tilt], idx) => {
    const ring = addInkOutline(
      new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 28), mats.brassAccent),
      mats.inkOutline,
      1.04,
    );
    ring.position.y = 26.8;
    ring.rotation.x = tilt;
    ring.name = `orreryRing_${idx}`;
    g.add(ring);
  });

  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 1), mats.aetherCore);
  starCore.position.y = 26.8;
  starCore.name = 'orreryCore';
  g.add(starCore);

  return g;
}

/**
 * 3. Towering 5-Story Crimson Pagoda (Ashfall Lantern Canal Town Iconic Landmark!)
 */
export function createCrimsonPagoda(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const plinth = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(15.5, 2.6, 15.5), mats.stoneWall),
    mats.inkEdgeLine,
  );
  plinth.position.y = 1.3;
  plinth.receiveShadow = true;
  g.add(plinth);

  let y = 2.6;
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const w = 12.2 - i * 1.65;
    const h = 4.9 - i * 0.28;

    const body = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats.vermilionWood),
      mats.inkEdgeLine,
    );
    body.position.y = y + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Warm glowing shoji windows on all 4 facades
    const winW = w * 0.56;
    const winH = h * 0.44;
    const win1 = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mats.shojiGlow);
    win1.position.set(0, y + h * 0.52, w / 2 + 0.08);
    const win2 = win1.clone();
    win2.position.set(0, y + h * 0.52, -(w / 2 + 0.08));
    win2.rotation.y = Math.PI;
    const win3 = win1.clone();
    win3.position.set(w / 2 + 0.08, y + h * 0.52, 0);
    win3.rotation.y = Math.PI / 2;
    const win4 = win1.clone();
    win4.position.set(-(w / 2 + 0.08), y + h * 0.52, 0);
    win4.rotation.y = -Math.PI / 2;
    g.add(win1, win2, win3, win4);

    // Wide sweeping dark pagoda eaves
    const eave = addInkEdges(
      new THREE.Mesh(new THREE.ConeGeometry((w * 0.92), 2.1, 4), mats.pagodaTile),
      mats.inkEdgeLine,
      18,
    );
    eave.rotation.y = Math.PI / 4;
    eave.position.y = y + h + 0.95;
    eave.castShadow = true;
    g.add(eave);

    // Corner golden hanging bells/lanterns
    const cOff = w * 0.62;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mats.shojiGlow);
        lan.position.set(sx * cOff, y + h - 0.15, sz * cOff);
        g.add(lan);
      }
    }

    y += h + 1.0;
  }

  // Ornate golden finial spire
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 7.2, 8), mats.brassAccent);
  spire.position.y = y + 3.6;
  g.add(spire);

  for (let r = 0; r < 4; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68 - r * 0.1, 0.09, 6, 12), mats.brassAccent);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y + 1.6 + r * 1.1;
    g.add(ring);
  }

  return g;
}

/**
 * 4. Curved-Roof Shoji Lantern Canal Townhouse (Spirited Away / Demon Slayer Twilight District!)
 */
export function createLanternHouse(
  w: number,
  h: number,
  d: number,
  mats: GameMaterialLibrary,
  vermilionTrim = true,
): THREE.Group {
  const g = new THREE.Group();

  // Contact Ambient Occlusion base skirt grounding the lantern townhouse!
  const aoSkirt = new THREE.Mesh(new THREE.PlaneGeometry(w + 3.2, d + 3.2), mats.aoContactDecal);
  aoSkirt.rotation.x = -Math.PI / 2;
  aoSkirt.position.y = 0.03;
  g.add(aoSkirt);

  const lowerH = h * 0.45;
  const upperH = h - lowerH;

  const base = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  base.position.y = lowerH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // 3D Extruded Corner Pillars & Overhang Eave Support Brackets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), mats.darkTimber);
      col.position.set(sx * (w / 2 + 0.14), h / 2, sz * (d / 2 + 0.14));
      g.add(col);
    }
  }

  const upper = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, upperH, d + 0.7), vermilionTrim ? mats.vermilionWood : mats.stuccoTimber),
    mats.inkEdgeLine,
  );
  upper.position.y = lowerH + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Mid-level timber balcony trim & glowing shoji screen windows
  const balcony = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.45, d + 1.6), mats.darkTimber),
    mats.inkEdgeLine,
  );
  balcony.position.y = lowerH + 0.2;
  g.add(balcony);

  const shojiFront = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.62, upperH * 0.46), mats.shojiGlow);
  shojiFront.position.set(0, lowerH + upperH * 0.54, (d + 0.7) / 2 + 0.07);
  const shojiBack = shojiFront.clone();
  shojiBack.position.z = -((d + 0.7) / 2 + 0.07);
  shojiBack.rotation.y = Math.PI;
  const shojiL = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.58, upperH * 0.46), mats.shojiGlow);
  shojiL.position.set(-((w + 0.7) / 2 + 0.07), lowerH + upperH * 0.54, 0);
  shojiL.rotation.y = -Math.PI / 2;
  const shojiR = shojiL.clone();
  shojiR.position.x = (w + 0.7) / 2 + 0.07;
  shojiR.rotation.y = Math.PI / 2;
  g.add(shojiFront, shojiBack, shojiL, shojiR);

  // Sweeping overhanging dark pagoda roof
  const roof = addInkEdges(
    new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.88, 4.2, 4), mats.pagodaTile),
    mats.inkEdgeLine,
    18,
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d) + 0.14, 1, d / Math.max(w, d) + 0.14);
  roof.position.y = h + 2.0;
  roof.castShadow = true;
  g.add(roof);

  // Twin warm glowing eaves lanterns
  for (const sx of [-1, 1]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mats.shojiGlow);
    lantern.scale.set(0.85, 1.25, 0.85);
    lantern.position.set(sx * (w * 0.36), lowerH - 0.55, d / 2 + 0.7);
    g.add(lantern);
  }

  return g;
}

/**
 * 5. Arched Vermilion Torii Canal Bridge (Spans the Moonlight Water Canal!)
 */
export function createToriiBridge(spanWidth: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Gently arched wooden deck
  const deckSegs = 5;
  const segLen = spanWidth / deckSegs;
  for (let i = 0; i < deckSegs; i++) {
    const t = (i + 0.5) / deckSegs;
    const x = (t - 0.5) * spanWidth;
    const archY = Math.sin(t * Math.PI) * 2.1 + 0.5;
    const tilt = Math.cos(t * Math.PI) * 0.24;
    const plank = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, 0.55, 6.2), mats.darkTimber),
      mats.inkEdgeLine,
    );
    plank.position.set(x, archY, 0);
    plank.rotation.z = tilt;
    plank.receiveShadow = true;
    g.add(plank);

    // Vermilion side railings
    for (const sz of [-2.85, 2.85]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.3, 0.9, 0.24), mats.vermilionWood);
      rail.position.set(x, archY + 0.65, sz);
      rail.rotation.z = tilt;
      g.add(rail);
    }
  }

  // Grand Crimson Torii Gate standing proudly at the apex of the bridge!
  for (const sz of [-2.8, 2.8]) {
    const pillar = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.6, 8), mats.vermilionWood),
      mats.inkOutline,
      1.05,
    );
    pillar.position.set(0, 5.8, sz);
    pillar.castShadow = true;
    g.add(pillar);
  }
  const topBeam = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 8.6), mats.pagodaTile),
    mats.inkEdgeLine,
  );
  topBeam.position.set(0, 9.75, 0);
  const subBeam = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 7.2), mats.vermilionWood),
    mats.inkEdgeLine,
  );
  subBeam.position.set(0, 8.5, 0);
  const centerPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.9), mats.brassAccent);
  centerPlaque.position.set(0, 9.1, 0);
  g.add(topBeam, subBeam, centerPlaque);

  return g;
}

/**
 * 6. Catenary String of Glowing Warm Paper Lanterns draped across canal streets
 */
export function createLanternString(
  start: THREE.Vector3,
  end: THREE.Vector3,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const count = 8;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * 2.2;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.06, 5, false), mats.darkTimber);
  g.add(rope);

  const lanGeo = new THREE.SphereGeometry(0.46, 8, 6);
  for (let i = 1; i < count; i++) {
    const p = pts[i];
    const lan = new THREE.Mesh(lanGeo, mats.shojiGlow);
    lan.scale.set(0.85, 1.35, 0.85);
    lan.position.set(p.x, p.y - 0.65, p.z);
    g.add(lan);
  }
  return g;
}

/**
 * 7. Towering Ghibli Sky-Windmill (Sunspire Windmill Metropolis Landmark with animated spinning sails!)
 */
export function createSkyWindmill(mats: GameMaterialLibrary, height = 25): THREE.Group {
  const g = new THREE.Group();

  const tower = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, height, 10), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  tower.position.y = height / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const collar = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.6, 1.4, 10), mats.darkTimber),
    mats.inkEdgeLine,
  );
  collar.position.y = height - 0.5;
  g.add(collar);

  const cap = addInkEdges(
    new THREE.Mesh(new THREE.ConeGeometry(4.2, 5.4, 10), mats.terracottaRoof),
    mats.inkEdgeLine,
    18,
  );
  cap.position.y = height + 2.7;
  cap.castShadow = true;
  g.add(cap);

  // Giant 4-blade cloth-sail windmill rotor (rotated live inside worldBuilder.updateWorld!)
  const rotor = new THREE.Group();
  rotor.position.set(0, height - 1.2, 3.65);
  rotor.name = 'windmillRotor';

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 1.6, 8), mats.brassAccent);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  for (let i = 0; i < 4; i++) {
    const bladeGroup = new THREE.Group();
    bladeGroup.rotation.z = (i / 4) * Math.PI * 2;

    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 11.8, 0.28), mats.darkTimber);
    spar.position.y = 6.2;
    bladeGroup.add(spar);

    const sail = addInkEdges(
      new THREE.Mesh(new THREE.PlaneGeometry(2.35, 9.6, 2, 6), mats.windmillSail),
      mats.inkEdgeLine,
    );
    sail.position.set(1.25, 6.7, 0.08);
    bladeGroup.add(sail);

    rotor.add(bladeGroup);
  }
  g.add(rotor);

  return g;
}

/**
 * 8. Levitating Mossy Rune-Stone Sky-Island (Blackwood Emerald Sky-Canopy Aerial Platforms!)
 */
export function createFloatingRuneIsland(radius: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Emerald grass top terrace
  const topCap = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, 1.4, 9), mats.forestGround),
    mats.inkEdgeLine,
  );
  topCap.position.y = 0.7;
  topCap.receiveShadow = true;
  g.add(topCap);

  // Tapered floating crag underside
  const crag = addInkEdges(
    new THREE.Mesh(new THREE.ConeGeometry(radius * 0.92, radius * 1.45, 7), mats.stoneWall),
    mats.inkEdgeLine,
    22,
  );
  crag.rotation.x = Math.PI;
  crag.position.y = -radius * 0.72;
  g.add(crag);

  // Glowing Jade Crystal Monoliths crowning the sky-island!
  const mainCrystal = addInkOutline(
    new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.34, 0), mats.jadeCrystal),
    mats.inkOutline,
    1.05,
  );
  mainCrystal.scale.set(0.65, 2.4, 0.65);
  mainCrystal.position.set(0, 1.4 + radius * 0.65, 0);
  g.add(mainCrystal);

  for (let i = 0; i < 2; i++) {
    const sideCrys = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.22, 0), mats.jadeCrystal);
    sideCrys.scale.set(0.6, 1.9, 0.6);
    sideCrys.position.set((i === 0 ? -1 : 1) * radius * 0.42, 1.4 + radius * 0.36, 0.3);
    sideCrys.rotation.z = (i === 0 ? 1 : -1) * 0.28;
    g.add(sideCrys);
  }

  // Orbiting glowing Aether levitation ring underneath
  const levRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.14, 6, 18), mats.jadeCrystal);
  levRing.rotation.x = Math.PI / 2;
  levRing.position.y = -radius * 0.65;
  g.add(levRing);

  return g;
}

/**
 * 9. Elevated Circular Treehouse Canopy Deck wrapping Giant World-Trees!
 */
export function createCanopyDeck(trunkRadius: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const outerR = trunkRadius + 4.4;

  const deck = addInkEdges(
    new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR - 0.5, 0.75, 12), mats.darkTimber),
    mats.inkEdgeLine,
  );
  deck.receiveShadow = true;
  g.add(deck);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6), mats.darkTimber);
    post.position.set(Math.cos(a) * (outerR - 0.4), 1.35, Math.sin(a) * (outerR - 0.4));
    g.add(post);

    if (i % 2 === 0) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mats.jadeCrystal);
      lamp.position.set(Math.cos(a) * (outerR - 0.4), 2.55, Math.sin(a) * (outerR - 0.4));
      g.add(lamp);
    }
  }

  return g;
}

/**
 * 10. Grand Multi-Arch Sunlit Stone Aqueduct Viaduct (Sunspire Windmill Metropolis Skyline!)
 */
export function createStoneAqueduct(length: number, height: number, mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Upper water channel beam
  const topBeam = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(length, 2.6, 5.2), mats.ivoryMarble),
    mats.inkEdgeLine,
  );
  topBeam.position.y = height;
  topBeam.castShadow = true;
  topBeam.receiveShadow = true;
  g.add(topBeam);

  const waterStrip = new THREE.Mesh(new THREE.BoxGeometry(length - 0.8, 0.3, 3.0), mats.canalWater);
  waterStrip.position.y = height + 1.35;
  g.add(waterStrip);

  const bays = Math.max(3, Math.round(length / 16));
  const baySpan = length / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -length / 2 + i * baySpan;
    const pier = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(3.2, height, 5.0), mats.ivoryMarble),
      mats.inkEdgeLine,
    );
    pier.position.set(x, height / 2, 0);
    pier.castShadow = true;
    g.add(pier);

    if (i < bays) {
      const arch = addInkEdges(
        new THREE.Mesh(new THREE.TorusGeometry(baySpan * 0.44, 0.9, 6, 14, Math.PI), mats.ivoryMarble),
        mats.inkEdgeLine,
      );
      arch.position.set(x + baySpan * 0.5, height - baySpan * 0.44 - 0.6, 0);
      g.add(arch);
    }
  }

  return g;
}

/**
 * 11. Environmental Storytelling Micro-Props: Market Stall with Awning & Lantern!
 */
export function createMarketStall(
  mats: GameMaterialLibrary,
  variant: boolean | number = false,
): THREE.Group {
  const cyanCanopy = typeof variant === 'number' ? variant % 2 === 1 : variant;
  const g = new THREE.Group();
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), mats.aoContactDecal);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.025;
  ao.raycast = () => {};
  g.add(ao);

  const counter = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 1.6), mats.darkTimber), mats.inkEdgeLine);
  counter.position.set(0, 0.58, 0);
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  for (const sx of [-1.95, 1.95]) {
    for (const sz of [-0.65, 0.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 0.16), mats.darkTimber);
      post.position.set(sx, 1.55, sz);
      g.add(post);
    }
  }

  const canopy = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 2.5), cyanCanopy ? mats.pennantCyan : mats.pennantRed),
    mats.inkEdgeLine,
  );
  canopy.position.set(0, 3.08, 0.12);
  canopy.rotation.x = 0.2;
  canopy.castShadow = true;
  g.add(canopy);

  // Market wares & warm hanging lantern
  const crateA = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.72, 0.72), mats.stuccoTimber), mats.inkEdgeLine);
  crateA.position.set(-1.1, 1.5, 0);
  const crateB = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.7), mats.vermilionWood), mats.inkEdgeLine);
  crateB.position.set(0.9, 1.45, 0.1);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mats.shojiGlow);
  lamp.position.set(0, 2.7, 0.75);
  g.add(crateA, crateB, lamp);

  return g;
}

/**
 * 12. Street Wooden Crate & Barrel Cluster with Contact AO!
 */
export function createStreetCrateCluster(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), mats.aoContactDecal);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.025;
  g.add(ao);

  const c1 = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 1.15), mats.darkTimber), mats.inkEdgeLine);
  c1.position.set(-0.5, 0.55, 0);
  c1.castShadow = true;
  const c2 = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), mats.stuccoTimber), mats.inkEdgeLine);
  c2.position.set(0.68, 0.48, 0.22);
  c2.rotation.y = 0.32;
  c2.castShadow = true;
  const barrel = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.12, 8), mats.redwoodBark), mats.inkOutline, 1.03);
  barrel.position.set(0.05, 0.56, -0.78);
  barrel.castShadow = true;
  g.add(c1, c2, barrel);
  return g;
}

/**
 * 13. Sanctuary Stone-and-Timber Bench + Sakura Flower Box!
 */
export function createShrineBench(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), mats.aoContactDecal);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.025;
  g.add(ao);

  const seat = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.92), mats.vermilionWood), mats.inkEdgeLine);
  seat.position.set(0, 0.68, 0);
  seat.castShadow = true;
  for (const sx of [-1.2, 1.2]) {
    const leg = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.78), mats.ivoryMarble), mats.inkEdgeLine);
    leg.position.set(sx, 0.34, 0);
    g.add(leg);
  }
  // Adjacent blooming flower planter box
  const box = addInkEdges(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.85), mats.darkTimber), mats.inkEdgeLine);
  box.position.set(2.3, 0.31, 0);
  const blooms = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), mats.sakuraBlossom);
  blooms.position.set(2.3, 0.82, 0);
  blooms.scale.set(1.2, 0.65, 0.95);
  g.add(seat, box, blooms);
  return g;
}

/**
 * 14. Dojo Wall-Standing & Wall-Kick Practice Monolith (with glowing gold chevrons & overhanging roof!)
 */
export function createDojoClimbWall(
  width: number,
  height: number,
  depth: number,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(width + 3.2, depth + 2.8), mats.aoContactDecal);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.03;
  ao.raycast = () => {};
  g.add(ao);

  const wall = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mats.climbWallMat),
    mats.inkEdgeLine,
  );
  wall.position.y = height / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Vermilion timber frame posts & crowning dojo crest beam
  for (const sx of [-width / 2 - 0.18, width / 2 + 0.18]) {
    const post = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(0.55, height + 0.8, depth + 0.45), mats.vermilionWood),
      mats.inkEdgeLine,
    );
    post.position.set(sx, (height + 0.8) / 2, 0);
    post.castShadow = true;
    g.add(post);
  }
  const topLedge = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(width + 1.8, 0.72, depth + 1.2), mats.darkTimber),
    mats.inkEdgeLine,
  );
  topLedge.position.y = height + 0.36;
  topLedge.castShadow = true;
  topLedge.receiveShadow = true;
  g.add(topLedge);

  const capGold = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.24, depth + 1.4), mats.brassAccent);
  capGold.position.y = height + 0.78;
  g.add(capGold);

  return g;
}

/**
 * 14b. Grand Upright Vermilion Shrine Torii Gate (wide open archway framing Dojo Courtyard!)
 */
export function createGrandToriiGate(
  width: number,
  height: number,
  mats: GameMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const halfW = width * 0.5;

  for (const sx of [-halfW, halfW]) {
    // Contact AO + dark stone pedestal
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), mats.aoContactDecal);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(sx, 0.03, 0);
    ao.raycast = () => {};
    g.add(ao);

    const plinth = addInkEdges(
      new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.96, 1.35, 10), mats.stoneWall),
      mats.inkEdgeLine,
    );
    plinth.position.set(sx, 0.68, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const pillar = addInkOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, height, 10), mats.vermilionWood),
      mats.inkOutline,
      1.03,
    );
    pillar.position.set(sx, height * 0.5 + 0.4, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);
  }

  // Lower horizontal nuki tie-beam (high overhead at 82% height so player soars freely beneath)
  const nuki = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(width + 3.8, 0.72, 0.85), mats.vermilionWood),
    mats.inkEdgeLine,
  );
  nuki.position.set(0, height * 0.82, 0);
  nuki.castShadow = true;
  g.add(nuki);

  // Upper kasagi vermilion lintel + upturned dark-timber shrine crown + gold plaque
  const kasagi = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(width + 5.8, 0.95, 1.45), mats.vermilionWood),
    mats.inkEdgeLine,
  );
  kasagi.position.set(0, height + 0.25, 0);
  kasagi.castShadow = true;
  g.add(kasagi);

  const cap = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(width + 6.4, 0.52, 1.78), mats.darkTimber),
    mats.inkEdgeLine,
  );
  cap.position.set(0, height + 0.92, 0);
  cap.castShadow = true;
  g.add(cap);

  // Winged upturned roof tips
  for (const sx of [-1, 1]) {
    const tip = addInkEdges(
      new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.44, 1.65), mats.darkTimber),
      mats.inkEdgeLine,
    );
    tip.position.set(sx * (halfW + 3.4), height + 1.24, 0);
    tip.rotation.z = sx * 0.24;
    g.add(tip);
  }

  // Center Dojo crest plaque
  const plaque = addInkEdges(
    new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.2, 0.42), mats.darkTimber),
    mats.inkEdgeLine,
  );
  plaque.position.set(0, height * 0.91, 0);
  const goldInset = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.48), mats.brassAccent);
  goldInset.position.set(0, height * 0.91, 0);
  g.add(plaque, goldInset);

  return g;
}

/**
 * 15. Volumetric Golden Sun Shaft (God Ray) streaming diagonally past tall sanctuary towers!
 */
export function createSunShaftBeam(
  mats: GameMaterialLibrary,
  height: number,
  radius: number,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius * 0.42, radius * 1.45, height, 14, 1, true);
  const mesh = new THREE.Mesh(geo, mats.godRayMat);
  mesh.raycast = () => {};
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * 16. Ground Decal Helper (Fallen Sakura Clusters, Cobblestone Cracks, Contact AO, Shrine Runners)
 */
export function createGroundDecal(
  mat: THREE.Material,
  width: number,
  depth = width,
  y = 0.032,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.raycast = () => {};
  return m;
}


