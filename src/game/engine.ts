import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OdmAudioEngine } from './audio';
import { DEFAULT_CONTROL_SETTINGS, getChapterById } from './chapters';
import { createMaterialLibrary, type GameMaterialLibrary } from './materials';
import {
  createPlayableColossus,
  createScoutCharacter,
  createTitanMesh,
  type PlayableColossusRig,
  type ScoutRig,
  type TitanRig,
} from './models';
import {
  applyCameraLookDelta,
  calculateColossusSlamDamage,
  calculateSlashDamage,
  computeChapterRank,
  computeHunterRank,
  computePlayerStats,
  computeSmartSlingSteer,
  evaluateTimedStrikeWindow,
  evaluateTitanStrike,
  getSpellCutSpec,
  resolveCameraSpringArm,
  segmentIntersectsAABB,
  stepOdmPhysics,
} from './physics';
import type {
  ChapterConfig,
  ChapterId,
  ControlSettings,
  GamePhase,
  GrappleLockIndicator,
  HookState,
  HudSnapshot,
  PlayerStats,
  RunSummary,
  ScreenProjection,
  SpellCutId,
  TitanArchetype,
  TutorialStepItem,
  UpgradeLevels,
  VirtualAction,
  WorldDamagePopup,
} from './types';
import {
  createCelLightningSystem,
  createExplosionBillowSystem,
  createMagicFxSystem,
  createPlayerWindTrails,
  createSpellCleaveArcSystem,
  type CelLightningSystem,
  type ExplosionBillowSystem,
  type MagicFxKind,
  type MagicFxSystem,
  type PlayerWindTrails,
  type SpellCleaveArcSystem,
} from './vfx';
import type { AnimeExpressionId } from './animeFaceShader';
import {
  computePortraitCameraFrame,
  PORTRAIT_CAMERA_MODES,
  type PortraitCameraMode,
} from './animePortraitCast';
import { PatchStylizedFxSystem } from './patchFxEngine';
import { buildChapterWorld, type BuiltWorld } from './worldBuilder';

// High-speed 2D-anime radial camera motion blur + stepped manga speed lines + MAPPA lightning impact pass
const AnimeSpeedPostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uBlurStrength: { value: 0 },
    uSpeedLines: { value: 0 },
    uLightningFlash: { value: 0 },
    uLightningColor: { value: new THREE.Color(0xfff3a0) },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlurStrength;
    uniform float uSpeedLines;
    uniform float uLightningFlash;
    uniform vec3 uLightningColor;
    uniform float uTime;
    varying vec2 vUv;

    float hash11(float p) {
      return fract(sin(p * 127.1) * 43758.5453123);
    }

    void main() {
      vec2 center = vec2(0.5, 0.5);
      vec2 toEdge = vUv - center;
      float dist = length(toEdge);
      vec2 dir = dist > 0.0001 ? toEdge / dist : vec2(0.0);

      // Subtle crisp outer-rim radial motion hint (keeps 85% of viewport razor-sharp!)
      float edgeMask = smoothstep(0.42, 0.86, dist);
      float blurAmt = uBlurStrength * edgeMask * 0.014;

      vec3 col;
      if (blurAmt > 0.0005) {
        vec3 acc = vec3(0.0);
        float totalW = 0.0;
        for (int i = 0; i < 6; i++) {
          float fi = float(i) / 5.0;
          float w = 1.0 - fi * 0.5;
          vec2 uvSample = clamp(vUv - dir * blurAmt * fi, 0.001, 0.999);
          acc += texture2D(tDiffuse, uvSample).rgb * w;
          totalW += w;
        }
        col = acc / totalW;
        float chroma = blurAmt * 0.35;
        float rEdge = texture2D(tDiffuse, clamp(vUv + dir * chroma, 0.001, 0.999)).r;
        float bEdge = texture2D(tDiffuse, clamp(vUv - dir * chroma, 0.001, 0.999)).b;
        col.r = mix(col.r, rEdge, 0.25);
        col.b = mix(col.b, bEdge, 0.25);
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Crisp anime speed lines strictly around the outer 15% border of the screen
      if (uSpeedLines > 0.02) {
        float steppedT = floor(uTime * 20.0);
        float angle = atan(toEdge.y, toEdge.x);
        float sector = floor((angle + 3.14159265) * 18.0);
        float rnd = hash11(sector + steppedT * 19.3);
        float subAng = fract((angle + 3.14159265) * 18.0) - 0.5;
        float streakThin = smoothstep(0.085, 0.008, abs(subAng));
        float radialStart = 0.44 + rnd * 0.12;
        float radialMask = smoothstep(radialStart, radialStart + 0.11, dist);
        float lineIntensity = streakThin * radialMask * step(0.45, rnd) * uSpeedLines;
        vec3 lineCol = mix(vec3(0.96, 0.99, 1.0), vec3(1.0, 0.94, 0.68), step(0.8, rnd));
        col = mix(col, lineCol, clamp(lineIntensity * 0.72, 0.0, 0.74));
      }

      // MAPPA cel-shaded lightning impact flash surge (high-contrast edge + glow)
      if (uLightningFlash > 0.01) {
        float f = clamp(uLightningFlash, 0.0, 1.0);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float poster = smoothstep(0.28, 0.78, lum);
        vec3 flashTint = mix(col * 1.15, uLightningColor, 0.42 + poster * 0.28);
        col = mix(col, flashTint, f * (0.34 + edgeMask * 0.28));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

interface TitanActor {
  rig: TitanRig;
  hp: number;
  maxHp: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  patrolAngle: number;
  yaw: number;
  state: 'patrol' | 'chase' | 'telegraph' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  hitFlash: number;
  walkCycle: number;
  koFallDir: number;
  attackHitDealt: boolean;
  speed: number;
}

// Module-scoped scratch math objects (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _raycaster = new THREE.Raycaster();

export interface LiveProgressEvent {
  meritDelta: number;
  xpDelta: number;
  relicFound?: boolean;
  masterSlain?: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onRunComplete: (summary: RunSummary) => void;
  onProgressEvent?: (event: LiveProgressEvent) => void;
  onZoneTransfer?: (chapterId: ChapterId) => void;
}

export interface InitialProgression {
  hunterXp: number;
  mastersSlain: number;
  unlockedSpells: SpellCutId[];
}

export class OdmGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private speedPostPass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: GameMaterialLibrary;
  private audio: OdmAudioEngine;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private world: BuiltWorld | null = null;
  private scout: ScoutRig;
  private colossusRig: PlayableColossusRig;
  private titans: TitanActor[] = [];
  private titanUidCounter = 0;

  // Dual 3D physical Umbral tether wire meshes with slack-whip animation
  private leftWireMesh: THREE.Mesh;
  private rightWireMesh: THREE.Mesh;
  private wireBasePositions: Float32Array;
  private leftWireWhip = 0;
  private rightWireWhip = 0;

  // Custom GLSL Shader VFX Suite (MagicFX, Volumetric Billows, 3D Cleave Arcs, Cel Lightning, Wind Trails)
  private vfxGroup = new THREE.Group();
  private magicFx: MagicFxSystem;
  private billows: ExplosionBillowSystem;
  private cleaveArcs: SpellCleaveArcSystem;
  private celLightning: CelLightningSystem;
  private playerWindTrails: PlayerWindTrails;
  private patchFx: PatchStylizedFxSystem;
  private titleCameraMode: PortraitCameraMode = 'hero_full';
  private titleExpression: AnimeExpressionId = 'focused';
  private shockOrigin = new THREE.Vector3(0, -100, 0);
  private shockRadius = 0;
  private shockStrength = 0;
  private ambientMoteAccum = 0;
  private ambientStormTimer = 5.5;
  private postTime = 0;
  private wallStanding = false;
  private wallNormal = { x: 0, z: 0 };
  private boostCamLag = 0;
  private footstepDustTimer = 0;
  private worldPopups: Array<{
    id: number;
    worldPos: THREE.Vector3;
    text: string;
    tone: 'normal' | 'crit' | 'devastating' | 'score';
    age: number;
    maxLife: number;
  }> = [];
  private popupIdCounter = 0;
  private tutMoved = false;
  private tutGrappled = false;
  private tutWallStood = false;
  private tutUsedPower = false;
  private tutSlainFake = false;
  private fadedCanopies = new Set<THREE.Mesh>();

  // Game & chapter state
  private phase: GamePhase = 'title';
  private chapter: ChapterConfig;
  private upgrades: UpgradeLevels;
  private stats: PlayerStats;
  private bestScoreForChapter = 0;
  private baseHunterXp = 0;
  private baseMastersSlain = 0;
  private unlockedSpells: SpellCutId[] = ['rift_spiral', 'ash_blink'];

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 26);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private camYaw = 0;
  private camPitch = 0.14;
  private smoothCamPos = new THREE.Vector3(0, 8, 36);
  private smoothCamTarget = new THREE.Vector3(0, 3, 20);
  private grounded = true;
  private hp = 100;
  private gas = 100;
  private bladeDurability = 100;
  private spareBlades = 4;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private kills = 0;
  private relicsFound = 0;
  private runMastersSlain = 0;
  private runXpEarned = 0;
  private freeroamWave = 1;
  private damageTaken = 0;
  private peakSpeedMs = 0;
  private elapsedSeconds = 0;
  private midCommsTriggered = false;

  // Spell-Cut & Playable Colossus state
  private activeSpell: SpellCutId = 'rift_spiral';
  private spellCooldown = 0;
  private crimsonArcActive = false;
  private colossusCharge = 45;
  private isColossus = false;
  private colossusTimer = 0;
  private readonly colossusMaxDuration = 24;
  private colossusSlamTimer = 0;
  private colossusSlamCooldown = 0;
  private colossusSlamSide = 1;

  // Combat & juice timers
  private slashTimer = 0;
  private slashCooldown = 0;
  private slashIsSpin = false;
  private slashHitIds = new Set<string>();
  private hitstopTimer = 0;
  private trauma = 0;
  private damageFlash = 0;
  private cinemaLetterbox = 0;
  private impactFlash = 0;
  private impactColor: 'gold' | 'crimson' | 'violet' = 'gold';
  private speedLines = 0;
  private motionBlur = 0;
  private lightningFlash = 0;
  private lightningColorHex = 0xfff3a0;
  private cameraRoll = 0;
  private playerInvulnTimer = 0;
  private updraftCooldown = 0;
  private portalCooldown = 0;
  private nearPortal: { targetId: ChapterId; label: string } | null = null;
  private defeatDelayTimer = -1;
  private callout: HudSnapshot['callout'] = null;
  private calloutTimer = 0;
  private calloutId = 0;
  private comms: HudSnapshot['comms'] = null;
  private commsTimer = 0;
  private commsId = 0;
  private titleOrbitAngle = 0;

  // Dual independent Umbral Rig tether hooks
  private leftHook: HookState = {
    active: false,
    anchor: { x: 0, y: 0, z: 0 },
    ropeLength: 0,
    targetTitanId: null,
    targetPart: 'world',
  };
  private rightHook: HookState = {
    active: false,
    anchor: { x: 0, y: 0, z: 0 },
    ropeLength: 0,
    targetTitanId: null,
    targetPart: 'world',
  };

  // Unified touchpad + keyboard + mouse + mobile touch input state
  private controls: ControlSettings = { ...DEFAULT_CONTROL_SETTINGS };
  private keys = new Set<string>();
  private virtualMoveForward = 0;
  private virtualMoveRight = 0;
  private virtualBoostHeld = false;
  private virtualSwingHeld = false;
  private touchCamId: number | null = null;
  private touchCamLastX = 0;
  private touchCamLastY = 0;
  private jumpBufferTimer = 0;
  private attackBufferTimer = 0;
  private pointerLocked = false;
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private lockedTitanId: string | null = null;
  private autoSwingActive = false;
  private zipReelActive = false;
  private isDraggingCam = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragDistSq = 0;
  private hasHoverPos = false;
  private hoverLastX = 0;
  private hoverLastY = 0;
  private hoverClientX = -1;
  private manualLookGraceTimer = 0;
  private prevPlayerYaw = 0;
  private slingTitanId: string | null = null;
  private slingArmTimer = 0;
  private slingFlankSign = 1;
  private slingWallVaultCooldown = 0;
  private pendingStrikeMult = 1.0;
  private pendingStrikeQuality: 'none' | 'front_glancing' | 'good' | 'perfect' = 'none';
  private pendingStrikeGasRefund = 0;
  private pendingStrikeTargetId: string | null = null;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private hudThrottleAccum = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialChapterId: ChapterId,
    upgrades: UpgradeLevels,
    callbacks: EngineCallbacks,
    initialControls?: ControlSettings,
    initialProgression?: InitialProgression,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.upgrades = { ...upgrades };
    if (initialControls) {
      this.controls = { ...initialControls };
    }
    if (initialProgression) {
      this.baseHunterXp = initialProgression.hunterXp;
      this.baseMastersSlain = initialProgression.mastersSlain;
      this.unlockedSpells = [...initialProgression.unlockedSpells];
    }
    this.stats = computePlayerStats(this.upgrades);
    this.chapter = getChapterById(initialChapterId);

    // Software WebGL detection via GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.2, 650);

    // Subtle specular environment reflections via RoomEnvironment (clamped so diffuse surfaces never blow out!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    this.mats = createMaterialLibrary(this.renderer);
    this.audio = new OdmAudioEngine();

    // Build Hero Protagonist Kael (Umbral Rig) & Playable 14m Ashen Colossus!
    this.scout = createScoutCharacter(this.mats);
    this.scout.setSpellTint(this.activeSpell);
    this.scene.add(this.scout.root);

    this.colossusRig = createPlayableColossus(this.mats);
    this.colossusRig.root.visible = false;
    this.scene.add(this.colossusRig.root);

    // Dual 3D physical grapple wire cables (12 longitudinal segments for dynamic sine-wave slack whip!)
    const leftWireGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6, 12);
    leftWireGeo.translate(0, 0.5, 0);
    leftWireGeo.rotateX(Math.PI / 2);
    this.wireBasePositions = new Float32Array((leftWireGeo.attributes.position as THREE.BufferAttribute).array);
    const rightWireGeo = leftWireGeo.clone();

    this.leftWireMesh = new THREE.Mesh(leftWireGeo, this.mats.wireSteel);
    this.leftWireMesh.visible = false;
    this.leftWireMesh.frustumCulled = false;
    this.rightWireMesh = new THREE.Mesh(rightWireGeo, this.mats.wireSteel);
    this.rightWireMesh.visible = false;
    this.rightWireMesh.frustumCulled = false;
    this.scene.add(this.leftWireMesh, this.rightWireMesh);

    // Mount AAA GLSL Shader VFX Suite inside persistent vfxGroup
    this.magicFx = createMagicFxSystem();
    this.billows = createExplosionBillowSystem();
    this.cleaveArcs = createSpellCleaveArcSystem();
    this.celLightning = createCelLightningSystem();
    this.playerWindTrails = createPlayerWindTrails();
    this.patchFx = new PatchStylizedFxSystem(this.isSoftwareGl);
    if (!this.isSoftwareGl) {
      this.patchFx.prewarmCoreCombatPresets();
    }
    this.vfxGroup.add(
      this.magicFx.group,
      this.billows.mesh,
      this.cleaveArcs.group,
      this.celLightning.group,
      this.playerWindTrails.group,
      this.patchFx.group,
    );
    this.scene.add(this.vfxGroup);

    // Mount GPU Post-Processing Stack: RenderPass -> Selective HDR UnrealBloomPass -> AnimeSpeedPostShader -> OutputPass
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth || 1280, window.innerHeight || 720),
        0.2,
        0.42,
        1.12,
      );
      this.composer.addPass(this.bloomPass);
      this.speedPostPass = new ShaderPass(AnimeSpeedPostShader);
      this.composer.addPass(this.speedPostPass);
      this.composer.addPass(new OutputPass());
    }

    // Load initial chapter world for live Title screen showcase
    this.loadChapterWorld(initialChapterId, 0);
    this.handleResize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTimeMs = performance.now();
    this.emitHudSnapshot(true);
    this.renderFrame();
    this.scheduleNextTick();
  }

  public setUpgrades(upgrades: UpgradeLevels): void {
    this.upgrades = { ...upgrades };
    this.stats = computePlayerStats(this.upgrades);
    if (this.phase === 'title') {
      this.gas = this.stats.maxGas;
      this.bladeDurability = this.stats.maxBladeDurability;
      this.spareBlades = this.stats.maxSpareBlades;
    }
  }

  public setUnlockedSpells(spells: SpellCutId[]): void {
    this.unlockedSpells = spells.length > 0 ? [...spells] : ['rift_spiral'];
    if (!this.unlockedSpells.includes(this.activeSpell)) {
      this.activeSpell = 'rift_spiral';
      this.scout.setSpellTint('rift_spiral');
    }
    this.emitHudSnapshot(true);
  }

  public setBaseProgression(hunterXp: number, mastersSlain: number): void {
    this.baseHunterXp = hunterXp;
    this.baseMastersSlain = mastersSlain;
  }

  public setTitleCameraMode(mode: PortraitCameraMode): void {
    this.titleCameraMode = mode;
    const preset = PORTRAIT_CAMERA_MODES[mode];
    if (preset) {
      this.titleExpression = preset.recommendedExpression;
      this.scout.headRig.setExpression(this.titleExpression);
    }
    if (this.phase === 'title') {
      this.stepTitleFlyover(0.001);
    }
  }

  public setTitleExpression(expr: AnimeExpressionId): void {
    this.titleExpression = expr;
    this.scout.headRig.setExpression(expr);
  }

  public setControlSettings(controls: ControlSettings): void {
    this.controls = {
      sensitivity: Math.max(0.25, Math.min(2.5, controls.sensitivity)),
      invertX: Boolean(controls.invertX),
      invertY: Boolean(controls.invertY),
    };
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  private spawnEnemyActor(
    archetype: TitanArchetype,
    x: number,
    z: number,
    height: number,
    patrolRadius: number,
    name?: string,
  ): TitanActor {
    const idx = this.titanUidCounter++;
    const id = `enemy_${idx}`;
    const rig = createTitanMesh(id, archetype, height, this.mats, name);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const maxHp =
      archetype === 'iron_construct'
        ? 90
        : archetype === 'hollow_stalker'
          ? 165
          : archetype === 'cinder_brute'
            ? 280
            : archetype === 'rift_reaver'
              ? 235
              : archetype === 'academy_master'
                ? 420
                : 680; // abyssal_sovereign

    const moveSpeed =
      archetype === 'iron_construct'
        ? 2.4
        : archetype === 'hollow_stalker'
          ? 6.6
          : archetype === 'cinder_brute'
            ? 4.9
            : archetype === 'rift_reaver'
              ? 11.4
              : archetype === 'academy_master'
                ? 10.2
                : 6.4;

    const actor: TitanActor = {
      rig,
      hp: maxHp,
      maxHp,
      homeX: x,
      homeZ: z,
      patrolRadius,
      patrolAngle: idx * 1.4,
      yaw: Math.PI,
      state: 'patrol',
      stateTimer: 0.6 + (idx % 4) * 0.35,
      hitFlash: 0,
      walkCycle: idx * 1.1,
      koFallDir: idx % 2 === 0 ? 1 : -1,
      attackHitDealt: false,
      speed: moveSpeed,
    };
    this.titans.push(actor);
    return actor;
  }

  public loadChapterWorld(chapterId: ChapterId, bestScore: number): void {
    this.chapter = getChapterById(chapterId);
    this.bestScoreForChapter = bestScore;

    if (this.world) {
      this.scene.remove(this.world.group);
      this.scene.remove(this.world.sunLight);
      this.scene.remove(this.world.hemiLight);
      this.scene.remove(this.world.rimLight);
      this.world.dispose();
      this.world = null;
    }
    this.magicFx.clear();
    this.billows.clear();
    this.cleaveArcs.clear();
    this.celLightning.clear();
    this.shockStrength = 0;
    this.shockRadius = 0;
    this.nearPortal = null;
    this.portalCooldown = 1.6;

    for (const t of this.titans) {
      this.scene.remove(t.rig.root);
    }
    this.titans = [];
    this.titanUidCounter = 0;

    this.world = buildChapterWorld(this.scene, this.chapter, this.mats, this.isSoftwareGl);
    this.scout.headRig.setSunDirection(this.world.sunLight.position);

    for (const sp of this.chapter.titans) {
      this.spawnEnemyActor(sp.archetype, sp.x, sp.z, sp.height, sp.patrolRadius, sp.name);
    }

    this.resetPlayerRunState();
    if (this.phase === 'title') {
      this.scout.headRig.setExpression(this.titleExpression);
      this.stepTitleFlyover(0.016);
    }
  }

  private resetPlayerRunState(): void {
    this.stats = computePlayerStats(this.upgrades);
    if (this.world) {
      this.playerPos.copy(this.world.spawnPos);
      this.playerYaw = this.world.spawnYaw;
    } else {
      this.playerPos.set(0, 0, 26);
      this.playerYaw = 0;
    }
    this.playerVel.set(0, 0, 0);
    this.camYaw = this.playerYaw;
    this.camPitch = 0.12;
    this.grounded = true;
    this.hp = this.stats.maxHp;
    this.gas = this.stats.maxGas;
    this.bladeDurability = this.stats.maxBladeDurability;
    this.spareBlades = this.stats.maxSpareBlades;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.relicsFound = 0;
    this.runMastersSlain = 0;
    this.runXpEarned = 0;
    this.freeroamWave = 1;
    this.damageTaken = 0;
    this.peakSpeedMs = 0;
    this.elapsedSeconds = 0;
    this.midCommsTriggered = false;
    this.spellCooldown = 0;
    this.crimsonArcActive = false;
    this.colossusCharge = this.chapter.isFreeroam || this.chapter.isTutorial ? 100 : 45;
    this.isColossus = false;
    this.colossusTimer = 0;
    this.colossusSlamTimer = 0;
    this.colossusSlamCooldown = 0;
    this.slashTimer = 0;
    this.slashCooldown = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.damageFlash = 0;
    this.cinemaLetterbox = 0;
    this.impactFlash = 0;
    this.speedLines = 0;
    this.motionBlur = 0;
    this.lightningFlash = 0;
    this.cameraRoll = 0;
    this.wallStanding = false;
    this.wallNormal = { x: 0, z: 0 };
    this.leftWireWhip = 0;
    this.rightWireWhip = 0;
    this.boostCamLag = 0;
    this.footstepDustTimer = 0;
    this.worldPopups = [];
    this.tutMoved = false;
    this.tutGrappled = false;
    this.tutWallStood = false;
    this.tutUsedPower = false;
    this.tutSlainFake = false;
    this.fadedCanopies.clear();
    this.playerWindTrails.clear();
    this.playerInvulnTimer = 1.0;
    this.updraftCooldown = 0;
    this.portalCooldown = 1.8;
    this.nearPortal = null;
    this.defeatDelayTimer = -1;
    this.callout = null;
    this.calloutTimer = 0;
    this.leftHook.active = false;
    this.rightHook.active = false;
    this.leftWireMesh.visible = false;
    this.rightWireMesh.visible = false;
    this.lockedTitanId = null;
    this.autoSwingActive = false;
    this.zipReelActive = false;
    this.slingTitanId = null;
    this.slingArmTimer = 0;
    this.pendingStrikeMult = 1.0;
    this.pendingStrikeQuality = 'none';
    this.pendingStrikeGasRefund = 0;
    this.pendingStrikeTargetId = null;
    this.clearInputs();

    this.scout.root.visible = true;
    this.scout.root.position.copy(this.playerPos);
    this.scout.root.rotation.set(0, this.playerYaw, 0);
    this.scout.setSpellTint(this.activeSpell);
    this.colossusRig.root.visible = false;

    this.smoothCamPos.set(this.playerPos.x, this.playerPos.y + 4.4, this.playerPos.z + 9.2);
    this.smoothCamTarget.set(this.playerPos.x, this.playerPos.y + 2.1, this.playerPos.z - 6);
  }

  public startChapter(chapterId: ChapterId, bestScore: number): void {
    this.audio.unlock();
    this.loadChapterWorld(chapterId, bestScore);
    this.setPhase('playing');
    this.requestPointerLock();
    this.showComms(this.chapter.openingComms.speaker, this.chapter.openingComms.text, 7.0);
    this.emitHudSnapshot(true);
    this.updateCamera(0.016, false);
    this.renderFrame();
  }

  public transferToChapter(chapterId: ChapterId, bestScore = 0): void {
    this.audio.unlock();
    this.loadChapterWorld(chapterId, bestScore);
    this.setPhase('playing');
    this.portalCooldown = 2.4;
    this.triggerSkyLightning(this.playerPos.x, this.playerPos.z, 0xc084fc, 52, 0.78);
    this.cleaveArcs.spawnSigil(this.playerPos.x, 0.16, this.playerPos.z, 7.5, 0xc084fc);
    this.audio.playHookFire();
    this.showCallout(`ZONE TRANSFER · ${this.chapter.title.toUpperCase()}`, 'crit');
    this.showComms(this.chapter.openingComms.speaker, this.chapter.openingComms.text, 5.5);
    this.callbacks.onZoneTransfer?.(chapterId);
    this.emitHudSnapshot(true);
    this.updateCamera(0.016, false);
    this.renderFrame();
  }

  public setVirtualMove(forward: number, right: number): void {
    this.virtualMoveForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualMoveRight = THREE.MathUtils.clamp(right, -1, 1);
  }

  public setVirtualHold(action: 'boost' | 'swing', active: boolean): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (action === 'boost') {
      this.virtualBoostHeld = active;
    } else if (action === 'swing') {
      this.virtualSwingHeld = active;
      if (active) {
        if (this.isColossus) {
          this.jumpBufferTimer = 0.16;
        } else if (this.slingTitanId !== null) {
          this.detachSling(true);
        } else if (this.grounded) {
          this.jumpBufferTimer = 0.14;
        } else if (!this.leftHook.active && !this.rightHook.active) {
          this.fireAutoSwingHook();
        }
      } else if (this.autoSwingActive) {
        this.autoSwingActive = false;
        this.releaseHook('left');
        this.releaseHook('right');
      }
    }
  }

  public triggerVirtualAction(action: VirtualAction): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (action === 'portal') {
      if (this.nearPortal) {
        this.transferToChapter(this.nearPortal.targetId);
      }
      return;
    }
    if (action === 'colossus') {
      this.toggleColossusForm();
      return;
    }
    if (action === 'spell1') {
      this.handleSpellKey('rift_spiral');
      return;
    }
    if (action === 'spell2') {
      this.handleSpellKey('ash_blink');
      return;
    }
    if (action === 'spell3') {
      this.handleSpellKey('crimson_arc');
      return;
    }
    if (this.isColossus) {
      if (action === 'jump') {
        this.jumpBufferTimer = 0.16;
      } else if (action === 'tab' || action === 'slash') {
        this.executeColossusSlam();
      }
      return;
    }
    if (action === 'tab') {
      this.handleTabAction();
    } else if (action === 'slash') {
      this.attackBufferTimer = 0.16;
    } else if (action === 'jump') {
      if (this.slingTitanId !== null) {
        this.detachSling(true);
      } else if (this.grounded) {
        this.jumpBufferTimer = 0.14;
      } else {
        this.fireAutoSwingHook();
      }
    }
  }

  private triggerCelLightning(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness = 0.42,
    branches = 2,
    flashIntensity = 0.55,
  ): void {
    this.celLightning.strike(start, end, colorHex, thickness, branches, 0.34);
    this.lightningColorHex = colorHex;
    this.lightningFlash = Math.max(this.lightningFlash, flashIntensity);
  }

  private triggerSkyLightning(
    x: number,
    z: number,
    colorHex: number,
    height = 54,
    flashIntensity = 0.72,
  ): void {
    this.celLightning.strikeSkyPillar(x, z, colorHex, height);
    this.lightningColorHex = colorHex;
    this.lightningFlash = Math.max(this.lightningFlash, flashIntensity);
  }

  public restartCurrentChapter(bestScore: number): void {
    this.startChapter(this.chapter.id, bestScore);
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.exitPointerLock();
    this.clearInputs();
    this.audio.silenceLoops();
    this.setPhase('paused');
    this.emitHudSnapshot(true);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.clearInputs();
    this.setPhase('playing');
    this.emitHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.exitPointerLock();
    this.clearInputs();
    this.audio.silenceLoops();
    this.loadChapterWorld(this.chapter.id, this.bestScoreForChapter);
    this.setPhase('title');
    this.emitHudSnapshot(true);
  }

  public requestPointerLock(): void {
    if (this.phase !== 'playing') return;
    if (typeof navigator !== 'undefined' && 'userActivation' in navigator) {
      const ua = (navigator as Navigator & { userActivation?: { isActive?: boolean } }).userActivation;
      if (ua && !ua.isActive) return;
    }
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Headless browsers may reject PointerLock
    }
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.renderer.domElement.style.cursor = next === 'playing' ? 'none' : 'default';
    document.body.dataset.state =
      next === 'victory' || next === 'defeat' ? 'gameover' : next;
    this.callbacks.onPhaseChange(next);
  }

  private clearInputs(): void {
    this.keys.clear();
    this.virtualMoveForward = 0;
    this.virtualMoveRight = 0;
    this.virtualBoostHeld = false;
    this.virtualSwingHeld = false;
    this.touchCamId = null;
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.autoSwingActive = false;
    this.zipReelActive = false;
    this.slingTitanId = null;
    this.isDraggingCam = false;
    this.hasHoverPos = false;
    this.hoverClientX = -1;
    this.jumpBufferTimer = 0;
    this.attackBufferTimer = 0;
  }

  private cycleTargetLock(): void {
    const live = this.titans
      .filter((t) => t.state !== 'ko')
      .sort(
        (a, b) =>
          a.rig.root.position.distanceToSquared(this.playerPos) -
          b.rig.root.position.distanceToSquared(this.playerPos),
      );

    if (live.length === 0) {
      this.lockedTitanId = null;
      return;
    }

    if (!this.lockedTitanId) {
      this.lockedTitanId = live[0].rig.id;
      this.showCallout(`LOCKED: ${live[0].rig.displayName}`, 'crit');
      return;
    }

    const idx = live.findIndex((t) => t.rig.id === this.lockedTitanId);
    if (idx === -1 || idx === live.length - 1) {
      this.lockedTitanId = null;
      this.showCallout('TARGET UNLOCKED', 'normal');
    } else {
      this.lockedTitanId = live[idx + 1].rig.id;
      this.showCallout(`LOCKED: ${live[idx + 1].rig.displayName}`, 'crit');
    }
  }

  private fireAutoSwingHook(): void {
    const leftCand = this.findBestAnchor('left');
    const rightCand = this.findBestAnchor('right');
    if (leftCand && rightCand && leftCand.titanId && leftCand.titanId === rightCand.titanId) {
      this.fireHook('left');
      this.fireHook('right');
      this.autoSwingActive = true;
      return;
    }
    if (leftCand) {
      this.fireHook('left');
      this.autoSwingActive = true;
    } else if (rightCand) {
      this.fireHook('right');
      this.autoSwingActive = true;
    }
  }

  private showComms(speaker: string, text: string, duration = 6.0): void {
    this.commsId += 1;
    this.comms = { speaker, text, id: this.commsId };
    this.commsTimer = duration;
  }

  private showCallout(text: string, tier: 'normal' | 'crit' | 'devastating'): void {
    this.calloutId += 1;
    this.callout = { text, tier, id: this.calloutId };
    this.calloutTimer = 1.45;
  }

  private triggerGrassShockwave(x: number, y: number, z: number, strength = 1.0): void {
    this.shockOrigin.set(x, y, z);
    this.shockRadius = 1.2;
    this.shockStrength = Math.min(2.2, strength);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    r: number,
    g: number,
    b: number,
    size = 0.35,
    maxLife = 0.65,
    upwardBias = 1.0,
    kind?: MagicFxKind,
  ): void {
    // Infer ideal shader particle kind when not explicitly specified
    const inferredKind: MagicFxKind =
      kind ??
      (r > 0.8 && g > 0.78 && b > 0.72 && size >= 0.48
        ? 'smoke'
        : r > 0.88 && g < 0.75 && size >= 0.36
          ? 'flame'
          : b > 0.85 && r > 0.6
            ? 'mote'
            : 'spark');

    for (let i = 0; i < count; i++) {
      this.magicFx.spawn({
        x: x + (Math.random() - 0.5) * 0.75,
        y: y + (Math.random() - 0.5) * 0.75,
        z: z + (Math.random() - 0.5) * 0.75,
        vx: (Math.random() - 0.5) * speed * 2.0,
        vy: (Math.random() * 0.9 + 0.15) * speed * upwardBias,
        vz: (Math.random() - 0.5) * speed * 2.0,
        size: size * (inferredKind === 'smoke' ? 2.6 : inferredKind === 'flame' ? 2.2 : 1.75) * (0.72 + Math.random() * 0.62),
        maxLife: maxLife * (0.72 + Math.random() * 0.52),
        r,
        g,
        b,
        kind: inferredKind,
      });
    }
  }

  // ---- Spell-Cutting Arts (1 / 2 / 3) & Playable Ashen Colossus (G) ----

  private handleSpellKey(spellId: SpellCutId): void {
    if (this.isColossus) {
      this.showCallout('COLOSSUS FORM — CLICK / TAB TO SMASH!', 'crit');
      return;
    }
    if (!this.chapter.isTutorial && !this.unlockedSpells.includes(spellId)) {
      this.showCallout('SPELL LOCKED — UNLOCK IN ACADEMY FORGE', 'normal');
      return;
    }

    this.activeSpell = spellId;
    this.scout.setSpellTint(spellId);
    this.tutUsedPower = true;

    if (spellId === 'rift_spiral') {
      this.showCallout('STANCE: RIFT SPIRAL [1]', 'normal');
      return;
    }

    if (this.spellCooldown > 0) {
      this.showCallout(`SPELL COOLING (${this.spellCooldown.toFixed(1)}s)`, 'normal');
      return;
    }

    const spec = getSpellCutSpec(spellId);
    if (this.gas < spec.gasCost) {
      this.showCallout('LOW AETHER — REFILL AT GREEN FLARE!', 'normal');
      return;
    }

    if (spellId === 'ash_blink') {
      this.castAshBlink(spec.gasCost, spec.cooldown);
    } else if (spellId === 'crimson_arc') {
      this.castCrimsonArc(spec.gasCost, spec.cooldown);
    }
  }

  private castAshBlink(gasCost: number, cooldown: number): void {
    const target = this.getPrimaryCombatTitan();
    if (!target) {
      this.showCallout('NO TARGET FOR ASH BLINK', 'normal');
      return;
    }

    target.rig.getNapeWorldPos(_v2);
    const dist = _v2.distanceTo(this.playerPos);
    if (dist > 74) {
      this.showCallout('MOVE CLOSER FOR ASH BLINK (<74M)', 'normal');
      return;
    }

    // Violet arcane sigil & shadow-ash burst at departure point
    const depX = this.playerPos.x;
    const depY = this.playerPos.y;
    const depZ = this.playerPos.z;
    this.cleaveArcs.spawnSigil(depX, Math.max(0.14, depY * 0.15 + 0.14), depZ, 3.8, 0xc084fc);
    this.spawnParticles(depX, depY + 1.2, depZ, 16, 7, 0.78, 0.42, 1.0, 0.36, 0.58, 0.9, 'mote');
    this.spawnParticles(depX, depY + 1.0, depZ, 10, 5, 0.52, 0.34, 0.75, 0.52, 0.65, 0.7, 'smoke');

    this.gas = Math.max(0, this.gas - gasCost);
    this.spellCooldown = cooldown;
    this.detachSling(false);

    // Shadow-step directly behind the target's neck at optimal Gold Ring distance!
    const titanFwdX = Math.sin(target.yaw);
    const titanFwdZ = Math.cos(target.yaw);
    const blinkX = _v2.x - titanFwdX * 6.4;
    const blinkY = Math.max(1.8, _v2.y + 0.9);
    const blinkZ = _v2.z - titanFwdZ * 6.4;

    // Luminous arcane star-mote dash trail connecting departure to arrival
    for (let s = 1; s <= 10; s++) {
      const f = s / 11;
      this.magicFx.spawn({
        x: depX + (blinkX - depX) * f + (Math.random() - 0.5) * 0.6,
        y: depY + 1.2 + (blinkY - depY) * f + (Math.random() - 0.5) * 0.6,
        z: depZ + (blinkZ - depZ) * f + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 1.5 + Math.random() * 2.0,
        vz: (Math.random() - 0.5) * 2.2,
        size: 0.72 + Math.random() * 0.35,
        maxLife: 0.48 + f * 0.22,
        r: 0.82,
        g: 0.48,
        b: 1.0,
        kind: 'mote',
      });
    }

    this.playerPos.set(blinkX, blinkY, blinkZ);
    this.grounded = false;

    const toNapeX = _v2.x - blinkX;
    const toNapeY = _v2.y - blinkY;
    const toNapeZ = _v2.z - blinkZ;
    const len = Math.hypot(toNapeX, toNapeY, toNapeZ) || 1;
    this.playerVel.set((toNapeX / len) * 26, (toNapeY / len) * 20 + 2.5, (toNapeZ / len) * 26);

    this.camYaw = Math.atan2(-toNapeX, -toNapeZ);
    this.playerYaw = this.camYaw;
    this.camPitch = THREE.MathUtils.clamp(Math.atan2(toNapeY, Math.hypot(toNapeX, toNapeZ)), -0.5, 0.65);

    this.cleaveArcs.spawnArc(blinkX, blinkY + 0.8, blinkZ, this.camYaw, this.camPitch * 0.5, 0.32, 3.8, 0xc084fc);
    this.celLightning.strike(
      _v3.set(depX, depY + 1.3, depZ),
      _v4.set(blinkX, blinkY + 1.2, blinkZ),
      0xc084fc,
      0.32,
      2,
      0.28,
    );
    this.lightningColorHex = 0xc084fc;
    this.lightningFlash = Math.max(this.lightningFlash, 0.48);
    this.spawnParticles(blinkX, blinkY + 0.8, blinkZ, 20, 10, 0.82, 0.48, 1.0, 0.4, 0.58, 1.0, 'mote');
    this.audio.playHookFire();
    this.audio.playSlash(true);
    this.trauma = Math.min(1, this.trauma + 0.38);
    this.impactColor = 'violet';
    this.impactFlash = 0.78;
    this.cinemaLetterbox = Math.max(this.cinemaLetterbox, 0.72);
    this.showCallout('ASH BLINK BEHIND NAPE — PRESS TAB TO SEVER!', 'crit');
    this.emitHudSnapshot(true);
  }

  private castCrimsonArc(gasCost: number, cooldown: number): void {
    this.gas = Math.max(0, this.gas - gasCost);
    this.spellCooldown = cooldown;
    this.crimsonArcActive = true;
    this.slashIsSpin = true;
    this.slashTimer = 0.46;
    this.slashCooldown = 0.42;
    this.slashHitIds.clear();

    this.camera.getWorldDirection(_camFwd);
    this.playerVel.addScaledVector(_camFwd, 19);
    this.playerVel.y = Math.max(this.playerVel.y, 7.5);
    this.grounded = false;

    // Massive blazing crimson-gold 3D Spell-Cleave wave + volumetric flame billow + grass shockwave!
    const waveX = this.playerPos.x + _camFwd.x * 2.6;
    const waveY = this.playerPos.y + 1.5 + _camFwd.y * 1.4;
    const waveZ = this.playerPos.z + _camFwd.z * 2.6;
    this.cleaveArcs.spawnArc(waveX, waveY, waveZ, this.camYaw, this.camPitch * 0.5, -0.22, 6.2, 0xf43f5e);
    this.cleaveArcs.spawnArc(waveX, waveY, waveZ, this.camYaw + 0.14, this.camPitch * 0.5, 0.36, 4.9, 0xfbbf24);
    this.triggerCelLightning(
      _v3.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z),
      _v4.set(waveX + _camFwd.x * 9.5, Math.max(1.2, waveY + _camFwd.y * 4.5), waveZ + _camFwd.z * 9.5),
      0xf43f5e,
      0.34,
      3,
      0.68,
    );
    this.billows.trigger(waveX + _camFwd.x * 3.0, Math.max(1.2, waveY), waveZ + _camFwd.z * 3.0, 4.8, 'crimson');
    this.triggerGrassShockwave(waveX, 0, waveZ, 1.15);

    this.spawnParticles(waveX, waveY, waveZ, 24, 15, 0.98, 0.24, 0.22, 0.48, 0.58, 0.65, 'flame');
    this.spawnParticles(waveX, waveY, waveZ, 18, 16, 1.0, 0.84, 0.32, 0.36, 0.52, 0.75, 'spark');
    this.audio.playSlash(true);
    this.trauma = Math.min(1, this.trauma + 0.52);
    this.impactColor = 'crimson';
    this.impactFlash = 0.92;
    this.cinemaLetterbox = Math.max(this.cinemaLetterbox, 0.85);
    this.showCallout('CRIMSON ARC — ARMOR CLEAVE!', 'devastating');
    this.emitHudSnapshot(true);
  }

  private toggleColossusForm(): void {
    if (this.isColossus) {
      this.exitColossusForm(true);
      return;
    }

    if (this.colossusCharge < 100) {
      this.showCallout(
        `COLOSSUS CORE ${Math.floor(this.colossusCharge)}% — SLAY OR COLLECT RELICS`,
        'normal',
      );
      return;
    }

    // Awaken 14m Playable Ashen Colossus!
    this.tutUsedPower = true;
    this.detachSling(false);
    this.releaseHook('left');
    this.releaseHook('right');
    this.isColossus = true;
    this.colossusTimer = this.colossusMaxDuration;
    this.colossusCharge = 0;
    this.colossusSlamTimer = 0.32;
    this.colossusSlamCooldown = 0.35;
    this.playerPos.y = Math.max(0, Math.min(this.playerPos.y, 2.0));
    this.resolveColossusBuildingCollision(4.8);
    this.playerVel.set(0, 0, 0);
    this.grounded = true;
    this.hp = Math.min(this.stats.maxHp, this.hp + 35);
    this.playerInvulnTimer = 1.6;

    this.scout.root.visible = false;
    this.leftWireMesh.visible = false;
    this.rightWireMesh.visible = false;
    this.colossusRig.root.visible = true;
    this.colossusRig.root.position.copy(this.playerPos);
    this.colossusRig.root.rotation.y = this.playerYaw;

    // Volcanic Colossus Awakening eruption: MAPPA sky lightning pillar + volumetric fire billows + sigil!
    this.triggerSkyLightning(this.playerPos.x, this.playerPos.z, 0xfbbf24, 62, 0.96);
    this.triggerCelLightning(
      _v3.set(this.playerPos.x, 12.5, this.playerPos.z),
      _v4.set(this.playerPos.x + 10.5, 0.3, this.playerPos.z + 6.5),
      0xf97316,
      0.34,
      2,
      0.85,
    );
    this.triggerCelLightning(
      _v3.set(this.playerPos.x, 11.5, this.playerPos.z),
      _v4.set(this.playerPos.x - 9.5, 0.3, this.playerPos.z - 7.5),
      0xfff08a,
      0.32,
      2,
      0.85,
    );
    this.billows.trigger(this.playerPos.x, 1.5, this.playerPos.z, 9.6, 'fire');
    this.cleaveArcs.spawnSigil(this.playerPos.x, 0.18, this.playerPos.z, 12.5, 0xf97316);
    this.triggerGrassShockwave(this.playerPos.x, 0, this.playerPos.z, 1.85);
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 6.5, this.playerPos.z, 34, 22, 1.0, 0.72, 0.22, 0.82, 0.92, 1.5, 'flame');
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 4.5, this.playerPos.z, 28, 22, 1.0, 0.86, 0.36, 0.46, 0.85, 1.4, 'spark');
    this.trauma = 0.95;
    this.impactColor = 'crimson';
    this.impactFlash = 1.0;
    this.cinemaLetterbox = 1.0;
    this.audio.playTitanRoar(true);
    this.audio.playNapeSever(true);
    this.showCallout('ASHEN COLOSSUS AWAKENED! [CLICK / TAB TO SMASH]', 'devastating');
    this.emitHudSnapshot(true);
  }

  private exitColossusForm(ejectSkyward: boolean): void {
    if (!this.isColossus) return;
    this.isColossus = false;
    this.colossusTimer = 0;
    this.colossusRig.root.visible = false;
    this.scout.root.visible = true;
    this.gas = this.stats.maxGas;
    this.playerInvulnTimer = 1.2;

    if (ejectSkyward) {
      this.playerPos.y += 10.5;
      this.playerVel.set(-Math.sin(this.camYaw) * 14, 18, -Math.cos(this.camYaw) * 14);
      this.grounded = false;
    }

    this.spawnParticles(this.playerPos.x, this.playerPos.y, this.playerPos.z, 22, 12, 0.94, 0.86, 0.78, 0.75, 0.95, 1.4, 'smoke');
    this.audio.playHookFire();
    this.showCallout('EJECTED FROM COLOSSUS — AETHER RESTORED', 'crit');
    this.emitHudSnapshot(true);
  }

  private executeColossusSlam(): void {
    if (this.colossusSlamCooldown > 0) return;

    this.colossusSlamSide *= -1;
    this.colossusSlamTimer = 0.42;
    this.colossusSlamCooldown = 0.46;

    const isJumpSlam = !this.grounded;
    const speed = this.playerVel.length();
    const slamDmg = calculateColossusSlamDamage(speed, this.stats.damageMultiplier, isJumpSlam);

    // Lunge slightly forward in facing direction
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    this.playerYaw = this.camYaw;
    this.playerVel.x += fwdX * 12;
    this.playerVel.z += fwdZ * 12;
    if (isJumpSlam) {
      this.playerVel.y = Math.min(this.playerVel.y, -24);
    }

    const impactX = this.playerPos.x + fwdX * 5.2;
    const impactZ = this.playerPos.z + fwdZ * 5.2;
    this.triggerCelLightning(
      _v3.set(impactX + (Math.random() - 0.5) * 4, isJumpSlam ? 38 : 22, impactZ + (Math.random() - 0.5) * 4),
      _v4.set(impactX, 0.4, impactZ),
      0xfbbf24,
      isJumpSlam ? 0.46 : 0.32,
      isJumpSlam ? 3 : 2,
      isJumpSlam ? 0.72 : 0.46,
    );
    this.billows.trigger(impactX, 1.0, impactZ, isJumpSlam ? 7.6 : 5.4, 'fire');
    this.cleaveArcs.spawnArc(
      impactX,
      6.4,
      impactZ,
      this.camYaw,
      0.15,
      this.colossusSlamSide * 0.48,
      7.2,
      0xf97316,
    );
    this.triggerGrassShockwave(impactX, 0, impactZ, isJumpSlam ? 1.8 : 1.25);
    this.spawnParticles(impactX, 2.2, impactZ, 24, 18, 1.0, 0.48, 0.14, 0.65, 0.76, 1.2, 'flame');
    this.spawnParticles(impactX, 1.4, impactZ, 18, 14, 0.85, 0.78, 0.7, 0.72, 0.82, 0.85, 'smoke');
    this.trauma = Math.min(1, this.trauma + (isJumpSlam ? 0.85 : 0.58));
    this.impactColor = 'gold';
    this.impactFlash = isJumpSlam ? 0.88 : 0.62;
    this.cinemaLetterbox = Math.max(this.cinemaLetterbox, isJumpSlam ? 0.9 : 0.6);
    this.audio.playNapeSever(true);

    const slamRadius = isJumpSlam ? 15.5 : 12.8;
    let hits = 0;

    for (const t of this.titans) {
      if (t.state === 'ko') continue;
      const dx = t.rig.root.position.x - impactX;
      const dz = t.rig.root.position.z - impactZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= slamRadius + t.rig.bodyRadius) {
        hits += 1;
        t.hp = Math.max(0, t.hp - slamDmg);
        t.hitFlash = 1.0;

        // Knock enemy back violently!
        const inv = 1 / Math.max(0.5, dist);
        t.rig.root.position.x += dx * inv * 4.2;
        t.rig.root.position.z += dz * inv * 4.2;
        if (t.state === 'telegraph' || t.state === 'attack') {
          t.state = 'recover';
          t.stateTimer = 0.85;
        }

        this.spawnParticles(
          t.rig.root.position.x,
          t.rig.height * 0.55,
          t.rig.root.position.z,
          18,
          14,
          1.0,
          0.32,
          0.16,
          0.48,
          0.65,
          1.2,
        );

        if (t.hp <= 0) {
          this.handleTitanEliminated(t, slamDmg, speed, true, true, 0);
        }
      }
    }

    if (hits > 0) {
      this.hitstopTimer = isJumpSlam ? 0.068 : 0.045;
      this.showCallout(
        isJumpSlam
          ? `COLOSSUS METEOR SLAM! ${slamDmg} DMG (${hits} HIT)`
          : `TITAN HAYMAKER! ${slamDmg} DMG`,
        'devastating',
      );
    }
  }

  // ---- Input & Lifecycle Binding ----

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Tab' && (this.phase === 'playing' || this.phase === 'paused')) {
      e.preventDefault();
    }
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      if (this.phase === 'playing') e.preventDefault();
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pause();
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resume();
      }
      return;
    }

    if (code === 'KeyM') {
      this.audio.setMuted(!this.audio.isMuted());
      return;
    }

    if (this.phase !== 'playing') return;

    const alreadyHeld = this.keys.has(code);
    this.keys.add(code);

    if (!alreadyHeld) {
      if (code === 'KeyG') {
        this.toggleColossusForm();
        return;
      }

      if (code === 'Digit1') {
        this.handleSpellKey('rift_spiral');
        return;
      }
      if (code === 'Digit2') {
        this.handleSpellKey('ash_blink');
        return;
      }
      if (code === 'Digit3') {
        this.handleSpellKey('crimson_arc');
        return;
      }

      // Colossus controls route cleanly
      if (this.isColossus) {
        if (code === 'Space') {
          this.jumpBufferTimer = 0.16;
        } else if (code === 'Tab' || code === 'KeyJ' || code === 'KeyX') {
          this.executeColossusSlam();
        } else if (code === 'KeyV') {
          this.cycleTargetLock();
        }
        return;
      }

      if (code === 'Space') {
        if (this.slingTitanId !== null) {
          this.detachSling(true);
        } else if (this.grounded || this.wallStanding) {
          this.jumpBufferTimer = 0.16;
        } else if (!this.leftHook.active && !this.rightHook.active) {
          this.fireAutoSwingHook();
        }
      } else if (code === 'Tab') {
        this.handleTabAction();
      } else if (code === 'KeyV') {
        this.cycleTargetLock();
      } else if (code === 'KeyC') {
        if (this.pointerLocked) {
          this.exitPointerLock();
        } else {
          this.requestPointerLock();
        }
      } else if (code === 'KeyQ') {
        this.autoSwingActive = false;
        this.slingTitanId = null;
        this.fireHook('left');
      } else if (code === 'KeyE') {
        this.autoSwingActive = false;
        this.slingTitanId = null;
        this.fireHook('right');
      } else if (code === 'KeyF') {
        this.autoSwingActive = false;
        this.slingTitanId = null;
        this.zipReelActive = true;
        this.fireHook('left');
        this.fireHook('right');
      } else if (code === 'KeyJ' || code === 'KeyX') {
        this.attackBufferTimer = 0.16;
      } else if (code === 'KeyR') {
        this.tryReloadBlades();
      } else if (code === 'KeyT' || code === 'Enter') {
        if (this.nearPortal && this.portalCooldown <= 0) {
          this.transferToChapter(this.nearPortal.targetId);
        } else if (code === 'KeyT') {
          this.tryResupply();
        }
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'Space') {
      if (this.autoSwingActive) {
        this.autoSwingActive = false;
        this.releaseHook('left');
        this.releaseHook('right');
      }
    } else if (code === 'KeyQ') {
      this.releaseHook('left');
    } else if (code === 'KeyE') {
      this.releaseHook('right');
    } else if (code === 'KeyF') {
      this.zipReelActive = false;
      this.releaseHook('left');
      this.releaseHook('right');
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();

    if (e.button === 0) {
      this.mouseLeftDown = true;
      this.isDraggingCam = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.dragDistSq = 0;
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      if (this.isColossus) {
        this.executeColossusSlam();
      } else {
        this.attackBufferTimer = 0.16;
      }
    } else if (e.button === 2 && !this.isColossus) {
      this.mouseRightDown = true;
      this.zipReelActive = true;
      this.fireHook('left');
      this.fireHook('right');
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      if (this.phase === 'playing' && !this.pointerLocked && this.isDraggingCam && this.dragDistSq < 100) {
        if (this.isColossus) {
          this.executeColossusSlam();
        } else {
          this.attackBufferTimer = 0.16;
        }
      }
      this.mouseLeftDown = false;
      this.isDraggingCam = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
      this.zipReelActive = false;
      this.releaseHook('left');
      this.releaseHook('right');
    }
  };

  private isInteractiveUiTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      target.closest('button, input, select, textarea, a, [data-testid="zone-transfer-menu"]'),
    );
  }

  private onMouseLeave = () => {
    this.hasHoverPos = false;
    this.hoverClientX = -1;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') {
      this.hasHoverPos = false;
      return;
    }

    if (this.pointerLocked) {
      const next = applyCameraLookDelta({
        yaw: this.camYaw,
        pitch: this.camPitch,
        dx: e.movementX,
        dy: e.movementY,
        sensitivity: this.controls.sensitivity,
        invertX: this.controls.invertX,
        invertY: this.controls.invertY,
        scale: 0.0024,
      });
      this.camYaw = next.yaw;
      this.camPitch = next.pitch;
      this.manualLookGraceTimer = 0.45;
      return;
    }

    if (this.isDraggingCam) {
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.hoverLastX = e.clientX;
      this.hoverLastY = e.clientY;
      this.hoverClientX = e.clientX;
      this.hasHoverPos = true;
      this.dragDistSq += dx * dx + dy * dy;
      const next = applyCameraLookDelta({
        yaw: this.camYaw,
        pitch: this.camPitch,
        dx,
        dy,
        sensitivity: this.controls.sensitivity,
        invertX: this.controls.invertX,
        invertY: this.controls.invertY,
        scale: 0.0046,
      });
      this.camYaw = next.yaw;
      this.camPitch = next.pitch;
      this.manualLookGraceTimer = 0.45;
      return;
    }

    // 1-finger seamless free-look on mouse / touchpad hover over the viewport (simultaneous X + Y!)
    if (this.isInteractiveUiTarget(e.target)) {
      this.hasHoverPos = false;
      this.hoverClientX = -1;
      return;
    }

    if (!this.hasHoverPos) {
      this.hasHoverPos = true;
      this.hoverLastX = e.clientX;
      this.hoverLastY = e.clientY;
      this.hoverClientX = e.clientX;
      return;
    }

    const dx = e.clientX - this.hoverLastX;
    const dy = e.clientY - this.hoverLastY;
    this.hoverLastX = e.clientX;
    this.hoverLastY = e.clientY;
    this.hoverClientX = e.clientX;

    if (dx !== 0 || dy !== 0) {
      const next = applyCameraLookDelta({
        yaw: this.camYaw,
        pitch: this.camPitch,
        dx,
        dy,
        sensitivity: this.controls.sensitivity,
        invertX: this.controls.invertX,
        invertY: this.controls.invertY,
        scale: 0.0038,
      });
      this.camYaw = next.yaw;
      this.camPitch = next.pitch;
      this.manualLookGraceTimer = 0.45;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    // Normalize wheel deltaMode (line/page vs pixel) so both axes stay smooth on any touchpad/mouse
    const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
    const dx = e.deltaX * modeScale;
    const dy = e.deltaY * modeScale;
    const next = applyCameraLookDelta({
      yaw: this.camYaw,
      pitch: this.camPitch,
      dx,
      dy,
      sensitivity: this.controls.sensitivity,
      invertX: this.controls.invertX,
      invertY: this.controls.invertY,
      scale: 0.0028,
    });
    this.camYaw = next.yaw;
    this.camPitch = next.pitch;
    this.manualLookGraceTimer = 0.45;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.hasHoverPos = false;
  };

  private onWindowBlur = () => {
    this.clearInputs();
    this.releaseHook('left');
    this.releaseHook('right');
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearInputs();
      this.releaseHook('left');
      this.releaseHook('right');
      this.audio.silenceLoops();
    }
  };

  private onTouchStart = (e: TouchEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    if (this.touchCamId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.touchCamId = t.identifier;
      this.touchCamLastX = t.clientX;
      this.touchCamLastY = t.clientY;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (this.phase !== 'playing' || this.touchCamId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchCamId) {
        e.preventDefault();
        const dx = t.clientX - this.touchCamLastX;
        const dy = t.clientY - this.touchCamLastY;
        this.touchCamLastX = t.clientX;
        this.touchCamLastY = t.clientY;
        const next = applyCameraLookDelta({
          yaw: this.camYaw,
          pitch: this.camPitch,
          dx,
          dy,
          sensitivity: this.controls.sensitivity,
          invertX: this.controls.invertX,
          invertY: this.controls.invertY,
          scale: 0.0058,
        });
        this.camYaw = next.yaw;
        this.camPitch = next.pitch;
        this.manualLookGraceTimer = 0.45;
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (this.touchCamId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchCamId) {
        this.touchCamId = null;
        break;
      }
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(200, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
    if (this.world && !this.disposed) {
      if (this.phase === 'title') {
        this.stepTitleFlyover(0.001);
      }
      this.renderFrame();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('mouseleave', this.onMouseLeave);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  // ---- Umbral Rig Grapple Anchor Selection & Firing ----

  private findBestAnchor(side: 'left' | 'right'): {
    point: THREE.Vector3;
    titanId: string | null;
    part: 'world' | 'body' | 'nape';
  } | null {
    if (!this.world) return null;

    this.camera.getWorldDirection(_camFwd);
    _camRight.crossVectors(_camFwd, _up).normalize();
    const maxRange = this.stats.maxHookRange;
    const origin = _v1.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);
    const sideSign = side === 'left' ? -1 : 1;

    let bestScore = -Infinity;
    let bestPoint: THREE.Vector3 | null = null;
    let bestTitanId: string | null = null;
    let bestPart: 'world' | 'body' | 'nape' = 'world';

    for (const t of this.titans) {
      if (t.state === 'ko') continue;
      t.rig.getNapeWorldPos(_v2);
      const toNape = _v3.subVectors(_v2, origin);
      const dist = toNape.length();
      if (dist > 3 && dist <= maxRange) {
        const dir = _v4.copy(toNape).divideScalar(dist);
        const aimDot = dir.dot(_camFwd);
        const isLocked = this.lockedTitanId === t.rig.id;
        if (aimDot > (isLocked ? 0.35 : 0.68)) {
          const score = aimDot * 3.0 + (1 - dist / maxRange) * 0.65 + (isLocked ? 1.45 : 0.55);
          if (score > bestScore) {
            bestScore = score;
            bestPoint = _v2.clone();
            bestTitanId = t.rig.id;
            bestPart = 'nape';
          }
        }
      }
    }

    for (let i = 0; i < this.world.grappleAnchors.length; i++) {
      const a = this.world.grappleAnchors[i];
      const dx = a.x - origin.x;
      const dy = a.y - origin.y;
      const dz = a.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 4.5 || dist > maxRange) continue;

      const inv = 1 / dist;
      const aimDot = (dx * _camFwd.x + dy * _camFwd.y + dz * _camFwd.z) * inv;
      if (aimDot < 0.42) continue;

      const sideDot = (dx * _camRight.x + dz * _camRight.z) * inv * sideSign;
      const heightBonus = dy > 2 ? 0.25 : 0;
      const score = aimDot * 2.2 + sideDot * 0.42 + heightBonus + (1 - dist / maxRange) * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = a;
        bestTitanId = null;
        bestPart = 'world';
      }
    }

    if (!bestPoint) {
      _raycaster.set(this.camera.position, _camFwd);
      _raycaster.far = maxRange + 8;
      const hits = _raycaster.intersectObjects(this.world.grappleMeshes, true);
      if (hits.length > 0 && hits[0].distance <= maxRange + 6) {
        bestPoint = hits[0].point.clone();
        bestTitanId = null;
        bestPart = 'world';
      }
    }

    if (!bestPoint) return null;
    return { point: bestPoint, titanId: bestTitanId, part: bestPart };
  }

  private fireHook(side: 'left' | 'right'): void {
    const candidate = this.findBestAnchor(side);
    if (!candidate) return;
    const hook = side === 'left' ? this.leftHook : this.rightHook;
    hook.active = true;
    hook.anchor = { x: candidate.point.x, y: candidate.point.y, z: candidate.point.z };
    hook.ropeLength = Math.max(
      4,
      Math.hypot(
        candidate.point.x - this.playerPos.x,
        candidate.point.y - (this.playerPos.y + 1.1),
        candidate.point.z - this.playerPos.z,
      ),
    );
    hook.targetTitanId = candidate.titanId;
    hook.targetPart = candidate.part;
    if (side === 'left') this.leftWireWhip = 0.24;
    else this.rightWireWhip = 0.24;
    this.tutGrappled = true;
    this.scout.triggerHookRecoil(side);
    this.trauma = Math.min(1, this.trauma + 0.12);
    this.audio.playHookFire();
    // Anchor spark + dust puff burst on grapple impact!
    this.spawnParticles(candidate.point.x, candidate.point.y, candidate.point.z, 10, 8, 1.0, 0.88, 0.52, 0.24, 0.38, 0.7, 'spark');
    this.spawnParticles(candidate.point.x, candidate.point.y, candidate.point.z, 5, 4, 0.88, 0.86, 0.84, 0.42, 0.52, 0.5, 'smoke');
  }

  private releaseHook(side: 'left' | 'right'): void {
    const hook = side === 'left' ? this.leftHook : this.rightHook;
    hook.active = false;
    hook.targetTitanId = null;
  }

  private tryReloadBlades(): void {
    if (this.bladeDurability >= this.stats.maxBladeDurability - 1) return;
    if (this.spareBlades <= 0) {
      this.showCallout('NO SPARE RIFTBLADES — FIND SUPPLY FLARE', 'normal');
      return;
    }
    this.spareBlades -= 1;
    this.bladeDurability = this.stats.maxBladeDurability;
    this.audio.playReload();
    this.showCallout('RIFTBLADES REPLACED', 'normal');
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z, 8, 5, 0.85, 0.92, 1.0, 0.18, 0.35, 0.8);
  }

  private tryResupply(silentIfFar = false): void {
    if (!this.world) return;
    let near = false;
    for (const sp of this.world.supplyPoints) {
      if (sp.distanceTo(this.playerPos) <= 7.4) {
        near = true;
        break;
      }
    }
    if (!near) {
      if (!silentIfFar) this.showCallout('MOVE TO GREEN SUPPLY FLARE', 'normal');
      return;
    }
    const needsRefill =
      this.gas < this.stats.maxGas - 4 ||
      this.spareBlades < this.stats.maxSpareBlades ||
      this.bladeDurability < this.stats.maxBladeDurability - 4 ||
      this.hp < this.stats.maxHp;
    if (!needsRefill) return;

    this.gas = this.stats.maxGas;
    this.spareBlades = this.stats.maxSpareBlades;
    this.bladeDurability = this.stats.maxBladeDurability;
    this.hp = Math.min(this.stats.maxHp, this.hp + 35);
    this.audio.playResupply();
    this.showCallout('AETHER & RIFTBLADES RESUPPLIED', 'crit');
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z, 18, 7, 0.35, 0.95, 0.58, 0.28, 0.65, 1.4);
  }

  private isRearOrHighFlank(titan: TitanActor, napeWorldPos: THREE.Vector3): boolean {
    const titanFwdX = Math.sin(titan.yaw);
    const titanFwdZ = Math.cos(titan.yaw);
    const dx = this.playerPos.x - napeWorldPos.x;
    const dz = this.playerPos.z - napeWorldPos.z;
    const hLen = Math.hypot(dx, dz) || 1;
    const frontDot = (dx * titanFwdX + dz * titanFwdZ) / hLen;
    const isHighAboveNeck = this.playerPos.y + 1.1 >= napeWorldPos.y - 0.35;
    if (titan.rig.archetype === 'iron_construct') {
      return frontDot < 0.55 || this.playerPos.y + 1.0 >= napeWorldPos.y - 1.1;
    }
    return frontDot < 0.35 || isHighAboveNeck;
  }

  private getPrimaryCombatTitan(): TitanActor | null {
    if (this.slingTitanId) {
      const slung = this.titans.find((t) => t.rig.id === this.slingTitanId && t.state !== 'ko');
      if (slung) return slung;
    }
    if (this.lockedTitanId) {
      const locked = this.titans.find((t) => t.rig.id === this.lockedTitanId && t.state !== 'ko');
      if (locked) return locked;
    }
    const colliders = this.world?.colliders ?? [];
    const eyeP0 = { x: this.playerPos.x, y: this.playerPos.y + 1.4, z: this.playerPos.z };
    let best: TitanActor | null = null;
    let bestScore = Infinity;
    for (const t of this.titans) {
      if (t.state === 'ko') continue;
      t.rig.getNapeWorldPos(_v2);
      const dist = _v2.distanceTo(this.playerPos);
      // Prefer targets with a clear flight corridor so Tab never picks a wall-hidden enemy over an open one
      let blocked = false;
      for (let i = 0; i < colliders.length; i++) {
        if (segmentIntersectsAABB(eyeP0, _v2, colliders[i], 0.9)) {
          blocked = true;
          break;
        }
      }
      const effectiveDist = dist + (blocked ? 28 : 0);
      if (effectiveDist < bestScore) {
        bestScore = effectiveDist;
        best = t;
      }
    }
    return best;
  }

  private handleTabAction(): void {
    // Beat 2: Already slinging toward a target -> enforce short arming grace so blind double-tap doesn't feel cheap
    if (this.slingTitanId !== null) {
      if (this.slingArmTimer > 0) {
        this.showCallout('SLINGING — FLANK [A/D] & WAIT FOR GOLD RING!', 'normal');
        return;
      }
      this.executeTimedSlash(true);
      return;
    }

    const target = this.getPrimaryCombatTitan();
    if (!target) {
      this.executeSlash();
      return;
    }

    target.rig.getNapeWorldPos(_v2);
    const dist = _v2.distanceTo(this.playerPos);

    if (dist <= 16.5) {
      this.executeTimedSlash(true);
      return;
    }

    if (dist <= 64) {
      this.startTitanSling(target);
      this.tutGrappled = true;
    } else {
      // Instead of noisy center spam, softly fire auto-swing hook toward the enemy!
      this.fireAutoSwingHook();
    }
  }

  private startTitanSling(target: TitanActor): void {
    target.rig.getNapeWorldPos(_v2);

    const moveRight =
      (this.keys.has('KeyD') ? 1 : 0) -
      (this.keys.has('KeyA') ? 1 : 0) +
      (Math.abs(this.virtualMoveRight) > 0.25 ? Math.sign(this.virtualMoveRight) : 0);
    if (moveRight !== 0) {
      this.slingFlankSign = Math.sign(moveRight);
    } else {
      const titanFwdX = Math.sin(target.yaw);
      const titanFwdZ = Math.cos(target.yaw);
      const crossY = titanFwdX * (this.playerPos.z - _v2.z) - titanFwdZ * (this.playerPos.x - _v2.x);
      this.slingFlankSign = crossY >= 0 ? 1 : -1;
    }

    // Smart Obstacle-Aware Tab AI: check for walls/buildings blocking the flight path!
    const steer = computeSmartSlingSteer({
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      playerVel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      targetPos: { x: _v2.x, y: _v2.y, z: _v2.z },
      colliders: this.world?.colliders ?? [],
      flankSign: this.slingFlankSign,
    });

    const aimTarget = steer.mode === 'direct' ? { x: _v2.x, y: _v2.y, z: _v2.z } : steer.waypoint;
    const toAim = _v3.set(
      aimTarget.x - this.playerPos.x,
      aimTarget.y - this.playerPos.y,
      aimTarget.z - this.playerPos.z,
    );
    const dist = Math.max(0.1, toAim.length());

    const anchor = { x: aimTarget.x, y: aimTarget.y, z: aimTarget.z };
    this.leftHook.active = true;
    this.leftHook.anchor = { ...anchor };
    this.leftHook.ropeLength = Math.max(4, dist);
    this.leftHook.targetTitanId = target.rig.id;
    this.leftHook.targetPart = 'nape';

    this.rightHook.active = true;
    this.rightHook.anchor = { ...anchor };
    this.rightHook.ropeLength = Math.max(4, dist);
    this.rightHook.targetTitanId = target.rig.id;
    this.rightHook.targetPart = 'nape';

    this.slingTitanId = target.rig.id;
    this.slingArmTimer = 0.24;
    this.slingWallVaultCooldown = 0;
    this.autoSwingActive = false;
    this.grounded = false;
    this.gas = Math.max(0, this.gas - 5);

    const dir = _v4.copy(toAim).divideScalar(dist);
    const horizLen = Math.hypot(dir.x, dir.z) || 1;
    const tangRightX = -dir.z / horizLen;
    const tangRightZ = dir.x / horizLen;

    const launchSpeed = Math.max(22, Math.min(30, this.playerVel.length() * 0.72 + 17));
    const lateralKick = steer.mode === 'curve_around' ? 0 : this.slingFlankSign * 9.0;
    const liftY =
      steer.mode === 'vault_roof'
        ? Math.max(17.5, dir.y * launchSpeed + 10.5)
        : Math.max(9.5, dir.y * launchSpeed + 7.2);

    this.playerVel.set(
      dir.x * launchSpeed + tangRightX * lateralKick,
      liftY,
      dir.z * launchSpeed + tangRightZ * lateralKick,
    );

    if (steer.mode === 'vault_roof') {
      this.scout.triggerVaultFlip();
    }

    this.audio.playHookFire();
    this.spawnParticles(anchor.x, anchor.y, anchor.z, 8, 6, 0.72, 0.9, 1.0, 0.22, 0.35, 0.7);
  }

  private detachSling(vaultUp: boolean): void {
    this.slingTitanId = null;
    this.slingArmTimer = 0;
    this.releaseHook('left');
    this.releaseHook('right');
    if (vaultUp) {
      this.playerVel.y = Math.max(this.playerVel.y, 13.5);
      this.audio.playHookFire();
      this.showCallout('VAULTED!', 'normal');
      this.spawnParticles(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z, 10, 6, 0.85, 0.94, 1.0, 0.24, 0.35, 1.0);
    }
  }

  private executeTimedSlash(fromTab: boolean): void {
    if (this.slashCooldown > 0) return;

    const target = this.getPrimaryCombatTitan();
    if (!target) {
      this.executeSlash();
      return;
    }

    target.rig.getNapeWorldPos(_v2);
    const toNape = _v3.subVectors(_v2, this.playerPos);
    const dist = toNape.length();
    const isFlank = this.isRearOrHighFlank(target, _v2);
    const speedMs = this.playerVel.length();

    const evalRes = evaluateTimedStrikeWindow(dist, isFlank, speedMs);

    if (evalRes.quality === 'too_far') {
      this.slashIsSpin = false;
      this.slashTimer = 0.2;
      this.slashCooldown = 0.38;
      this.slashHitIds.clear();
      this.pendingStrikeQuality = 'none';
      this.pendingStrikeTargetId = null;
      this.pendingStrikeMult = 1.0;
      this.pendingStrikeGasRefund = 0;
      this.audio.playSlash(false);
      if (fromTab || this.slingTitanId !== null) {
        this.showCallout('TOO EARLY — WAIT FOR RING!', 'normal');
      }
      return;
    }

    if (this.slingTitanId !== null) {
      this.detachSling(false);
    }

    const dir = _v4.copy(toNape).divideScalar(Math.max(0.01, dist));
    this.pendingStrikeQuality = evalRes.quality;
    this.pendingStrikeTargetId = target.rig.id;
    this.pendingStrikeMult = evalRes.damageMultiplier;
    this.pendingStrikeGasRefund = evalRes.gasRefund;

    const isPerfect = evalRes.quality === 'perfect';
    const isGood = evalRes.quality === 'good';
    this.slashIsSpin = isPerfect || isGood || speedMs >= 20;
    this.slashTimer = isPerfect ? 0.44 : 0.36;
    this.slashCooldown = isPerfect ? 0.34 : 0.4;
    this.slashHitIds.clear();

    const lungeSpeed = isPerfect
      ? Math.max(38, speedMs + 14)
      : isGood
        ? Math.max(28, speedMs + 10)
        : Math.max(18, speedMs * 0.85);
    this.playerVel.set(dir.x * lungeSpeed, dir.y * lungeSpeed + (isPerfect ? 3.5 : 1.5), dir.z * lungeSpeed);
    this.audio.playSlash(this.slashIsSpin);

    if (isPerfect) {
      this.cleaveArcs.spawnArc(
        this.playerPos.x + dir.x * 1.8,
        this.playerPos.y + 1.3 + dir.y * 1.2,
        this.playerPos.z + dir.z * 1.8,
        this.camYaw,
        this.camPitch * 0.6,
        -0.38,
        4.6,
        0xfbbf24,
      );
      this.spawnParticles(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z, 18, 12, 1.0, 0.86, 0.35, 0.34, 0.48, 0.8, 'spark');
    } else if (isGood) {
      this.cleaveArcs.spawnArc(
        this.playerPos.x + dir.x * 1.5,
        this.playerPos.y + 1.3 + dir.y * 1.0,
        this.playerPos.z + dir.z * 1.5,
        this.camYaw,
        this.camPitch * 0.5,
        0.28,
        3.6,
        0x38bdf8,
      );
    }
  }

  private executeSlash(): void {
    if (this.slashCooldown > 0) return;

    const primary = this.getPrimaryCombatTitan();
    if (primary) {
      primary.rig.getNapeWorldPos(_v2);
      if (this.slingTitanId !== null || _v2.distanceTo(this.playerPos) <= 18.0) {
        this.executeTimedSlash(false);
        return;
      }
    }

    const speed = this.playerVel.length();
    const isSpin = speed >= 18 || !this.grounded || this.leftHook.active || this.rightHook.active;
    this.slashIsSpin = isSpin;
    this.slashTimer = isSpin ? 0.34 : 0.24;
    this.slashCooldown = isSpin ? 0.38 : 0.28;
    this.slashHitIds.clear();
    this.pendingStrikeQuality = 'none';
    this.pendingStrikeTargetId = null;
    this.pendingStrikeMult = 1.0;
    this.pendingStrikeGasRefund = 0;

    this.camera.getWorldDirection(_camFwd);
    const lungeBoost = isSpin ? 14 : 10;
    this.playerVel.addScaledVector(_camFwd, lungeBoost);
    this.audio.playSlash(isSpin);
  }

  // ---- Main Simulation Tick ----

  private updateRelics(dt: number): void {
    if (!this.world) return;
    const t = performance.now() * 0.0028;
    const pickupRadius = this.isColossus ? 9.5 : 4.8;

    for (let i = 0; i < this.world.relics.length; i++) {
      const r = this.world.relics[i];
      if (r.collected) continue;

      r.mesh.rotation.y += dt * 1.45;
      r.mesh.position.y = r.position.y + Math.sin(t + i * 1.3) * 0.32;

      if (this.phase === 'playing') {
        const dx = this.playerPos.x - r.position.x;
        const dy = this.playerPos.y + (this.isColossus ? 6.0 : 1.2) - r.position.y;
        const dz = this.playerPos.z - r.position.z;
        if (Math.hypot(dx, dy, dz) <= pickupRadius) {
          r.collected = true;
          r.mesh.visible = false;
          this.relicsFound += 1;
          this.score += 400;
          this.runXpEarned += 150;
          if (!this.isColossus) {
            this.colossusCharge = Math.min(100, this.colossusCharge + 35);
          } else {
            this.colossusTimer = Math.min(this.colossusMaxDuration, this.colossusTimer + 6);
          }
          this.gas = this.stats.maxGas;
          this.audio.playResupply();
          this.cleaveArcs.spawnSigil(r.position.x, Math.max(0.16, r.position.y - 1.0), r.position.z, 4.2, 0xc084fc);
          this.spawnParticles(r.position.x, r.position.y, r.position.z, 24, 10, 0.82, 0.48, 1.0, 0.42, 0.82, 1.3, 'mote');
          this.spawnParticles(r.position.x, r.position.y, r.position.z, 14, 9, 1.0, 0.88, 0.38, 0.36, 0.68, 1.1, 'spark');
          this.callbacks.onProgressEvent?.({
            meritDelta: 100,
            xpDelta: 150,
            relicFound: true,
          });
          this.showCallout(
            `RELIC: ${r.loreTitle.toUpperCase()} (+35% COLOSSUS · +100 MERIT)`,
            'devastating',
          );
          this.emitHudSnapshot(true);
        }
      }
    }
  }

  private stepColossusPlaying(dt: number, moveForward: number, moveRight: number): void {
    this.colossusTimer -= dt;
    if (this.colossusSlamTimer > 0) this.colossusSlamTimer = Math.max(0, this.colossusSlamTimer - dt);
    if (this.colossusSlamCooldown > 0) this.colossusSlamCooldown = Math.max(0, this.colossusSlamCooldown - dt);

    if (this.colossusTimer <= 0) {
      this.exitColossusForm(true);
      return;
    }

    const boostHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualBoostHeld;
    const maxSpeed = boostHeld ? 30 : 19;

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let wishX = fwdX * moveForward + rightX * moveRight;
    let wishZ = fwdZ * moveForward + rightZ * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.01) {
      wishX /= wishLen;
      wishZ /= wishLen;
      this.playerVel.x += (wishX * maxSpeed - this.playerVel.x) * Math.min(1, dt * 8);
      this.playerVel.z += (wishZ * maxSpeed - this.playerVel.z) * Math.min(1, dt * 8);
    } else {
      const drag = Math.exp(-7 * dt);
      this.playerVel.x *= drag;
      this.playerVel.z *= drag;
    }

    if (this.jumpBufferTimer > 0 && this.grounded) {
      this.jumpBufferTimer = 0;
      this.playerVel.y = 22.5;
      this.grounded = false;
      this.spawnParticles(this.playerPos.x, 0.5, this.playerPos.z, 20, 12, 0.9, 0.65, 0.35, 0.55, 0.65, 0.9);
      this.trauma = Math.min(1, this.trauma + 0.35);
    }

    this.playerVel.y -= 42 * dt;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    if (this.playerPos.y <= 0) {
      if (!this.grounded && this.playerVel.y < -12) {
        // Thunderous Colossus landing shockwave + fiery dust billow!
        this.billows.trigger(this.playerPos.x, 0.8, this.playerPos.z, 5.8, 'fire');
        this.triggerGrassShockwave(this.playerPos.x, 0, this.playerPos.z, 1.5);
        this.spawnParticles(this.playerPos.x, 0.9, this.playerPos.z, 20, 14, 1.0, 0.55, 0.2, 0.62, 0.72, 0.9, 'flame');
        this.trauma = Math.min(1, this.trauma + 0.45);
      }
      this.playerPos.y = 0;
      this.playerVel.y = 0;
      this.grounded = true;
    }

    const r = Math.hypot(this.playerPos.x, this.playerPos.z);
    const maxR = (this.world?.arenaRadius ?? 92) - 8;
    if (r > maxR) {
      this.playerPos.x = (this.playerPos.x / r) * maxR;
      this.playerPos.z = (this.playerPos.z / r) * maxR;
    }
    this.resolveColossusBuildingCollision(3.4);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed > this.peakSpeedMs) this.peakSpeedMs = horizSpeed;

    if (horizSpeed > 1.5) {
      const desiredYaw = Math.atan2(-this.playerVel.x, -this.playerVel.z);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-10 * dt));
    }

    if (!this.pointerLocked && !this.isDraggingCam && moveRight !== 0) {
      this.camYaw -= moveRight * 1.15 * dt;
    }

    this.colossusRig.root.position.copy(this.playerPos);
    this.colossusRig.root.rotation.y = this.playerYaw;
    this.colossusRig.updateAnimation(dt, horizSpeed, this.grounded, this.colossusSlamTimer, this.colossusSlamSide);

    // Roaring volcanic flame tongues & embers rising from the 14m Ashen Colossus!
    if (Math.random() < 0.75) {
      this.magicFx.spawn({
        x: this.playerPos.x + (Math.random() - 0.5) * 4.5,
        y: this.playerPos.y + 3.5 + Math.random() * 7.5,
        z: this.playerPos.z + (Math.random() - 0.5) * 4.5,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 4.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 2.5,
        size: 1.05 + Math.random() * 0.65,
        maxLife: 0.62 + Math.random() * 0.35,
        r: 1.0,
        g: 0.45,
        b: 0.12,
        kind: Math.random() < 0.55 ? 'flame' : 'spark',
      });
    }

    this.audio.updateContinuous(0, horizSpeed);
    this.updateRelics(dt);
    this.checkWorldInteractables(dt);
    this.updateTitans(dt);
    this.updateVfxAndEnvironment(dt);
    this.updateCamera(dt, boostHeld);
  }

  private resolveColossusBuildingCollision(pad: number): void {
    if (!this.world) return;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.world.colliders) {
        if (this.playerPos.y >= b.maxY + 0.5) continue;
        const minX = b.minX - pad;
        const maxX = b.maxX + pad;
        const minZ = b.minZ - pad;
        const maxZ = b.maxZ + pad;
        if (
          this.playerPos.x > minX &&
          this.playerPos.x < maxX &&
          this.playerPos.z > minZ &&
          this.playerPos.z < maxZ
        ) {
          const dxMin = this.playerPos.x - minX;
          const dxMax = maxX - this.playerPos.x;
          const dzMin = this.playerPos.z - minZ;
          const dzMax = maxZ - this.playerPos.z;
          const best = Math.min(dxMin, dxMax, dzMin, dzMax);
          if (best === dxMin) this.playerPos.x = minX;
          else if (best === dxMax) this.playerPos.x = maxX;
          else if (best === dzMin) this.playerPos.z = minZ;
          else this.playerPos.z = maxZ;
        }
      }
    }
  }

  private stepPlaying(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);

    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.4);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.6);
    if (this.impactFlash > 0) this.impactFlash = Math.max(0, this.impactFlash - dt * 6.8);
    if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.4);
    if (this.updraftCooldown > 0) this.updraftCooldown = Math.max(0, this.updraftCooldown - dt);
    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    if (this.slingWallVaultCooldown > 0) {
      this.slingWallVaultCooldown = Math.max(0, this.slingWallVaultCooldown - dt);
    }
    if (this.cinemaLetterbox > 0) {
      const targetBar = this.isColossus ? 0.62 : 0;
      if (this.cinemaLetterbox > targetBar) {
        this.cinemaLetterbox = Math.max(targetBar, this.cinemaLetterbox - dt * 1.45);
      }
    } else if (this.isColossus) {
      this.cinemaLetterbox = Math.min(0.62, this.cinemaLetterbox + dt * 2.4);
    }
    const curSpd = this.playerVel.length();
    const targetSpeedLines =
      !this.isColossus && (curSpd > 22 || this.slingTitanId !== null)
        ? THREE.MathUtils.clamp((curSpd - 20) / 22 + (this.slingTitanId !== null ? 0.38 : 0), 0, 1)
        : 0;
    this.speedLines += (targetSpeedLines - this.speedLines) * (1 - Math.exp(-8 * dt));

    const targetMotionBlur =
      !this.isColossus && (curSpd > 20 || this.slingTitanId !== null)
        ? THREE.MathUtils.clamp(
            (curSpd - 18) / 28 + (this.slingTitanId !== null ? 0.28 : 0) + (this.impactFlash > 0.2 ? 0.25 : 0),
            0,
            1,
          )
        : this.impactFlash * 0.45;
    this.motionBlur += (targetMotionBlur - this.motionBlur) * (1 - Math.exp(-9 * dt));
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.callout = null;
    }
    if (this.commsTimer > 0) {
      this.commsTimer -= dt;
      if (this.commsTimer <= 0) this.comms = null;
    }

    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateVfxAndEnvironment(dt);
      if (this.defeatDelayTimer <= 0) {
        this.finishRun('defeat');
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateVfxAndEnvironment(dt * 0.25);
      this.updateCamera(dt, false);
      return;
    }

    this.elapsedSeconds += dt;
    if (this.playerInvulnTimer > 0) this.playerInvulnTimer -= dt;
    if (this.slashCooldown > 0) this.slashCooldown -= dt;
    if (this.spellCooldown > 0) this.spellCooldown = Math.max(0, this.spellCooldown - dt);
    if (this.slingArmTimer > 0) this.slingArmTimer = Math.max(0, this.slingArmTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.attackBufferTimer > 0) this.attackBufferTimer -= dt;

    // Keyboard camera look (Arrow keys respect sensitivity & invertX/invertY settings!)
    const invX = this.controls.invertX ? -1 : 1;
    const invY = this.controls.invertY ? -1 : 1;
    const keyTurnSpeed = 2.1 * this.controls.sensitivity;
    const keyPitchSpeed = 1.45 * this.controls.sensitivity;
    if (this.keys.has('ArrowLeft')) this.camYaw += keyTurnSpeed * invX * dt;
    if (this.keys.has('ArrowRight')) this.camYaw -= keyTurnSpeed * invX * dt;
    if (this.keys.has('ArrowUp')) {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + keyPitchSpeed * invY * dt, -0.78, 1.05);
    }
    if (this.keys.has('ArrowDown')) {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - keyPitchSpeed * invY * dt, -0.78, 1.05);
    }

    const moveForward = THREE.MathUtils.clamp(
      (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.virtualMoveForward,
      -1,
      1,
    );
    const moveRight = THREE.MathUtils.clamp(
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.virtualMoveRight,
      -1,
      1,
    );

    // Branch cleanly into Playable 14m Ashen Colossus simulation when transformed!
    if (this.isColossus) {
      this.stepColossusPlaying(dt, moveForward, moveRight);
      return;
    }

    // Active Obstacle-Aware Hook-Sling Orbit: vaults over roofs, curves cleanly around towers, + A/D flanking whip!
    let slungTitan: TitanActor | null = null;
    let activeSlingAnchor: { x: number; y: number; z: number } | null = null;
    if (this.slingTitanId !== null) {
      slungTitan = this.titans.find((t) => t.rig.id === this.slingTitanId && t.state !== 'ko') ?? null;
      if (!slungTitan || (!this.leftHook.active && !this.rightHook.active)) {
        this.detachSling(false);
        slungTitan = null;
      } else {
        slungTitan.rig.getNapeWorldPos(_v2);
        const dx = _v2.x - this.playerPos.x;
        const dy = _v2.y - (this.playerPos.y + 1.4);
        const dz = _v2.z - this.playerPos.z;
        const dist = Math.hypot(dx, dy, dz);

        if (dist < 2.8) {
          this.detachSling(false);
          slungTitan = null;
        } else {
          const steer = computeSmartSlingSteer({
            playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
            playerVel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
            targetPos: { x: _v2.x, y: _v2.y, z: _v2.z },
            colliders: this.world?.colliders ?? [],
            flankSign: this.slingFlankSign,
          });

          if (steer.mode !== 'direct') {
            activeSlingAnchor = steer.waypoint;
            this.playerVel.x += steer.steerAccel.x * dt;
            this.playerVel.y += steer.steerAccel.y * dt;
            this.playerVel.z += steer.steerAccel.z * dt;
            // Anti-stall parkour wall-vault: if horizontal speed dips near an obstacle, vault up & flip over!
            const hSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
            if (hSpd < 10.5 && this.slingWallVaultCooldown <= 0) {
              this.playerVel.y = Math.max(this.playerVel.y, 16.5);
              this.scout.triggerVaultFlip();
              this.slingWallVaultCooldown = 0.65;
            }
          }

          const horiz = Math.hypot(dx, dz) || 1;
          const tangRightX = -dz / horiz;
          const tangRightZ = dx / horiz;
          if (Math.abs(moveRight) > 0.15) {
            this.slingFlankSign = Math.sign(moveRight);
            const whipForce = 34 * dt;
            this.playerVel.x += tangRightX * moveRight * whipForce;
            this.playerVel.z += tangRightZ * moveRight * whipForce;
            this.playerVel.y += 5.5 * dt;
          }
        }
      }
    }

    // Smooth viewport-edge yaw turn so laptop touchpad users can rotate 360° effortlessly without PointerLock
    this.manualLookGraceTimer = Math.max(0, this.manualLookGraceTimer - dt);
    if (!this.pointerLocked && this.hasHoverPos && this.hoverClientX >= 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0) {
        const normX = (this.hoverClientX - rect.left) / rect.width;
        const edgeBand = 0.075;
        const invX = this.controls.invertX ? -1 : 1;
        if (normX < edgeBand) {
          const strength = (edgeBand - normX) / edgeBand;
          this.camYaw += 2.1 * strength * this.controls.sensitivity * invX * dt;
        } else if (normX > 1 - edgeBand) {
          const strength = (normX - (1 - edgeBand)) / edgeBand;
          this.camYaw -= 2.1 * strength * this.controls.sensitivity * invX * dt;
        }
      }
    }

    const focusTitanId = slungTitan ? slungTitan.rig.id : this.lockedTitanId;
    if (focusTitanId) {
      let focusTitan = this.titans.find((t) => t.rig.id === focusTitanId && t.state !== 'ko');
      if (!focusTitan && this.lockedTitanId) {
        const nextLive = this.titans
          .filter((t) => t.state !== 'ko')
          .sort(
            (a, b) =>
              a.rig.root.position.distanceToSquared(this.playerPos) -
              b.rig.root.position.distanceToSquared(this.playerPos),
          )[0];
        this.lockedTitanId = nextLive ? nextLive.rig.id : null;
        focusTitan = nextLive;
      }
      // Respect user manual look input so pitch/yaw are NEVER fought when looking around!
      if (focusTitan && this.manualLookGraceTimer <= 0) {
        focusTitan.rig.getNapeWorldPos(_v2);
        const dx = _v2.x - this.playerPos.x;
        const dy = _v2.y - (this.playerPos.y + 1.8);
        const dz = _v2.z - this.playerPos.z;
        const horiz = Math.hypot(dx, dz) || 1;
        const desiredYaw = Math.atan2(-dx, -dz);
        let diff = desiredYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * (1 - Math.exp(-(slungTitan ? 8.5 : 5.5) * dt));

        const desiredPitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -0.65, 0.82);
        this.camPitch += (desiredPitch - this.camPitch) * (1 - Math.exp(-5.0 * dt));
      }
    } else if (!this.pointerLocked && !this.isDraggingCam && this.touchCamId === null && this.manualLookGraceTimer <= 0 && moveRight !== 0) {
      this.camYaw -= moveRight * 1.1 * dt;
    }

    for (const hook of [this.leftHook, this.rightHook]) {
      if (hook.active && hook.targetTitanId) {
        const titan = this.titans.find((t) => t.rig.id === hook.targetTitanId);
        if (!titan || titan.state === 'ko') {
          hook.active = false;
          hook.targetTitanId = null;
        } else if (activeSlingAnchor && hook.targetTitanId === this.slingTitanId) {
          hook.anchor = { ...activeSlingAnchor };
        } else {
          titan.rig.getNapeWorldPos(_v2);
          hook.anchor = { x: _v2.x, y: _v2.y, z: _v2.z };
        }
      }
    }

    const cosP = Math.cos(this.camPitch);
    _camFwd.set(-Math.sin(this.camYaw) * cosP, Math.sin(this.camPitch), -Math.cos(this.camYaw) * cosP).normalize();
    _camRight.crossVectors(_camFwd, _up).normalize();

    const jumpPressed = this.jumpBufferTimer > 0 && (this.grounded || this.wallStanding);
    if (jumpPressed) {
      this.jumpBufferTimer = 0;
      // Diegetic loose roof-tile debris burst when vaulting off a rooftop!
      if (this.grounded && this.playerPos.y > 2.2) {
        this.spawnParticles(
          this.playerPos.x,
          this.playerPos.y + 0.15,
          this.playerPos.z,
          5,
          5.5,
          0.78,
          0.36,
          0.26,
          0.26,
          0.52,
          0.6,
          'spark',
        );
        this.spawnParticles(
          this.playerPos.x,
          this.playerPos.y + 0.1,
          this.playerPos.z,
          4,
          3.2,
          0.86,
          0.84,
          0.8,
          0.38,
          0.45,
          0.5,
          'smoke',
        );
      }
    }

    const reelHeld =
      this.keys.has('Space') ||
      this.virtualSwingHeld ||
      this.zipReelActive ||
      this.mouseRightDown ||
      this.slingTitanId !== null;
    const boostHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualBoostHeld;

    const stepRes = stepOdmPhysics({
      pos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      vel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      grounded: this.grounded,
      wallStanding: this.wallStanding,
      wallNormal: { x: this.wallNormal.x, y: 0, z: this.wallNormal.z },
      gas: this.gas,
      stats: this.stats,
      moveForward,
      moveRight,
      cameraForward: { x: _camFwd.x, y: _camFwd.y, z: _camFwd.z },
      cameraRight: { x: _camRight.x, y: _camRight.y, z: _camRight.z },
      jumpPressed,
      reelHeld,
      boostHeld,
      leftHook: this.leftHook,
      rightHook: this.rightHook,
      colliders: this.world?.colliders ?? [],
      arenaRadius: this.world?.arenaRadius ?? 92,
      dt,
    });

    this.playerPos.set(stepRes.pos.x, stepRes.pos.y, stepRes.pos.z);
    this.playerVel.set(stepRes.vel.x, stepRes.vel.y, stepRes.vel.z);
    this.grounded = stepRes.grounded;
    this.gas = stepRes.gas;
    this.wallStanding = stepRes.wallStanding;
    this.wallNormal = stepRes.wallNormal;
    if (stepRes.speed > this.peakSpeedMs) this.peakSpeedMs = stepRes.speed;

    if (!this.tutMoved && this.world && this.playerPos.distanceTo(this.world.spawnPos) > 2.6) {
      this.tutMoved = true;
    }
    if (stepRes.wallStanding) {
      this.tutWallStood = true;
    }
    if (stepRes.wallKicked) {
      this.scout.triggerVaultFlip();
      this.trauma = Math.min(1, this.trauma + 0.16);
      this.audio.playHookFire();
      this.patchFx.emitWallKick(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y + 0.9, this.playerPos.z),
        new THREE.Vector3(stepRes.wallNormal.x, 0.25, stepRes.wallNormal.z),
      );
      this.spawnParticles(
        this.playerPos.x - stepRes.wallNormal.x * 0.4,
        this.playerPos.y + 0.9,
        this.playerPos.z - stepRes.wallNormal.z * 0.4,
        10,
        7,
        0.92,
        0.88,
        0.72,
        0.32,
        0.48,
        0.7,
        'smoke',
      );
      this.spawnParticles(
        this.playerPos.x,
        this.playerPos.y + 0.9,
        this.playerPos.z,
        8,
        9,
        1.0,
        0.86,
        0.45,
        0.22,
        0.36,
        0.6,
        'spark',
      );
    }
    if (stepRes.skidLanding) {
      this.scout.triggerSkid();
      this.trauma = Math.min(1, this.trauma + 0.22);
      this.patchFx.emitLandingSkid(this.playerPos, this.playerVel, this.playerPos.y > 2.5);
      // Stone-skid spark & dust trail on high-speed touchdown!
      this.spawnParticles(
        this.playerPos.x,
        this.playerPos.y + 0.12,
        this.playerPos.z,
        14,
        8,
        1.0,
        0.84,
        0.42,
        0.24,
        0.44,
        0.8,
        'spark',
      );
      this.spawnParticles(
        this.playerPos.x,
        this.playerPos.y + 0.18,
        this.playerPos.z,
        8,
        4.5,
        0.86,
        0.84,
        0.8,
        0.42,
        0.55,
        0.6,
        'smoke',
      );
    }

    const gasIntensity = stepRes.boosting
      ? 1.0
      : reelHeld && (this.leftHook.active || this.rightHook.active) && this.gas > 0
        ? 0.55
        : 0;
    this.audio.updateContinuous(gasIntensity, stepRes.speed);

    if (stepRes.boosting) {
      this.trauma = Math.min(1, this.trauma + dt * 0.18);
    }

    if (gasIntensity > 0.2) {
      const pr = this.activeSpell === 'crimson_arc' ? 0.98 : this.activeSpell === 'ash_blink' ? 0.8 : 0.55;
      const pg = this.activeSpell === 'crimson_arc' ? 0.32 : this.activeSpell === 'ash_blink' ? 0.45 : 0.9;
      const pb = this.activeSpell === 'crimson_arc' ? 0.26 : 1.0;
      this.spawnParticles(
        this.playerPos.x,
        this.playerPos.y + 1.05,
        this.playerPos.z,
        stepRes.boosting ? 2 : 1,
        2.4,
        pr,
        pg,
        pb,
        stepRes.boosting ? 0.42 : 0.28,
        0.44,
        0.28,
        this.activeSpell === 'crimson_arc' ? 'flame' : 'smoke',
      );
    }

    // Sleek anime kinetic wind streaks whipping past Kael during high-speed flights!
    if (stepRes.speed > 24 && Math.random() < 0.65) {
      this.magicFx.spawn({
        x: this.playerPos.x + (Math.random() - 0.5) * 4.2,
        y: this.playerPos.y + 0.6 + Math.random() * 2.2,
        z: this.playerPos.z + (Math.random() - 0.5) * 4.2,
        vx: -this.playerVel.x * 0.45,
        vy: -this.playerVel.y * 0.35,
        vz: -this.playerVel.z * 0.45,
        size: 0.42 + Math.random() * 0.25,
        maxLife: 0.26 + Math.random() * 0.14,
        r: 0.82,
        g: 0.94,
        b: 1.0,
        kind: 'streak',
        drag: 0.4,
      });
    }

    if (this.attackBufferTimer > 0 && this.slashCooldown <= 0) {
      this.attackBufferTimer = 0;
      this.executeSlash();
    }

    this.tryResupply(true);
    this.updateRelics(dt);
    this.checkWorldInteractables(dt);

    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      this.checkSlashHits(stepRes.speed);
      if (this.slashTimer <= 0) {
        this.crimsonArcActive = false;
        this.pendingStrikeQuality = 'none';
        this.pendingStrikeTargetId = null;
        this.pendingStrikeMult = 1.0;
        this.pendingStrikeGasRefund = 0;
      }
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);

    // Diegetic surface dust puffs on footsteps while running on stone/earth
    if (this.grounded && horizSpeed > 6.5) {
      this.footstepDustTimer -= dt;
      if (this.footstepDustTimer <= 0) {
        this.footstepDustTimer = Math.max(0.12, 0.26 - horizSpeed * 0.006);
        this.spawnParticles(
          this.playerPos.x,
          this.playerPos.y + 0.08,
          this.playerPos.z,
          2,
          1.8,
          0.86,
          0.83,
          0.78,
          0.26,
          0.34,
          0.3,
          'smoke',
        );
      }
    } else {
      this.footstepDustTimer = 0;
    }

    if (this.wallStanding) {
      // Face away from the wall normal slightly or along climbing direction
      const desiredYaw = Math.atan2(this.wallNormal.x, this.wallNormal.z);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
    } else if (horizSpeed > 1.5) {
      const desiredYaw = Math.atan2(-this.playerVel.x, -this.playerVel.z);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    } else if (moveForward !== 0 || moveRight !== 0) {
      const desiredYaw = this.camYaw;
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-10 * dt));
    }

    this.scout.root.position.copy(this.playerPos);
    this.scout.root.rotation.y = this.playerYaw;
    this.scout.shadowDisc.position.y = Math.max(0.025, -this.playerPos.y + 0.025);
    const heightFade = Math.max(0.15, 1 - this.playerPos.y / 22);
    this.scout.shadowDisc.scale.setScalar(heightFade);

    let yawDelta = this.playerYaw - this.prevPlayerYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const yawRate = THREE.MathUtils.clamp(yawDelta / Math.max(0.008, dt), -6, 6);
    this.prevPlayerYaw = this.playerYaw;

    const leanX = !this.grounded ? THREE.MathUtils.clamp(-stepRes.speed * 0.011, -0.45, 0.25) : 0;
    const leanZ = !this.grounded ? THREE.MathUtils.clamp(-moveRight * 0.35, -0.45, 0.45) : 0;
    this.scout.updateAnimation(
      dt,
      stepRes.speed,
      this.grounded,
      stepRes.boosting,
      this.slashTimer,
      this.slashIsSpin,
      leanX,
      leanZ,
      this.bladeDurability / this.stats.maxBladeDurability,
      this.playerVel.y,
      yawRate,
      this.camPitch,
      this.wallStanding,
    );

    // 3D kinetic wind ribbons trailing off Kael's blade tips & cloak/heels at high speed!
    this.scout.root.updateMatrixWorld(true);
    this.scout.leftHipAnchor.getWorldPosition(_v1);
    this.scout.rightHipAnchor.getWorldPosition(_v2);
    _v3.set(this.playerPos.x, this.playerPos.y + 0.45, this.playerPos.z);
    this.playerWindTrails.update(dt, [_v1, _v2, _v3], stepRes.speed, stepRes.boosting);

    if (this.leftWireWhip > 0) this.leftWireWhip = Math.max(0, this.leftWireWhip - dt);
    if (this.rightWireWhip > 0) this.rightWireWhip = Math.max(0, this.rightWireWhip - dt);
    this.updateWireMesh(this.leftWireMesh, this.leftHook, this.scout.leftHipAnchor, this.leftWireWhip);
    this.updateWireMesh(this.rightWireMesh, this.rightHook, this.scout.rightHipAnchor, this.rightWireWhip);

    this.updateTitans(dt);
    this.updateVfxAndEnvironment(dt);
    this.updateCamera(dt, stepRes.boosting);
  }

  private handleTitanEliminated(
    t: TitanActor,
    finalDamage: number,
    speedMs: number,
    isNape: boolean,
    isPerfectHit: boolean,
    gasRefund: number,
  ): void {
    t.state = 'ko';
    t.stateTimer = 1.35;
    t.rig.warningRing.visible = false;
    this.kills += 1;
    this.tutSlainFake = true;
    this.combo += 1;
    this.comboTimer = 8.5;

    t.rig.getNapeWorldPos(_v2);
    const isBoss = t.rig.archetype === 'abyssal_sovereign';
    const isMaster = t.rig.archetype === 'academy_master';
    if (isMaster) this.runMastersSlain += 1;

    // Volumetric cel-shaded explosion billow + Patch stylized anime slash burst on kills!
    this.patchFx.emitBladeSlashImpact(
      _v2,
      this.playerVel.lengthSq() > 1 ? this.playerVel.clone().normalize() : new THREE.Vector3(0, 0.3, -1),
      isPerfectHit || isBoss || isMaster,
    );
    if (isBoss || isMaster || isPerfectHit) {
      this.billows.trigger(
        _v2.x,
        Math.max(1.8, _v2.y * 0.75),
        _v2.z,
        isBoss ? 8.2 : isMaster ? 6.4 : 4.2,
        isMaster ? 'violet' : isBoss ? 'crimson' : 'fire',
      );
      this.triggerGrassShockwave(_v2.x, 0, _v2.z, isBoss ? 1.65 : 1.15);
    }

    const xpGain = isBoss ? 320 : isMaster ? 220 : 95;
    const meritLive = isBoss ? 140 : isMaster ? 90 : this.chapter.isFreeroam ? 35 : 0;
    this.runXpEarned += xpGain;
    if (!this.isColossus) {
      this.colossusCharge = Math.min(100, this.colossusCharge + (isBoss || isMaster ? 42 : 28));
    } else {
      this.colossusTimer = Math.min(this.colossusMaxDuration, this.colossusTimer + 3.2);
    }

    const speedBonus = Math.round(speedMs * 6) + (isPerfectHit ? 150 : 0);
    const killPts =
      (isBoss ? 1400 : isMaster ? 800 : 320) + speedBonus + this.combo * 90;
    this.score += killPts;
    this.audio.playNapeSever(isPerfectHit || isBoss || isMaster);
    this.spawnWorldPopup(_v2.x, _v2.y + 1.4, _v2.z, `+${killPts}`, 'score');

    this.callbacks.onProgressEvent?.({
      meritDelta: meritLive,
      xpDelta: xpGain,
      masterSlain: isMaster,
    });

    const label = isMaster
      ? `MASTER SLAIN · ${t.rig.displayName}`
      : isBoss
        ? `SOVEREIGN SEVERED`
        : isPerfectHit
          ? `PERFECT RIFT SEVER`
          : isNape
            ? `CORE SEVERED`
            : `TARGET ELIMINATED`;
    this.showCallout(label, isMaster || isBoss || isPerfectHit ? 'devastating' : 'crit');

    if (this.slingTitanId === t.rig.id) this.slingTitanId = null;
    if (this.leftHook.targetTitanId === t.rig.id) this.releaseHook('left');
    if (this.rightHook.targetTitanId === t.rig.id) this.releaseHook('right');

    // Freeroam Endless Sandbox: spawn a fresh wave + Rival Master whenever arena drops to <= 1 live!
    if (this.chapter.isFreeroam) {
      const remaining = this.titans.filter((x) => x.state !== 'ko').length;
      if (remaining <= 1) {
        this.spawnFreeroamWave();
      }
      return;
    }

    if (
      !this.midCommsTriggered &&
      this.kills >= Math.ceil(this.titans.length / 2) &&
      this.kills < this.titans.length
    ) {
      this.midCommsTriggered = true;
      this.showComms(this.chapter.midComms.speaker, this.chapter.midComms.text, 6.0);
    }

    if (this.kills >= this.titans.length) {
      this.showComms(this.chapter.victoryComms.speaker, this.chapter.victoryComms.text, 4.5);
      this.finishRun('victory');
    }
  }

  private spawnFreeroamWave(): void {
    this.freeroamWave += 1;
    // Purge hidden KO meshes from previous waves
    for (let i = this.titans.length - 1; i >= 0; i--) {
      if (this.titans[i].state === 'ko' && !this.titans[i].rig.root.visible) {
        this.scene.remove(this.titans[i].rig.root);
        this.titans.splice(i, 1);
      }
    }

    const masterNames = [
      'ROGUE MASTER VEX',
      'ARCH-BLADER KAELEN',
      'WARDEN VAEL',
      'CRIMSON PRECEPTOR',
    ];
    const masterName = masterNames[(this.freeroamWave - 1) % masterNames.length];
    const angleBase = Math.random() * Math.PI * 2;
    const radius = 44;

    this.spawnEnemyActor(
      'academy_master',
      Math.cos(angleBase) * radius,
      Math.sin(angleBase) * radius,
      14.2,
      24,
      masterName,
    );
    this.spawnEnemyActor(
      'rift_reaver',
      Math.cos(angleBase + 1.5) * radius,
      Math.sin(angleBase + 1.5) * radius,
      13.6,
      24,
    );
    this.spawnEnemyActor(
      'hollow_stalker',
      Math.cos(angleBase + 3.0) * (radius - 6),
      Math.sin(angleBase + 3.0) * (radius - 6),
      9.4,
      20,
    );
    if (this.freeroamWave % 2 === 0) {
      this.spawnEnemyActor(
        'abyssal_sovereign',
        Math.cos(angleBase + 4.5) * radius,
        Math.sin(angleBase + 4.5) * radius,
        18.2,
        22,
        'ABYSSAL SOVEREIGN',
      );
    } else {
      this.spawnEnemyActor(
        'cinder_brute',
        Math.cos(angleBase + 4.5) * radius,
        Math.sin(angleBase + 4.5) * radius,
        13.2,
        20,
      );
    }

    this.showComms(
      `Freeroam Wave ${this.freeroamWave}`,
      `${masterName} and fresh Hollowborn have entered Veilridge! Chain killstreaks or awaken Colossus [G]!`,
      5.5,
    );
  }

  private checkSlashHits(speedMs: number): void {
    const spellSpec = getSpellCutSpec(this.crimsonArcActive ? 'crimson_arc' : this.activeSpell);
    const slashRadius = this.crimsonArcActive
      ? Math.max(10.5, spellSpec.slashRadius)
      : this.slashIsSpin
        ? Math.max(3.6, spellSpec.slashRadius)
        : 2.7;

    for (const t of this.titans) {
      if (t.state === 'ko' || this.slashHitIds.has(t.rig.id)) continue;

      t.rig.getNapeWorldPos(_v1);
      t.rig.getBodyCenterWorldPos(_v2);
      const fwdXZ = { x: Math.sin(t.yaw), y: 0, z: Math.cos(t.yaw) };

      let strike = evaluateTitanStrike(
        { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        slashRadius,
        { x: _v1.x, y: _v1.y, z: _v1.z },
        t.rig.napeRadius,
        fwdXZ,
        { x: _v2.x, y: _v2.y, z: _v2.z },
        t.rig.bodyRadius,
      );

      const isTimedTarget =
        this.pendingStrikeTargetId === t.rig.id && this.pendingStrikeQuality !== 'none';
      const timedQuality = isTimedTarget ? this.pendingStrikeQuality : 'none';
      if (isTimedTarget) {
        const napeDist = this.playerPos.distanceTo(_v1);
        const bodyDist = this.playerPos.distanceTo(_v2);
        if (timedQuality === 'perfect' || timedQuality === 'good') {
          if (napeDist <= t.rig.napeRadius + 3.8) {
            strike = 'nape';
          }
        } else if (timedQuality === 'front_glancing') {
          if (napeDist <= t.rig.napeRadius + 3.0 || bodyDist <= t.rig.bodyRadius + 2.6) {
            strike = 'body';
          }
        }
      }

      if (this.crimsonArcActive && strike === 'miss') {
        if (this.playerPos.distanceTo(_v2) <= slashRadius + t.rig.bodyRadius) {
          strike = 'nape';
        }
      }

      if (strike === 'miss') continue;
      this.slashHitIds.add(t.rig.id);

      const strikeMult = isTimedTarget ? this.pendingStrikeMult : 1.0;
      const gasRefund = isTimedTarget ? this.pendingStrikeGasRefund : 0;
      if (isTimedTarget) {
        this.pendingStrikeQuality = 'none';
        this.pendingStrikeTargetId = null;
        this.pendingStrikeMult = 1.0;
        this.pendingStrikeGasRefund = 0;
      }

      const isNape = strike === 'nape';
      const bladeRatio = this.bladeDurability / this.stats.maxBladeDurability;
      const dmgRes = calculateSlashDamage(
        speedMs,
        bladeRatio,
        this.stats.damageMultiplier * spellSpec.damageMult,
        isNape,
        this.slashIsSpin,
      );

      const timedDamage = Math.max(10, Math.round(dmgRes.damage * strikeMult));
      const isArmored =
        t.rig.archetype === 'abyssal_sovereign' || t.rig.archetype === 'academy_master';
      const finalDamage =
        isArmored && !isNape && !spellSpec.piercesArmor
          ? Math.max(10, Math.round(timedDamage * 0.3))
          : timedDamage;

      t.hp = Math.max(0, t.hp - finalDamage);
      t.hitFlash = 1.0;
      this.bladeDurability = Math.max(0, this.bladeDurability - dmgRes.bladeWear);

      if (gasRefund > 0) {
        this.gas = Math.min(this.stats.maxGas, this.gas + gasRefund);
      }

      if (!this.isColossus) {
        this.colossusCharge = Math.min(100, this.colossusCharge + (isNape ? 12 : 5));
      }

      if (this.bladeDurability <= 0 && this.spareBlades > 0) {
        this.showCallout('RIFTBLADE SHATTERED — PRESS R TO RELOAD', 'normal');
      }

      this.playerVel.y = Math.max(this.playerVel.y, timedQuality === 'perfect' ? 14.5 : 11.0);
      const isPerfectHit = timedQuality === 'perfect' && isNape;
      // Snappy 38-50ms anime hitstop on contact to sell blade weight!
      this.hitstopTimer = isPerfectHit
        ? 0.048
        : isNape
          ? dmgRes.tier === 'devastating'
            ? 0.044
            : 0.036
          : 0.022;
      this.trauma = Math.min(1, this.trauma + (isPerfectHit ? 0.68 : isNape ? 0.48 : 0.24));

      const hitPos = isNape ? _v1 : _v2;
      // Spawn floating 3D world-space damage number right on the hit point!
      this.spawnWorldPopup(
        hitPos.x,
        hitPos.y + 0.5,
        hitPos.z,
        isPerfectHit ? `${finalDamage}!` : `${finalDamage}`,
        isPerfectHit ? 'devastating' : isNape ? 'crit' : 'normal',
      );
      // Wide anime smear ribbon arc along the cut angle!
      this.cleaveArcs.spawnArc(
        hitPos.x,
        hitPos.y,
        hitPos.z,
        this.playerYaw,
        0.15,
        isPerfectHit ? 0.42 : -0.32,
        isPerfectHit ? 4.4 : 3.2,
        isPerfectHit ? 0xfbbf24 : isNape ? 0x38bdf8 : 0xf87171,
      );

      if (t.rig.archetype === 'iron_construct') {
        this.spawnParticles(hitPos.x, hitPos.y, hitPos.z, 20, 11, 0.98, 0.76, 0.32, 0.3, 0.65, 1.1, 'spark');
      } else {
        this.spawnParticles(hitPos.x, hitPos.y, hitPos.z, isNape ? 24 : 12, 12, 0.95, 0.18, 0.22, 0.34, 0.62, 1.15, 'spark');
        this.spawnParticles(hitPos.x, hitPos.y + 0.5, hitPos.z, 12, 6, 0.88, 0.85, 0.95, 0.55, 0.95, 1.4, 'smoke');
      }
      if (isPerfectHit) {
        this.impactColor = 'gold';
        this.impactFlash = 1.0;
        this.cinemaLetterbox = Math.max(this.cinemaLetterbox, 0.86);
        this.triggerCelLightning(
          _v3.set(hitPos.x + (Math.random() - 0.5) * 4, hitPos.y + 18, hitPos.z + (Math.random() - 0.5) * 4),
          hitPos,
          0xfff078,
          0.36,
          3,
          0.72,
        );
        this.spawnParticles(hitPos.x, hitPos.y, hitPos.z, 18, 13, 1.0, 0.88, 0.28, 0.32, 0.55, 1.0, 'spark');
      } else if (isNape) {
        this.impactColor = 'crimson';
        this.impactFlash = Math.max(this.impactFlash, 0.54);
        this.triggerCelLightning(
          _v3.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z),
          hitPos,
          0x7dd3fc,
          0.22,
          1,
          0.32,
        );
      }

      if (t.hp <= 0) {
        this.handleTitanEliminated(t, finalDamage, speedMs, isNape, isPerfectHit, gasRefund);
        if (this.phase !== 'playing') return;
      } else {
        this.audio.playNapeSever(isPerfectHit);
        if (isPerfectHit) {
          this.showCallout('PERFECT RIFT CUT', 'devastating');
        } else if (timedQuality === 'front_glancing') {
          this.showCallout('FLANK BEHIND [A/D]', 'normal');
        } else if (isArmored && !isNape) {
          this.showCallout('ARMORED — FLANK OR [3]', 'normal');
        }
      }
    }
  }

  private updateTitans(dt: number): void {
    let activeAttackers = 0;
    for (const t of this.titans) {
      if (t.state === 'telegraph' || t.state === 'attack') activeAttackers += 1;
    }

    for (const t of this.titans) {
      if (t.hitFlash > 0) {
        t.hitFlash = Math.max(0, t.hitFlash - dt * 6.5);
        t.rig.setFlash(t.hitFlash);
      }

      if (t.state === 'ko') {
        t.stateTimer -= dt;
        const progress = 1 - Math.max(0, t.stateTimer / 1.35);
        t.rig.bodyGroup.rotation.x = progress * (Math.PI * 0.48);
        t.rig.bodyGroup.position.y = -progress * t.rig.height * 0.14;
        if (Math.random() < 0.45) {
          this.spawnParticles(
            t.rig.root.position.x,
            t.rig.height * 0.35 * (1 - progress * 0.6),
            t.rig.root.position.z,
            2,
            3.5,
            0.94,
            0.88,
            0.95,
            0.65,
            0.9,
            1.6,
          );
        }
        if (t.stateTimer <= 0) {
          t.rig.root.visible = false;
        }
        continue;
      }

      const pos = t.rig.root.position;
      const dx = this.playerPos.x - pos.x;
      const dz = this.playerPos.z - pos.z;
      const horizDist = Math.hypot(dx, dz) || 0.001;

      // Pulse glowing emissive weak-point nape halo dramatically brighter when Kael flanks behind!
      t.rig.getNapeWorldPos(_v2);
      const flanked = this.isRearOrHighFlank(t, _v2);
      const napePulse = (flanked ? 0.95 : 0.25) + 0.18 * Math.sin(this.postTime * (flanked ? 9.5 : 3.5));
      t.rig.setNapePulse(napePulse);

      if (t.rig.archetype === 'iron_construct') {
        t.patrolAngle += dt * 0.55;
        const offset = Math.sin(t.patrolAngle) * t.patrolRadius;
        pos.x = t.homeX + offset;
        t.yaw = Math.sin(t.patrolAngle * 0.5) * 0.35 + Math.PI;
        t.rig.root.rotation.y = t.yaw;
        t.rig.bodyGroup.rotation.z = Math.cos(t.patrolAngle) * 0.04;
        continue;
      }

      const isFast =
        t.rig.archetype === 'rift_reaver' || t.rig.archetype === 'academy_master';
      const isHeavy =
        t.rig.archetype === 'cinder_brute' || t.rig.archetype === 'abyssal_sovereign';

      const aggroRange = isFast ? 66 : 54;
      const attackRange =
        t.rig.archetype === 'abyssal_sovereign'
          ? 13.5
          : t.rig.archetype === 'academy_master'
            ? 12.2
            : t.rig.archetype === 'cinder_brute'
              ? 10.0
              : t.rig.archetype === 'rift_reaver'
                ? 13.0
                : 8.0;

      const warnMat = t.rig.warningRing.material as THREE.MeshBasicMaterial;

      if (t.state === 'patrol') {
        warnMat.opacity = 0;
        t.patrolAngle += dt * 0.35;
        const tx = t.homeX + Math.cos(t.patrolAngle) * t.patrolRadius * 0.6;
        const tz = t.homeZ + Math.sin(t.patrolAngle) * t.patrolRadius * 0.6;
        const pdx = tx - pos.x;
        const pdz = tz - pos.z;
        const pDist = Math.hypot(pdx, pdz) || 1;
        pos.x += (pdx / pDist) * t.speed * 0.45 * dt;
        pos.z += (pdz / pDist) * t.speed * 0.45 * dt;
        t.yaw = Math.atan2(pdx, pdz);
        t.walkCycle += t.speed * 0.45 * dt;

        if (this.phase === 'playing' && horizDist < aggroRange && this.elapsedSeconds > 1.2) {
          t.state = 'chase';
        }
      } else if (t.state === 'chase') {
        warnMat.opacity = 0;
        let targetYaw = Math.atan2(dx, dz);
        if (isFast) {
          targetYaw += Math.sin(this.elapsedSeconds * 3.2 + t.patrolAngle) * 0.38;
        }
        let diff = targetYaw - t.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        t.yaw += diff * Math.min(1, dt * (isHeavy ? 2.5 : 4.4));

        pos.x += Math.sin(t.yaw) * t.speed * dt;
        pos.z += Math.cos(t.yaw) * t.speed * dt;
        t.walkCycle += t.speed * dt * 0.55;

        const r = Math.hypot(pos.x, pos.z);
        const maxR = (this.world?.arenaRadius ?? 92) - 10;
        if (r > maxR) {
          pos.x = (pos.x / r) * maxR;
          pos.z = (pos.z / r) * maxR;
        }

        if (horizDist <= attackRange && activeAttackers < 2) {
          t.state = 'telegraph';
          t.stateTimer = isHeavy ? 0.76 : 0.58;
          t.attackHitDealt = false;
          activeAttackers += 1;
          this.audio.playTitanRoar(
            t.rig.archetype === 'abyssal_sovereign' || t.rig.archetype === 'academy_master',
          );
        }
      } else if (t.state === 'telegraph') {
        t.stateTimer -= dt;
        const pulse = 0.45 + 0.4 * Math.sin(performance.now() * 0.025);
        warnMat.opacity = pulse;
        t.rig.warningRing.scale.setScalar(1.0 + (1 - Math.max(0, t.stateTimer)) * 0.35);
        t.rig.leftArm.rotation.x = -2.4;
        t.rig.rightArm.rotation.x = -2.4;
        t.rig.bodyGroup.rotation.x = -0.18;

        if (t.stateTimer <= 0) {
          t.state = 'attack';
          t.stateTimer = 0.35;
        }
      } else if (t.state === 'attack') {
        t.stateTimer -= dt;
        warnMat.opacity = 0.85;
        t.rig.leftArm.rotation.x = 0.9;
        t.rig.rightArm.rotation.x = 0.9;
        t.rig.bodyGroup.rotation.x = 0.25;

        if (isFast) {
          pos.x += Math.sin(t.yaw) * t.speed * 1.85 * dt;
          pos.z += Math.cos(t.yaw) * t.speed * 1.85 * dt;
        }

        if (!t.attackHitDealt) {
          t.attackHitDealt = true;
          this.spawnParticles(pos.x, 0.5, pos.z, 18, 9, 0.85, 0.45, 0.32, 0.52, 0.65, 0.85);
          const strikeReach =
            t.rig.archetype === 'abyssal_sovereign'
              ? 14.0
              : t.rig.archetype === 'academy_master'
                ? 12.6
                : t.rig.archetype === 'cinder_brute'
                  ? 10.5
                  : 8.4;
          const strikeHeight = isFast ? t.rig.height * 0.92 : t.rig.height * 0.65;

          if (
            this.phase === 'playing' &&
            this.playerInvulnTimer <= 0 &&
            horizDist <= strikeReach &&
            this.playerPos.y <= strikeHeight
          ) {
            const rawDmg =
              t.rig.archetype === 'abyssal_sovereign'
                ? 34
                : t.rig.archetype === 'academy_master'
                  ? 30
                  : t.rig.archetype === 'cinder_brute'
                    ? 26
                    : 20;
            // Colossus form shrugs off 60% of incoming damage!
            const dmg = this.isColossus ? Math.round(rawDmg * 0.4) : rawDmg;
            this.applyPlayerDamage(dmg, pos);
          }
        }

        if (t.stateTimer <= 0) {
          t.state = 'recover';
          t.stateTimer = 1.05;
        }
      } else if (t.state === 'recover') {
        t.stateTimer -= dt;
        warnMat.opacity = Math.max(0, warnMat.opacity - dt * 3);
        t.rig.bodyGroup.rotation.x *= Math.exp(-5 * dt);
        if (t.stateTimer <= 0) {
          t.state = 'chase';
        }
      }

      t.rig.root.rotation.y = t.yaw;
      if (t.state === 'patrol' || t.state === 'chase') {
        const stride = Math.sin(t.walkCycle);
        t.rig.leftLeg.rotation.x = stride * 0.62;
        t.rig.rightLeg.rotation.x = -stride * 0.62;
        if (t.rig.archetype === 'rift_reaver') {
          t.rig.leftArm.rotation.set(-0.6 + stride * 1.1, 0, -0.55);
          t.rig.rightArm.rotation.set(-0.6 - stride * 1.1, 0, 0.55);
          t.rig.bodyGroup.rotation.x = 0.22;
        } else if (t.rig.archetype === 'academy_master') {
          t.rig.leftArm.rotation.set(-0.4 + stride * 0.7, 0.15, -0.35);
          t.rig.rightArm.rotation.set(-0.4 - stride * 0.7, -0.15, 0.35);
          t.rig.bodyGroup.rotation.x = 0.12;
        } else {
          t.rig.leftArm.rotation.set(-stride * 0.55, 0, -0.18);
          t.rig.rightArm.rotation.set(stride * 0.55, 0, 0.18);
          t.rig.bodyGroup.rotation.x = t.rig.archetype === 'hollow_stalker' ? 0.14 : 0.05;
        }
      }
    }
  }

  private applyPlayerDamage(amount: number, sourcePos: THREE.Vector3): void {
    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += amount;
    this.damageFlash = 1.0;
    this.trauma = Math.min(1, this.trauma + 0.75);
    this.playerInvulnTimer = 1.1;
    this.combo = 0;
    this.audio.playPlayerHurt();

    const away = _v1.subVectors(this.playerPos, sourcePos);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    away.normalize();
    if (!this.isColossus) {
      this.playerVel.set(away.x * 22, 13, away.z * 22);
      this.grounded = false;
    } else {
      this.playerVel.x += away.x * 8;
      this.playerVel.z += away.z * 8;
    }

    if (this.hp <= 0 && this.defeatDelayTimer < 0) {
      this.defeatDelayTimer = 0.55;
      this.audio.silenceLoops();
      this.releaseHook('left');
      this.releaseHook('right');
    }
  }

  private finishRun(outcome: 'victory' | 'defeat'): void {
    this.exitPointerLock();
    this.clearInputs();
    this.audio.silenceLoops();
    if (this.isColossus) {
      this.isColossus = false;
      this.colossusRig.root.visible = false;
      this.scout.root.visible = true;
    }
    this.setPhase(outcome);

    if (outcome === 'victory') {
      this.audio.playVictoryFanfare();
    } else {
      this.audio.playDefeatSting();
    }

    const rank = computeChapterRank(
      this.elapsedSeconds,
      this.chapter.parTimeSeconds,
      this.damageTaken,
      this.peakSpeedMs,
    );
    const rankBonus = rank === 'S' ? 140 : rank === 'A' ? 90 : rank === 'B' ? 45 : 15;
    const meritEarned =
      outcome === 'victory'
        ? this.chapter.meritReward + rankBonus
        : Math.max(40, this.kills * 40);

    const bestScore = Math.max(this.bestScoreForChapter, this.score);
    const order: ChapterId[] = [
      'umbral_dojo',
      'veilridge_academy',
      'ashfall_district',
      'masters_spire',
      'veilridge_freeroam',
    ];
    const nextChapter =
      outcome === 'victory' && this.chapter.index < order.length - 1
        ? order[this.chapter.index + 1]
        : null;

    this.emitHudSnapshot(true);
    this.callbacks.onRunComplete({
      outcome,
      chapterId: this.chapter.id,
      chapterTitle: this.chapter.title,
      kills: this.kills,
      totalTargets: this.titans.length,
      relicsFound: this.relicsFound,
      totalRelics: this.world?.relics.length ?? 0,
      clearTimeSeconds: this.elapsedSeconds,
      score: this.score,
      bestScore,
      peakSpeedMs: this.peakSpeedMs,
      damageTaken: this.damageTaken,
      meritEarned,
      xpEarned: this.runXpEarned,
      rank,
      nextChapterId: nextChapter,
    });
  }

  private spawnWorldPopup(
    x: number,
    y: number,
    z: number,
    text: string,
    tone: 'normal' | 'crit' | 'devastating' | 'score',
  ): void {
    this.worldPopups.push({
      id: ++this.popupIdCounter,
      worldPos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.7, y, z + (Math.random() - 0.5) * 0.7),
      text,
      tone,
      age: 0,
      maxLife: tone === 'score' ? 1.15 : 0.85,
    });
    if (this.worldPopups.length > 8) this.worldPopups.shift();
  }

  private updateWireMesh(
    mesh: THREE.Mesh,
    hook: HookState,
    hipObj: THREE.Object3D,
    whipTimer: number,
  ): void {
    if (!hook.active) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    hipObj.getWorldPosition(_v1);
    _v2.set(hook.anchor.x, hook.anchor.y, hook.anchor.z);
    const dist = _v1.distanceTo(_v2);
    mesh.position.copy(_v1);
    mesh.lookAt(_v2);
    mesh.scale.set(1, 1, Math.max(0.1, dist));

    // Animate decaying sine-wave slack whip during the first 0.24s of tether launch before snapping taut!
    const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const base = this.wireBasePositions;
    const whipNorm = Math.min(1, whipTimer / 0.24);
    const amp = whipNorm * whipNorm * Math.min(0.65, dist * 0.032);
    const phase = this.postTime * 46;
    for (let i = 0; i < base.length; i += 3) {
      const zt = base[i + 2]; // 0 -> 1 along wire length
      if (amp > 0.002) {
        const env = Math.sin(zt * Math.PI);
        const wave = Math.sin(zt * Math.PI * 3.0 - phase) * env * amp;
        arr[i] = base[i] + wave;
        arr[i + 1] = base[i + 1] + Math.cos(zt * Math.PI * 2.5 - phase) * env * amp * 0.65;
        arr[i + 2] = zt;
      } else {
        arr[i] = base[i];
        arr[i + 1] = base[i + 1];
        arr[i + 2] = zt;
      }
    }
    posAttr.needsUpdate = true;
  }

  private checkWorldInteractables(dt: number): void {
    if (!this.world) return;

    // Swirling emerald Wind-Geyser Updraft pads for playful aerial launching
    if (!this.isColossus && this.updraftCooldown <= 0) {
      for (const u of this.world.updrafts) {
        const dx = this.playerPos.x - u.position.x;
        const dz = this.playerPos.z - u.position.z;
        if (dx * dx + dz * dz <= u.radius * u.radius && this.playerPos.y < 7.5) {
          this.playerVel.y = Math.max(this.playerVel.y, u.boostY);
          this.grounded = false;
          this.updraftCooldown = 0.78;
          this.scout.triggerVaultFlip();
          this.audio.playHookFire();
          this.spawnParticles(u.position.x, 1.2, u.position.z, 16, 10, 0.45, 0.98, 0.78, 0.34, 0.55, 0.9, 'streak');
          this.showCallout('WIND GEYSER UPDRAFT!', 'crit');
          break;
        }
      }
    }

    // Glowing Aether Zone Transfer Portals
    let closestPortal: { targetId: ChapterId; label: string; dist: number } | null = null;
    for (const p of this.world.portals) {
      const dx = this.playerPos.x - p.position.x;
      const dz = this.playerPos.z - p.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 8.2 && this.playerPos.y < 10) {
        if (!closestPortal || dist < closestPortal.dist) {
          closestPortal = { targetId: p.targetId, label: p.label, dist };
        }
      }
    }
    this.nearPortal = closestPortal ? { targetId: closestPortal.targetId, label: closestPortal.label } : null;

    if (closestPortal && closestPortal.dist < 3.0 && this.portalCooldown <= 0 && dt > 0) {
      this.transferToChapter(closestPortal.targetId);
    }
  }

  private updateVfxAndEnvironment(dt: number): void {
    this.postTime += dt;
    if (this.shockStrength > 0.001) {
      this.shockRadius += dt * 36;
      this.shockStrength = Math.max(0, this.shockStrength - dt * 1.15);
    }

    // Live cloth physics & tree foliage sway driven by movement speed
    this.mats.updateWind(dt, this.playerVel.length());

    // Periodic dramatic cel-shaded sky lightning bolts across the horizon
    this.ambientStormTimer -= dt;
    if (this.ambientStormTimer <= 0 && this.world) {
      this.ambientStormTimer = this.chapter.id === 'veilridge_academy' ? 10.5 + Math.random() * 5 : 6.2 + Math.random() * 4.5;
      const ang = Math.random() * Math.PI * 2;
      const dist = 42 + Math.random() * 34;
      const lx = Math.cos(ang) * dist;
      const lz = Math.sin(ang) * dist;
      const boltCol =
        this.chapter.id === 'ashfall_district'
          ? 0xfbbf24
          : this.chapter.id === 'masters_spire'
            ? 0x38bdf8
            : 0xc084fc;
      this.triggerSkyLightning(lx, lz, boltCol, 64, 0.24);
    }

    // Subtle sunlit golden-violet arcane dust motes drifting across the courtyard
    this.ambientMoteAccum += dt;
    if (this.ambientMoteAccum >= 0.16) {
      this.ambientMoteAccum = 0;
      const isWarm = Math.random() < 0.65;
      this.magicFx.spawn({
        x: this.playerPos.x + (Math.random() - 0.5) * 26,
        y: Math.max(0.6, this.playerPos.y + 0.5 + Math.random() * 8.5),
        z: this.playerPos.z + (Math.random() - 0.5) * 26,
        vx: 0.75 + Math.random() * 0.85,
        vy: 0.45 + Math.random() * 0.65,
        vz: (Math.random() - 0.5) * 0.6,
        size: 0.34 + Math.random() * 0.24,
        maxLife: 2.4 + Math.random() * 1.4,
        r: isWarm ? 1.0 : 0.78,
        g: isWarm ? 0.88 : 0.56,
        b: isWarm ? 0.52 : 1.0,
        kind: 'mote',
        drag: 0.25,
        gravity: 0,
      });
    }

    // Advance 3D floating damage/score popups
    for (let i = this.worldPopups.length - 1; i >= 0; i--) {
      const pop = this.worldPopups[i];
      pop.age += dt;
      pop.worldPos.y += dt * 2.4;
      if (pop.age >= pop.maxLife) {
        this.worldPopups.splice(i, 1);
      }
    }

    this.magicFx.update(dt);
    this.billows.update(dt);
    this.cleaveArcs.update(dt);
    this.celLightning.update(dt, this.camera.position);
    this.patchFx.update(dt, this.camera);
    if (this.world) {
      this.world.skyDome.setLightningFlash(this.lightningFlash, this.lightningColorHex);
      this.world.skyDome.update(dt);
      this.world.grassField.update(
        dt,
        this.playerPos,
        this.isColossus ? 6.8 : 3.2,
        this.shockOrigin,
        this.shockRadius,
        this.shockStrength,
      );
      this.world.clouds.update(dt);
      this.world.updateWorld(dt, this.playerPos, this.playerVel.length());

      // Keep crisp 2048px directional sun shadow frustum centered around Kael at all times!
      if (!this.isSoftwareGl) {
        this.world.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
        this.world.sunLight.position
          .copy(this.world.skyDome.sunDir)
          .multiplyScalar(115)
          .add(this.world.sunLight.target.position);
      }
    }
  }

  private updateCamera(dt: number, boosting: boolean): void {
    const speed = this.playerVel.length();
    const baseFov = this.isColossus ? 70 : 64;
    const targetFov = THREE.MathUtils.clamp(
      baseFov + Math.max(0, speed - 10) * 0.34 + (boosting ? 6.0 : 0),
      baseFov,
      85,
    );
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Subtle boost camera lag & smooth catch-up
    const targetLag = !this.isColossus && boosting ? 1.85 : 0;
    this.boostCamLag += (targetLag - this.boostCamLag) * (1 - Math.exp(-5.5 * dt));

    const camDist = this.isColossus
      ? 26.0 + Math.min(5.0, speed * 0.08)
      : 7.4 + Math.min(3.0, speed * 0.045) + this.boostCamLag;
    const heightOffset = this.isColossus ? 21.5 : 2.65;
    const pivotY = this.isColossus ? 10.5 : 2.05;

    const cosP = Math.cos(this.camPitch);
    const desiredX = this.playerPos.x + Math.sin(this.camYaw) * cosP * camDist;
    const desiredY = Math.max(
      this.isColossus ? 15.5 : 1.25,
      this.playerPos.y + heightOffset - Math.sin(this.camPitch) * camDist * 0.85,
    );
    const desiredZ = this.playerPos.z + Math.cos(this.camYaw) * cosP * camDist;

    _v1.set(this.playerPos.x, this.playerPos.y + pivotY, this.playerPos.z);
    _v2.set(desiredX, desiredY, desiredZ);

    // Zero-clipping padded AABB Sphere-Cast Spring Arm + secondary mesh raycast!
    if (this.world && !this.isColossus) {
      const springResolved = resolveCameraSpringArm(
        { x: _v1.x, y: _v1.y, z: _v1.z },
        { x: _v2.x, y: _v2.y, z: _v2.z },
        this.world.colliders,
        0.65,
        1.15,
      );
      _v2.set(springResolved.x, springResolved.y, springResolved.z);

      const toCam = _v3.subVectors(_v2, _v1);
      const len = toCam.length();
      if (len > 0.5) {
        _raycaster.set(_v1, toCam.divideScalar(len));
        _raycaster.far = len;
        const hits = _raycaster.intersectObjects(this.world.grappleMeshes, true);
        for (let h = 0; h < hits.length; h++) {
          const hitObj = hits[h].object;
          if (hitObj.userData.fadeableCanopy) continue;
          if (hits[h].distance < len - 0.35) {
            _v2.copy(_v1).addScaledVector(_raycaster.ray.direction, Math.max(1.5, hits[h].distance - 0.65));
          }
          break;
        }
      }
    }

    const posAlpha = 1 - Math.exp(-(this.isColossus ? 8 : 15) * dt);
    this.smoothCamPos.lerp(_v2, posAlpha);

    // Guarantee final smoothed camera position never clips inside any building AABB
    if (this.world && !this.isColossus) {
      const safeSmoothed = resolveCameraSpringArm(
        { x: _v1.x, y: _v1.y, z: _v1.z },
        { x: this.smoothCamPos.x, y: this.smoothCamPos.y, z: this.smoothCamPos.z },
        this.world.colliders,
        0.55,
        1.1,
      );
      this.smoothCamPos.set(safeSmoothed.x, safeSmoothed.y, safeSmoothed.z);
    }

    // Smoothly fade foreground tree canopies that come between camera and Kael!
    if (this.world && this.world.fadeableMeshes.length > 0) {
      const nextFaded = new Set<THREE.Mesh>();
      const camToTarget = _v3.subVectors(_v1, this.smoothCamPos);
      const segLen = camToTarget.length();
      if (segLen > 0.6) {
        const invLen = 1 / segLen;
        for (let i = 0; i < this.world.fadeableMeshes.length; i++) {
          const m = this.world.fadeableMeshes[i];
          m.getWorldPosition(_v4);
          const dx = _v4.x - this.smoothCamPos.x;
          const dy = _v4.y - this.smoothCamPos.y;
          const dz = _v4.z - this.smoothCamPos.z;
          const proj = (dx * camToTarget.x + dy * camToTarget.y + dz * camToTarget.z) * invLen;
          if (proj > -1.0 && proj < segLen + 0.8) {
            const clamped = Math.max(0, Math.min(segLen, proj));
            const cx = this.smoothCamPos.x + camToTarget.x * invLen * clamped - _v4.x;
            const cy = this.smoothCamPos.y + camToTarget.y * invLen * clamped - _v4.y;
            const cz = this.smoothCamPos.z + camToTarget.z * invLen * clamped - _v4.z;
            if (cx * cx + cy * cy + cz * cz < 11.5) {
              nextFaded.add(m);
            }
          }
        }
      }
      for (const m of this.fadedCanopies) {
        if (!nextFaded.has(m)) {
          m.visible = true;
        }
      }
      for (const m of nextFaded) {
        m.visible = false;
      }
      this.fadedCanopies = nextFaded;
    }

    const lookAhead = this.isColossus ? 26 : 14;
    _v3.set(
      this.playerPos.x - Math.sin(this.camYaw) * lookAhead,
      this.playerPos.y + (this.isColossus ? 9.5 : 2.2) + Math.sin(this.camPitch) * 12,
      this.playerPos.z - Math.cos(this.camYaw) * lookAhead,
    );
    this.smoothCamTarget.lerp(_v3, 1 - Math.exp(-16 * dt));

    const shakeMag = this.trauma * this.trauma * (this.isColossus ? 0.72 : 0.44);
    const sx = (Math.random() - 0.5) * shakeMag;
    const sy = (Math.random() - 0.5) * shakeMag;

    this.camera.position.set(
      this.smoothCamPos.x + sx,
      this.smoothCamPos.y + sy,
      this.smoothCamPos.z,
    );
    this.camera.lookAt(this.smoothCamTarget);

    // Cinematic 2D-Anime Dutch-tilt camera banking on lateral swings & high-speed turns
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const lateralSpeed = this.playerVel.x * rightX + this.playerVel.z * rightZ;
    const targetRoll = this.isColossus
      ? 0
      : THREE.MathUtils.clamp(-lateralSpeed * 0.0042, -0.1, 0.1);
    this.cameraRoll += (targetRoll - this.cameraRoll) * (1 - Math.exp(-9 * dt));
    if (Math.abs(this.cameraRoll) > 0.0005) {
      this.camera.rotateZ(this.cameraRoll);
    }
  }

  private stepTitleFlyover(dt: number): void {
    this.titleOrbitAngle += dt * 0.52;
    // Expressive living heroic contrapposto pose on title screen (facing camera cleanly at +Z!)
    const heroYawOffset = this.titleCameraMode === 'face_closeup' ? 0.06 : 0.12;
    this.scout.root.rotation.y = Math.PI + heroYawOffset;
    const heroForward = {
      x: Math.sin(heroYawOffset),
      y: 0,
      z: Math.cos(heroYawOffset),
    };
    const frame = computePortraitCameraFrame(
      { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      heroForward,
      this.titleCameraMode,
      this.titleOrbitAngle,
      this.camera.aspect || 16 / 9,
    );

    if (Math.abs(this.camera.fov - frame.fovDeg) > 0.05) {
      this.camera.fov += (frame.fovDeg - this.camera.fov) * Math.min(1, dt * 8 + 0.25);
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(frame.position.x, frame.position.y, frame.position.z);
    this.camera.lookAt(frame.target.x, frame.target.y, frame.target.z);

    this.scout.headRig.setExpression(this.titleExpression);
    this.scout.updateAnimation(dt, 0.35, true, false, 0, false, 0, 0, 1.0, 0, 0, 0.02);
    this.updateRelics(dt);
    this.updateTitans(dt);
    this.updateVfxAndEnvironment(dt);
  }

  private projectWorldPoint(point: THREE.Vector3, label?: string): ScreenProjection | null {
    _v4.copy(point).project(this.camera);
    if (_v4.z < -1 || _v4.z > 1) return null;
    const x = (_v4.x + 1) * 0.5;
    const y = (1 - _v4.y) * 0.5;
    if (x < 0.04 || x > 0.96 || y < 0.04 || y > 0.96) return null;
    return {
      visible: true,
      x,
      y,
      distance: Math.round(point.distanceTo(this.playerPos)),
      label,
    };
  }

  private emitHudSnapshot(force = false): void {
    if (!force && this.hudThrottleAccum < 0.085) return;
    this.hudThrottleAccum = 0;

    let leftCandidate: ScreenProjection | null = null;
    let rightCandidate: ScreenProjection | null = null;
    let napeTarget: ScreenProjection | null = null;
    let strikeRing: HudSnapshot['strikeRing'] = null;
    let grappleLock: GrappleLockIndicator | null = null;

    if (this.phase === 'playing' && !this.isColossus) {
      const lc = this.findBestAnchor('left');
      if (lc) leftCandidate = this.projectWorldPoint(lc.point, 'Q');
      const rc = this.findBestAnchor('right');
      if (rc) rightCandidate = this.projectWorldPoint(rc.point, 'E');

      // Snappy 3D grapple lock-on diamond directly on the exact wall/tower point under crosshair!
      if (this.world) {
        this.camera.getWorldDirection(_camFwd);
        _raycaster.set(this.camera.position, _camFwd);
        _raycaster.far = this.stats.maxHookRange + 28;
        const rayHits = _raycaster.intersectObjects(this.world.grappleMeshes, true);
        let lockPoint: THREE.Vector3 | null = null;
        for (let i = 0; i < rayHits.length; i++) {
          if (rayHits[i].object.userData.fadeableCanopy) continue;
          if (rayHits[i].distance > 3.0) {
            lockPoint = rayHits[i].point;
            break;
          }
        }
        if (!lockPoint) {
          const fallback = lc ?? rc;
          if (fallback) lockPoint = fallback.point;
        }
        if (lockPoint) {
          const proj = this.projectWorldPoint(lockPoint);
          if (proj) {
            const dist = lockPoint.distanceTo(this.playerPos);
            grappleLock = {
              x: proj.x,
              y: proj.y,
              distance: Math.round(dist),
              inRange: dist <= this.stats.maxHookRange,
              side: 'center',
            };
          }
        }
      }

      const primaryTitan = this.getPrimaryCombatTitan();
      if (primaryTitan) {
        primaryTitan.rig.getNapeWorldPos(_v2);
        const dist = _v2.distanceTo(this.playerPos);
        const isFlank = this.isRearOrHighFlank(primaryTitan, _v2);
        if (dist <= 24) {
          strikeRing = {
            progress: THREE.MathUtils.clamp(1 - (dist - 4.0) / 20.0, 0, 1),
            zone: dist <= 10.5 ? 'perfect' : dist <= 16.5 ? 'good' : 'approaching',
            isFlank,
          };
        }

        const baseLabel =
          primaryTitan.rig.archetype === 'academy_master'
            ? primaryTitan.rig.displayName
            : primaryTitan.rig.archetype === 'abyssal_sovereign'
              ? 'SOVEREIGN CORE'
              : 'CORE';

        let label = baseLabel;
        if (strikeRing) {
          if (!strikeRing.isFlank) {
            label = 'FLANK [A/D]';
          } else if (strikeRing.zone === 'perfect') {
            label = 'SEVER [TAB]';
          } else if (strikeRing.zone === 'good') {
            label = 'CUT [TAB]';
          } else {
            label = 'CLOSING';
          }
        } else if (this.slingTitanId === primaryTitan.rig.id) {
          label = 'SLING · A/D';
        } else if (dist <= 64) {
          label = `[TAB] ${baseLabel}`;
        }

        napeTarget = this.projectWorldPoint(_v2, label);
      }

      if (!napeTarget) {
        let bestNapeDist = 92;
        for (const t of this.titans) {
          if (t.state === 'ko') continue;
          t.rig.getNapeWorldPos(_v2);
          const dist = _v2.distanceTo(this.playerPos);
          if (dist < bestNapeDist) {
            const proj = this.projectWorldPoint(_v2, dist <= 64 ? `[TAB] SLING` : t.rig.displayName);
            if (proj) {
              bestNapeDist = dist;
              napeTarget = proj;
            }
          }
        }
      }
    }

    // Project active 3D world-space damage & score numbers
    const worldPopups: WorldDamagePopup[] = [];
    for (let i = 0; i < this.worldPopups.length; i++) {
      const pop = this.worldPopups[i];
      const proj = this.projectWorldPoint(pop.worldPos);
      if (proj) {
        worldPopups.push({
          id: pop.id,
          x: proj.x,
          y: proj.y,
          text: pop.text,
          tone: pop.tone,
          progress: Math.min(1, pop.age / pop.maxLife),
        });
      }
    }

    const tutorialSteps: TutorialStepItem[] = this.chapter.isTutorial
      ? [
          { id: 'move', label: 'Move & Sprint', keyHint: 'WASD / Shift', completed: this.tutMoved },
          { id: 'grapple', label: 'Tether Swing', keyHint: 'Q / E / RMB', completed: this.tutGrappled },
          { id: 'wall', label: 'Wall-Stand & Kick', keyHint: 'Monolith + Space', completed: this.tutWallStood },
          { id: 'power', label: 'Spell-Cut or Colossus', keyHint: '1 / 2 / 3 / G', completed: this.tutUsedPower },
          { id: 'slay', label: 'Sever Fake Automaton', keyHint: 'Tab + Click', completed: this.tutSlainFake },
        ]
      : [];

    let bossHpRatio: number | null = null;
    let bossName: string | null = null;
    const titanRadar: HudSnapshot['titanRadar'] = [];
    const relicRadar: HudSnapshot['relicRadar'] = [];
    const cosY = Math.cos(this.camYaw);
    const sinY = Math.sin(this.camYaw);

    for (const t of this.titans) {
      if (t.state === 'ko') continue;
      if (
        t.rig.archetype === 'abyssal_sovereign' ||
        (t.rig.archetype === 'academy_master' && bossHpRatio === null)
      ) {
        bossHpRatio = t.hp / t.maxHp;
        bossName = t.rig.displayName;
      }
      const rx = t.rig.root.position.x - this.playerPos.x;
      const rz = t.rig.root.position.z - this.playerPos.z;
      const localX = rx * cosY - rz * sinY;
      const localZ = rx * sinY + rz * cosY;
      titanRadar.push({
        dx: THREE.MathUtils.clamp(localX / 72, -1, 1),
        dz: THREE.MathUtils.clamp(localZ / 72, -1, 1),
        isBoss: t.rig.archetype === 'abyssal_sovereign',
        isMaster: t.rig.archetype === 'academy_master',
        isDummy: t.rig.archetype === 'iron_construct',
      });
    }

    if (this.world) {
      for (const r of this.world.relics) {
        if (r.collected) continue;
        const rx = r.position.x - this.playerPos.x;
        const rz = r.position.z - this.playerPos.z;
        const localX = rx * cosY - rz * sinY;
        const localZ = rx * sinY + rz * cosY;
        relicRadar.push({
          dx: THREE.MathUtils.clamp(localX / 72, -1, 1),
          dz: THREE.MathUtils.clamp(localZ / 72, -1, 1),
        });
      }
    }

    let nearSupply = false;
    if (this.world && !this.isColossus) {
      for (const sp of this.world.supplyPoints) {
        if (sp.distanceTo(this.playerPos) <= 8.5) {
          nearSupply = true;
          break;
        }
      }
    }

    const totalXp = this.baseHunterXp + this.runXpEarned;
    const rankInfo = computeHunterRank(totalXp);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      chapterId: this.chapter.id,
      chapterIndex: this.chapter.index,
      chapterTitle: this.chapter.title,
      objectiveText: this.chapter.isFreeroam
        ? `Wave ${this.freeroamWave} · Hunt & Explore`
        : this.chapter.objectiveLabel,
      isFreeroam: Boolean(this.chapter.isFreeroam),
      isTutorial: Boolean(this.chapter.isTutorial),
      wallStanding: this.wallStanding,
      kills: this.kills,
      totalTargets: this.titans.length,
      relicsFound: this.relicsFound,
      totalRelics: this.world?.relics.length ?? 0,
      mastersSlain: this.baseMastersSlain + this.runMastersSlain,
      hunterRankTitle: rankInfo.title,
      hunterXp: totalXp,
      hp: Math.round(this.hp),
      maxHp: this.stats.maxHp,
      gas: Math.round(this.gas),
      maxGas: this.stats.maxGas,
      bladeDurability: Math.round(this.bladeDurability),
      maxBladeDurability: this.stats.maxBladeDurability,
      spareBlades: this.spareBlades,
      maxSpareBlades: this.stats.maxSpareBlades,
      speedMs: Math.round(this.playerVel.length()),
      altitude: Math.max(0, Math.round(this.playerPos.y)),
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      elapsedSeconds: this.elapsedSeconds,
      activeSpell: this.activeSpell,
      unlockedSpells: this.chapter.isTutorial
        ? ['rift_spiral', 'ash_blink', 'crimson_arc']
        : this.unlockedSpells,
      spellCooldown: Number(this.spellCooldown.toFixed(1)),
      colossusCharge: Math.round(this.colossusCharge),
      isColossus: this.isColossus,
      colossusTimeLeft: this.isColossus
        ? Math.max(0, Math.min(1, this.colossusTimer / this.colossusMaxDuration))
        : 0,
      leftHookActive: this.leftHook.active,
      rightHookActive: this.rightHook.active,
      leftCandidate,
      rightCandidate,
      grappleLock,
      napeTarget,
      worldPopups,
      tutorialSteps,
      bossHpRatio,
      bossName,
      nearSupply,
      pointerLocked: this.pointerLocked,
      lockedOn: this.lockedTitanId !== null,
      slingActive: this.slingTitanId !== null,
      strikeRing,
      damageFlash: this.damageFlash,
      cinemaLetterbox: this.cinemaLetterbox,
      impactFlash: this.impactFlash,
      impactColor: this.impactColor,
      speedLines: this.speedLines,
      motionBlur: this.motionBlur,
      lightningFlash: this.lightningFlash,
      nearPortal: this.nearPortal,
      callout: this.callout,
      comms: this.comms,
      titanRadar,
      relicRadar,
    });
  }

  private renderFrame(): void {
    this.renderer.domElement.dataset.camYaw = this.camYaw.toFixed(4);
    this.renderer.domElement.dataset.camPitch = this.camPitch.toFixed(4);
    if (this.composer && this.speedPostPass) {
      this.speedPostPass.uniforms.uBlurStrength.value = this.phase === 'playing' ? this.motionBlur : 0;
      this.speedPostPass.uniforms.uSpeedLines.value = this.phase === 'playing' ? this.speedLines : 0;
      this.speedPostPass.uniforms.uLightningFlash.value = this.lightningFlash;
      (this.speedPostPass.uniforms.uLightningColor.value as THREE.Color).setHex(this.lightningColorHex);
      this.speedPostPass.uniforms.uTime.value = this.postTime;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ---- Software-WebGL Paced Render Loop ----

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.phase === 'title') {
      this.stepTitleFlyover(dt);
    } else if (this.phase === 'playing') {
      this.stepPlaying(dt);
      this.hudThrottleAccum += dt;
      this.emitHudSnapshot(false);
    }

    this.renderFrame();
    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('mouseleave', this.onMouseLeave);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver?.disconnect();
    this.world?.dispose();
    this.magicFx.dispose();
    this.billows.dispose();
    this.cleaveArcs.dispose();
    this.celLightning.dispose();
    this.playerWindTrails.dispose();
    this.patchFx.dispose();
    this.scout.headRig.dispose();
    this.leftWireMesh.geometry.dispose();
    this.rightWireMesh.geometry.dispose();
    this.audio.dispose();
    this.mats.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
