import * as THREE from 'three';

/**
 * ============================================================================
 * ASHEN VOW — STUDIO ANIME FACE SDF, PARALLAX EYE & HAIR ANGEL-RING SHADERS
 * ============================================================================
 * Inspired by Genshin Impact, Wuthering Waves, and ZaneAtega/Three-js-Anime-Shader:
 *  1. Procedural Multi-Zone 512x512 Signed Distance Field (SDF) Face Shadow Map
 *     — eliminates ugly spherical N·L gradients across nose/cheeks/eye sockets!
 *  2. Custom Anime Face ShaderMaterial with direction-aware SDF threshold lookup,
 *     warm peach-coral Subsurface Scattering (SSS) terminator band, cheek blush,
 *     brow-shadow softening, battle aura tint, and backlit anime rim lighting.
 *  3. Custom 3D Parallax Jewel Anime Eye ShaderMaterial with tangent-space iris
 *     depth refraction, fibrous radial crimson-gold iris gradient, limbal ring,
 *     molten caustic crescent, upper-lash shadow, and crisp starlight catchlights.
 *  4. Custom Kajiya-Kay / Angel-Ring Anime Hair ShaderMaterial projecting a
 *     luminous segmented halo across the crown & bangs with anisotropic strand
 *     shift, 3-band cel ramp, and colored rim edge.
 *  5. Unified Anime Cel Skin / Brow / Lash / Mouth Interior Materials so every
 *     facial sub-mesh shares cohesive studio lighting without jarring seams.
 */

export type AnimeExpressionId =
  | 'calm'
  | 'focused'
  | 'fierce'
  | 'smirk'
  | 'awaken'
  | 'hurt';

export interface FaceSdfLightingResult {
  /** Signed horizontal light alignment: -1 = light on left, +1 = light on right */
  rightDot: number;
  /** Forward alignment: +1 = front-lit, -1 = backlit */
  frontDot: number;
  /** Normalized SDF threshold [0..1] where pixels with sdf >= threshold are lit */
  threshold: number;
  /** Whether the SDF texture U coordinate should be horizontally mirrored */
  flipU: boolean;
  /** Backlit intensity factor [0..1] used for rim light boost */
  backlitFactor: number;
}

/**
 * Pure mathematical core of the Genshin/Wuthering-Waves SDF Face Shadow lookup.
 * Exported as a pure function so node:test can deterministically verify shadow
 * symmetry, thresholds, and backlit handling across all 360° light angles.
 */
export function computeFaceSdfLighting(
  headForwardX: number,
  headForwardZ: number,
  headRightX: number,
  headRightZ: number,
  lightDirX: number,
  lightDirZ: number,
): FaceSdfLightingResult {
  const fLen = Math.hypot(headForwardX, headForwardZ) || 1;
  const fx = headForwardX / fLen;
  const fz = headForwardZ / fLen;

  const rLen = Math.hypot(headRightX, headRightZ) || 1;
  const rx = headRightX / rLen;
  const rz = headRightZ / rLen;

  const lLen = Math.hypot(lightDirX, lightDirZ) || 1;
  const lx = lightDirX / lLen;
  const lz = lightDirZ / lLen;

  const frontDot = Math.max(-1, Math.min(1, fx * lx + fz * lz));
  const rightDot = Math.max(-1, Math.min(1, rx * lx + rz * lz));

  // When frontDot = +1 (sun directly in front), threshold -> 0.04 (almost fully lit!)
  // When frontDot = 0 (90° side light), threshold -> 0.50 (classic half-face anime split!)
  // When frontDot = -1 (sun behind head), threshold -> 0.94 (dramatic backlit silhouette!)
  const angleNorm = Math.acos(frontDot) / Math.PI; // 0 front .. 1 back
  const threshold = Math.max(0.02, Math.min(0.96, angleNorm * 0.92 + 0.03));

  // Mirror SDF horizontally when light comes from the character's left side
  const flipU = rightDot < 0;
  const backlitFactor = Math.max(0, Math.min(1, (-frontDot + 0.25) / 1.25));

  return {
    rightDot,
    frontDot,
    threshold,
    flipU,
    backlitFactor,
  };
}

/**
 * Pure procedural SDF value evaluator at normalized face UV (u, v) in [0..1]x[0..1].
 * Encodes clean anime shadow progression for a light sweeping from front (+Z_face)
 * to right (+X_face) to back (-Z_face):
 *  - High values (0.85..0.98) stay lit even under strong side/back lighting
 *    (lit cheek highlight, nose bridge ridge, lit temple).
 *  - Mid values (0.40..0.65) form the iconic diagonal anime shadow sweep across
 *    the bridge of the nose, under-eye cheekbone, and chin contour.
 *  - Low values (0.08..0.35) fall into shadow first (far cheek, under-chin, far temple,
 *    subtle nose-tip cast triangle).
 *
 * Notice how there is ZERO muddy polygon noise or jagged crease over the eyes!
 */
export function evaluateAnimeFaceSdfPixel(u: number, v: number): number {
  // u: 0 = viewer-left (character's right, lit side for base SDF), 1 = viewer-right (shadow side)
  // v: 0 = chin/bottom, 1 = forehead/top
  const x = u * 2 - 1; // -1 (lit side) .. +1 (shadow side)
  const y = v * 2 - 1; // -1 (chin) .. +1 (forehead)

  // 1. Primary smooth horizontal anime sweep across face (lit on -x, shadow on +x)
  let sdf = 0.52 - x * 0.44;

  // 2. Crisp anime nose-bridge shadow cliff!
  // Slightly curves around the vertical nose center (x ≈ 0, y ∈ [-0.28, 0.26])
  const noseVert = Math.exp(-Math.pow((y + 0.03) / 0.34, 2));
  const noseEdge = Math.tanh((x - 0.04) * 7.5) * 0.14 * noseVert;
  sdf -= noseEdge;

  // 3. Delicate nose-tip cast shadow pocket on the shadow side (+x just below nose tip)
  const noseTipDist = Math.hypot((x - 0.16) / 0.15, (y + 0.19) / 0.11);
  if (noseTipDist < 1.0) {
    const t = 1 - noseTipDist;
    sdf -= t * t * 0.18;
  }

  // 4. Sculpted anime cheekbone light catch (keeps upper lit cheek radiant longer!)
  const litCheekDist = Math.hypot((x + 0.42) / 0.36, (y + 0.06) / 0.3);
  if (litCheekDist < 1.0) {
    const t = 1 - litCheekDist;
    sdf += t * t * 0.16;
  }

  // 5. Recessed eye-socket protection zone — keeps BOTH eyes cleanly readable & free
  // of harsh jagged shadow bands cutting across the irises!
  const leftEyeZone = Math.hypot((x + 0.34) / 0.24, (y - 0.04) / 0.15);
  const rightEyeZone = Math.hypot((x - 0.34) / 0.24, (y - 0.04) / 0.15);
  if (leftEyeZone < 1.0) {
    sdf += (1 - leftEyeZone) * 0.09;
  }
  if (rightEyeZone < 1.0) {
    sdf -= (1 - rightEyeZone) * 0.05;
  }

  // 6. Gentle forehead arch & hair-bang soft ambient occlusion at very top (y > 0.62)
  if (y > 0.56) {
    const topT = Math.min(1, (y - 0.56) / 0.44);
    sdf -= topT * topT * 0.18;
  }

  // 7. Soft anime jawline & under-chin taper shadow at bottom (y < -0.58)
  if (y < -0.52) {
    const chinT = Math.min(1, (-0.52 - y) / 0.48);
    // Keep center chin highlight slightly brighter than side jaw
    const sideJaw = Math.min(1, Math.abs(x) * 1.25);
    sdf -= chinT * chinT * (0.12 + sideJaw * 0.22);
  }

  // 8. Soft temple wrap on extreme outer edges so profile turns stay organic
  const edgeWrap = Math.max(0, Math.abs(x) - 0.72) / 0.28;
  if (x > 0.72) {
    sdf -= edgeWrap * 0.16;
  } else if (x < -0.72) {
    sdf += edgeWrap * 0.06;
  }

  return Math.max(0.02, Math.min(0.98, sdf));
}

/**
 * Generates a 256x256 RGBA DataTexture encoding the Studio Anime Face SDF map:
 *  - R channel: Primary SDF shadow field
 *  - G channel: Warm cheek/nose-tip subsurface blush mask
 *  - B channel: Soft ambient occlusion (hairline, nostrils, under-lip, jaw underside)
 *  - A channel: 255
 */
export function createAnimeFaceSdfDataTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / (size - 1); // 0 bottom .. 1 top
    const y = v * 2 - 1;
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1); // 0 left .. 1 right
      const x = u * 2 - 1;

      const sdfVal = evaluateAnimeFaceSdfPixel(u, v);

      // Soft rose-peach blush across both cheekbones + delicate nose-bridge warmth
      const blushL = Math.exp(-Math.pow((x + 0.42) / 0.24, 2) - Math.pow((y + 0.16) / 0.16, 2));
      const blushR = Math.exp(-Math.pow((x - 0.42) / 0.24, 2) - Math.pow((y + 0.16) / 0.16, 2));
      const noseWarm = Math.exp(-Math.pow(x / 0.18, 2) - Math.pow((y + 0.14) / 0.14, 2)) * 0.45;
      const blushMask = Math.min(1, (blushL + blushR) * 0.85 + noseWarm);

      // Ambient occlusion in anime key areas: under-hairline, philtrum, lower-lip dimple, jaw underside
      let ao = 1.0;
      if (y > 0.65) {
        ao -= Math.pow((y - 0.65) / 0.35, 1.5) * 0.22;
      }
      // Subtle under-lip shadow dimple
      const lipShadow = Math.exp(-Math.pow(x / 0.14, 2) - Math.pow((y + 0.56) / 0.055, 2));
      ao -= lipShadow * 0.18;
      // Subtle nose underside shadow dot
      const noseUnder = Math.exp(-Math.pow(x / 0.065, 2) - Math.pow((y + 0.25) / 0.04, 2));
      ao -= noseUnder * 0.16;
      // Soft neck/under-chin fade
      if (y < -0.78) {
        ao -= Math.pow((-0.78 - y) / 0.22, 1.4) * 0.26;
      }
      ao = Math.max(0.45, Math.min(1.0, ao));

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(sdfVal * 255);
      data[idx + 1] = Math.round(blushMask * 255);
      data[idx + 2] = Math.round(ao * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-Resolution Procedural Anime Skin Albedo CanvasTexture (512x512).
 * Notice: NO eyes, NO eyebrows, NO thick painted mouth stickers — those are all
 * REAL sculpted 3D geometry! This texture supplies velvety anime porcelain-peach
 * skin tone transitions, delicate rosy cheekbones, subtle nose-bridge specular,
 * soft anime lip tint, and Kael's crisp healed Oakhaven cheek scar.
 */
export function createAnimeSkinBaseTexture(options?: {
  skinLight?: string;
  skinMid?: string;
  skinChin?: string;
  blushRgba?: string;
  lipTint?: string;
  hasScar?: boolean;
}): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const skinLight = options?.skinLight ?? '#fff0e4';
  const skinMid = options?.skinMid ?? '#fde3d0';
  const skinChin = options?.skinChin ?? '#f2c8ae';
  const blushRgba = options?.blushRgba ?? 'rgba(242, 118, 122, 0.28)';
  const lipTint = options?.lipTint ?? 'rgba(218, 114, 112, 0.34)';
  const hasScar = options?.hasScar ?? true;

  // Silky anime porcelain-peach gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, skinMid);
  grad.addColorStop(0.32, skinLight);
  grad.addColorStop(0.68, skinMid);
  grad.addColorStop(1.0, skinChin);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const eyeY = size * 0.48;
  const cheekOff = size * 0.21;

  // Soft painterly anime rosy cheek gradients (visible in close-ups!)
  for (const s of [-1, 1]) {
    const cg = ctx.createRadialGradient(
      cx + s * cheekOff,
      eyeY + size * 0.11,
      size * 0.015,
      cx + s * cheekOff,
      eyeY + size * 0.11,
      size * 0.135,
    );
    cg.addColorStop(0, blushRgba);
    cg.addColorStop(1, 'rgba(242, 118, 122, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx + s * cheekOff, eyeY + size * 0.11, size * 0.135, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate anime diagonal blush strokes (tiny subtle stylized touch on cheeks)
  ctx.strokeStyle = 'rgba(235, 112, 118, 0.18)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const bx = cx + s * (cheekOff + k * 9);
      const by = eyeY + size * 0.115;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by + 6);
      ctx.lineTo(bx + 4, by - 6);
      ctx.stroke();
    }
  }

  // Subtle orbital socket soft warmth around eye recesses (blends 3D sclera naturally)
  for (const s of [-1, 1]) {
    const og = ctx.createRadialGradient(
      cx + s * size * 0.175,
      eyeY,
      size * 0.03,
      cx + s * size * 0.175,
      eyeY,
      size * 0.11,
    );
    og.addColorStop(0, 'rgba(204, 134, 118, 0.2)');
    og.addColorStop(1, 'rgba(204, 134, 118, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(cx + s * size * 0.175, eyeY, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft anime nose-bridge ivory highlight + subtle underside dot
  const noseHi = ctx.createLinearGradient(cx, eyeY - size * 0.02, cx, eyeY + size * 0.14);
  noseHi.addColorStop(0, 'rgba(255, 252, 248, 0.0)');
  noseHi.addColorStop(0.55, 'rgba(255, 252, 248, 0.42)');
  noseHi.addColorStop(1, 'rgba(255, 252, 248, 0.0)');
  ctx.fillStyle = noseHi;
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + size * 0.06, size * 0.016, size * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft delicate lip warmth right behind the 3D sculpted mouth line
  const lipGrad = ctx.createRadialGradient(
    cx,
    eyeY + size * 0.23,
    size * 0.008,
    cx,
    eyeY + size * 0.23,
    size * 0.065,
  );
  lipGrad.addColorStop(0, lipTint);
  lipGrad.addColorStop(1, 'rgba(218, 114, 112, 0)');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + size * 0.23, size * 0.068, size * 0.024, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic healed Oakhaven battle scar across Kael's left cheek (viewer-right side)
  if (hasScar) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(174, 72, 74, 0.72)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx + size * 0.125, eyeY + size * 0.095);
    ctx.quadraticCurveTo(cx + size * 0.195, eyeY + size * 0.142, cx + size * 0.265, eyeY + size * 0.178);
    ctx.stroke();

    // Pale healed scar rim highlight
    ctx.strokeStyle = 'rgba(255, 238, 228, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + size * 0.128, eyeY + size * 0.088);
    ctx.quadraticCurveTo(cx + size * 0.198, eyeY + size * 0.134, cx + size * 0.262, eyeY + size * 0.17);
    ctx.stroke();

    // Subtle cross-stitch scar notches
    ctx.strokeStyle = 'rgba(165, 68, 70, 0.5)';
    ctx.lineWidth = 2.0;
    for (const t of [0.28, 0.55, 0.78]) {
      const sx = cx + size * (0.125 + 0.14 * t);
      const sy = eyeY + size * (0.095 + 0.083 * t);
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 5);
      ctx.lineTo(sx + 4, sy - 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface AnimeFaceShaderConfig {
  baseMap: THREE.Texture;
  sdfMap: THREE.Texture;
  shadowColor?: number;
  sssColor?: number;
  rimColor?: number;
  blushColor?: number;
  sunDir?: THREE.Vector3;
}

export interface AnimeFaceShaderUniforms {
  uBaseMap: { value: THREE.Texture };
  uSdfMap: { value: THREE.Texture };
  uSunDir: { value: THREE.Vector3 };
  uHeadForward: { value: THREE.Vector3 };
  uHeadRight: { value: THREE.Vector3 };
  uShadowColor: { value: THREE.Color };
  uSssColor: { value: THREE.Color };
  uRimColor: { value: THREE.Color };
  uBlushColor: { value: THREE.Color };
  uBlushStrength: { value: number };
  uAuraColor: { value: THREE.Color };
  uAuraStrength: { value: number };
  uHitFlash: { value: number };
}

/**
 * Studio Genshin-style SDF Anime Face ShaderMaterial.
 * Uses direction-aware SDF shadow thresholds + warm coral-peach SSS band along
 * the shadow terminator + crisp backlit rim light, eliminating all ugly curved
 * sphere gradients on Kael's face!
 */
export function createAnimeFaceShaderMaterial(config: AnimeFaceShaderConfig): {
  material: THREE.ShaderMaterial;
  uniforms: AnimeFaceShaderUniforms;
} {
  const uniforms: AnimeFaceShaderUniforms = {
    uBaseMap: { value: config.baseMap },
    uSdfMap: { value: config.sdfMap },
    uSunDir: { value: (config.sunDir ?? new THREE.Vector3(0.45, 0.72, 0.52)).clone().normalize() },
    uHeadForward: { value: new THREE.Vector3(0, 0, -1) },
    uHeadRight: { value: new THREE.Vector3(1, 0, 0) },
    uShadowColor: { value: new THREE.Color(config.shadowColor ?? 0xd8a298) },
    uSssColor: { value: new THREE.Color(config.sssColor ?? 0xf4967e) },
    uRimColor: { value: new THREE.Color(config.rimColor ?? 0xfff0dc) },
    uBlushColor: { value: new THREE.Color(config.blushColor ?? 0xf07882) },
    uBlushStrength: { value: 0.22 },
    uAuraColor: { value: new THREE.Color(0x38bdf8) },
    uAuraStrength: { value: 0.0 },
    uHitFlash: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBaseMap;
      uniform sampler2D uSdfMap;
      uniform vec3 uSunDir;
      uniform vec3 uHeadForward;
      uniform vec3 uHeadRight;
      uniform vec3 uShadowColor;
      uniform vec3 uSssColor;
      uniform vec3 uRimColor;
      uniform vec3 uBlushColor;
      uniform float uBlushStrength;
      uniform vec3 uAuraColor;
      uniform float uAuraStrength;
      uniform float uHitFlash;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 baseCol = texture2D(uBaseMap, vUv).rgb;

        // Horizontal plane light alignment relative to head orientation (Genshin SDF method)
        vec2 headFwdXZ = normalize(uHeadForward.xz + vec2(0.0001, 0.0));
        vec2 headRightXZ = normalize(uHeadRight.xz + vec2(0.0001, 0.0));
        vec2 sunXZ = normalize(uSunDir.xz + vec2(0.0001, 0.0));

        float frontDot = clamp(dot(headFwdXZ, sunXZ), -1.0, 1.0);
        float rightDot = clamp(dot(headRightXZ, sunXZ), -1.0, 1.0);

        // Mirror SDF U coordinate when light shines from the left side of the face
        vec2 sdfUv = vec2(rightDot < 0.0 ? (1.0 - vUv.x) : vUv.x, vUv.y);
        vec4 sdfSample = texture2D(uSdfMap, sdfUv);
        vec4 unflippedSample = texture2D(uSdfMap, vUv);

        float sdfVal = sdfSample.r;
        float blushMask = unflippedSample.g;
        float faceAo = unflippedSample.b;

        // Clean progressive threshold from front-lit (0.02) -> side-lit (0.40) -> backlit (0.72)
        // Keeps the hero's front face luminous & appealing even under dramatic golden-hour rim light
        float angleNorm = acos(frontDot) / 3.14159265;
        float threshold = clamp(angleNorm * 0.66 + 0.02, 0.02, 0.72);

        // Soft-crisp anime cel shadow transition (tight 0.035 feather — painterly, never jagged!)
        float litMask = smoothstep(threshold - 0.035, threshold + 0.035, sdfVal);

        // Warm peach-coral Subsurface Scattering (SSS) glow right along the shadow terminator!
        float terminatorDist = abs(sdfVal - threshold);
        float sssBand = (1.0 - smoothstep(0.0, 0.095, terminatorDist)) * (1.0 - angleNorm * 0.45);

        // Keep back of skull softly shaded using normal falloff so ears/nape blend naturally
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float backSkullBlend = smoothstep(-0.02, 0.09, vLocalPos.z);
        float sphereNdotL = smoothstep(-0.1, 0.35, dot(N, normalize(uSunDir)));
        float finalLit = mix(litMask, sphereNdotL, backSkullBlend);

        // Compose velvety anime skin: radiant warm peach-ivory lit tone + soft rosy-peach cel shadow
        vec3 shadowTint = mix(baseCol * vec3(0.88, 0.77, 0.74), baseCol * uShadowColor * 1.18, 0.55);
        vec3 litSkin = baseCol * vec3(1.03, 1.0, 0.98);
        vec3 skinCol = mix(shadowTint, litSkin, finalLit);

        // Apply subtle warm peach SSS band right at the shadow edge
        skinCol = mix(skinCol, skinCol * uSssColor * 1.18, sssBand * 0.42 * (1.0 - backSkullBlend));

        // Apply soft ambient occlusion (under-hairline, under-nose, under-lip, chin)
        skinCol *= mix(0.87, 1.0, faceAo);

        // Dynamic cheek blush warmth (intensifies gently on emotion/combat)
        skinCol = mix(skinCol, uBlushColor, blushMask * uBlushStrength * 0.48);

        // Crisp anime rim light along cheek & jaw silhouette (stronger when backlit!)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float backlitBoost = mix(0.32, 0.95, clamp((-frontDot + 0.25) / 1.25, 0.0, 1.0));
        float rimMask = smoothstep(0.28, 0.72, fresnel) * backlitBoost;
        skinCol += uRimColor * rimMask * 0.22;

        // Combat Aether aura bounce light on face during Spell-Cuts / Colossus Awakening
        skinCol += uAuraColor * (fresnel * 0.45 + 0.08) * uAuraStrength;

        // Brief warm-white hit flash on damage
        skinCol = mix(skinCol, vec3(1.0, 0.82, 0.8), uHitFlash * 0.45);

        // Keep skin gracefully calibrated for ACESFilmic tone mapping (never blown out!)
        skinCol = clamp(skinCol, vec3(0.0), vec3(0.95));
        gl_FragColor = vec4(skinCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return { material, uniforms };
}

export interface ParallaxAnimeEyeUniforms {
  uIrisTopColor: { value: THREE.Color };
  uIrisMidColor: { value: THREE.Color };
  uIrisBottomColor: { value: THREE.Color };
  uGlowCrescentColor: { value: THREE.Color };
  uPupilColor: { value: THREE.Color };
  uLimbalColor: { value: THREE.Color };
  uEyeLook: { value: THREE.Vector2 };
  uTime: { value: number };
  uAwakenGlow: { value: number };
  uPupilScale: { value: number };
}

/**
 * True Studio-Anime Parallax Jewel Iris & Cornea ShaderMaterial!
 * Renders deep crystalline multi-layered crimson-to-molten-gold anime irises with:
 *  - View-dependent cornea parallax (iris shifts subtly deeper inside the eye as you orbit!)
 *  - Radial hand-painted fibrous striations + concentric gemstone rings
 *  - Crisp dark upper-eyelid shadow gradient + deep obsidian pupil
 *  - Luminous lower molten-gold crescent caustic that pulses gently in combat
 *  - Razor-crisp dual starlight specular catchlights (always vivid and unshadowed!)
 */
export function createParallaxAnimeEyeMaterial(options?: {
  irisTop?: number;
  irisMid?: number;
  irisBottom?: number;
  crescent?: number;
  limbal?: number;
}): {
  material: THREE.ShaderMaterial;
  uniforms: ParallaxAnimeEyeUniforms;
} {
  const uniforms: ParallaxAnimeEyeUniforms = {
    uIrisTopColor: { value: new THREE.Color(options?.irisTop ?? 0x2b0816) },
    uIrisMidColor: { value: new THREE.Color(options?.irisMid ?? 0xdc2626) },
    uIrisBottomColor: { value: new THREE.Color(options?.irisBottom ?? 0xf59e0b) },
    uGlowCrescentColor: { value: new THREE.Color(options?.crescent ?? 0xfef08a) },
    uPupilColor: { value: new THREE.Color(0x0c0410) },
    uLimbalColor: { value: new THREE.Color(options?.limbal ?? 0x1a0612) },
    uEyeLook: { value: new THREE.Vector2(0, 0) },
    uTime: { value: 0 },
    uAwakenGlow: { value: 0 },
    uPupilScale: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalViewDir;
      varying vec3 vNormalV;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Transform view vector into eye local space for smooth cornea depth parallax
        vec3 worldView = normalize(cameraPosition - worldPos.xyz);
        vLocalViewDir = normalize((inverse(modelMatrix) * vec4(worldView, 0.0)).xyz);
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uIrisTopColor;
      uniform vec3 uIrisMidColor;
      uniform vec3 uIrisBottomColor;
      uniform vec3 uGlowCrescentColor;
      uniform vec3 uPupilColor;
      uniform vec3 uLimbalColor;
      uniform vec2 uEyeLook;
      uniform float uTime;
      uniform float uAwakenGlow;
      uniform float uPupilScale;

      varying vec2 vUv;
      varying vec3 vLocalViewDir;
      varying vec3 vNormalV;

      void main() {
        // Centered iris coordinates in [-1, 1] with elliptical anime proportion (slightly tall!)
        vec2 baseP = (vUv - 0.5) * 2.0;
        baseP.x *= 1.12;
        baseP.y *= 0.94;

        // Parallax refraction offset — iris sits slightly behind curved cornea glass!
        vec2 parallax = vec2(-vLocalViewDir.x, -vLocalViewDir.y) * 0.085;
        vec2 p = baseP - uEyeLook * 0.24 + parallax;

        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);

        // 1. Vertical jewel gradient inside iris (deep velvet top -> vivid crimson mid -> molten gold bottom)
        float vGrad = clamp((p.y + 0.95) / 1.9, 0.0, 1.0); // 0 bottom .. 1 top
        vec3 irisCol = mix(uIrisBottomColor, uIrisMidColor, smoothstep(0.08, 0.54, vGrad));
        irisCol = mix(irisCol, uIrisTopColor, smoothstep(0.56, 0.96, vGrad));

        // 2. Stylized radial anime iris crystal fibers & inner starburst facets
        float fibers = sin(angle * 22.0 + sin(angle * 7.0) * 1.4) * 0.5 + 0.5;
        float fineFibers = sin(angle * 46.0 - 0.8) * 0.5 + 0.5;
        float fiberBand = smoothstep(0.28, 0.58, r) * (1.0 - smoothstep(0.76, 0.94, r));
        irisCol = mix(irisCol, irisCol * (1.28 + 0.22 * fineFibers), fibers * fiberBand * 0.52);

        // 3. Radiant lower molten-gold anime crescent caustic (signature Genshin / Demon Slayer glow!)
        float lowerArc = smoothstep(0.15, -0.58, p.y);
        float crescentRing = smoothstep(0.42, 0.58, r) * (1.0 - smoothstep(0.68, 0.86, r));
        float causticShimmer = 0.88 + 0.12 * sin(uTime * 3.4 + angle * 4.0);
        irisCol = mix(
          irisCol,
          uGlowCrescentColor * (1.05 + uAwakenGlow * 0.45),
          lowerArc * crescentRing * causticShimmer * 0.9
        );

        // 4. Inner concentric gemstone highlight ring around pupil
        float innerRing = exp(-pow((r - 0.46 * uPupilScale) / 0.055, 2.0)) * (1.0 - vGrad * 0.45);
        irisCol += uGlowCrescentColor * innerRing * (0.28 + uAwakenGlow * 0.35);

        // 5. Crisp dark obsidian pupil (contracts subtly during battle focus/awakening!)
        float pupilRadius = 0.35 * uPupilScale;
        float pupilMask = 1.0 - smoothstep(pupilRadius - 0.04, pupilRadius + 0.03, r);
        // Subtle glowing crimson-gold core in center when awakened
        vec3 pupilCol = mix(uPupilColor, uGlowCrescentColor * 0.7, uAwakenGlow * 0.35 * (1.0 - r * 3.0));
        irisCol = mix(irisCol, pupilCol, pupilMask);

        // 6. Crisp dark anime outer limbal ring framing the iris cleanly against white sclera
        float limbal = smoothstep(0.82, 0.94, r);
        irisCol = mix(irisCol, uLimbalColor, limbal * 0.92);

        // 7. Upper-eyelid ambient cast shadow across top 28% of iris
        float topLidShadow = smoothstep(0.32, 0.86, baseP.y);
        irisCol *= mix(1.0, 0.42, topLidShadow);

        // 8. Razor-Crisp Dual Starlight Anime Specular Catchlights (unaffected by lid shadow!)
        // Primary glossy oval highlight top-left
        vec2 c1 = (baseP - vec2(-0.38, 0.42)) / vec2(0.24, 0.19);
        float catch1 = 1.0 - smoothstep(0.65, 1.0, length(c1));
        // Secondary crisp pinpoint sparkle bottom-right
        vec2 c2 = (baseP - vec2(0.36, -0.34)) / vec2(0.11, 0.11);
        float catch2 = 1.0 - smoothstep(0.55, 1.0, length(c2));
        // Tiny upper micro-glint
        vec2 c3 = (baseP - vec2(0.26, 0.48)) / vec2(0.08, 0.065);
        float catch3 = 1.0 - smoothstep(0.5, 1.0, length(c3));

        float totalCatch = clamp(catch1 + catch2 * 0.92 + catch3 * 0.65, 0.0, 1.0);
        irisCol = mix(irisCol, vec3(1.0, 0.99, 0.97), totalCatch);

        // Subtle curved glass Fresnel sheen on cornea rim
        float corneaEdge = smoothstep(0.75, 0.98, r) * (1.0 - topLidShadow);
        irisCol += vec3(0.95, 0.92, 1.0) * corneaEdge * 0.08;

        // Clean anti-aliased alpha edge
        float alpha = 1.0 - smoothstep(0.93, 1.0, r);
        gl_FragColor = vec4(irisCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return { material, uniforms };
}

export interface AnimeHairShaderUniforms {
  uBaseColor: { value: THREE.Color };
  uShadowColor: { value: THREE.Color };
  uMidColor: { value: THREE.Color };
  uHighlightColor: { value: THREE.Color };
  uRimColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uHeadUp: { value: THREE.Vector3 };
  uHeadCenter: { value: THREE.Vector3 };
  uTime: { value: number };
  uWindStrength: { value: number };
}

/**
 * Studio Genshin / Ufotable Anime Hair Shader with Angel-Ring Specular Halo!
 * Projects a crisp, view-reactive anisotropic silk highlight band ("angel ring")
 * horizontally across Kael's dark-indigo / silver hair crown & bangs, with
 * strand-jittered highlight splits, 3-band cel shading, and luminous Fresnel rim!
 */
export function createAnimeHairAngelRingMaterial(options?: {
  baseColor?: number;
  midColor?: number;
  shadowColor?: number;
  highlightColor?: number;
  rimColor?: number;
  sunDir?: THREE.Vector3;
}): {
  material: THREE.ShaderMaterial;
  uniforms: AnimeHairShaderUniforms;
} {
  const uniforms: AnimeHairShaderUniforms = {
    uBaseColor: { value: new THREE.Color(options?.baseColor ?? 0x202744) },
    uMidColor: { value: new THREE.Color(options?.midColor ?? 0x2f3b64) },
    uShadowColor: { value: new THREE.Color(options?.shadowColor ?? 0x111428) },
    uHighlightColor: { value: new THREE.Color(options?.highlightColor ?? 0x9ec5ff) },
    uRimColor: { value: new THREE.Color(options?.rimColor ?? 0xbae6fd) },
    uSunDir: { value: (options?.sunDir ?? new THREE.Vector3(0.45, 0.72, 0.52)).clone().normalize() },
    uHeadUp: { value: new THREE.Vector3(0, 1, 0) },
    uHeadCenter: { value: new THREE.Vector3(0, 1.75, 0) },
    uTime: { value: 0 },
    uWindStrength: { value: 0.3 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Subtle organic anime hair-tip breeze flutter driven by strand UV.y (0 = root, 1 = tip)
        float tipMask = smoothstep(0.35, 1.0, uv.y);
        float sway = sin(uTime * 5.2 + position.x * 18.0 + position.z * 14.0) * 0.0045 * uWindStrength * tipMask;
        pos.x += sway;
        pos.z += sway * 0.65;

        vLocalPos = pos;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uShadowColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uRimColor;
      uniform vec3 uSunDir;
      uniform vec3 uHeadUp;
      uniform vec3 uHeadCenter;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        // Flip normal on back-facing DoubleSide triangles so Fresnel never washes out dark hair!
        vec3 N = gl_FrontFacing ? normalize(vWorldNormal) : -normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // 1. Crisp 3-band anime cel shading
        float ndl = dot(N, L) * 0.5 + 0.5;
        float band1 = smoothstep(0.36, 0.44, ndl);
        float band2 = smoothstep(0.68, 0.76, ndl);
        vec3 hairCol = mix(uShadowColor, uBaseColor, band1);
        hairCol = mix(hairCol, uMidColor, band2 * 0.68);

        // Subtle root-to-tip tonal depth (darker at roots, richer sheen along mid-strand)
        float tipGrad = smoothstep(0.0, 0.85, vUv.y);
        hairCol *= mix(0.84, 1.06, tipGrad);

        // 2. Signature Genshin / Studio Anime "Angel-Ring" Anisotropic Hair Highlight!
        // Uses Kajiya-Kay half-vector alignment + vertical crown height band + strand jitter
        vec3 H = normalize(L + V);
        float strandNoise = sin(vLocalPos.x * 58.0 + vLocalPos.z * 42.0) * 0.5 + 0.5;
        float fineStrand = sin(vUv.x * 24.0 + vLocalPos.x * 95.0) * 0.5 + 0.5;

        // Vertical position relative to head center for clean horizontal crown halo band
        float relY = vLocalPos.y - 0.268;
        float ringCenter = 0.014 + (strandNoise - 0.5) * 0.028;
        float ringDist = abs(relY - ringCenter);
        float primaryRing = (1.0 - smoothstep(0.01, 0.03, ringDist)) * smoothstep(0.22, 0.68, dot(N, H));
        // Secondary thinner crisp sparkle strip right above main halo
        float secondaryRing = (1.0 - smoothstep(0.004, 0.012, abs(relY - ringCenter - 0.034)))
          * smoothstep(0.3, 0.74, dot(N, H)) * 0.45;

        // Segmented anime comb breaks inside the angel ring (never a solid plastic stripe!)
        float combMask = smoothstep(0.26, 0.58, strandNoise * 0.65 + fineStrand * 0.35);
        float angelRing = clamp((primaryRing + secondaryRing) * combMask, 0.0, 1.0);

        // Keep angel ring crisp and silky without washing out deep midnight-indigo strands
        float facingSun = smoothstep(0.28, 0.62, ndl);
        hairCol = mix(hairCol, uHighlightColor, angelRing * (0.34 + facingSun * 0.28));

        // 3. Tight, refined anime Fresnel rim light outlining swept lock silhouettes
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.8);
        float rimStep = smoothstep(0.52, 0.84, fresnel);
        hairCol += uRimColor * rimStep * (0.1 + facingSun * 0.14);

        hairCol = clamp(hairCol, vec3(0.0), vec3(0.95));
        gl_FragColor = vec4(hairCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Clean unified Anime Sclera Material (pearl white with soft cool-lavender upper
 * lid shadow gradient so 3D eyes sit warmly inside the face instead of glowing neon).
 */
export function createAnimeScleraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        vec3 sclera = vec3(0.985, 0.98, 0.99);
        // Soft cool-lavender upper eyelash ambient shadow along top edge
        float topShade = smoothstep(0.56, 0.96, vUv.y);
        sclera = mix(sclera, vec3(0.76, 0.74, 0.86), topShade * 0.62);
        // Subtle curved corner shading so eyeball reads as 3D
        float edgeShade = 1.0 - clamp(vNormalV.z, 0.0, 1.0);
        sclera = mix(sclera, vec3(0.84, 0.8, 0.88), edgeShade * 0.35);
        gl_FragColor = vec4(sclera, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Clean deep-ink anime material for sculpted 3D eyelashes, eyebrows & mouth contours.
 */
export function createAnimeLineFeatureMaterial(hexColor = 0x130e1e): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: hexColor,
    side: THREE.DoubleSide,
  });
}
