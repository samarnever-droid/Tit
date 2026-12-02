import * as THREE from 'three';
import type { AnimeExpressionId } from './animeFaceShader';

/**
 * Procedural Anime Character Secondary Motion, Verlet Cloth/Hair Ribbon Solver,
 * Combat Expression Director, 2-Bone Foot-IK, and Impact Camera Choreography.
 *
 * Inspired by procedural character kinematics architectures (`patch-gg/anymove`)
 * and Studio MAPPA / Genshin Impact secondary animation craft. Every solver in
 * this module is written in pure deterministic TypeScript math so it can be
 * thoroughly unit-tested with `node:test`.
 */

// ---------------------------------------------------------------------------
// 1. MULTI-NODE VERLET CLOTH & HAIR RIBBON SOLVER
// ---------------------------------------------------------------------------

export interface VerletVec3 {
  x: number;
  y: number;
  z: number;
}

export interface VerletNode {
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  invMass: number; // 0 = pinned anchor node
}

export interface VerletChainConfig {
  nodeCount: number;
  segmentLength: number;
  damping: number; // 0.90..0.99 velocity retention
  gravity: number; // downward acceleration (negative Y)
  windDrag: number; // coupling factor from relative airflow
  stiffnessIterations: number; // constraint solver iterations (2..6)
  flutterAmplitude: number; // high-speed aero flutter strength
  flutterFrequency: number; // Hz
}

export interface VerletCapsuleCollider {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
}

export interface VerletChainState {
  config: VerletChainConfig;
  nodes: VerletNode[];
  elapsed: number;
}

export interface VerletRibbonFrame {
  position: VerletVec3;
  tangent: VerletVec3;
  normal: VerletVec3;
  binormal: VerletVec3;
}

export const SCARF_VERLET_PRESET: VerletChainConfig = {
  nodeCount: 7,
  segmentLength: 0.145,
  damping: 0.935,
  gravity: -11.5,
  windDrag: 0.62,
  stiffnessIterations: 4,
  flutterAmplitude: 1.65,
  flutterFrequency: 11.5,
};

export const PONYTAIL_VERLET_PRESET: VerletChainConfig = {
  nodeCount: 6,
  segmentLength: 0.088,
  damping: 0.915,
  gravity: -13.0,
  windDrag: 0.48,
  stiffnessIterations: 4,
  flutterAmplitude: 0.85,
  flutterFrequency: 9.0,
};

export const COAT_TAIL_VERLET_PRESET: VerletChainConfig = {
  nodeCount: 5,
  segmentLength: 0.13,
  damping: 0.92,
  gravity: -14.0,
  windDrag: 0.55,
  stiffnessIterations: 3,
  flutterAmplitude: 1.15,
  flutterFrequency: 8.5,
};

/**
 * Create a newly initialized Verlet ribbon chain trailing behind `anchor`
 * along `restDirection`.
 */
export function createVerletChain(
  config: VerletChainConfig,
  anchor: VerletVec3,
  restDirection: VerletVec3 = { x: 0, y: -0.6, z: 0.8 },
): VerletChainState {
  const len = Math.hypot(restDirection.x, restDirection.y, restDirection.z) || 1;
  const dx = restDirection.x / len;
  const dy = restDirection.y / len;
  const dz = restDirection.z / len;

  const count = Math.max(2, Math.floor(config.nodeCount));
  const nodes: VerletNode[] = [];
  for (let i = 0; i < count; i++) {
    const px = anchor.x + dx * config.segmentLength * i;
    const py = anchor.y + dy * config.segmentLength * i;
    const pz = anchor.z + dz * config.segmentLength * i;
    nodes.push({
      x: px,
      y: py,
      z: pz,
      prevX: px,
      prevY: py,
      prevZ: pz,
      invMass: i === 0 ? 0 : 1,
    });
  }

  return {
    config: { ...config, nodeCount: count },
    nodes,
    elapsed: 0,
  };
}

/**
 * Push a Verlet node cleanly outside an axis-aligned or angled capsule collider
 * (e.g., player torso or head volume so scarves and ponytails never clip inside!).
 */
export function applyCapsuleCollider(
  node: VerletNode,
  capsule: VerletCapsuleCollider,
): boolean {
  if (node.invMass === 0) return false;
  const abx = capsule.bx - capsule.ax;
  const aby = capsule.by - capsule.ay;
  const abz = capsule.bz - capsule.az;
  const abLenSq = abx * abx + aby * aby + abz * abz;

  let t = 0;
  if (abLenSq > 1e-8) {
    t =
      ((node.x - capsule.ax) * abx +
        (node.y - capsule.ay) * aby +
        (node.z - capsule.az) * abz) /
      abLenSq;
    t = Math.min(1, Math.max(0, t));
  }

  const cx = capsule.ax + abx * t;
  const cy = capsule.ay + aby * t;
  const cz = capsule.az + abz * t;

  const ox = node.x - cx;
  const oy = node.y - cy;
  const oz = node.z - cz;
  const distSq = ox * ox + oy * oy + oz * oz;
  const minR = capsule.radius;

  if (distSq < minR * minR) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-6) {
      const push = (minR - dist) / dist;
      node.x += ox * push;
      node.y += oy * push;
      node.z += oz * push;
    } else {
      node.z += minR;
    }
    return true;
  }
  return false;
}

/**
 * Enforce exact segment lengths across all consecutive nodes in a Verlet chain.
 */
export function solveDistanceConstraints(
  nodes: VerletNode[],
  segmentLength: number,
  iterations: number,
): void {
  const safeIter = Math.max(1, Math.min(10, Math.floor(iterations)));
  for (let it = 0; it < safeIter; it++) {
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-7) continue;

      const diff = (dist - segmentLength) / dist;
      const wSum = a.invMass + b.invMass;
      if (wSum <= 0) continue;

      const corrA = (a.invMass / wSum) * diff;
      const corrB = (b.invMass / wSum) * diff;

      a.x += dx * corrA;
      a.y += dy * corrA;
      a.z += dz * corrA;

      b.x -= dx * corrB;
      b.y -= dy * corrB;
      b.z -= dz * corrB;
    }
  }
}

/**
 * Step a Verlet cloth/hair chain forward by `dt` seconds given:
 * - `anchor`: current world or character-local root attachment point
 * - `windVelocity`: apparent airflow vector pushing the ribbon (e.g., `-playerVelocity + ambientWind`)
 * - optional `colliders`: torso/head capsules preventing clip-through
 */
export function stepVerletChain(
  chain: VerletChainState,
  dt: number,
  anchor: VerletVec3,
  windVelocity: VerletVec3,
  colliders?: readonly VerletCapsuleCollider[],
): void {
  const safeDt = Math.min(0.033, Math.max(0.0001, dt));
  const dtSq = safeDt * safeDt;
  const cfg = chain.config;
  chain.elapsed += safeDt;

  // Pin root anchor node cleanly
  const root = chain.nodes[0];
  root.x = anchor.x;
  root.y = anchor.y;
  root.z = anchor.z;
  root.prevX = anchor.x;
  root.prevY = anchor.y;
  root.prevZ = anchor.z;

  const windSpeed = Math.hypot(windVelocity.x, windVelocity.y, windVelocity.z);
  const flutterScale = Math.min(2.6, 0.25 + windSpeed * 0.08) * cfg.flutterAmplitude;

  // Verlet integration for free nodes
  for (let i = 1; i < chain.nodes.length; i++) {
    const n = chain.nodes[i];
    const vx = (n.x - n.prevX) * cfg.damping;
    const vy = (n.y - n.prevY) * cfg.damping;
    const vz = (n.z - n.prevZ) * cfg.damping;

    n.prevX = n.x;
    n.prevY = n.y;
    n.prevZ = n.z;

    const tipWeight = i / Math.max(1, chain.nodes.length - 1);
    const phase = chain.elapsed * cfg.flutterFrequency - i * 1.15;
    const flutterX = Math.sin(phase) * flutterScale * tipWeight;
    const flutterY = Math.cos(phase * 1.37) * flutterScale * 0.42 * tipWeight;

    const ax = windVelocity.x * cfg.windDrag + flutterX;
    const ay = cfg.gravity + windVelocity.y * cfg.windDrag + flutterY;
    const az = windVelocity.z * cfg.windDrag;

    n.x += vx + ax * dtSq;
    n.y += vy + ay * dtSq;
    n.z += vz + az * dtSq;
  }

  solveDistanceConstraints(chain.nodes, cfg.segmentLength, cfg.stiffnessIterations);

  if (colliders && colliders.length > 0) {
    for (let i = 1; i < chain.nodes.length; i++) {
      for (let c = 0; c < colliders.length; c++) {
        applyCapsuleCollider(chain.nodes[i], colliders[c]);
      }
    }
    // Re-settle lengths once after collision push-out
    solveDistanceConstraints(chain.nodes, cfg.segmentLength, 2);
  }
}

/**
 * Compute smooth, twist-free parallel-transport ribbon frames along a Verlet
 * chain so procedural 3D scarves, sashes, and hair strips shade evenly.
 */
export function computeChainRibbonFrames(
  nodes: readonly VerletNode[],
  referenceUp: VerletVec3 = { x: 0, y: 1, z: 0 },
): VerletRibbonFrame[] {
  const frames: VerletRibbonFrame[] = [];
  if (nodes.length < 2) return frames;

  let prevBinormal: VerletVec3 | null = null;
  for (let i = 0; i < nodes.length; i++) {
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(nodes.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    let tz = next.z - prev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Cross tangent with reference vector (or previous binormal for smooth transport)
    const ref = prevBinormal
      ? {
          x: prevBinormal.y * tz - prevBinormal.z * ty,
          y: prevBinormal.z * tx - prevBinormal.x * tz,
          z: prevBinormal.x * ty - prevBinormal.y * tx,
        }
      : referenceUp;

    let bx = ty * ref.z - tz * ref.y;
    let by = tz * ref.x - tx * ref.z;
    let bz = tx * ref.y - ty * ref.x;
    let bLen = Math.hypot(bx, by, bz);
    if (bLen < 1e-5) {
      // Fallback orthogonal axis
      bx = Math.abs(tx) < 0.85 ? 1 : 0;
      by = Math.abs(tx) < 0.85 ? 0 : 1;
      bz = 0;
      const cx = ty * bz - tz * by;
      const cy = tz * bx - tx * bz;
      const cz = tx * by - ty * bx;
      bLen = Math.hypot(cx, cy, cz) || 1;
      bx = cx / bLen;
      by = cy / bLen;
      bz = cz / bLen;
    } else {
      bx /= bLen;
      by /= bLen;
      bz /= bLen;
    }

    const nx = by * tz - bz * ty;
    const ny = bz * tx - bx * tz;
    const nz = bx * ty - by * tx;
    const nLen = Math.hypot(nx, ny, nz) || 1;

    const frame: VerletRibbonFrame = {
      position: { x: nodes[i].x, y: nodes[i].y, z: nodes[i].z },
      tangent: { x: tx, y: ty, z: tz },
      normal: { x: nx / nLen, y: ny / nLen, z: nz / nLen },
      binormal: { x: bx, y: by, z: bz },
    };
    prevBinormal = frame.binormal;
    frames.push(frame);
  }
  return frames;
}

// ---------------------------------------------------------------------------
// 2. SECOND-ORDER SPRING DAMPER (ANIME BOUNCE, RECOIL & SQUASH-STRETCH)
// ---------------------------------------------------------------------------

export interface SecondOrderSpring {
  value: number;
  velocity: number;
  frequencyHz: number;
  dampingRatio: number; // < 1 underdamped bounce, 1 critical, > 1 overdamped
}

export function createSecondOrderSpring(
  initialValue: number,
  frequencyHz = 6.5,
  dampingRatio = 0.58,
): SecondOrderSpring {
  return {
    value: initialValue,
    velocity: 0,
    frequencyHz: Math.max(0.5, frequencyHz),
    dampingRatio: Math.max(0.12, dampingRatio),
  };
}

export function stepSecondOrderSpring(
  spring: SecondOrderSpring,
  target: number,
  dt: number,
): number {
  const safeDt = Math.min(0.04, Math.max(0.0001, dt));
  const omega = 2 * Math.PI * spring.frequencyHz;
  const zeta = spring.dampingRatio;

  // Semi-implicit Euler integration with sub-stepping for high frequencies
  const steps = safeDt * omega > 0.45 ? 2 : 1;
  const h = safeDt / steps;
  for (let i = 0; i < steps; i++) {
    const accel = omega * omega * (target - spring.value) - 2 * zeta * omega * spring.velocity;
    spring.velocity += accel * h;
    spring.value += spring.velocity * h;
  }
  return spring.value;
}

/**
 * Compute anime landing squash-and-stretch scale multipliers (`scaleY`, `scaleXZ`)
 * given impact speed and time elapsed since touchdown.
 */
export function computeLandingSquashStretch(
  impactSpeed: number,
  timeSinceLand: number,
): { scaleY: number; scaleXZ: number; settled: boolean } {
  if (timeSinceLand < 0 || timeSinceLand > 0.42 || impactSpeed < 3.5) {
    return { scaleY: 1, scaleXZ: 1, settled: true };
  }
  const intensity = Math.min(0.32, Math.max(0, (impactSpeed - 3.5) * 0.012));
  const t = timeSinceLand / 0.42;
  // Fast squash down -> elastic overshoot up -> settle to 1
  const wave = -Math.sin(t * Math.PI * 1.85) * Math.exp(-t * 4.2);
  const scaleY = Math.max(0.72, Math.min(1.18, 1 + wave * intensity * 1.65));
  // Preserve visual volume: scaleXZ = 1 / sqrt(scaleY)
  const scaleXZ = 1 / Math.sqrt(scaleY);
  return { scaleY, scaleXZ, settled: false };
}

// ---------------------------------------------------------------------------
// 3. PROCEDURAL ANIME COMBAT EXPRESSION & GAZE DIRECTOR
// ---------------------------------------------------------------------------

export interface CombatMoodInput {
  slashTimer: number;
  boosting: boolean;
  isColossus: boolean;
  hitTimer: number;
  speed: number;
  grounded: boolean;
  wallRunning: boolean;
  wallStanding: boolean;
  comboCount: number;
  timeSinceKill: number;
  inDojo: boolean;
  hasLockedTarget: boolean;
  targetYawOffset: number; // radians relative to character forward (-pi..pi)
  targetPitchOffset: number; // radians relative to character eye line
}

export interface DirectedExpressionOutput {
  expression: AnimeExpressionId;
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  intensity: number; // 0..1 aura/dramatic emphasis
}

/**
 * Map real-time traversal & combat state into expressive studio-anime facial
 * acting and dynamic eye gaze targets.
 */
export function selectCombatExpression(input: CombatMoodInput): DirectedExpressionOutput {
  let expression: AnimeExpressionId = 'calm';
  let intensity = 0.25;

  if (input.hitTimer > 0.05) {
    expression = 'hurt';
    intensity = 0.95;
  } else if (input.isColossus) {
    expression = 'awaken';
    intensity = 1.0;
  } else if (input.slashTimer > 0.06) {
    expression = 'fierce';
    intensity = 0.92;
  } else if (input.comboCount >= 3 && input.timeSinceKill < 2.2) {
    expression = 'smirk';
    intensity = 0.78;
  } else if (input.boosting || input.speed > 26 || input.wallRunning) {
    expression = 'focused';
    intensity = 0.72;
  } else if (input.wallStanding || input.hasLockedTarget) {
    expression = 'focused';
    intensity = 0.55;
  } else if (input.inDojo && input.speed < 4) {
    expression = 'calm';
    intensity = 0.15;
  } else if (!input.grounded && input.speed > 14) {
    expression = 'focused';
    intensity = 0.6;
  }

  let gazeX = 0;
  let gazeY = 0;
  if (input.hasLockedTarget) {
    gazeX = THREE.MathUtils.clamp(input.targetYawOffset * 1.15, -0.85, 0.85);
    gazeY = THREE.MathUtils.clamp(input.targetPitchOffset * 1.1, -0.65, 0.65);
  } else if (input.wallStanding) {
    gazeY = 0.18;
  } else if (input.boosting) {
    gazeY = 0.08;
  }

  return { expression, gazeX, gazeY, intensity };
}

// ---------------------------------------------------------------------------
// 4. FLIGHT BANKING, WALL-STAND POSE & 2-BONE FOOT IK SOLVER
// ---------------------------------------------------------------------------

export interface FlightBankingPose {
  pitchRad: number;
  rollRad: number;
  shoulderTwistRad: number;
  headCounterPitchRad: number;
  legTrailRad: number;
}

/**
 * Drive crisp anime aerial silhouette banking from velocity and lateral turn
 * acceleration (forward diving pitch on boost, dynamic banking on swings).
 */
export function computeFlightBankingPose(
  speed: number,
  verticalVel: number,
  turnRateRadPerSec: number,
  boosting: boolean,
  grappling: boolean,
): FlightBankingPose {
  const speedNorm = Math.min(1, Math.max(0, speed / 42));
  const boostAdd = boosting ? 0.34 : 0;
  const grappleAdd = grappling ? 0.18 : 0;

  // Pitch forward horizontally as airspeed increases, tilt nose slightly up when climbing
  const climbTilt = THREE.MathUtils.clamp(-verticalVel * 0.018, -0.32, 0.36);
  const pitchRad = THREE.MathUtils.clamp(
    speedNorm * 0.56 + boostAdd + grappleAdd + climbTilt,
    -0.35,
    1.12,
  );

  // Roll gracefully into sharp turns
  const rollRad = THREE.MathUtils.clamp(
    -turnRateRadPerSec * (0.28 + speedNorm * 0.24),
    -0.78,
    0.78,
  );

  const shoulderTwistRad = THREE.MathUtils.clamp(turnRateRadPerSec * 0.15, -0.36, 0.36);
  // Keep head lifted toward the horizon so Kael's face stays readable while diving
  const headCounterPitchRad = -pitchRad * 0.58;
  const legTrailRad = THREE.MathUtils.clamp(speedNorm * 0.45 + boostAdd * 0.5, 0, 0.72);

  return {
    pitchRad,
    rollRad,
    shoulderTwistRad,
    headCounterPitchRad,
    legTrailRad,
  };
}

export interface TwoBoneIkResult {
  hipAngleRad: number;
  kneeAngleRad: number;
  reachable: boolean;
}

/**
 * Exact analytical 2-bone IK solver in the sagittal plane (X forward, Y up)
 * for sloped-roof foot grounding and vertical wall-stand stances.
 */
export function solveTwoBoneIk2D(
  targetX: number,
  targetY: number,
  upperLen: number,
  lowerLen: number,
  bendForward = true,
): TwoBoneIkResult {
  const l1 = Math.max(0.01, upperLen);
  const l2 = Math.max(0.01, lowerLen);
  const rawDist = Math.hypot(targetX, targetY);
  const minReach = Math.abs(l1 - l2) + 0.005;
  const maxReach = l1 + l2 - 0.005;
  const reachable = rawDist >= minReach && rawDist <= maxReach;
  const dist = Math.min(maxReach, Math.max(minReach, rawDist));

  // Law of cosines for internal angles
  const cosHipOffset = THREE.MathUtils.clamp(
    (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist),
    -1,
    1,
  );
  const cosKneeInner = THREE.MathUtils.clamp(
    (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2),
    -1,
    1,
  );

  const baseAngle = Math.atan2(targetX, -targetY);
  const hipOffset = Math.acos(cosHipOffset);
  const kneeBend = Math.PI - Math.acos(cosKneeInner);

  const sign = bendForward ? 1 : -1;
  return {
    hipAngleRad: baseAngle + sign * hipOffset,
    kneeAngleRad: -sign * kneeBend,
    reachable,
  };
}

export interface WallStandPoseResult {
  torsoPitchRad: number;
  leftFootOffsetY: number;
  rightFootOffsetY: number;
  leftKneeBendRad: number;
  rightKneeBendRad: number;
  cloakHangDir: VerletVec3;
}

/**
 * Compute crisp chakra/ODM-style wall-stand poise where Kael plants both boots
 * firmly against a vertical stone face while gravity pulls cloak and hair down.
 */
export function computeWallStandPose(
  wallNormal: VerletVec3,
  elapsedSec: number,
): WallStandPoseResult {
  const breathe = Math.sin(elapsedSec * 2.4) * 0.03;
  // Cloak hangs toward world -Y blended slightly away from wall normal
  const cx = wallNormal.x * 0.25;
  const cy = -0.95;
  const cz = wallNormal.z * 0.25;
  const len = Math.hypot(cx, cy, cz) || 1;
  return {
    torsoPitchRad: 0.24 + breathe,
    leftFootOffsetY: 0.08,
    rightFootOffsetY: -0.06,
    leftKneeBendRad: 0.42,
    rightKneeBendRad: 0.28,
    cloakHangDir: { x: cx / len, y: cy / len, z: cz / len },
  };
}

// ---------------------------------------------------------------------------
// 5. ANIME IMPACT FRAME & HITSTOP CAMERA CHOREOGRAPHY
// ---------------------------------------------------------------------------

export interface ImpactCameraInput {
  elapsedSinceHit: number;
  duration: number;
  severity: number; // 0..1 (1 = Perfect Rift Sever)
  slashSign: number; // -1 or +1 for Dutch-angle roll direction
}

export interface ImpactCameraDelta {
  fovDeltaDeg: number;
  rollDeltaRad: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  active: boolean;
}

/**
 * Compute stylized anime impact camera punch (brief micro-FOV pull-in, Dutch
 * roll snap, and damped high-frequency tremor) on blade hits and severs.
 */
export function computeAnimeImpactCamera(input: ImpactCameraInput): ImpactCameraDelta {
  if (input.elapsedSinceHit < 0 || input.elapsedSinceHit >= input.duration || input.duration <= 0) {
    return {
      fovDeltaDeg: 0,
      rollDeltaRad: 0,
      shakeOffsetX: 0,
      shakeOffsetY: 0,
      active: false,
    };
  }
  const u = input.elapsedSinceHit / input.duration;
  const env = Math.sin(u * Math.PI) * Math.exp(-u * 2.6);
  const sev = THREE.MathUtils.clamp(input.severity, 0, 1);

  const fovDeltaDeg = -5.5 * sev * env;
  const rollDeltaRad = (input.slashSign >= 0 ? 1 : -1) * 0.065 * sev * env;
  const shakeFreq = 58.0;
  const shakeAmp = 0.24 * sev * Math.exp(-u * 5.2);
  const shakeOffsetX = Math.sin(input.elapsedSinceHit * shakeFreq) * shakeAmp;
  const shakeOffsetY = Math.cos(input.elapsedSinceHit * shakeFreq * 1.31) * shakeAmp * 0.78;

  return {
    fovDeltaDeg,
    rollDeltaRad,
    shakeOffsetX,
    shakeOffsetY,
    active: true,
  };
}
