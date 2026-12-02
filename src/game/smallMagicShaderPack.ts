import * as THREE from 'three';

/**
 * ============================================================================
 * SMALL-MAGIC (PATCH.GG, MIT) — ARCANE SIGIL & PAINTERLY BRUSH-DAB SHADER PACK
 * ============================================================================
 * Adapted directly from the MIT-licensed GLSL shaders in
 * `https://git.patch.gg/blendi/small-magic.git` (`src/sigil.js`, `src/paint.js`,
 * `src/air.js`), cleanly integrated into our Three.js WebGL pipeline:
 *  1. Procedural 8x4 Arcane Rune Glyph Atlas (`createPatchRuneAtlasTexture`).
 *  2. Multi-ring Counter-Rotating Arcane Sigil Shader (`PATCH_SIGIL_GLSL` +
 *     `createPatchArcaneSigilDisc`) with 96 dial ticks, twin rune bands,
 *     inscribed geometric stars, corner rune roundels, and spark-point "written"
 *     reveal animation!
 *  3. Instanced Painterly Brush-Dab Sakura Canopy (`createPatchPainterlySakuraCanopy`)
 *     using outward transferred crown normals, multi-leaf procedural brush dabs,
 *     gentle wind sway, and backlit sun translucency!
 */

/**
 * Generates an 8x4 (32-glyph) procedural arcane rune atlas in pure Canvas2D
 * matching `small-magic/src/sigil.js`'s `sgGlyph` UV layout (`8 x 4` grid).
 */
export function createPatchRuneAtlasTexture(): THREE.CanvasTexture {
  const cols = 8;
  const rows = 4;
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.2;

    for (let id = 0; id < cols * rows; id++) {
      const gx = id % cols;
      const gy = Math.floor(id / cols);
      const cx = gx * cell + cell * 0.5;
      const cy = gy * cell + cell * 0.5;
      const s = cell * 0.34;

      ctx.save();
      ctx.translate(cx, cy);

      // Deterministic geometric rune strokes inspired by Elder Futhark / Sanctuary seals
      const mask = (id * 37 + 19) ^ (id * 11 + 5);
      ctx.beginPath();
      // Spine stroke
      if ((mask & 1) === 0) {
        ctx.moveTo(0, -s);
        ctx.lineTo(0, s);
      } else {
        ctx.moveTo(-s * 0.45, -s);
        ctx.lineTo(-s * 0.45, s);
      }
      // Upper diagonal / chevron
      if ((mask & 2) !== 0) {
        ctx.moveTo(0, -s * 0.85);
        ctx.lineTo(s * 0.72, -s * 0.15);
      }
      if ((mask & 4) !== 0) {
        ctx.moveTo(-s * 0.65, -s * 0.2);
        ctx.lineTo(0, -s * 0.88);
      }
      // Mid cross or diamond
      if ((mask & 8) !== 0) {
        ctx.moveTo(-s * 0.6, 0);
        ctx.lineTo(s * 0.65, -s * 0.3);
      } else {
        ctx.moveTo(-s * 0.55, s * 0.1);
        ctx.lineTo(s * 0.55, s * 0.1);
      }
      // Lower hook / tail
      if ((mask & 16) !== 0) {
        ctx.moveTo(0, s * 0.05);
        ctx.lineTo(s * 0.68, s * 0.85);
      }
      if ((mask & 32) !== 0) {
        ctx.moveTo(-s * 0.6, s * 0.78);
        ctx.lineTo(0, s * 0.18);
      }
      ctx.stroke();

      // Occasional glowing rune dot accent
      if (id % 3 === 0) {
        ctx.beginPath();
        ctx.arc(s * 0.48, -s * 0.58, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * MIT-licensed GLSL arcane sigil function adapted from `small-magic/src/sigil.js`.
 */
export const PATCH_SIGIL_GLSL = /* glsl */ `
float sgGlyph(float id, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  float g = mod(floor(id), 32.0);
  return texture2D(tRunes, (vec2(mod(g, 8.0), 3.0 - floor(g / 8.0)) + uv) / vec2(8.0, 4.0)).r;
}
float sgLine(float d, float w, float px) {
  float ww = max(w, px * 0.75);
  return (1.0 - smoothstep(ww - px * 0.75, ww + px * 0.75, d)) * min(1.0, w / ww);
}
float sigil(vec2 c, float sides, float turn, float written, float px) {
  float r = length(c);
  if (r > 1.0 || written <= 0.0) return 0.0;
  float a = atan(c.y, c.x), seg = 6.2832 / sides, I = 0.0;
  // Rim + 96 compass dial ticks
  I += sgLine(abs(r - 0.972), 0.02, px) + sgLine(abs(r - 0.9), 0.006, px);
  float ta = (a + turn * 0.3) / 6.2832 * 96.0;
  I += sgLine(abs(fract(ta) - 0.5) / 96.0 * 6.2832 * r, 0.004, px)
     * step(0.908, r) * step(r, 0.927 + 0.022 * step(mod(floor(ta), 8.0), 0.5));
  // Outer band of runes
  float k1 = (a + turn) / 6.2832 * 22.0;
  I += sgGlyph(floor(k1) * 5.0 + 3.0, vec2(fract(k1) * 1.16 - 0.08, (r - 0.757) / 0.13));
  I += sgLine(abs(r - 0.742), 0.006, px);
  // Broken dashed ring
  I += sgLine(abs(r - 0.705), 0.005, px) * step(0.36, fract((a - turn * 0.6) / 6.2832 * 30.0));
  // Counter-rotating inscribed polygon + star + rosette arcs
  float a2 = a - turn * 0.7;
  float f = floor(a2 / seg + 0.5);
  float al = a2 - f * seg;
  float am = a2 + seg * 0.5;
  am -= floor(am / seg + 0.5) * seg;
  float dR = length(r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0));
  float clear = smoothstep(0.088, 0.1, dR) * step(r, 0.672);
  I += sgLine(abs(r * cos(am) - 0.66 * cos(seg * 0.5)), 0.006, px) * clear;
  float star = 9.0, rose = 9.0;
  for (int j = -1; j <= 1; j++) {
    float aj = al + float(j) * seg;
    vec2 p = r * vec2(cos(aj), sin(aj));
    if (sides > 3.5) star = min(star, abs(p.x - 0.66 * cos(seg)) + step(seg, abs(aj)) * 9.0);
    rose = min(rose, abs(length(p - vec2(0.33, 0.0)) - 0.33));
  }
  if (sides < 3.5) star = abs(r * cos(al) - 0.66 * cos(seg * 0.5));
  I += sgLine(star, 0.005, px) * clear * 0.9 + sgLine(rose, 0.004, px) * clear * step(0.37, r) * 0.55;
  // Corner rune roundels
  vec2 q = r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0);
  I += sgLine(abs(dR - 0.088), 0.006, px) + sgGlyph(f * 7.0 + 11.0, vec2(q.y, q.x) / 0.125 + 0.5) * step(dR, 0.08);
  // Inner rings, reverse rune band, small polygon & glowing heart
  I += sgLine(abs(r - 0.36), 0.007, px) + sgLine(abs(r - 0.335), 0.004, px) + sgLine(abs(r - 0.225), 0.005, px);
  float k2 = (a - turn * 1.3) / 6.2832 * 12.0;
  I += sgGlyph(floor(k2) * 3.0 + 17.0, vec2(fract(k2) * 1.2 - 0.1, (r - 0.238) / 0.088));
  float a3 = a + turn * 1.1 + seg * 0.5;
  a3 -= floor(a3 / seg + 0.5) * seg;
  I += sgLine(abs(r * cos(a3) - 0.2 * cos(seg * 0.5)), 0.005, px) * step(r, 0.205);
  I += (1.0 - smoothstep(0.035, 0.05, r)) * 1.5 + sgLine(abs(r - 0.085), 0.004, px);
  // Spark-point sequential reveal from rim inward
  float zone = r > 0.89 ? 0.0 : r > 0.69 ? 1.0 : r > 0.345 ? 2.0 : 3.0;
  float pz = clamp(written * 4.6 - zone, 0.0, 1.0);
  float af = fract(a / 6.2832 + 0.27 * zone + 0.5);
  return I * (step(af, pz) + (1.0 - step(1.0, pz)) * step(0.001, pz) * exp(-(af - pz) * (af - pz) * 1600.0) * 2.5);
}
`;

export interface PatchArcaneSigilDisc {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  setColor: (hex: number) => void;
  update: (elapsedSec: number, written?: number, opacity?: number) => void;
  dispose: () => void;
}

let sharedRuneAtlas: THREE.CanvasTexture | null = null;
function getSharedRuneAtlas(): THREE.CanvasTexture {
  if (!sharedRuneAtlas) {
    sharedRuneAtlas = createPatchRuneAtlasTexture();
  }
  return sharedRuneAtlas;
}

/**
 * Creates a glowing, counter-rotating Patch `small-magic` arcane rune circle
 * mesh ready to place flat on a dojo floor, beneath a hero, or at a spell impact.
 */
export function createPatchArcaneSigilDisc(
  radius = 2.6,
  colorHex = 0x38bdf8,
  sides = 6,
): PatchArcaneSigilDisc {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tRunes: { value: getSharedRuneAtlas() },
      uColor: { value: new THREE.Color(colorHex) },
      uSides: { value: sides },
      uTurn: { value: 0 },
      uWritten: { value: 1.0 },
      uOpacity: { value: 0.78 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tRunes;
      uniform vec3 uColor;
      uniform float uSides;
      uniform float uTurn;
      uniform float uWritten;
      uniform float uOpacity;
      varying vec2 vLocal;
      ${PATCH_SIGIL_GLSL}
      void main() {
        float s = sigil(vLocal, uSides, uTurn, uWritten, 0.014);
        if (s < 0.02) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), clamp(s * 0.45, 0.0, 0.8));
        gl_FragColor = vec4(col * (1.15 + s * 0.5), clamp(s * uOpacity, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 12;

  return {
    mesh,
    material,
    setColor: (hex: number) => {
      material.uniforms.uColor.value.setHex(hex);
    },
    update: (elapsedSec: number, written = 1.0, opacity = 0.78) => {
      material.uniforms.uTurn.value = elapsedSec * 0.42;
      material.uniforms.uWritten.value = written;
      material.uniforms.uOpacity.value = opacity;
    },
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * Instanced Painterly Brush-Dab Sakura Canopy inspired directly by
 * `small-magic/src/paint.js` (`DAB_SHAPE` + outward crown normals + sun translucency).
 */
export interface PatchPainterlyCanopy {
  mesh: THREE.Mesh;
  update: (elapsedSec: number, sunDir?: THREE.Vector3) => void;
  dispose: () => void;
}

export function createPatchPainterlySakuraCanopy(
  centers: Array<{ x: number; y: number; z: number; radius: number }>,
  dabsPerCrown = 90,
): PatchPainterlyCanopy {
  const total = Math.max(1, centers.length * dabsPerCrown);
  const offsets = new Float32Array(total * 3);
  const crowns = new Float32Array(total * 3);
  const colors = new Float32Array(total * 4);
  const sizes = new Float32Array(total * 2);
  const seeds = new Float32Array(total * 2);

  const palette = [
    new THREE.Color(0xffc2d4),
    new THREE.Color(0xffd6e6),
    new THREE.Color(0xff9ebb),
    new THREE.Color(0xfff0f5),
    new THREE.Color(0xf48fb1),
  ];

  let s = 0x51a3c91f;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };

  let idx = 0;
  for (const c of centers) {
    for (let i = 0; i < dabsPerCrown; i++) {
      // Fibonacci-like spherical shell bias toward outer soft cloud volume
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const rNorm = Math.pow(rand(), 0.42);
      const sq = Math.sqrt(Math.max(0, 1 - u * u));
      const nx = sq * Math.cos(theta);
      const ny = u * 0.74 + 0.14;
      const nz = sq * Math.sin(theta);
      const nLen = Math.hypot(nx, ny, nz) || 1;

      const rad = c.radius * (0.45 + rNorm * 0.65);
      offsets[idx * 3] = c.x + (nx / nLen) * rad;
      offsets[idx * 3 + 1] = c.y + (ny / nLen) * rad * 0.78;
      offsets[idx * 3 + 2] = c.z + (nz / nLen) * rad;

      crowns[idx * 3] = nx / nLen;
      crowns[idx * 3 + 1] = ny / nLen;
      crowns[idx * 3 + 2] = nz / nLen;

      const col = palette[Math.floor(rand() * palette.length)];
      colors[idx * 4] = col.r;
      colors[idx * 4 + 1] = col.g;
      colors[idx * 4 + 2] = col.b;
      colors[idx * 4 + 3] = 0.45 + rNorm * 0.55; // inner -> outer occlusion

      const w = (0.58 + rand() * 0.52) * (c.radius * 0.34);
      sizes[idx * 2] = w;
      sizes[idx * 2 + 1] = w * (0.85 + rand() * 0.3);

      seeds[idx * 2] = rand() * Math.PI * 2;
      seeds[idx * 2 + 1] = rand();
      idx++;
    }
  }

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aCrown', new THREE.InstancedBufferAttribute(crowns, 3));
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(colors, 4));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));
  geo.instanceCount = total;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
      uSunCol: { value: new THREE.Color(0xfff1d6) },
      uSkyCol: { value: new THREE.Color(0x8899f0) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aOffset;
      attribute vec3 aCrown;
      attribute vec4 aCol;
      attribute vec2 aSize;
      attribute vec2 aSeed;
      varying vec2 vC;
      varying vec3 vN;
      varying vec4 vCol;
      varying float vSeed;
      varying vec3 vWorld;

      void main() {
        vec3 wp = aOffset;
        float sway = sin(uTime * 1.45 + aSeed.y * 12.0 + aOffset.x * 0.25) * 0.14;
        wp.x += sway;
        wp.y += cos(uTime * 1.85 + aSeed.y * 19.0) * 0.05;

        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        float ang = aSeed.x + sin(uTime * 1.2 + aSeed.y * 20.0) * 0.12;
        vec2 o = position.xy * aSize;
        mv.xy += vec2(cos(ang) * o.x - sin(ang) * o.y, sin(ang) * o.x + cos(ang) * o.y);

        vC = position.xy;
        vN = normalize(aCrown);
        vCol = aCol;
        vSeed = aSeed.y;
        vWorld = wp;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform vec3 uSunCol;
      uniform vec3 uSkyCol;
      varying vec2 vC;
      varying vec3 vN;
      varying vec4 vCol;
      varying float vSeed;
      varying vec3 vWorld;

      void main() {
        // Multi-petal painterly brush dab (adapted from small-magic/src/paint.js DAB_SHAPE)
        float dR = 2.0;
        float dTone = 0.0;
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          vec3 h = fract(sin(vec3(fi * 12.9898 + vSeed * 91.7, fi * 78.233 + vSeed * 47.3, fi * 37.719 + vSeed * 13.1)) * 43758.5453);
          vec2 q = vC - (h.xy - 0.5) * 0.92;
          float a = (h.z - 0.5) * 2.1;
          float ca = cos(a), sa = sin(a);
          q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
          float s = 0.34 + 0.15 * h.x;
          float y = q.y / s;
          float r = abs(y) < 1.0
            ? abs(q.x) / (s * 0.58 * pow(max(0.0, 1.0 - y * y), 0.65) + 0.006)
            : 2.0;
          if (r < dR) {
            dR = r;
            dTone = h.z * 2.0 - 1.0;
          }
        }
        if (dR > 1.0) discard;

        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        float sunL = smoothstep(-0.35, 0.68, dot(N, uSun)) * (0.45 + 0.55 * vCol.a);
        vec3 alb = vCol.rgb * (1.0 + 0.14 * dTone);
        // Warm sun + cool lavender sky (never muddy grey!)
        vec3 col = alb * (uSunCol * sunL * 0.92 + uSkyCol * (0.46 + 0.42 * (N.y * 0.5 + 0.5)));
        // Backlit sakura petal sun translucency glow
        col += alb * vec3(1.0, 0.88, 0.65) * pow(max(dot(-V, uSun), 0.0), 3.0) * vCol.a * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    update: (elapsedSec: number, sunDir?: THREE.Vector3) => {
      mat.uniforms.uTime.value = elapsedSec;
      if (sunDir) mat.uniforms.uSun.value.copy(sunDir).normalize();
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
