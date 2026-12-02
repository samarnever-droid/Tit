export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type ChapterId =
  | 'umbral_dojo'
  | 'veilridge_academy'
  | 'ashfall_district'
  | 'masters_spire'
  | 'veilridge_freeroam';

export type TitanArchetype =
  | 'iron_construct'
  | 'hollow_stalker'
  | 'cinder_brute'
  | 'rift_reaver'
  | 'academy_master'
  | 'abyssal_sovereign';

export type SpellCutId = 'rift_spiral' | 'ash_blink' | 'crimson_arc';

export type UpgradeKey = 'gasCapacity' | 'winchTorque' | 'bladeSteel' | 'thrusterOutput';

export interface UpgradeLevels {
  gasCapacity: number;
  winchTorque: number;
  bladeSteel: number;
  thrusterOutput: number;
}

export interface ControlSettings {
  sensitivity: number;
  invertX: boolean;
  invertY: boolean;
}

export interface PlayerStats {
  maxGas: number;
  reelAccel: number;
  maxHookRange: number;
  thrusterForce: number;
  maxBladeDurability: number;
  maxSpareBlades: number;
  damageMultiplier: number;
  maxHp: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isClimbable?: boolean;
}

export interface HookState {
  active: boolean;
  anchor: Vec3;
  ropeLength: number;
  targetTitanId: string | null;
  targetPart: 'world' | 'body' | 'nape';
}

export interface ChapterTitanSpawn {
  archetype: TitanArchetype;
  x: number;
  z: number;
  height: number;
  patrolRadius: number;
  name?: string;
}

export interface ChapterRelicSpawn {
  x: number;
  y: number;
  z: number;
  loreTitle: string;
}

export interface ChapterConfig {
  id: ChapterId;
  index: number;
  era: string;
  title: string;
  location: string;
  briefing: string;
  objectiveLabel: string;
  skyPreset: 'academy_dawn' | 'ashfall_dusk' | 'blackwood_mist' | 'eclipse_citadel';
  meritReward: number;
  parTimeSeconds: number;
  isFreeroam?: boolean;
  isTutorial?: boolean;
  titans: ChapterTitanSpawn[];
  relics: ChapterRelicSpawn[];
  openingComms: { speaker: string; text: string };
  midComms: { speaker: string; text: string };
  victoryComms: { speaker: string; text: string };
}

export interface ScreenProjection {
  visible: boolean;
  x: number; // 0..1 normalized viewport
  y: number; // 0..1 normalized viewport
  distance: number;
  label?: string;
}

export interface WorldDamagePopup {
  id: number;
  x: number; // 0..1 screen X
  y: number; // 0..1 screen Y
  text: string;
  tone: 'normal' | 'crit' | 'devastating' | 'score';
  progress: number; // 0..1 normalized age
}

export interface TutorialStepItem {
  id: string;
  label: string;
  keyHint: string;
  completed: boolean;
}

export interface GrappleLockIndicator {
  x: number; // 0..1
  y: number; // 0..1
  distance: number;
  inRange: boolean;
  side: 'left' | 'right' | 'center';
}

export interface HudSnapshot {
  phase: GamePhase;
  chapterId: ChapterId;
  chapterIndex: number;
  chapterTitle: string;
  objectiveText: string;
  isFreeroam: boolean;
  isTutorial: boolean;
  kills: number;
  totalTargets: number;
  relicsFound: number;
  totalRelics: number;
  mastersSlain: number;
  hunterRankTitle: string;
  hunterXp: number;
  hp: number;
  maxHp: number;
  gas: number;
  maxGas: number;
  bladeDurability: number;
  maxBladeDurability: number;
  spareBlades: number;
  maxSpareBlades: number;
  speedMs: number;
  altitude: number;
  wallStanding: boolean;
  score: number;
  combo: number;
  comboTimer: number;
  elapsedSeconds: number;
  activeSpell: SpellCutId;
  unlockedSpells: SpellCutId[];
  spellCooldown: number;
  colossusCharge: number; // 0..100
  isColossus: boolean;
  colossusTimeLeft: number; // 0..1 normalized remaining
  leftHookActive: boolean;
  rightHookActive: boolean;
  leftCandidate: ScreenProjection | null;
  rightCandidate: ScreenProjection | null;
  grappleLock: GrappleLockIndicator | null;
  napeTarget: ScreenProjection | null;
  bossHpRatio: number | null;
  bossName: string | null;
  nearSupply: boolean;
  pointerLocked: boolean;
  lockedOn: boolean;
  slingActive: boolean;
  strikeRing: {
    progress: number; // 0 (24m) -> 1 (0m)
    zone: 'approaching' | 'good' | 'perfect';
    isFlank: boolean;
  } | null;
  damageFlash: number;
  cinemaLetterbox: number;
  impactFlash: number;
  impactColor: 'gold' | 'crimson' | 'violet';
  speedLines: number;
  motionBlur: number;
  lightningFlash: number;
  nearPortal: { targetId: ChapterId; label: string } | null;
  callout: { text: string; tier: 'normal' | 'crit' | 'devastating'; id: number } | null;
  comms: { speaker: string; text: string; id: number } | null;
  worldPopups: WorldDamagePopup[];
  tutorialSteps: TutorialStepItem[];
  titanRadar: Array<{
    dx: number;
    dz: number;
    isBoss: boolean;
    isMaster: boolean;
    isDummy: boolean;
  }>;
  relicRadar: Array<{ dx: number; dz: number }>;
}

export type VirtualAction =
  | 'tab'
  | 'slash'
  | 'jump'
  | 'boost'
  | 'spell1'
  | 'spell2'
  | 'spell3'
  | 'colossus'
  | 'portal';

export interface RunSummary {
  outcome: 'victory' | 'defeat';
  chapterId: ChapterId;
  chapterTitle: string;
  kills: number;
  totalTargets: number;
  relicsFound: number;
  totalRelics: number;
  clearTimeSeconds: number;
  score: number;
  bestScore: number;
  peakSpeedMs: number;
  damageTaken: number;
  meritEarned: number;
  xpEarned: number;
  rank: 'S' | 'A' | 'B' | 'C';
  nextChapterId: ChapterId | null;
}

export interface SaveData {
  highestUnlockedChapter: number;
  merit: number;
  hunterXp: number;
  mastersSlain: number;
  relicsCollected: number;
  unlockedSpells: SpellCutId[];
  upgrades: UpgradeLevels;
  controls: ControlSettings;
  bestScores: Partial<Record<ChapterId, number>>;
  completedChapters: ChapterId[];
}
