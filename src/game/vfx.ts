import * as THREE from 'three';
import type { AABB, ChapterConfig } from './types';

export type MagicFxKind = 'flame' | 'spark' | 'smoke' | 'mote' | 'streak';

const KIND_TO_FLOAT: Record<MagicFxKind, number> = {
  flame: 0,
  spark: 1,
  smoke: 2,
  mote: 3,
  streak: 4,
};

export interface SpawnFxOptions {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  kind: MagicFxKind;
  drag?: number;
  gravity?: number;
}

export interface MagicFxSystem {
  group: THREE.Group;
  spawn: (opts: SpawnFxOptions) => void;
  update: (dt: number) => void;
  clear: () => void;
  dispose: () => void;
}

interface FxSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  seed: number;
  kind: number;
  drag: number;
  gravity: number;
}

const MAX_ADD_FX = 240;
const MAX_ALPHA_FX = 120;

const FX_VERT = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec3 aVel;
  attribute vec3 aColor;
  attribute vec4 aParam; // x=size, y=ageNorm, z=seed, w=kind

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec4 vParam;

  void main() {
    vUv = uv;
    vColor = aColor;
    vParam = aParam;

    float size = aParam.x;
    float age = aParam.y;
    float kind = aParam.w;

    if (size <= 0.0001 || age >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 camFwd   = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);

    vec2 local = position.xy;
    vec3 worldPos = aCenter;

    if (kind > 0.5 && kind < 1.5 || kind > 3.5) {
      // Velocity-aligned stretch for sparks (1) and wind streaks (4)
      vec3 velProj = aVel - camFwd * dot(aVel, camFwd);
      float vLen = length(velProj);
      vec3 axisY = vLen > 0.05 ? (velProj / vLen) : camUp;
      vec3 axisX = normalize(cross(axisY, camFwd));
      float stretch = kind > 3.5
        ? clamp(2.8 + vLen * 0.14, 2.8, 7.5)
        : clamp(1.35 + vLen * 0.12, 1.35, 4.4);
      float widthScale = kind > 3.5 ? 0.24 : 0.42;
      worldPos += axisX * (local.x * size * widthScale) + axisY * (local.y * size * stretch);
    } else if (kind < 0.5) {
      // Flame tongues rise slightly taller than wide
      float grow = mix(0.65, 1.22, smoothstep(0.0, 0.35, age)) * (1.0 - smoothstep(0.62, 1.0, age) * 0.4);
      worldPos += camRight * (local.x * size * 0.9 * grow) + camUp * (local.y * size * 1.48 * grow);
    } else if (kind > 1.5 && kind < 2.5) {
      // Painterly smoke/steam expands gently as it rises
      float expand = mix(0.68, 1.95, smoothstep(0.0, 1.0, age));
      float rot = aParam.z * 6.2831 + age * 0.85;
      float c = cos(rot);
      float s = sin(rot);
      vec2 rLoc = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
      worldPos += (camRight * rLoc.x + camUp * rLoc.y) * (size * expand);
    } else {
      // 4-point arcane star mote pulses softly
      float pulse = 0.72 + 0.34 * sin(age * 9.0 + aParam.z * 18.0);
      worldPos += (camRight * local.x + camUp * local.y) * (size * pulse);
    }

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const FX_FRAG = /* glsl */ `
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec4 vParam;

  void main() {
    float age = vParam.y;
    float seed = vParam.z;
    float kind = vParam.w;
    vec2 p = vUv * 2.0 - 1.0;

    if (kind < 0.5) {
      // 0: Animated painterly flame tongue (incandescent core -> amber -> crimson -> ragged edge)
      float sway = sin(p.y * 5.2 - uTime * 11.0 + seed * 12.0) * 0.16 * (p.y * 0.5 + 0.5);
      float x = (p.x + sway) / max(0.22, 1.0 - max(0.0, p.y) * 0.78);
      float y = p.y * 0.95 + 0.12;
      float d = length(vec2(x, y));
      float flicker = sin(p.y * 8.0 - uTime * 15.0 + seed * 24.0) * 0.08;
      float outer = 1.0 - smoothstep(0.55 - age * 0.28 + flicker, 0.92 - age * 0.25, d);
      float core = 1.0 - smoothstep(0.12, 0.54, length(vec2(x * 1.2, y + 0.16)));
      float alpha = outer * (1.0 - smoothstep(0.58, 1.0, age));
      if (alpha < 0.02) discard;

      vec3 hotCore = vec3(1.0, 0.97, 0.84);
      vec3 midTone = mix(vec3(1.0, 0.58, 0.14), vColor, 0.6);
      vec3 outerEdge = mix(vec3(0.75, 0.12, 0.08), vColor * 0.65, 0.45);
      vec3 col = mix(outerEdge, midTone, smoothstep(0.08, 0.62, outer));
      col = mix(col, hotCore, core * (1.0 - age * 0.65));
      gl_FragColor = vec4(col * alpha * 1.35, alpha);
      return;
    }

    if (kind < 1.5) {
      // 1: Velocity-stretched incandescent spark / ember
      float d = length(vec2(p.x * 1.15, p.y * 0.95));
      float glow = exp(-d * d * 5.8);
      float alpha = glow * (1.0 - smoothstep(0.45, 1.0, age));
      if (alpha < 0.02) discard;
      vec3 col = mix(vColor, vec3(1.0, 0.98, 0.88), clamp(glow * 0.9, 0.0, 1.0));
      gl_FragColor = vec4(col * alpha * 1.55, alpha);
      return;
    }

    if (kind < 2.5) {
      // 2: Painterly sun-lit top / cool-indigo underside smoke & steam puff
      float lobeA = length(p - vec2(-0.18, 0.12));
      float lobeB = length(p - vec2(0.22, 0.06));
      float lobeC = length(p - vec2(0.0, -0.18));
      float d = min(length(p) * 1.06, min(lobeA, min(lobeB, lobeC)) + 0.16);
      float mask = 1.0 - smoothstep(0.48, 0.86, d);
      float fadeIn = smoothstep(0.0, 0.12, age);
      float fadeOut = 1.0 - smoothstep(0.32, 1.0, age);
      float alpha = mask * fadeIn * fadeOut * 0.68;
      if (alpha < 0.015) discard;

      float sunGrad = smoothstep(-0.65, 0.72, p.y + p.x * 0.25);
      vec3 coolUnder = vColor * vec3(0.42, 0.46, 0.64);
      vec3 warmTop = min(vec3(1.0), vColor * vec3(1.12, 1.06, 0.98) + vec3(0.08, 0.06, 0.04));
      vec3 col = mix(coolUnder, warmTop, sunGrad);
      gl_FragColor = vec4(col, alpha);
      return;
    }

    if (kind < 3.5) {
      // 3: 4-pointed arcane star mote
      vec2 ap = abs(p);
      float crossSpike = exp(-ap.x * 9.5) * exp(-ap.y * 2.2) + exp(-ap.y * 9.5) * exp(-ap.x * 2.2);
      float halo = exp(-dot(p, p) * 6.5) * 0.72;
      float energy = clamp(crossSpike * 0.85 + halo, 0.0, 1.4);
      float lifeEnv = sin(clamp(age, 0.0, 1.0) * 3.14159);
      float alpha = energy * lifeEnv;
      if (alpha < 0.02) discard;
      vec3 col = mix(vColor, vec3(1.0, 0.98, 0.95), clamp(energy * 0.65, 0.0, 1.0));
      gl_FragColor = vec4(col * alpha * 1.25, alpha);
      return;
    }

    // 4: Kinetic wind / blade air-pressure streak
    float across = exp(-p.x * p.x * 9.0);
    float along = 1.0 - smoothstep(0.25, 1.0, abs(p.y));
    float env = sin(clamp(age, 0.0, 1.0) * 3.14159);
    float alpha = across * along * env * 0.68;
    if (alpha < 0.015) discard;
    vec3 col = mix(vColor, vec3(0.95, 0.98, 1.0), across * 0.7);
    gl_FragColor = vec4(col * alpha * 1.2, alpha);
  }
`;

function createFxPass(maxCount: number, additive: boolean) {
  const basePlane = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = basePlane.index;
  geo.attributes.position = basePlane.attributes.position;
  geo.attributes.uv = basePlane.attributes.uv;
  geo.instanceCount = maxCount;

  const centers = new Float32Array(maxCount * 3);
  const vels = new Float32Array(maxCount * 3);
  const colors = new Float32Array(maxCount * 3);
  const params = new Float32Array(maxCount * 4);

  const centerAttr = new THREE.InstancedBufferAttribute(centers, 3);
  const velAttr = new THREE.InstancedBufferAttribute(vels, 3);
  const colorAttr = new THREE.InstancedBufferAttribute(colors, 3);
  const paramAttr = new THREE.InstancedBufferAttribute(params, 4);
  centerAttr.setUsage(THREE.DynamicDrawUsage);
  velAttr.setUsage(THREE.DynamicDrawUsage);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  paramAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aCenter', centerAttr);
  geo.setAttribute('aVel', velAttr);
  geo.setAttribute('aColor', colorAttr);
  geo.setAttribute('aParam', paramAttr);

  const mat = new THREE.ShaderMaterial({
    vertexShader: FX_VERT,
    fragmentShader: FX_FRAG,
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 14 : 11;

  const slots: FxSlot[] = [];
  for (let i = 0; i < maxCount; i++) {
    slots.push({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 1,
      maxLife: 1,
      size: 0,
      r: 1,
      g: 1,
      b: 1,
      seed: Math.random(),
      kind: 0,
      drag: 1.8,
      gravity: 0,
    });
    params[i * 4 + 1] = 1;
  }

  return {
    mesh,
    geo,
    basePlane,
    mat,
    slots,
    cursor: 0,
    centers,
    vels,
    colors,
    params,
    centerAttr,
    velAttr,
    colorAttr,
    paramAttr,
    maxCount,
  };
}

export function createMagicFxSystem(): MagicFxSystem {
  const group = new THREE.Group();
  const addPass = createFxPass(MAX_ADD_FX, true);
  const alphaPass = createFxPass(MAX_ALPHA_FX, false);
  group.add(alphaPass.mesh, addPass.mesh);

  const passes = [addPass, alphaPass];
  let elapsed = 0;

  const spawn = (opts: SpawnFxOptions) => {
    const pass = opts.kind === 'smoke' ? alphaPass : addPass;
    const idx = pass.cursor;
    pass.cursor = (pass.cursor + 1) % pass.maxCount;
    const s = pass.slots[idx];
    s.active = true;
    s.x = opts.x;
    s.y = opts.y;
    s.z = opts.z;
    s.vx = opts.vx;
    s.vy = opts.vy;
    s.vz = opts.vz;
    s.age = 0;
    s.maxLife = Math.max(0.08, opts.maxLife);
    s.size = opts.size;
    s.r = opts.r;
    s.g = opts.g;
    s.b = opts.b;
    s.seed = Math.random();
    s.kind = KIND_TO_FLOAT[opts.kind];
    s.drag = opts.drag ?? (opts.kind === 'smoke' ? 2.4 : opts.kind === 'mote' ? 1.1 : 2.0);
    s.gravity =
      opts.gravity ??
      (opts.kind === 'flame' ? -2.2 : opts.kind === 'smoke' ? -1.4 : opts.kind === 'spark' ? 9.5 : 0);
  };

  const update = (dt: number) => {
    elapsed += dt;
    for (const pass of passes) {
      pass.mat.uniforms.uTime.value = elapsed;
      let dirty = false;

      for (let i = 0; i < pass.maxCount; i++) {
        const s = pass.slots[i];
        if (!s.active) continue;
        dirty = true;
        s.age += dt;
        const norm = s.age / s.maxLife;
        if (norm >= 1) {
          s.active = false;
          pass.params[i * 4] = 0;
          pass.params[i * 4 + 1] = 1;
          continue;
        }

        const damp = Math.exp(-s.drag * dt);
        s.vx *= damp;
        s.vz *= damp;
        s.vy -= s.gravity * dt;

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;

        const i3 = i * 3;
        const i4 = i * 4;
        pass.centers[i3] = s.x;
        pass.centers[i3 + 1] = s.y;
        pass.centers[i3 + 2] = s.z;
        pass.vels[i3] = s.vx;
        pass.vels[i3 + 1] = s.vy;
        pass.vels[i3 + 2] = s.vz;
        pass.colors[i3] = s.r;
        pass.colors[i3 + 1] = s.g;
        pass.colors[i3 + 2] = s.b;
        pass.params[i4] = s.size;
        pass.params[i4 + 1] = norm;
        pass.params[i4 + 2] = s.seed;
        pass.params[i4 + 3] = s.kind;
      }

      if (dirty) {
        pass.centerAttr.needsUpdate = true;
        pass.velAttr.needsUpdate = true;
        pass.colorAttr.needsUpdate = true;
        pass.paramAttr.needsUpdate = true;
      }
    }
  };

  const clear = () => {
    for (const pass of passes) {
      for (let i = 0; i < pass.maxCount; i++) {
        pass.slots[i].active = false;
        pass.params[i * 4] = 0;
        pass.params[i * 4 + 1] = 1;
      }
      pass.paramAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    for (const pass of passes) {
      pass.geo.dispose();
      pass.basePlane.dispose();
      pass.mat.dispose();
    }
  };

  return { group, spawn, update, clear, dispose };
}

// -----------------------------------------------------------------------------
// Volumetric Cel-Shaded Rolling Explosion Billows
// -----------------------------------------------------------------------------

export type BillowTintMode = 'fire' | 'crimson' | 'violet';

export interface ExplosionBillowSystem {
  mesh: THREE.Mesh;
  trigger: (x: number, y: number, z: number, radius: number, mode?: BillowTintMode) => void;
  update: (dt: number) => void;
  clear: () => void;
  dispose: () => void;
}

interface BillowPuff {
  active: boolean;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  baseRadius: number;
  age: number;
  maxLife: number;
  seed: number;
  modeId: number;
}

const BILLOW_COUNT = 36; // 2 concurrent clusters of 18 spheres each

const BILLOW_VERT = /* glsl */ `
  uniform float uTime;

  attribute vec3 aOffset;
  attribute vec4 aMeta; // x=radius, y=ageNorm, z=seed, w=modeId

  varying vec3 vNormalW;
  varying vec3 vLocalPos;
  varying vec4 vMeta;

  void main() {
    vMeta = aMeta;
    float radius = aMeta.x;
    float age = aMeta.y;
    float seed = aMeta.z;

    if (radius <= 0.001 || age >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    // Organic boiling surface undulation inspired by volumetric anime explosions
    float t = uTime * 3.8 + seed * 14.0;
    float lump =
      sin(position.x * 3.4 + t) * cos(position.y * 3.1 - t * 0.7) +
      0.55 * sin(position.z * 4.5 + position.y * 2.8 + t * 1.15);
    float disp = 1.0 + lump * 0.19;

    vec3 localP = position * disp;
    vLocalPos = localP;
    vNormalW = normalize(normal + vec3(lump * 0.14));

    vec3 worldPos = aOffset + localP * radius;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BILLOW_FRAG = /* glsl */ `
  uniform vec3 uSunDir;

  varying vec3 vNormalW;
  varying vec3 vLocalPos;
  varying vec4 vMeta;

  void main() {
    float age = vMeta.y;
    float seed = vMeta.z;
    float modeId = vMeta.w;

    vec3 n = normalize(vNormalW);
    float ndl = dot(n, normalize(uSunDir)) * 0.5 + 0.5;
    float cel = smoothstep(0.28, 0.52, ndl) * 0.55 + smoothstep(0.62, 0.84, ndl) * 0.45;

    // Procedural magma-crack pattern across billowing sphere
    float crack =
      sin(vLocalPos.x * 6.2 + seed * 15.0) *
      cos(vLocalPos.y * 5.8 - seed * 9.0) *
      sin(vLocalPos.z * 6.4 + age * 4.0);
    float heat = clamp((1.0 - age * 1.25) + crack * 0.34, 0.0, 1.0);

    vec3 hotCore = modeId > 1.5
      ? vec3(0.98, 0.85, 1.0)
      : modeId > 0.5
        ? vec3(1.0, 0.88, 0.72)
        : vec3(1.0, 0.96, 0.78);
    vec3 magma = modeId > 1.5
      ? vec3(0.76, 0.28, 0.98)
      : modeId > 0.5
        ? vec3(0.95, 0.16, 0.22)
        : vec3(0.98, 0.42, 0.1);
    vec3 smokeLit = modeId > 1.5
      ? vec3(0.46, 0.42, 0.58)
      : vec3(0.56, 0.52, 0.52);
    vec3 smokeDark = vec3(0.16, 0.15, 0.24);

    vec3 smokeCol = mix(smokeDark, smokeLit, cel);
    vec3 fireCol = mix(magma, hotCore, smoothstep(0.45, 0.86, heat));

    // Cooling crust transitions from incandescent fire -> cracked embers -> cel-shaded smoke
    float emberMask = smoothstep(0.18 + age * 0.48, 0.54 + age * 0.36, heat);
    vec3 finalCol = mix(smokeCol, fireCol, emberMask);

    // Soft bright top-rim illumination
    finalCol += vec3(0.14, 0.11, 0.09) * smoothstep(0.68, 0.98, ndl);

    float alpha = (1.0 - smoothstep(0.62, 1.0, age)) * 0.94;
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export function createExplosionBillowSystem(): ExplosionBillowSystem {
  const baseSphere = new THREE.IcosahedronGeometry(1, 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseSphere.index;
  geo.attributes.position = baseSphere.attributes.position;
  geo.attributes.normal = baseSphere.attributes.normal;
  geo.instanceCount = BILLOW_COUNT;

  const offsets = new Float32Array(BILLOW_COUNT * 3);
  const metas = new Float32Array(BILLOW_COUNT * 4);
  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  const metaAttr = new THREE.InstancedBufferAttribute(metas, 4);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  metaAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aOffset', offsetAttr);
  geo.setAttribute('aMeta', metaAttr);

  const mat = new THREE.ShaderMaterial({
    vertexShader: BILLOW_VERT,
    fragmentShader: BILLOW_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.78, 0.35).normalize() },
    },
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  const puffs: BillowPuff[] = [];
  for (let i = 0; i < BILLOW_COUNT; i++) {
    puffs.push({
      active: false,
      ox: 0,
      oy: -999,
      oz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseRadius: 0,
      age: 1,
      maxLife: 1,
      seed: i * 0.37,
      modeId: 0,
    });
    metas[i * 4 + 1] = 1;
  }

  let clusterToggle = 0;
  let elapsed = 0;

  const trigger = (
    x: number,
    y: number,
    z: number,
    radius: number,
    mode: BillowTintMode = 'fire',
  ) => {
    const startIdx = clusterToggle * 18;
    clusterToggle = (clusterToggle + 1) % 2;
    const modeId = mode === 'violet' ? 2 : mode === 'crimson' ? 1 : 0;

    // 7 rising crown cap billows, 5 fiery central stem billows, 6 ground-skirt ring billows
    for (let i = 0; i < 18; i++) {
      const p = puffs[startIdx + i];
      p.active = true;
      p.age = 0;
      p.seed = Math.random() * 10;
      p.modeId = modeId;

      if (i < 7) {
        const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
        const dist = radius * (i === 0 ? 0.08 : 0.34);
        p.ox = x + Math.cos(ang) * dist;
        p.oy = y + radius * (0.28 + (i === 0 ? 0.25 : 0.1));
        p.oz = z + Math.sin(ang) * dist;
        p.vx = Math.cos(ang) * radius * 0.55;
        p.vy = radius * (1.05 + Math.random() * 0.45);
        p.vz = Math.sin(ang) * radius * 0.55;
        p.baseRadius = radius * (i === 0 ? 0.54 : 0.42);
        p.maxLife = 1.25 + Math.random() * 0.35;
      } else if (i < 12) {
        const ang = ((i - 7) / 5) * Math.PI * 2;
        p.ox = x + Math.cos(ang) * radius * 0.22;
        p.oy = y + radius * 0.14;
        p.oz = z + Math.sin(ang) * radius * 0.22;
        p.vx = Math.cos(ang) * radius * 0.35;
        p.vy = radius * (0.62 + (i - 7) * 0.08);
        p.vz = Math.sin(ang) * radius * 0.35;
        p.baseRadius = radius * 0.36;
        p.maxLife = 1.05 + Math.random() * 0.25;
      } else {
        const ang = ((i - 12) / 6) * Math.PI * 2 + 0.25;
        p.ox = x + Math.cos(ang) * radius * 0.32;
        p.oy = Math.max(0.45, y * 0.35 + 0.45);
        p.oz = z + Math.sin(ang) * radius * 0.32;
        p.vx = Math.cos(ang) * radius * 1.45;
        p.vy = radius * 0.24;
        p.vz = Math.sin(ang) * radius * 1.45;
        p.baseRadius = radius * 0.34;
        p.maxLife = 0.92 + Math.random() * 0.22;
      }
    }
  };

  const update = (dt: number) => {
    elapsed += dt;
    mat.uniforms.uTime.value = elapsed;
    let dirty = false;

    for (let i = 0; i < BILLOW_COUNT; i++) {
      const p = puffs[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      const norm = p.age / p.maxLife;
      if (norm >= 1) {
        p.active = false;
        metas[i * 4] = 0;
        metas[i * 4 + 1] = 1;
        continue;
      }

      const damp = Math.exp(-2.1 * dt);
      p.vx *= damp;
      p.vy *= Math.exp(-1.5 * dt);
      p.vz *= damp;
      p.ox += p.vx * dt;
      p.oy += p.vy * dt;
      p.oz += p.vz * dt;

      // Rapid initial bloom then sustained rolling drift
      const pop = 1.0 - Math.pow(1.0 - Math.min(1, norm * 4.5), 3);
      const shrink = 1.0 - smoothstepJS(0.7, 1.0, norm) * 0.32;
      const r = p.baseRadius * pop * (0.95 + norm * 0.55) * shrink;

      offsets[i * 3] = p.ox;
      offsets[i * 3 + 1] = p.oy;
      offsets[i * 3 + 2] = p.oz;
      metas[i * 4] = r;
      metas[i * 4 + 1] = norm;
      metas[i * 4 + 2] = p.seed;
      metas[i * 4 + 3] = p.modeId;
    }

    if (dirty) {
      offsetAttr.needsUpdate = true;
      metaAttr.needsUpdate = true;
    }
  };

  const clear = () => {
    for (let i = 0; i < BILLOW_COUNT; i++) {
      puffs[i].active = false;
      metas[i * 4] = 0;
      metas[i * 4 + 1] = 1;
    }
    metaAttr.needsUpdate = true;
  };

  const dispose = () => {
    geo.dispose();
    baseSphere.dispose();
    mat.dispose();
  };

  return { mesh, trigger, update, clear, dispose };
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// -----------------------------------------------------------------------------
// World-Space Glowing 3D Spell-Cleave Slash Ribbons & Ground Arcane Sigils
// -----------------------------------------------------------------------------

export interface SpellCleaveArcSystem {
  group: THREE.Group;
  spawnArc: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    radius: number,
    colorHex: number,
  ) => void;
  spawnSigil: (x: number, y: number, z: number, radius: number, colorHex: number) => void;
  update: (dt: number) => void;
  clear: () => void;
  dispose: () => void;
}

const CLEAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLEAVE_FRAG = /* glsl */ `
  uniform float uAge;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    // Sweeping anime blade wave moving along u (0 -> 1)
    float head = smoothstep(0.0, 0.38, uAge);
    float tail = smoothstep(0.18, 0.96, uAge);
    float sweep = smoothstep(tail - 0.14, tail + 0.08, vUv.x) * (1.0 - smoothstep(head - 0.08, head + 0.12, vUv.x));
    float taperEnds = sin(vUv.x * 3.14159);

    // Sharp outer glowing cutting edge + wispy plasma trail behind
    float edgeDist = abs(vUv.y - 0.72);
    float hotEdge = exp(-edgeDist * edgeDist * 42.0);
    float bodyFlame = smoothstep(0.0, 0.65, vUv.y) * (1.0 - smoothstep(0.74, 1.0, vUv.y));
    float ripple = 0.75 + 0.25 * sin(vUv.x * 26.0 - uAge * 18.0);

    float intensity = (hotEdge * 1.45 + bodyFlame * 0.72 * ripple) * sweep * taperEnds;
    float fade = 1.0 - smoothstep(0.65, 1.0, uAge);
    float alpha = clamp(intensity * fade, 0.0, 1.0);
    if (alpha < 0.02) discard;

    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), clamp(hotEdge * 0.85, 0.0, 1.0));
    gl_FragColor = vec4(col * alpha * 1.65, alpha);
  }
`;

const SIGIL_FRAG = /* glsl */ `
  uniform float uAge;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x) + uAge * 1.4;
    float expand = smoothstep(0.0, 0.24, uAge);
    float ringOuter = exp(-pow((r - (0.74 + expand * 0.14)) * 18.0, 2.0));
    float ringInner = exp(-pow((r - (0.48 + expand * 0.08)) * 22.0, 2.0));

    // Geometric 8-point arcane rune ticks
    float star = pow(abs(cos(ang * 4.0)), 6.0) * smoothstep(0.2, 0.55, r) * (1.0 - smoothstep(0.75, 0.94, r));
    float ticks = smoothstep(0.62, 0.92, sin(ang * 16.0)) * smoothstep(0.55, 0.66, r) * (1.0 - smoothstep(0.72, 0.82, r));
    float flash = exp(-r * r * 4.8) * (1.0 - smoothstep(0.0, 0.35, uAge));

    float energy = ringOuter * 1.15 + ringInner * 0.85 + star * 0.55 + ticks * 0.55 + flash;
    float fade = smoothstep(0.0, 0.08, uAge) * (1.0 - smoothstep(0.45, 1.0, uAge));
    float alpha = clamp(energy * fade, 0.0, 1.0);
    if (alpha < 0.02) discard;

    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.92), clamp(energy * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col * alpha * 1.4, alpha);
  }
`;

function createArcRibbonGeometry(): THREE.BufferGeometry {
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const arcSpan = Math.PI * 0.86;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const angle = (u - 0.5) * arcSpan;
    const taper = Math.sin(u * Math.PI);
    const innerR = 0.58 + (1 - taper) * 0.28;
    const outerR = 1.08 + taper * 0.14;
    const curlY = Math.sin(u * Math.PI) * 0.16;

    const sx = Math.sin(angle);
    const cz = -Math.cos(angle);
    positions.push(sx * innerR, curlY - 0.06, cz * innerR);
    uvs.push(u, 0);
    positions.push(sx * outerR, curlY + 0.06, cz * outerR);
    uvs.push(u, 1);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createSpellCleaveArcSystem(): SpellCleaveArcSystem {
  const group = new THREE.Group();
  const arcGeo = createArcRibbonGeometry();
  const sigilGeo = new THREE.PlaneGeometry(2, 2);
  sigilGeo.rotateX(-Math.PI / 2);

  interface ArcSlot {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    active: boolean;
    age: number;
    maxLife: number;
    baseScale: number;
    spinSpeed: number;
  }

  const arcs: ArcSlot[] = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: CLEAVE_VERT,
      fragmentShader: CLEAVE_FRAG,
      uniforms: {
        uAge: { value: 1 },
        uColor: { value: new THREE.Color(0xfbbf24) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(arcGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 15;
    group.add(mesh);
    arcs.push({ mesh, mat, active: false, age: 1, maxLife: 0.42, baseScale: 1, spinSpeed: 1.6 });
  }

  const sigils: ArcSlot[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: CLEAVE_VERT,
      fragmentShader: SIGIL_FRAG,
      uniforms: {
        uAge: { value: 1 },
        uColor: { value: new THREE.Color(0xc084fc) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(sigilGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    group.add(mesh);
    sigils.push({ mesh, mat, active: false, age: 1, maxLife: 0.9, baseScale: 1, spinSpeed: 0 });
  }

  let arcCursor = 0;
  let sigilCursor = 0;

  const spawnArc = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    radius: number,
    colorHex: number,
  ) => {
    const slot = arcs[arcCursor];
    arcCursor = (arcCursor + 1) % arcs.length;
    slot.active = true;
    slot.age = 0;
    slot.maxLife = 0.44;
    slot.baseScale = radius;
    slot.spinSpeed = 1.4;
    slot.mat.uniforms.uColor.value.setHex(colorHex);
    slot.mat.uniforms.uAge.value = 0;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(pitch, yaw, roll, 'YXZ');
    slot.mesh.scale.setScalar(radius);
    slot.mesh.visible = true;
  };

  const spawnSigil = (x: number, y: number, z: number, radius: number, colorHex: number) => {
    const slot = sigils[sigilCursor];
    sigilCursor = (sigilCursor + 1) % sigils.length;
    slot.active = true;
    slot.age = 0;
    slot.maxLife = 0.95;
    slot.baseScale = radius;
    slot.mat.uniforms.uColor.value.setHex(colorHex);
    slot.mat.uniforms.uAge.value = 0;
    slot.mesh.position.set(x, Math.max(0.14, y), z);
    slot.mesh.scale.setScalar(radius);
    slot.mesh.visible = true;
  };

  const update = (dt: number) => {
    for (const s of arcs) {
      if (!s.active) continue;
      s.age += dt;
      const norm = s.age / s.maxLife;
      if (norm >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mat.uniforms.uAge.value = norm;
      s.mesh.scale.setScalar(s.baseScale * (0.94 + norm * 0.28));
      s.mesh.rotation.y += dt * s.spinSpeed * (1 - norm);
    }

    for (const s of sigils) {
      if (!s.active) continue;
      s.age += dt;
      const norm = s.age / s.maxLife;
      if (norm >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mat.uniforms.uAge.value = norm;
      s.mesh.scale.setScalar(s.baseScale * (0.85 + norm * 0.35));
    }
  };

  const clear = () => {
    for (const s of arcs) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const s of sigils) {
      s.active = false;
      s.mesh.visible = false;
    }
  };

  const dispose = () => {
    arcGeo.dispose();
    sigilGeo.dispose();
    for (const s of arcs) s.mat.dispose();
    for (const s of sigils) s.mat.dispose();
  };

  return { group, spawnArc, spawnSigil, update, clear, dispose };
}

// -----------------------------------------------------------------------------
// Single-Draw-Call Interactive GPU Swaying Wind Grass Field
// -----------------------------------------------------------------------------

export interface WindGrassField {
  mesh: THREE.Mesh;
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    pushRadius: number,
    shockOrigin: THREE.Vector3,
    shockRadius: number,
    shockStrength: number,
  ) => void;
  dispose: () => void;
}

const GRASS_BLADE_COUNT = 4000;

const GRASS_VERT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPushPos;
  uniform float uPushRadius;
  uniform vec3 uShockOrigin;
  uniform float uShockRadius;
  uniform float uShockStrength;

  attribute vec3 aRoot;
  attribute vec4 aSpec; // x=height, y=width, z=yaw, w=colorVar

  varying float vHeightT;
  varying float vColorVar;
  varying float vFogDist;
  varying float vGust;

  void main() {
    float h = aSpec.x;
    float w = aSpec.y;
    float yaw = aSpec.z;
    vHeightT = uv.y;
    vColorVar = aSpec.w;

    float t = uv.y;
    float bendFactor = t * t;

    // Blade natural curve + yaw orientation
    float c = cos(yaw);
    float s = sin(yaw);
    float lx = position.x * w;
    float ly = position.y * h;
    float lz = bendFactor * h * 0.22;

    vec3 localOffset = vec3(lx * c - lz * s, ly, lx * s + lz * c);

    // Rolling stylized wind gust across the arena
    float windPhase = aRoot.x * 0.085 + aRoot.z * 0.065 - uTime * 2.15;
    float gust = sin(windPhase) * 0.55 + sin(windPhase * 2.1 + aRoot.z * 0.14) * 0.28 + 0.28;
    vGust = clamp(gust, 0.0, 1.0);

    vec2 windVec = vec2(0.84, 0.54) * (gust * 0.42 * h * bendFactor);

    // Interactive parting away from Kael / 14m Ashen Colossus
    vec2 toBlade = aRoot.xz - uPushPos.xz;
    float pDist = length(toBlade);
    float heightClose = 1.0 - smoothstep(1.5, 6.5, abs(uPushPos.y));
    float pushAmt = (1.0 - smoothstep(0.4, uPushRadius, pDist)) * heightClose;
    vec2 pushDir = pDist > 0.01 ? (toBlade / pDist) : vec2(1.0, 0.0);
    vec2 pushVec = pushDir * (pushAmt * 0.85 * h * bendFactor);

    // Expanding shockwave ripple from Colossus slams & Crimson Arc
    vec2 fromShock = aRoot.xz - uShockOrigin.xz;
    float sDist = length(fromShock);
    float ringBand = exp(-pow((sDist - uShockRadius) * 0.26, 2.0)) * uShockStrength;
    vec2 shockDir = sDist > 0.01 ? (fromShock / sDist) : vec2(0.0, 1.0);
    vec2 shockVec = shockDir * (ringBand * 1.15 * h * bendFactor);

    vec3 worldPos = aRoot + localOffset;
    worldPos.x += windVec.x + pushVec.x + shockVec.x;
    worldPos.z += windVec.y + pushVec.y + shockVec.y;
    worldPos.y -= (pushAmt * 0.28 + ringBand * 0.35) * h * bendFactor;

    vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
    vFogDist = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GRASS_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uTipColor;
  uniform vec3 uSunTipColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying float vHeightT;
  varying float vColorVar;
  varying float vFogDist;
  varying float vGust;

  void main() {
    // Crisp 2-step anime cel blade shading (rich shaded base -> sharp luminous sunlit tip)
    float celBand = smoothstep(0.32, 0.44, vHeightT);
    float highlightBand = smoothstep(0.72, 0.82, vHeightT + vGust * 0.22);
    vec3 midTip = mix(uTipColor, uSunTipColor, vColorVar * 0.65);
    vec3 col = mix(uBaseColor, midTip, celBand);
    col = mix(col, uSunTipColor * 1.18, highlightBand * 0.52);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDist * vFogDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createBladeGeometry(): THREE.BufferGeometry {
  // 3-segment tapered blade (7 verts, 5 triangles)
  const positions = new Float32Array([
    -0.5, 0.0, 0,
     0.5, 0.0, 0,
    -0.42, 0.36, 0,
     0.42, 0.36, 0,
    -0.25, 0.72, 0,
     0.25, 0.72, 0,
     0.0, 1.0, 0,
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    0, 0.36,
    1, 0.36,
    0, 0.72,
    1, 0.72,
    0.5, 1.0,
  ]);
  const indices = [
    0, 1, 2,
    1, 3, 2,
    2, 3, 4,
    3, 5, 4,
    4, 5, 6,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWindGrassField(
  arenaRadius: number,
  isForest: boolean,
  colliders: AABB[],
  preset: ChapterConfig['skyPreset'],
  meadowAnchors: Array<[number, number]> = [],
): WindGrassField {
  const baseBlade = createBladeGeometry();
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseBlade.index;
  geo.attributes.position = baseBlade.attributes.position;
  geo.attributes.uv = baseBlade.attributes.uv;
  geo.instanceCount = GRASS_BLADE_COUNT;

  const roots = new Float32Array(GRASS_BLADE_COUNT * 3);
  const specs = new Float32Array(GRASS_BLADE_COUNT * 4);
  const rand = seededRand(isForest ? 77123 : 42019);

  const insideAnyBuilding = (x: number, z: number): boolean => {
    const pad = 1.45;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  };

  let placed = 0;
  let guard = 0;
  while (placed < GRASS_BLADE_COUNT && guard < GRASS_BLADE_COUNT * 10) {
    guard++;
    let x = 0;
    let z = 0;

    if (isForest) {
      // Rich carpet across Blackwood clearing & giant pine roots
      const r = Math.sqrt(rand()) * (arenaRadius - 3);
      const a = rand() * Math.PI * 2;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    } else {
      // Cluster grass densely around courtyard tree planter beds & outer citadel meadow verges
      const zoneRoll = rand();
      if (meadowAnchors.length > 0 && zoneRoll < 0.56) {
        const anchor = meadowAnchors[Math.floor(rand() * meadowAnchors.length)];
        const ang = rand() * Math.PI * 2;
        const rad = 0.75 + Math.sqrt(rand()) * 4.2;
        x = anchor[0] + Math.cos(ang) * rad;
        z = anchor[1] + Math.sin(ang) * rad;
      } else {
        // Lush perimeter meadow lawn hugging the outer citadel walls
        const r = arenaRadius - 21 + rand() * 16.5;
        const a = rand() * Math.PI * 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
    }

    if (Math.hypot(x, z) > arenaRadius - 4.2) continue;
    if (insideAnyBuilding(x, z)) continue;

    // Clump 5-6 slender blades together for dense painterly tufts
    const tuftCount = Math.min(GRASS_BLADE_COUNT - placed, 5 + (rand() > 0.5 ? 1 : 0));
    for (let k = 0; k < tuftCount; k++) {
      const bx = x + (rand() - 0.5) * 0.65;
      const bz = z + (rand() - 0.5) * 0.65;
      const i3 = placed * 3;
      const i4 = placed * 4;
      roots[i3] = bx;
      roots[i3 + 1] = 0.01;
      roots[i3 + 2] = bz;
      specs[i4] = (isForest ? 0.56 : 0.36) + rand() * 0.44; // graceful blade height
      specs[i4 + 1] = 0.052 + rand() * 0.038; // slender painterly width
      specs[i4 + 2] = rand() * Math.PI * 2; // yaw
      specs[i4 + 3] = rand(); // colorVar
      placed++;
    }
  }

  geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(roots, 3));
  geo.setAttribute('aSpec', new THREE.InstancedBufferAttribute(specs, 4));

  // Vibrant 2D Anime cel grass palette synchronized with Anime Sky Dome horizon hues
  let baseHex = 0x1d4d3e;
  let tipHex = 0x56a84c;
  let sunTipHex = 0xeaf573;
  let fogHex = 0xc8c2e0;
  let fogDensity = 0.0028;

  if (preset === 'ashfall_dusk') {
    baseHex = 0x2c383d;
    tipHex = 0x859c46;
    sunTipHex = 0xffca6b;
    fogHex = 0xd99b8c;
    fogDensity = 0.0032;
  } else if (preset === 'blackwood_mist') {
    baseHex = 0x15363b;
    tipHex = 0x3b8c74;
    sunTipHex = 0x9ef0c8;
    fogHex = 0x7aaeb0;
    fogDensity = 0.0046;
  } else if (preset === 'eclipse_citadel') {
    baseHex = 0x382238;
    tipHex = 0xa85d46;
    sunTipHex = 0xffb85c;
    fogHex = 0xc46968;
    fogDensity = 0.0033;
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: GRASS_VERT,
    fragmentShader: GRASS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPushPos: { value: new THREE.Vector3(0, 0, 26) },
      uPushRadius: { value: 3.4 },
      uShockOrigin: { value: new THREE.Vector3(0, -100, 0) },
      uShockRadius: { value: 0 },
      uShockStrength: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uTipColor: { value: new THREE.Color(tipHex) },
      uSunTipColor: { value: new THREE.Color(sunTipHex) },
      uFogColor: { value: new THREE.Color(fogHex) },
      uFogDensity: { value: fogDensity },
    },
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    pushRadius: number,
    shockOrigin: THREE.Vector3,
    shockRadius: number,
    shockStrength: number,
  ) => {
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uPushPos.value.copy(playerPos);
    mat.uniforms.uPushRadius.value = pushRadius;
    mat.uniforms.uShockOrigin.value.copy(shockOrigin);
    mat.uniforms.uShockRadius.value = shockRadius;
    mat.uniforms.uShockStrength.value = shockStrength;
  };

  const dispose = () => {
    geo.dispose();
    baseBlade.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

// -----------------------------------------------------------------------------
// Painterly Volumetric Drifting Sky Clouds (Single Draw Call)
// -----------------------------------------------------------------------------

export interface CloudBillowLayer {
  mesh: THREE.Mesh;
  update: (dt: number) => void;
  dispose: () => void;
}

const CLOUD_PUFF_COUNT = 72;

const CLOUD_VERT = /* glsl */ `
  uniform float uTime;

  attribute vec3 aPos;
  attribute vec3 aScale;
  attribute float aPhase;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying float vHeight;

  void main() {
    float drift = sin(uTime * 0.06 + aPhase) * 9.0;
    float bob = cos(uTime * 0.2 + aPhase * 1.6) * 0.85;
    float puff = 1.0 + 0.14 * sin(position.x * 2.8 + aPhase) * cos(position.z * 2.6 - aPhase);

    vec3 local = position * puff * aScale;
    vNormalW = normalize(normal);
    vHeight = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 worldPos = aPos + vec3(drift, bob, drift * 0.35) + local;
    vViewDirW = normalize(cameraPosition - worldPos);
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform vec3 uLitColor;
  uniform vec3 uShadowColor;
  uniform vec3 uRimColor;
  uniform vec3 uSunDir;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying float vHeight;

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewDirW);
    float ndl = dot(n, normalize(uSunDir)) * 0.5 + 0.5;
    float shade = ndl * 0.46 + vHeight * 0.62;
    // Rich Makoto Shinkai / Studio Ghibli 2-tone volumetric cumulus (bright white top, periwinkle underside)
    float celMid = smoothstep(0.38, 0.48, shade);
    float celTop = smoothstep(0.66, 0.76, shade);
    vec3 midCol = mix(uShadowColor, uLitColor, 0.48);
    vec3 col = mix(uShadowColor, midCol, celMid);
    col = mix(col, uLitColor, celTop);

    // Graphic bright silver-gold anime rim along cloud crowns
    float ndv = abs(dot(n, v));
    float rim = smoothstep(0.42, 0.7, 1.0 - ndv) * smoothstep(0.32, 0.65, vHeight);
    col += uRimColor * rim * 0.48;

    // Crisp illustrated cloud silhouette cutoff (clean 2D painted edge)
    float alpha = smoothstep(0.16, 0.34, ndv) * 0.94;
    if (alpha < 0.05) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPainterlyClouds(preset: ChapterConfig['skyPreset']): CloudBillowLayer {
  const baseSphere = new THREE.IcosahedronGeometry(1, 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseSphere.index;
  geo.attributes.position = baseSphere.attributes.position;
  geo.attributes.normal = baseSphere.attributes.normal;
  geo.instanceCount = CLOUD_PUFF_COUNT;

  const positions = new Float32Array(CLOUD_PUFF_COUNT * 3);
  const scales = new Float32Array(CLOUD_PUFF_COUNT * 3);
  const phases = new Float32Array(CLOUD_PUFF_COUNT);
  const rand = seededRand(99041);

  // 18 broad multi-puff cumulus banks (4 overlapping puffs per cloud = 72 instances)
  for (let c = 0; c < 18; c++) {
    const angle = (c / 18) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const dist = 150 + rand() * 140;
    const cx = Math.cos(angle) * dist;
    const cy = 92 + rand() * 44;
    const cz = Math.sin(angle) * dist;
    const phase = rand() * Math.PI * 2;
    const baseW = 24 + rand() * 16;

    const offsets: Array<[number, number, number, number]> = [
      [0, 0.18, 0, 1.0],
      [-0.68, -0.06, 0.14, 0.78],
      [0.68, -0.04, -0.12, 0.82],
      [0.12, -0.1, 0.52, 0.68],
    ];
    for (let k = 0; k < 4; k++) {
      const idx = c * 4 + k;
      const [ox, oy, oz, sub] = offsets[k];
      positions[idx * 3] = cx + ox * baseW;
      positions[idx * 3 + 1] = cy + oy * baseW * 0.55;
      positions[idx * 3 + 2] = cz + oz * baseW * 0.6;

      scales[idx * 3] = baseW * sub;
      scales[idx * 3 + 1] = baseW * sub * 0.34;
      scales[idx * 3 + 2] = baseW * sub * 0.58;
      phases[idx] = phase + k * 0.22;
    }
  }

  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 3));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

  let litHex = 0xffffff;
  let shadowHex = 0xb2c5ea; // soft periwinkle underside
  let rimHex = 0xfff0c8;
  if (preset === 'ashfall_dusk') {
    litHex = 0xfff6eb;
    shadowHex = 0xc29ec4; // soft lavender-dusk underside
    rimHex = 0xffcfa3;
  } else if (preset === 'blackwood_mist') {
    litHex = 0xf2f8fc;
    shadowHex = 0x99b3cc;
    rimHex = 0xdbeafe;
  } else if (preset === 'eclipse_citadel') {
    litHex = 0xfff2e4;
    shadowHex = 0xb886a4;
    rimHex = 0xffbc94;
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uLitColor: { value: new THREE.Color(litHex) },
      uShadowColor: { value: new THREE.Color(shadowHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.65, -0.55).normalize() },
    },
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const update = (dt: number) => {
    mat.uniforms.uTime.value += dt;
  };

  const dispose = () => {
    geo.dispose();
    baseSphere.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

// -----------------------------------------------------------------------------
// Hand-Painted 2D Anime Illustrated Sky Dome (Stepped Sky + Eclipse Sun + God-Rays)
// -----------------------------------------------------------------------------

export interface AnimeSkyDome {
  mesh: THREE.Mesh;
  sunDir: THREE.Vector3;
  setLightningFlash: (intensity: number, colorHex?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const ANIME_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ANIME_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uIsEclipse;
  uniform float uLightningFlash;
  uniform vec3 uLightningColor;

  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.15, 1.0);

    // Rich painted anime sky gradient with subtle painterly color-band lifts
    float t1 = smoothstep(-0.04, 0.24, h);
    float t2 = smoothstep(0.22, 0.72, h);
    vec3 skyCol = mix(uHorizon, uMidSky, t1);
    skyCol = mix(skyCol, uZenith, t2);

    // Crisp illustrated anime horizon glow band (gentle warmth, zero white glare)
    float horizonGlow = exp(-pow(abs(h - 0.02) * 7.5, 2.0));
    skyCol += uSunColor * horizonGlow * 0.11;

    // Stylized 2D Anime Sun / Shattered Eclipse Disc + Concentric Halo Rings
    vec3 sDir = normalize(uSunDir);
    float sunCos = dot(dir, sDir);
    float sunAngle = acos(clamp(sunCos, -1.0, 1.0));

    // Delicate cel-shaded god-rays radiating from sun
    vec3 upRef = vec3(0.0, 1.0, 0.0);
    vec3 sRight = normalize(cross(upRef, sDir));
    vec3 sUp = cross(sDir, sRight);
    float rayAng = atan(dot(dir, sUp), dot(dir, sRight));
    float rays = smoothstep(0.35, 0.78, sin(rayAng * 10.0 + uTime * 0.14) * 0.5 + 0.5);
    float rayReach = smoothstep(0.95, 0.12, sunAngle) * smoothstep(-0.02, 0.14, h);
    skyCol += uSunColor * rays * rayReach * 0.055;

    // Outer graphic sun halo + crisp anime ring
    float halo = exp(-sunAngle * 4.5) * 0.22;
    float haloRing = exp(-pow((sunAngle - 0.135) * 65.0, 2.0)) * 0.22;
    skyCol += uSunColor * (halo + haloRing);
    skyCol = min(skyCol, vec3(0.92, 0.93, 0.96));

    // Razor-sharp 2D sun disc
    float disc = 1.0 - smoothstep(0.048, 0.054, sunAngle);
    if (uIsEclipse > 0.5) {
      // Iconic Crimson Eclipse: blazing golden-crimson corona ring around dark obsidian core!
      float core = 1.0 - smoothstep(0.034, 0.04, sunAngle);
      vec3 eclipseCol = mix(vec3(0.96, 0.85, 0.55), vec3(0.11, 0.05, 0.14), core);
      skyCol = mix(skyCol, eclipseCol, disc);
    } else {
      skyCol = mix(skyCol, vec3(0.98, 0.94, 0.82), disc);
    }

    // Crisp pinpoint starlight glints ONLY on twilight/eclipse skies (never blocky white squares in daylight)
    if (h > 0.28 && (uIsEclipse > 0.5 || uZenith.b < 0.48)) {
      vec2 stUv = dir.xz / max(0.25, dir.y) * 46.0;
      vec2 grid = floor(stUv);
      vec2 cell = fract(stUv) - 0.5;
      float starRand = hash21(grid);
      if (starRand > 0.978) {
        float d = length(cell);
        float pinpoint = smoothstep(0.18, 0.02, d);
        float twinkle = 0.55 + 0.45 * sin(uTime * 3.0 + starRand * 100.0);
        skyCol += vec3(1.0, 0.96, 0.88) * pinpoint * twinkle * smoothstep(0.28, 0.62, h) * 0.85;
      }
    }

    // MAPPA Lightning Impact Sky Flash (dramatic electric upper-sky surge)
    if (uLightningFlash > 0.005) {
      float upperBand = smoothstep(-0.05, 0.55, h);
      skyCol = mix(skyCol, uLightningColor, clamp(uLightningFlash * (0.35 + upperBand * 0.45), 0.0, 0.82));
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export function createAnimeSkyDome(preset: ChapterConfig['skyPreset']): AnimeSkyDome {
  let elevation = 21;
  let azimuth = 148;
  let zenithHex = 0x2b74d6;
  let midHex = 0x72c2fa;
  let horizonHex = 0xffe6c2;
  let sunHex = 0xfff0b4;
  let isEclipse = 0;

  if (preset === 'ashfall_dusk') {
    elevation = 14;
    azimuth = 156;
    zenithHex = 0x231b52;
    midHex = 0x873c73;
    horizonHex = 0xffa670;
    sunHex = 0xffcf7d;
  } else if (preset === 'blackwood_mist') {
    elevation = 16;
    azimuth = 132;
    zenithHex = 0x132b42;
    midHex = 0x3b7687;
    horizonHex = 0x9ce0cf;
    sunHex = 0xdffcf5;
  } else if (preset === 'eclipse_citadel') {
    elevation = 12;
    azimuth = 172;
    zenithHex = 0x1b123b;
    midHex = 0x8f2952;
    horizonHex = 0xff9457;
    sunHex = 0xffb85c;
    isEclipse = 1;
  }

  const sunDir = new THREE.Vector3();
  const phi = THREE.MathUtils.degToRad(90 - elevation);
  const theta = THREE.MathUtils.degToRad(azimuth);
  sunDir.setFromSphericalCoords(1, phi, theta);

  const geo = new THREE.SphereGeometry(520, 32, 20);
  const mat = new THREE.ShaderMaterial({
    vertexShader: ANIME_SKY_VERT,
    fragmentShader: ANIME_SKY_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(zenithHex) },
      uMidSky: { value: new THREE.Color(midHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uSunColor: { value: new THREE.Color(sunHex) },
      uSunDir: { value: sunDir.clone() },
      uIsEclipse: { value: isEclipse },
      uLightningFlash: { value: 0 },
      uLightningColor: { value: new THREE.Color(0xfef08a) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const setLightningFlash = (intensity: number, colorHex?: number) => {
    mat.uniforms.uLightningFlash.value = Math.max(0, Math.min(1, intensity));
    if (colorHex !== undefined) {
      mat.uniforms.uLightningColor.value.setHex(colorHex);
    }
  };

  const update = (dt: number) => {
    mat.uniforms.uTime.value += dt;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
  };

  return { mesh, sunDir, setLightningFlash, update, dispose };
}

// -----------------------------------------------------------------------------
// MAPPA-Style Cel-Shaded 3D Jagged Anime Lightning System (Ink + Band + Core)
// -----------------------------------------------------------------------------

export interface CelLightningSystem {
  group: THREE.Group;
  strike: (
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness?: number,
    branches?: number,
    duration?: number,
  ) => void;
  strikeSkyPillar: (x: number, z: number, colorHex: number, height?: number) => void;
  update: (dt: number, cameraPos: THREE.Vector3) => void;
  clear: () => void;
  dispose: () => void;
}

const BOLT_SEGMENTS = 12;
const BOLT_POOL_SIZE = 16;

const CEL_BOLT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CEL_BOLT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAge;
  varying vec2 vUv;

  void main() {
    // Hard-edged 2D MAPPA cel-shaded lightning cross-section:
    // Outermost bold ink outline -> vibrant electric cel band -> blinding white-gold core!
    float d = abs(vUv.y * 2.0 - 1.0);
    float fade = 1.0 - smoothstep(0.62, 1.0, uAge);
    float flicker = step(0.12, fract(sin(floor(uAge * 24.0) * 43.17) * 91.3));
    float widthScale = mix(1.0, 0.28, smoothstep(0.45, 1.0, uAge));
    float nd = d / max(0.08, widthScale);
    if (nd > 1.0) discard;

    // Crisp 3-band anime graphic shading (zero blurry falloff)
    vec3 inkCol = vec3(0.05, 0.03, 0.10);
    vec3 coreCol = vec3(1.0, 0.99, 0.92);
    vec3 col = inkCol;
    if (nd < 0.78) {
      col = uColor * 1.45;
    }
    if (nd < 0.42) {
      col = mix(uColor * 1.5, coreCol, 0.9);
    }

    float alpha = fade * (0.72 + flicker * 0.28);
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createCelLightningSystem(): CelLightningSystem {
  const group = new THREE.Group();

  interface BoltSlot {
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    posAttr: THREE.BufferAttribute;
    mat: THREE.ShaderMaterial;
    active: boolean;
    age: number;
    maxLife: number;
    thickness: number;
    lastStep: number;
    start: THREE.Vector3;
    end: THREE.Vector3;
    spine: THREE.Vector3[];
    jitterScale: number;
  }

  const slots: BoltSlot[] = [];
  const vertCount = (BOLT_SEGMENTS + 1) * 2;
  const baseIndices: number[] = [];
  const baseUvs = new Float32Array(vertCount * 2);
  for (let i = 0; i <= BOLT_SEGMENTS; i++) {
    const u = i / BOLT_SEGMENTS;
    baseUvs[i * 4] = u;
    baseUvs[i * 4 + 1] = 0;
    baseUvs[i * 4 + 2] = u;
    baseUvs[i * 4 + 3] = 1;
    if (i < BOLT_SEGMENTS) {
      const a = i * 2;
      baseIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  for (let i = 0; i < BOLT_POOL_SIZE; i++) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(baseUvs, 2));
    geo.setIndex(baseIndices);

    const mat = new THREE.ShaderMaterial({
      vertexShader: CEL_BOLT_VERT,
      fragmentShader: CEL_BOLT_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(0xfef08a) },
        uAge: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 16;
    group.add(mesh);

    const spine: THREE.Vector3[] = [];
    for (let s = 0; s <= BOLT_SEGMENTS; s++) spine.push(new THREE.Vector3());

    slots.push({
      mesh,
      geo,
      posAttr,
      mat,
      active: false,
      age: 1,
      maxLife: 0.36,
      thickness: 0.65,
      lastStep: -1,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      spine,
      jitterScale: 1.5,
    });
  }

  let cursor = 0;
  const _dir = new THREE.Vector3();
  const _sideA = new THREE.Vector3();
  const _sideB = new THREE.Vector3();
  const _toCam = new THREE.Vector3();
  const _billboardSide = new THREE.Vector3();

  const regenerateSpine = (slot: BoltSlot) => {
    _dir.subVectors(slot.end, slot.start);
    const len = Math.max(0.5, _dir.length());
    _dir.divideScalar(len);
    const upRef = Math.abs(_dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    _sideA.crossVectors(_dir, upRef).normalize();
    _sideB.crossVectors(_dir, _sideA).normalize();

    for (let i = 0; i <= BOLT_SEGMENTS; i++) {
      const t = i / BOLT_SEGMENTS;
      const p = slot.spine[i];
      p.lerpVectors(slot.start, slot.end, t);
      if (i > 0 && i < BOLT_SEGMENTS) {
        const env = Math.sin(t * Math.PI);
        // Sharp angular anime zig-zag kinks
        const zig = (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.75);
        const zag = (Math.random() - 0.5) * 1.4;
        const amp = slot.jitterScale * env;
        p.addScaledVector(_sideA, zig * amp);
        p.addScaledVector(_sideB, zag * amp);
      }
    }
  };

  const rebuildRibbon = (slot: BoltSlot, cameraPos: THREE.Vector3) => {
    const arr = slot.posAttr.array as Float32Array;
    for (let i = 0; i <= BOLT_SEGMENTS; i++) {
      const curr = slot.spine[i];
      const next = slot.spine[Math.min(BOLT_SEGMENTS, i + 1)];
      const prev = slot.spine[Math.max(0, i - 1)];
      _dir.subVectors(next, prev).normalize();
      _toCam.subVectors(cameraPos, curr).normalize();
      _billboardSide.crossVectors(_dir, _toCam);
      if (_billboardSide.lengthSq() < 0.0001) {
        _billboardSide.set(1, 0, 0);
      } else {
        _billboardSide.normalize();
      }
      const t = i / BOLT_SEGMENTS;
      const taper = 0.25 + 0.75 * Math.sin(Math.min(1, t * 0.92 + 0.08) * Math.PI);
      const halfW = slot.thickness * taper * 0.5;
      const idx = i * 6;
      arr[idx] = curr.x - _billboardSide.x * halfW;
      arr[idx + 1] = curr.y - _billboardSide.y * halfW;
      arr[idx + 2] = curr.z - _billboardSide.z * halfW;
      arr[idx + 3] = curr.x + _billboardSide.x * halfW;
      arr[idx + 4] = curr.y + _billboardSide.y * halfW;
      arr[idx + 5] = curr.z + _billboardSide.z * halfW;
    }
    slot.posAttr.needsUpdate = true;
  };

  const spawnSingle = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness: number,
    duration: number,
    jitterScale: number,
  ) => {
    const slot = slots[cursor];
    cursor = (cursor + 1) % BOLT_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.maxLife = duration;
    slot.thickness = thickness;
    slot.jitterScale = jitterScale;
    slot.lastStep = -1;
    slot.start.copy(start);
    slot.end.copy(end);
    slot.mat.uniforms.uColor.value.setHex(colorHex);
    slot.mat.uniforms.uAge.value = 0;
    regenerateSpine(slot);
    slot.mesh.visible = true;
  };

  const strike = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness = 0.75,
    branches = 2,
    duration = 0.34,
  ) => {
    const dist = start.distanceTo(end);
    const jitter = Math.min(4.2, Math.max(0.55, dist * 0.14));
    spawnSingle(start, end, colorHex, thickness, duration, jitter);

    for (let b = 0; b < branches; b++) {
      const t = 0.24 + (b / Math.max(1, branches)) * 0.45 + Math.random() * 0.1;
      const bStart = new THREE.Vector3().lerpVectors(start, end, t);
      const bLen = dist * (0.28 + Math.random() * 0.25);
      const bEnd = bStart.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * bLen * 1.4,
          -bLen * (0.35 + Math.random() * 0.5),
          (Math.random() - 0.5) * bLen * 1.4,
        ),
      );
      bEnd.y = Math.max(0.2, bEnd.y);
      spawnSingle(bStart, bEnd, colorHex, thickness * 0.58, duration * 0.85, jitter * 0.72);
    }
  };

  const strikeSkyPillar = (x: number, z: number, colorHex: number, height = 78) => {
    const top = new THREE.Vector3(x + (Math.random() - 0.5) * 8, height, z + (Math.random() - 0.5) * 8);
    const bottom = new THREE.Vector3(x, 0.25, z);
    // Double core pillar + 4 dramatic jagged anime forks
    strike(top, bottom, colorHex, 2.35, 4, 0.52);
    strike(
      top.clone().add(new THREE.Vector3(2.2, 0, -2.0)),
      bottom.clone().add(new THREE.Vector3(0.6, 0, 0.4)),
      0xffffff,
      1.15,
      1,
      0.42,
    );
  };

  const update = (dt: number, cameraPos: THREE.Vector3) => {
    for (let i = 0; i < BOLT_POOL_SIZE; i++) {
      const slot = slots[i];
      if (!slot.active) continue;
      slot.age += dt;
      const norm = slot.age / slot.maxLife;
      if (norm >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      slot.mat.uniforms.uAge.value = norm;
      // Stepped 15fps sakuga lightning re-jitter for crisp hand-animated feel
      const step = Math.floor(slot.age * 15);
      if (step !== slot.lastStep) {
        slot.lastStep = step;
        regenerateSpine(slot);
      }
      rebuildRibbon(slot, cameraPos);
    }
  };

  const clear = () => {
    for (const s of slots) {
      s.active = false;
      s.mesh.visible = false;
    }
  };

  const dispose = () => {
    for (const s of slots) {
      s.geo.dispose();
      s.mat.dispose();
    }
  };

  return { group, strike, strikeSkyPillar, update, clear, dispose };
}

// -----------------------------------------------------------------------------
// Playful 2D Ghibli / Breath-of-the-Wild Swirling Wind Stream Ribbons
// -----------------------------------------------------------------------------

export interface WindRibbonSystem {
  group: THREE.Group;
  update: (dt: number) => void;
  dispose: () => void;
}

const WIND_RIBBON_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.y += sin(uv.x * 9.0 - uTime * 3.2) * 0.45;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const WIND_RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    // Traveling crisp cel-shaded anime wind streak along curved ribbon
    float flow = fract(vUv.x - uTime * uSpeed + uOffset);
    float head = smoothstep(0.18, 0.36, flow) * (1.0 - smoothstep(0.68, 0.86, flow));
    float across = 1.0 - smoothstep(0.25, 0.92, abs(vUv.y * 2.0 - 1.0));
    float ends = sin(vUv.x * 3.14159);
    float alpha = smoothstep(0.28, 0.52, head * across) * ends * 0.52;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createWindRibbonSystem(
  arenaRadius: number,
  preset: ChapterConfig['skyPreset'],
): WindRibbonSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const mats: THREE.ShaderMaterial[] = [];
  const rand = seededRand(29417);

  const ribbonColor =
    preset === 'ashfall_dusk'
      ? 0xffe0b8
      : preset === 'blackwood_mist'
        ? 0xa7f3d0
        : preset === 'eclipse_citadel'
          ? 0xfecdd3
          : 0xf0f9ff;

  const RIBBON_COUNT = 16;
  const segs = 22;

  for (let r = 0; r < RIBBON_COUNT; r++) {
    const angle = (r / RIBBON_COUNT) * Math.PI * 2 + rand() * 0.4;
    const rad = 14 + rand() * (arenaRadius * 0.62);
    const yBase = 4.5 + rand() * 24;
    const arcSpan = 0.55 + rand() * 0.55;
    const width = 0.32 + rand() * 0.24;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = angle + u * arcSpan;
      const curlR = rad + Math.sin(u * Math.PI * 2) * 3.8;
      const cx = Math.cos(a) * curlR;
      const cz = Math.sin(a) * curlR;
      const cy = yBase + Math.sin(u * Math.PI * 2.5) * 1.9;

      positions.push(cx, cy - width * 0.5, cz);
      uvs.push(u, 0);
      positions.push(cx, cy + width * 0.5, cz);
      uvs.push(u, 1);

      if (i < segs) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    disposables.push(geo);

    const mat = new THREE.ShaderMaterial({
      vertexShader: WIND_RIBBON_VERT,
      fragmentShader: WIND_RIBBON_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: 0.22 + rand() * 0.2 },
        uOffset: { value: rand() },
        uColor: { value: new THREE.Color(ribbonColor) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(mat);
    mats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    group.add(mesh);
  }

  const update = (dt: number) => {
    for (let i = 0; i < mats.length; i++) {
      mats[i].uniforms.uTime.value += dt;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, update, dispose };
}

// -----------------------------------------------------------------------------
// Alive Playful Sky Bird Flock (Instanced 2D Anime Inked Swallows)
// -----------------------------------------------------------------------------

export interface SkyBirdFlock {
  mesh: THREE.Mesh;
  update: (dt: number) => void;
  dispose: () => void;
}

const BIRD_COUNT = 26;

const BIRD_VERT = /* glsl */ `
  uniform float uTime;
  attribute vec4 aOrbit; // x=radius, y=height, z=angularSpeed, w=phase
  attribute float aScale;

  void main() {
    float rad = aOrbit.x;
    float baseH = aOrbit.y;
    float spd = aOrbit.z;
    float ph = aOrbit.w;

    float ang = ph + uTime * spd;
    float bob = sin(uTime * 1.8 + ph * 3.0) * 1.4;
    vec3 center = vec3(cos(ang) * rad, baseH + bob, sin(ang) * rad);

    // Forward tangent direction along circular flight path
    vec3 fwd = normalize(vec3(-sin(ang), 0.0, cos(ang)));
    vec3 right = vec3(cos(ang), 0.0, sin(ang));
    vec3 up = vec3(0.0, 1.0, 0.0);

    // Expressive flapping wing displacement
    vec3 p = position * aScale;
    float flap = sin(uTime * 9.5 + ph * 7.0) * abs(position.x) * aScale * 0.55;
    p.y += flap;

    vec3 worldPos = center + right * p.x + up * p.y + fwd * p.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BIRD_FRAG = /* glsl */ `
  void main() {
    gl_FragColor = vec4(0.11, 0.09, 0.18, 1.0);
  }
`;

export function createSkyBirdFlock(arenaRadius: number): SkyBirdFlock {
  // Crisp stylized anime swallow V-wing geometry (6 verts, 4 triangles)
  const positions = new Float32Array([
    0.0, 0.0, 0.55,    // 0: beak/nose
    0.0, 0.02, -0.45,  // 1: tail
    -0.55, 0.05, 0.1,  // 2: left inner wing
    -1.25, 0.14, -0.18,// 3: left wingtip
    0.55, 0.05, 0.1,   // 4: right inner wing
    1.25, 0.14, -0.18, // 5: right wingtip
  ]);
  const indices = [0, 2, 1, 2, 3, 1, 0, 1, 4, 4, 1, 5];

  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  baseGeo.setIndex(indices);

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.instanceCount = BIRD_COUNT;

  const orbits = new Float32Array(BIRD_COUNT * 4);
  const scales = new Float32Array(BIRD_COUNT);
  const rand = seededRand(61209);

  for (let i = 0; i < BIRD_COUNT; i++) {
    orbits[i * 4] = 16 + rand() * Math.min(72, arenaRadius * 0.65);
    orbits[i * 4 + 1] = 24 + rand() * 34;
    orbits[i * 4 + 2] = (rand() > 0.5 ? 1 : -1) * (0.14 + rand() * 0.16);
    orbits[i * 4 + 3] = rand() * Math.PI * 2;
    scales[i] = 0.68 + rand() * 0.55;
  }

  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbits, 4));
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: BIRD_VERT,
    fragmentShader: BIRD_FRAG,
    uniforms: {
      uTime: { value: 0 },
    },
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const update = (dt: number) => {
    mat.uniforms.uTime.value += dt;
  };

  const dispose = () => {
    geo.dispose();
    baseGeo.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

// -----------------------------------------------------------------------------
// Interactive Tumbling Cherry-Blossom Petal Field (Swirls around high-speed player)
// -----------------------------------------------------------------------------

export interface SakuraPetalField {
  mesh: THREE.Mesh;
  update: (dt: number, playerPos: THREE.Vector3, playerSpeed: number) => void;
  dispose: () => void;
}

const PETAL_COUNT = 260;

const PETAL_VERT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPlayerPos;
  uniform float uPlayerSpeed;
  uniform float uArenaRadius;

  attribute vec3 aSeedPos;
  attribute vec4 aSpec; // x=size, y=fallSpeed, z=phase, w=colorMix

  varying float vColorMix;
  varying float vSun;

  void main() {
    vColorMix = aSpec.w;
    float size = aSpec.x;
    float fallSpeed = aSpec.y;
    float phase = aSpec.z;

    float maxH = 44.0;
    float y = mod(aSeedPos.y - uTime * fallSpeed, maxH) + 0.45;
    float driftX = sin(uTime * 0.85 + phase) * 3.4 + cos(uTime * 0.35 + phase * 1.7) * 1.6;
    float driftZ = cos(uTime * 0.72 + phase * 1.3) * 3.4 + sin(uTime * 0.4 + phase) * 1.4;

    vec3 center = vec3(aSeedPos.x + driftX, y, aSeedPos.z + driftZ);

    // Dynamic aerodynamic wake swirl when Kael zooms past petals!
    vec3 toPetal = center - uPlayerPos;
    float dist = length(toPetal);
    float swirlMask = (1.0 - smoothstep(1.2, 13.5, dist)) * clamp(uPlayerSpeed / 26.0, 0.15, 1.8);
    if (swirlMask > 0.005) {
      vec3 dir = dist > 0.05 ? (toPetal / dist) : vec3(0.0, 1.0, 0.0);
      vec3 tangent = normalize(vec3(-dir.z, 0.35, dir.x));
      float vortex = sin(uTime * 7.0 + phase * 5.0) * 0.5 + 0.5;
      center += (tangent * (2.8 + vortex * 1.6) + dir * 1.45 + vec3(0.0, 1.1, 0.0)) * swirlMask;
    }

    // Tumbling 3D flutter rotation
    float rx = uTime * (2.2 + fallSpeed * 0.9) + phase * 4.0 + swirlMask * 5.0;
    float ry = uTime * (1.7 + fallSpeed * 0.6) + phase * 2.7;
    float cx = cos(rx), sx = sin(rx);
    float cy = cos(ry), sy = sin(ry);

    vec3 p = position * size;
    // Rotate X then Y
    vec3 p1 = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
    vec3 p2 = vec3(p1.x * cy + p1.z * sy, p1.y, -p1.x * sy + p1.z * cy);

    vSun = 0.5 + 0.5 * sin(rx + ry);

    vec3 worldPos = center + p2;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const PETAL_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vColorMix;
  varying float vSun;

  void main() {
    vec3 base = mix(uColorA, uColorB, vColorMix);
    vec3 lit = mix(base * 0.86, min(vec3(1.0), base * 1.14 + vec3(0.08, 0.05, 0.06)), smoothstep(0.35, 0.65, vSun));
    gl_FragColor = vec4(lit, 0.94);
  }
`;

export function createSakuraPetalField(
  arenaRadius: number,
  preset: ChapterConfig['skyPreset'],
): SakuraPetalField {
  // Stylized heart/diamond sakura petal geometry (5 verts, 3 tris)
  const positions = new Float32Array([
    0.0, 0.0, -0.58,   // base stem
    -0.42, 0.04, 0.05, // left lobe
    0.42, 0.04, 0.05,  // right lobe
    -0.18, -0.02, 0.54,// left tip
    0.18, -0.02, 0.54, // right tip
  ]);
  const indices = [0, 1, 3, 0, 3, 4, 0, 4, 2];

  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  baseGeo.setIndex(indices);

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.instanceCount = PETAL_COUNT;

  const seedPos = new Float32Array(PETAL_COUNT * 3);
  const specs = new Float32Array(PETAL_COUNT * 4);
  const rand = seededRand(84127);

  for (let i = 0; i < PETAL_COUNT; i++) {
    const r = Math.sqrt(rand()) * (arenaRadius * 0.88);
    const ang = rand() * Math.PI * 2;
    seedPos[i * 3] = Math.cos(ang) * r;
    seedPos[i * 3 + 1] = rand() * 44;
    seedPos[i * 3 + 2] = Math.sin(ang) * r;

    specs[i * 4] = 0.16 + rand() * 0.28;      // varied petal size
    specs[i * 4 + 1] = 1.05 + rand() * 1.95;  // varied fall speed
    specs[i * 4 + 2] = rand() * Math.PI * 2;  // phase
    specs[i * 4 + 3] = rand();                // color tint mix
  }

  geo.setAttribute('aSeedPos', new THREE.InstancedBufferAttribute(seedPos, 3));
  geo.setAttribute('aSpec', new THREE.InstancedBufferAttribute(specs, 4));

  let colA = 0xffb3cc;
  let colB = 0xffe4ee;
  if (preset === 'ashfall_dusk') {
    colA = 0xffa8b8;
    colB = 0xffd2a8;
  } else if (preset === 'blackwood_mist') {
    colA = 0x9ef0d2;
    colB = 0xe2fff5;
  } else if (preset === 'eclipse_citadel') {
    colA = 0xff8ea6;
    colB = 0xffc49c;
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: PETAL_VERT,
    fragmentShader: PETAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(0, 2, 20) },
      uPlayerSpeed: { value: 0 },
      uArenaRadius: { value: arenaRadius },
      uColorA: { value: new THREE.Color(colA) },
      uColorB: { value: new THREE.Color(colB) },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;

  const update = (dt: number, playerPos: THREE.Vector3, playerSpeed: number) => {
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uPlayerPos.value.copy(playerPos);
    mat.uniforms.uPlayerSpeed.value = playerSpeed;
  };

  const dispose = () => {
    geo.dispose();
    baseGeo.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

// -----------------------------------------------------------------------------
// 3D Kinetic Player Wind Ribbons (Trailing off blades & heels at high speed)
// -----------------------------------------------------------------------------

export interface PlayerWindTrails {
  group: THREE.Group;
  update: (
    dt: number,
    anchors: [THREE.Vector3, THREE.Vector3, THREE.Vector3],
    speed: number,
    boostActive: boolean,
  ) => void;
  clear: () => void;
  dispose: () => void;
}

const TRAIL_POINTS = 14;

const PLAYER_TRAIL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PLAYER_TRAIL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float headFade = smoothstep(0.0, 0.14, vUv.x);
    float tailFade = 1.0 - smoothstep(0.18, 1.0, vUv.x);
    float core = 1.0 - smoothstep(0.25, 0.95, abs(vUv.y * 2.0 - 1.0));
    float alpha = headFade * tailFade * core * uOpacity;
    if (alpha < 0.02) discard;
    vec3 col = mix(uColor, vec3(1.0, 0.99, 0.96), core * 0.65);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPlayerWindTrails(): PlayerWindTrails {
  const group = new THREE.Group();

  interface Ribbon {
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    posAttr: THREE.BufferAttribute;
    mat: THREE.ShaderMaterial;
    history: THREE.Vector3[];
    initialized: boolean;
    width: number;
  }

  const ribbons: Ribbon[] = [];
  const vertCount = TRAIL_POINTS * 2;
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];
  for (let i = 0; i < TRAIL_POINTS; i++) {
    const u = i / (TRAIL_POINTS - 1);
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < TRAIL_POINTS - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const trailSpecs = [
    { color: 0xe0f2fe, width: 0.15 }, // left blade tip
    { color: 0xe0f2fe, width: 0.15 }, // right blade tip
    { color: 0xfde68a, width: 0.22 }, // heel / cloak wake
  ];

  for (const spec of trailSpecs) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      vertexShader: PLAYER_TRAIL_VERT,
      fragmentShader: PLAYER_TRAIL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(spec.color) },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 13;
    group.add(mesh);

    const history: THREE.Vector3[] = [];
    for (let i = 0; i < TRAIL_POINTS; i++) history.push(new THREE.Vector3());

    ribbons.push({
      mesh,
      geo,
      posAttr,
      mat,
      history,
      initialized: false,
      width: spec.width,
    });
  }

  let sampleAccum = 0;
  const _dir = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  const update = (
    dt: number,
    anchors: [THREE.Vector3, THREE.Vector3, THREE.Vector3],
    speed: number,
    boostActive: boolean,
  ) => {
    const targetOpacity = THREE.MathUtils.clamp((speed - 20) / 36, 0, 1) * (boostActive ? 0.78 : 0.48);
    sampleAccum += dt;
    const shift = sampleAccum >= 0.016;
    if (shift) sampleAccum = 0;

    for (let r = 0; r < ribbons.length; r++) {
      const rib = ribbons[r];
      const anchor = anchors[r];
      rib.mat.uniforms.uOpacity.value = targetOpacity;
      rib.mat.uniforms.uColor.value.setHex(
        boostActive ? (r === 2 ? 0xfbbf24 : 0x7dd3fc) : r === 2 ? 0xfef3c7 : 0xe0f2fe,
      );

      if (!rib.initialized || rib.history[0].distanceToSquared(anchor) > 140) {
        for (let i = 0; i < TRAIL_POINTS; i++) rib.history[i].copy(anchor);
        rib.initialized = true;
      } else if (shift) {
        for (let i = TRAIL_POINTS - 1; i > 0; i--) {
          rib.history[i].copy(rib.history[i - 1]);
        }
        rib.history[0].copy(anchor);
      } else {
        rib.history[0].copy(anchor);
      }

      if (targetOpacity < 0.015) {
        rib.mesh.visible = false;
        continue;
      }
      rib.mesh.visible = true;

      const arr = rib.posAttr.array as Float32Array;
      for (let i = 0; i < TRAIL_POINTS; i++) {
        const curr = rib.history[i];
        const next = rib.history[Math.min(TRAIL_POINTS - 1, i + 1)];
        const prev = rib.history[Math.max(0, i - 1)];
        _dir.subVectors(prev, next);
        if (_dir.lengthSq() < 0.0001) {
          _side.set(1, 0, 0);
        } else {
          _dir.normalize();
          _side.crossVectors(_dir, _up);
          if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
          else _side.normalize();
        }
        const t = i / (TRAIL_POINTS - 1);
        const halfW = rib.width * (1 - t * 0.72) * (boostActive ? 1.28 : 1.0);
        const idx = i * 6;
        arr[idx] = curr.x - _side.x * halfW;
        arr[idx + 1] = curr.y - _side.y * halfW;
        arr[idx + 2] = curr.z - _side.z * halfW;
        arr[idx + 3] = curr.x + _side.x * halfW;
        arr[idx + 4] = curr.y + _side.y * halfW;
        arr[idx + 5] = curr.z + _side.z * halfW;
      }
      rib.posAttr.needsUpdate = true;
    }
  };

  const clear = () => {
    for (const rib of ribbons) {
      rib.initialized = false;
      rib.mesh.visible = false;
    }
  };

  const dispose = () => {
    for (const rib of ribbons) {
      rib.geo.dispose();
      rib.mat.dispose();
    }
  };

  return { group, update, clear, dispose };
}



