import * as THREE from 'three';

export interface GameMaterialLibrary {
  cobbleGround: THREE.MeshStandardMaterial;
  forestGround: THREE.MeshStandardMaterial;
  stoneWall: THREE.MeshStandardMaterial;
  wallMaria: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  stuccoTimber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  redwoodBark: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  foliagePainterly: THREE.MeshStandardMaterial;
  bannerCloth: THREE.MeshStandardMaterial;
  pennantRed: THREE.MeshStandardMaterial;
  pennantGold: THREE.MeshStandardMaterial;
  pennantCyan: THREE.MeshStandardMaterial;
  fountainWater: THREE.ShaderMaterial;
  canalWater: THREE.ShaderMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  vermilionWood: THREE.MeshStandardMaterial;
  pagodaTile: THREE.MeshStandardMaterial;
  ivoryMarble: THREE.MeshStandardMaterial;
  windmillSail: THREE.MeshStandardMaterial;
  jadeCrystal: THREE.MeshStandardMaterial;
  shojiGlow: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  // Upgraded Protagonist (Kael — Veilridge Umbral Hunter) materials
  scoutCloak: THREE.MeshStandardMaterial;
  scoutCloakPlain: THREE.MeshStandardMaterial;
  scoutJacket: THREE.MeshStandardMaterial;
  scoutShirt: THREE.MeshStandardMaterial;
  scoutWhiteShirt: THREE.MeshStandardMaterial;
  scoutCrimsonInner: THREE.MeshStandardMaterial;
  scoutTrousers: THREE.MeshStandardMaterial;
  scoutLeather: THREE.MeshStandardMaterial;
  scoutScarf: THREE.MeshStandardMaterial;
  scoutSkin: THREE.MeshStandardMaterial;
  scoutFace: THREE.MeshStandardMaterial;
  scoutFaceBlink: THREE.MeshStandardMaterial;
  scoutHair: THREE.MeshStandardMaterial;
  scoutHairSilver: THREE.MeshStandardMaterial;
  odmSteel: THREE.MeshPhysicalMaterial;
  bladeSteel: THREE.MeshPhysicalMaterial;
  bladeEdgeGlow: THREE.MeshStandardMaterial;
  aetherCore: THREE.MeshStandardMaterial;
  gasCanister: THREE.MeshPhysicalMaterial;
  brassAccent: THREE.MeshStandardMaterial;
  slashTrailTex: THREE.CanvasTexture;
  inkOutline: THREE.ShaderMaterial;
  characterInkOutline: THREE.ShaderMaterial;
  inkEdgeLine: THREE.LineBasicMaterial;
  aoContactDecal: THREE.MeshBasicMaterial;
  fallenPetalDecal: THREE.MeshBasicMaterial;
  crackDecal: THREE.MeshBasicMaterial;
  shrineRunner: THREE.MeshStandardMaterial;
  climbWallMat: THREE.MeshStandardMaterial;
  godRayMat: THREE.ShaderMaterial;
  // Playable Ashen Colossus (Titan Awakening Form) materials
  colossusSkin: THREE.MeshStandardMaterial;
  colossusFace: THREE.MeshStandardMaterial;
  colossusArmor: THREE.MeshStandardMaterial;
  colossusGlow: THREE.MeshStandardMaterial;
  // Hollowborn & Academy Master materials
  titanSkin: THREE.MeshStandardMaterial;
  titanSkinDark: THREE.MeshStandardMaterial;
  titanAbnormalSkin: THREE.MeshStandardMaterial;
  titanFaceStalker: THREE.MeshStandardMaterial;
  titanFaceAbnormal: THREE.MeshStandardMaterial;
  titanFaceBoss: THREE.MeshStandardMaterial;
  titanMuscle: THREE.MeshStandardMaterial;
  titanArmorPlate: THREE.MeshStandardMaterial;
  titanHair: THREE.MeshStandardMaterial;
  titanNapeGlow: THREE.MeshStandardMaterial;
  masterArmor: THREE.MeshStandardMaterial;
  masterCloak: THREE.MeshStandardMaterial;
  masterFace: THREE.MeshStandardMaterial;
  dummyWood: THREE.MeshStandardMaterial;
  dummyFace: THREE.MeshStandardMaterial;
  dummyTargetRed: THREE.MeshStandardMaterial;
  // Exploration Relics & Utility VFX
  relicCrystal: THREE.MeshStandardMaterial;
  relicRing: THREE.MeshStandardMaterial;
  relicBeam: THREE.MeshBasicMaterial;
  supplyCrate: THREE.MeshStandardMaterial;
  supplyBeacon: THREE.MeshBasicMaterial;
  lanternGlow: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  wireSteel: THREE.MeshStandardMaterial;
  updateWind: (dt: number, playerSpeed: number) => void;
  dispose: () => void;
}

interface CelWindConfig {
  time: { value: number };
  speed: { value: number };
  mode: 'cloth' | 'foliage';
  amp: number;
  freq?: number;
}

/**
 * Injects cohesive AAA 2D-in-3D Anime Cel-Shading:
 * - Crisp 3-step toon ramp with cool lavender-blue shadow tint & warm pale-gold/cream highlights
 * - High-readability Fresnel rim light (keeps Kael & enemies crisp at 78 m/s)
 * - Optional world-space procedural grime/moss/wear noise to break up ground & wall tiling
 * - Optional GPU vertex-shader cloth flutter / foliage wind-breathing
 */
function apply2DCelInkShader(
  mat: THREE.MeshStandardMaterial,
  rimHex: number,
  rimStrength = 0.36,
  shadowTintHex = 0x2c2b5e,
  hatchStrength = 0.14,
  wind?: CelWindConfig,
  worldGrimeStrength = 0.0,
): THREE.MeshStandardMaterial {
  const rimCol = new THREE.Color(rimHex);
  const shadowCol = new THREE.Color(shadowTintHex);
  const warmHighlightCol = new THREE.Color(0xfff4d6);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uShadowTint = { value: shadowCol };
    shader.uniforms.uHighlightTint = { value: warmHighlightCol };
    shader.uniforms.uHatchStrength = { value: hatchStrength };
    shader.uniforms.uGrimeStrength = { value: worldGrimeStrength };

    let vHeader = `varying vec3 vCelWorldPos;\n`;
    let vDeform = '';
    if (wind) {
      shader.uniforms.uWindTime = wind.time;
      shader.uniforms.uWindSpeed = wind.speed;
      shader.uniforms.uWindAmp = { value: wind.amp };
      shader.uniforms.uWindFreq = { value: wind.freq ?? 4.2 };
      vHeader += `uniform float uWindTime;\nuniform float uWindSpeed;\nuniform float uWindAmp;\nuniform float uWindFreq;\n`;
      vDeform =
        wind.mode === 'cloth'
          ? `
            float clothMask = clamp(1.0 - uv.y, 0.0, 1.0);
            float flutterRate = uWindTime * (4.2 + uWindSpeed * 0.16);
            float waveA = sin(flutterRate + position.y * uWindFreq + position.x * 3.1);
            float waveB = cos(flutterRate * 1.45 - position.x * 5.2 + position.y * 2.4);
            float amp = uWindAmp * (1.0 + uWindSpeed * 0.032) * clothMask * clothMask;
            transformed.z += (waveA * 0.72 + waveB * 0.28) * amp;
            transformed.x += waveB * amp * 0.42;
          `
          : `
            float swayT = uWindTime * 1.95;
            float breeze = sin(swayT + position.x * 0.75 + position.z * 0.65) * 0.65
                         + cos(swayT * 1.45 + position.y * 0.9) * 0.35;
            float crownLift = smoothstep(-0.3, 0.85, position.y);
            transformed.x += breeze * uWindAmp * crownLift;
            transformed.z += cos(swayT * 1.1 + position.x * 0.5) * uWindAmp * 0.6 * crownLift;
          `;
    }
    shader.vertexShader =
      vHeader +
      shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vDeform}`)
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvCelWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

    shader.fragmentShader =
      `varying vec3 vCelWorldPos;\nuniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform vec3 uShadowTint;\nuniform vec3 uHighlightTint;\nuniform float uHatchStrength;\nuniform float uGrimeStrength;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 celViewDir = normalize(vViewPosition);
        vec3 celNorm = normalize(normal);

        // Optional world-space organic grime/moss/wear noise to break up floor & wall tiling!
        if (uGrimeStrength > 0.001) {
          float g1 = sin(vCelWorldPos.x * 0.17 + cos(vCelWorldPos.z * 0.14) * 1.8) * cos(vCelWorldPos.z * 0.19 - vCelWorldPos.x * 0.11);
          float g2 = sin(vCelWorldPos.x * 0.62 - vCelWorldPos.z * 0.51 + vCelWorldPos.y * 0.42);
          float wearMask = smoothstep(0.18, 0.75, g1 * 0.65 + g2 * 0.35);
          float mossPatch = smoothstep(0.52, 0.88, -g1 * 0.7 + g2 * 0.3) * (1.0 - smoothstep(1.2, 4.2, vCelWorldPos.y));
          // Subtle base-wall ambient darkening near floor level (y < 1.8m)
          float baseAo = 1.0 - (1.0 - smoothstep(0.0, 1.65, vCelWorldPos.y)) * 0.16 * step(0.05, vCelWorldPos.y);
          vec3 wornTint = vec3(0.84, 0.81, 0.78);
          vec3 mossTint = vec3(0.56, 0.72, 0.52);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * wornTint, wearMask * uGrimeStrength);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * mossTint, mossPatch * uGrimeStrength * 0.68);
          gl_FragColor.rgb *= baseAo;
        }

        float rawLum = max(0.0001, dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)));

        // Crisp 3-Step Anime Toon Ramp (balanced rich contrast — never chalky/blown-out!)
        float band1 = smoothstep(0.18, 0.27, rawLum);
        float band2 = smoothstep(0.48, 0.58, rawLum);
        float band3 = smoothstep(0.78, 0.89, rawLum);
        float celLum = 0.14 + band1 * 0.25 + band2 * 0.22 + band3 * 0.13;

        vec3 baseChroma = gl_FragColor.rgb / rawLum;
        vec3 celRgb = baseChroma * mix(rawLum * 0.88, celLum, 0.82);

        // Cool blue/lavender shadow tint in shadow band
        float shadowMask = 1.0 - band1;
        celRgb = mix(celRgb, celRgb * 0.52 + uShadowTint * 0.48, shadowMask * 0.66);

        // Delicate warm sunlight lift on sunlit top band (no white washout)
        celRgb = mix(celRgb, celRgb * 0.92 + uHighlightTint * 0.08, band3 * 0.36);

        // Subtle anime diagonal ink-hatching in deepest shadows
        float hatchWave = sin((gl_FragCoord.x + gl_FragCoord.y) * 0.72);
        float hatchLine = smoothstep(0.58, 0.86, hatchWave);
        celRgb *= 1.0 - shadowMask * hatchLine * uHatchStrength;

        // Crisp stepped Fresnel rim highlight without triggering bloom blow-out
        float fresnel = 1.0 - clamp(dot(celViewDir, celNorm), 0.0, 1.0);
        float steppedRim = smoothstep(0.62, 0.76, fresnel);
        float inkRim = smoothstep(0.86, 0.96, fresnel) * 0.24;
        celRgb = celRgb * (1.0 - inkRim) + uRimColor * steppedRim * (uRimStrength * 0.62);

        // Clean anime color saturation lift
        float finalLum = dot(celRgb, vec3(0.299, 0.587, 0.114));
        celRgb = mix(vec3(finalLum), celRgb, 1.14);

        gl_FragColor.rgb = max(vec3(0.0), celRgb);
        #include <dithering_fragment>
        `,
      );
  };
  return mat;
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Hand-Inked 2D Anime Plaza Flagstones (rich sandstone + twilight lavender-slate tiles + crisp ink mortar)
 */
function drawAnimeCobbleTexture(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.fillStyle = '#1b1426'; // deep ink mortar
  ctx.fillRect(0, 0, s, s);

  const palette = ['#a49282', '#95847a', '#8c7d7c', '#ad9986', '#9a8a86'];
  const rows = 8;
  const rowH = s / rows;
  let seed = 4109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4;
    const colW = s / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const pad = 4;
      const fill = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = fill;
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      // Sunlit top-left 2D anime highlight bevel
      ctx.fillStyle = 'rgba(255, 236, 206, 0.32)';
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, 5);
      ctx.fillRect(x + pad, y + pad, 5, rowH - pad * 2);

      // Cool indigo bottom-right cel shadow bevel
      ctx.fillStyle = 'rgba(34, 24, 58, 0.34)';
      ctx.fillRect(x + pad, y + rowH - pad - 7, colW - pad * 2, 7);

      // Occasional crisp hand-inked crack / crosshatch accent
      if (rand() > 0.62) {
        ctx.strokeStyle = 'rgba(20, 14, 32, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + pad + 10, y + rowH - pad - 12);
        ctx.lineTo(x + pad + 26, y + rowH - pad - 24);
        ctx.moveTo(x + pad + 18, y + rowH - pad - 10);
        ctx.lineTo(x + pad + 34, y + rowH - pad - 22);
        ctx.stroke();
      }
    }
  }
}

/**
 * Hand-Inked 2D Anime Citadel Ashlar Masonry (rich warm limestone & mauve-slate blocks + crisp ink linework)
 */
function drawAnimeStoneWallTexture(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.fillStyle = '#181124'; // crisp black-violet ink mortar
  ctx.fillRect(0, 0, s, s);

  const palette = ['#b6a390', '#a89483', '#9d8c84', '#c0ad98', '#a3928d'];
  const rows = 8;
  const rowH = s / rows;
  let seed = 8821;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4;
    const colW = s / cols;
    const offset = (r % 2) * (colW * 0.45);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const pad = 3.5;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      // Painted upper sunlit lip
      ctx.fillStyle = 'rgba(255, 240, 214, 0.36)';
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, 5);

      // Cool painted lower cel band
      ctx.fillStyle = 'rgba(42, 30, 68, 0.32)';
      ctx.fillRect(x + pad, y + rowH - pad - 9, colW - pad * 2, 9);

      // Crisp manga ink hatching strokes on shadow side of selected blocks
      if (rand() > 0.55) {
        ctx.strokeStyle = 'rgba(22, 16, 34, 0.5)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(x + colW - pad - 12 - k * 8, y + rowH - pad - 4);
          ctx.lineTo(x + colW - pad - 4 - k * 8, y + rowH - pad - 16);
          ctx.stroke();
        }
      }
    }
  }
}

/**
 * Hand-Inked 2D Anime Terracotta Scalloped Roof Tiles (vibrant Ghibli/Demon-Slayer crimson-orange)
 */
function drawAnimeRoofTexture(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.fillStyle = '#c84b31';
  ctx.fillRect(0, 0, s, s);

  const rows = 8;
  const cols = 8;
  const rowH = s / rows;
  const colW = s / cols;
  const tones = ['#d95338', '#c8462f', '#e0633e', '#b93d2b', '#d45b36'];
  let seed = 3191;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, colW - 4, rowH - 2, [3, 3, 14, 14]);
      ctx.fill();

      // Sunlit golden-peach top crescent on each shingle
      ctx.fillStyle = 'rgba(255, 224, 168, 0.34)';
      ctx.fillRect(x + 6, y + 5, colW - 12, 6);

      // Crisp dark ink outline around every shingle
      ctx.strokeStyle = '#1d101c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, colW - 4, rowH - 2, [3, 3, 14, 14]);
      ctx.stroke();
    }
  }
}

/**
 * Studio-Grade 1024px Front-Projected Anime Protagonist Face (Kael)
 * Mapped cleanly across front hemisphere (no spherical UV distortion!)
 */
function drawAnimeHunterFace(ctx: CanvasRenderingContext2D, s: number): void {
  // Clean warm anime skin gradient (bright porcelain-peach forehead/cheeks, soft warm rose chin)
  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, '#fae0cc');
  bg.addColorStop(0.55, '#fce5d4');
  bg.addColorStop(0.85, '#f2ccb2');
  bg.addColorStop(1, '#e6b798');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  const cx = s * 0.5;
  const eyeY = s * 0.505;
  const eyeOff = s * 0.158;

  // Soft anime rosy cheek glow & nose-bridge ambient warmth
  for (const side of [-1, 1]) {
    const blush = ctx.createRadialGradient(
      cx + side * eyeOff * 1.18,
      eyeY + s * 0.115,
      s * 0.01,
      cx + side * eyeOff * 1.18,
      eyeY + s * 0.115,
      s * 0.1,
    );
    blush.addColorStop(0, 'rgba(235, 118, 112, 0.24)');
    blush.addColorStop(1, 'rgba(235, 118, 112, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx + side * eyeOff * 1.18, eyeY + s * 0.115, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Studio-Anime Shonen Eyes (bold winged upper lash, luminous crimson-amber iris, starlight catchlights!)
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeOff;
    const ew = s * 0.108;
    const eh = s * 0.084;

    // 1. Crisp sclera with subtle cool-lavender top shadow cast by eyelashes
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.95, eyeY + eh * 0.12);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.05, ex + side * ew * 1.02, eyeY - eh * 0.28);
    ctx.quadraticCurveTo(ex + side * ew * 0.72, eyeY + eh * 0.88, ex, eyeY + eh * 0.88);
    ctx.quadraticCurveTo(ex - side * ew * 0.72, eyeY + eh * 0.82, ex - side * ew * 0.95, eyeY + eh * 0.12);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Soft upper sclera lid shadow
    ctx.fillStyle = 'rgba(130, 125, 165, 0.22)';
    ctx.fillRect(ex - ew * 1.2, eyeY - eh * 1.1, ew * 2.4, eh * 0.65);

    // 2. Multi-layered luminous Crimson-to-Gold Anime Iris
    const irR = s * 0.064;
    const irisGrad = ctx.createLinearGradient(ex, eyeY - irR, ex, eyeY + irR);
    irisGrad.addColorStop(0.0, '#1f0714');
    irisGrad.addColorStop(0.28, '#991b1b');
    irisGrad.addColorStop(0.58, '#ef4444');
    irisGrad.addColorStop(0.84, '#f59e0b');
    irisGrad.addColorStop(1.0, '#fef08a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex - side * s * 0.004, eyeY + s * 0.004, irR * 0.94, irR * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp iris outer limbal ring
    ctx.strokeStyle = '#180814';
    ctx.lineWidth = s * 0.006;
    ctx.stroke();

    // Glowing lower golden anime crescent inside iris
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.82)';
    ctx.lineWidth = s * 0.009;
    ctx.beginPath();
    ctx.arc(ex - side * s * 0.004, eyeY + s * 0.01, irR * 0.68, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    // Deep centered anime pupil
    ctx.fillStyle = '#0c0512';
    ctx.beginPath();
    ctx.ellipse(ex - side * s * 0.004, eyeY + s * 0.004, irR * 0.42, irR * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iconic Dual Starlight Anime Specular Catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - s * 0.024, eyeY - s * 0.022, s * 0.019, s * 0.015, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + s * 0.022, eyeY + s * 0.022, s * 0.009, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Bold Tapered Winged Anime Upper Eyelash
    ctx.fillStyle = '#120e1c';
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 1.02, eyeY + eh * 0.16);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.24, ex + side * ew * 1.18, eyeY - eh * 0.42);
    ctx.lineTo(ex + side * ew * 1.0, eyeY - eh * 0.08);
    ctx.quadraticCurveTo(ex, eyeY - eh * 0.88, ex - side * ew * 0.88, eyeY + eh * 0.24);
    ctx.closePath();
    ctx.fill();

    // Subtle double-eyelid crease above eye
    ctx.strokeStyle = 'rgba(138, 86, 72, 0.55)';
    ctx.lineWidth = s * 0.005;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.65, eyeY - eh * 0.92);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.38, ex + side * ew * 0.72, eyeY - eh * 0.92);
    ctx.stroke();

    // Crisp lower outer lash accent
    ctx.strokeStyle = '#1b1426';
    ctx.lineWidth = s * 0.006;
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.45, eyeY + eh * 0.88);
    ctx.quadraticCurveTo(ex + side * ew * 0.3, eyeY + eh * 0.92, ex + side * ew * 0.85, eyeY + eh * 0.54);
    ctx.stroke();

    // 4. Fierce Tapered Anime Eyebrow
    ctx.fillStyle = '#191a2a';
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.96, eyeY - eh * 1.32);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.72, ex + side * ew * 1.08, eyeY - eh * 1.98);
    ctx.lineTo(ex + side * ew * 0.98, eyeY - eh * 1.72);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.48, ex - side * ew * 0.88, eyeY - eh * 1.15);
    ctx.closePath();
    ctx.fill();
  }

  // Diagonal healed scar across Kael's left cheek (viewer-right side) from Oakhaven
  ctx.strokeStyle = '#b45353';
  ctx.lineWidth = s * 0.011;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + eyeOff * 0.68, eyeY + s * 0.095);
  ctx.lineTo(cx + eyeOff * 1.56, eyeY + s * 0.195);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 224, 210, 0.55)';
  ctx.lineWidth = s * 0.004;
  ctx.beginPath();
  ctx.moveTo(cx + eyeOff * 0.72, eyeY + s * 0.088);
  ctx.lineTo(cx + eyeOff * 1.52, eyeY + s * 0.184);
  ctx.stroke();

  // Crisp Anime Triangle Nose Shadow & Nostril Dot
  ctx.fillStyle = 'rgba(176, 114, 92, 0.48)';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.006, eyeY + s * 0.075);
  ctx.lineTo(cx - s * 0.012, eyeY + s * 0.145);
  ctx.lineTo(cx + s * 0.018, eyeY + s * 0.15);
  ctx.closePath();
  ctx.fill();

  // Confident Anime Hunter Mouth (crisp dark line with tiny shadow under lower lip)
  ctx.strokeStyle = '#5c2d2a';
  ctx.lineWidth = s * 0.0085;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.068, eyeY + s * 0.235);
  ctx.quadraticCurveTo(cx - s * 0.01, eyeY + s * 0.244, cx + s * 0.068, eyeY + s * 0.228);
  ctx.stroke();

  ctx.fillStyle = 'rgba(176, 108, 92, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + s * 0.264, s * 0.032, s * 0.008, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Matching 1024px Natural Anime Blink Frame (crisp curved closed lashes)
 */
function drawAnimeHunterFaceBlink(ctx: CanvasRenderingContext2D, s: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, '#fae0cc');
  bg.addColorStop(0.55, '#fce5d4');
  bg.addColorStop(0.85, '#f2ccb2');
  bg.addColorStop(1, '#e6b798');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  const cx = s * 0.5;
  const eyeY = s * 0.515;
  const eyeOff = s * 0.168;

  for (const side of [-1, 1]) {
    const blush = ctx.createRadialGradient(
      cx + side * eyeOff * 1.18,
      eyeY + s * 0.115,
      s * 0.01,
      cx + side * eyeOff * 1.18,
      eyeY + s * 0.115,
      s * 0.1,
    );
    blush.addColorStop(0, 'rgba(235, 118, 112, 0.24)');
    blush.addColorStop(1, 'rgba(235, 118, 112, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx + side * eyeOff * 1.18, eyeY + s * 0.115, s * 0.1, 0, Math.PI * 2);
    ctx.fill();

    const ex = cx + side * eyeOff;
    const ew = s * 0.088;
    const eh = s * 0.068;

    ctx.strokeStyle = '#120e1c';
    ctx.lineWidth = s * 0.018;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.92, eyeY + eh * 0.15);
    ctx.quadraticCurveTo(ex, eyeY + eh * 0.55, ex + side * ew * 1.05, eyeY + eh * 0.02);
    ctx.stroke();

    ctx.fillStyle = '#191a2a';
    ctx.beginPath();
    ctx.moveTo(ex - side * ew * 0.96, eyeY - eh * 1.25);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.62, ex + side * ew * 1.08, eyeY - eh * 1.88);
    ctx.lineTo(ex + side * ew * 0.98, eyeY - eh * 1.64);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.4, ex - side * ew * 0.88, eyeY - eh * 1.08);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#b45353';
  ctx.lineWidth = s * 0.011;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + eyeOff * 0.68, eyeY + s * 0.095);
  ctx.lineTo(cx + eyeOff * 1.56, eyeY + s * 0.195);
  ctx.stroke();

  ctx.fillStyle = 'rgba(176, 114, 92, 0.48)';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.006, eyeY + s * 0.075);
  ctx.lineTo(cx - s * 0.012, eyeY + s * 0.145);
  ctx.lineTo(cx + s * 0.018, eyeY + s * 0.15);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#5c2d2a';
  ctx.lineWidth = s * 0.0085;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.068, eyeY + s * 0.235);
  ctx.quadraticCurveTo(cx - s * 0.01, eyeY + s * 0.244, cx + s * 0.068, eyeY + s * 0.228);
  ctx.stroke();
}

/**
 * Upgraded 512px Tailored Anime Hunter Combat Uniform (Midnight-Navy, Ivory Vest, Crimson Trim & Gold Piping)
 */
function drawHunterJacketTexture(ctx: CanvasRenderingContext2D, s: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#272f46');
  grad.addColorStop(0.55, '#1c2234');
  grad.addColorStop(1, '#121624');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle tailored fabric sheen seams
  for (let x = 0; x < s; x += 24) {
    ctx.fillStyle = x % 48 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 8, s);
  }

  const cx = s * 0.5;
  // Crisp ivory-cream pleated inner hunter shirt V-opening
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.095, 0);
  ctx.lineTo(cx + s * 0.095, 0);
  ctx.lineTo(cx + s * 0.055, s * 0.78);
  ctx.lineTo(cx - s * 0.055, s * 0.78);
  ctx.closePath();
  ctx.fill();

  // Crimson-red inner vest panels flanking the ivory shirt
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.145, 0);
  ctx.lineTo(cx - s * 0.088, 0);
  ctx.lineTo(cx - s * 0.052, s * 0.78);
  ctx.lineTo(cx - s * 0.095, s * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.145, 0);
  ctx.lineTo(cx + s * 0.088, 0);
  ctx.lineTo(cx + s * 0.052, s * 0.78);
  ctx.lineTo(cx + s * 0.095, s * 0.78);
  ctx.closePath();
  ctx.fill();

  // Sharp double-breasted gold piping & brass coat buttons
  ctx.strokeStyle = '#e5bd67';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.145, 0);
  ctx.lineTo(cx - s * 0.19, s * 0.36);
  ctx.lineTo(cx - s * 0.095, s * 0.76);
  ctx.moveTo(cx + s * 0.145, 0);
  ctx.lineTo(cx + s * 0.19, s * 0.36);
  ctx.lineTo(cx + s * 0.095, s * 0.76);
  ctx.stroke();

  ctx.fillStyle = '#f3d17c';
  for (let i = 0; i < 4; i++) {
    const by = s * (0.2 + i * 0.15);
    ctx.beginPath();
    ctx.arc(cx - s * 0.135, by, 5, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.135, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted waist cinch belt & ornate golden crest buckle
  ctx.fillStyle = '#241714';
  ctx.fillRect(0, s * 0.77, s, s * 0.15);
  ctx.fillStyle = '#e5bd67';
  ctx.fillRect(0, s * 0.76, s, 4);
  ctx.fillRect(0, s * 0.92, s, 4);
  ctx.fillRect(cx - 22, s * 0.78, 44, s * 0.13);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(cx - 12, s * 0.805, 24, s * 0.08);
}

/**
 * Upgraded 512px Veilridge Midnight-Obsidian Cloak with Gold Filigree & Ashen Vow Shattered-Eclipse Crest
 */
function drawHunterCloakTexture(ctx: CanvasRenderingContext2D, s: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#22283d');
  g.addColorStop(0.55, '#181c2c');
  g.addColorStop(1, '#10121e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Crisp anime vertical cloth pleat shading
  for (let x = 0; x < s; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(180,200,255,0.045)';
    ctx.fillRect(x, 0, 14, s);
  }

  // Ornate Crimson & Gold Lower Border Band
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, s - 42, s, 28);
  ctx.fillStyle = '#e8c166';
  ctx.fillRect(0, s - 46, s, 6);
  ctx.fillRect(0, s - 14, s, 6);
  // Repeating gold chevron embroidery inside the crimson border
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  for (let x = 12; x < s; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x - 10, s - 28);
    ctx.lineTo(x, s - 36);
    ctx.lineTo(x + 10, s - 28);
    ctx.lineTo(x, s - 20);
    ctx.closePath();
    ctx.stroke();
  }

  // Iconic Ashen Vow Gold & Crimson Shattered-Eclipse Back Crest
  ctx.save();
  ctx.translate(s * 0.5, s * 0.42);

  // Outer gilded winged diamond
  ctx.strokeStyle = '#e8c166';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -116);
  ctx.lineTo(92, 0);
  ctx.lineTo(0, 122);
  ctx.lineTo(-92, 0);
  ctx.closePath();
  ctx.stroke();

  // Inner fine gold frame
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.lineTo(74, 0);
  ctx.lineTo(0, 102);
  ctx.lineTo(-74, 0);
  ctx.closePath();
  ctx.stroke();

  // Radiant crimson eclipse core
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(0, -4, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#181c2c';
  ctx.beginPath();
  ctx.arc(0, -18, 31, 0, Math.PI * 2);
  ctx.fill();

  // Gleaming twin crossed Riftblades slashing through the crest
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-68, 76);
  ctx.lineTo(62, -82);
  ctx.lineTo(74, -70);
  ctx.lineTo(-56, 86);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(68, 76);
  ctx.lineTo(-62, -82);
  ctx.lineTo(-74, -70);
  ctx.lineTo(56, 86);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Playable Ashen Colossus Volcanic Charred-Obsidian Hide with Glowing Molten Veins
 */
function drawColossusSkinTexture(ctx: CanvasRenderingContext2D, s: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#2a2426');
  g.addColorStop(0.5, '#1d181a');
  g.addColorStop(1, '#120e10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Sculpted muscular charcoal armor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(s * 0.34, s * 0.28, s * 0.14, s * 0.09, 0.14, 0, Math.PI * 2);
  ctx.ellipse(s * 0.66, s * 0.28, s * 0.14, s * 0.09, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // Glowing molten crimson-gold magma fissures across ribcage & core!
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const y = s * (0.2 + i * 0.12);
    ctx.beginPath();
    ctx.moveTo(s * 0.16, y);
    ctx.quadraticCurveTo(s * 0.5, y + s * 0.05, s * 0.84, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 48, y + 36);
    ctx.stroke();
  }
}

function drawColossusFaceTexture(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.fillStyle = '#1b1619';
  ctx.fillRect(0, 0, s, s);

  const cx = s * 0.5;
  const eyeY = s * 0.44;
  const eyeOff = s * 0.1;

  // Bone-white angular warrior mask plates
  ctx.fillStyle = '#d6cbb8';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.24, s * 0.18);
  ctx.lineTo(cx + s * 0.24, s * 0.18);
  ctx.lineTo(cx + s * 0.2, s * 0.54);
  ctx.lineTo(cx, s * 0.62);
  ctx.lineTo(cx - s * 0.2, s * 0.54);
  ctx.closePath();
  ctx.fill();

  // Glowing molten-gold furnace eye slits
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeOff;
    ctx.fillStyle = '#12080a';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, s * 0.068, s * 0.036, side * -0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, s * 0.044, s * 0.018, side * -0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fiery jagged volcanic jaw
  ctx.fillStyle = '#9a3412';
  ctx.beginPath();
  ctx.ellipse(cx, s * 0.72, s * 0.2, s * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  for (let i = 0; i < 8; i++) {
    const tx = cx - s * 0.15 + (i / 7) * s * 0.3;
    ctx.beginPath();
    ctx.moveTo(tx - 10, s * 0.66);
    ctx.lineTo(tx, s * 0.74);
    ctx.lineTo(tx + 10, s * 0.66);
    ctx.fill();
  }
}

/**
 * Original Dark-Fantasy Hollowborn Monster Skin (Ash-Obsidian & Crimson Fissure Veins)
 */
function drawHollowbornSkinTexture(
  ctx: CanvasRenderingContext2D,
  s: number,
  baseHex: string,
  shadowHex: string,
  veinHex: string,
): void {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, baseHex);
  g.addColorStop(0.55, baseHex);
  g.addColorStop(1, shadowHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Gaunt ribcage striations
  ctx.strokeStyle = shadowHex;
  ctx.lineWidth = s * 0.022;
  for (let i = 0; i < 5; i++) {
    const y = s * (0.28 + i * 0.11);
    ctx.beginPath();
    ctx.moveTo(s * 0.2, y);
    ctx.quadraticCurveTo(s * 0.5, y + s * 0.04, s * 0.8, y);
    ctx.stroke();
  }

  // Cracked ember-vein fissures
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = veinHex;
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 28; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + (Math.random() - 0.5) * 45,
      y + 24,
      x + (Math.random() - 0.5) * 40,
      y + 58,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
}

function drawHollowbornFaceTexture(
  ctx: CanvasRenderingContext2D,
  s: number,
  variant: 'stalker' | 'reaver' | 'sovereign' | 'construct' | 'master',
): void {
  const cx = s * 0.5;
  const eyeY = s * 0.44;
  const eyeOff = s * 0.095;

  if (variant === 'construct') {
    // Forged dark-oak & riveted iron Veilridge training construct
    ctx.fillStyle = '#474c58';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#1e222b';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, s - 40, s - 40);
    // Painted glowing crimson practice visor
    ctx.fillStyle = '#11131a';
    ctx.fillRect(cx - s * 0.22, eyeY - s * 0.06, s * 0.44, s * 0.12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - s * 0.18, eyeY - s * 0.025, s * 0.36, s * 0.05);
    return;
  }

  if (variant === 'master') {
    // Gilded Veilridge Academy Master War-Mask (obsidian & gold crest with blazing violet eyes)
    ctx.fillStyle = '#18141c';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#d4af5f';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.22, s * 0.16);
    ctx.lineTo(cx + s * 0.22, s * 0.16);
    ctx.lineTo(cx + s * 0.16, s * 0.72);
    ctx.lineTo(cx, s * 0.86);
    ctx.lineTo(cx - s * 0.16, s * 0.72);
    ctx.closePath();
    ctx.fill();

    // Dark obsidian visor band
    ctx.fillStyle = '#100c14';
    ctx.fillRect(cx - s * 0.22, eyeY - s * 0.05, s * 0.44, s * 0.1);
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeOff;
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, s * 0.045, s * 0.018, side * -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Hollowborn ash-bone mask face with glowing hollow eye slits
  ctx.fillStyle =
    variant === 'sovereign' ? '#d8ccb4' : variant === 'reaver' ? '#584852' : '#73686a';
  ctx.fillRect(0, 0, s, s);

  if (variant === 'sovereign') {
    // Abyssal Sovereign glowing crimson jaw & obsidian crown splits
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(cx - s * 0.22, s * 0.54, s * 0.44, s * 0.34);
    ctx.strokeStyle = '#1f1619';
    ctx.lineWidth = 8;
    ctx.strokeRect(cx - s * 0.24, s * 0.16, s * 0.48, s * 0.36);
  }

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeOff;
    ctx.fillStyle = '#12080a';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, s * 0.068, s * 0.044, side * 0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle =
      variant === 'sovereign' ? '#fbbf24' : variant === 'reaver' ? '#c084fc' : '#ef4444';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, s * 0.038, s * 0.018, side * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jagged bone mask maw
  const mouthY = s * 0.69;
  const mouthW = variant === 'reaver' ? s * 0.23 : s * 0.18;
  const mouthH = variant === 'reaver' ? s * 0.1 : s * 0.075;
  ctx.fillStyle = '#24080c';
  ctx.beginPath();
  ctx.ellipse(cx, mouthY, mouthW, mouthH, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e5dcc8';
  for (let i = 0; i < 8; i++) {
    const tx = cx - mouthW * 0.8 + (i / 7) * mouthW * 1.6;
    ctx.fillRect(tx - 6, mouthY - mouthH * 0.65, 10, mouthH * 0.58);
    ctx.fillRect(tx - 6, mouthY + mouthH * 0.1, 10, mouthH * 0.5);
  }
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): GameMaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared live wind uniforms driving cloth ripple, banners, pennants, foliage breathing, and water ripples
  const windTime = { value: 0 };
  const windSpeed = { value: 6 };

  // Bespoke 512px Hand-Inked 2D Anime Illustrated World Textures (zero photoreal clash!)
  const cobbleMap = track(makeCanvasTexture(512, drawAnimeCobbleTexture, true, 54, 54, maxAniso));
  const stoneMap = track(makeCanvasTexture(512, drawAnimeStoneWallTexture, true, 2.0, 1.8, maxAniso));
  const wallMariaMap = track(makeCanvasTexture(512, drawAnimeStoneWallTexture, true, 2.4, 3.6, maxAniso));
  const roofMap = track(makeCanvasTexture(512, drawAnimeRoofTexture, true, 2.4, 2.0, maxAniso));
  const slateRoofMap = track(
    makeCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#314c70';
        ctx.fillRect(0, 0, s, s);
        const rows = 8;
        const cols = 8;
        const rowH = s / rows;
        const colW = s / cols;
        const tones = ['#385880', '#2d476b', '#41658f', '#263c5c', '#3c5d87'];
        let seed = 7741;
        const rand = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let r = 0; r < rows; r++) {
          const y = r * rowH;
          const offset = (r % 2) * (colW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * colW + offset;
            ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
            ctx.beginPath();
            ctx.roundRect(x + 2, y + 2, colW - 4, rowH - 2, [3, 3, 12, 12]);
            ctx.fill();
            ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
            ctx.fillRect(x + 6, y + 5, colW - 12, 5);
            ctx.strokeStyle = '#11162a';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.roundRect(x + 2, y + 2, colW - 4, rowH - 2, [3, 3, 12, 12]);
            ctx.stroke();
          }
        }
      },
      true,
      2.4,
      2.0,
      maxAniso,
    ),
  );

  // Stylized Cel-Shaded Fountain Water Shader with concentric foam ripples
  const fountainWaterMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: windTime,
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
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ripple = sin(r * 22.0 - uTime * 4.5);
          float foamRing = smoothstep(0.62, 0.84, ripple) * (1.0 - smoothstep(0.75, 0.98, r));
          float edgeFoam = smoothstep(0.84, 0.96, r);
          float centerFoam = 1.0 - smoothstep(0.14, 0.28, r);
          vec3 deepCol = vec3(0.08, 0.45, 0.68);
          vec3 brightCol = vec3(0.22, 0.78, 0.94);
          float celBand = smoothstep(0.32, 0.56, r + sin(uTime * 1.8 + p.x * 4.0) * 0.08);
          vec3 col = mix(brightCol, deepCol, celBand);
          float foam = clamp(foamRing * 0.6 + edgeFoam * 0.85 + centerFoam * 0.75, 0.0, 1.0);
          col = mix(col, vec3(0.92, 0.99, 1.0), foam);
          gl_FragColor = vec4(col, 0.92);
        }
      `,
      transparent: true,
    }),
  );

  // Stylized Cel-Shaded Canal & Reflecting Pool Water Shader (works on rectangles AND circles!)
  const canalWaterMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: windTime,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          float waveA = sin(vWorldPos.z * 0.55 - uTime * 2.4 + sin(vWorldPos.x * 0.6) * 1.4);
          float waveB = cos(vWorldPos.x * 0.85 + vWorldPos.z * 0.28 + uTime * 1.9);
          float band = smoothstep(0.15, 0.42, waveA * 0.6 + waveB * 0.4);
          float sparkle = smoothstep(0.76, 0.88, waveA * waveB + 0.15);
          float edgeFoam = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
          vec3 deepWater = vec3(0.08, 0.34, 0.58);
          vec3 midWater = vec3(0.16, 0.62, 0.84);
          vec3 col = mix(deepWater, midWater, band);
          col = mix(col, vec3(0.86, 0.98, 1.0), clamp(sparkle * 0.72 + edgeFoam * 0.55, 0.0, 1.0));
          gl_FragColor = vec4(col, 0.94);
        }
      `,
      transparent: true,
    }),
  );

  // High-res 1024px Studio Anime Face + 512px Character, Colossus & Enemy textures
  const scoutFaceTex = track(makeCanvasTexture(1024, drawAnimeHunterFace, true, 1, 1, maxAniso));
  const scoutFaceBlinkTex = track(makeCanvasTexture(1024, drawAnimeHunterFaceBlink, true, 1, 1, maxAniso));
  const scoutJacketTex = track(makeCanvasTexture(512, drawHunterJacketTexture, true, 1, 1, maxAniso));
  const cloakMap = track(makeCanvasTexture(512, drawHunterCloakTexture, true, 1, 1, maxAniso));

  const colossusSkinTex = track(makeCanvasTexture(512, drawColossusSkinTexture, true, 1, 1, maxAniso));
  const colossusFaceTex = track(makeCanvasTexture(512, drawColossusFaceTexture, true, 1, 1, maxAniso));

  const titanSkinTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornSkinTexture(ctx, s, '#6d6266', '#33292d', '#dc2626'), true, 1, 1, maxAniso),
  );
  const titanDarkTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornSkinTexture(ctx, s, '#473c40', '#21191c', '#f97316'), true, 1, 1, maxAniso),
  );
  const titanAbnTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornSkinTexture(ctx, s, '#52415c', '#251a2e', '#c084fc'), true, 1, 1, maxAniso),
  );

  const titanFaceStalkerTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornFaceTexture(ctx, s, 'stalker'), true, 1, 1, maxAniso),
  );
  const titanFaceAbnormalTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornFaceTexture(ctx, s, 'reaver'), true, 1, 1, maxAniso),
  );
  const titanFaceBossTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornFaceTexture(ctx, s, 'sovereign'), true, 1, 1, maxAniso),
  );
  const masterFaceTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornFaceTexture(ctx, s, 'master'), true, 1, 1, maxAniso),
  );
  const dummyFaceTex = track(
    makeCanvasTexture(512, (ctx, s) => drawHollowbornFaceTexture(ctx, s, 'construct'), true, 1, 1, maxAniso),
  );

  const slashTrailTex = track(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const grad = ctx.createLinearGradient(0, 0, s, 0);
        grad.addColorStop(0, 'rgba(192,132,252,0)');
        grad.addColorStop(0.45, 'rgba(248,113,113,0.55)');
        grad.addColorStop(0.86, 'rgba(255,255,255,0.92)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, s * 0.2, s, s * 0.6);
      },
      true,
      1,
      1,
      1,
    ),
  );

  const barkMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#3b2b36';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 64; i++) {
          const x = (i / 64) * s;
          ctx.fillStyle = i % 3 === 0 ? '#18111e' : i % 2 === 0 ? '#543f48' : '#2b1e2a';
          ctx.fillRect(x, 0, 3 + (i % 4), s);
        }
      },
      true,
      2,
      6,
      maxAniso,
    ),
  );

  const forestFloorMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#2b4d3e';
        ctx.fillRect(0, 0, s, s);
        const tones = ['#213e34', '#386349', '#4a7a52', '#1d322c'];
        let seed = 5511;
        const rand = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < 240; i++) {
          ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
          ctx.beginPath();
          ctx.arc(rand() * s, rand() * s, 5 + rand() * 10, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      true,
      36,
      36,
      maxAniso,
    ),
  );

  // Hand-inked warm-parchment anime plaster with bold espresso timber framing & comic eave shadow
  const stuccoMap = track(
    makeCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#d8c7ae';
        ctx.fillRect(0, 0, s, s);
        // Subtle warm cel-painted upper shadow band under timber beam
        ctx.fillStyle = 'rgba(72, 52, 98, 0.22)';
        ctx.fillRect(0, 24, s, 32);
        ctx.fillRect(0, s / 2 + 12, s, 26);

        // Bold dark-walnut timber beams + crisp black ink outlines
        const drawBeam = (x: number, y: number, w: number, h: number) => {
          ctx.fillStyle = '#33221f';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#120c18';
          ctx.lineWidth = 4;
          ctx.strokeRect(x, y, w, h);
        };
        drawBeam(0, 0, s, 26);
        drawBeam(0, s - 26, s, 26);
        drawBeam(0, s / 2 - 13, s, 26);
        drawBeam(0, 0, 26, s);
        drawBeam(s - 26, 0, 26, s);
        drawBeam(s / 2 - 13, 0, 26, s);

        // Diagonal Tudor cross-braces with crisp ink edges
        ctx.strokeStyle = '#120c18';
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.moveTo(26, s / 2);
        ctx.lineTo(s / 2, 26);
        ctx.moveTo(s - 26, s / 2);
        ctx.lineTo(s / 2, 26);
        ctx.stroke();

        ctx.strokeStyle = '#33221f';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(26, s / 2);
        ctx.lineTo(s / 2, 26);
        ctx.moveTo(s - 26, s / 2);
        ctx.lineTo(s / 2, 26);
        ctx.stroke();
      },
      true,
      2,
      2,
      maxAniso,
    ),
  );

  const shadowTex = track(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(0,0,0,0.65)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.3)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      },
      false,
      1,
      1,
      1,
    ),
  );

  const woodMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#535866';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 48; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(24,28,38,0.28)' : 'rgba(180,192,210,0.14)';
          ctx.fillRect(0, i * 5.4, s, 2.4);
        }
      },
      true,
      1,
      1,
      maxAniso,
    ),
  );

  // Hand-painted dappled anime foliage canopy texture (organic circular leaf dabs)
  const foliagePainterlyMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#2e593a';
        ctx.fillRect(0, 0, s, s);
        const tones = ['#21452d', '#2f613d', '#437c47', '#61994e', '#8bb858', '#a8cc65'];
        let seed = 1337;
        const nextR = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < 620; i++) {
          ctx.fillStyle = tones[Math.floor(nextR() * tones.length)];
          const x = nextR() * s;
          const y = nextR() * s;
          const r = 4.5 + nextR() * 8.5;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      true,
      3,
      3,
      maxAniso,
    ),
  );

  // Ornate Veilridge Academy crimson & gold war-banner cloth texture
  const bannerMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, 0, s);
        g.addColorStop(0, '#881337');
        g.addColorStop(0.6, '#641028');
        g.addColorStop(1, '#2f0b17');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);

        // Gold braided border trim
        ctx.strokeStyle = '#e2b85c';
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, s - 28, s - 28);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(22, 22, s - 44, s - 44);

        // Centered shattered eclipse & twin blade Academy sigil
        ctx.save();
        ctx.translate(s * 0.5, s * 0.45);
        ctx.strokeStyle = '#f3cc73';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(48, 0);
        ctx.lineTo(0, 68);
        ctx.lineTo(-48, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, -2, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#530e22';
        ctx.beginPath();
        ctx.arc(6, -6, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-36, 42);
        ctx.lineTo(36, -42);
        ctx.moveTo(36, 42);
        ctx.lineTo(-36, -42);
        ctx.stroke();
        ctx.restore();
      },
      true,
      1,
      1,
      maxAniso,
    ),
  );

  // Hand-painted dappled anime Sakura blossom texture (creamy-white, blush pink, rose-plum dabs)
  const sakuraBlossomMap = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#f8a8c8';
        ctx.fillRect(0, 0, s, s);
        const tones = ['#ffdbe9', '#fff1f7', '#f79ec2', '#ec77a8', '#d45a8f', '#ffcadf'];
        let seed = 7919;
        const nextR = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < 650; i++) {
          ctx.fillStyle = tones[Math.floor(nextR() * tones.length)];
          const x = nextR() * s;
          const y = nextR() * s;
          const r = 3.5 + nextR() * 8.5;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      true,
      2,
      2,
      maxAniso,
    ),
  );

  // Soft dark Contact Ambient Occlusion base decal (grounds every building, pillar & tree!)
  const aoContactTex = track(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.18, s / 2, s / 2, s * 0.5);
        g.addColorStop(0, 'rgba(24, 18, 48, 0.58)');
        g.addColorStop(0.55, 'rgba(24, 18, 48, 0.32)');
        g.addColorStop(1, 'rgba(24, 18, 48, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      },
      false,
      1,
      1,
      1,
    ),
  );

  // Fallen cherry-blossom petal cluster decal texture for courtyard floors
  const fallenPetalTex = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        let seed = 4481;
        const rand = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        const petalCols = ['#ffc2dc', '#ff9ec7', '#ffe4f0', '#f472b6'];
        for (let i = 0; i < 95; i++) {
          const ang = rand() * Math.PI * 2;
          const rad = Math.pow(rand(), 0.65) * (s * 0.44);
          const x = s / 2 + Math.cos(ang) * rad;
          const y = s / 2 + Math.sin(ang) * rad;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rand() * Math.PI * 2);
          ctx.fillStyle = petalCols[Math.floor(rand() * petalCols.length)];
          ctx.beginPath();
          ctx.ellipse(0, 0, 4 + rand() * 5, 2 + rand() * 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      },
      true,
      1,
      1,
      maxAniso,
    ),
  );

  // Hand-inked cobblestone fracture & wear patch decal
  const crackDecalTex = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const g = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s * 0.48);
        g.addColorStop(0, 'rgba(30, 24, 52, 0.34)');
        g.addColorStop(1, 'rgba(30, 24, 52, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(18, 13, 30, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let b = 0; b < 5; b++) {
          const a = (b / 5) * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(s / 2, s / 2);
          ctx.lineTo(s / 2 + Math.cos(a) * 42, s / 2 + Math.sin(a) * 42);
          ctx.lineTo(s / 2 + Math.cos(a + 0.28) * 86, s / 2 + Math.sin(a + 0.28) * 86);
          ctx.stroke();
        }
      },
      true,
      1,
      1,
      maxAniso,
    ),
  );

  // Ornate crimson & gold woven Shrine Carpet Runner texture
  const shrineRunnerTex = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#991b2e';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(10, 0, 12, s);
        ctx.fillRect(s - 22, 0, 12, s);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(26, 0, 4, s);
        ctx.fillRect(s - 30, 0, 4, s);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.lineWidth = 4;
        for (let y = 16; y < s; y += 64) {
          ctx.beginPath();
          ctx.moveTo(s / 2, y);
          ctx.lineTo(s / 2 + 34, y + 26);
          ctx.lineTo(s / 2, y + 52);
          ctx.lineTo(s / 2 - 34, y + 26);
          ctx.closePath();
          ctx.stroke();
        }
      },
      true,
      1,
      8,
      maxAniso,
    ),
  );

  // Dojo Wall-Stand / Wall-Run Monolith texture with glowing gold climb-chevrons
  const climbWallTex = track(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#3c3147';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y += 32) {
          ctx.fillStyle = y % 64 === 0 ? '#4d3f5c' : '#31273b';
          ctx.fillRect(0, y, s, 28);
          ctx.fillStyle = '#181124';
          ctx.fillRect(0, y + 28, s, 4);
        }
        // Bright gold painted grip chevrons pointing upward
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        for (let y = 44; y < s; y += 64) {
          ctx.beginPath();
          ctx.moveTo(s * 0.28, y + 22);
          ctx.lineTo(s * 0.5, y);
          ctx.lineTo(s * 0.72, y + 22);
          ctx.stroke();
        }
      },
      true,
      1,
      2,
      maxAniso,
    ),
  );

  // Screen-Space Distance-Clamped Ink Outline Shader (never blobby close-up, never noisy far away!)
  const inkOutlineMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uOutlineColor: { value: new THREE.Color(0x120c22) },
        uThicknessScale: { value: 0.0046 },
        uMinThickness: { value: 0.012 },
        uMaxThickness: { value: 0.14 },
        uFadeStart: { value: 92.0 },
        uFadeEnd: { value: 165.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uThicknessScale;
        uniform float uMinThickness;
        uniform float uMaxThickness;
        varying float vCamDist;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          float camDist = distance(cameraPosition, worldPos.xyz);
          vCamDist = camDist;
          float extrude = clamp(camDist * uThicknessScale, uMinThickness, uMaxThickness);
          vec3 displaced = position + normalize(normal) * extrude;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uOutlineColor;
        uniform float uFadeStart;
        uniform float uFadeEnd;
        varying float vCamDist;
        void main() {
          float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, vCamDist);
          if (fade < 0.06) discard;
          gl_FragColor = vec4(uOutlineColor, fade);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: true,
    }),
  );

  // Razor-thin Studio Anime Character Ink Linework (zero close-up bloat on face, hair & hands!)
  const characterInkOutlineMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uOutlineColor: { value: new THREE.Color(0x181028) },
        uThicknessScale: { value: 0.00145 },
        uMinThickness: { value: 0.0038 },
        uMaxThickness: { value: 0.015 },
      },
      vertexShader: /* glsl */ `
        uniform float uThicknessScale;
        uniform float uMinThickness;
        uniform float uMaxThickness;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          float camDist = distance(cameraPosition, worldPos.xyz);
          float extrude = clamp(camDist * uThicknessScale, uMinThickness, uMaxThickness);
          vec3 displaced = position + normalize(normal) * extrude;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uOutlineColor;
        void main() {
          gl_FragColor = vec4(uOutlineColor, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: true,
    }),
  );

  // Volumetric-style translucent Golden Sun Shafts (God Rays) streaming past Sanctuary towers!
  const godRayMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: windTime,
        uColor: { value: new THREE.Color(0xfff1c2) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float edgeSoft = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.65);
          float vertFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float shimmer = 0.82 + 0.18 * sin(uTime * 0.85 + vUv.x * 12.0);
          float alpha = edgeSoft * vertFade * shimmer * 0.068;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  return {
    cobbleGround: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: cobbleMap,
          roughness: 0.92,
          metalness: 0.0,
        }),
        0xffe7c2,
        0.1,
        0x36366e,
        0.1,
        undefined,
        0.58,
      ),
    ),
    forestGround: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: forestFloorMap,
          roughness: 0.94,
          metalness: 0.0,
        }),
        0x8ee6a8,
        0.12,
        0x1d3452,
        0.12,
        undefined,
        0.52,
      ),
    ),
    stoneWall: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: stoneMap,
          roughness: 0.88,
          metalness: 0.0,
        }),
        0xffe4bd,
        0.18,
        0x353266,
        0.16,
        undefined,
        0.48,
      ),
    ),
    wallMaria: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xe8dfd5,
          map: wallMariaMap,
          roughness: 0.9,
          metalness: 0.0,
        }),
        0xffd7b0,
        0.16,
        0x302e62,
        0.18,
        undefined,
        0.44,
      ),
    ),
    terracottaRoof: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: roofMap,
          roughness: 0.78,
          metalness: 0.02,
        }),
        0xffdc9c,
        0.34,
        0x481a38,
        0.18,
      ),
    ),
    slateRoof: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: slateRoofMap,
          roughness: 0.76,
          metalness: 0.05,
        }),
        0xbae6fd,
        0.36,
        0x1a1e48,
        0.18,
      ),
    ),
    stuccoTimber: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: stuccoMap,
          roughness: 0.88,
          metalness: 0.0,
        }),
        0xfff2d2,
        0.22,
        0x322652,
        0.18,
      ),
    ),
    darkTimber: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x342422,
          roughness: 0.85,
          metalness: 0.02,
        }),
        0xe5b884,
        0.24,
        0x191229,
        0.2,
      ),
    ),
    redwoodBark: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: barkMap,
          roughness: 0.9,
          metalness: 0.0,
        }),
        0xd9a88c,
        0.22,
        0x1d142c,
        0.22,
      ),
    ),
    foliageGreen: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x32694c,
          map: foliagePainterlyMap,
          roughness: 0.86,
          metalness: 0.0,
        }),
        0xa7f3a0,
        0.36,
        0x162f3e,
        0.16,
        { time: windTime, speed: windSpeed, mode: 'foliage', amp: 0.24 },
      ),
    ),
    foliagePainterly: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: foliagePainterlyMap,
          roughness: 0.82,
          metalness: 0.0,
        }),
        0xe8f986,
        0.44,
        0x1b3746,
        0.14,
        { time: windTime, speed: windSpeed, mode: 'foliage', amp: 0.28 },
      ),
    ),
    bannerCloth: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: bannerMap,
          roughness: 0.72,
          metalness: 0.04,
          side: THREE.DoubleSide,
        }),
        0xfde047,
        0.38,
        0x36102b,
        0.14,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.26, freq: 1.4 },
      ),
    ),
    pennantRed: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xe11d48,
          roughness: 0.68,
          side: THREE.DoubleSide,
        }),
        0xfda4af,
        0.45,
        0x4c0d29,
        0.12,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.22, freq: 3.4 },
      ),
    ),
    pennantGold: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          roughness: 0.64,
          side: THREE.DoubleSide,
        }),
        0xfef08a,
        0.48,
        0x522114,
        0.1,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.22, freq: 3.8 },
      ),
    ),
    pennantCyan: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          roughness: 0.66,
          side: THREE.DoubleSide,
        }),
        0xa5f3fc,
        0.48,
        0x142c4a,
        0.1,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.22, freq: 3.6 },
      ),
    ),
    fountainWater: fountainWaterMat,
    canalWater: canalWaterMat,
    sakuraBlossom: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: sakuraBlossomMap,
          roughness: 0.82,
          metalness: 0.0,
        }),
        0xfff5fa,
        0.58,
        0x843b70,
        0.08,
        { time: windTime, speed: windSpeed, mode: 'foliage', amp: 0.24 },
      ),
    ),
    vermilionWood: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xd93829,
          roughness: 0.56,
          metalness: 0.06,
        }),
        0xfdba74,
        0.44,
        0x4c101b,
        0.16,
      ),
    ),
    pagodaTile: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x26344f,
          map: slateRoofMap,
          roughness: 0.52,
          metalness: 0.16,
        }),
        0x93c5fd,
        0.48,
        0x11152b,
        0.18,
      ),
    ),
    ivoryMarble: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xe6dcc8,
          roughness: 0.56,
          metalness: 0.04,
        }),
        0xfff8e7,
        0.34,
        0x4e4b73,
        0.14,
      ),
    ),
    windmillSail: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xfef3d8,
          roughness: 0.74,
          metalness: 0.02,
          side: THREE.DoubleSide,
        }),
        0xfffbeb,
        0.42,
        0x5b3c3c,
        0.12,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.18, freq: 2.2 },
      ),
    ),
    jadeCrystal: track(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 1.25,
        roughness: 0.18,
        metalness: 0.28,
      }),
    ),
    shojiGlow: track(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
        roughness: 0.4,
        metalness: 0.0,
      }),
    ),
    windowGlass: track(
      new THREE.MeshStandardMaterial({
        color: 0x243b5e,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.4,
      }),
    ),
    // Protagonist (Kael — Obsidian, Crimson & Gold — 2D Anime Key-Frame Cel Shading + Live Cloth Wind!)
    scoutCloak: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: cloakMap,
          roughness: 0.78,
          metalness: 0.04,
          side: THREE.DoubleSide,
        }),
        0xfb7185,
        0.44,
        0x1c1638,
        0.16,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.085, freq: 5.2 },
      ),
    ),
    scoutCloakPlain: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x1b1e2e,
          roughness: 0.8,
          metalness: 0.04,
          side: THREE.DoubleSide,
        }),
        0xfb7185,
        0.38,
        0x181330,
        0.16,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.075, freq: 5.5 },
      ),
    ),
    scoutJacket: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: scoutJacketTex,
          roughness: 0.7,
          metalness: 0.06,
        }),
        0xfde047,
        0.38,
        0x1e1838,
        0.14,
      ),
    ),
    scoutShirt: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xb91c1c,
          roughness: 0.72,
          metalness: 0.02,
        }),
        0xfca5a5,
        0.34,
        0x3b0f26,
        0.1,
      ),
    ),
    scoutWhiteShirt: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xf6f1e8,
          roughness: 0.65,
          metalness: 0.0,
        }),
        0xffffff,
        0.32,
        0x6e6288,
        0.05,
      ),
    ),
    scoutCrimsonInner: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xc81e2c,
          roughness: 0.68,
          metalness: 0.02,
          side: THREE.DoubleSide,
        }),
        0xfecaca,
        0.44,
        0x480e24,
        0.1,
      ),
    ),
    scoutTrousers: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x262d42,
          roughness: 0.74,
          metalness: 0.05,
        }),
        0x93c5fd,
        0.32,
        0x14132a,
        0.12,
      ),
    ),
    scoutLeather: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x2d1d1c,
          roughness: 0.42,
          metalness: 0.16,
        }),
        0xfbbf24,
        0.36,
        0x191124,
        0.1,
      ),
    ),
    scoutScarf: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          roughness: 0.68,
          metalness: 0.0,
          side: THREE.DoubleSide,
        }),
        0xfecaca,
        0.5,
        0x4a0e28,
        0.1,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.085, freq: 6.4 },
      ),
    ),
    scoutSkin: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xfbe2ce,
          emissive: 0x3a241c,
          emissiveIntensity: 0.14,
          roughness: 0.62,
          metalness: 0.0,
        }),
        0xfff4e0,
        0.24,
        0xb57668,
        0.02,
      ),
    ),
    scoutFace: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: scoutFaceTex,
          emissive: 0x3b2620,
          emissiveIntensity: 0.18,
          roughness: 0.58,
          metalness: 0.0,
        }),
        0xfff5e4,
        0.2,
        0xba7c6e,
        0.015,
      ),
    ),
    scoutFaceBlink: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: scoutFaceBlinkTex,
          emissive: 0x3b2620,
          emissiveIntensity: 0.18,
          roughness: 0.58,
          metalness: 0.0,
        }),
        0xfff5e4,
        0.2,
        0xba7c6e,
        0.015,
      ),
    ),
    scoutHair: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x1c2138,
          emissive: 0x0e1226,
          emissiveIntensity: 0.16,
          roughness: 0.34,
          metalness: 0.18,
        }),
        0xa5b4fc,
        0.72,
        0x120f26,
        0.06,
      ),
    ),
    scoutHairSilver: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xf4f7fc,
          emissive: 0x3c4462,
          emissiveIntensity: 0.16,
          roughness: 0.3,
          metalness: 0.18,
        }),
        0xffffff,
        0.65,
        0x5a568a,
        0.04,
      ),
    ),
    odmSteel: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x364057,
        metalness: 0.86,
        roughness: 0.2,
        clearcoat: 0.6,
      }),
    ),
    bladeSteel: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe8eff8,
        metalness: 0.94,
        roughness: 0.1,
        clearcoat: 0.9,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.35,
      }),
    ),
    bladeEdgeGlow: track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.65,
        roughness: 0.15,
        metalness: 0.2,
      }),
    ),
    aetherCore: track(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 1.55,
        roughness: 0.2,
        metalness: 0.2,
      }),
    ),
    gasCanister: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x52627a,
        metalness: 0.85,
        roughness: 0.2,
      }),
    ),
    brassAccent: track(
      new THREE.MeshStandardMaterial({
        color: 0xf0ca6e,
        metalness: 0.84,
        roughness: 0.2,
      }),
    ),
    slashTrailTex,
    inkOutline: inkOutlineMat,
    characterInkOutline: characterInkOutlineMat,
    inkEdgeLine: track(
      new THREE.LineBasicMaterial({
        color: 0x161128,
        transparent: true,
        opacity: 0.78,
      }),
    ),
    aoContactDecal: track(
      new THREE.MeshBasicMaterial({
        map: aoContactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
    fallenPetalDecal: track(
      new THREE.MeshBasicMaterial({
        map: fallenPetalTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
    crackDecal: track(
      new THREE.MeshBasicMaterial({
        map: crackDecalTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
    shrineRunner: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: shrineRunnerTex,
          roughness: 0.84,
          metalness: 0.04,
        }),
        0xfde68a,
        0.22,
        0x3b122c,
        0.08,
      ),
    ),
    climbWallMat: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: climbWallTex,
          roughness: 0.78,
          metalness: 0.08,
        }),
        0xfbbf24,
        0.38,
        0x261d46,
        0.14,
      ),
    ),
    godRayMat,
    // Playable Ashen Colossus materials
    colossusSkin: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: colossusSkinTex,
          emissive: 0x9a3412,
          emissiveIntensity: 0.42,
          roughness: 0.62,
          metalness: 0.1,
        }),
        0xfb923c,
        0.65,
        0x2d142e,
        0.2,
      ),
    ),
    colossusFace: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: colossusFaceTex,
          emissive: 0xb45309,
          emissiveIntensity: 0.38,
          roughness: 0.5,
          metalness: 0.14,
        }),
        0xfde047,
        0.58,
        0x2c1428,
        0.14,
      ),
    ),
    colossusArmor: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x352a36,
          roughness: 0.42,
          metalness: 0.42,
        }),
        0xf97316,
        0.64,
        0x1d1229,
        0.22,
      ),
    ),
    colossusGlow: track(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    ),
    // Hollowborn & Academy Master materials
    titanSkin: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanSkinTex,
          roughness: 0.72,
          metalness: 0.04,
        }),
        0xfb7185,
        0.48,
        0x2d1836,
        0.22,
      ),
    ),
    titanSkinDark: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanDarkTex,
          roughness: 0.74,
          metalness: 0.06,
        }),
        0xfb923c,
        0.46,
        0x24132b,
        0.24,
      ),
    ),
    titanAbnormalSkin: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanAbnTex,
          roughness: 0.64,
          metalness: 0.08,
        }),
        0xd8b4fe,
        0.54,
        0x221238,
        0.22,
      ),
    ),
    titanFaceStalker: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanFaceStalkerTex,
          roughness: 0.68,
        }),
        0xfb7185,
        0.4,
        0x2b1836,
        0.14,
      ),
    ),
    titanFaceAbnormal: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanFaceAbnormalTex,
          roughness: 0.6,
        }),
        0xd8b4fe,
        0.48,
        0x221238,
        0.14,
      ),
    ),
    titanFaceBoss: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: titanFaceBossTex,
          roughness: 0.44,
          metalness: 0.16,
        }),
        0xfde047,
        0.56,
        0x36142e,
        0.16,
      ),
    ),
    titanMuscle: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x881337,
          roughness: 0.5,
          metalness: 0.06,
        }),
        0xfda4af,
        0.46,
        0x380c24,
        0.2,
      ),
    ),
    titanArmorPlate: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x524552,
          roughness: 0.42,
          metalness: 0.36,
        }),
        0xfbbf24,
        0.52,
        0x211630,
        0.22,
      ),
    ),
    titanHair: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x1b1526,
          roughness: 0.84,
          metalness: 0.04,
        }),
        0xa78bfa,
        0.34,
        0x110c1c,
        0.18,
      ),
    ),
    titanNapeGlow: track(
      new THREE.MeshStandardMaterial({
        color: 0xff2a4b,
        emissive: 0xe11d48,
        emissiveIntensity: 1.5,
        roughness: 0.25,
        metalness: 0.1,
      }),
    ),
    masterArmor: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x2a2138,
          roughness: 0.38,
          metalness: 0.42,
        }),
        0xfde047,
        0.55,
        0x18102b,
        0.2,
      ),
    ),
    masterCloak: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0x9f1239,
          roughness: 0.76,
          metalness: 0.04,
          side: THREE.DoubleSide,
        }),
        0xfda4af,
        0.48,
        0x3b0b26,
        0.16,
        { time: windTime, speed: windSpeed, mode: 'cloth', amp: 0.12, freq: 4.5 },
      ),
    ),
    masterFace: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: masterFaceTex,
          roughness: 0.4,
          metalness: 0.32,
        }),
        0xf0abfc,
        0.54,
        0x221238,
        0.12,
      ),
    ),
    dummyWood: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: woodMap,
          roughness: 0.74,
          metalness: 0.2,
        }),
        0xcbd5e1,
        0.32,
        0x1e1d36,
        0.2,
      ),
    ),
    dummyFace: track(
      apply2DCelInkShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: dummyFaceTex,
          roughness: 0.62,
          metalness: 0.24,
        }),
        0xfca5a5,
        0.36,
        0x1e1d36,
        0.16,
      ),
    ),
    dummyTargetRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xb91c1c,
        emissiveIntensity: 1.0,
        roughness: 0.4,
        metalness: 0.08,
      }),
    ),
    // Forbidden Relics & Utility
    relicCrystal: track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xa855f7,
        emissiveIntensity: 1.45,
        roughness: 0.14,
        metalness: 0.35,
      }),
    ),
    relicRing: track(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.9,
        roughness: 0.22,
        metalness: 0.85,
      }),
    ),
    relicBeam: track(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
    supplyCrate: track(
      new THREE.MeshStandardMaterial({
        color: 0x2c4740,
        roughness: 0.64,
        metalness: 0.2,
      }),
    ),
    supplyBeacon: track(
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
    lanternGlow: track(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
      }),
    ),
    contactShadow: track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      }),
    ),
    wireSteel: track(
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        metalness: 0.88,
        roughness: 0.16,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.65,
      }),
    ),
    updateWind: (dt: number, playerSpeed: number) => {
      windTime.value += dt;
      windSpeed.value += (Math.min(55, Math.max(4, playerSpeed)) - windSpeed.value) * Math.min(1, dt * 6);
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
