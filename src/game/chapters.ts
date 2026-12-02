import type {
  ChapterConfig,
  ChapterId,
  ControlSettings,
  SaveData,
  SpellCutId,
  UpgradeKey,
  UpgradeLevels,
} from './types';

export const SAVE_STORAGE_KEY = 'ashen_vow_umbral_rig_save_v2';

export const MAX_UPGRADE_LEVEL = 5;

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  sensitivity: 0.75,
  invertX: false,
  invertY: false,
};

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  role: string;
  baseCost: number;
  costStep: number;
  statLabel: (level: number) => string;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'gasCapacity',
    name: 'Aether-Ash Cylinders',
    role: 'Extends Umbral Rig flight reserve & Spell-Cut fuel',
    baseCost: 120,
    costStep: 90,
    statLabel: (lvl) => `${100 + lvl * 25} Ash-Bar`,
  },
  {
    key: 'winchTorque',
    name: 'Umbral Tether Winches',
    role: 'Snappier tether pull & extended grapple reach',
    baseCost: 140,
    costStep: 100,
    statLabel: (lvl) => `${58 + lvl * 7}m / +${lvl * 14}% pull`,
  },
  {
    key: 'bladeSteel',
    name: 'Spell-Etched Riftblades',
    role: 'Higher core sever damage, durability & Colossus punch power',
    baseCost: 150,
    costStep: 110,
    statLabel: (lvl) => `${(1 + lvl * 0.22).toFixed(2)}x edge`,
  },
  {
    key: 'thrusterOutput',
    name: 'Rift Vent Thrusters',
    role: 'Higher burst velocity & tighter aerial flanking arcs',
    baseCost: 130,
    costStep: 95,
    statLabel: (lvl) => `+${lvl * 12}% thrust`,
  },
];

export interface SpellCutCatalogEntry {
  id: SpellCutId;
  keyBind: '1' | '2' | '3';
  name: string;
  shortTag: string;
  description: string;
  cost: number;
  accentHex: string;
}

export const SPELL_CUT_CATALOG: SpellCutCatalogEntry[] = [
  {
    id: 'rift_spiral',
    keyBind: '1',
    name: 'Rift Spiral',
    shortTag: 'Spiral Sever',
    description: 'High-speed corkscrew sever that refunds Aether on Gold Ring cuts.',
    cost: 0,
    accentHex: '#38bdf8',
  },
  {
    id: 'ash_blink',
    keyBind: '2',
    name: 'Ash Blink',
    shortTag: 'Shadow Flank',
    description: 'Press Q-art [2] or cast mid-flight to shadow-step directly behind a target neck.',
    cost: 160,
    accentHex: '#c084fc',
  },
  {
    id: 'crimson_arc',
    keyBind: '3',
    name: 'Crimson Arc',
    shortTag: 'Armor Cleave',
    description: 'Unleashes a wide crimson blade wave that shatters Master armor and cleaves groups.',
    cost: 260,
    accentHex: '#f87171',
  },
];

export const CHAPTERS: ChapterConfig[] = [
  {
    id: 'umbral_dojo',
    index: 0,
    era: 'Act 0 · Interactive Tutorial',
    title: 'Umbral Training Dojo',
    location: 'Sunlit Shrine Courtyard',
    briefing:
      'Master every Umbral Rig movement before hunting real Hollowborn. Practice WASD & Roof Vaults, Q/E Twin Tethers, Wall-Standing & Wall-Kicks on the gilded Climb Monoliths, unleash Spell-Cuts [1/2/3] & Colossus [G], and sever 3 Fake Demon-Automaton Constructs!',
    objectiveLabel: 'Complete Dojo Drills & Sever Fake Constructs',
    skyPreset: 'academy_dawn',
    meritReward: 180,
    parTimeSeconds: 95,
    isTutorial: true,
    titans: [
      { archetype: 'iron_construct', x: 0, z: -28, height: 8.8, patrolRadius: 4, name: 'DOJO AUTOMATON I' },
      { archetype: 'iron_construct', x: -24, z: -42, height: 9.2, patrolRadius: 5, name: 'DOJO AUTOMATON II' },
      { archetype: 'iron_construct', x: 24, z: -42, height: 9.2, patrolRadius: 5, name: 'DOJO AUTOMATON III' },
    ],
    relics: [
      { x: -20, y: 15.5, z: 6, loreTitle: 'Wall-Stand Scroll' },
      { x: 20, y: 15.5, z: 6, loreTitle: 'Twin-Tether Seal' },
      { x: 0, y: 19.5, z: -56, loreTitle: 'Dojo Master Emblem' },
    ],
    openingComms: {
      speaker: 'Dojo Instructor Mira',
      text: 'Welcome to the Umbral Dojo! Move [WASD], hook towers with [Q]/[E], cling to the Gilded Monoliths to Wall-Stand & [Space] Wall-Kick, test Spell-Cuts [1/2/3], and sever the Fake Constructs!',
    },
    midComms: {
      speaker: 'Dojo Instructor Mira',
      text: 'Sharp cut! Try pressing [Tab] to lock a Construct, flank behind its glowing nape halo, and strike when the Gold Ring closes — or trigger Colossus Form [G]!',
    },
    victoryComms: {
      speaker: 'Dojo Instructor Mira',
      text: 'All Dojo Drills mastered! Step through the Portal or select Act I · Veilridge Sky-Sanctuary to begin your vengeance.',
    },
  },
  {
    id: 'veilridge_academy',
    index: 1,
    era: 'Act I · Conscription',
    title: 'Veilridge Sky-Sanctuary',
    location: 'Sakura Terrace & Astral Orrery',
    briefing:
      'After the Hollowborn burned Oakhaven and took your family, Warden Vael dragged you to Veilridge Sky-Sanctuary. Master the Umbral Rig among the sakura groves and Astral Orrery, collect Forbidden Relics, and shatter the iron constructs.',
    objectiveLabel: 'Shatter Training Constructs',
    skyPreset: 'academy_dawn',
    meritReward: 220,
    parTimeSeconds: 75,
    titans: [
      { archetype: 'iron_construct', x: 0, z: -26, height: 8.5, patrolRadius: 6 },
      { archetype: 'iron_construct', x: -24, z: -38, height: 9.0, patrolRadius: 8 },
      { archetype: 'iron_construct', x: 24, z: -38, height: 9.0, patrolRadius: 8 },
      { archetype: 'iron_construct', x: -20, z: -66, height: 10.5, patrolRadius: 10 },
      { archetype: 'iron_construct', x: 20, z: -66, height: 10.5, patrolRadius: 10 },
    ],
    relics: [
      { x: -24, y: 18.5, z: 10, loreTitle: 'Oakhaven Locket' },
      { x: 32, y: 22.5, z: -16, loreTitle: 'Umbral Blueprint I' },
      { x: 0, y: 25.5, z: -52, loreTitle: 'Astral Orrery Seal' },
    ],
    openingComms: {
      speaker: 'Warden Vael',
      text: 'Your family died weak in Oakhaven. Press Tab to tether-sling, flank with A/D, and strike in the Gold Ring — or press 2/3 once you master Spell-Cuts!',
    },
    midComms: {
      speaker: 'Scholar Mira',
      text: 'Psst — check the high towers for glowing Relics! They charge the forbidden Colossus Core hidden inside your rig.',
    },
    victoryComms: {
      speaker: 'Warden Vael',
      text: 'Hmph. You survived initiation. Leave the courtyard if you dare — the outer Ashfall Market is crawling with real Hollowborn.',
    },
  },
  {
    id: 'ashfall_district',
    index: 2,
    era: 'Act II · First Blood',
    title: 'Ashfall Lantern Town',
    location: 'Moonlight Canal & Crimson Pagoda',
    briefing:
      'Slip beyond the Sanctuary into the twilight Ashfall Lantern Canals. Swing across vermilion Torii bridges and glowing shoji rooftops, hunt Hollow Stalkers & Cinder Brutes, and charge your Colossus Awakening [G]!',
    objectiveLabel: 'Hunt Hollowborn',
    skyPreset: 'ashfall_dusk',
    meritReward: 340,
    parTimeSeconds: 110,
    titans: [
      { archetype: 'hollow_stalker', x: -16, z: -32, height: 8.8, patrolRadius: 18 },
      { archetype: 'hollow_stalker', x: 18, z: -36, height: 9.2, patrolRadius: 18 },
      { archetype: 'cinder_brute', x: 0, z: -52, height: 13.0, patrolRadius: 14 },
      { archetype: 'hollow_stalker', x: -32, z: -52, height: 9.6, patrolRadius: 20 },
      { archetype: 'cinder_brute', x: 30, z: -52, height: 13.5, patrolRadius: 16 },
    ],
    relics: [
      { x: -20, y: 17.5, z: -6, loreTitle: 'Lantern-Blade Fragment' },
      { x: 0, y: 31.5, z: -68, loreTitle: 'Crimson Pagoda Rune' },
      { x: 42, y: 18.2, z: -52, loreTitle: 'Vael’s Sealed Orders' },
    ],
    openingComms: {
      speaker: 'Scholar Mira',
      text: 'You left the Academy gates! Watch the rooftops for Relics — once your Colossus Gauge hits 100%, press G to unleash the Ashen Colossus!',
    },
    midComms: {
      speaker: 'Scholar Mira',
      text: 'They are retreating toward the clock spire! Use Ash Blink [2] to snap behind Brutes or Crimson Arc [3] to cleave through!',
    },
    victoryComms: {
      speaker: 'Scholar Mira',
      text: 'The district is yours — and Warden Vael knows you found the truth about Oakhaven. The Masters are coming for you.',
    },
  },
  {
    id: 'masters_spire',
    index: 3,
    era: 'Act III · Rebellion',
    title: 'Blackwood Sky-Canopy',
    location: 'Floating Rune-Islands & World-Trees',
    briefing:
      'You have surpassed Veilridge’s cruel doctrine. Arch-Blader Kaelen and Warden Vael wait among the 65m World-Trees, treehouse decks, and levitating jade rune-islands. Surpass your Masters and claim the Sovereign power!',
    objectiveLabel: 'Defeat the Academy Masters',
    skyPreset: 'blackwood_mist',
    meritReward: 520,
    parTimeSeconds: 130,
    titans: [
      { archetype: 'rift_reaver', x: -20, z: -36, height: 13.8, patrolRadius: 24 },
      { archetype: 'academy_master', x: 22, z: -38, height: 13.5, patrolRadius: 22, name: 'ARCH-BLADER KAELEN' },
      { archetype: 'rift_reaver', x: -26, z: -62, height: 14.2, patrolRadius: 24 },
      { archetype: 'academy_master', x: 0, z: -64, height: 15.5, patrolRadius: 20, name: 'WARDEN VAEL' },
    ],
    relics: [
      { x: 0, y: 19.5, z: -24, loreTitle: 'Jade Sky-Island Crest' },
      { x: 24, y: 25.5, z: 0, loreTitle: 'Sovereign Heart Shard' },
      { x: 0, y: 34.5, z: -56, loreTitle: 'Crown of Oakhaven' },
    ],
    openingComms: {
      speaker: 'Warden Vael',
      text: 'A stray dog biting the hand that forged it? Come then — show me if your Spell-Cuts can pierce an Academy Master!',
    },
    midComms: {
      speaker: 'Kael',
      text: 'You took my family and locked us in cages. Now I am the monster you feared — press G when charged to crush them as a Colossus!',
    },
    victoryComms: {
      speaker: 'Scholar Mira',
      text: 'The Masters have fallen! Veilridge and the entire frontier are now open to your Freeroam rule.',
    },
  },
  {
    id: 'veilridge_freeroam',
    index: 4,
    era: 'Open Sandbox · Freeroam',
    title: 'Sunspire Windmill Freeroam',
    location: 'Sky-Windmills & Grand Aqueducts',
    briefing:
      'Total golden-hour freedom: swing between giant spinning Ghibli Sky-Windmills, race atop sunlit stone aqueducts, collect 6 Forbidden Relics, farm Hunter Killstreaks, and transform into a 14m Colossus [G] anytime!',
    objectiveLabel: 'Freeroam · Hunt & Explore',
    skyPreset: 'eclipse_citadel',
    meritReward: 680,
    parTimeSeconds: 180,
    isFreeroam: true,
    titans: [
      { archetype: 'hollow_stalker', x: -24, z: -28, height: 9.2, patrolRadius: 22 },
      { archetype: 'rift_reaver', x: 24, z: -32, height: 13.5, patrolRadius: 26 },
      { archetype: 'academy_master', x: -30, z: -56, height: 14.0, patrolRadius: 22, name: 'ROGUE MASTER VEX' },
      { archetype: 'abyssal_sovereign', x: 0, z: -58, height: 18.0, patrolRadius: 22, name: 'ABYSSAL SOVEREIGN' },
      { archetype: 'cinder_brute', x: 30, z: -54, height: 13.2, patrolRadius: 18 },
    ],
    relics: [
      { x: -22, y: 14.5, z: 16, loreTitle: 'Windmill Gate Sigil' },
      { x: 22, y: 15.5, z: 16, loreTitle: 'Hunter’s Ledger' },
      { x: -34, y: 27.5, z: -14, loreTitle: 'West Windmill Crest' },
      { x: 34, y: 28.5, z: -14, loreTitle: 'East Windmill Core' },
      { x: 0, y: 31.0, z: -72, loreTitle: 'Sunspire Apex Relic' },
      { x: 0, y: 16.0, z: 56, loreTitle: 'Oakhaven Memory' },
    ],
    openingComms: {
      speaker: 'Freeroam Active',
      text: 'Colossus Core is CHARGED! Press G to become a 14m Ashen Colossus, 1/2/3 for Spell-Cuts, explore rooftops for 6 Relics, and hunt Masters endlessly!',
    },
    midComms: {
      speaker: 'Scholar Mira',
      text: 'New Hollowborn & Rival Masters are entering the district! Chain kills to climb to Ashen Sovereign rank!',
    },
    victoryComms: {
      speaker: 'Kael',
      text: 'The Sovereign falls — and the frontier bows to the Ashen Vow.',
    },
  },
];

export function getChapterById(id: ChapterId): ChapterConfig {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}

export function getDefaultSaveData(): SaveData {
  return {
    highestUnlockedChapter: 4, // All 5 places (Dojo + Acts I-III + Freeroam) accessible immediately!
    merit: 200,
    hunterXp: 0,
    mastersSlain: 0,
    relicsCollected: 0,
    unlockedSpells: ['rift_spiral', 'ash_blink'],
    upgrades: {
      gasCapacity: 0,
      winchTorque: 0,
      bladeSteel: 0,
      thrusterOutput: 0,
    },
    controls: { ...DEFAULT_CONTROL_SETTINGS },
    bestScores: {},
    completedChapters: [],
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return getDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = getDefaultSaveData();
    const rawSens = Number(parsed.controls?.sensitivity ?? DEFAULT_CONTROL_SETTINGS.sensitivity);
    const sensitivity = Number.isFinite(rawSens)
      ? Math.max(0.25, Math.min(2.5, Math.round(rawSens * 20) / 20))
      : DEFAULT_CONTROL_SETTINGS.sensitivity;

    const validSpells: SpellCutId[] = Array.isArray(parsed.unlockedSpells)
      ? parsed.unlockedSpells.filter(
          (s): s is SpellCutId =>
            s === 'rift_spiral' || s === 'ash_blink' || s === 'crimson_arc',
        )
      : def.unlockedSpells;
    if (!validSpells.includes('rift_spiral')) validSpells.unshift('rift_spiral');

    return {
      highestUnlockedChapter: Math.max(
        4,
        Math.min(CHAPTERS.length - 1, Number(parsed.highestUnlockedChapter ?? 4)),
      ),
      merit: Math.max(0, Number(parsed.merit ?? def.merit)),
      hunterXp: Math.max(0, Number(parsed.hunterXp ?? 0)),
      mastersSlain: Math.max(0, Number(parsed.mastersSlain ?? 0)),
      relicsCollected: Math.max(0, Number(parsed.relicsCollected ?? 0)),
      unlockedSpells: validSpells,
      upgrades: {
        gasCapacity: clampUpgrade(parsed.upgrades?.gasCapacity),
        winchTorque: clampUpgrade(parsed.upgrades?.winchTorque),
        bladeSteel: clampUpgrade(parsed.upgrades?.bladeSteel),
        thrusterOutput: clampUpgrade(parsed.upgrades?.thrusterOutput),
      },
      controls: {
        sensitivity,
        invertX: Boolean(parsed.controls?.invertX ?? DEFAULT_CONTROL_SETTINGS.invertX),
        invertY: Boolean(parsed.controls?.invertY ?? DEFAULT_CONTROL_SETTINGS.invertY),
      },
      bestScores: parsed.bestScores ?? {},
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
    };
  } catch {
    return getDefaultSaveData();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

function clampUpgrade(val: unknown): number {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(n)));
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const spec = UPGRADE_SPECS.find((s) => s.key === key);
  if (!spec) return 9999;
  return spec.baseCost + currentLevel * spec.costStep;
}

export function purchaseUpgradeInSave(save: SaveData, key: UpgradeKey): SaveData | null {
  const current = save.upgrades[key];
  if (current >= MAX_UPGRADE_LEVEL) return null;
  const cost = getUpgradeCost(key, current);
  if (save.merit < cost) return null;
  const nextUpgrades: UpgradeLevels = {
    ...save.upgrades,
    [key]: current + 1,
  };
  return {
    ...save,
    merit: save.merit - cost,
    upgrades: nextUpgrades,
  };
}

export function unlockSpellInSave(save: SaveData, spellId: SpellCutId): SaveData | null {
  if (save.unlockedSpells.includes(spellId)) return null;
  const spec = SPELL_CUT_CATALOG.find((s) => s.id === spellId);
  if (!spec || save.merit < spec.cost) return null;
  return {
    ...save,
    merit: save.merit - spec.cost,
    unlockedSpells: [...save.unlockedSpells, spellId],
  };
}
