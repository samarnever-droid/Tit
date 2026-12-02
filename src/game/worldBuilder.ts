import * as THREE from 'three';
import type { GameMaterialLibrary } from './materials';
import {
  addInkEdges,
  addInkOutline,
  applyCanopyTransferredNormals,
  createAstralOrrery,
  createBellTower,
  createCanopyDeck,
  createCrimsonPagoda,
  createDojoClimbWall,
  createFloatingRuneIsland,
  createFountainPlaza,
  createGiantRedwood,
  createGrandToriiGate,
  createGroundDecal,
  createLanternHouse,
  createLanternString,
  createMarketStall,
  createPennantString,
  createRelicCrystal,
  createSakuraTree,
  createShrineBench,
  createSkyBridge,
  createSkyWindmill,
  createStoneAqueduct,
  createStreetCrateCluster,
  createStreetLantern,
  createSunShaftBeam,
  createSupplyDepot,
  createToriiBridge,
  createTownHouse,
  createTrainingTower,
  createTransferPortal,
  createWindUpdraftPad,
} from './models';
import type { AABB, ChapterConfig, ChapterId } from './types';
import {
  createAnimeSkyDome,
  createPainterlyClouds,
  createSakuraPetalField,
  createSkyBirdFlock,
  createWindGrassField,
  createWindRibbonSystem,
  type AnimeSkyDome,
  type CloudBillowLayer,
  type SakuraPetalField,
  type SkyBirdFlock,
  type WindGrassField,
  type WindRibbonSystem,
} from './vfx';
import {
  createDojoShrineAtmosphereProps,
  createInstructorMiraNpc,
  type DojoShrineAtmosphereRig,
  type InstructorMiraNpc,
} from './animePortraitCast';
import {
  createPatchArcaneSigilDisc,
  createPatchPainterlySakuraCanopy,
  type PatchArcaneSigilDisc,
  type PatchPainterlyCanopy,
} from './smallMagicShaderPack';

export interface WorldRelic {
  mesh: THREE.Group;
  position: THREE.Vector3;
  loreTitle: string;
  collected: boolean;
}

export interface WorldPortal {
  mesh: THREE.Group;
  position: THREE.Vector3;
  targetId: ChapterId;
  label: string;
  vortexMat: THREE.ShaderMaterial;
}

export interface WorldUpdraft {
  mesh: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  boostY: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: AABB[];
  grappleMeshes: THREE.Object3D[];
  grappleAnchors: THREE.Vector3[];
  supplyPoints: THREE.Vector3[];
  relics: WorldRelic[];
  portals: WorldPortal[];
  updrafts: WorldUpdraft[];
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  arenaRadius: number;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyDome: AnimeSkyDome;
  grassField: WindGrassField;
  clouds: CloudBillowLayer;
  windRibbons: WindRibbonSystem;
  skyBirds: SkyBirdFlock;
  sakuraPetals: SakuraPetalField;
  fadeableMeshes: THREE.Mesh[];
  updateWorld: (dt: number, playerPos?: THREE.Vector3, playerSpeed?: number) => void;
  dispose: () => void;
}

/**
 * Hand-crafted painterly anime green tree (sculpted multi-lobe canopy with transferred outward normals + contact AO)
 */
function createCourtyardTree(mats: GameMaterialLibrary, scale = 1.0): THREE.Group {
  const tree = new THREE.Group();

  // Grounding ambient-occlusion contact shadow
  const aoDisc = createGroundDecal(mats.aoContactDecal, 6.2, 6.2, 0.025);
  tree.add(aoDisc);

  const mossBed = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 0.16, 12), mats.forestGround);
  mossBed.position.y = 0.08;
  mossBed.receiveShadow = true;
  tree.add(mossBed);

  const trunk = addInkOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.56, 4.7, 7), mats.redwoodBark),
    mats.inkOutline,
    1.055,
  );
  trunk.position.y = 2.35;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.4, 6), mats.redwoodBark);
  branchL.position.set(-0.82, 4.15, 0.2);
  branchL.rotation.z = 0.54;
  const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.2, 6), mats.redwoodBark);
  branchR.position.set(0.82, 3.95, -0.2);
  branchR.rotation.z = -0.5;
  tree.add(branchL, branchR);

  const canopyCenter = new THREE.Vector3(0, 5.5, 0);
  const puffs: Array<[number, number, number, number, number, number]> = [
    [0, 6.2, 0, 1.85, 1.45, 1.8],
    [-1.55, 5.25, 0.45, 1.55, 1.25, 1.5],
    [1.55, 5.15, -0.35, 1.6, 1.25, 1.55],
    [0.2, 5.3, 1.45, 1.45, 1.15, 1.4],
    [-0.25, 5.35, -1.4, 1.45, 1.15, 1.45],
    [-1.15, 6.35, -0.85, 1.35, 1.1, 1.35],
    [1.1, 6.4, 0.85, 1.35, 1.15, 1.3],
    [0.05, 7.15, -0.1, 1.3, 1.05, 1.28],
    [-2.05, 4.85, -0.55, 1.15, 0.95, 1.15],
    [2.0, 4.8, 0.65, 1.15, 0.95, 1.15],
    [0.75, 4.9, -1.3, 1.15, 0.9, 1.15],
  ];
  for (let i = 0; i < puffs.length; i++) {
    const [px, py, pz, sx, sy, sz] = puffs[i];
    const puffGeo = applyCanopyTransferredNormals(
      new THREE.IcosahedronGeometry(1.0, 2),
      new THREE.Vector3(px, py, pz),
      new THREE.Vector3(sx, sy, sz),
      canopyCenter,
    );
    const puff = addInkOutline(new THREE.Mesh(puffGeo, mats.foliagePainterly), mats.inkOutline, 1.01);
    puff.position.set(px, py, pz);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    puff.userData.fadeableCanopy = true;
    tree.add(puff);
  }

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Hanging crimson & gold heraldic war-banner on iron mast (with live cloth segments!)
 */
function createAcademyBanner(mats: GameMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 6), mats.odmSteel);
  pole.position.y = 3.8;
  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 6), mats.brassAccent);
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.set(0, 7.25, 0.12);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.brassAccent);
  finial.position.y = 7.75;

  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.4, 3, 10), mats.bannerCloth);
  cloth.position.set(0, 5.0, 0.16);
  g.add(pole, crossBar, finial, cloth);
  return g;
}

function addBoxCollider(
  colliders: AABB[],
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  minY = 0,
): void {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minY,
    maxY: minY + h,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
  });
}

function addBuildingAnchors(
  anchors: THREE.Vector3[],
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  baseY = 0,
): void {
  const hw = w / 2 + 0.4;
  const hd = d / 2 + 0.4;
  const yMid = baseY + h * 0.65;
  const yTop = baseY + h + 1.2;
  anchors.push(
    new THREE.Vector3(cx - hw, yTop, cz - hd),
    new THREE.Vector3(cx + hw, yTop, cz - hd),
    new THREE.Vector3(cx - hw, yTop, cz + hd),
    new THREE.Vector3(cx + hw, yTop, cz + hd),
    new THREE.Vector3(cx - hw, yMid, cz),
    new THREE.Vector3(cx + hw, yMid, cz),
    new THREE.Vector3(cx, yMid, cz - hd),
    new THREE.Vector3(cx, yMid, cz + hd),
  );
}

/**
 * Open sunlit ivory-marble Sky-Sanctuary colonnade balustrade & grapple obelisks (replaces dark gray prison wall!)
 */
function buildSkySanctuaryPerimeter(
  group: THREE.Group,
  mats: GameMaterialLibrary,
  radius: number,
  grappleAnchors: THREE.Vector3[],
  grappleMeshes: THREE.Object3D[],
): void {
  const segments = 24;
  const segArc = (Math.PI * 2) / segments;
  const segWidth = 2 * radius * Math.sin(segArc / 2) + 1.4;
  const railGeo = new THREE.BoxGeometry(segWidth, 3.2, 2.2);
  const capGeo = new THREE.BoxGeometry(segWidth, 0.65, 2.8);

  for (let i = 0; i < segments; i++) {
    const angle = i * segArc;
    const wx = Math.sin(angle) * radius;
    const wz = Math.cos(angle) * radius;

    const rail = addInkEdges(new THREE.Mesh(railGeo, mats.ivoryMarble), mats.inkEdgeLine);
    rail.position.set(wx, 1.6, wz);
    rail.rotation.y = angle;
    rail.receiveShadow = true;
    group.add(rail);

    const cap = addInkEdges(new THREE.Mesh(capGeo, mats.brassAccent), mats.inkEdgeLine);
    cap.position.set(wx, 3.5, wz);
    cap.rotation.y = angle;
    group.add(cap);

    // Tall sunlit marble grapple obelisk spires every 2 segments for effortless aerial swinging!
    if (i % 2 === 0) {
      const obeliskH = i % 4 === 0 ? 28 : 19;
      const obelisk = addInkEdges(
        new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, obeliskH, 6), mats.ivoryMarble),
        mats.inkEdgeLine,
      );
      obelisk.position.set(wx, obeliskH / 2, wz);
      obelisk.castShadow = true;
      group.add(obelisk);
      grappleMeshes.push(obelisk);

      const spireCap = addInkEdges(
        new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.5, 6), i % 4 === 0 ? mats.slateRoof : mats.brassAccent),
        mats.inkEdgeLine,
      );
      spireCap.position.set(wx, obeliskH + 2.2, wz);
      group.add(spireCap);

      const innerR = radius - 2.6;
      grappleAnchors.push(
        new THREE.Vector3(Math.sin(angle) * innerR, obeliskH * 0.72, Math.cos(angle) * innerR),
        new THREE.Vector3(Math.sin(angle) * innerR, obeliskH + 1.0, Math.cos(angle) * innerR),
      );
    }
  }
}

/**
 * Low vermilion-and-stone canal town perimeter with hanging lantern watchtowers (Ashfall Canal Town)
 */
function buildLanternTownPerimeter(
  group: THREE.Group,
  mats: GameMaterialLibrary,
  radius: number,
  grappleAnchors: THREE.Vector3[],
  grappleMeshes: THREE.Object3D[],
): void {
  const segments = 24;
  const segArc = (Math.PI * 2) / segments;
  const segWidth = 2 * radius * Math.sin(segArc / 2) + 1.4;
  const wallGeo = new THREE.BoxGeometry(segWidth, 7.5, 3.2);
  const eaveGeo = new THREE.BoxGeometry(segWidth + 0.6, 1.3, 4.8);

  for (let i = 0; i < segments; i++) {
    const angle = i * segArc;
    const wx = Math.sin(angle) * radius;
    const wz = Math.cos(angle) * radius;

    const wall = addInkEdges(new THREE.Mesh(wallGeo, mats.ivoryMarble), mats.inkEdgeLine);
    wall.position.set(wx, 3.75, wz);
    wall.rotation.y = angle;
    group.add(wall);
    grappleMeshes.push(wall);

    const eave = addInkEdges(new THREE.Mesh(eaveGeo, mats.pagodaTile), mats.inkEdgeLine);
    eave.position.set(wx, 8.1, wz);
    eave.rotation.y = angle;
    group.add(eave);

    if (i % 3 === 0) {
      const watchH = 22;
      const tower = addInkEdges(
        new THREE.Mesh(new THREE.BoxGeometry(7.2, watchH, 7.2), mats.vermilionWood),
        mats.inkEdgeLine,
      );
      tower.position.set(wx, watchH / 2, wz);
      tower.rotation.y = angle;
      group.add(tower);
      grappleMeshes.push(tower);

      const roof = addInkEdges(
        new THREE.Mesh(new THREE.ConeGeometry(6.8, 5.2, 4), mats.pagodaTile),
        mats.inkEdgeLine,
        18,
      );
      roof.position.set(wx, watchH + 2.6, wz);
      roof.rotation.y = angle + Math.PI / 4;
      group.add(roof);

      const glow = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 7.45), mats.shojiGlow);
      glow.position.set(wx, watchH - 4.2, wz);
      glow.rotation.y = angle;
      group.add(glow);

      const innerR = radius - 4.2;
      grappleAnchors.push(
        new THREE.Vector3(Math.sin(angle) * innerR, 15, Math.cos(angle) * innerR),
        new THREE.Vector3(Math.sin(angle) * innerR, 22, Math.cos(angle) * innerR),
      );
    }
  }
}

function buildSkyAndLighting(
  scene: THREE.Scene,
  group: THREE.Group,
  preset: ChapterConfig['skyPreset'],
  isSoftwareGl: boolean,
): {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyDome: AnimeSkyDome;
} {
  const skyDome = createAnimeSkyDome(preset);
  group.add(skyDome.mesh);

  let fogColor = 0xcfe0f8;
  let fogDensity = 0.0028;
  let sunColor = 0xfff0cc;
  let sunIntensity = 1.32;
  let skyFill = 0x8cc0f8;
  let groundFill = 0x4b4270;
  let hemiIntensity = 0.45;
  let rimColor = 0xfbcfe8;

  if (preset === 'ashfall_dusk') {
    fogColor = 0xd69696;
    fogDensity = 0.0031;
    sunColor = 0xffc078;
    sunIntensity = 1.36;
    skyFill = 0x8c70c4;
    groundFill = 0x422446;
    hemiIntensity = 0.42;
    rimColor = 0xfecdd3;
  } else if (preset === 'blackwood_mist') {
    fogColor = 0x86c6be;
    fogDensity = 0.0038;
    sunColor = 0xe2fff5;
    sunIntensity = 1.28;
    skyFill = 0x6cb0bc;
    groundFill = 0x1b3842;
    hemiIntensity = 0.48;
    rimColor = 0x6ee7b7;
  } else if (preset === 'eclipse_citadel') {
    fogColor = 0xdfa082;
    fogDensity = 0.0029;
    sunColor = 0xffca7a;
    sunIntensity = 1.38;
    skyFill = 0x8a8ed4;
    groundFill = 0x452b44;
    hemiIntensity = 0.44;
    rimColor = 0xfde047;
  }

  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  const sunLight = new THREE.DirectionalLight(sunColor, sunIntensity);
  sunLight.position.copy(skyDome.sunDir).multiplyScalar(115);
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 15;
    sunLight.shadow.camera.far = 280;
    const d = 74;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.035;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(skyFill, groundFill, hemiIntensity);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(rimColor, 0.38);
  rimLight.position.set(-sunLight.position.x * 0.65, 60, -sunLight.position.z * 0.65);
  scene.add(rimLight);

  return { sunLight, hemiLight, rimLight, skyDome };
}

export function buildChapterWorld(
  scene: THREE.Scene,
  chapter: ChapterConfig,
  mats: GameMaterialLibrary,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const grappleMeshes: THREE.Object3D[] = [];
  const grappleAnchors: THREE.Vector3[] = [];
  const supplyPoints: THREE.Vector3[] = [];
  const relics: WorldRelic[] = [];
  const portals: WorldPortal[] = [];
  const updrafts: WorldUpdraft[] = [];
  const meadowAnchors: Array<[number, number]> = [];
  const animatedSpires: THREE.Object3D[] = [];
  const orreryRings: Array<{ mesh: THREE.Object3D; speedX: number; speedY: number }> = [];
  const windmillRotors: Array<{ mesh: THREE.Object3D; speed: number }> = [];
  const floatingIslands: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  const arenaRadius = 94;

  const { sunLight, hemiLight, rimLight, skyDome } = buildSkyAndLighting(
    scene,
    group,
    chapter.skyPreset,
    isSoftwareGl,
  );

  const isForest = chapter.id === 'masters_spire';
  const groundMat = isForest ? mats.forestGround : mats.cobbleGround;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(340, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Soft pastel atmospheric horizon mountain range (NO dark ink outlines — blends smoothly into horizon mist!)
  const hillGeo = new THREE.ConeGeometry(78, 52, 8);
  const hillColor =
    chapter.skyPreset === 'eclipse_citadel'
      ? 0xb5868a
      : chapter.skyPreset === 'ashfall_dusk'
        ? 0xa87e92
        : isForest
          ? 0x6ea8a8
          : 0x9eb4dc;
  const hillMat = new THREE.MeshStandardMaterial({
    color: hillColor,
    roughness: 0.98,
    metalness: 0.0,
    flatShading: false,
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dist = 195 + (i % 3) * 34;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.sin(a) * dist, 15, Math.cos(a) * dist);
    hill.scale.set(1.75 + (i % 2) * 0.65, 0.85 + (i % 3) * 0.38, 1.5);
    group.add(hill);
  }

  const placePortal = (
    x: number,
    z: number,
    rotY: number,
    targetId: ChapterId,
    label: string,
    accentHex: number,
  ) => {
    const portal = createTransferPortal(accentHex, mats);
    portal.position.set(x, 0, z);
    portal.rotation.y = rotY;
    group.add(portal);
    if (!isSoftwareGl) {
      const pLight = new THREE.PointLight(accentHex, 2.2, 18, 1.7);
      pLight.position.set(x, 3.4, z);
      group.add(pLight);
    }
    const vortexMesh = portal.getObjectByName('portalVortex') as THREE.Mesh;
    portals.push({
      mesh: portal,
      position: new THREE.Vector3(x, 2.5, z),
      targetId,
      label,
      vortexMat: vortexMesh.material as THREE.ShaderMaterial,
    });
  };

  const placeUpdraft = (x: number, z: number, boostY = 29) => {
    const pad = createWindUpdraftPad(mats);
    pad.position.set(x, 0, z);
    group.add(pad);
    updrafts.push({
      mesh: pad,
      position: new THREE.Vector3(x, 0, z),
      radius: 3.5,
      boostY,
    });
  };

  const registerOrrery = (orrery: THREE.Group) => {
    for (let i = 0; i < 3; i++) {
      const r = orrery.getObjectByName(`orreryRing_${i}`);
      if (r) {
        orreryRings.push({
          mesh: r,
          speedX: (i % 2 === 0 ? 1 : -1) * (0.45 + i * 0.25),
          speedY: (i === 1 ? -1 : 1) * (0.72 + i * 0.3),
        });
      }
    }
    const core = orrery.getObjectByName('orreryCore');
    if (core) animatedSpires.push(core);
  };

  const spawnPos = new THREE.Vector3(0, 0, 28);
  const spawnYaw = 0;
  let instructorMira: InstructorMiraNpc | null = null;
  let dojoShrineProps: DojoShrineAtmosphereRig | null = null;
  let dojoArcaneSigil: PatchArcaneSigilDisc | null = null;
  let dojoPainterlyCanopy: PatchPainterlyCanopy | null = null;

  // =========================================================================
  // PLACE 0: UMBRAL TRAINING DOJO (Interactive Tutorial Shrine, Wall-Stand Monoliths, Roof Vaults & Fake Constructs!)
  // =========================================================================
  if (chapter.id === 'umbral_dojo') {
    buildSkySanctuaryPerimeter(group, mats, arenaRadius, grappleAnchors, grappleMeshes);

    // Ceremonial Crimson & Gold Shrine Runner Carpet leading straight into the Dojo!
    const runner = createGroundDecal(mats.shrineRunner, 6.2, 62, 0.04);
    runner.position.set(0, 0.04, -2);
    group.add(runner);

    // Grand Upright Entrance Vermilion Torii Gate framing the Dojo Courtyard (wide open overhead!)
    const torii = createGrandToriiGate(14.5, 13.5, mats);
    torii.position.set(0, 0, 14);
    group.add(torii);
    grappleMeshes.push(torii);
    grappleAnchors.push(new THREE.Vector3(-6.2, 13.5, 14), new THREE.Vector3(6.2, 13.5, 14));
    addBoxCollider(colliders, -6.1, 14, 1.7, 13.5, 1.7);
    addBoxCollider(colliders, 6.1, 14, 1.7, 13.5, 1.7);
    addBoxCollider(colliders, 0, 14, 15.6, 1.2, 2.0, 12.6);

    // 4 Dedicated Gilded WALL-STANDING / WALL-KICK Practice Monoliths (axis-aligned for millimeter-exact collision!)
    const climbWalls: Array<[number, number, number, number, number, number]> = [
      [-17.5, 2, 7.6, 15.5, 2.4, 0],
      [17.5, 2, 7.6, 15.5, 2.4, 0],
      [-18.5, -18, 8.6, 18.0, 2.6, 0],
      [18.5, -18, 8.6, 18.0, 2.6, 0],
    ];
    for (const [wx, wz, ww, wh, wd, ry] of climbWalls) {
      const cw = createDojoClimbWall(ww, wh, wd, mats);
      cw.position.set(wx, 0, wz);
      cw.rotation.y = ry;
      group.add(cw);
      grappleMeshes.push(cw);
      addBoxCollider(colliders, wx, wz, ww, wh, wd);
      addBuildingAnchors(grappleAnchors, wx, wz, ww, wh, wd);
    }

    // 4 Q/E Grapple Practice Towers with fluttering banners
    const dojoTowers: Array<[number, number, number]> = [
      [-26, 14, 17],
      [26, 14, 17],
      [-30, -28, 21],
      [30, -28, 21],
    ];
    for (const [tx, tz, th] of dojoTowers) {
      const tower = createTrainingTower(th, mats);
      tower.position.set(tx, 0, tz);
      group.add(tower);
      grappleMeshes.push(tower);
      addBoxCollider(colliders, tx, tz, 5.2, th + 0.5, 5.2);
      addBuildingAnchors(grappleAnchors, tx, tz, 5.4, th, 5.4);
    }

    // 2 Low Jumpable Practice Dojo Wings for Roof Vaulting & tile bursts
    const dojoWings: Array<[number, number, number, number, number, boolean]> = [
      [-42, -6, 13, 9.5, 20, true],
      [42, -6, 13, 9.5, 20, false],
      [0, -60, 18, 12, 13, true],
    ];
    for (const [bx, bz, bw, bh, bd, slate] of dojoWings) {
      const house = createTownHouse(bw, bh, bd, mats, slate);
      house.position.set(bx, 0, bz);
      group.add(house);
      grappleMeshes.push(house);
      addBoxCollider(colliders, bx, bz, bw, bh, bd);
      addBuildingAnchors(grappleAnchors, bx, bz, bw, bh, bd);
    }

    // Overhead Dojo Pennants & Skybridge
    const bridge = createSkyBridge(36, 13.5, mats);
    bridge.position.set(0, 0, -42);
    group.add(bridge);
    grappleMeshes.push(bridge);
    grappleAnchors.push(new THREE.Vector3(-10, 14.5, -42), new THREE.Vector3(10, 14.5, -42));
    addBoxCollider(colliders, 0, -42, 36, 0.9, 4.2, 12.8);

    group.add(createPennantString(new THREE.Vector3(-26, 15, 14), new THREE.Vector3(26, 15, 14), mats));
    group.add(createPennantString(new THREE.Vector3(-26, 15, 14), new THREE.Vector3(-30, 18, -28), mats));
    group.add(createPennantString(new THREE.Vector3(26, 15, 14), new THREE.Vector3(30, 18, -28), mats));

    // Sakura Blossom Trees framing the sunlit Dojo
    for (const [tx, tz, sc] of [
      [-20, 24, 1.3],
      [20, 24, 1.3],
      [-28, -6, 1.35],
      [28, -6, 1.35],
      [-22, -48, 1.4],
      [22, -48, 1.4],
    ] as Array<[number, number, number]>) {
      const sakura = createSakuraTree(mats, sc);
      sakura.position.set(tx, 0, tz);
      group.add(sakura);
      grappleMeshes.push(sakura);
      addBoxCollider(colliders, tx, tz, 1.2, 4.5, 1.2);
      meadowAnchors.push([tx, tz]);
    }

    // Small-Magic (Patch.gg MIT) Painterly Brush-Dab Sakura Crowns crowning the Dojo entrance trees!
    dojoPainterlyCanopy = createPatchPainterlySakuraCanopy(
      [
        { x: -20, y: 7.4, z: 24, radius: 4.1 },
        { x: 20, y: 7.4, z: 24, radius: 4.1 },
        { x: -28, y: 7.8, z: -6, radius: 4.4 },
        { x: 28, y: 7.8, z: -6, radius: 4.4 },
      ],
      isSoftwareGl ? 36 : 84,
    );
    group.add(dojoPainterlyCanopy.mesh);

    // Full 3D Sculpted Anime NPC: Dojo Instructor Mira + Shrine Atmosphere Props greeting Kael!
    instructorMira = createInstructorMiraNpc(mats);
    instructorMira.group.position.set(-5.6, 0, 22.8);
    instructorMira.group.rotation.y = Math.PI * 0.82;
    instructorMira.setSunDirection(sunLight.position);
    group.add(instructorMira.group);

    dojoShrineProps = createDojoShrineAtmosphereProps(mats);
    dojoShrineProps.group.position.set(-5.6, 0, 22.8);
    dojoShrineProps.group.rotation.y = Math.PI * 0.82;
    group.add(dojoShrineProps.group);

    // Small-Magic (Patch.gg MIT) Glowing Multi-Ring Arcane Sigil beneath Dojo Spawn Circle!
    dojoArcaneSigil = createPatchArcaneSigilDisc(3.2, 0x38bdf8, 6);
    dojoArcaneSigil.mesh.position.set(0, 0.065, 28);
    group.add(dojoArcaneSigil.mesh);

    // Environmental Storytelling Micro-Props (Market Stalls, Crates, Benches, Decals & Sun Shafts)
    const stallL = createMarketStall(mats, 0);
    stallL.position.set(-10.5, 0, 22);
    stallL.rotation.y = Math.PI / 2;
    const stallR = createMarketStall(mats, 1);
    stallR.position.set(10.5, 0, 22);
    stallR.rotation.y = -Math.PI / 2;
    group.add(stallL, stallR);
    addBoxCollider(colliders, -10.5, 22, 2.4, 2.6, 4.0);
    addBoxCollider(colliders, 10.5, 22, 2.4, 2.6, 4.0);

    for (const [bx, bz, ry] of [[-7.2, 16, 1.57], [7.2, 16, -1.57], [-7.2, -6, 1.57], [7.2, -6, -1.57]] as Array<[number, number, number]>) {
      const bench = createShrineBench(mats);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = ry;
      group.add(bench);
    }

    for (const [cx, cz] of [[-21, 12], [21, 12], [-24, -22], [24, -22]] as Array<[number, number]>) {
      const crates = createStreetCrateCluster(mats);
      crates.position.set(cx, 0, cz);
      group.add(crates);
      addBoxCollider(colliders, cx, cz, 2.2, 1.5, 2.2);
    }

    // Fallen cherry-blossom clusters & cobblestone cracks breaking up ground tiling
    for (const [dx, dz, s] of [[-8, 10, 5.5], [9, 6, 5.2], [-6, -20, 6.2], [8, -28, 5.8]] as Array<[number, number, number]>) {
      const petalPatch = createGroundDecal(mats.fallenPetalDecal, s, s, 0.035);
      petalPatch.position.set(dx, 0.035, dz);
      petalPatch.rotation.z = dx * 0.7;
      group.add(petalPatch);
    }
    for (const [dx, dz, s] of [[3, 20, 4.4], [-4, -10, 5.0], [2, -34, 4.8]] as Array<[number, number, number]>) {
      const crack = createGroundDecal(mats.crackDecal, s, s, 0.03);
      crack.position.set(dx, 0.03, dz);
      crack.rotation.z = dz * 0.4;
      group.add(crack);
    }

    // Volumetric Sun Shafts (God Rays) streaming diagonally across the sunlit Dojo!
    for (const [sx, sz, h] of [[-12, -8, 42], [14, -26, 46], [-8, -48, 44]] as Array<[number, number, number]>) {
      const shaft = createSunShaftBeam(mats, h, 3.8);
      shaft.position.set(sx, h * 0.42, sz);
      shaft.rotation.set(0.18, 0.3, -0.34);
      group.add(shaft);
    }

    placeUpdraft(0, 2, 31);
    placeUpdraft(-16, -26, 30);
    placeUpdraft(16, -26, 30);

    placePortal(-18, 32, 0.45, 'veilridge_academy', 'ACT I · VEILRIDGE SANCTUARY', 0x38bdf8);
    placePortal(18, 32, -0.45, 'veilridge_freeroam', 'SUNSPIRE FREEROAM', 0xfbbf24);

    for (const [sx, sz] of [[-10, 28], [10, -24]] as Array<[number, number]>) {
      const depot = createSupplyDepot(mats);
      depot.position.set(sx, 0, sz);
      group.add(depot);
      supplyPoints.push(new THREE.Vector3(sx, 0, sz));
    }

    for (const [bx, bz, rotY] of [[-7, 22, 0.15], [7, 22, -0.15], [-16, -34, 0.2], [16, -34, -0.2]] as Array<[number, number, number]>) {
      const banner = createAcademyBanner(mats);
      banner.position.set(bx, 0, bz);
      banner.rotation.y = rotY;
      group.add(banner);
    }

  // =========================================================================
  // PLACE 1: VEILRIDGE SKY-SANCTUARY (Sunlit White-Marble Courtyard, Sakura Blossoms & Grand Astral Orrery!)
  // =========================================================================
  } else if (chapter.id === 'veilridge_academy') {
    buildSkySanctuaryPerimeter(group, mats, arenaRadius, grappleAnchors, grappleMeshes);

    // Shimmering turquoise reflecting water canals flanking the marble promenade!
    for (const sx of [-11.5, 11.5]) {
      const basinBorder = addInkEdges(
        new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 58), mats.ivoryMarble),
        mats.inkEdgeLine,
      );
      basinBorder.position.set(sx, 0.17, -6);
      group.add(basinBorder);

      const waterStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 56.5), mats.canalWater);
      waterStrip.rotation.x = -Math.PI / 2;
      waterStrip.position.set(sx, 0.37, -6);
      group.add(waterStrip);
    }

    // Centerpiece: GRAND ASTRAL ORRERY ROTUNDA directly ahead in the sunlit plaza!
    const orrery = createAstralOrrery(mats);
    orrery.position.set(0, 0, -52);
    group.add(orrery);
    grappleMeshes.push(orrery);
    registerOrrery(orrery);
    addBoxCollider(colliders, 0, -52, 16, 15, 16);
    addBuildingAnchors(grappleAnchors, 0, -52, 18, 22, 18);

    // Sunlit Fountain Mirror Pool at the entrance plaza
    const fountain = createFountainPlaza(mats);
    fountain.position.set(0, 0, 6);
    group.add(fountain);
    addBoxCollider(colliders, 0, 6, 7.2, 1.0, 7.2);
    const fSpire = fountain.getObjectByName('fountainSpire');
    if (fSpire) animatedSpires.push(fSpire);

    // Sleek Sanctuary Grapple Towers framing the Sakura gardens
    const sanctuaryTowers: Array<[number, number, number]> = [
      [-24, 10, 17],
      [24, 10, 17],
      [-32, -16, 21],
      [32, -16, 21],
      [-24, -40, 20],
      [24, -40, 20],
      [-36, -64, 24],
      [36, -64, 24],
    ];
    for (const [tx, tz, th] of sanctuaryTowers) {
      const tower = createTrainingTower(th, mats);
      tower.position.set(tx, 0, tz);
      group.add(tower);
      grappleMeshes.push(tower);
      addBoxCollider(colliders, tx, tz, 5.2, th + 0.5, 5.2);
      addBuildingAnchors(grappleAnchors, tx, tz, 5.4, th, 5.4);
    }

    // Dual arched white-marble skybridges spanning the gardens
    const bridgeA = createSkyBridge(44, 14.2, mats);
    bridgeA.position.set(0, 0, -24);
    group.add(bridgeA);
    grappleMeshes.push(bridgeA);
    grappleAnchors.push(new THREE.Vector3(-12, 15, -24), new THREE.Vector3(12, 15, -24));
    addBoxCollider(colliders, 0, -24, 44, 0.9, 4.2, 13.5);

    // Grand Sanctuary Pavilions on the far flanks
    const pavilions: Array<[number, number, number, number, number, boolean]> = [
      [-54, 6, 15, 11, 24, true],
      [54, 6, 15, 11, 24, true],
      [-56, -34, 15, 12, 22, false],
      [56, -34, 15, 12, 22, false],
    ];
    for (const [bx, bz, bw, bh, bd, slate] of pavilions) {
      const house = createTownHouse(bw, bh, bd, mats, slate);
      house.position.set(bx, 0, bz);
      group.add(house);
      grappleMeshes.push(house);
      addBoxCollider(colliders, bx, bz, bw, bh, bd);
      addBuildingAnchors(grappleAnchors, bx, bz, bw, bh, bd);
    }

    // Lush PINK SAKURA CHERRY-BLOSSOM GROVE all across the Sky-Sanctuary!
    const sakuraSpots: Array<[number, number, number]> = [
      [-15, 22, 1.25],
      [15, 22, 1.28],
      [-18, 2, 1.35],
      [18, 2, 1.32],
      [-22, -16, 1.4],
      [22, -16, 1.38],
      [-16, -34, 1.3],
      [16, -34, 1.3],
      [-26, -54, 1.45],
      [26, -54, 1.45],
      [-14, -72, 1.4],
      [14, -72, 1.4],
      [-40, 18, 1.35],
      [40, 18, 1.35],
    ];
    for (const [tx, tz, sc] of sakuraSpots) {
      const sakura = createSakuraTree(mats, sc);
      sakura.position.set(tx, 0, tz);
      sakura.rotation.y = (tx * 0.43 + tz * 0.27) % (Math.PI * 2);
      group.add(sakura);
      grappleMeshes.push(sakura);
      addBoxCollider(colliders, tx, tz, 1.2, 4.5, 1.2);
      meadowAnchors.push([tx, tz]);
    }

    // Festival pennants fluttering overhead
    const pennantPairs: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-24, 15, 10), new THREE.Vector3(24, 15, 10)],
      [new THREE.Vector3(-24, 15, 10), new THREE.Vector3(-32, 18, -16)],
      [new THREE.Vector3(24, 15, 10), new THREE.Vector3(32, 18, -16)],
      [new THREE.Vector3(-32, 18, -16), new THREE.Vector3(-24, 17, -40)],
      [new THREE.Vector3(32, 18, -16), new THREE.Vector3(24, 17, -40)],
    ];
    for (const [p1, p2] of pennantPairs) group.add(createPennantString(p1, p2, mats));

    // Wind-Geyser Updraft Pads
    placeUpdraft(0, -10, 31);
    placeUpdraft(-16, 14, 29);
    placeUpdraft(16, 14, 29);

    // Zone Transfer Portals
    placePortal(-22, 28, 0.55, 'ashfall_district', 'ASHFALL LANTERN TOWN', 0xf97316);
    placePortal(22, 28, -0.55, 'veilridge_freeroam', 'SUNSPIRE WINDMILLS', 0xfbbf24);

    for (const [sx, sz] of [[-18, 20], [20, -24]] as Array<[number, number]>) {
      const depot = createSupplyDepot(mats);
      depot.position.set(sx, 0, sz);
      group.add(depot);
      supplyPoints.push(new THREE.Vector3(sx, 0, sz));
    }

    for (const [bx, bz, rotY] of [[-8, 18, 0.2], [8, 18, -0.2], [-15, -42, 0.15], [15, -42, -0.15]] as Array<[number, number, number]>) {
      const banner = createAcademyBanner(mats);
      banner.position.set(bx, 0, bz);
      banner.rotation.y = rotY;
      group.add(banner);
    }

    // Sanctuary ceremonial runner, micro-props, fallen petals, cracks & volumetric sun shafts
    const runner = createGroundDecal(mats.shrineRunner, 5.4, 44, 0.038);
    runner.position.set(0, 0.038, -22);
    group.add(runner);

    for (const [mx, mz, ry, cIdx] of [[-17, 14, 1.57, 0], [17, 14, -1.57, 1], [-19, -28, 1.57, 2], [19, -28, -1.57, 0]] as Array<[number, number, number, number]>) {
      const stall = createMarketStall(mats, cIdx);
      stall.position.set(mx, 0, mz);
      stall.rotation.y = ry;
      group.add(stall);
      addBoxCollider(colliders, mx, mz, 2.4, 2.6, 4.0);
    }
    for (const [bx, bz, ry] of [[-6.5, 16, 1.57], [6.5, 16, -1.57], [-7.5, -18, 1.57], [7.5, -18, -1.57]] as Array<[number, number, number]>) {
      const bench = createShrineBench(mats);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = ry;
      group.add(bench);
    }
    for (const [cx, cz] of [[-28, 6], [28, 6], [-28, -32], [28, -32]] as Array<[number, number]>) {
      const crates = createStreetCrateCluster(mats);
      crates.position.set(cx, 0, cz);
      group.add(crates);
      addBoxCollider(colliders, cx, cz, 2.2, 1.5, 2.2);
    }
    for (const [dx, dz, s] of [[-6, 14, 5.4], [7, 12, 5.0], [-8, -14, 5.8], [9, -26, 6.0], [-5, -42, 5.6]] as Array<[number, number, number]>) {
      const p = createGroundDecal(mats.fallenPetalDecal, s, s, 0.034);
      p.position.set(dx, 0.034, dz);
      p.rotation.z = dx * 0.6;
      group.add(p);
    }
    for (const [dx, dz, s] of [[2, 22, 4.6], [-4, -4, 5.2], [5, -36, 4.8]] as Array<[number, number, number]>) {
      const c = createGroundDecal(mats.crackDecal, s, s, 0.03);
      c.position.set(dx, 0.03, dz);
      group.add(c);
    }
    for (const [sx, sz, h] of [[-18, -10, 44], [18, -32, 48], [0, -52, 52]] as Array<[number, number, number]>) {
      const shaft = createSunShaftBeam(mats, h, 4.2);
      shaft.position.set(sx, h * 0.42, sz);
      shaft.rotation.set(0.16, 0.25, -0.32);
      group.add(shaft);
    }

  // =========================================================================
  // PLACE 2: ASHFALL LANTERN CANAL TOWN (Moonlight Canal, Vermilion Torii Bridges, Shoji Houses & 5-Story Pagoda!)
  // =========================================================================
  } else if (chapter.id === 'ashfall_district') {
    buildLanternTownPerimeter(group, mats, arenaRadius, grappleAnchors, grappleMeshes);

    // Central Moonlight Water Canal running straight through town!
    const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 134), mats.canalWater);
    canalWater.rotation.x = -Math.PI / 2;
    canalWater.position.set(0, 0.12, -20);
    group.add(canalWater);

    for (const sx of [-7.1, 7.1]) {
      const bank = addInkEdges(
        new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 134), mats.stoneWall),
        mats.inkEdgeLine,
      );
      bank.position.set(sx, 0.42, -20);
      group.add(bank);
      addBoxCollider(colliders, sx, -20, 1.4, 0.65, 134);
    }

    // 3 Arched Vermilion Torii Canal Bridges spanning the water!
    for (const bz of [12, -16, -42]) {
      const bridge = createToriiBridge(16.5, mats);
      bridge.position.set(0, 0, bz);
      group.add(bridge);
      grappleMeshes.push(bridge);
      addBoxCollider(colliders, 0, bz, 16.5, 0.9, 4.4, 0.65);
      grappleAnchors.push(
        new THREE.Vector3(0, 10.2, bz),
        new THREE.Vector3(-4, 9.2, bz),
        new THREE.Vector3(4, 9.2, bz),
      );
    }

    // Iconic Centerpiece: TOWERING 5-STORY CRIMSON PAGODA!
    const pagoda = createCrimsonPagoda(mats);
    pagoda.position.set(0, 0, -68);
    group.add(pagoda);
    grappleMeshes.push(pagoda);
    addBoxCollider(colliders, 0, -68, 13.5, 29, 13.5);
    addBuildingAnchors(grappleAnchors, 0, -68, 14, 30, 14);
    grappleAnchors.push(
      new THREE.Vector3(-6, 35, -68),
      new THREE.Vector3(6, 35, -68),
      new THREE.Vector3(0, 35, -62),
    );

    // Warm Glowing Shoji Lantern Canal Townhouses lining both banks!
    const lanternHouses: Array<[number, number, number, number, number, boolean]> = [
      [-19, 14, 12, 12, 14, true],
      [-20, -6, 13, 15, 14, false],
      [-40, 2, 13, 12, 15, true],
      [-22, -28, 13, 16, 14, true],
      [-44, -26, 14, 14, 15, false],
      [-42, -52, 13, 15, 14, true],
      [-22, -56, 12, 13, 13, false],
      [19, 14, 12, 13, 14, false],
      [20, -6, 13, 15, 14, true],
      [40, 2, 13, 12, 15, false],
      [22, -28, 13, 15, 14, false],
      [44, -26, 14, 13, 15, true],
      [42, -52, 13, 16, 14, false],
      [22, -56, 12, 14, 13, true],
      [-20, 40, 13, 12, 12, true],
      [20, 40, 13, 12, 12, false],
    ];
    for (const [hx, hz, hw, hh, hd, verm] of lanternHouses) {
      const house = createLanternHouse(hw, hh, hd, mats, verm);
      house.position.set(hx, 0, hz);
      group.add(house);
      grappleMeshes.push(house);
      addBoxCollider(colliders, hx, hz, hw, hh, hd);
      addBuildingAnchors(grappleAnchors, hx, hz, hw, hh, hd);
    }

    // Glowing Catenary Paper Lantern Strings draped across the canal & alleys!
    const lanternSpans: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-13, 11.5, 14), new THREE.Vector3(13, 12.5, 14)],
      [new THREE.Vector3(-13, 14, -6), new THREE.Vector3(13, 14, -6)],
      [new THREE.Vector3(-15, 15, -28), new THREE.Vector3(15, 14, -28)],
      [new THREE.Vector3(-15, 13, -54), new THREE.Vector3(15, 13, -54)],
      [new THREE.Vector3(-33, 12, 2), new THREE.Vector3(-26, 14, -26)],
      [new THREE.Vector3(33, 12, 2), new THREE.Vector3(26, 14, -26)],
    ];
    for (const [a, b] of lanternSpans) group.add(createLanternString(a, b, mats));

    // Street lanterns & cherry blossoms along the canal promenade
    for (const lz of [22, 4, -8, -24, -36, -50]) {
      for (const lx of [-9.2, 9.2]) {
        const l = createStreetLantern(mats);
        l.position.set(lx, 0, lz);
        group.add(l);
      }
    }

    for (const [tx, tz, sc] of [[-12, 24, 1.2], [12, 24, 1.2], [-32, -12, 1.35], [32, -12, 1.35], [-16, -68, 1.4], [16, -68, 1.4]] as Array<[number, number, number]>) {
      const sakura = createSakuraTree(mats, sc);
      sakura.position.set(tx, 0, tz);
      group.add(sakura);
      grappleMeshes.push(sakura);
      addBoxCollider(colliders, tx, tz, 1.2, 4.5, 1.2);
      meadowAnchors.push([tx, tz]);
    }

    placeUpdraft(0, 2, 31);
    placeUpdraft(-31, -14, 32);
    placeUpdraft(31, -14, 32);
    placeUpdraft(0, -30, 33);

    placePortal(-14, 36, 0.35, 'veilridge_academy', 'VEILRIDGE SANCTUARY', 0x38bdf8);
    placePortal(14, 36, -0.35, 'masters_spire', 'BLACKWOOD SKY-CANOPY', 0x34d399);

    for (const [sx, sz] of [[-12, 28], [32, -14], [-32, -40]] as Array<[number, number]>) {
      const depot = createSupplyDepot(mats);
      depot.position.set(sx, 0, sz);
      group.add(depot);
      supplyPoints.push(new THREE.Vector3(sx, 0, sz));
    }

    // Canal market stalls, street crates, benches & dusk sun shafts
    for (const [mx, mz, ry, cIdx] of [[-11, 20, 1.57, 1], [11, 20, -1.57, 2], [-11, -18, 1.57, 0], [11, -18, -1.57, 1]] as Array<[number, number, number, number]>) {
      const stall = createMarketStall(mats, cIdx);
      stall.position.set(mx, 0, mz);
      stall.rotation.y = ry;
      group.add(stall);
      addBoxCollider(colliders, mx, mz, 2.4, 2.6, 4.0);
    }
    for (const [cx, cz] of [[-11, 6], [11, 6], [-11, -34], [11, -34]] as Array<[number, number]>) {
      const crates = createStreetCrateCluster(mats);
      crates.position.set(cx, 0, cz);
      group.add(crates);
      addBoxCollider(colliders, cx, cz, 2.2, 1.5, 2.2);
    }
    for (const [sx, sz, h] of [[-14, -12, 42], [14, -46, 48]] as Array<[number, number, number]>) {
      const shaft = createSunShaftBeam(mats, h, 3.8);
      shaft.position.set(sx, h * 0.42, sz);
      shaft.rotation.set(0.2, 0.3, -0.35);
      group.add(shaft);
    }

  // =========================================================================
  // PLACE 3: BLACKWOOD EMERALD SKY-CANOPY (65m World-Trees, Treehouse Canopy Decks & Floating Rune Islands!)
  // =========================================================================
  } else if (chapter.id === 'masters_spire') {
    const fountain = createFountainPlaza(mats);
    fountain.position.set(0, 0, -10);
    group.add(fountain);
    addBoxCollider(colliders, 0, -10, 7.2, 1.0, 7.2);
    const fSpire = fountain.getObjectByName('fountainSpire');
    if (fSpire) animatedSpires.push(fSpire);

    // Towering 60-68m World-Trees with Elevated Circular Treehouse Canopy Decks!
    const innerTrees: Array<[number, number, number, number, number]> = [
      [-18, 12, 2.9, 60, 15],
      [18, 12, 2.8, 62, 15],
      [-28, -12, 3.3, 66, 20],
      [28, -12, 3.2, 64, 20],
      [-14, -30, 2.7, 58, 17],
      [15, -30, 2.9, 60, 17],
      [-36, -38, 3.5, 68, 22],
      [36, -38, 3.4, 66, 22],
      [-20, -56, 3.1, 64, 19],
      [20, -56, 3.0, 62, 19],
      [0, -74, 4.0, 72, 26],
      [-44, 8, 3.3, 62, 0],
      [44, 8, 3.3, 62, 0],
      [-24, 38, 3.0, 58, 0],
      [24, 38, 3.0, 58, 0],
    ];

    for (const [tx, tz, tr, th, deckY] of innerTrees) {
      const tree = createGiantRedwood(tr, th, mats);
      tree.position.set(tx, 0, tz);
      group.add(tree);
      grappleMeshes.push(tree);
      addBoxCollider(colliders, tx, tz, tr * 2.0, th, tr * 2.0);
      for (const yTier of [12, 22, 34, 44]) {
        grappleAnchors.push(
          new THREE.Vector3(tx + tr * 1.15, yTier, tz),
          new THREE.Vector3(tx - tr * 1.15, yTier, tz),
          new THREE.Vector3(tx, yTier, tz + tr * 1.15),
          new THREE.Vector3(tx, yTier, tz - tr * 1.15),
        );
      }

      if (deckY > 0) {
        const deck = createCanopyDeck(tr, mats);
        deck.position.set(tx, deckY, tz);
        group.add(deck);
        grappleMeshes.push(deck);
        addBoxCollider(colliders, tx, tz, (tr + 3.4) * 2, 1.0, (tr + 3.4) * 2, deckY - 0.8);
      }
    }

    // 6 LEVITATING MOSSY RUNE-STONE SKY-ISLANDS hovering across the emerald mist!
    const islandSpecs: Array<[number, number, number, number]> = [
      [0, 16, -24, 5.8],
      [-24, 22, 0, 5.2],
      [24, 22, 0, 5.2],
      [-18, 26, -44, 5.6],
      [18, 26, -44, 5.6],
      [0, 31, -56, 6.4],
    ];
    islandSpecs.forEach(([ix, iy, iz, ir], idx) => {
      const island = createFloatingRuneIsland(ir, mats);
      island.position.set(ix, iy, iz);
      group.add(island);
      grappleMeshes.push(island);
      addBoxCollider(colliders, ix, iz, ir * 1.75, 2.2, ir * 1.75, iy - 1.4);
      floatingIslands.push({ mesh: island, baseY: iy, phase: idx * 1.15 });
      grappleAnchors.push(
        new THREE.Vector3(ix + ir, iy + 2.5, iz),
        new THREE.Vector3(ix - ir, iy + 2.5, iz),
        new THREE.Vector3(ix, iy + 2.5, iz + ir),
        new THREE.Vector3(ix, iy + 2.5, iz - ir),
      );
    });

    // High Canopy Timber Bridges & Glowing Lantern Strings between World-Trees!
    const canopyBridgeA = createSkyBridge(34, 15.2, mats);
    canopyBridgeA.position.set(0, 0, 12);
    group.add(canopyBridgeA);
    grappleMeshes.push(canopyBridgeA);
    addBoxCollider(colliders, 0, 12, 34, 0.9, 4.2, 14.5);

    const canopyBridgeB = createSkyBridge(28, 17.2, mats);
    canopyBridgeB.position.set(0, 0, -30);
    group.add(canopyBridgeB);
    grappleMeshes.push(canopyBridgeB);
    addBoxCollider(colliders, 0, -30, 28, 0.9, 4.2, 16.5);

    group.add(createLanternString(new THREE.Vector3(-18, 19, 12), new THREE.Vector3(18, 19, 12), mats));
    group.add(createLanternString(new THREE.Vector3(-28, 24, -12), new THREE.Vector3(28, 24, -12), mats));

    // High-power Emerald Sky-Canopy Updrafts so you soar right up to the floating islands!
    placeUpdraft(0, 4, 37);
    placeUpdraft(-18, -14, 38);
    placeUpdraft(18, -14, 38);
    placeUpdraft(0, -40, 39);

    placePortal(-15, 34, 0.4, 'veilridge_academy', 'VEILRIDGE SANCTUARY', 0x38bdf8);
    placePortal(15, 34, -0.4, 'veilridge_freeroam', 'SUNSPIRE WINDMILLS', 0xfbbf24);

    // Outer perimeter ring of ancient forest giants
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = arenaRadius + 4 + (i % 3) * 5;
      const rx = Math.sin(a) * r;
      const rz = Math.cos(a) * r;
      const tree = createGiantRedwood(3.6 + (i % 2) * 0.7, 66 + (i % 3) * 6, mats);
      tree.position.set(rx, 0, rz);
      group.add(tree);
      grappleMeshes.push(tree);
      grappleAnchors.push(
        new THREE.Vector3(Math.sin(a) * (r - 4), 22, Math.cos(a) * (r - 4)),
        new THREE.Vector3(Math.sin(a) * (r - 4), 36, Math.cos(a) * (r - 4)),
      );
    }

    for (const [sx, sz] of [[-10, 22], [28, -22], [-28, -48]] as Array<[number, number]>) {
      const depot = createSupplyDepot(mats);
      depot.position.set(sx, 0, sz);
      group.add(depot);
      supplyPoints.push(new THREE.Vector3(sx, 0, sz));
    }

  // =========================================================================
  // PLACE 4: SUNSPIRE WINDMILL METROPOLIS (Spinning Ghibli Sky-Windmills, Stone Aqueducts & Azure Pool!)
  // =========================================================================
  } else {
    buildSkySanctuaryPerimeter(group, mats, arenaRadius, grappleAnchors, grappleMeshes);

    // Central Sunken Azure Reflecting Pool + Grand Astral Orrery!
    const orrery = createAstralOrrery(mats);
    orrery.position.set(0, 0, -14);
    group.add(orrery);
    grappleMeshes.push(orrery);
    registerOrrery(orrery);
    addBoxCollider(colliders, 0, -14, 15, 14, 15);
    addBuildingAnchors(grappleAnchors, 0, -14, 17, 22, 17);

    // Towering Sunspire Clock Tower at the northern skyline!
    const bellTower = createBellTower(mats);
    bellTower.position.set(0, 0, -72);
    group.add(bellTower);
    grappleMeshes.push(bellTower);
    addBoxCollider(colliders, 0, -72, 9.6, 27, 9.6);
    addBuildingAnchors(grappleAnchors, 0, -72, 8.8, 28, 8.8);
    grappleAnchors.push(
      new THREE.Vector3(-4.5, 34, -72),
      new THREE.Vector3(4.5, 34, -72),
      new THREE.Vector3(0, 34, -67.5),
    );

    // 4 GIANT SPINNING GHIBLI SKY-WINDMILLS!
    const windmillSpecs: Array<[number, number, number, number]> = [
      [-34, -14, 24, 0.55],
      [34, -14, 25, -0.55],
      [-42, -52, 27, 0.35],
      [42, -52, 27, -0.35],
    ];
    windmillSpecs.forEach(([wx, wz, wh, rotY], idx) => {
      const wm = createSkyWindmill(mats, wh);
      wm.position.set(wx, 0, wz);
      wm.rotation.y = rotY;
      group.add(wm);
      grappleMeshes.push(wm);
      addBoxCollider(colliders, wx, wz, 8.5, wh, 8.5);
      addBuildingAnchors(grappleAnchors, wx, wz, 9.2, wh + 1, 9.2);
      const rotor = wm.getObjectByName('windmillRotor');
      if (rotor) {
        windmillRotors.push({ mesh: rotor, speed: (idx % 2 === 0 ? 1 : -1) * (0.68 + idx * 0.08) });
      }
    });

    // 2 GRAND MULTI-ARCH SUNLIT STONE AQUEDUCT VIADUCTS framing the East & West vistas!
    for (const side of [-1, 1]) {
      const aq = createStoneAqueduct(108, 19.5, mats);
      aq.position.set(side * 62, 0, -18);
      aq.rotation.y = Math.PI / 2;
      group.add(aq);
      grappleMeshes.push(aq);
      addBoxCollider(colliders, side * 62, -18, 4.8, 1.8, 108, 18.0);
      for (const az of [-54, -36, -18, 0, 18]) {
        grappleAnchors.push(
          new THREE.Vector3(side * 58, 20.5, az),
          new THREE.Vector3(side * 58, 13.5, az),
        );
      }
    }

    // Mediterranean/Ghibli terracotta & cobalt cliffside villas
    const villas: Array<[number, number, number, number, number, boolean]> = [
      [-22, 16, 12, 12, 14, false],
      [22, 16, 12, 13, 14, true],
      [-26, -34, 12, 15, 13, true],
      [26, -34, 12, 14, 13, false],
      [-18, -66, 11, 13, 12, false],
      [18, -66, 11, 13, 12, true],
      [-24, 42, 13, 12, 12, true],
      [24, 42, 13, 12, 12, false],
      [0, 56, 14, 14, 12, false],
    ];
    for (const [hx, hz, hw, hh, hd, slate] of villas) {
      const house = createTownHouse(hw, hh, hd, mats, slate);
      house.position.set(hx, 0, hz);
      group.add(house);
      grappleMeshes.push(house);
      addBoxCollider(colliders, hx, hz, hw, hh, hd);
      addBuildingAnchors(grappleAnchors, hx, hz, hw, hh, hd);
    }

    // Skybridges & festival pennants across the sunny avenues
    const skyBridge = createSkyBridge(40, 13.2, mats);
    skyBridge.position.set(0, 0, -34);
    group.add(skyBridge);
    grappleMeshes.push(skyBridge);
    grappleAnchors.push(new THREE.Vector3(-12, 13.8, -34), new THREE.Vector3(12, 13.8, -34));
    addBoxCollider(colliders, 0, -34, 40, 0.9, 4.2, 12.5);

    const pennantSpans: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-18, 12, 16), new THREE.Vector3(18, 12, 16)],
      [new THREE.Vector3(-28, 18, -14), new THREE.Vector3(-12, 15, -14)],
      [new THREE.Vector3(28, 18, -14), new THREE.Vector3(12, 15, -14)],
      [new THREE.Vector3(-20, 14, -34), new THREE.Vector3(20, 14, -34)],
    ];
    for (const [p1, p2] of pennantSpans) group.add(createPennantString(p1, p2, mats));

    // Mix of pink Sakura trees & sunlit green trees!
    for (const [tx, tz, sc, isSakura] of [
      [-12, 26, 1.25, true],
      [12, 26, 1.25, true],
      [-36, 12, 1.35, false],
      [36, 12, 1.35, false],
      [-16, -46, 1.35, true],
      [16, -46, 1.35, true],
      [-42, -32, 1.35, false],
      [42, -32, 1.35, false],
    ] as Array<[number, number, number, boolean]>) {
      const tree = isSakura ? createSakuraTree(mats, sc) : createCourtyardTree(mats, sc);
      tree.position.set(tx, 0, tz);
      group.add(tree);
      grappleMeshes.push(tree);
      addBoxCollider(colliders, tx, tz, 1.2, 4.5, 1.2);
      meadowAnchors.push([tx, tz]);
    }

    placeUpdraft(0, 8, 32);
    placeUpdraft(-22, -14, 33);
    placeUpdraft(22, -14, 33);
    placeUpdraft(0, -44, 34);

    placePortal(-14, 36, 0.35, 'veilridge_academy', 'VEILRIDGE SANCTUARY', 0x38bdf8);
    placePortal(14, 36, -0.35, 'ashfall_district', 'ASHFALL LANTERN TOWN', 0xf97316);

    for (const [sx, sz] of [[-14, 24], [30, -24], [-30, -46]] as Array<[number, number]>) {
      const depot = createSupplyDepot(mats);
      depot.position.set(sx, 0, sz);
      group.add(depot);
      supplyPoints.push(new THREE.Vector3(sx, 0, sz));
    }

    // Windmill plaza market stalls, benches, fallen petals & golden-hour god rays
    for (const [mx, mz, ry, cIdx] of [[-14, 16, 1.57, 2], [14, 16, -1.57, 0], [-14, -26, 1.57, 1], [14, -26, -1.57, 2]] as Array<[number, number, number, number]>) {
      const stall = createMarketStall(mats, cIdx);
      stall.position.set(mx, 0, mz);
      stall.rotation.y = ry;
      group.add(stall);
      addBoxCollider(colliders, mx, mz, 2.4, 2.6, 4.0);
    }
    for (const [cx, cz] of [[-18, 22], [18, 22], [-24, -18], [24, -18]] as Array<[number, number]>) {
      const crates = createStreetCrateCluster(mats);
      crates.position.set(cx, 0, cz);
      group.add(crates);
      addBoxCollider(colliders, cx, cz, 2.2, 1.5, 2.2);
    }
    for (const [sx, sz, h] of [[-24, -10, 48], [24, -36, 52], [0, -68, 56]] as Array<[number, number, number]>) {
      const shaft = createSunShaftBeam(mats, h, 4.4);
      shaft.position.set(sx, h * 0.42, sz);
      shaft.rotation.set(0.18, 0.25, -0.35);
      group.add(shaft);
    }
  }

  // Spawn Floating Exploration Forbidden Relics across rooftops & spires!
  for (const rSpec of chapter.relics) {
    const mesh = createRelicCrystal(mats);
    mesh.position.set(rSpec.x, rSpec.y, rSpec.z);
    group.add(mesh);
    relics.push({
      mesh,
      position: new THREE.Vector3(rSpec.x, rSpec.y, rSpec.z),
      loreTitle: rSpec.loreTitle,
      collected: false,
    });
  }

  // Interactive GPU wind-swaying grass, painterly clouds, swirling Ghibli wind ribbons, circling sky birds & tumbling sakura petals!
  const grassField = createWindGrassField(
    arenaRadius,
    isForest,
    colliders,
    chapter.skyPreset,
    meadowAnchors,
  );
  const clouds = createPainterlyClouds(chapter.skyPreset);
  const windRibbons = createWindRibbonSystem(arenaRadius, chapter.skyPreset);
  const skyBirds = createSkyBirdFlock(arenaRadius);
  const sakuraPetals = createSakuraPetalField(arenaRadius, chapter.skyPreset);
  group.add(grassField.mesh, clouds.mesh, windRibbons.group, skyBirds.mesh, sakuraPetals.mesh);

  // Collect fadeable foreground canopy meshes for camera occlusion fade
  const fadeableMeshes: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.userData.fadeableCanopy) {
      fadeableMeshes.push(obj);
    }
  });

  scene.add(group);

  let worldTime = 0;
  const fallbackPlayer = new THREE.Vector3(0, 2, 20);
  const updateWorld = (dt: number, playerPos?: THREE.Vector3, playerSpeed = 0) => {
    worldTime += dt;
    windRibbons.update(dt);
    skyBirds.update(dt);
    sakuraPetals.update(dt, playerPos ?? fallbackPlayer, playerSpeed);
    for (const p of portals) {
      p.vortexMat.uniforms.uTime.value = worldTime;
    }
    for (const u of updrafts) {
      for (let i = 0; i < 3; i++) {
        const ring = u.mesh.getObjectByName(`updraftRing_${i}`);
        if (ring) {
          const cycle = (worldTime * 1.45 + i * 0.33) % 1;
          ring.position.y = 0.7 + cycle * 7.2;
          ring.rotation.z = worldTime * (2.6 + i * 0.7);
          const sc = 0.8 + Math.sin(cycle * Math.PI) * 0.4;
          ring.scale.setScalar(sc);
        }
      }
    }
    for (const spire of animatedSpires) {
      spire.rotation.y += dt * 1.8;
      if (spire.name !== 'orreryCore') {
        spire.position.y = 4.65 + Math.sin(worldTime * 3.2) * 0.22;
      } else {
        spire.rotation.x += dt * 1.2;
      }
    }
    // Live spinning golden celestial Astral Orrery rings!
    for (const r of orreryRings) {
      r.mesh.rotation.x += dt * r.speedX;
      r.mesh.rotation.y += dt * r.speedY;
    }
    // Live spinning Ghibli Sky-Windmill cloth sails!
    for (const w of windmillRotors) {
      w.mesh.rotation.z += dt * w.speed;
    }
    // Gentle levitation bob on Blackwood floating rune-stone sky-islands!
    for (const isl of floatingIslands) {
      isl.mesh.position.y = isl.baseY + Math.sin(worldTime * 1.35 + isl.phase) * 0.55;
    }
    // Live 3D Anime Instructor Mira, Shrine Atmosphere Props, Arcane Sigil & Painterly Sakura Canopies!
    const activePlayerPos = playerPos ?? fallbackPlayer;
    if (instructorMira) {
      instructorMira.update(dt, activePlayerPos, worldTime);
    }
    if (dojoShrineProps) {
      dojoShrineProps.update(dt, worldTime);
    }
    if (dojoArcaneSigil) {
      const reveal = Math.min(1, worldTime * 0.85);
      dojoArcaneSigil.update(worldTime, reveal, 0.62);
    }
    if (dojoPainterlyCanopy) {
      dojoPainterlyCanopy.update(worldTime, sunLight.position);
    }
  };

  return {
    group,
    colliders,
    grappleMeshes,
    grappleAnchors,
    supplyPoints,
    relics,
    portals,
    updrafts,
    spawnPos,
    spawnYaw,
    arenaRadius,
    sunLight,
    hemiLight,
    rimLight,
    skyDome,
    grassField,
    clouds,
    windRibbons,
    skyBirds,
    sakuraPetals,
    fadeableMeshes,
    updateWorld,
    dispose: () => {
      skyDome.dispose();
      grassField.dispose();
      clouds.dispose();
      windRibbons.dispose();
      skyBirds.dispose();
      sakuraPetals.dispose();
      instructorMira?.dispose();
      dojoShrineProps?.dispose();
      dojoArcaneSigil?.dispose();
      dojoPainterlyCanopy?.dispose();
      for (const p of portals) p.vortexMat.dispose();
    },
  };
}
