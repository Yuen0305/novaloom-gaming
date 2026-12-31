import type {
  BossId,
  EnemyEntity,
  FlameTrap,
  HazardPit,
  PlayerSaveData,
  PortalZone,
  PressurePlate,
  PropObject,
  PushBlock,
  StoryProgress,
  WaterSwitch,
  ZoneId,
} from './types';
import {
  CAMP_SIDE_QUESTS,
  ensureStoryProgress,
  getActiveCampStage,
  getActiveStoryNodesForZone,
  getCampStageProgress,
  getCurrentStoryStage,
  getObjectiveProgress,
  getSideQuestProgress,
  getStoryBossLockReason,
  isRegionBorderUnlocked,
  SIDE_QUESTS,
  STORY_NODES,
  STORY_TRIAL_LAYOUT,
} from './storyQuests';

export interface SentinelZoneConfig {
  majorKind: EnemyEntity['kind'];
  minorKind: EnemyEntity['kind'];
  spawnPool: Array<{ x: number; y: number }>;
}

export interface MidEliteZoneConfig {
  kinds: Array<'whirlwind_elite' | 'earth_golem_elite'>;
  count: number;
}

export interface WildDragonZoneConfig {
  dragons: Array<
    | 'dragon_wild_1'
    | 'dragon_wild_2'
    | 'dragon_wild_3'
    | 'dragon_wild_4'
    | 'dragon_wild_5'
    | 'dragon_wild_6'
  >;
  spawnPool: Array<{ x: number; y: number }>;
}

export interface MapLandmark {
  id: string;
  name: string;
  nameZh: string;
  shortZh: string;
  x: number;
  y: number;
  kind?: 'camp' | 'throne' | 'bridge' | 'gate' | 'boss' | 'region';
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  nameZh: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  isRegionOverworld?: boolean;
  regionIndex?: 1 | 2 | 3 | 4;
  safeCamp?: { x: number; y: number };
  mobStatMult?: number;
  sentinelConfig?: SentinelZoneConfig;
  midEliteConfig?: MidEliteZoneConfig;
  wildDragonConfig?: WildDragonZoneConfig;
  landmarks?: MapLandmark[];
  bossId?: BossId;
  bossSpawn?: { x: number; y: number };
  theme: 'meadow' | 'nest' | 'cherry' | 'earth' | 'water' | 'fire';
  walls: Array<{ x: number; y: number; w: number; h: number }>;
  pits: HazardPit[];
  portals: PortalZone[];
  props: PropObject[];
  pushBlocks?: PushBlock[];
  pressurePlates?: PressurePlate[];
  waterSwitches?: WaterSwitch[];
  flameTraps?: FlameTrap[];
  enemySpawns: Array<{
    kind:
      | 'slime'
      | 'boar'
      | 'whirlwind_elite'
      | 'earth_golem_elite'
      | 'water_spirit'
      | 'fire_imp'
      | 'dragon_wild_1'
      | 'dragon_wild_2'
      | 'dragon_wild_3'
      | 'dragon_wild_4'
      | 'dragon_wild_5'
      | 'dragon_wild_6'
      | 'dragon_fire_guard'
      | 'dragon_thunder_guard'
      | 'mist_jackal'
      | 'mist_scorpion'
      | 'mist_reaper';
    x: number;
    y: number;
  }>;
}

/**
 * Worldview: EXACTLY 6 Surviving Dragons scattered randomly across later Main Story Maps 2-4 (2 per map, largest Apex Field Elites!)
 * PLUS 1 Three-Headed Six-Winged Six-Armed Dragon King hidden in the anonymous NW secret corner of Map 2 (revealed after defeating Blood Lord!).
 */
export interface WorldDragonEntry {
  id:
    | 'dragon_wild_1'
    | 'dragon_wild_2'
    | 'dragon_wild_3'
    | 'dragon_wild_4'
    | 'dragon_wild_5'
    | 'dragon_wild_6'
    | 'dragon_king';
  nameZh: string;
  name: string;
  zone: ZoneId;
  zoneZh: string;
  element: 'fire' | 'thunder' | 'dual';
  level: number;
  roleZh: string;
}

export const WORLD_SIX_DRAGONS: readonly WorldDragonEntry[] = [
  {
    id: 'dragon_wild_1',
    nameZh: '🔥 殘存赤炎龍・伊格尼斯',
    name: 'Ignis, Surviving Fire Drake',
    zone: 'map_blossom',
    zoneZh: '第二地圖・落櫻古林（隨機棲息）',
    element: 'fire',
    level: 22,
    roleZh: '世間六龍 (1/6) · 建議 Lv.20+ 挑戰 · 噴火＋龍爪擊 · 掉各職龍甲',
  },
  {
    id: 'dragon_wild_2',
    nameZh: '⚡ 殘存月雷龍・雷鳴翼',
    name: 'Voltair, Surviving Thunder Drake',
    zone: 'map_blossom',
    zoneZh: '第二地圖・落櫻古林（隨機棲息）',
    element: 'thunder',
    level: 23,
    roleZh: '世間六龍 (2/6) · 建議 Lv.20+ 挑戰 · 落雷＋龍爪擊 · 掉龍鱗戰靴',
  },
  {
    id: 'dragon_wild_3',
    nameZh: '🔥 殘存沙骸火龍・赤骨翼',
    name: 'Cinderbone, Surviving Sand Drake',
    zone: 'map_sunscar',
    zoneZh: '第三地圖・荒沙遺跡（隨機棲息）',
    element: 'fire',
    level: 25,
    roleZh: '世間六龍 (3/6) · 建議 Lv.20+ 挑戰 · 噴火＋龍爪擊 · 掉各職龍甲',
  },
  {
    id: 'dragon_wild_4',
    nameZh: '⚡ 殘存荒沙雷龍・金電翼',
    name: 'Aurevolt, Desert Thunder Drake',
    zone: 'map_sunscar',
    zoneZh: '第三地圖・荒沙遺跡（隨機棲息）',
    element: 'thunder',
    level: 26,
    roleZh: '世間六龍 (4/6) · 建議 Lv.20+ 挑戰 · 落雷＋龍爪擊 · 掉龍鱗戰靴',
  },
  {
    id: 'dragon_wild_5',
    nameZh: '🔥 殘存煉獄紅蓮火龍',
    name: 'Pyroclast, Caldera Fire Drake',
    zone: 'map_caldera',
    zoneZh: '第四地圖・焦土煉獄（隨機棲息）',
    element: 'fire',
    level: 28,
    roleZh: '世間六龍 (5/6) · 建議 Lv.20+ 挑戰 · 噴火＋龍爪擊 · 掉各職龍甲',
  },
  {
    id: 'dragon_wild_6',
    nameZh: '⚡ 殘存蒼穹古雷龍',
    name: 'Tempestus, Caldera Thunder Drake',
    zone: 'map_caldera',
    zoneZh: '第四地圖・焦土煉獄（隨機棲息）',
    element: 'thunder',
    level: 28,
    roleZh: '世間六龍 (6/6) · 建議 Lv.20+ 挑戰 · 落雷＋龍爪擊 · 掉龍鱗戰靴',
  },
  {
    id: 'dragon_king',
    nameZh: '👑 蒼穹滅世古龍皇・德拉貢',
    name: 'Drakon, Sovereign of Ash & Thunder',
    zone: 'dragon_throne',
    zoneZh: '特殊區域・先破龍族聖道雙龍 ➜ 傳送門進入古龍皇王座',
    element: 'dual',
    level: 30,
    roleZh: '古龍皇 Boss · 飛空紅圈墜擊＋雷電矛＋全職傳說龍武',
  },
] as const;

export const ASHWOOD_CAMP = { x: 2800, y: 2240 } as const;
export const ASHWOOD_COOP_RIFT = { x: 3060, y: 2140 } as const;
export const EARTH_GATE_X = 2040;
export const EARTH_GATE_GAP_Y1 = 610;
export const EARTH_GATE_GAP_Y2 = 890;

/** Strict Independent Map & Main Story Boss Order (with Cross-Map Story Border Passes!). */
export function getBossZoneLockReason(
  zone: ZoneId,
  defeatedBosses: string[],
  lang: 'zh' | 'en',
  storyProgress?: StoryProgress
): string | null {
  if (zone === 'map_blossom' && !isRegionBorderUnlocked('map_blossom', defeatedBosses, storyProgress)) {
    return lang === 'zh'
      ? '🔒 邊界封印！請先完成第一章 (1/4) 主線或擊敗【巨雞王】'
      : '🔒 Border Sealed! Finish Ch.1-1 or defeat Boss #1 first!';
  }
  if (zone === 'map_sunscar' && !isRegionBorderUnlocked('map_sunscar', defeatedBosses, storyProgress)) {
    return lang === 'zh'
      ? '🔒 邊界封印！請先推進第二章主線或擊敗【古樹王】'
      : '🔒 Border Sealed! Advance Ch.2 Story or defeat Boss #2 first!';
  }
  if (zone === 'map_caldera' && !isRegionBorderUnlocked('map_caldera', defeatedBosses, storyProgress)) {
    return lang === 'zh'
      ? '🔒 邊界封印！請先推進第三章主線或擊敗【巨角甲蟲王】'
      : '🔒 Border Sealed! Advance Ch.3 Story or defeat Boss #3 first!';
  }

  if (zone === 'elder_forest' && !defeatedBosses.includes('chicken_king')) {
    return lang === 'zh'
      ? '🔒 封印未解！請先擊敗第 1 關【巨雞王】'
      : '🔒 Sealed! Defeat Boss #1 (The Big Cock) first!';
  }
  if (zone === 'temple_earth' && !defeatedBosses.includes('tree_king')) {
    return lang === 'zh'
      ? '🔒 封印未解！請先擊敗第 2 關【古樹王】'
      : '🔒 Sealed! Defeat Boss #2 (Grandfather Gnarl) first!';
  }
  if (zone === 'temple_fire' && !defeatedBosses.includes('beetle_king')) {
    return lang === 'zh'
      ? '🔒 封印未解！請先擊敗第 3 關【巨角甲蟲王】'
      : '🔒 Sealed! Defeat Boss #3 (Goliathorn) first!';
  }

  return getStoryBossLockReason(zone, defeatedBosses, lang, storyProgress);
}

export function getSubRegionName(zoneId: ZoneId, x: number, y: number, lang: 'zh' | 'en'): string {
  const z = ZONES[zoneId];
  if (!z) return '';
  if (z.landmarks && z.landmarks.length > 0) {
    let best = z.landmarks[0];
    let bestD = Infinity;
    for (const lm of z.landmarks) {
      const d = Math.hypot(x - lm.x, y - lm.y);
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    const prefix = z.regionIndex ? (lang === 'zh' ? `地圖 ${['①', '②', '③', '④'][z.regionIndex - 1]}・` : `Map ${z.regionIndex} · `) : '';
    return prefix + (lang === 'zh' ? best.nameZh : best.name);
  }
  return lang === 'zh' ? z.nameZh : z.name;
}

export function getAshwoodSubRegion(x: number, y: number, lang: 'zh' | 'en'): string {
  return getSubRegionName('ashwood', x, y, lang);
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  // ==================== MAP 1: DOUBLED INDEPENDENT STARTER REGION (ASHWOOD FRONTIER · 5600x4200) ====================
  ashwood: {
    id: 'ashwood',
    name: 'Map 1: Ashwood Frontier',
    nameZh: '第一地圖：灰木新手原野',
    width: 5600,
    height: 4200,
    spawnX: 2760,
    spawnY: 2350,
    isRegionOverworld: true,
    regionIndex: 1,
    safeCamp: { x: ASHWOOD_CAMP.x, y: ASHWOOD_CAMP.y },
    mobStatMult: 1.0,
    midEliteConfig: { kinds: ['whirlwind_elite'], count: 10 },
    landmarks: [
      { id: 'm1_boss', name: 'Great Nest Gate', nameZh: '巨雞巢穴門', shortZh: '巢穴門', x: 2800, y: 360, kind: 'boss' },
      { id: 'm1_throne', name: 'Northern Ruined Throne', nameZh: '北境殘破王座', shortZh: '殘破王座', x: 2480, y: 1245, kind: 'throne' },
      { id: 'm1_camp', name: 'Ashwood Camp', nameZh: '灰木營地', shortZh: '灰木營地', x: 2800, y: 2240, kind: 'camp' },
      { id: 'm1_westwood', name: 'Westwood Ruins', nameZh: '西林荒原', shortZh: '西林', x: 1020, y: 1180, kind: 'region' },
      { id: 'm1_bridge', name: 'Emerald Timber Bridge', nameZh: '翠溪木橋', shortZh: '翠溪木橋', x: 1555, y: 3010, kind: 'bridge' },
      { id: 'm1_lake', name: 'Emerald Lake Glade', nameZh: '翡翠湖畔', shortZh: '翡翠湖', x: 860, y: 3320, kind: 'region' },
      { id: 'm1_south', name: 'Runestone Flower Glade', nameZh: '南境荒林', shortZh: '南花海', x: 2950, y: 3680, kind: 'region' },
      { id: 'm1_withered', name: 'Parched Withered Steppe', nameZh: '枯寒荒原', shortZh: '枯寒荒原', x: 4460, y: 1320, kind: 'region' },
      { id: 'm1_evergaol', name: 'Frostblade Evergaol', nameZh: '霜刃封印監牢', shortZh: '霜刃監牢', x: 4680, y: 1180, kind: 'boss' },
      { id: 'm1_water', name: 'Sunken Water Temple Gate', nameZh: '水之神殿入口', shortZh: '水之神殿', x: 720, y: 3360, kind: 'boss' },
      { id: 'm1_east', name: 'Eastern Border Gate', nameZh: '東境石門', shortZh: '東石門', x: 5140, y: 2240, kind: 'gate' },
    ],
    sentinelConfig: {
      majorKind: 'sentinel_major_1',
      minorKind: 'sentinel_minor_1',
      spawnPool: [
        { x: 1120, y: 980 },
        { x: 4460, y: 960 },
        { x: 4520, y: 3260 },
        { x: 960, y: 3280 },
        { x: 3760, y: 1240 },
        { x: 1840, y: 3480 },
        { x: 1260, y: 1920 },
        { x: 4240, y: 1840 },
        { x: 3560, y: 3440 },
        { x: 1940, y: 820 },
      ],
    },
    theme: 'meadow',
    walls: [],
    pits: [
      // Southwest Emerald River with TWO balanced walkable bridges (y=2480..2640 & y=2900..3120) so Melee never detours far!
      { x: 1480, y: 2180, w: 150, h: 300, kind: 'water' },
      { x: 1480, y: 2640, w: 150, h: 260, kind: 'water' },
      { x: 1480, y: 3120, w: 150, h: 860, kind: 'water' },
    ],
    portals: [
      {
        id: 'to_nest',
        x: 2800,
        y: 260,
        radius: 76,
        targetZone: 'great_nest',
        targetX: 1100,
        targetY: 1620,
        label: 'Boss 1: Great Nest (Rec Lv.10)',
        labelZh: '第 1 關 Boss：巨雞巢穴（建議 10 級）',
      },
      {
        id: 'to_evergaol_frost',
        x: 4680,
        y: 1220,
        radius: 70,
        targetZone: 'evergaol_frost',
        targetX: 800,
        targetY: 1320,
        label: 'Evergaol I: Frostblade Varg (Rec Lv.14)',
        labelZh: '隱藏封印監牢 ①：霜刃騎士（建議 14 級）',
      },
      {
        id: 'to_ruins_griffin',
        x: 820,
        y: 780,
        radius: 72,
        targetZone: 'ruins_griffin',
        targetX: 850,
        targetY: 1360,
        label: 'Storm Castle Ruins: Storm Griffin (Rec Lv.12)',
        labelZh: '⛈️ 新代表關卡：風暴古堡・雷羽獅鷲王（建議 12 級）',
      },
      {
        id: 'to_water_temple',
        x: 720,
        y: 3360,
        radius: 72,
        targetZone: 'temple_water',
        targetX: 180,
        targetY: 630,
        label: 'Hidden Temple: Water Serpent (Rec Lv.18)',
        labelZh: '隱藏神殿：水之神殿海龍王（建議 18 級）',
      },
      {
        id: 'border_1_to_2',
        x: 5420,
        y: 2240,
        radius: 78,
        targetZone: 'map_blossom',
        targetX: 340,
        targetY: 2100,
        label: 'Border Gate → Map 2: Blossom Highlands',
        labelZh: '邊界傳送門 ➜ 第二地圖：落櫻古林',
      },
    ],
    props: [
      // === CENTRAL ASHWOOD STARTER CAMP (2800, 2240) — Humble Site of Grace ===
      { id: 'camp_tent', kind: 'tent', x: 2675, y: 2175, radius: 52, solid: true },
      { id: 'camp_fire', kind: 'campfire', x: 2800, y: 2240, radius: 24, solid: true },
      { id: 'bounty_board', kind: 'bounty_board', x: 2920, y: 2180, radius: 34, solid: true },
      { id: 'npc_bramble', kind: 'npc_bramble', x: 2880, y: 2295, radius: 24, solid: true },
      { id: 'forge_anvil', kind: 'forge_anvil', x: 2660, y: 2310, radius: 26, solid: true },
      { id: 'ashwood_church', kind: 'saintess_church', x: 3180, y: 2050, radius: 62, solid: true },

      // === NORTHERN RUINED ROYAL DAIS (2480, 1260) — Fallen King Aldric's Shattered Throne! ===
      { id: 'throne_p1', kind: 'pillar_earth', x: 2360, y: 1180, radius: 30, solid: true },
      { id: 'throne_p2', kind: 'pillar_earth', x: 2600, y: 1180, radius: 30, solid: true },
      { id: 'throne_b1', kind: 'brazier', x: 2380, y: 1330, radius: 24, solid: true },
      { id: 'throne_b2', kind: 'brazier', x: 2580, y: 1330, radius: 24, solid: true },
      { id: 'npc_king', kind: 'npc_king', x: 2480, y: 1245, radius: 26, solid: true },

      // Inner meadow woods
      { id: 't1', kind: 'tree_pine', x: 2180, y: 1840, radius: 40, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 't2', kind: 'tree_autumn', x: 2140, y: 2560, radius: 42, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 't3', kind: 'tree_pine', x: 3420, y: 1840, radius: 40, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 't4', kind: 'tree_autumn', x: 3480, y: 2620, radius: 42, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 't5', kind: 'tree_pine', x: 2380, y: 2940, radius: 40, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 't6', kind: 'tree_autumn', x: 3260, y: 3060, radius: 42, solid: true, destructible: true, hp: 90, maxHp: 90 },
      { id: 'b1', kind: 'bush', x: 2480, y: 2520, radius: 22, destructible: true, hp: 30, maxHp: 30 },
      { id: 'b2', kind: 'bush', x: 3120, y: 2540, radius: 22, destructible: true, hp: 30, maxHp: 30 },

      // North Featherwood Highlands (Long scenic road to Boss 1!)
      { id: 'n1', kind: 'tree_pine', x: 2480, y: 1460, radius: 42, solid: true },
      { id: 'n2', kind: 'tree_autumn', x: 3120, y: 1440, radius: 42, solid: true },
      { id: 'n3', kind: 'tree_pine', x: 2440, y: 980, radius: 44, solid: true },
      { id: 'n4', kind: 'tree_autumn', x: 3160, y: 960, radius: 44, solid: true },
      { id: 'n5', kind: 'tree_pine', x: 2480, y: 540, radius: 42, solid: true },
      { id: 'n6', kind: 'tree_autumn', x: 3120, y: 540, radius: 42, solid: true },
      { id: 'n7', kind: 'tree_pine', x: 1520, y: 680, radius: 44, solid: true },
      { id: 'n8', kind: 'tree_autumn', x: 4080, y: 680, radius: 44, solid: true },
      { id: 'n9', kind: 'tree_pine', x: 840, y: 1320, radius: 44, solid: true },
      { id: 'n10', kind: 'tree_autumn', x: 4720, y: 1320, radius: 44, solid: true },
      { id: 'n11', kind: 'tree_pine', x: 1840, y: 1360, radius: 42, solid: true },
      { id: 'n12', kind: 'tree_autumn', x: 3820, y: 1380, radius: 42, solid: true },

      // East Parched Withered Steppe (zero water -> dead twisted trees & cracked dry boulders!)
      { id: 'eb1', kind: 'tree_dead', x: 3960, y: 1920, radius: 34, solid: true },
      { id: 'eb2', kind: 'tree_dead', x: 3980, y: 2560, radius: 34, solid: true },
      { id: 'eb3', kind: 'cracked_boulder', x: 4320, y: 1480, radius: 32, solid: true },
      { id: 'eb4', kind: 'tree_dead', x: 4580, y: 1940, radius: 34, solid: true },
      { id: 'eb5', kind: 'cracked_boulder', x: 4560, y: 2560, radius: 32, solid: true },
      { id: 'eb6', kind: 'tree_dead', x: 4860, y: 1240, radius: 34, solid: true },
      { id: 'eb7', kind: 'tree_dead', x: 4860, y: 3080, radius: 34, solid: true },
      { id: 'eb8', kind: 'cracked_boulder', x: 5060, y: 1960, radius: 32, solid: true },
      { id: 'eb9', kind: 'cracked_boulder', x: 5060, y: 2520, radius: 32, solid: true },

      // West Lush Emerald Waterside & South Runestone Wildflower Glade!
      { id: 'sw1', kind: 'tree_pine', x: 960, y: 2380, radius: 42, solid: true },
      { id: 'sw2', kind: 'tree_pine', x: 840, y: 3680, radius: 42, solid: true },
      { id: 'sw3', kind: 'pillar_water', x: 1680, y: 2840, radius: 28, solid: true },
      { id: 'sw4', kind: 'pillar_water', x: 1680, y: 3180, radius: 28, solid: true },
      { id: 'sw5', kind: 'mushroom', x: 920, y: 3020, radius: 26, solid: true },
      { id: 'sw5b', kind: 'mushroom', x: 1180, y: 3420, radius: 26, solid: true },
      { id: 'sw6', kind: 'runestone', x: 2660, y: 3560, radius: 28, solid: true },
      { id: 'sw7', kind: 'runestone', x: 3240, y: 3580, radius: 28, solid: true },
      { id: 'sw7b', kind: 'runestone', x: 2940, y: 3820, radius: 28, solid: true },
      { id: 'sw8', kind: 'tree_dead', x: 4680, y: 3520, radius: 34, solid: true },
    ],
    enemySpawns: [
      // Base normal mobs across Map 1 (Mid-tier Elites & 2 High-Tier Sentinels spawn dynamically!)
      { kind: 'slime', x: 2260, y: 2320 },
      { kind: 'slime', x: 3340, y: 2320 },
      { kind: 'slime', x: 2780, y: 2860 },
      { kind: 'slime', x: 2320, y: 1780 },
      { kind: 'slime', x: 3280, y: 1780 },
      { kind: 'slime', x: 2040, y: 2720 },
      { kind: 'boar', x: 2480, y: 3320 },
      { kind: 'boar', x: 3280, y: 3340 },
      { kind: 'boar', x: 2640, y: 1460 },
      { kind: 'boar', x: 2980, y: 1320 },
      { kind: 'boar', x: 2660, y: 880 },
      { kind: 'boar', x: 1860, y: 1080 },
      { kind: 'boar', x: 3780, y: 1060 },
      { kind: 'slime', x: 1120, y: 1760 },
      { kind: 'boar', x: 1140, y: 2780 },
      { kind: 'water_spirit', x: 960, y: 3040 },
      { kind: 'water_spirit', x: 1160, y: 3560 },
      { kind: 'boar', x: 2140, y: 3720 },
      { kind: 'boar', x: 3120, y: 3760 },
      { kind: 'boar', x: 3860, y: 2220 },
      { kind: 'boar', x: 4860, y: 2220 },
      { kind: 'boar', x: 4460, y: 1580 },
      { kind: 'boar', x: 4520, y: 2880 },
    ],
  },

  // ==================== MAP 2: DOUBLED BLOSSOM HIGHLANDS OVERWORLD (5600x4200) ====================
  map_blossom: {
    id: 'map_blossom',
    name: 'Map 2: Blossom Highlands',
    nameZh: '第二地圖：落櫻古林原野',
    width: 5600,
    height: 4200,
    spawnX: 460,
    spawnY: 2100,
    isRegionOverworld: true,
    regionIndex: 2,
    safeCamp: { x: 620, y: 2100 },
    mobStatMult: 1.65,
    midEliteConfig: { kinds: ['whirlwind_elite'], count: 10 },
    wildDragonConfig: {
      dragons: ['dragon_wild_1', 'dragon_wild_2'],
      spawnPool: [
        { x: 4560, y: 980 },
        { x: 2240, y: 3480 },
        { x: 1620, y: 880 },
        { x: 4480, y: 2860 },
        { x: 3180, y: 3340 },
      ],
    },
    landmarks: [
      { id: 'm2_boss', name: 'Sacred Torii Shrine', nameZh: '古櫻聖殿門', shortZh: '鳥居聖殿', x: 2920, y: 360, kind: 'boss' },
      { id: 'm2_camp', name: 'Bamboo Sakura Outpost', nameZh: '櫻岸哨所', shortZh: '竹林哨所', x: 760, y: 2100, kind: 'camp' },
      { id: 'm2_luna', name: 'Moonlit Observatory', nameZh: '月影占星台', shortZh: '占星台', x: 2560, y: 1960, kind: 'throne' },
      { id: 'm2_bridge', name: 'Moonriver Bridge', nameZh: '月河天橋', shortZh: '月河天橋', x: 3755, y: 2100, kind: 'bridge' },
      { id: 'm2_south', name: 'Bioluminescent Mist Marsh', nameZh: '南岸櫻谷（螢光霧沼）', shortZh: '螢光霧沼', x: 2320, y: 3520, kind: 'region' },
      { id: 'm2_dusk', name: 'Dusk Crimson Plateau', nameZh: '落日枯櫻台', shortZh: '落日台', x: 4540, y: 1260, kind: 'region' },
      { id: 'm2_east', name: 'Sunscar Border Gate', nameZh: '荒沙邊界門', shortZh: '東邊界', x: 5140, y: 2100, kind: 'gate' },
    ],
    sentinelConfig: {
      majorKind: 'sentinel_major_2',
      minorKind: 'sentinel_minor_2',
      spawnPool: [
        { x: 1960, y: 980 },
        { x: 3960, y: 980 },
        { x: 4360, y: 3220 },
        { x: 1880, y: 3280 },
        { x: 4680, y: 1760 },
        { x: 2680, y: 3420 },
        { x: 1620, y: 1640 },
        { x: 4520, y: 2680 },
      ],
    },
    theme: 'cherry',
    walls: [],
    pits: [
      // Moonlit river with TWO balanced walkable bridges (y=1120..1280 & y=1990..2210) for fair melee crossing!
      { x: 3680, y: 340, w: 150, h: 780, kind: 'water' },
      { x: 3680, y: 1280, w: 150, h: 710, kind: 'water' },
      { x: 3680, y: 2210, w: 150, h: 1680, kind: 'water' },
    ],
    portals: [
      {
        id: 'border_2_to_1',
        x: 140,
        y: 2100,
        radius: 76,
        targetZone: 'ashwood',
        targetX: 5240,
        targetY: 2240,
        label: 'Border Gate ← Map 1: Ashwood',
        labelZh: '邊界傳送門 ⇦ 返回第一地圖：灰木原野',
      },
      {
        id: 'to_elder_boss',
        x: 2920,
        y: 260,
        radius: 76,
        targetZone: 'elder_forest',
        targetX: 1200,
        targetY: 1620,
        label: 'Boss 2: Elder Tree Sanctum (Rec Lv.15)',
        labelZh: '第 2 關 Boss：古樹王聖殿（建議 15 級）',
      },
      {
        id: 'border_2_to_3',
        x: 5420,
        y: 2100,
        radius: 78,
        targetZone: 'map_sunscar',
        targetX: 340,
        targetY: 2100,
        label: 'Border Gate → Map 3: Sunscar Ruins',
        labelZh: '邊界傳送門 ➜ 第三地圖：荒沙遺跡',
      },
      {
        id: 'to_shrine_fox',
        x: 4640,
        y: 3320,
        radius: 72,
        targetZone: 'shrine_fox',
        targetX: 850,
        targetY: 960,
        label: 'Crimson Fox Shrine: Nine-Tail Fox (Rec Lv.17)',
        labelZh: '🦊 新代表關卡：紅月神社・九尾幻月狐（建議 17 級）',
      },
      {
        // SECRET ANONYMOUS HIDDEN CORNER in Map 2 (NW Sealed Hollow)!
        // Appears completely anonymous ("？？？") until Blood Lord (Stage 5) is defeated, then reveals "特殊區域：龍族末王"!
        id: 'to_dragon_sanctum',
        x: 340,
        y: 420,
        radius: 68,
        targetZone: 'dragon_sanctum',
        targetX: 1000,
        targetY: 1320,
        label: 'Special Area: Dragonbone Gauntlet -> Dragon King (Rec Lv.28+)',
        labelZh: '🐉 特殊區域：龍族聖道（先斬炎雷雙龍 ➜ 開啟古龍皇傳送門）',
        hiddenUntilBoss: 'blood_lord',
        anonymousLabel: '??? (Nameless Ancient Seal)',
        anonymousLabelZh: '？？？',
      },
    ],
    props: [
      // West Outpost Safe Campfire & Forge + Story NPCs (Sir Vane & Seeress Luna!)
      { id: 'm2_fire', kind: 'campfire', x: 620, y: 2100, radius: 24, solid: true },
      { id: 'm2_tent', kind: 'tent', x: 520, y: 1980, radius: 48, solid: true },
      { id: 'm2_auction_house', kind: 'auction_house', x: 785, y: 1965, radius: 54, solid: true },
      { id: 'm2_forge', kind: 'forge_anvil', x: 640, y: 2210, radius: 26, solid: true },
      { id: 'npc_vane', kind: 'npc_vane', x: 965, y: 2040, radius: 24, solid: true },
      { id: 'npc_luna', kind: 'npc_luna', x: 2560, y: 1960, radius: 24, solid: true },
      // West Jade Bamboo Groves around Sakura Outpost
      { id: 'm2_bam1', kind: 'bamboo_clump', x: 1120, y: 1620, radius: 28, solid: true },
      { id: 'm2_bam2', kind: 'bamboo_clump', x: 1180, y: 2560, radius: 28, solid: true },
      { id: 'm2_bam3', kind: 'bamboo_clump', x: 820, y: 1460, radius: 28, solid: true },
      { id: 'm2_bam4', kind: 'bamboo_clump', x: 1480, y: 1420, radius: 30, solid: true },
      { id: 'm2_bam5', kind: 'bamboo_clump', x: 1520, y: 2780, radius: 30, solid: true },
      // North Sacred Torii Shrine Avenue & Stone Lanterns!
      { id: 'm2_torii1', kind: 'torii_gate', x: 2920, y: 1140, radius: 24, solid: false },
      { id: 'm2_torii2', kind: 'torii_gate', x: 2920, y: 680, radius: 24, solid: false },
      { id: 'm2_lan1', kind: 'stone_lantern', x: 2740, y: 1140, radius: 20, solid: true },
      { id: 'm2_lan2', kind: 'stone_lantern', x: 3100, y: 1140, radius: 20, solid: true },
      { id: 'm2_lan3', kind: 'stone_lantern', x: 2740, y: 680, radius: 20, solid: true },
      { id: 'm2_lan4', kind: 'stone_lantern', x: 3100, y: 680, radius: 20, solid: true },
      { id: 'm2_c3', kind: 'tree_cherry', x: 2460, y: 840, radius: 48, solid: true },
      { id: 'm2_c4', kind: 'tree_cherry', x: 3360, y: 840, radius: 48, solid: true },
      // South Bioluminescent Mist Marsh (giant glowing mushrooms!)
      { id: 'm2_m1', kind: 'mushroom', x: 1920, y: 3180, radius: 28, solid: true },
      { id: 'm2_m2', kind: 'mushroom', x: 2460, y: 3420, radius: 28, solid: true },
      { id: 'm2_m3', kind: 'mushroom', x: 2980, y: 3360, radius: 28, solid: true },
      { id: 'm2_m4', kind: 'mushroom', x: 1480, y: 3480, radius: 28, solid: true },
      { id: 'm2_c6', kind: 'tree_cherry', x: 2120, y: 2980, radius: 48, solid: true },
      // East Dusk Crimson Plateau (dry winds from Sunscar Ruins!)
      { id: 'm2_c7', kind: 'tree_dead', x: 4380, y: 1420, radius: 34, solid: true },
      { id: 'm2_c8', kind: 'tree_dead', x: 4380, y: 2780, radius: 34, solid: true },
      { id: 'm2_c9', kind: 'cracked_boulder', x: 4860, y: 920, radius: 32, solid: true },
      { id: 'm2_c10', kind: 'cracked_boulder', x: 4860, y: 3320, radius: 32, solid: true },
      { id: 'm2_lan5', kind: 'stone_lantern', x: 4060, y: 1940, radius: 20, solid: true },
      { id: 'm2_lan6', kind: 'stone_lantern', x: 4060, y: 2260, radius: 20, solid: true },
      { id: 'm2_m5', kind: 'pillar_earth', x: 5120, y: 1860, radius: 34, solid: true },
      { id: 'm2_m6', kind: 'pillar_earth', x: 5120, y: 2340, radius: 34, solid: true },
      // Far Northwest Secluded Hidden Hollow (Concealing the Anonymous Secret Seal to Dragon Sanctum!)
      { id: 'm2_sec_t1', kind: 'tree_cherry', x: 580, y: 310, radius: 48, solid: true },
      { id: 'm2_sec_t2', kind: 'tree_cherry', x: 640, y: 520, radius: 48, solid: true },
      { id: 'm2_sec_t3', kind: 'tree_cherry', x: 460, y: 690, radius: 48, solid: true },
      { id: 'm2_sec_t4', kind: 'tree_cherry', x: 210, y: 660, radius: 48, solid: true },
      { id: 'm2_sec_r1', kind: 'runestone', x: 250, y: 340, radius: 24, solid: true },
      { id: 'm2_sec_r2', kind: 'runestone', x: 440, y: 340, radius: 24, solid: true },
      { id: 'm2_sec_b1', kind: 'giant_bones', x: 240, y: 510, radius: 30, solid: true },
    ],
    enemySpawns: [
      { kind: 'boar', x: 1780, y: 2100 },
      { kind: 'water_spirit', x: 1820, y: 1560 },
      { kind: 'water_spirit', x: 1860, y: 2680 },
      { kind: 'boar', x: 2920, y: 1420 },
      { kind: 'water_spirit', x: 3260, y: 2460 },
      { kind: 'boar', x: 1420, y: 3180 },
      { kind: 'water_spirit', x: 2140, y: 1040 },
      { kind: 'boar', x: 1280, y: 1120 },
      { kind: 'water_spirit', x: 3280, y: 1260 },
      { kind: 'water_spirit', x: 4220, y: 2100 },
      { kind: 'water_spirit', x: 4460, y: 1120 },
      { kind: 'boar', x: 4460, y: 3120 },
    ],
  },

  // ==================== MAP 3: DOUBLED SUNSCAR SANDSTONE RUINS (5600x4200) ====================
  map_sunscar: {
    id: 'map_sunscar',
    name: 'Map 3: Sunscar Sandstone Ruins',
    nameZh: '第三地圖：荒沙遺跡原野',
    width: 5600,
    height: 4200,
    spawnX: 460,
    spawnY: 2100,
    isRegionOverworld: true,
    regionIndex: 3,
    safeCamp: { x: 620, y: 2100 },
    mobStatMult: 2.45,
    midEliteConfig: { kinds: ['whirlwind_elite', 'earth_golem_elite'], count: 10 },
    wildDragonConfig: {
      dragons: ['dragon_wild_3', 'dragon_wild_4'],
      spawnPool: [
        { x: 1680, y: 3440 },
        { x: 4480, y: 3120 },
        { x: 1520, y: 980 },
        { x: 4060, y: 1560 },
        { x: 3220, y: 3480 },
      ],
    },
    landmarks: [
      { id: 'm3_boss', name: 'Golden Sun Temple Gate', nameZh: '大地神殿門', shortZh: '黃金神殿', x: 2920, y: 360, kind: 'boss' },
      { id: 'm3_camp', name: 'Ironclad Outpost', nameZh: '斷鐵營地', shortZh: '斷鐵營地', x: 760, y: 2100, kind: 'camp' },
      { id: 'm3_oasis', name: 'Emerald Sand Oasis', nameZh: '沙海綠洲', shortZh: '沙海綠洲', x: 4420, y: 1220, kind: 'region' },
      { id: 'm3_altar', name: 'Sandstorm Altar', nameZh: '沙暴古祭壇', shortZh: '古祭壇', x: 2860, y: 2060, kind: 'region' },
      { id: 'm3_south', name: 'Leviathan Bone Graveyard', nameZh: '白骨裂谷', shortZh: '白骨墓場', x: 2420, y: 3520, kind: 'region' },
      { id: 'm3_crypt', name: "Hero's Catacomb", nameZh: '英靈地下墓地', shortZh: '英靈墓地', x: 2480, y: 3740, kind: 'boss' },
      { id: 'm3_se', name: 'Scorched Crystal Dunes', nameZh: '雷擊琉璃丘', shortZh: '琉璃沙丘', x: 4480, y: 3220, kind: 'region' },
      { id: 'm3_east', name: 'Caldera Border Gate', nameZh: '焦土邊界門', shortZh: '東邊界', x: 5140, y: 2100, kind: 'gate' },
    ],
    sentinelConfig: {
      majorKind: 'sentinel_major_3',
      minorKind: 'sentinel_minor_3',
      spawnPool: [
        { x: 1860, y: 980 },
        { x: 4160, y: 980 },
        { x: 4280, y: 3220 },
        { x: 1880, y: 3280 },
        { x: 3180, y: 2860 },
        { x: 4760, y: 1620 },
        { x: 1460, y: 1640 },
        { x: 4620, y: 2880 },
      ],
    },
    theme: 'earth',
    walls: [],
    pits: [
      // Desert canyon chasms + NE Hidden Emerald Oasis Spring Pool!
      { x: 2180, y: 1320, w: 140, h: 420, kind: 'chasm' },
      { x: 3580, y: 2420, w: 140, h: 520, kind: 'chasm' },
      { x: 2420, y: 2940, w: 140, h: 420, kind: 'chasm' },
      { x: 4320, y: 1120, w: 220, h: 160, kind: 'water' },
    ],
    portals: [
      {
        id: 'border_3_to_2',
        x: 140,
        y: 2100,
        radius: 76,
        targetZone: 'map_blossom',
        targetX: 5240,
        targetY: 2100,
        label: 'Border Gate ← Map 2: Blossom Highlands',
        labelZh: '邊界傳送門 ⇦ 返回第二地圖：落櫻古林',
      },
      {
        id: 'to_earth_boss',
        x: 2920,
        y: 260,
        radius: 76,
        targetZone: 'temple_earth',
        targetX: 180,
        targetY: 750,
        label: 'Boss 3: Earth Temple (Rec Lv.20)',
        labelZh: '第 3 關 Boss：大地神殿（建議 20 級）',
      },
      {
        id: 'to_catacomb_crypt',
        x: 2480,
        y: 3740,
        radius: 72,
        targetZone: 'catacomb_crypt',
        targetX: 200,
        targetY: 750,
        label: "Hidden Dungeon: Hero's Catacomb (Rec Lv.22)",
        labelZh: '隱藏地下城：英靈地下墓地（建議 22 級）',
      },
      {
        id: 'to_pyramid_pharaoh',
        x: 4680,
        y: 960,
        radius: 74,
        targetZone: 'pyramid_pharaoh',
        targetX: 900,
        targetY: 1440,
        label: 'Golden Sun Pyramid: Sun Pharaoh (Rec Lv.23)',
        labelZh: '☀️ 新代表關卡：黃金金字塔・烈日法老王（建議 23 級）',
      },
      {
        id: 'to_mist_dunes',
        x: 5060,
        y: 3680,
        radius: 78,
        targetZone: 'map_mist_dunes',
        targetX: 280,
        targetY: 1600,
        label: 'Shrouded Extension: Endless Mist Dunes (Fog & Necromancer Knight)',
        labelZh: '🌫️ 隱藏延伸地圖：無盡沙霧迷域（全圖迷霧・死靈騎士王）',
      },
      {
        id: 'border_3_to_4',
        x: 5420,
        y: 2100,
        radius: 78,
        targetZone: 'map_caldera',
        targetX: 340,
        targetY: 2100,
        label: 'Border Gate → Map 4: Ashen Caldera',
        labelZh: '邊界傳送門 ➜ 第四地圖：焦土煉獄',
      },
    ],
    props: [
      // West Desert Waypoint Camp + Iron Veteran Bal!
      { id: 'm3_fire', kind: 'campfire', x: 620, y: 2100, radius: 24, solid: true },
      { id: 'm3_tent', kind: 'tent', x: 520, y: 1980, radius: 48, solid: true },
      { id: 'm3_forge', kind: 'forge_anvil', x: 640, y: 2210, radius: 26, solid: true },
      { id: 'npc_bal', kind: 'npc_bal', x: 960, y: 1960, radius: 24, solid: true },
      // North Sunken Golden Sun Temple Ruins
      { id: 'm3_p1', kind: 'pillar_earth', x: 1580, y: 1420, radius: 36, solid: true },
      { id: 'm3_p3', kind: 'scarab_statue', x: 2680, y: 540, radius: 34, solid: true },
      { id: 'm3_p4', kind: 'scarab_statue', x: 3160, y: 540, radius: 34, solid: true },
      { id: 'm3_p5', kind: 'pillar_earth', x: 2920, y: 1580, radius: 38, solid: true },
      { id: 'm3_p9', kind: 'scarab_statue', x: 1160, y: 860, radius: 34, solid: true },
      // NE Hidden Emerald Oasis (swaying palm trees!)
      { id: 'm3_palm1', kind: 'palm_tree', x: 4180, y: 1060, radius: 28, solid: true },
      { id: 'm3_palm2', kind: 'palm_tree', x: 4680, y: 1060, radius: 28, solid: true },
      { id: 'm3_palm3', kind: 'palm_tree', x: 4220, y: 1420, radius: 28, solid: true },
      { id: 'm3_palm4', kind: 'palm_tree', x: 4660, y: 1440, radius: 28, solid: true },
      // South Giant Leviathan Bone Graveyard!
      { id: 'm3_bone1', kind: 'giant_bones', x: 1620, y: 3180, radius: 34, solid: true },
      { id: 'm3_bone2', kind: 'giant_bones', x: 2220, y: 3560, radius: 34, solid: true },
      { id: 'm3_bone3', kind: 'giant_bones', x: 2920, y: 3260, radius: 34, solid: true },
      { id: 'm3_bone4', kind: 'giant_bones', x: 1220, y: 3420, radius: 34, solid: true },
      // SE Scorched Fulgerite Crystal Dunes!
      { id: 'm3_cry1', kind: 'crystal_spire', x: 4140, y: 2780, radius: 28, solid: true },
      { id: 'm3_cry2', kind: 'crystal_spire', x: 4680, y: 3160, radius: 28, solid: true },
      { id: 'm3_cry3', kind: 'crystal_spire', x: 4320, y: 3580, radius: 28, solid: true },
      { id: 'm3_b1', kind: 'brazier', x: 5120, y: 1860, radius: 28, solid: true },
      { id: 'm3_b2', kind: 'brazier', x: 5120, y: 2340, radius: 28, solid: true },
    ],
    enemySpawns: [
      { kind: 'boar', x: 1460, y: 2100 },
      { kind: 'boar', x: 2240, y: 2100 },
      { kind: 'boar', x: 1920, y: 2620 },
      { kind: 'boar', x: 2920, y: 1140 },
      { kind: 'boar', x: 3680, y: 1680 },
      { kind: 'boar', x: 1740, y: 1080 },
      { kind: 'boar', x: 2960, y: 3480 },
      { kind: 'boar', x: 4280, y: 2100 },
      { kind: 'boar', x: 4680, y: 1480 },
      { kind: 'boar', x: 4680, y: 2960 },
    ],
  },

  // ==================== EXTENSION MAP 3B: SHROUDED ENDLESS MIST DUNES (4400x3200 · FULL FOG + BLIND MINIMAP + NECROMANCER KNIGHT BOSS!) ====================
  map_mist_dunes: {
    id: 'map_mist_dunes',
    name: 'Extension: Shrouded Mist Dunes',
    nameZh: '延伸禁區：無盡沙霧迷域',
    width: 4400,
    height: 3200,
    spawnX: 280,
    spawnY: 1600,
    isRegionOverworld: true,
    mobStatMult: 3.1,
    theme: 'earth',
    walls: [],
    pits: [
      { x: 1460, y: 520, w: 120, h: 520, kind: 'chasm' },
      { x: 2420, y: 1960, w: 140, h: 560, kind: 'chasm' },
    ],
    portals: [
      {
        id: 'mist_back_to_sunscar',
        x: 150,
        y: 1600,
        radius: 78,
        targetZone: 'map_sunscar',
        targetX: 4880,
        targetY: 3620,
        label: 'Return ← Map 3: Sunscar Ruins',
        labelZh: '⇦ 走出迷霧：返回荒沙遺跡原野',
      },
      {
        id: 'mist_to_sanctum_necro',
        x: 3940,
        y: 1600,
        radius: 82,
        targetZone: 'sanctum_necro',
        targetX: 280,
        targetY: 750,
        label: '💀 Portal: Necromancer Knight Sanctum (Boss)',
        labelZh: '💀 死靈騎士陵殿傳送門（隱藏三模式 Boss！）',
      },
      {
        // Hidden Mirror Quicksand Portal inside the blind fog labyrinth: stepping over it suddenly drops the player into the Mimic Tear Mirror Duel!
        id: 'mist_trap_to_mimic',
        x: 2180,
        y: 1460,
        radius: 76,
        targetZone: 'sanctum_mimic',
        targetX: 850,
        targetY: 940,
        label: '🌀 ??? (Shifting Mirror Rift)',
        labelZh: '🌀 ？？？',
      },
    ],
    props: [
      // Ancient buried desert pillars & giant bones looming suddenly out of the thick mist!
      { id: 'md_p1', kind: 'pillar_earth', x: 760, y: 1380, radius: 34, solid: true },
      { id: 'md_p2', kind: 'pillar_earth', x: 760, y: 1820, radius: 34, solid: true },
      { id: 'md_b1', kind: 'giant_bones', x: 1260, y: 1240, radius: 34, solid: true },
      { id: 'md_b2', kind: 'giant_bones', x: 1880, y: 2140, radius: 34, solid: true },
      { id: 'md_c1', kind: 'crystal_spire', x: 2140, y: 980, radius: 28, solid: true },
      { id: 'md_c2', kind: 'crystal_spire', x: 2740, y: 1340, radius: 28, solid: true },
      { id: 'md_s1', kind: 'scarab_statue', x: 3080, y: 1280, radius: 34, solid: true },
      { id: 'md_s2', kind: 'scarab_statue', x: 3080, y: 1920, radius: 34, solid: true },
      { id: 'md_br1', kind: 'brazier', x: 3260, y: 1340, radius: 24, solid: true },
      { id: 'md_br2', kind: 'brazier', x: 3260, y: 1860, radius: 24, solid: true },
      { id: 'md_b3', kind: 'giant_bones', x: 3820, y: 960, radius: 34, solid: true },
      { id: 'md_b4', kind: 'giant_bones', x: 3820, y: 2240, radius: 34, solid: true },
    ],
    // Exclusive hidden Mist Monsters lurking throughout the thick fog (high Gold, XP & rare Spirit Ash drops!)
    enemySpawns: [
      { kind: 'mist_jackal', x: 880, y: 1460 },
      { kind: 'mist_jackal', x: 1020, y: 1860 },
      { kind: 'mist_jackal', x: 1640, y: 1120 },
      { kind: 'mist_jackal', x: 1720, y: 2340 },
      { kind: 'mist_jackal', x: 2320, y: 1440 },
      { kind: 'mist_jackal', x: 2640, y: 2480 },
      { kind: 'mist_scorpion', x: 1380, y: 1660 },
      { kind: 'mist_scorpion', x: 1980, y: 860 },
      { kind: 'mist_scorpion', x: 2220, y: 2560 },
      { kind: 'mist_scorpion', x: 2880, y: 1020 },
      { kind: 'mist_reaper', x: 2120, y: 1780 },
      { kind: 'mist_reaper', x: 2940, y: 2260 },
      { kind: 'mist_reaper', x: 3560, y: 1460 },
    ],
  },

  // ==================== HIDDEN MIST BOSS SANCTUM: NECROMANCER KNIGHT (3 DISTINCT MODES!) ====================
  sanctum_necro: {
    id: 'sanctum_necro',
    name: 'Shrouded Necromancer Sanctum',
    nameZh: '迷霧死靈騎士陵殿',
    width: 1800,
    height: 1500,
    spawnX: 280,
    spawnY: 750,
    bossId: 'necro_knight',
    bossSpawn: { x: 1220, y: 750 },
    theme: 'fire',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'necro_exit_to_mist',
        x: 165,
        y: 750,
        radius: 68,
        targetZone: 'map_mist_dunes',
        targetX: 3760,
        targetY: 1600,
        label: 'Return ← Shrouded Mist Dunes',
        labelZh: '⇦ 返回無盡沙霧迷域',
      },
    ],
    props: [
      { id: 'sn_p1', kind: 'pillar_earth', x: 520, y: 360, radius: 32, solid: true },
      { id: 'sn_p2', kind: 'pillar_earth', x: 520, y: 1140, radius: 32, solid: true },
      { id: 'sn_p3', kind: 'pillar_earth', x: 1320, y: 360, radius: 32, solid: true },
      { id: 'sn_p4', kind: 'pillar_earth', x: 1320, y: 1140, radius: 32, solid: true },
      { id: 'sn_b1', kind: 'brazier', x: 420, y: 560, radius: 22, solid: true },
      { id: 'sn_b2', kind: 'brazier', x: 420, y: 940, radius: 22, solid: true },
      { id: 'sn_b3', kind: 'brazier', x: 1440, y: 560, radius: 22, solid: true },
      { id: 'sn_b4', kind: 'brazier', x: 1440, y: 940, radius: 22, solid: true },
      { id: 'sn_g1', kind: 'giant_bones', x: 920, y: 210, radius: 30, solid: true },
      { id: 'sn_g2', kind: 'giant_bones', x: 920, y: 1290, radius: 30, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== HIDDEN MIRROR CHAMBER: MIMIC TEAR BOSS (FIGHT YOURSELF!) ====================
  sanctum_mimic: {
    id: 'sanctum_mimic',
    name: 'Silver Mirror Chamber: Mimic Tear',
    nameZh: '🪞 隱藏鏡像秘境・仿身淚滴殿堂',
    width: 1700,
    height: 1260,
    spawnX: 850,
    spawnY: 940,
    bossId: 'mimic_boss',
    bossSpawn: { x: 850, y: 420 },
    theme: 'water',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'mimic_exit_to_mist',
        x: 850,
        y: 1120,
        radius: 68,
        targetZone: 'map_mist_dunes',
        targetX: 1960,
        targetY: 1460,
        label: 'Return ← Shrouded Mist Dunes',
        labelZh: '⇦ 離開鏡像殿堂：返回無盡沙霧迷域',
      },
    ],
    props: [
      { id: 'mm_c1', kind: 'crystal_spire', x: 420, y: 340, radius: 28, solid: true },
      { id: 'mm_c2', kind: 'crystal_spire', x: 1280, y: 340, radius: 28, solid: true },
      { id: 'mm_c3', kind: 'crystal_spire', x: 420, y: 920, radius: 28, solid: true },
      { id: 'mm_c4', kind: 'crystal_spire', x: 1280, y: 920, radius: 28, solid: true },
      { id: 'mm_r1', kind: 'runestone', x: 640, y: 630, radius: 22, solid: false },
      { id: 'mm_r2', kind: 'runestone', x: 1060, y: 630, radius: 22, solid: false },
    ],
    enemySpawns: [],
  },

  // ==================== MAP 4: DOUBLED ASHEN VOLCANIC CALDERA (5600x4200) ====================
  map_caldera: {
    id: 'map_caldera',
    name: 'Map 4: Ashen Volcanic Caldera',
    nameZh: '第四地圖：焦土煉獄原野',
    width: 5600,
    height: 4200,
    spawnX: 460,
    spawnY: 2100,
    isRegionOverworld: true,
    regionIndex: 4,
    safeCamp: { x: 620, y: 2100 },
    mobStatMult: 3.5,
    midEliteConfig: { kinds: ['whirlwind_elite', 'earth_golem_elite'], count: 10 },
    wildDragonConfig: {
      dragons: ['dragon_wild_5', 'dragon_wild_6'],
      spawnPool: [
        { x: 4360, y: 3320 }, // Guards the approach to the deep SE Blood Cult Stronghold (4680, 3520)!
        { x: 1640, y: 1120 },
        { x: 4320, y: 1140 },
        { x: 1720, y: 3260 },
      ],
    },
    landmarks: [
      { id: 'm4_camp', name: 'Obsidian Bastion', nameZh: '黑曜堡壘', shortZh: '黑曜堡壘', x: 760, y: 2100, kind: 'camp' },
      { id: 'm4_north', name: 'Pale Ash Sword-Cliffs', nameZh: '灰燼北崖（蒼白劍塚）', shortZh: '蒼白劍塚', x: 2860, y: 740, kind: 'region' },
      { id: 'm4_blood_gaol', name: 'Blood Lord Evergaol', nameZh: '鮮血封印監牢', shortZh: '鮮血監牢', x: 2860, y: 640, kind: 'boss' },
      { id: 'm4_center', name: 'Molten Magma Rift', nameZh: '熔岩裂谷', shortZh: '熔岩裂谷', x: 2860, y: 2100, kind: 'region' },
      { id: 'm4_south', name: 'Sulfur Crystal Flats', nameZh: '硫磺晶谷', shortZh: '硫磺晶谷', x: 2860, y: 3520, kind: 'region' },
      { id: 'm4_boss', name: 'Soulflame Temple Gate', nameZh: '火焰神殿門', shortZh: '魂焰火殿', x: 5120, y: 2100, kind: 'boss' },
    ],
    sentinelConfig: {
      majorKind: 'sentinel_major_4',
      minorKind: 'sentinel_minor_4',
      spawnPool: [
        { x: 1960, y: 960 },
        { x: 4160, y: 3220 },
        { x: 1920, y: 3320 },
        { x: 3960, y: 980 },
        { x: 3120, y: 2880 },
        { x: 4580, y: 1460 },
        { x: 1520, y: 1580 },
        { x: 4580, y: 2780 },
      ],
    },
    theme: 'fire',
    walls: [],
    pits: [
      // Volcanic magma fissures (jump across or go around!)
      { x: 2240, y: 1240, w: 135, h: 520, kind: 'lava' },
      { x: 3640, y: 2340, w: 135, h: 580, kind: 'lava' },
      { x: 2760, y: 2860, w: 135, h: 480, kind: 'lava' },
    ],
    portals: [
      {
        id: 'border_4_to_3',
        x: 140,
        y: 2100,
        radius: 76,
        targetZone: 'map_sunscar',
        targetX: 5240,
        targetY: 2100,
        label: 'Border Gate ← Map 3: Sunscar Ruins',
        labelZh: '邊界傳送門 ⇦ 返回第三地圖：荒沙遺跡',
      },
      {
        id: 'to_fire_boss',
        x: 5360,
        y: 2100,
        radius: 80,
        targetZone: 'temple_fire',
        targetX: 180,
        targetY: 750,
        label: 'Final Boss 4: Fire Temple (Rec Lv.25)',
        labelZh: '最終第 4 關 Boss：火焰神殿（建議 25 級）',
      },
      {
        id: 'to_evergaol_blood',
        x: 2860,
        y: 640,
        radius: 74,
        targetZone: 'evergaol_blood',
        targetX: 900,
        targetY: 1460,
        label: 'Endgame Evergaol II: Blood Lord (Rec Lv.28)',
        labelZh: '終局隱藏監牢 ②：鮮血君王（建議 28 級）',
      },
    ],
    props: [
      // West Obsidian Bastion Safe Camp + Kindling Princess Elia!
      { id: 'm4_fire', kind: 'campfire', x: 620, y: 2100, radius: 24, solid: true },
      { id: 'm4_tent', kind: 'tent', x: 520, y: 1980, radius: 48, solid: true },
      { id: 'm4_forge', kind: 'forge_anvil', x: 640, y: 2210, radius: 26, solid: true },
      { id: 'princess_kindling', kind: 'npc_princess', x: 920, y: 1960, radius: 24, solid: true },
      // Far SE volcanic corner guarded by the Caldera Fire Dragon (4360, 3320) — secluded yet discoverable after slaying the Dragon!
      { id: 'm4_blood_cult', kind: 'blood_cult_sanctum', x: 4680, y: 3520, radius: 64, solid: true },
      // Center Molten Magma Road Braziers
      { id: 'm4_b1', kind: 'brazier', x: 1580, y: 1640, radius: 28, solid: true },
      { id: 'm4_b2', kind: 'brazier', x: 1580, y: 2560, radius: 28, solid: true },
      { id: 'm4_b3', kind: 'brazier', x: 2880, y: 1560, radius: 28, solid: true },
      { id: 'm4_b4', kind: 'brazier', x: 2880, y: 2640, radius: 28, solid: true },
      // East Spectral Violet Soulflame Approach
      { id: 'm4_b5', kind: 'brazier', x: 4280, y: 1720, radius: 28, solid: true },
      { id: 'm4_b6', kind: 'brazier', x: 4280, y: 2480, radius: 28, solid: true },
      { id: 'm4_b7', kind: 'brazier', x: 4980, y: 1780, radius: 28, solid: true },
      { id: 'm4_b8', kind: 'brazier', x: 4980, y: 2420, radius: 28, solid: true },
      // North Silent Pale Ash Battlefield (Sword Graves & Charred Dead Trees!)
      { id: 'm4_sw1', kind: 'sword_grave', x: 1620, y: 880, radius: 24, solid: true },
      { id: 'm4_sw2', kind: 'sword_grave', x: 2480, y: 760, radius: 24, solid: true },
      { id: 'm4_sw3', kind: 'sword_grave', x: 3320, y: 820, radius: 24, solid: true },
      { id: 'm4_sw4', kind: 'tree_dead', x: 1220, y: 980, radius: 34, solid: true },
      { id: 'm4_sw5', kind: 'tree_dead', x: 3920, y: 920, radius: 34, solid: true },
      // South Toxic Steaming Sulfur Crystal Flats!
      { id: 'm4_sul1', kind: 'crystal_spire', x: 1480, y: 3320, radius: 28, solid: true },
      { id: 'm4_sul2', kind: 'crystal_spire', x: 2380, y: 3560, radius: 28, solid: true },
      { id: 'm4_sul3', kind: 'crystal_spire', x: 3260, y: 3420, radius: 28, solid: true },
      { id: 'm4_sul4', kind: 'crystal_spire', x: 4220, y: 3380, radius: 28, solid: true },
    ],
    enemySpawns: [
      { kind: 'fire_imp', x: 1580, y: 2100 },
      { kind: 'fire_imp', x: 2380, y: 2560 },
      { kind: 'fire_imp', x: 3680, y: 1840 },
      { kind: 'fire_imp', x: 4680, y: 1640 },
      { kind: 'fire_imp', x: 4680, y: 2560 },
      { kind: 'fire_imp', x: 1780, y: 980 },
      { kind: 'fire_imp', x: 1780, y: 3320 },
      { kind: 'fire_imp', x: 3380, y: 740 },
      { kind: 'fire_imp', x: 2860, y: 2100 },
      { kind: 'fire_imp', x: 4280, y: 2100 },
    ],
  },

  // ==================== BOSS 1 DUNGEON: THE GREAT NEST (2200x1800) ====================
  great_nest: {
    id: 'great_nest',
    name: 'The Great Nest',
    nameZh: '巨雞大巢穴',
    width: 2200,
    height: 1800,
    spawnX: 1100,
    spawnY: 1620,
    bossId: 'chicken_king',
    bossSpawn: { x: 1100, y: 660 },
    theme: 'nest',
    walls: [
      { x: 0, y: 1260, w: 720, h: 540 },
      { x: 1480, y: 1260, w: 720, h: 540 },
    ],
    pits: [],
    portals: [
      {
        id: 'nest_back',
        x: 1100,
        y: 1710,
        radius: 56,
        targetZone: 'ashwood',
        targetX: 2800,
        targetY: 440,
        label: 'Return to Map 1: Ashwood',
        labelZh: '返回第一地圖：灰木原野',
      },
    ],
    props: [
      { id: 'gn1', kind: 'tree_pine', x: 820, y: 1460, radius: 36, solid: true },
      { id: 'gn2', kind: 'tree_autumn', x: 1380, y: 1460, radius: 36, solid: true },
      { id: 'gn3', kind: 'bush', x: 940, y: 1360, radius: 22, destructible: true, hp: 30, maxHp: 30 },
      { id: 'gn4', kind: 'bush', x: 1260, y: 1360, radius: 22, destructible: true, hp: 30, maxHp: 30 },
    ],
    enemySpawns: [
      { kind: 'boar', x: 960, y: 1420 },
      { kind: 'boar', x: 1240, y: 1420 },
      { kind: 'slime', x: 1100, y: 1310 },
    ],
  },

  // ==================== BOSS 2 DUNGEON: ELDER CHERRY FOREST (2400x1800) ====================
  elder_forest: {
    id: 'elder_forest',
    name: 'Elder Cherry Forest',
    nameZh: '古櫻秘林',
    width: 2400,
    height: 1800,
    spawnX: 1200,
    spawnY: 1620,
    bossId: 'tree_king',
    bossSpawn: { x: 1200, y: 520 },
    theme: 'cherry',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'elder_back',
        x: 1200,
        y: 1710,
        radius: 56,
        targetZone: 'map_blossom',
        targetX: 2920,
        targetY: 440,
        label: 'Return to Map 2: Blossom Highlands',
        labelZh: '返回第二地圖：落櫻古林',
      },
    ],
    props: [
      { id: 'ec1', kind: 'tree_cherry', x: 860, y: 1480, radius: 46, solid: true },
      { id: 'ec2', kind: 'tree_cherry', x: 1540, y: 1480, radius: 46, solid: true },
      { id: 'ec3', kind: 'tree_cherry', x: 740, y: 1220, radius: 46, solid: true },
      { id: 'ec4', kind: 'tree_cherry', x: 1660, y: 1220, radius: 46, solid: true },
      { id: 'ec5', kind: 'tree_cherry', x: 320, y: 420, radius: 48, solid: true },
      { id: 'ec6', kind: 'tree_cherry', x: 2080, y: 420, radius: 48, solid: true },
      { id: 'ec7', kind: 'tree_cherry', x: 340, y: 980, radius: 48, solid: true },
      { id: 'ec8', kind: 'tree_cherry', x: 2060, y: 980, radius: 48, solid: true },
      { id: 'em1', kind: 'mushroom', x: 980, y: 1340, radius: 24, solid: true },
      { id: 'em2', kind: 'mushroom', x: 1420, y: 1340, radius: 24, solid: true },
      { id: 'em3', kind: 'mushroom', x: 460, y: 740, radius: 26, solid: true },
      { id: 'em4', kind: 'mushroom', x: 1940, y: 740, radius: 26, solid: true },
    ],
    enemySpawns: [
      { kind: 'boar', x: 1020, y: 1400 },
      { kind: 'boar', x: 1380, y: 1400 },
      { kind: 'whirlwind_elite', x: 1200, y: 1220 },
    ],
  },

  // ==================== BOSS 3 DUNGEON: TEMPLE OF EARTH (3400x1500) ====================
  temple_earth: {
    id: 'temple_earth',
    name: 'Temple of Earth',
    nameZh: '大地神殿',
    width: 3400,
    height: 1500,
    spawnX: 180,
    spawnY: 750,
    bossId: 'beetle_king',
    bossSpawn: { x: 2880, y: 750 },
    theme: 'earth',
    walls: [
      { x: EARTH_GATE_X, y: 0, w: 64, h: EARTH_GATE_GAP_Y1 },
      { x: EARTH_GATE_X, y: EARTH_GATE_GAP_Y2, w: 64, h: 1500 - EARTH_GATE_GAP_Y2 },
    ],
    pits: [
      { x: 420, y: 130, w: 125, h: 1240, kind: 'chasm' },
      { x: 820, y: 130, w: 120, h: 480, kind: 'chasm' },
      { x: 820, y: 890, w: 120, h: 480, kind: 'chasm' },
      { x: 1240, y: 130, w: 120, h: 360, kind: 'chasm' },
      { x: 1240, y: 1010, w: 120, h: 360, kind: 'chasm' },
    ],
    pushBlocks: [
      { id: 'eb1', x: 1540, y: 500, size: 54, locked: false },
      { id: 'eb2', x: 1540, y: 1000, size: 54, locked: false },
    ],
    pressurePlates: [
      { id: 'ep1', x: 1860, y: 500, radius: 36, activated: false },
      { id: 'ep2', x: 1860, y: 1000, radius: 36, activated: false },
    ],
    portals: [
      {
        id: 'earth_back',
        x: 110,
        y: 750,
        radius: 50,
        targetZone: 'map_sunscar',
        targetX: 2920,
        targetY: 440,
        label: 'Return to Map 3: Sunscar Ruins',
        labelZh: '返回第三地圖：荒沙遺跡',
      },
    ],
    props: [
      { id: 'sc1', kind: 'scarab_statue', x: 1990, y: 590, radius: 32, solid: true },
      { id: 'sc2', kind: 'scarab_statue', x: 1990, y: 910, radius: 32, solid: true },
      { id: 'pe0', kind: 'pillar_earth', x: 680, y: 340, radius: 32, solid: true },
      { id: 'pe0b', kind: 'pillar_earth', x: 680, y: 1160, radius: 32, solid: true },
      { id: 'pe1', kind: 'pillar_earth', x: 2440, y: 360, radius: 36, solid: true },
      { id: 'pe2', kind: 'pillar_earth', x: 3120, y: 360, radius: 36, solid: true },
      { id: 'pe3', kind: 'pillar_earth', x: 2440, y: 1140, radius: 36, solid: true },
      { id: 'pe4', kind: 'pillar_earth', x: 3120, y: 1140, radius: 36, solid: true },
    ],
    enemySpawns: [
      { kind: 'whirlwind_elite', x: 1060, y: 750 },
      { kind: 'earth_golem_elite', x: 1700, y: 620 },
      { kind: 'earth_golem_elite', x: 1700, y: 880 },
    ],
  },

  // ==================== BONUS WATER TEMPLE (kept for backwards compatibility) ====================
  temple_water: {
    id: 'temple_water',
    name: 'Temple of Water',
    nameZh: '水之神殿',
    width: 2500,
    height: 1260,
    spawnX: 180,
    spawnY: 630,
    bossId: 'sea_serpent',
    bossSpawn: { x: 1780, y: 630 },
    theme: 'water',
    walls: [],
    pits: [
      { x: 340, y: 120, w: 130, h: 1020, kind: 'water' },
      { x: 640, y: 120, w: 125, h: 420, kind: 'water' },
      { x: 640, y: 720, w: 125, h: 420, kind: 'water' },
      { x: 1180, y: 120, w: 135, h: 1020, kind: 'water' },
      { x: 1880, y: 260, w: 115, h: 115, kind: 'water' },
      { x: 1880, y: 885, w: 115, h: 115, kind: 'water' },
      { x: 1555, y: 572, w: 115, h: 115, kind: 'water' },
      { x: 2205, y: 572, w: 115, h: 115, kind: 'water' },
    ],
    waterSwitches: [
      { id: 'ws1', x: 960, y: 310, radius: 36, activated: false },
      { id: 'ws2', x: 960, y: 630, radius: 44, activated: false },
      { id: 'ws3', x: 960, y: 950, radius: 36, activated: false },
    ],
    portals: [
      {
        id: 'water_back',
        x: 110,
        y: 630,
        radius: 48,
        targetZone: 'ashwood',
        targetX: 880,
        targetY: 3360,
        label: 'Exit to Ashwood Emerald Lake',
        labelZh: '返回第一地圖：翡翠湖畔',
      },
    ],
    props: [
      { id: 'pw1', kind: 'pillar_water', x: 555, y: 270, radius: 28, solid: true },
      { id: 'pw2', kind: 'pillar_water', x: 555, y: 990, radius: 28, solid: true },
      { id: 'pw3', kind: 'pillar_water', x: 1530, y: 240, radius: 28, solid: true },
      { id: 'pw4', kind: 'pillar_water', x: 2330, y: 240, radius: 28, solid: true },
    ],
    enemySpawns: [
      { kind: 'water_spirit', x: 560, y: 630 },
      { kind: 'water_spirit', x: 1040, y: 470 },
      { kind: 'water_spirit', x: 1040, y: 790 },
    ],
  },

  // ==================== FINAL BOSS 4 DUNGEON: TEMPLE OF FIRE (3600x1500) ====================
  temple_fire: {
    id: 'temple_fire',
    name: 'Temple of Fire',
    nameZh: '火焰神殿',
    width: 3600,
    height: 1500,
    spawnX: 180,
    spawnY: 750,
    bossId: 'cerberus',
    bossSpawn: { x: 2940, y: 750 },
    theme: 'fire',
    walls: [],
    pits: [
      { x: 460, y: 120, w: 125, h: 1260, kind: 'lava' },
      { x: 1020, y: 120, w: 125, h: 1260, kind: 'lava' },
      { x: 1560, y: 120, w: 125, h: 1260, kind: 'lava' },
      { x: 2100, y: 110, w: 125, h: 490, kind: 'lava' },
      { x: 2100, y: 900, w: 125, h: 490, kind: 'lava' },
    ],
    flameTraps: [
      { x: 280, y: 460, width: 1660, height: 46, period: 3.5, offset: 0, active: false },
      { x: 280, y: 1040, width: 1660, height: 46, period: 3.5, offset: 1.75, active: false },
    ],
    portals: [
      {
        id: 'fire_back',
        x: 110,
        y: 750,
        radius: 50,
        targetZone: 'map_caldera',
        targetX: 5180,
        targetY: 2100,
        label: 'Return to Map 4: Ashen Caldera',
        labelZh: '返回第四地圖：焦土煉獄',
      },
    ],
    props: [
      { id: 'br1', kind: 'brazier', x: 340, y: 260, radius: 24, solid: true },
      { id: 'br2', kind: 'brazier', x: 800, y: 260, radius: 24, solid: true },
      { id: 'br3', kind: 'brazier', x: 1340, y: 260, radius: 24, solid: true },
      { id: 'br4', kind: 'brazier', x: 1860, y: 260, radius: 24, solid: true },
      { id: 'br5', kind: 'brazier', x: 2420, y: 280, radius: 28, solid: true },
      { id: 'br6', kind: 'brazier', x: 3320, y: 280, radius: 28, solid: true },
      { id: 'br7', kind: 'brazier', x: 2420, y: 1220, radius: 28, solid: true },
      { id: 'br8', kind: 'brazier', x: 3320, y: 1220, radius: 28, solid: true },
      // Suspended HIGH IN THE AIR over the northern vault of the Fire Temple (completely unreachable during Boss fight!)
      { id: 'princess_captive', kind: 'npc_princess', x: 2940, y: 175, radius: 24, solid: false },
    ],
    enemySpawns: [
      { kind: 'fire_imp', x: 760, y: 750 },
      { kind: 'fire_imp', x: 1320, y: 620 },
      { kind: 'fire_imp', x: 1320, y: 880 },
      { kind: 'whirlwind_elite', x: 1840, y: 750 },
      { kind: 'fire_imp', x: 1920, y: 560 },
    ],
  },

  // ==================== EXPANSION STAGE 5: FROSTBLADE EVERGAOL (ELDEN RING DUEL ARENA · 1600x1600) ====================
  evergaol_frost: {
    id: 'evergaol_frost',
    name: 'Frostblade Evergaol',
    nameZh: '霜刃封印監牢',
    width: 1600,
    height: 1600,
    spawnX: 800,
    spawnY: 1320,
    bossId: 'frost_knight',
    bossSpawn: { x: 800, y: 580 },
    theme: 'cherry',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'evergaol_frost_back',
        x: 800,
        y: 1480,
        radius: 56,
        targetZone: 'ashwood',
        targetX: 4540,
        targetY: 1220,
        label: 'Leave Frostblade Evergaol',
        labelZh: '離開封印監牢（返回枯寒荒原）',
      },
    ],
    props: [
      { id: 'egf_r1', kind: 'runestone', x: 420, y: 460, radius: 24, solid: true },
      { id: 'egf_r2', kind: 'runestone', x: 1180, y: 460, radius: 24, solid: true },
      { id: 'egf_r3', kind: 'runestone', x: 420, y: 1140, radius: 24, solid: true },
      { id: 'egf_r4', kind: 'runestone', x: 1180, y: 1140, radius: 24, solid: true },
      { id: 'egf_s1', kind: 'sword_grave', x: 300, y: 800, radius: 24, solid: true },
      { id: 'egf_s2', kind: 'sword_grave', x: 1300, y: 800, radius: 24, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== EXPANSION STAGE 6: HERO'S CATACOMB CRYPT (ELDEN RING DUNGEON · 3000x1500) ====================
  catacomb_crypt: {
    id: 'catacomb_crypt',
    name: "Hero's Catacomb",
    nameZh: '英靈地下墓地',
    width: 3000,
    height: 1500,
    spawnX: 200,
    spawnY: 750,
    bossId: 'crypt_warden',
    bossSpawn: { x: 2440, y: 750 },
    theme: 'earth',
    walls: [],
    pits: [
      { x: 640, y: 120, w: 120, h: 480, kind: 'chasm' },
      { x: 640, y: 900, w: 120, h: 480, kind: 'chasm' },
      { x: 1440, y: 120, w: 120, h: 460, kind: 'chasm' },
      { x: 1440, y: 920, w: 120, h: 460, kind: 'chasm' },
    ],
    flameTraps: [
      { x: 840, y: 520, width: 520, height: 42, period: 3.2, offset: 0, active: false },
      { x: 840, y: 980, width: 520, height: 42, period: 3.2, offset: 1.6, active: false },
    ],
    portals: [
      {
        id: 'crypt_back',
        x: 110,
        y: 750,
        radius: 52,
        targetZone: 'map_sunscar',
        targetX: 2480,
        targetY: 3560,
        label: "Exit Hero's Catacomb",
        labelZh: '返回第三地圖：白骨裂谷',
      },
    ],
    props: [
      { id: 'cc_p1', kind: 'stone_lantern', x: 460, y: 520, radius: 20, solid: true },
      { id: 'cc_p2', kind: 'stone_lantern', x: 460, y: 980, radius: 20, solid: true },
      { id: 'cc_b1', kind: 'giant_bones', x: 1120, y: 340, radius: 34, solid: true },
      { id: 'cc_b2', kind: 'giant_bones', x: 1120, y: 1160, radius: 34, solid: true },
      { id: 'cc_s1', kind: 'sword_grave', x: 1860, y: 360, radius: 24, solid: true },
      { id: 'cc_s2', kind: 'sword_grave', x: 1860, y: 1140, radius: 24, solid: true },
      { id: 'cc_p3', kind: 'pillar_earth', x: 2140, y: 380, radius: 34, solid: true },
      { id: 'cc_p4', kind: 'pillar_earth', x: 2140, y: 1120, radius: 34, solid: true },
      { id: 'cc_p5', kind: 'pillar_earth', x: 2740, y: 380, radius: 34, solid: true },
      { id: 'cc_p6', kind: 'pillar_earth', x: 2740, y: 1120, radius: 34, solid: true },
    ],
    enemySpawns: [
      { kind: 'whirlwind_elite', x: 960, y: 750 },
      { kind: 'earth_golem_elite', x: 1260, y: 660 },
      { kind: 'earth_golem_elite', x: 1260, y: 840 },
      { kind: 'whirlwind_elite', x: 1740, y: 750 },
    ],
  },

  // ==================== EXPANSION STAGE 7: BLOOD LORD EVERGAOL (ENDGAME SECRET BOSS · 1800x1800) ====================
  evergaol_blood: {
    id: 'evergaol_blood',
    name: 'Blood Lord Evergaol',
    nameZh: '鮮血封印監牢',
    width: 1800,
    height: 1800,
    spawnX: 900,
    spawnY: 1460,
    bossId: 'blood_lord',
    bossSpawn: { x: 900, y: 620 },
    theme: 'fire',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'evergaol_blood_back',
        x: 900,
        y: 1640,
        radius: 58,
        targetZone: 'map_caldera',
        targetX: 2860,
        targetY: 820,
        label: 'Leave Blood Lord Evergaol',
        labelZh: '離開鮮血監牢（返回蒼白劍塚）',
      },
    ],
    props: [
      { id: 'egb_b1', kind: 'brazier', x: 460, y: 480, radius: 26, solid: true },
      { id: 'egb_b2', kind: 'brazier', x: 1340, y: 480, radius: 26, solid: true },
      { id: 'egb_b3', kind: 'brazier', x: 460, y: 1280, radius: 26, solid: true },
      { id: 'egb_b4', kind: 'brazier', x: 1340, y: 1280, radius: 26, solid: true },
      { id: 'egb_c1', kind: 'crystal_spire', x: 320, y: 900, radius: 28, solid: true },
      { id: 'egb_c2', kind: 'crystal_spire', x: 1480, y: 900, radius: 28, solid: true },
      { id: 'princess_suli_altar', kind: 'npc_princess', x: 900, y: 265, radius: 44, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== NEW REPRESENTATIVE STAGE 9: STORM CASTLE RUINS (REC LV.12) ====================
  ruins_griffin: {
    id: 'ruins_griffin',
    name: 'Storm Castle Ruins',
    nameZh: '風暴古堡廢墟',
    width: 1700,
    height: 1600,
    spawnX: 850,
    spawnY: 980,
    bossId: 'storm_griffin',
    bossSpawn: { x: 850, y: 620 },
    theme: 'meadow',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'ruins_griffin_back',
        x: 850,
        y: 1490,
        radius: 58,
        targetZone: 'ashwood',
        targetX: 920,
        targetY: 900,
        label: 'Leave Storm Castle Ruins',
        labelZh: '離開風暴古堡（返回灰木原野）',
      },
    ],
    props: [
      { id: 'rg_p1', kind: 'runestone', x: 420, y: 460, radius: 34, solid: true },
      { id: 'rg_p2', kind: 'runestone', x: 1280, y: 460, radius: 34, solid: true },
      { id: 'rg_b1', kind: 'brazier', x: 420, y: 1180, radius: 24, solid: true },
      { id: 'rg_b2', kind: 'brazier', x: 1280, y: 1180, radius: 24, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== NEW REPRESENTATIVE STAGE 10: CRIMSON FOX SHRINE (REC LV.17) ====================
  shrine_fox: {
    id: 'shrine_fox',
    name: 'Crimson Moon Fox Shrine',
    nameZh: '紅月狐妖神社',
    width: 1700,
    height: 1600,
    spawnX: 850,
    spawnY: 980,
    bossId: 'moon_fox',
    bossSpawn: { x: 850, y: 620 },
    theme: 'cherry',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'shrine_fox_back',
        x: 850,
        y: 1490,
        radius: 58,
        targetZone: 'map_blossom',
        targetX: 4520,
        targetY: 3200,
        label: 'Leave Fox Shrine',
        labelZh: '離開紅月神社（返回落櫻古林）',
      },
    ],
    props: [
      { id: 'sf_t1', kind: 'torii_gate', x: 420, y: 480, radius: 34, solid: true },
      { id: 'sf_t2', kind: 'torii_gate', x: 1280, y: 480, radius: 34, solid: true },
      { id: 'sf_l1', kind: 'stone_lantern', x: 440, y: 1180, radius: 22, solid: true },
      { id: 'sf_l2', kind: 'stone_lantern', x: 1260, y: 1180, radius: 22, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== NEW REPRESENTATIVE STAGE 11: GOLDEN SUN PYRAMID (REC LV.23) ====================
  pyramid_pharaoh: {
    id: 'pyramid_pharaoh',
    name: 'Golden Sun Pyramid',
    nameZh: '黃金太陽金字塔',
    width: 1800,
    height: 1700,
    spawnX: 900,
    spawnY: 1040,
    bossId: 'sun_pharaoh',
    bossSpawn: { x: 900, y: 640 },
    theme: 'earth',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'pyramid_pharaoh_back',
        x: 900,
        y: 1580,
        radius: 58,
        targetZone: 'map_sunscar',
        targetX: 4540,
        targetY: 1080,
        label: 'Leave Sun Pyramid',
        labelZh: '離開黃金金字塔（返回荒沙遺跡）',
      },
    ],
    props: [
      { id: 'pp_o1', kind: 'pillar_earth', x: 440, y: 480, radius: 32, solid: true },
      { id: 'pp_o2', kind: 'pillar_earth', x: 1360, y: 480, radius: 32, solid: true },
      { id: 'pp_o3', kind: 'pillar_earth', x: 440, y: 1220, radius: 32, solid: true },
      { id: 'pp_o4', kind: 'pillar_earth', x: 1360, y: 1220, radius: 32, solid: true },
    ],
    enemySpawns: [],
  },

  // ==================== SPECIAL STAGE A: DRAGONBONE TWIN-DRAGON GAUNTLET (CLEAR BOTH -> PORTAL TO DRAGON KING!) ====================
  dragon_sanctum: {
    id: 'dragon_sanctum',
    name: 'Dragonbone Vanguard Sanctum',
    nameZh: '🐉 龍族遺骸聖道（炎雷雙龍守關）',
    width: 2000,
    height: 1600,
    spawnX: 1000,
    spawnY: 1320,
    theme: 'fire',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'to_dragon_throne',
        x: 1000,
        y: 230,
        radius: 78,
        targetZone: 'dragon_throne',
        targetX: 1000,
        targetY: 1320,
        label: 'Portal → Final Dragon King Throne (Drakon · Rec Lv.30)',
        labelZh: '👑 進入終極王座傳送門 ➜ 蒼穹滅世古龍皇・德拉貢（建議 30 級）',
        requiresClearEnemies: true,
      },
      {
        id: 'dragon_sanctum_back',
        x: 1000,
        y: 1475,
        radius: 62,
        targetZone: 'map_blossom',
        targetX: 460,
        targetY: 540,
        label: 'Leave Dragonbone Vanguard',
        labelZh: '離開龍族聖道（返回第二地圖西北秘境）',
      },
    ],
    props: [
      { id: 'ds_f1', kind: 'brazier', x: 640, y: 420, radius: 26, solid: true },
      { id: 'ds_f2', kind: 'brazier', x: 1360, y: 420, radius: 26, solid: true },
      { id: 'ds_f3', kind: 'brazier', x: 640, y: 1180, radius: 26, solid: true },
      { id: 'ds_f4', kind: 'brazier', x: 1360, y: 1180, radius: 26, solid: true },
      { id: 'ds_lb1', kind: 'giant_bones', x: 380, y: 800, radius: 36, solid: true },
      { id: 'ds_lb2', kind: 'giant_bones', x: 1620, y: 800, radius: 36, solid: true },
    ],
    enemySpawns: [
      // Separate Pre-Boss Stage: Defeat BOTH Crimson Fire Dragon & Sapphire Thunder Dragon to unlock the portal to the Dragon King!
      { kind: 'dragon_fire_guard', x: 680, y: 720 },
      { kind: 'dragon_thunder_guard', x: 1320, y: 720 },
    ],
  },

  // ==================== SPECIAL STAGE B: SOLO SOVEREIGN DRAGON THRONE (FINAL DRAGON BOSS!) ====================
  dragon_throne: {
    id: 'dragon_throne',
    name: 'Summit Throne of Sovereign Drakon',
    nameZh: '👑 蒼穹滅世古龍皇王座',
    width: 2000,
    height: 1800,
    spawnX: 1000,
    spawnY: 1320,
    bossId: 'dragon_king',
    bossSpawn: { x: 1000, y: 620 },
    theme: 'fire',
    walls: [],
    pits: [],
    portals: [
      {
        id: 'dragon_throne_back',
        x: 1000,
        y: 1660,
        radius: 62,
        targetZone: 'dragon_sanctum',
        targetX: 1000,
        targetY: 380,
        label: 'Return to Dragonbone Vanguard',
        labelZh: '返回龍族遺骸聖道',
      },
    ],
    props: [
      { id: 'dt_b1', kind: 'giant_bones', x: 380, y: 440, radius: 36, solid: true },
      { id: 'dt_b2', kind: 'giant_bones', x: 1620, y: 440, radius: 36, solid: true },
      { id: 'dt_b3', kind: 'giant_bones', x: 380, y: 1260, radius: 36, solid: true },
      { id: 'dt_b4', kind: 'giant_bones', x: 1620, y: 1260, radius: 36, solid: true },
      { id: 'dt_c1', kind: 'crystal_spire', x: 280, y: 860, radius: 30, solid: true },
      { id: 'dt_c2', kind: 'crystal_spire', x: 1720, y: 860, radius: 30, solid: true },
    ],
    enemySpawns: [],
  },
};

/** Returns the world target point on the current zone for Elden Ring-style Guidance of Grace golden rays! */
export function getGuidanceOfGraceTarget(
  zone: ZoneId,
  playerX: number,
  playerY: number,
  save: PlayerSaveData,
  enemies?: ReadonlyArray<{ kind: EnemyEntity['kind']; x: number; y: number; hp: number }>
): { x: number; y: number; shortZh: string; shortEn: string } | null {
  const zDef = ZONES[zone];
  if (!zDef?.isRegionOverworld) return null;
  const stage = getCurrentStoryStage(save);
  if (!stage) return null;
  const nextObj = stage.objectives.find((o) => getObjectiveProgress(save, o) < o.required);
  if (!nextObj) return null;

  const curRegionIdx = zDef.regionIndex;
  const targetRegionIdx =
    ZONES[nextObj.zone]?.regionIndex ??
    (nextObj.zone === 'great_nest'
      ? 1
      : nextObj.zone === 'elder_forest'
        ? 2
        : nextObj.zone === 'temple_earth'
          ? 3
          : nextObj.zone === 'temple_fire'
            ? 4
            : undefined);

  if (nextObj.zone !== zone && curRegionIdx && targetRegionIdx && curRegionIdx !== targetRegionIdx) {
    const goEast = targetRegionIdx > curRegionIdx;
    const gate = zDef.portals.find((p) => (goEast ? p.x > 4000 : p.x < 400));
    if (gate) {
      return {
        x: gate.x,
        y: gate.y,
        shortZh: goEast ? '東邊界門' : '西邊界門',
        shortEn: goEast ? 'East Gate' : 'West Gate',
      };
    }
  }
  if (nextObj.kind === 'gather' && nextObj.zone === zone) {
    const nodes = getActiveStoryNodesForZone(save, zone).filter((n) => !n.isSideQuest);
    if (nodes.length > 0) {
      nodes.sort((a, b) => Math.hypot(a.x - playerX, a.y - playerY) - Math.hypot(b.x - playerX, b.y - playerY));
      return { x: nodes[0].x, y: nodes[0].y, shortZh: '採集目標', shortEn: 'Gather' };
    }
  }
  if (nextObj.kind === 'interact_forge' && nextObj.zone === zone) {
    const anvil = zDef.props.find((p) => p.kind === 'forge_anvil');
    if (anvil) return { x: anvil.x, y: anvil.y, shortZh: '營地鍛造', shortEn: 'Forge' };
  }
  if (nextObj.kind === 'interact_npc' && nextObj.zone === zone && nextObj.targetNpcKind) {
    const propKind = `npc_${nextObj.targetNpcKind}`;
    const npcProp = zDef.props.find((p) => p.kind === propKind);
    const npcShort: Record<string, [string, string]> = {
      king: ['拜見衰王', 'King'],
      vane: ['搵維恩', 'Vane'],
      luna: ['搵露娜', 'Luna'],
      bal: ['搵巴爾', 'Bal'],
      princess: ['搵公主', 'Elia'],
      bramble: ['布蘭布爾', 'Bramble'],
    };
    const [shortZh, shortEn] = npcShort[nextObj.targetNpcKind] ?? ['任務人物', 'NPC'];
    if (npcProp) return { x: npcProp.x, y: npcProp.y, shortZh, shortEn };
  }
  if (nextObj.kind === 'defeat_boss') {
    const bp = zDef.portals.find((p) => p.targetZone === nextObj.zone);
    if (bp) return { x: bp.x, y: bp.y, shortZh: 'Boss 霧門', shortEn: 'Boss Gate' };
  }
  if (nextObj.kind === 'story_trial' && nextObj.zone === zone && nextObj.trialId) {
    if (nextObj.trialId === 'ch1_ambush') {
      return {
        x: STORY_TRIAL_LAYOUT.ch1_ambush.x,
        y: STORY_TRIAL_LAYOUT.ch1_ambush.y,
        shortZh: '哨所解圍戰',
        shortEn: 'Defend Outpost',
      };
    }
    if (nextObj.trialId === 'ch2_runes') {
      // Guide to the Observatory triangle center so player still solves Moon -> Sakura -> Star!
      return { x: 2560, y: 1960, shortZh: '月櫻星石碑', shortEn: 'Rune Puzzle' };
    }
    if (nextObj.trialId === 'ch3_altar') {
      return {
        x: STORY_TRIAL_LAYOUT.ch3_altar.x,
        y: STORY_TRIAL_LAYOUT.ch3_altar.y,
        shortZh: '守衛祭壇',
        shortEn: 'Hold Altar',
      };
    }
    if (nextObj.trialId === 'ch4_braziers') {
      const brs = [...STORY_TRIAL_LAYOUT.ch4_braziers.braziers];
      brs.sort((a, b) => Math.hypot(a.x - playerX, a.y - playerY) - Math.hypot(b.x - playerX, b.y - playerY));
      return { x: brs[0].x, y: brs[0].y, shortZh: '點燃聖火盆', shortEn: 'Light Braziers' };
    }
  }
  // Kill objective on this map: point DIRECTLY at the nearest alive matching target monster (NEVER the locked Boss gate!)
  if (nextObj.kind === 'kill' && nextObj.zone === zone && nextObj.targetEnemyKinds) {
    if (enemies && enemies.length > 0) {
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0 || !nextObj.targetEnemyKinds.includes(e.kind)) continue;
        const d = Math.hypot(e.x - playerX, e.y - playerY);
        if (d < bestD) {
          bestD = d;
          best = { x: e.x, y: e.y };
        }
      }
      if (best) return { x: best.x, y: best.y, shortZh: '討伐目標', shortEn: 'Hunt' };
    }
    const matchingSpawns = zDef.enemySpawns.filter((sp) => nextObj.targetEnemyKinds!.includes(sp.kind));
    if (matchingSpawns.length > 0) {
      matchingSpawns.sort((a, b) => Math.hypot(a.x - playerX, a.y - playerY) - Math.hypot(b.x - playerX, b.y - playerY));
      return { x: matchingSpawns[0].x, y: matchingSpawns[0].y, shortZh: '討伐目標', shortEn: 'Hunt' };
    }
    return { x: zDef.width / 2, y: zDef.height / 2, shortZh: '討伐目標', shortEn: 'Hunt' };
  }
  const bossPortal = zDef.portals.find(
    (p) =>
      p.targetZone === 'great_nest' ||
      p.targetZone === 'elder_forest' ||
      p.targetZone === 'temple_earth' ||
      p.targetZone === 'temple_fire'
  );
  return bossPortal ? { x: bossPortal.x, y: bossPortal.y, shortZh: 'Boss 霧門', shortEn: 'Boss' } : null;
}

/**
 * Returns the active tracked Side Quest guidance target ONLY after the player has manually accepted a side quest!
 * Drives the distinct Violet-Cyan arrow, minimap beacon, and screen-edge compass pip.
 */
export function getSideQuestGuidanceTarget(
  zone: ZoneId,
  playerX: number,
  playerY: number,
  save: PlayerSaveData
): { x: number; y: number; titleZh: string; title: string; stepZh: string; step: string } | null {
  const zDef = ZONES[zone];
  if (!zDef?.isRegionOverworld) return null;
  const sp = ensureStoryProgress(save);
  const trackedId = sp.trackedSideQuestId;
  if (!trackedId) return null;

  const routeCrossMap = (
    targetZone: ZoneId,
    titleZh: string,
    title: string,
    stepZh: string,
    step: string
  ) => {
    const curIdx = zDef.regionIndex;
    const tgtIdx = ZONES[targetZone]?.regionIndex;
    if (curIdx && tgtIdx && curIdx !== tgtIdx) {
      const goEast = tgtIdx > curIdx;
      const gate = zDef.portals.find((p) => (goEast ? p.x > 4000 : p.x < 400));
      if (gate) return { x: gate.x, y: gate.y, titleZh, title, stepZh, step };
    }
    return null;
  };

  // 1. Multi-stage Camp Side Quests (from Bramble!)
  if (trackedId in CAMP_SIDE_QUESTS) {
    const cqId = trackedId as keyof typeof CAMP_SIDE_QUESTS;
    const cq = CAMP_SIDE_QUESTS[cqId];
    const stageInfo = getActiveCampStage(save, cqId);
    if (!stageInfo) return null;
    const { stage, index, total } = stageInfo;
    const prog = getCampStageProgress(save, cqId);
    const obj = stage.objective;
    const stepZh = `${cq.titleZh} (${index + 1}/${total}) · ${obj.labelZh} (${prog.current}/${prog.required})`;
    const step = `${cq.title} (${index + 1}/${total}) · ${obj.label} (${prog.current}/${prog.required})`;

    // Special graceful fallback for Princess Wreath Stage 4 if Elia sacrificed herself at Ch.4-2
    const princessGone =
      cqId === 'bramble_princess_wreath' &&
      obj.targetNpcKind === 'princess' &&
      Boolean(sp.completedStages.includes('ch4_2')) &&
      !Boolean(sp.flags?.princessSavedByNeedle);
    const princessReturnedHome =
      cqId === 'bramble_princess_wreath' &&
      obj.targetNpcKind === 'princess' &&
      save.defeatedBosses.includes('cerberus') &&
      Boolean(sp.flags?.princessSavedByNeedle);

    const effZone: ZoneId = princessGone || princessReturnedHome ? 'ashwood' : obj.zone;
    const effNpcKind = princessGone ? 'king' : obj.targetNpcKind;

    if (effZone !== zone) {
      return routeCrossMap(effZone, cq.titleZh, cq.title, stepZh, step);
    }
    if (obj.kind === 'gather' && obj.nodeIds) {
      const nodes = obj.nodeIds
        .filter((id) => !sp.collectedSideNodeIds?.includes(id))
        .map((id) => STORY_NODES[id])
        .filter((n): n is NonNullable<typeof n> => Boolean(n && n.zone === zone));
      if (nodes.length > 0) {
        nodes.sort((a, b) => Math.hypot(a.x - playerX, a.y - playerY) - Math.hypot(b.x - playerX, b.y - playerY));
        return { x: nodes[0].x, y: nodes[0].y, titleZh: cq.titleZh, title: cq.title, stepZh, step };
      }
    }
    if (obj.kind === 'interact_npc' && effNpcKind) {
      if (princessReturnedHome) {
        return { x: 2545, y: 1245, titleZh: cq.titleZh, title: cq.title, stepZh, step };
      }
      const npcProp = zDef.props.find((p) => p.kind === `npc_${effNpcKind}`);
      if (npcProp) return { x: npcProp.x, y: npcProp.y, titleZh: cq.titleZh, title: cq.title, stepZh, step };
    }
    if (stage.hintPoint) {
      return { x: stage.hintPoint.x, y: stage.hintPoint.y, titleZh: cq.titleZh, title: cq.title, stepZh, step };
    }
    return { x: zDef.width / 2, y: zDef.height / 2, titleZh: cq.titleZh, title: cq.title, stepZh, step };
  }

  // 2. World NPC Side Quests (Sir Vane / Seeress Luna / Veteran Bal)
  if (trackedId in SIDE_QUESTS) {
    const sqId = trackedId as keyof typeof SIDE_QUESTS;
    if (!sp.activeSideQuests?.includes(sqId) || sp.completedSideQuests?.includes(sqId)) return null;
    const sq = SIDE_QUESTS[sqId];
    const prog = getSideQuestProgress(save, sq);
    const obj = sq.objectives[0];
    const stepZh = prog.readyToTurnIn
      ? `${sq.titleZh} · 可回報交付`
      : `${sq.titleZh} (${prog.current}/${prog.required})`;
    const step = prog.readyToTurnIn
      ? `${sq.title} · Ready to Turn In`
      : `${sq.title} (${prog.current}/${prog.required})`;

    if (prog.readyToTurnIn) {
      const turnInZone: ZoneId =
        sq.turnInNpc === 'king' ? 'ashwood' : sq.turnInNpc === 'bal' ? 'map_sunscar' : 'map_blossom';
      if (turnInZone !== zone) {
        return routeCrossMap(turnInZone, sq.titleZh, sq.title, stepZh, step);
      }
      const npcProp = zDef.props.find((p) => p.kind === `npc_${sq.turnInNpc}`);
      if (npcProp) return { x: npcProp.x, y: npcProp.y, titleZh: sq.titleZh, title: sq.title, stepZh, step };
    }

    if (obj.kind === 'gather' && obj.nodeIds) {
      const remaining = obj.nodeIds
        .filter((id) => !sp.collectedSideNodeIds?.includes(id))
        .map((id) => STORY_NODES[id])
        .filter((n): n is NonNullable<typeof n> => Boolean(n));
      const inThisZone = remaining.filter((n) => n.zone === zone);
      if (inThisZone.length > 0) {
        inThisZone.sort((a, b) => Math.hypot(a.x - playerX, a.y - playerY) - Math.hypot(b.x - playerX, b.y - playerY));
        return { x: inThisZone[0].x, y: inThisZone[0].y, titleZh: sq.titleZh, title: sq.title, stepZh, step };
      }
      if (remaining.length > 0) {
        return routeCrossMap(remaining[0].zone, sq.titleZh, sq.title, stepZh, step);
      }
    }

    if (obj.zone !== zone) {
      return routeCrossMap(obj.zone, sq.titleZh, sq.title, stepZh, step);
    }
    return { x: zDef.width / 2, y: zDef.height / 2, titleZh: sq.titleZh, title: sq.title, stepZh, step };
  }

  return null;
}

export function getCompassObjective(
  zone: ZoneId,
  playerX: number,
  playerY: number,
  defeatedBosses: string[],
  lang: 'zh' | 'en',
  activeEvent?: { title: string; titleZh: string; x: number; y: number } | null,
  save?: PlayerSaveData,
  enemies?: ReadonlyArray<{ kind: EnemyEntity['kind']; x: number; y: number; hp: number }>
): { title: string; subtitle: string; hint?: string } {
  const dirLabel = (tx: number, ty: number) => {
    const dx = tx - playerX;
    const dy = ty - playerY;
    const steps = Math.max(1, Math.round(Math.hypot(dx, dy) / 14));
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const compassEn =
      angle >= -22.5 && angle < 22.5
        ? 'east'
        : angle >= 22.5 && angle < 67.5
          ? 'SE'
          : angle >= 67.5 && angle < 112.5
            ? 'south'
            : angle >= 112.5 && angle < 157.5
              ? 'SW'
              : angle >= -67.5 && angle < -22.5
                ? 'NE'
                : angle >= -112.5 && angle < -67.5
                  ? 'north'
                  : angle >= -157.5 && angle < -112.5
                    ? 'NW'
                    : 'west';
    const compassZh =
      angle >= -22.5 && angle < 22.5
        ? '東方'
        : angle >= 22.5 && angle < 67.5
          ? '東南方'
          : angle >= 67.5 && angle < 112.5
            ? '南方'
            : angle >= 112.5 && angle < 157.5
              ? '西南方'
              : angle >= -67.5 && angle < -22.5
                ? '東北方'
                : angle >= -112.5 && angle < -67.5
                  ? '北方'
                  : angle >= -157.5 && angle < -112.5
                    ? '西北方'
                    : '西方';
    return lang === 'zh' ? `往${compassZh}約 ${steps} 步` : `${steps} steps ${compassEn}`;
  };

  if (activeEvent) {
    return {
      title: lang === 'zh' ? `📢 隨機事件：${activeEvent.titleZh}` : `📢 Event: ${activeEvent.title}`,
      subtitle: (lang === 'zh' ? '立即馳援領獎！' : 'Rush to assist! ') + dirLabel(activeEvent.x, activeEvent.y),
    };
  }

  // Dynamic Cross-Map Main Story Compass Guidance (always shows exact next actionable step + direction + landmark!)
  if (save) {
    const stage = getCurrentStoryStage(save);
    if (stage) {
      const nextObj = stage.objectives.find((o) => getObjectiveProgress(save, o) < o.required);
      if (nextObj) {
        const cur = getObjectiveProgress(save, nextObj);
        const progTag = `(${cur}/${nextObj.required})`;
        const title =
          lang === 'zh'
            ? `✦ ${nextObj.labelZh} ${progTag}`
            : `✦ ${nextObj.label} ${progTag}`;
        const curRegionIdx = ZONES[zone]?.regionIndex;
        const targetRegionIdx =
          ZONES[nextObj.zone]?.regionIndex ??
          (nextObj.zone === 'great_nest'
            ? 1
            : nextObj.zone === 'elder_forest'
              ? 2
              : nextObj.zone === 'temple_earth'
                ? 3
                : nextObj.zone === 'temple_fire'
                  ? 4
                  : undefined);

        const targetMapName = lang === 'zh' ? ZONES[nextObj.zone]?.nameZh : ZONES[nextObj.zone]?.name;

        if (nextObj.zone !== zone && curRegionIdx && targetRegionIdx && curRegionIdx !== targetRegionIdx) {
          const goEast = targetRegionIdx > curRegionIdx;
          const gate = ZONES[zone].portals.find((p) => (goEast ? p.x > 4000 : p.x < 400));
          const nav = gate ? dirLabel(gate.x, gate.y) : '';
          return {
            title,
            subtitle:
              lang === 'zh'
                ? `👉 走${goEast ? '東邊界門' : '西邊界門'}前往【${targetMapName}】· ${nav}`
                : `👉 Take ${goEast ? 'East Gate' : 'West Gate'} to ${targetMapName} · ${nav}`,
            hint: lang === 'zh' ? '💡 跟隨金色箭嘴前往邊界傳送門過圖' : '💡 Follow golden arrow to Border Gate',
          };
        }

        const guide = getGuidanceOfGraceTarget(zone, playerX, playerY, save, enemies);
        if (guide) {
          const landmark = getSubRegionName(zone, guide.x, guide.y, lang);
          const actionHintZh =
            nextObj.kind === 'kill'
              ? '💡 跟隨金色箭嘴，頭頂帶【✦】的野怪就是主線目標！'
              : nextObj.kind === 'story_trial'
                ? nextObj.trialId === 'ch1_ambush'
                  ? '💡 在【櫻岸哨所】擊退 2 波突襲敵軍解救維恩！'
                  : nextObj.trialId === 'ch2_runes'
                    ? '💡 走近三座石碑依序點亮：【① 🌙 月 ➜ ② 🌸 櫻 ➜ ③ ⭐ 星】！'
                    : nextObj.trialId === 'ch3_altar'
                      ? '💡 站進黃金法陣內抵禦沙暴敵軍直到充能 100%！'
                      : '💡 踩亮北崖・裂谷・硫磺 3 座聖火盆（每座 +18 秒）！'
                : nextObj.kind === 'gather'
                  ? '💡 走近發光主線材料自動採集（看小地圖藍金點）'
                  : nextObj.kind === 'interact_forge'
                    ? '💡 回到營地靠近鍛造砧按互動鍵即可完成'
                    : nextObj.kind === 'interact_npc'
                      ? '💡 走近該人物按互動鍵對話推進主線'
                      : '💡 穿過霧門進入 Boss 戰，奪取王權聖紋！';
          const actionHintEn =
            nextObj.kind === 'kill'
              ? '💡 Follow golden arrow — enemies marked ✦ count!'
              : nextObj.kind === 'gather'
                ? '💡 Walk up to glowing cyan nodes on minimap'
                : nextObj.kind === 'interact_forge'
                  ? '💡 Interact with the Camp Forge Anvil'
                  : nextObj.kind === 'interact_npc'
                    ? '💡 Speak with the marked NPC to advance'
                    : '💡 Enter the Fog Gate to challenge the Boss!';
          return {
            title,
            subtitle:
              lang === 'zh'
                ? `👉 ${dirLabel(guide.x, guide.y)}（${landmark}）`
                : `👉 ${dirLabel(guide.x, guide.y)} (${landmark})`,
            hint: lang === 'zh' ? actionHintZh : actionHintEn,
          };
        }

        return {
          title,
          subtitle: lang === 'zh' ? `👉 目標區域：${targetMapName}` : `👉 Target: ${targetMapName}`,
        };
      }
    }
  }

  if (zone === 'ashwood') {
    if (!defeatedBosses.includes('chicken_king')) {
      return {
        title: lang === 'zh' ? '地圖 ①：討伐巨雞王（小心野外大小守衛！）' : 'Map 1: Slay Big Cock (Avoid Field Sentinels!)',
        subtitle: (lang === 'zh' ? '北上巢穴 ' : 'North Nest · ') + dirLabel(2800, 260),
      };
    }
    return {
      title: lang === 'zh' ? '地圖 ① 通關！前往東境邊界傳送門' : 'Map 1 Cleared! Head to East Border Gate',
      subtitle: (lang === 'zh' ? '進入第二地圖：落櫻古林 ' : 'To Map 2: Blossom · ') + dirLabel(5420, 2240),
    };
  }
  if (zone === 'map_blossom') {
    if (!defeatedBosses.includes('tree_king')) {
      return {
        title: lang === 'zh' ? '地圖 ②：討伐古樹王（避開蒼櫻精靈守衛！）' : 'Map 2: Slay Tree King (Avoid Sentinels!)',
        subtitle: (lang === 'zh' ? '北上聖殿 ' : 'North Sanctum · ') + dirLabel(2920, 260),
      };
    }
    return {
      title: lang === 'zh' ? '地圖 ② 通關！前往東境邊界傳送門' : 'Map 2 Cleared! Head to East Border Gate',
      subtitle: (lang === 'zh' ? '進入第三地圖：荒沙遺跡 ' : 'To Map 3: Sunscar · ') + dirLabel(5420, 2100),
    };
  }
  if (zone === 'map_sunscar') {
    if (!defeatedBosses.includes('beetle_king')) {
      return {
        title: lang === 'zh' ? '地圖 ③：討伐巨角甲蟲王（避開黃金守衛！）' : 'Map 3: Slay Goliathorn (Avoid Sentinels!)',
        subtitle: (lang === 'zh' ? '北上大地神殿 ' : 'North Temple · ') + dirLabel(2920, 260),
      };
    }
    return {
      title: lang === 'zh' ? '地圖 ③ 通關！前往東境邊界傳送門' : 'Map 3 Cleared! Head to East Border Gate',
      subtitle: (lang === 'zh' ? '進入第四地圖：焦土煉獄 ' : 'To Map 4: Caldera · ') + dirLabel(5420, 2100),
    };
  }
  if (zone === 'map_caldera') {
    if (!defeatedBosses.includes('cerberus')) {
      return {
        title: lang === 'zh' ? '地圖 ④：討伐最終 Boss 三頭地獄犬！' : 'Map 4: Slay Final Boss Cerberus!',
        subtitle: (lang === 'zh' ? '東行火焰神殿 ' : 'East Fire Temple · ') + dirLabel(5360, 2100),
      };
    }
    return {
      title: lang === 'zh' ? '四大獨立地圖全制霸！' : 'All 4 Regions Conquered!',
      subtitle: lang === 'zh' ? '可回頭獵殺各地圖的野外大小守衛或組隊打團本！' : 'Hunt roaming Field Sentinels or try Co-op Raids!',
    };
  }
  if (zone === 'great_nest') {
    return {
      title: lang === 'zh' ? '第 1 關 Boss：巨雞王（建議 10 級）' : 'Boss 1: The Big Cock (Rec Lv.10)',
      subtitle: lang === 'zh' ? '先清護衛小雞破+50%防，跳過金光震盪波' : 'Clear guard chicks & jump golden rings',
    };
  }
  if (zone === 'elder_forest') {
    return {
      title: lang === 'zh' ? '第 2 關 Boss：古樹王（建議 15 級）' : 'Boss 2: Grandfather Gnarl (Rec Lv.15)',
      subtitle: lang === 'zh' ? '清綠樹守衛破盾，走位避開巨拳安全道與旋轉彈幕' : 'Clear Green Trees, dodge fist lanes & spiral',
    };
  }
  if (zone === 'temple_earth') {
    return {
      title: lang === 'zh' ? '第 3 關 Boss：巨角甲蟲王（建議 20 級）' : 'Boss 3: Goliathorn (Rec Lv.20)',
      subtitle: lang === 'zh' ? '引誘蓄力衝撞石柱破甲暈眩 3.5 秒輸出 2 倍傷！' : 'Bait charge into pillars for 3.5s 2x stun!',
    };
  }
  if (zone === 'temple_water') {
    return {
      title: lang === 'zh' ? '隱藏神殿：水之神殿・海龍王（建議 18 級）' : 'Hidden Temple: Thalassyr (Rec Lv.18)',
      subtitle: lang === 'zh' ? '點亮 3 座水盤機關升起神橋，跳過漩渦海嘯震波！' : 'Light 3 compass dials to raise the bridge!',
    };
  }
  if (zone === 'evergaol_frost') {
    return {
      title: lang === 'zh' ? '隱藏 Boss：霜刃騎士・瓦爾格（建議 14 級）' : 'Hidden Boss: Frost Knight Varg (Rec Lv.14)',
      subtitle: lang === 'zh' ? '可搖響召魂鈴喚骨灰助戰！閃避寒霜斬＋跳過冰環！' : 'Summon Spirit Ashes to help! Dodge frost dashes & jump ice rings!',
    };
  }
  if (zone === 'catacomb_crypt') {
    return {
      title: lang === 'zh' ? '隱藏地下城：英靈地下墓地（建議 22 級）' : "Hero's Catacomb (Rec Lv.22)",
      subtitle: lang === 'zh' ? '突破火牆陷阱與墓地菁英，討伐深處【黑刃守墓王】！' : 'Brave flame traps & slay the Crypt Warden!',
    };
  }
  if (zone === 'evergaol_blood') {
    return {
      title: lang === 'zh' ? '🩸 鮮血封印監牢 · 拯救獻祭台雪莉公主' : 'Blood Evergaol · Rescue Princess Sherry',
      subtitle: lang === 'zh' ? '擊敗鮮血君王・莫格爾，打破血陣解救祭壇上的雪莉公主！' : 'Defeat Blood Lord Moghr to rescue Princess Sherry on the altar!',
    };
  }
  if (zone === 'ruins_griffin') {
    return {
      title: lang === 'zh' ? '⛈️ 代表關卡：風暴古堡・雷羽獅鷲王（建議 12 級）' : 'Storm Castle: Storm Griffin (Rec Lv.12)',
      subtitle: lang === 'zh' ? '閃避落雷與俯衝斬，勝利解鎖【⚡ 雷羽戰鷹骨灰】！' : 'Dodge lightning & dive slams to claim Stormhawk Ash!',
    };
  }
  if (zone === 'shrine_fox') {
    return {
      title: lang === 'zh' ? '🦊 代表關卡：紅月神社・九尾幻月狐（建議 17 級）' : 'Fox Shrine: Nine-Tail Moon Fox (Rec Lv.17)',
      subtitle: lang === 'zh' ? '穿過狐火彈幕與紅月衝擊波，勝利解鎖【🦊 九尾靈狐骨灰】！' : 'Weave through foxfire & claim Nine-Tail Fox Ash!',
    };
  }
  if (zone === 'pyramid_pharaoh') {
    return {
      title: lang === 'zh' ? '☀️ 代表關卡：黃金金字塔・烈日法老王（建議 23 級）' : 'Sun Pyramid: Sun Pharaoh (Rec Lv.23)',
      subtitle: lang === 'zh' ? '躲開烈日射線與流沙落石，勝利解鎖【🗿 黃金石像兵骨灰】！' : 'Evade solar beams & claim Golden Golem Ash!',
    };
  }
  if (zone === 'dragon_sanctum') {
    return {
      title: lang === 'zh' ? '🐉 龍族遺骸聖道：先斬炎雷雙龍！（建議 28 級）' : 'Dragonbone Vanguard: Slay Both Ancient Drakes!',
      subtitle:
        lang === 'zh'
          ? '擊敗【🔥 紅蓮炎龍】與【⚡ 蒼穹雷龍】，北方即會開啟通往【古龍皇王座】嘅傳送門！'
          : 'Defeat both Fire & Thunder Dragons to unlock the northern portal to Sovereign Drakon!',
    };
  }
  if (zone === 'dragon_throne') {
    return {
      title: lang === 'zh' ? '👑 終極龍王王座：蒼穹滅世古龍皇・德拉貢（建議 30 級）' : 'Sovereign Dragon Throne: Drakon (Rec Lv.30)',
      subtitle:
        lang === 'zh'
          ? '小心 3 秒蒼穹飛空紅圈墜擊同垂直雷電矛！擊敗必掉全職業傳說龍武與龍王冠！'
          : 'Dodge 3s Sky Meteor Crash & vertical Lightning Spears for Legendary Dragon Weapons!',
    };
  }
  return {
    title: lang === 'zh' ? '第 4 關最終 Boss：三頭地獄犬（建議 25 級）' : 'Final Boss 4: Cerberus (Rec Lv.25)',
    subtitle: lang === 'zh' ? '小心三首輪換：烈焰・天雷・冥魂重力吸扯！' : 'Watch 3-head rotation: Fire, Storm, Soul Pull!',
  };
}
