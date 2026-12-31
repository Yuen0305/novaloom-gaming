import type {
  BossId,
  ComputedStats,
  EquipSlot,
  GearItem,
  HeroClassId,
  PlayerSaveData,
  Rarity,
  WeaponId,
  ZoneId,
} from './types';
import { HERO_CLASSES } from './classes';
import { createInitialStoryProgress, unlockBossChapterInStory } from './storyQuests';
import { TALENT_NODES } from './talents';

let uidSeq = 1;
export function nextItemUid(): string {
  uidSeq += 1;
  return `itm_${Date.now().toString(36)}_${uidSeq}`;
}

export interface ItemTemplate {
  id: string;
  name: string;
  nameZh: string;
  slot: EquipSlot;
  weaponType?: WeaponId;
  classReq?: HeroClassId;
  rarity: Rarity;
  levelReq: number;
  appearanceTier?: 1 | 2 | 3;
  sourceZh?: string;
  sourceEn?: string;
  description: string;
  descriptionZh: string;
  stats: GearItem['stats'];
}

export type GradeTier = 'D' | 'C' | 'B' | 'A' | 'S';

export const RARITY_TO_GRADE: Record<Rarity, GradeTier> = {
  common: 'D',
  uncommon: 'C',
  rare: 'B',
  epic: 'A',
  legendary: 'S',
};

export const GRADE_META: Record<GradeTier, { labelZh: string; labelEn: string; color: string; bg: string; rarity: Rarity }> = {
  D: { labelZh: 'D級', labelEn: 'D-Rank', color: '#cfd8dc', bg: 'rgba(38, 50, 56, 0.9)', rarity: 'common' },
  C: { labelZh: 'C級', labelEn: 'C-Rank', color: '#69f0ae', bg: 'rgba(18, 56, 36, 0.9)', rarity: 'uncommon' },
  B: { labelZh: 'B級', labelEn: 'B-Rank', color: '#40c4ff', bg: 'rgba(14, 44, 72, 0.9)', rarity: 'rare' },
  A: { labelZh: 'A級', labelEn: 'A-Rank', color: '#e040fb', bg: 'rgba(54, 18, 72, 0.92)', rarity: 'epic' },
  S: { labelZh: 'S級', labelEn: 'S-Rank', color: '#ffd54f', bg: 'rgba(72, 42, 10, 0.94)', rarity: 'legendary' },
};

export const RARITY_LABELS_ZH: Record<Rarity, string> = {
  common: 'D級・普通',
  uncommon: 'C級・優秀',
  rare: 'B級・精良',
  epic: 'A級・史詩',
  legendary: 'S級・傳說',
};

export const RARITY_LABELS_EN: Record<Rarity, string> = {
  common: 'D-Rank Common',
  uncommon: 'C-Rank Uncommon',
  rare: 'B-Rank Rare',
  epic: 'A-Rank Epic',
  legendary: 'S-Rank Legendary',
};

/** Accurate Grade Tier (C / B / A / S) for every Boss so early Bosses NEVER falsely show as S-Rank! */
export function getBossGrade(bossId: BossId): GradeTier {
  switch (bossId) {
    case 'chicken_king':
    case 'tree_king':
    case 'frost_knight':
      return 'C';
    case 'storm_griffin':
    case 'sea_serpent':
    case 'beetle_king':
      return 'B';
    case 'crypt_warden':
    case 'moon_fox':
    case 'sun_pharaoh':
    case 'cerberus':
      return 'A';
    case 'blood_lord':
    case 'necro_knight':
    case 'dragon_king':
    case 'mimic_boss':
    default:
      return 'S';
  }
}

/** Classifies EVERY monster in the world into S / A / B / C / D Grade! */
export function getMonsterGrade(enemy: {
  kind: string;
  isDragon?: boolean;
  isSentinel?: boolean;
  sentinelLevel?: number;
  isElite?: boolean;
}): GradeTier {
  if (enemy.isDragon || (enemy.isSentinel && (enemy.sentinelLevel ?? 0) >= 32)) return 'S';
  if (
    enemy.isSentinel ||
    enemy.kind === 'mist_reaper' ||
    enemy.kind === 'mist_scorpion'
  ) {
    return 'A';
  }
  if (
    enemy.isElite ||
    enemy.kind === 'whirlwind_elite' ||
    enemy.kind === 'earth_golem_elite' ||
    enemy.kind === 'mist_jackal' ||
    enemy.kind === 'leprechaun_sheamus' ||
    enemy.kind === 'leprechaun_finn'
  ) {
    return 'B';
  }
  if (
    enemy.kind === 'boar' ||
    enemy.kind === 'green_guardian' ||
    enemy.kind === 'water_spirit' ||
    enemy.kind === 'fire_imp'
  ) {
    return 'C';
  }
  return 'D';
}

export const CLASS_LABELS_ZH: Record<HeroClassId, string> = {
  knight: '騎士專屬',
  mage: '法師專屬',
  archer: '弓箭手專屬',
  berserker: '狂戰士專屬',
  priest: '女牧師專屬',
  assassin: '男刺客專屬',
};

export const ITEM_TEMPLATES: Record<string, ItemTemplate> = {
  // ==================== HUMBLE LV.1 STARTER GEAR (PLAIN & BASIC!) ====================
  starter_rusty_sword: {
    id: 'starter_rusty_sword',
    name: 'Worn Iron Shortsword',
    nameZh: '樸素鐵短劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'common',
    levelReq: 1,
    description: 'A humble apprentice blade. Defeat monsters to loot stronger weapons!',
    descriptionZh: '騎士專屬見習鐵劍，透過打怪與通關收集更強裝備！',
    stats: { attack: 8 },
  },
  starter_linen_tunic: {
    id: 'starter_linen_tunic',
    name: 'Plain Cloth Tunic',
    nameZh: '粗布見習衫',
    slot: 'armor',
    classReq: 'knight',
    rarity: 'common',
    levelReq: 1,
    appearanceTier: 1,
    description: 'Simple stitched cloth offering minimal protection.',
    descriptionZh: '騎士見習粗布衫，基礎防護。',
    stats: { maxHp: 12, armor: 2 },
  },
  starter_driftwood_staff: {
    id: 'starter_driftwood_staff',
    name: 'Driftwood Wand',
    nameZh: '枯木學徒杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'common',
    levelReq: 1,
    description: 'A plain wooden staff sparking tiny embers.',
    descriptionZh: '法師專屬簡樸木杖，待你打寶升級。',
    stats: { attack: 9, fireDamage: 4 },
  },
  starter_novice_robe: {
    id: 'starter_novice_robe',
    name: 'Frayed Apprentice Robe',
    nameZh: '舊布法師袍',
    slot: 'armor',
    classReq: 'mage',
    rarity: 'common',
    levelReq: 1,
    appearanceTier: 1,
    description: 'Thin dark fabric worn by novice soul mages.',
    descriptionZh: '法師見習薄布袍。',
    stats: { maxHp: 10, armor: 1 },
  },
  starter_shortbow: {
    id: 'starter_shortbow',
    name: 'Hunting Shortbow',
    nameZh: '樸素木短弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'common',
    levelReq: 1,
    description: 'A basic wooden village bow with modest draw weight.',
    descriptionZh: '弓箭手專屬木製獵弓。',
    stats: { attack: 8, bowDamage: 4 },
  },
  starter_scout_jerkin: {
    id: 'starter_scout_jerkin',
    name: 'Worn Scout Jerkin',
    nameZh: '粗製獵人皮衣',
    slot: 'armor',
    classReq: 'archer',
    rarity: 'common',
    levelReq: 1,
    appearanceTier: 1,
    description: 'Light basic leather tunic for young rangers.',
    descriptionZh: '弓箭手見習皮衣。',
    stats: { maxHp: 12, armor: 2, moveSpeed: 0.02 },
  },
  starter_iron_hatchet: {
    id: 'starter_iron_hatchet',
    name: 'Chipped Iron Hatchet',
    nameZh: '鈍口粗鐵斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'common',
    levelReq: 1,
    description: 'A heavy, chipped starter axe waiting for a true warrior upgrade.',
    descriptionZh: '狂戰士專屬見習鐵斧，靠打寶逐步換上神兵！',
    stats: { attack: 7 },
  },
  starter_pelt_vest: {
    id: 'starter_pelt_vest',
    name: 'Tattered Pelt Vest',
    nameZh: '破舊獸皮甲',
    slot: 'armor',
    classReq: 'berserker',
    rarity: 'common',
    levelReq: 1,
    appearanceTier: 1,
    description: 'Rough animal hides stitched together for early survival.',
    descriptionZh: '狂戰士見習獸皮甲。',
    stats: { maxHp: 18, armor: 2 },
  },

  // ==================== STAGE 1 DROPS: ASHWOOD MEADOW (UNCOMMON GREEN!) ====================
  ashwood_sword: {
    id: 'ashwood_sword',
    name: 'Ashwood Steel Broadsword',
    nameZh: '灰木精鋼闊劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'uncommon',
    levelReq: 3,
    description: 'Well-balanced steel blade looted in Ashwood Meadow.',
    descriptionZh: '騎士專屬 C 級精鋼闊劍。',
    stats: { attack: 22, critChance: 0.04 },
  },
  meadow_ember_rod: {
    id: 'meadow_ember_rod',
    name: 'Ashwood Ember Rod',
    nameZh: '灰木熾火魔杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'uncommon',
    levelReq: 3,
    description: 'Carved hearthwood staff humming with campfire fire.',
    descriptionZh: '法師專屬 C 級熾火魔杖。',
    stats: { attack: 23, fireDamage: 14 },
  },
  meadow_longbow: {
    id: 'meadow_longbow',
    name: 'Ranger Oak Longbow',
    nameZh: '遊俠橡木長弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'uncommon',
    levelReq: 3,
    description: 'Sturdy oak bow favored by Ashwood hunters.',
    descriptionZh: '弓箭手專屬 C 級橡木長弓。',
    stats: { attack: 21, bowDamage: 12, critChance: 0.07 },
  },
  boar_cleaver_axe: {
    id: 'boar_cleaver_axe',
    name: 'Boartusk Cleaver Axe',
    nameZh: '野豬獠牙戰斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'uncommon',
    levelReq: 3,
    description: 'Heavy jagged battle axe forged with wild boar tusks.',
    descriptionZh: '狂戰士專屬 C 級野豬戰斧。',
    stats: { attack: 28, lifesteal: 0.02 },
  },
  meadow_leather_belt: {
    id: 'meadow_leather_belt',
    name: 'Meadow Hunter Belt',
    nameZh: '草原獵手腰帶',
    slot: 'belt',
    rarity: 'uncommon',
    levelReq: 2,
    description: 'Drops from Ashwood Slimes & Boars. Boosts speed & HP.',
    descriptionZh: '草原魔物掉落的實用腰帶，增加血量與跑速。',
    stats: { maxHp: 28, moveSpeed: 0.05, armor: 3 },
  },
  meadow_iron_helm: {
    id: 'meadow_iron_helm',
    name: 'Ashwood Iron Helm',
    nameZh: '灰木鐵頭盔',
    slot: 'helmet',
    rarity: 'uncommon',
    levelReq: 2,
    description: 'Solid iron helm that keeps you alive against elites.',
    descriptionZh: '堅固實用的鐵盔，顯著提升前期生存力。',
    stats: { maxHp: 35, armor: 6 },
  },
  meadow_tunic: {
    id: 'meadow_tunic',
    name: 'Crimson Ranger Armor',
    nameZh: '赤紅遊俠戰鎧',
    slot: 'armor',
    rarity: 'uncommon',
    levelReq: 4,
    appearanceTier: 2,
    description: 'Reinforced ranger mail dropped by Ashwood foes.',
    descriptionZh: '強化遊俠戰鎧，全面提升生命與護甲。',
    stats: { maxHp: 50, armor: 8, attack: 6 },
  },

  // ==================== STAGE 2 DROPS: GREAT NEST & ELITES (RARE BLUE!) ====================
  savage_chickenbone_belt: {
    id: 'savage_chickenbone_belt',
    name: 'Goliathorn Temple Greaves & Belt',
    nameZh: '大地神殿護腿戰靴',
    slot: 'belt',
    rarity: 'epic',
    levelReq: 15,
    appearanceTier: 2,
    description: 'Heavy sandstone-plated greaves & war belt dropped by Goliathorn.',
    descriptionZh: '擊敗大地神殿巨角甲蟲王掉落的專屬護腿戰靴，集齊戰甲即觸發外觀進化！',
    stats: { maxHp: 110, armor: 22, moveSpeed: 0.12, attack: 26 },
  },
  egg_bazooka_might: {
    id: 'egg_bazooka_might',
    name: 'Admin God-Relic: Egg Bazooka',
    nameZh: '👑 管理員最強神武・雞蛋火箭炮',
    slot: 'weapon',
    weaponType: 'egg_bazooka',
    rarity: 'legendary',
    levelReq: 1,
    description: 'Admin-only ultimate weapon. Obliterates all bosses & bypasses every shield!',
    descriptionZh: '僅限管理員持有的最強神武！無視一切護盾與防禦，極致爆裂＋高額吸血！',
    stats: { attack: 260, lifesteal: 0.12, critChance: 0.35 },
  },
  gm_bow: {
    id: 'gm_bow',
    name: 'GM Bow of Precision',
    nameZh: '宗師精準長弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'rare',
    levelReq: 9,
    description: 'Swift feathered longbow with piercing critical shots.',
    descriptionZh: '弓箭手專屬 B 級長弓。',
    stats: { attack: 48, bowDamage: 28, critChance: 0.14 },
  },
  marauder_waraxe: {
    id: 'marauder_waraxe',
    name: 'Marauder Twin-Edge Waraxe',
    nameZh: '掠奪者雙刃巨斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'rare',
    levelReq: 9,
    description: 'Dropped by Whirlwind Marauders. Cleaves through heavy foes.',
    descriptionZh: '狂戰士專屬 B 級雙刃巨斧。',
    stats: { attack: 58, critChance: 0.1, lifesteal: 0.03 },
  },
  knight_runeblade: {
    id: 'knight_runeblade',
    name: 'Nestguard Runeblade',
    nameZh: '秘銀符文長劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'rare',
    levelReq: 9,
    description: 'Gleaming silver blade infused with soul steel.',
    descriptionZh: '騎士專屬 B 級秘銀符文劍。',
    stats: { attack: 50, armor: 8, critChance: 0.08 },
  },
  emerald_plume_helm: {
    id: 'emerald_plume_helm',
    name: 'Emerald Plumed Helm',
    nameZh: '翠羽騎士盔',
    slot: 'helmet',
    classReq: 'knight',
    rarity: 'rare',
    levelReq: 9,
    appearanceTier: 2,
    description: 'Feathered knight helm worn by seasoned champions.',
    descriptionZh: '騎士專屬 B 級翠羽頭盔。',
    stats: { maxHp: 85, armor: 12, moveSpeed: 0.05 },
  },
  leprechaun_charm: {
    id: 'leprechaun_charm',
    name: "Sheamus's Rainbow Clover",
    nameZh: '彩虹幸運四葉草',
    slot: 'relic',
    rarity: 'epic',
    levelReq: 6,
    description: 'Stolen from the Rainbow Pot of Gold! Massive crit & speed.',
    descriptionZh: '從彩虹矮精靈金鍋奪得的稀世珍寶，暴擊與移速狂飆！',
    stats: { critChance: 0.16, moveSpeed: 0.12, attack: 32 },
  },

  // ==================== STAGE 3 DROPS: ELDER FOREST & EARTH TEMPLE (EPIC PURPLE!) ====================
  gnarlheart_staff: {
    id: 'gnarlheart_staff',
    name: 'Gnarlheart Ember Staff',
    nameZh: '古樹之心熾焰杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'epic',
    levelReq: 13,
    description: 'Carved from Grandfather Gnarl. Ignites foes with ancient fire.',
    descriptionZh: '法師專屬 A 級熾焰法杖。',
    stats: { attack: 82, fireDamage: 46, maxHp: 55 },
  },
  gnarl_bark_plate: {
    id: 'gnarl_bark_plate',
    name: 'Elder Blossom Vestment',
    nameZh: '古櫻守護戰甲',
    slot: 'armor',
    rarity: 'epic',
    levelReq: 13,
    appearanceTier: 2,
    description: 'Woven with impervious pink blossom bark.',
    descriptionZh: '以永不凋零的粉櫻樹皮編織的堅韌戰甲。',
    stats: { maxHp: 125, armor: 18, lifesteal: 0.03 },
  },
  earth_golem_relic: {
    id: 'earth_golem_relic',
    name: 'Scarab Sun Medallion',
    nameZh: '聖甲蟲日輪徽章',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 15,
    description: 'Dropped by the Earth Temple Guardian. Crushes boss armor.',
    descriptionZh: '大地神殿菁英守衛掉落的傳說遺物，大幅提升破甲與攻擊。',
    stats: { attack: 64, maxHp: 100, armor: 15, critChance: 0.11 },
  },

  // ==================== STAGE 4 & 5 ENDGAME DROPS (LEGENDARY GOLD!) ====================
  goliath_carapace: {
    id: 'goliath_carapace',
    name: 'Goliathorn Golden Plate',
    nameZh: '巨角甲蟲黃金鎧',
    slot: 'armor',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 16,
    appearanceTier: 3,
    description: 'Gleaming golden shell armor that makes you shine like a champion.',
    descriptionZh: '騎士專屬 S 級王者金甲！',
    stats: { maxHp: 185, armor: 28, attack: 32 },
  },
  goliath_titan_axe: {
    id: 'goliath_titan_axe',
    name: 'Goliathorn Titan Greataxe',
    nameZh: '巨角泰坦碎甲巨斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 16,
    description: 'Colossal golden horn greataxe forged from Goliathorn.',
    descriptionZh: '狂戰士專屬 S 級雙手戰斧，一擊裂地！',
    stats: { attack: 145, critChance: 0.18, lifesteal: 0.07, maxHp: 100 },
  },
  thalassyr_crown: {
    id: 'thalassyr_crown',
    name: 'Crown of Thalassyr',
    nameZh: '海龍王者金冠',
    slot: 'helmet',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 18,
    appearanceTier: 3,
    description: 'Radiant golden sea-king crown with tidal regeneration.',
    descriptionZh: '法師專屬 S 級燦金海王冠。',
    stats: { maxHp: 165, armor: 24, critChance: 0.14, lifesteal: 0.05 },
  },
  thalassyr_tempest_bow: {
    id: 'thalassyr_tempest_bow',
    name: 'Tidal Tempest Longbow',
    nameZh: '海龍怒濤傳說神弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 18,
    description: 'Legendary sea-serpent bow firing hurricane arrows.',
    descriptionZh: '弓箭手專屬 S 級傳說長弓！',
    stats: { attack: 138, bowDamage: 65, critChance: 0.22 },
  },
  cerberus_soulblade: {
    id: 'cerberus_soulblade',
    name: 'Soulfang of Cerberus',
    nameZh: '地獄犬噬魂神劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 20,
    description: 'Forged from the three-headed hellhound. Ultimate Soul relic.',
    descriptionZh: '騎士專屬 S 級噬魂神劍！',
    stats: { attack: 175, critChance: 0.22, lifesteal: 0.09, maxHp: 140 },
  },
  // ==================== ELDEN RING EXPANSION DUNGEON RELICS ====================
  frost_knight_talisman: {
    id: 'frost_knight_talisman',
    name: 'Rimeblade Evergaol Talisman',
    nameZh: '永霜封印監牢護符',
    slot: 'relic',
    rarity: 'epic',
    levelReq: 12,
    description: 'Claimed from Frost Knight Varg in the Evergaol. Boosts Crit, Speed & Armor.',
    descriptionZh: '擊敗【霜刃封印監牢・瓦爾格】獲得的永霜護符，強化暴擊、跑速與防禦！',
    stats: { attack: 32, critChance: 0.14, moveSpeed: 0.1, armor: 14, maxHp: 85 },
  },
  crypt_warden_armor: {
    id: 'crypt_warden_armor',
    name: 'Catacomb Death-Knight Seal',
    nameZh: '英靈地下墓地・冥鐵聖紋遺物',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 20,
    description: 'Ancient tomb relic guarded by the Crypt Warden. Massive defense & vigor.',
    descriptionZh: '通關【英靈地下墓地】獲得的冥鐵聖紋遺物，大幅強化生命、護甲與攻勢（不佔用主線套裝位）！',
    stats: { maxHp: 210, armor: 36, attack: 48, critChance: 0.08 },
  },
  sea_serpent_relic: {
    id: 'sea_serpent_relic',
    name: 'Abyssal Pearl of Thalassyr',
    nameZh: '海龍王・深淵海神寶珠',
    slot: 'relic',
    rarity: 'epic',
    levelReq: 18,
    description: 'Tidal pearl claimed from Thalassyr in the Water Temple. Boosts Crit, HP & Lifesteal.',
    descriptionZh: '擊敗水之神殿【海龍王 Thalassyr】掉落的深淵遺物，強化生命、暴擊與吸血！',
    stats: { maxHp: 145, armor: 18, critChance: 0.12, lifesteal: 0.04 },
  },
  blood_lord_sigil: {
    id: 'blood_lord_sigil',
    name: "Lord of Blood's Exultation Sigil",
    nameZh: '鮮血君王的歡愉魔印',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '鮮血封印監牢 / 終局團本 V',
    sourceEn: 'Blood Evergaol / Endgame Raid V',
    description: 'Supreme post-game talisman from Blood Lord Moghr. Huge ATK, Crit & Lifesteal!',
    descriptionZh: '擊敗終局隱藏 Boss【鮮血君王・莫格爾】獲得的頂級魔印，極高吸血＋暴擊＋攻擊！',
    stats: { attack: 92, critChance: 0.2, lifesteal: 0.09, maxHp: 180, moveSpeed: 0.08 },
  },

  // ==================== MULTI-CLASS TIERED BOSS & RAID GEAR EXPANSION ====================
  // --- Boss ① 巨雞王 (精良 Rare — 職業專屬進階武器＋精良飾品) ---
  rare_mage_feather_staff: {
    id: 'rare_mage_feather_staff',
    name: 'Gilded Feather Pyromancy Staff',
    nameZh: '金羽炎爆魔杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'rare',
    levelReq: 9,
    sourceZh: '巨雞王（第 1 關）',
    sourceEn: 'The Big Cock (Boss 1)',
    description: 'Rare pyromancy staff woven with golden rooster feathers.',
    descriptionZh: '以接羽君王金羽煉製的精良法杖，大幅強化火球與暴擊。',
    stats: { attack: 52, fireDamage: 30, critChance: 0.1 },
  },
  rare_knight_crest_shieldblade: {
    id: 'rare_knight_crest_shieldblade',
    name: 'Grafted Talon Knight Sword',
    nameZh: '接羽騎士護衛長劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'rare',
    levelReq: 9,
    sourceZh: '巨雞王（第 1 關）',
    sourceEn: 'The Big Cock (Boss 1)',
    description: 'Balanced rare knight sword forged for frontline tanking & counters.',
    descriptionZh: '為騎士前排格擋與反擊打造的精良戰劍，兼顧高攻與護甲。',
    stats: { attack: 54, armor: 10, maxHp: 45, critChance: 0.08 },
  },
  rare_archer_gale_bow: {
    id: 'rare_archer_gale_bow',
    name: 'Featherwind Recurve Bow',
    nameZh: '羽風反曲獵弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'rare',
    levelReq: 9,
    sourceZh: '巨雞王（第 1 關）',
    sourceEn: 'The Big Cock (Boss 1)',
    description: 'Swift rare recurve bow with agile draw speed and high crit.',
    descriptionZh: '輕盈凌厲的精良反曲弓，提供高暴擊與移速加成。',
    stats: { attack: 50, bowDamage: 30, critChance: 0.15, moveSpeed: 0.05 },
  },
  rare_berserker_rooster_axe: {
    id: 'rare_berserker_rooster_axe',
    name: 'Spurred Fury Battleaxe',
    nameZh: '距爪狂怒重斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'rare',
    levelReq: 9,
    sourceZh: '巨雞王（第 1 關）',
    sourceEn: 'The Big Cock (Boss 1)',
    description: 'Brutal rare waraxe with serrated spurs that drink enemy blood.',
    descriptionZh: '鋸齒距爪打造的精良狂戰巨斧，重劈附帶吸血回復。',
    stats: { attack: 62, lifesteal: 0.04, maxHp: 35, critChance: 0.1 },
  },
  rare_feather_war_charm: {
    id: 'rare_feather_war_charm',
    name: 'Golden Plume Vanguard Charm',
    nameZh: '金羽先鋒護符',
    slot: 'relic',
    rarity: 'rare',
    levelReq: 9,
    sourceZh: '巨雞王 / 副本 I',
    sourceEn: 'Big Cock / Raid I',
    description: 'Rare universal charm boosting movement speed and critical strikes.',
    descriptionZh: '全職業通用的精良先鋒護符，提升攻擊、暴擊與機動性。',
    stats: { attack: 22, critChance: 0.08, moveSpeed: 0.06, maxHp: 45 },
  },

  // --- Boss ② 古樹王 (史詩 Epic — 4 職業專屬戰甲上衣) ---
  epic_knight_blossom_plate: {
    id: 'epic_knight_blossom_plate',
    name: 'Elder Sakura Paladin Plate',
    nameZh: '古櫻聖殿重板甲',
    slot: 'armor',
    classReq: 'knight',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    sourceZh: '古樹王（第 2 關）',
    sourceEn: 'Elder Tree (Boss 2)',
    description: 'Epic knight plate reinforced with living cherry-heart steel.',
    descriptionZh: '騎士專屬史詩重板甲，兼具極高生命、堅實護甲與穩定反擊。',
    stats: { maxHp: 165, armor: 26, attack: 18, lifesteal: 0.03 },
  },
  epic_mage_moon_robe: {
    id: 'epic_mage_moon_robe',
    name: 'Moonlit Astral Blossom Robe',
    nameZh: '月影星織秘法袍',
    slot: 'armor',
    classReq: 'mage',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    sourceZh: '古樹王（第 2 關）',
    sourceEn: 'Elder Tree (Boss 2)',
    description: 'Epic sorcerer vestments brimming with lunar fire resonance.',
    descriptionZh: '法師專屬史詩秘法袍，大幅增幅火球傷害與元素暴擊。',
    stats: { maxHp: 110, armor: 14, attack: 28, fireDamage: 42, critChance: 0.08 },
  },
  epic_archer_wind_cloak: {
    id: 'epic_archer_wind_cloak',
    name: 'Sakura Gale Falcon Cloak',
    nameZh: '落櫻疾風獵鷹披風',
    slot: 'armor',
    classReq: 'archer',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    sourceZh: '古樹王（第 2 關）',
    sourceEn: 'Elder Tree (Boss 2)',
    description: 'Epic ranger mantle crafted for relentless kiting and precision crits.',
    descriptionZh: '弓箭手專屬史詩披風，顯著提升箭矢威力、移速與暴擊率。',
    stats: { maxHp: 115, armor: 15, attack: 24, bowDamage: 38, critChance: 0.11, moveSpeed: 0.07 },
  },
  epic_berserker_wolf_mail: {
    id: 'epic_berserker_wolf_mail',
    name: 'Bloodwolf Totem Warharness',
    nameZh: '血狼圖騰狂戰甲',
    slot: 'armor',
    classReq: 'berserker',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    sourceZh: '古樹王（第 2 關）',
    sourceEn: 'Elder Tree (Boss 2)',
    description: 'Epic berserker harness soaked in wild forest bloodlust.',
    descriptionZh: '狂戰士專屬史詩戰鎧，狂暴提升攻擊力、生命與吸血回復！',
    stats: { maxHp: 155, armor: 18, attack: 34, lifesteal: 0.05, critChance: 0.06 },
  },

  // --- 隱藏監牢 ① 霜刃騎士 (史詩 Epic — 4 職業專屬寒霜流派武器) ---
  epic_knight_frostblade: {
    id: 'epic_knight_frostblade',
    name: 'Rimefang Claymore',
    nameZh: '永霜冰牙大劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'epic',
    levelReq: 14,
    sourceZh: '霜刃封印監牢',
    sourceEn: 'Frost Evergaol',
    description: 'Epic frost-forged knight blade that chills foes to the bone.',
    descriptionZh: '霜刃騎士遺落的史詩寒霜騎士劍，高暴擊且兼顧防禦。',
    stats: { attack: 88, armor: 14, critChance: 0.13, maxHp: 60 },
  },
  epic_mage_rime_staff: {
    id: 'epic_mage_rime_staff',
    name: 'Glacial Starfire Staff',
    nameZh: '寒星雙焰法杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'epic',
    levelReq: 14,
    sourceZh: '霜刃封印監牢',
    sourceEn: 'Frost Evergaol',
    description: 'Epic dual-element staff fusing frostbite and arcane flame.',
    descriptionZh: '融合寒星與烈焰的史詩法杖，法術爆發與暴擊雙雙躍升。',
    stats: { attack: 86, fireDamage: 52, critChance: 0.14, moveSpeed: 0.05 },
  },
  epic_archer_glacier_bow: {
    id: 'epic_archer_glacier_bow',
    name: 'Glacier Piercer Longbow',
    nameZh: '冰川貫日長弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'epic',
    levelReq: 14,
    sourceZh: '霜刃封印監牢',
    sourceEn: 'Frost Evergaol',
    description: 'Epic frost-sinew longbow firing razor-sharp glacial arrows.',
    descriptionZh: '寒冰弓弦打造的史詩長弓，擁有頂尖貫穿暴擊與精準火力。',
    stats: { attack: 84, bowDamage: 50, critChance: 0.18, moveSpeed: 0.06 },
  },
  epic_berserker_frost_axe: {
    id: 'epic_berserker_frost_axe',
    name: 'Frostgiant Cleaver',
    nameZh: '霜巨魔裂冰巨斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'epic',
    levelReq: 14,
    sourceZh: '霜刃封印監牢',
    sourceEn: 'Frost Evergaol',
    description: 'Massive epic ice-forged greataxe with devastating stagger weight.',
    descriptionZh: '重若千鈞的史詩裂冰戰斧，破甲斬擊威力驚人！',
    stats: { attack: 98, maxHp: 75, critChance: 0.12, lifesteal: 0.04 },
  },

  // --- Boss ③ 巨角甲蟲王 (史詩 Epic — 4 職業專屬護腿戰靴) ---
  epic_knight_scarab_greaves: {
    id: 'epic_knight_scarab_greaves',
    name: 'Scarab Bulwark Greaves',
    nameZh: '聖甲蟲黃金重腿甲',
    slot: 'belt',
    classReq: 'knight',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    sourceZh: '巨角甲蟲王（第 3 關）',
    sourceEn: 'Goliathorn (Boss 3)',
    description: 'Epic golden carapace greaves forged for immovable knights.',
    descriptionZh: '騎士專屬史詩重腿甲，大幅堆疊護甲、血量與穩健攻勢。',
    stats: { maxHp: 145, armor: 28, attack: 26, moveSpeed: 0.08 },
  },
  epic_mage_sun_sash: {
    id: 'epic_mage_sun_sash',
    name: 'Sunscar Arcane Sash',
    nameZh: '日輪秘法聖帶',
    slot: 'belt',
    classReq: 'mage',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    sourceZh: '巨角甲蟲王（第 3 關）',
    sourceEn: 'Goliathorn (Boss 3)',
    description: 'Epic sunlit sorcerer sash empowering explosive spellcraft.',
    descriptionZh: '法師專屬史詩秘法腰帶，強化火焰爆發、暴擊與施法走位。',
    stats: { maxHp: 95, armor: 15, attack: 34, fireDamage: 48, critChance: 0.1, moveSpeed: 0.1 },
  },
  epic_archer_dune_boots: {
    id: 'epic_archer_dune_boots',
    name: 'Sunscar Mirage Boots',
    nameZh: '荒沙逐風神行靴',
    slot: 'belt',
    classReq: 'archer',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    sourceZh: '巨角甲蟲王（第 3 關）',
    sourceEn: 'Goliathorn (Boss 3)',
    description: 'Epic desert-strider boots granting unmatched kiting speed.',
    descriptionZh: '弓箭手專屬史詩戰靴，提供全遊戲頂尖跑速、弓傷與暴擊！',
    stats: { maxHp: 100, armor: 16, attack: 30, bowDamage: 44, critChance: 0.13, moveSpeed: 0.16 },
  },
  epic_berserker_titan_belt: {
    id: 'epic_berserker_titan_belt',
    name: 'Goliathorn Warlord Belt',
    nameZh: '泰坦碎地狂戰腰帶',
    slot: 'belt',
    classReq: 'berserker',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    sourceZh: '巨角甲蟲王（第 3 關）',
    sourceEn: 'Goliathorn (Boss 3)',
    description: 'Epic champion belt channeling Goliathorn raw charging strength.',
    descriptionZh: '狂戰士專屬史詩戰腰，爆發巨額攻擊、生命與嗜血回復！',
    stats: { maxHp: 140, armor: 20, attack: 42, lifesteal: 0.05, moveSpeed: 0.1 },
  },

  // --- 水之神殿 / 英靈地下墓地 (史詩 & 傳說流派防具/遺物) ---
  epic_tidal_greaves: {
    id: 'epic_tidal_greaves',
    name: 'Abyssal Current Boots',
    nameZh: '深淵潮汐疾行戰靴',
    slot: 'belt',
    rarity: 'epic',
    levelReq: 18,
    sourceZh: '水之神殿 / 團本 IV',
    sourceEn: 'Water Temple / Raid IV',
    description: 'All-class epic tidal boots with high evasion speed and leech.',
    descriptionZh: '全職業通用的史詩水神戰靴，跑速＋吸血＋暴擊流派首選！',
    stats: { maxHp: 115, armor: 18, moveSpeed: 0.15, critChance: 0.1, lifesteal: 0.03 },
  },
  leg_crypt_knight_plate: {
    id: 'leg_crypt_knight_plate',
    name: 'Death-Knight Obsidian Plate',
    nameZh: '英靈冥鐵黑耀重甲',
    slot: 'armor',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '英靈地下墓地 / 團本 II',
    sourceEn: 'Hero Catacomb / Raid II',
    description: 'Legendary knight armor forged from immortal catacomb steel.',
    descriptionZh: '騎士專屬傳說重鎧！超高防禦＋生命＋戰神反擊威力。',
    stats: { maxHp: 245, armor: 42, attack: 46, critChance: 0.08, lifesteal: 0.04 },
  },
  leg_crypt_mage_shroud: {
    id: 'leg_crypt_mage_shroud',
    name: 'Archlich Astral Shroud',
    nameZh: '星靈大法師魂織袍',
    slot: 'armor',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '英靈地下墓地 / 團本 II',
    sourceEn: 'Hero Catacomb / Raid II',
    description: 'Legendary astral robe multiplying fire & arcane destruction.',
    descriptionZh: '法師專屬傳說法袍！極致火球傷害、高暴擊與輕盈步法。',
    stats: { maxHp: 170, armor: 24, attack: 58, fireDamage: 72, critChance: 0.14, moveSpeed: 0.06 },
  },
  leg_crypt_archer_mantle: {
    id: 'leg_crypt_archer_mantle',
    name: 'Phantom Marksman Mantle',
    nameZh: '幽影神射手戰斗篷',
    slot: 'armor',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '英靈地下墓地 / 團本 II',
    sourceEn: 'Hero Catacomb / Raid II',
    description: 'Legendary ranger shroud woven from ghostly starlight silk.',
    descriptionZh: '弓箭手專屬傳說斗篷！超高暴擊、箭傷與疾風移速。',
    stats: { maxHp: 175, armor: 25, attack: 54, bowDamage: 68, critChance: 0.18, moveSpeed: 0.1 },
  },
  leg_crypt_berserker_harness: {
    id: 'leg_crypt_berserker_harness',
    name: 'Immortal Warwolf Harness',
    nameZh: '不朽冥狼狂戰鎧',
    slot: 'armor',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '英靈地下墓地 / 團本 II',
    sourceEn: 'Hero Catacomb / Raid II',
    description: 'Legendary warharness radiating terrifying crimson warlord fury.',
    descriptionZh: '狂戰士專屬傳說重鎧！恐怖攻擊力＋吸血續航＋霸體生命。',
    stats: { maxHp: 230, armor: 30, attack: 68, lifesteal: 0.08, critChance: 0.1 },
  },

  // --- Boss ④ 三頭地獄犬 (傳說 Legendary — 4 職業終極頭冠 + 傳說法杖) ---
  leg_knight_soulcrown_helm: {
    id: 'leg_knight_soulcrown_helm',
    name: 'Eternal Soulcrown Paladin Helm',
    nameZh: '永恆魂冠・聖騎士王盔',
    slot: 'helmet',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '三頭地獄犬（第 4 關）',
    sourceEn: 'Cerberus (Boss 4)',
    description: 'Legendary knight crown completing the 4/4 Evolved Soulcrown Set!',
    descriptionZh: '騎士專屬傳說頭冠！集齊 4/4 立即覺醒選角右圖完整王者外觀！',
    stats: { maxHp: 210, armor: 34, attack: 38, critChance: 0.12, lifesteal: 0.05 },
  },
  leg_mage_astral_diadem: {
    id: 'leg_mage_astral_diadem',
    name: 'Eternal Soulcrown Astral Diadem',
    nameZh: '永恆魂冠・星界大法師冠',
    slot: 'helmet',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '三頭地獄犬（第 4 關）',
    sourceEn: 'Cerberus (Boss 4)',
    description: 'Legendary mage crown completing the 4/4 Evolved Soulcrown Set!',
    descriptionZh: '法師專屬傳說頭冠！集齊 4/4 立即覺醒選角右圖完整暗夜大法師外觀！',
    stats: { maxHp: 155, armor: 22, attack: 48, fireDamage: 65, critChance: 0.16, lifesteal: 0.04 },
  },
  leg_archer_eclipse_hood: {
    id: 'leg_archer_eclipse_hood',
    name: 'Eternal Soulcrown Eclipse Hood',
    nameZh: '永恆魂冠・蝕月神射手冠帽',
    slot: 'helmet',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '三頭地獄犬（第 4 關）',
    sourceEn: 'Cerberus (Boss 4)',
    description: 'Legendary archer hood completing the 4/4 Evolved Soulcrown Set!',
    descriptionZh: '弓箭手專屬傳說冠帽！集齊 4/4 立即覺醒選角右圖完整神射手外觀！',
    stats: { maxHp: 160, armor: 22, attack: 44, bowDamage: 60, critChance: 0.2, moveSpeed: 0.08 },
  },
  leg_berserker_wolfking_helm: {
    id: 'leg_berserker_wolfking_helm',
    name: 'Eternal Soulcrown Wolfking Helm',
    nameZh: '永恆魂冠・煉獄狼王骨角盔',
    slot: 'helmet',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    sourceZh: '三頭地獄犬（第 4 關）',
    sourceEn: 'Cerberus (Boss 4)',
    description: 'Legendary berserker wolf-skull crown completing the 4/4 Evolved Set!',
    descriptionZh: '狂戰士專屬傳說狼骨王盔！集齊 4/4 立即覺醒選角右圖完整狼王外觀！',
    stats: { maxHp: 205, armor: 26, attack: 56, critChance: 0.14, lifesteal: 0.07 },
  },
  leg_mage_hellfire_scepter: {
    id: 'leg_mage_hellfire_scepter',
    name: 'Cerberus Hellstar Scepter',
    nameZh: '地獄犬星炎滅世權杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 22,
    sourceZh: '三頭地獄犬 / 團本 III',
    sourceEn: 'Cerberus / Raid III',
    description: 'Legendary hellfire staff burning with Cerberus three-headed fury.',
    descriptionZh: '法師終極傳說神杖！三首獄炎加持，火球傷害登峰造極！',
    stats: { attack: 168, fireDamage: 92, critChance: 0.2, maxHp: 120, lifesteal: 0.06 },
  },

  // --- 終局隱藏 Boss 鮮血君王 & 終局團本 V (最高階傳說 4 職業鮮血王朝神武！) ---
  leg_knight_blood_greatsword: {
    id: 'leg_knight_blood_greatsword',
    name: 'Blood Dynasty Sacred Greatsword',
    nameZh: '鮮血王朝・誓約屠神大劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '鮮血君王 / 終局團本 V',
    sourceEn: 'Blood Lord / Endgame Raid V',
    description: 'Supreme endgame knight greatsword pulsing with crimson NIHIL power.',
    descriptionZh: '騎士最高階傳說神兵！兼備破甲、極高吸血與聖血重斬威力！',
    stats: { attack: 205, armor: 24, critChance: 0.24, lifesteal: 0.1, maxHp: 165 },
  },
  leg_mage_crimson_staff: {
    id: 'leg_mage_crimson_staff',
    name: 'Crimson Bloodstar Staff',
    nameZh: '猩紅血星・滅世魔導杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '鮮血君王 / 終局團本 V',
    sourceEn: 'Blood Lord / Endgame Raid V',
    description: 'Supreme endgame sorcerer staff raining crimson bloodfire meteors.',
    descriptionZh: '法師最高階傳說魔杖！猩紅星炎爆發與極致暴擊火力！',
    stats: { attack: 198, fireDamage: 115, critChance: 0.25, lifesteal: 0.08, maxHp: 135 },
  },
  leg_archer_bloodmoon_bow: {
    id: 'leg_archer_bloodmoon_bow',
    name: 'Bloodmoon Soulpiercer Bow',
    nameZh: '血月貫魂・弑神長弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '鮮血君王 / 終局團本 V',
    sourceEn: 'Blood Lord / Endgame Raid V',
    description: 'Supreme endgame bow firing unstoppable crimson moonlight bolts.',
    descriptionZh: '弓箭手最高階傳說神弓！恐怖暴擊率、貫穿弓傷與疾風走位！',
    stats: { attack: 195, bowDamage: 108, critChance: 0.3, moveSpeed: 0.1, lifesteal: 0.07 },
  },
  leg_berserker_nihil_axe: {
    id: 'leg_berserker_nihil_axe',
    name: 'Moghr NIHIL Twin-Cleaver',
    nameZh: '莫格爾・虛無鮮血屠神斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '鮮血君王 / 終局團本 V',
    sourceEn: 'Blood Lord / Endgame Raid V',
    description: 'Supreme endgame berserker greataxe drinking blood on every cleave.',
    descriptionZh: '狂戰士最高階傳說巨斧！全遊戲頂尖攻擊力＋狂暴嗜血回復！',
    stats: { attack: 222, critChance: 0.22, lifesteal: 0.12, maxHp: 180 },
  },

  // ==================== 4 NEW REPRESENTATIVE BOSS STAGES GEAR (RARE -> EPIC -> LEGENDARY!) ====================
  storm_griffin_charm: {
    id: 'storm_griffin_charm',
    name: 'Stormhawk Talon Crest',
    nameZh: '風暴獅鷲・雷羽疾風護符',
    slot: 'relic',
    rarity: 'epic',
    levelReq: 12,
    sourceZh: '風暴古堡廢墟（雷羽獅鷲王）',
    sourceEn: 'Storm Castle Ruins (Storm Griffin)',
    description: 'Epic wind-charged talisman boosting movement speed, crit & attack!',
    descriptionZh: '擊敗【風暴古堡廢墟・雷羽獅鷲王】掉落的史詩遺物，極致移速＋暴擊強化！',
    stats: { attack: 36, critChance: 0.14, moveSpeed: 0.14, maxHp: 75 },
  },
  moon_fox_magatama: {
    id: 'moon_fox_magatama',
    name: 'Crimson Nine-Tail Magatama',
    nameZh: '紅月九尾・幻境勾玉',
    slot: 'relic',
    rarity: 'epic',
    levelReq: 17,
    sourceZh: '紅月狐妖神社（九尾幻月狐）',
    sourceEn: 'Crimson Fox Shrine (Moon Fox)',
    description: 'Mystic crimson magatama amplifying elemental damage, crit & lifesteal.',
    descriptionZh: '擊敗【紅月狐妖神社・九尾幻月狐】掉落的史詩遺物，大幅強化火傷／弓傷與吸血！',
    stats: { attack: 48, fireDamage: 40, bowDamage: 36, critChance: 0.16, lifesteal: 0.05 },
  },
  sun_pharaoh_plate: {
    id: 'sun_pharaoh_plate',
    name: 'Sun Pharaoh Solar Regalia',
    nameZh: '烈日法老・黃金太陽神鎧',
    slot: 'armor',
    rarity: 'legendary',
    levelReq: 23,
    appearanceTier: 3,
    sourceZh: '黃金太陽金字塔 / 團本 VI',
    sourceEn: 'Sun Pyramid / Raid VI',
    description: 'All-class legendary solar armor radiating blinding golden radiance.',
    descriptionZh: '全職業通用的傳說黃金神鎧！超高護甲、生命、攻擊與暴擊！',
    stats: { maxHp: 240, armor: 38, attack: 55, critChance: 0.12, moveSpeed: 0.06 },
  },
  // ==================== DRAGON CLAN LEGENDARY GEAR FOR EVERY CLASS (龍甲、龍弓、龍劍、龍杖、龍斧!) ====================
  dragon_heart_relic: {
    id: 'dragon_heart_relic',
    name: 'Heart of the Last Six Dragons',
    nameZh: '🐉 最後六龍・龍王遺恨心核',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 28,
    sourceZh: '特殊龍族關卡：龍族末王',
    sourceEn: 'Dragon Sanctuary: Last Dragon King',
    description: 'Apex Dragon relic forged from the Last Dragon King. Huge ATK, HP, Crit & Lifesteal!',
    descriptionZh: '擊敗【龍族遺骸聖峰・龍族末王】獲得的終極龍族遺物，火雷雙威全面暴漲！',
    stats: { attack: 118, maxHp: 245, armor: 28, critChance: 0.24, lifesteal: 0.1, moveSpeed: 0.1 },
  },
  dragon_king_crown: {
    id: 'dragon_king_crown',
    name: 'Horned Crown of the Dragon King',
    nameZh: '🐉 龍王逆鱗黃金戰冠',
    slot: 'helmet',
    rarity: 'legendary',
    levelReq: 28,
    appearanceTier: 3,
    sourceZh: '特殊龍族關卡：龍族末王',
    sourceEn: 'Dragon Sanctuary: Last Dragon King',
    description: 'All-class legendary dragon-horned crown pulsing with fire & thunder.',
    descriptionZh: '全職業通用的傳說龍王戰冠，鑲嵌紅蓮與蒼雷龍晶，戰力封頂！',
    stats: { maxHp: 225, armor: 36, attack: 58, critChance: 0.18, lifesteal: 0.06 },
  },
  dragon_scale_greaves: {
    id: 'dragon_scale_greaves',
    name: 'Thunderdrake Scale Greaves',
    nameZh: '🐉 蒼雷古龍鱗步戰靴',
    slot: 'belt',
    rarity: 'legendary',
    levelReq: 24,
    appearanceTier: 3,
    sourceZh: '殘存六龍：雷龍／龍族聖峰',
    sourceEn: 'Surviving Dragons / Dragon Peak',
    description: 'Legendary dragon-scale greaves infused with thunderdrake agility.',
    descriptionZh: '以蒼雷古龍鱗片鍛造的傳說龍靴，提供極高移速、護甲與暴擊！',
    stats: { maxHp: 170, armor: 30, attack: 44, critChance: 0.14, moveSpeed: 0.16 },
  },
  dragon_knight_armor: {
    id: 'dragon_knight_armor',
    name: 'Obsidian Dragonscale Paladin Plate',
    nameZh: '🐉 黑曜龍鱗・聖騎士龍甲',
    slot: 'armor',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 25,
    appearanceTier: 3,
    sourceZh: '殘存六龍／龍族遺骸聖峰',
    sourceEn: 'Surviving Dragons / Dragon Peak',
    description: 'Legendary knight Dragon Armor forged from impenetrable obsidian dragon scales.',
    descriptionZh: '騎士專屬【傳說龍甲】！極致高護甲、巨額生命與龍威反擊威力！',
    stats: { maxHp: 280, armor: 48, attack: 52, critChance: 0.1, lifesteal: 0.05 },
  },
  dragon_mage_armor: {
    id: 'dragon_mage_armor',
    name: 'Stormflame Dragonwing Archrobe',
    nameZh: '🐉 蒼雷龍翼・大魔導龍袍',
    slot: 'armor',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 25,
    appearanceTier: 3,
    sourceZh: '殘存六龍／龍族遺骸聖峰',
    sourceEn: 'Surviving Dragons / Dragon Peak',
    description: 'Legendary mage Dragon Armor woven with fire-drake & thunder-drake wing silk.',
    descriptionZh: '法師專屬【傳說龍袍】！火球傷害狂飆＋高額元素暴擊與移速！',
    stats: { maxHp: 195, armor: 28, attack: 64, fireDamage: 96, critChance: 0.16, moveSpeed: 0.08 },
  },
  dragon_archer_armor: {
    id: 'dragon_archer_armor',
    name: 'Galedrake Scale Ranger Mail',
    nameZh: '🐉 風雷龍鱗・神射手龍甲',
    slot: 'armor',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 25,
    appearanceTier: 3,
    sourceZh: '殘存六龍／龍族遺骸聖峰',
    sourceEn: 'Surviving Dragons / Dragon Peak',
    description: 'Legendary archer Dragon Armor granting blistering draw speed & crit precision.',
    descriptionZh: '弓箭手專屬【傳說龍甲】！頂尖弓箭傷害、暴擊率與疾風走位！',
    stats: { maxHp: 200, armor: 30, attack: 60, bowDamage: 92, critChance: 0.22, moveSpeed: 0.12 },
  },
  dragon_berserker_armor: {
    id: 'dragon_berserker_armor',
    name: 'Crimson Dragonblood Warplate',
    nameZh: '🐉 紅蓮龍血・狂戰士龍甲',
    slot: 'armor',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 25,
    appearanceTier: 3,
    sourceZh: '殘存六龍／龍族遺骸聖峰',
    sourceEn: 'Surviving Dragons / Dragon Peak',
    description: 'Legendary berserker Dragon Armor pulsing with boiling crimson dragon blood.',
    descriptionZh: '狂戰士專屬【傳說龍甲】！恐怖攻擊力＋高額龍血吸血＋厚重生命！',
    stats: { maxHp: 265, armor: 34, attack: 78, lifesteal: 0.1, critChance: 0.12 },
  },
  dragon_knight_greatsword: {
    id: 'dragon_knight_greatsword',
    name: 'Dragonking Inverse-Scale Greatsword',
    nameZh: '🐉 龍王逆鱗・炎雷聖大劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 28,
    sourceZh: '龍族遺骸聖峰：龍族末王',
    sourceEn: 'Dragon Sanctuary: Dragon King',
    description: 'Apex knight Dragon Sword forged from the Dragon King inverse scale.',
    descriptionZh: '騎士終極【傳說龍劍】！全遊戲最強攻防一體龍炎大劍！',
    stats: { attack: 238, armor: 34, critChance: 0.26, lifesteal: 0.11, maxHp: 215 },
  },
  dragon_mage_staff: {
    id: 'dragon_mage_staff',
    name: 'Twin-Drake Fire & Thunder Scepter',
    nameZh: '🐉 炎雷雙龍・滅世龍杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 28,
    sourceZh: '龍族遺骸聖峰：龍族末王',
    sourceEn: 'Dragon Sanctuary: Dragon King',
    description: 'Apex mage Dragon Staff channeling both Crimson Fire Drake & Azure Thunder Drake.',
    descriptionZh: '法師終極【傳說龍杖】！匯聚火龍與雷龍雙重毀滅魔力！',
    stats: { attack: 230, fireDamage: 148, critChance: 0.28, lifesteal: 0.09, maxHp: 175 },
  },
  dragon_archer_bow: {
    id: 'dragon_archer_bow',
    name: 'Dragonbone Skyrend Greatbow',
    nameZh: '🐉 龍骨穿雲・滅龍傳說神弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 28,
    sourceZh: '龍族遺骸聖峰：龍族末王',
    sourceEn: 'Dragon Sanctuary: Dragon King',
    description: 'Apex archer Dragon Bow carved from ancient Dragonbone Peak ribs.',
    descriptionZh: '弓箭手終極【傳說龍弓】！貫穿蒼穹的極致暴擊與弓箭火力！',
    stats: { attack: 226, bowDamage: 138, critChance: 0.34, moveSpeed: 0.12, lifesteal: 0.08 },
  },
  dragon_berserker_axe: {
    id: 'dragon_berserker_axe',
    name: 'Dragonfang Cleaver Greataxe',
    nameZh: '🐉 龍牙碎界・狂戰龍王巨斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 28,
    sourceZh: '龍族遺骸聖峰：龍族末王',
    sourceEn: 'Dragon Sanctuary: Dragon King',
    description: 'Apex berserker Dragon Axe hewn from the Dragon King massive fang.',
    descriptionZh: '狂戰士終極【S級龍斧】！毀天滅地攻擊力＋超高龍血吸血！',
    stats: { attack: 258, critChance: 0.25, lifesteal: 0.14, maxHp: 230 },
  },

  // ==================== SAINTESS SERAPHIM FULL S-RANK SET (GLASS-CANNON / HIGH-ATK RANGED DPS vs TANKY DRAGON MELEE SET!) ====================
  saintess_halo_crown: {
    id: 'saintess_halo_crown',
    name: 'Seraphina Angelic Halo Crown',
    nameZh: '🕊️ 聖女・熾天使聖環冠',
    slot: 'helmet',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'High-ATK glass-cannon S-Rank halo crown built for ranged burst & crit.',
    descriptionZh: '聖女長篇獎勵【S級高攻低防頭盔】！遠攻暴擊極致增幅，頭頂綻放天使聖環！',
    stats: { attack: 96, critChance: 0.24, fireDamage: 48, bowDamage: 48, maxHp: 175, armor: 18 },
  },
  saintess_seraph_armor: {
    id: 'saintess_seraph_armor',
    name: 'Seraphim Six-Wing Sanctuary Vestment',
    nameZh: '🕊️ 聖女・六翼熾天使聖鎧',
    slot: 'armor',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'High-ATK glass-cannon S-Rank sanctuary vestment with luminous Seraphim wings.',
    descriptionZh: '聖女長篇獎勵【S級高攻低防戰甲】！攻擊與暴擊高過龍甲，背部展開純白金翼！',
    stats: { attack: 124, critChance: 0.18, fireDamage: 62, bowDamage: 62, maxHp: 230, armor: 24, lifesteal: 0.08 },
  },
  saintess_grace_greaves: {
    id: 'saintess_grace_greaves',
    name: 'Gracewalker Sacred Greaves',
    nameZh: '🕊️ 聖女・聖光行者護腿',
    slot: 'belt',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'High-ATK agile S-Rank greaves for kiting and devastating crits.',
    descriptionZh: '聖女長篇獎勵【S級高攻低防護腿】！極速風箏走位＋高攻擊力！',
    stats: { attack: 88, critChance: 0.16, moveSpeed: 0.18, maxHp: 155, armor: 16 },
  },
  saintess_knight_sword: {
    id: 'saintess_knight_sword',
    name: 'Sanctuary Dawnblade',
    nameZh: '🕊️ 聖女・晨曦審判聖劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'High-ATK S-Rank Holy Greatsword trading armor for supreme burst.',
    descriptionZh: '騎士專屬【S級高攻低防聖劍】！攻擊力高過龍劍，防禦加成較低！',
    stats: { attack: 266, critChance: 0.30, lifesteal: 0.09, armor: 12, maxHp: 120 },
  },
  saintess_mage_staff: {
    id: 'saintess_mage_staff',
    name: 'Seraphic Starlight Scepter',
    nameZh: '🕊️ 聖女・熾光星輝聖杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'Supreme high-ATK S-Rank Mage Holy Staff for explosive ranged burst.',
    descriptionZh: '法師專屬【S級高攻遠程聖杖】！全遊戲最高法術爆發力，適合遠攻流！',
    stats: { attack: 258, fireDamage: 182, critChance: 0.34, lifesteal: 0.08, maxHp: 110 },
  },
  saintess_archer_bow: {
    id: 'saintess_archer_bow',
    name: 'Seraphwing Lightbow',
    nameZh: '🕊️ 聖女・天使羽翼聖光弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'Supreme high-ATK S-Rank Archer Holy Longbow for lethal sniper crits.',
    descriptionZh: '弓箭手專屬【S級高攻遠程聖弓】！全遊戲最高遠射爆擊火力，適合遠攻流！',
    stats: { attack: 254, bowDamage: 174, critChance: 0.38, moveSpeed: 0.14, lifesteal: 0.07, maxHp: 110 },
  },
  saintess_berserker_axe: {
    id: 'saintess_berserker_axe',
    name: 'Divine Judgement Halberd-Axe',
    nameZh: '🕊️ 聖女・神罰斷罪聖斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '灰木教堂：聖女長篇任務終極獎勵',
    sourceEn: 'Ashwood Church: Saintess Questline',
    description: 'High-ATK glass-cannon S-Rank Holy Greataxe for reckless DPS.',
    descriptionZh: '狂戰士專屬【S級高攻低防聖斧】！極致純輸出，犧牲防禦換取秒殺力！',
    stats: { attack: 288, critChance: 0.30, lifesteal: 0.11, maxHp: 130 },
  },
  saintess_sanctuary_relic: {
    id: 'saintess_sanctuary_relic',
    name: 'Seraphina Sacred Tear Relic',
    nameZh: '🕊️ 聖女・熾天使聖淚遺物',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '灰木教堂：聖女 8 關長篇終極遺物',
    sourceEn: 'Ashwood Church: Saintess Relic',
    description: 'S-Rank Saintess exclusive sacred relic amplifying ranged & holy burst.',
    descriptionZh: '聖女教廷專屬【S級聖女遺物】！大幅強化遠攻傷害、暴擊與聖光回復！',
    stats: { attack: 115, fireDamage: 95, bowDamage: 95, critChance: 0.24, lifesteal: 0.09, maxHp: 210 },
  },

  // ==================== BLOOD CULT USURPER FULL S-RANK SET (ALL 4 CLASSES + BLOOD CULT RELIC!) ====================
  blood_cult_crown: {
    id: 'blood_cult_crown',
    name: 'Blood Moon Usurper Thorn-Crown',
    nameZh: '🩸 血教・赤月篡位荊棘冠',
    slot: 'helmet',
    rarity: 'legendary',
    levelReq: 27,
    appearanceTier: 3,
    sourceZh: '血教叛變線：弒殺鮮血君王篡位獎勵',
    sourceEn: 'Blood Cult Betrayal: Usurper Reward',
    description: 'S-Rank Blood Cult crown radiating dark crimson domination.',
    descriptionZh: '血教叛變獎勵【S級頭盔】！極致吸血＋暴擊霸主王冠！',
    stats: { attack: 86, maxHp: 280, armor: 34, critChance: 0.22, lifesteal: 0.12 },
  },
  blood_cult_armor: {
    id: 'blood_cult_armor',
    name: 'Crimson Dynasty Lord Plate',
    nameZh: '🩸 血教・猩紅君王魔鎧',
    slot: 'armor',
    rarity: 'legendary',
    levelReq: 27,
    appearanceTier: 3,
    sourceZh: '血教叛變線：弒殺鮮血君王篡位獎勵',
    sourceEn: 'Blood Cult Betrayal: Usurper Reward',
    description: 'S-Rank Blood Cult armor manifesting dark crimson demon wings.',
    descriptionZh: '血教叛變獎勵【S級戰甲】！背部展開暗紅血魔雙翼，攻血雙極！',
    stats: { attack: 108, maxHp: 390, armor: 46, critChance: 0.18, lifesteal: 0.14 },
  },
  blood_cult_greaves: {
    id: 'blood_cult_greaves',
    name: 'Bloodreaper Dynasty Greaves',
    nameZh: '🩸 血教・噬魂血行護腿',
    slot: 'belt',
    rarity: 'legendary',
    levelReq: 27,
    appearanceTier: 3,
    sourceZh: '血教叛變線：弒殺鮮血君王篡位獎勵',
    sourceEn: 'Blood Cult Betrayal: Usurper Reward',
    description: 'S-Rank Blood Cult greaves fueling relentless crimson assault.',
    descriptionZh: '血教叛變獎勵【S級護腿】！疾速突襲＋高額暴擊與吸血！',
    stats: { attack: 78, maxHp: 245, armor: 32, moveSpeed: 0.15, critChance: 0.15, lifesteal: 0.08 },
  },
  blood_cult_relic: {
    id: 'blood_cult_relic',
    name: 'Sanguine Sovereign Bloodline Chalice',
    nameZh: '🩸 血教・鮮血始祖血統遺物',
    slot: 'relic',
    rarity: 'legendary',
    levelReq: 27,
    sourceZh: '血教叛變線：新任鮮血君王專屬遺物',
    sourceEn: 'Blood Cult Betrayal: Bloodline Relic',
    description: 'Supreme S-Rank Blood Cult bloodline relic granting immense lifesteal & power.',
    descriptionZh: '血教叛變專屬【S級血教遺物】！全遊戲最高吸血霸主血統加護！',
    stats: { attack: 138, maxHp: 420, armor: 42, critChance: 0.24, lifesteal: 0.16 },
  },
  blood_cult_knight_sword: {
    id: 'blood_cult_knight_sword',
    name: 'Bloodmoon Usurper Greatsword',
    nameZh: '🩸 血教・赤月噬血大劍',
    slot: 'weapon',
    weaponType: 'sword',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 27,
    sourceZh: '血教叛變線：新任鮮血君王神武',
    sourceEn: 'Blood Cult Betrayal: Blood Sword',
    description: 'S-Rank Knight Blood Cult sword surging with crimson vampiric waves.',
    descriptionZh: '騎士專屬【S級血教聖劍】！雙位數超高吸血＋血月劍氣！',
    stats: { attack: 256, armor: 26, critChance: 0.28, lifesteal: 0.16, maxHp: 195 },
  },
  blood_cult_mage_staff: {
    id: 'blood_cult_mage_staff',
    name: 'Sanguine Abyss Bloodstaff',
    nameZh: '🩸 血教・赤月血咒魔杖',
    slot: 'weapon',
    weaponType: 'fire_staff',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 27,
    sourceZh: '血教叛變線：新任鮮血君王神武',
    sourceEn: 'Blood Cult Betrayal: Blood Staff',
    description: 'S-Rank Mage Blood Cult staff channeling cursed crimson flames.',
    descriptionZh: '法師專屬【S級血教魔杖】！超高血焰爆發＋毀滅級法術吸血！',
    stats: { attack: 248, fireDamage: 168, critChance: 0.30, lifesteal: 0.15, maxHp: 165 },
  },
  blood_cult_archer_bow: {
    id: 'blood_cult_archer_bow',
    name: 'Heartpiercer Bloodmoon Bow',
    nameZh: '🩸 血教・赤月貫心血弓',
    slot: 'weapon',
    weaponType: 'bow',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 27,
    sourceZh: '血教叛變線：新任鮮血君王神武',
    sourceEn: 'Blood Cult Betrayal: Blood Bow',
    description: 'S-Rank Archer Blood Cult bow firing vampiric crimson volleys.',
    descriptionZh: '弓箭手專屬【S級血教血弓】！暴擊神射＋超高吸血續航！',
    stats: { attack: 244, bowDamage: 160, critChance: 0.35, moveSpeed: 0.13, lifesteal: 0.14, maxHp: 165 },
  },
  blood_cult_berserker_axe: {
    id: 'blood_cult_berserker_axe',
    name: 'Crimson Tyrant Execution Axe',
    nameZh: '🩸 血教・猩紅暴君斷首斧',
    slot: 'weapon',
    weaponType: 'axe',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 27,
    sourceZh: '血教叛變線：新任鮮血君王神武',
    sourceEn: 'Blood Cult Betrayal: Blood Axe',
    description: 'S-Rank Berserker Blood Cult greataxe drinking life with every cleave.',
    descriptionZh: '狂戰士專屬【S級血教巨斧】！暴君級吸血＋毀滅血波重斬！',
    stats: { attack: 276, critChance: 0.28, lifesteal: 0.18, maxHp: 225 },
  },

  // ==================== CLASS-SPECIFIC D -> C -> B -> A -> S PROGRESSION ITEMS (20 NEW ITEMS!) ====================
  // --- KNIGHT (騎士專屬 D -> S 階梯道具) ---
  grade_d_knight_emblem: {
    id: 'grade_d_knight_emblem',
    name: 'Iron Squire Buckler Crest',
    nameZh: '🛡️ 見習騎士鐵盾徽記',
    slot: 'relic',
    classReq: 'knight',
    rarity: 'common',
    levelReq: 1,
    sourceZh: '職業道具坊（D級）· D級野怪掉落',
    sourceEn: 'Class Shop (D-Rank)',
    description: 'Sturdy D-Rank iron crest granting early Knight defense and health.',
    descriptionZh: '騎士前期【D級】專屬道具：小幅提升護甲與生命，穩守前線。',
    stats: { armor: 8, maxHp: 45, attack: 6 },
  },
  grade_c_knight_talisman: {
    id: 'grade_c_knight_talisman',
    name: 'Oathbound Vanguard Seal',
    nameZh: '⚔️ 誓約先鋒騎士護符',
    slot: 'relic',
    classReq: 'knight',
    rarity: 'uncommon',
    levelReq: 6,
    sourceZh: '職業道具坊（C級）· C級野怪掉落',
    sourceEn: 'Class Shop (C-Rank)',
    description: 'C-Rank oath seal sharpening sword strikes and guard durability.',
    descriptionZh: '騎士初階【C級】專屬道具：強化劍盾攻防與防禦反擊韌性。',
    stats: { attack: 18, armor: 18, maxHp: 110, critChance: 0.04 },
  },
  grade_b_knight_lancecrest: {
    id: 'grade_b_knight_lancecrest',
    name: 'Starbreaker Knight Medallion',
    nameZh: '🌟 碎星騎槍戰團徽章',
    slot: 'relic',
    classReq: 'knight',
    rarity: 'rare',
    levelReq: 13,
    sourceZh: '職業道具坊（B級）· B級菁英掉落',
    sourceEn: 'Class Shop (B-Rank)',
    description: 'B-Rank heavy cavalry medallion boosting attack, armor & lifesteal.',
    descriptionZh: '騎士中階【B級】專屬道具：大幅強化攻防並附帶騎士戰意吸血。',
    stats: { attack: 42, armor: 34, maxHp: 210, critChance: 0.08, lifesteal: 0.04 },
  },
  grade_a_knight_obsidian_seal: {
    id: 'grade_a_knight_obsidian_seal',
    name: 'Obsidian Crypt Paladin Sigil',
    nameZh: '👑 黑曜聖殿聖騎聖印',
    slot: 'relic',
    classReq: 'knight',
    rarity: 'epic',
    levelReq: 20,
    sourceZh: '職業道具坊（A級）· A級高階菁英／迷霧禁區',
    sourceEn: 'Class Shop (A-Rank)',
    description: 'A-Rank paladin relic forged from Obsidian Crypt gold.',
    descriptionZh: '騎士高階【A級】專屬道具：超高鋼鐵護甲、巨量血量與破防暴擊！',
    stats: { attack: 78, armor: 58, maxHp: 380, critChance: 0.14, lifesteal: 0.07 },
  },
  grade_s_knight_sovereign_grail: {
    id: 'grade_s_knight_sovereign_grail',
    name: 'Eternal Throne Knight Grail',
    nameZh: '🏆 永恆王座・聖王騎士聖杯',
    slot: 'relic',
    classReq: 'knight',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '職業道具坊（S級）· S級古龍／死靈騎士王',
    sourceEn: 'Class Shop (S-Rank)',
    description: 'Supreme S-Rank Knight chalice radiating immortal sovereign might.',
    descriptionZh: '騎士終極【S級】專屬道具：頂級全能攻防＋雙位數吸血與疾速移動！',
    stats: { attack: 132, armor: 88, maxHp: 620, critChance: 0.2, lifesteal: 0.11, moveSpeed: 0.08 },
  },

  // --- MAGE (法師專屬 D -> S 階梯道具) ---
  grade_d_mage_shard: {
    id: 'grade_d_mage_shard',
    name: 'Apprentice Starlight Shard',
    nameZh: '🔮 學徒星屑魔石',
    slot: 'relic',
    classReq: 'mage',
    rarity: 'common',
    levelReq: 1,
    sourceZh: '職業道具坊（D級）· D級野怪掉落',
    sourceEn: 'Class Shop (D-Rank)',
    description: 'D-Rank glowing crystal amplifying starter fire spells.',
    descriptionZh: '法師前期【D級】專屬道具：微幅提升法術傷害與火焰灼燒。',
    stats: { attack: 8, fireDamage: 12, critChance: 0.03 },
  },
  grade_c_mage_orb: {
    id: 'grade_c_mage_orb',
    name: 'Sakura Moon Mana Orb',
    nameZh: '🌙 櫻月靈力法珠',
    slot: 'relic',
    classReq: 'mage',
    rarity: 'uncommon',
    levelReq: 6,
    sourceZh: '職業道具坊（C級）· C級野怪掉落',
    sourceEn: 'Class Shop (C-Rank)',
    description: 'C-Rank moonlit mana sphere increasing spell crit & fire power.',
    descriptionZh: '法師初階【C級】專屬道具：強化法杖火傷與法術暴擊率。',
    stats: { attack: 22, fireDamage: 28, critChance: 0.07, maxHp: 75 },
  },
  grade_b_mage_grimoire: {
    id: 'grade_b_mage_grimoire',
    name: 'Sundial Arcana Grimoire',
    nameZh: '☀️ 日晷星象魔導書',
    slot: 'relic',
    classReq: 'mage',
    rarity: 'rare',
    levelReq: 13,
    sourceZh: '職業道具坊（B級）· B級菁英掉落',
    sourceEn: 'Class Shop (B-Rank)',
    description: 'B-Rank solar spellbook fueling blazing firestorms.',
    descriptionZh: '法師中階【B級】專屬道具：爆發性火傷加成與迅捷走位！',
    stats: { attack: 48, fireDamage: 62, critChance: 0.12, maxHp: 145, moveSpeed: 0.05 },
  },
  grade_a_mage_foxgem: {
    id: 'grade_a_mage_foxgem',
    name: 'Nine-Tail Illusion Spirit Gem',
    nameZh: '🦊 九尾幻月靈魂玉',
    slot: 'relic',
    classReq: 'mage',
    rarity: 'epic',
    levelReq: 20,
    sourceZh: '職業道具坊（A級）· A級高階菁英／迷霧禁區',
    sourceEn: 'Class Shop (A-Rank)',
    description: 'A-Rank spirit jewel channeling mystical foxfire resonance.',
    descriptionZh: '法師高階【A級】專屬道具：巨量火法傷＋法術吸血與超高暴擊！',
    stats: { attack: 88, fireDamage: 112, critChance: 0.2, lifesteal: 0.06, maxHp: 240, moveSpeed: 0.08 },
  },
  grade_s_mage_astral_core: {
    id: 'grade_s_mage_astral_core',
    name: 'Astral Abyss Archmage Core',
    nameZh: '🌌 星淵大魔導・永恆核心',
    slot: 'relic',
    classReq: 'mage',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '職業道具坊（S級）· S級古龍／死靈騎士王',
    sourceEn: 'Class Shop (S-Rank)',
    description: 'Supreme S-Rank cosmic engine overflowing with primal magic.',
    descriptionZh: '法師終極【S級】專屬道具：毀滅級法傷＋火傷＋暴擊吸血全滿！',
    stats: { attack: 146, fireDamage: 185, critChance: 0.28, lifesteal: 0.1, maxHp: 380, moveSpeed: 0.1 },
  },

  // --- ARCHER (弓箭手專屬 D -> S 階梯道具) ---
  grade_d_archer_quiver: {
    id: 'grade_d_archer_quiver',
    name: 'Breeze Leather Quiver',
    nameZh: '🏹 疾風獵人箭囊',
    slot: 'relic',
    classReq: 'archer',
    rarity: 'common',
    levelReq: 1,
    sourceZh: '職業道具坊（D級）· D級野怪掉落',
    sourceEn: 'Class Shop (D-Rank)',
    description: 'D-Rank light quiver improving arrow velocity and footwork.',
    descriptionZh: '弓箭手前期【D級】專屬道具：增加弓箭傷害與輕靈跑速。',
    stats: { attack: 7, bowDamage: 12, moveSpeed: 0.04, critChance: 0.04 },
  },
  grade_c_archer_feather: {
    id: 'grade_c_archer_feather',
    name: 'Hawkeye Wind-Plume Charm',
    nameZh: '🦅 鷹眼疾風羽飾',
    slot: 'relic',
    classReq: 'archer',
    rarity: 'uncommon',
    levelReq: 6,
    sourceZh: '職業道具坊（C級）· C級野怪掉落',
    sourceEn: 'Class Shop (C-Rank)',
    description: 'C-Rank falcon feather sharpening precision arrow crits.',
    descriptionZh: '弓箭手初階【C級】專屬道具：顯著提升弓傷、暴擊與風箏機動性。',
    stats: { attack: 20, bowDamage: 28, critChance: 0.09, moveSpeed: 0.06, maxHp: 80 },
  },
  grade_b_archer_bowstring: {
    id: 'grade_b_archer_bowstring',
    name: 'Thunderwing Sniper Bowstring',
    nameZh: '⚡ 雷羽狙擊神弦',
    slot: 'relic',
    classReq: 'archer',
    rarity: 'rare',
    levelReq: 13,
    sourceZh: '職業道具坊（B級）· B級菁英掉落',
    sourceEn: 'Class Shop (B-Rank)',
    description: 'B-Rank thunder-woven string turning every shot into a sniper bolt.',
    descriptionZh: '弓箭手中階【B級】專屬道具：高弓箭爆發＋高暴擊＋極速拉打！',
    stats: { attack: 46, bowDamage: 64, critChance: 0.16, moveSpeed: 0.09, maxHp: 150 },
  },
  grade_a_archer_venom_tip: {
    id: 'grade_a_archer_venom_tip',
    name: 'Mist-Scorpion Crystal Arrowhead',
    nameZh: '🦂 沙霧晶蠍毒箭鏃',
    slot: 'relic',
    classReq: 'archer',
    rarity: 'epic',
    levelReq: 20,
    sourceZh: '職業道具坊（A級）· A級高階菁英／迷霧禁區',
    sourceEn: 'Class Shop (A-Rank)',
    description: 'A-Rank venomous crystal arrowhead mined from the Shrouded Mist Dunes.',
    descriptionZh: '弓箭手高階【A級】專屬道具：超高箭傷、必殺暴擊與吸血續航！',
    stats: { attack: 84, bowDamage: 115, critChance: 0.24, moveSpeed: 0.12, lifesteal: 0.06, maxHp: 245 },
  },
  grade_s_archer_dragon_string: {
    id: 'grade_s_archer_dragon_string',
    name: 'Sky-Piercing Dragonbone Bowstring',
    nameZh: '🐉 古龍貫穹・神射手聖弦',
    slot: 'relic',
    classReq: 'archer',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '職業道具坊（S級）· S級古龍／死靈騎士王',
    sourceEn: 'Class Shop (S-Rank)',
    description: 'Supreme S-Rank dragon-sinew string capable of piercing Boss armor.',
    descriptionZh: '弓箭手終極【S級】專屬道具：極致暴擊神射＋飛影移速＋吸血全開！',
    stats: { attack: 142, bowDamage: 192, critChance: 0.34, moveSpeed: 0.15, lifesteal: 0.1, maxHp: 390 },
  },

  // --- BERSERKER (狂戰士專屬 D -> S 階梯道具) ---
  grade_d_berserker_fang: {
    id: 'grade_d_berserker_fang',
    name: 'Wild Boar Tusk Pendant',
    nameZh: '🐗 荒原野豬獠牙墜',
    slot: 'relic',
    classReq: 'berserker',
    rarity: 'common',
    levelReq: 1,
    sourceZh: '職業道具坊（D級）· D級野怪掉落',
    sourceEn: 'Class Shop (D-Rank)',
    description: 'D-Rank savage tusk boosting early Berserker raw attack & bloodlust.',
    descriptionZh: '狂戰士前期【D級】專屬道具：強化普攻傷害並附帶基礎吸血。',
    stats: { attack: 10, maxHp: 55, lifesteal: 0.03 },
  },
  grade_c_berserker_warpaint: {
    id: 'grade_c_berserker_warpaint',
    name: 'Crimson Fury War-Totem',
    nameZh: '🔥 赤炎狂怒戰紋',
    slot: 'relic',
    classReq: 'berserker',
    rarity: 'uncommon',
    levelReq: 6,
    sourceZh: '職業道具坊（C級）· C級野怪掉落',
    sourceEn: 'Class Shop (C-Rank)',
    description: 'C-Rank crimson war-totem fueling relentless axe cleaves.',
    descriptionZh: '狂戰士初階【C級】專屬道具：提升巨斧攻擊、血量與戰意吸血。',
    stats: { attack: 26, maxHp: 135, lifesteal: 0.05, critChance: 0.05 },
  },
  grade_b_berserker_whetstone: {
    id: 'grade_b_berserker_whetstone',
    name: 'Earthshatter Axe Whetstone',
    nameZh: '🪓 裂地戰斧紅玉磨石',
    slot: 'relic',
    classReq: 'berserker',
    rarity: 'rare',
    levelReq: 13,
    sourceZh: '職業道具坊（B級）· B級菁英掉落',
    sourceEn: 'Class Shop (B-Rank)',
    description: 'B-Rank volcanic whetstone honing axes to cleave heavy armor.',
    descriptionZh: '狂戰士中階【B級】專屬道具：超高攻擊力＋強效嗜血與護甲！',
    stats: { attack: 56, maxHp: 260, armor: 22, lifesteal: 0.08, critChance: 0.1 },
  },
  grade_a_berserker_bloodcrest: {
    id: 'grade_a_berserker_bloodcrest',
    name: 'Blood-Dynasty Berserk Crest',
    nameZh: '🩸 鮮血狂怒戰神聖徽',
    slot: 'relic',
    classReq: 'berserker',
    rarity: 'epic',
    levelReq: 20,
    sourceZh: '職業道具坊（A級）· A級高階菁英／迷霧禁區',
    sourceEn: 'Class Shop (A-Rank)',
    description: 'A-Rank bloodstained war crest pulsing with unstoppable carnage.',
    descriptionZh: '狂戰士高階【A級】專屬道具：狂暴超高攻擊＋巨量血量與吸血！',
    stats: { attack: 98, maxHp: 460, armor: 38, lifesteal: 0.12, critChance: 0.16 },
  },
  grade_s_berserker_dragonheart: {
    id: 'grade_s_berserker_dragonheart',
    name: 'Cataclysm Dragonheart War-Core',
    nameZh: '🔥 滅世龍心・狂戰神核',
    slot: 'relic',
    classReq: 'berserker',
    rarity: 'legendary',
    levelReq: 26,
    sourceZh: '職業道具坊（S級）· S級古龍／死靈騎士王',
    sourceEn: 'Class Shop (S-Rank)',
    description: 'Supreme S-Rank beating dragon core granting godlike Berserker devastation.',
    descriptionZh: '狂戰士終極【S級】專屬道具：全職業最高物理爆發＋16% 超狂吸血！',
    stats: { attack: 162, maxHp: 740, armor: 55, lifesteal: 0.16, critChance: 0.22, moveSpeed: 0.08 },
  },

  // ==================== HOLY PRIESTESS (✝️ 神聖女牧師) FULL PROGRESSION GEAR ====================
  starter_oak_scepter: {
    id: 'starter_oak_scepter',
    name: 'Novice Oak Scepter',
    nameZh: '樸素聖木短杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'common',
    levelReq: 1,
    description: 'A humble cathedral apprentice scepter glowing softly with healing light.',
    descriptionZh: '神聖女牧師專屬見習聖杖，施放溫和聖光球並於第三擊觸發治癒光環！',
    stats: { attack: 6, maxHp: 18 },
  },
  starter_cleric_vestment: {
    id: 'starter_cleric_vestment',
    name: 'Novice Cleric Robe',
    nameZh: '素白見習祭袍',
    slot: 'armor',
    classReq: 'priest',
    rarity: 'common',
    levelReq: 1,
    description: 'Simple white-and-blue novice priestess vestments.',
    descriptionZh: '簡樸嘅女牧師白藍見習聖袍。',
    stats: { maxHp: 30, armor: 4 },
  },
  meadow_priest_scepter: {
    id: 'meadow_priest_scepter',
    name: 'Dawnlight Sanctuary Scepter',
    nameZh: '晨曦聖輝權杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'uncommon',
    levelReq: 4,
    description: 'C-Rank blessed scepter channeling warm dawn radiance.',
    descriptionZh: '【C級】女牧師專屬晨曦聖杖，強化聖光球威力與體力。',
    stats: { attack: 20, maxHp: 65, armor: 6 },
  },
  rare_priest_feather_scepter: {
    id: 'rare_priest_feather_scepter',
    name: 'Seraphim Plume Scepter',
    nameZh: '熾羽祈光神杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'rare',
    levelReq: 8,
    appearanceTier: 2,
    description: 'B-Rank winged scepter blessed by golden feathers.',
    descriptionZh: '【B級】女牧師專屬羽翼聖杖，提升聖光爆發與防禦。',
    stats: { attack: 44, maxHp: 130, armor: 12, lifesteal: 0.04 },
  },
  epic_priest_frost_scepter: {
    id: 'epic_priest_frost_scepter',
    name: 'Crystalline Grace Scepter',
    nameZh: '聖晶冰輝神杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'epic',
    levelReq: 15,
    appearanceTier: 2,
    description: 'A-Rank frost-crystal scepter radiating pure sanctuary light.',
    descriptionZh: '【A級】女牧師專屬聖晶權杖，高攻高防兼具續航！',
    stats: { attack: 78, maxHp: 240, armor: 22, critChance: 0.1, lifesteal: 0.05 },
  },
  epic_priest_moon_vestment: {
    id: 'epic_priest_moon_vestment',
    name: 'Moonlit Cathedral Vestments',
    nameZh: '月輝大教堂聖袍',
    slot: 'armor',
    classReq: 'priest',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    description: 'A-Rank luminous cathedral robes woven with silver moonthread.',
    descriptionZh: '【A級】女牧師專屬聖袍，大幅提升血量與護甲！',
    stats: { maxHp: 320, armor: 30, lifesteal: 0.04 },
  },
  epic_priest_grace_sash: {
    id: 'epic_priest_grace_sash',
    name: 'Golden Benediction Sash',
    nameZh: '金祈祝福聖帶靴',
    slot: 'belt',
    classReq: 'priest',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    description: 'A-Rank sacred sash & boots increasing agility and protection.',
    descriptionZh: '【A級】女牧師專屬祝福戰靴，提升跑速與減傷。',
    stats: { maxHp: 220, armor: 24, moveSpeed: 0.12 },
  },
  leg_priest_halo_diadem: {
    id: 'leg_priest_halo_diadem',
    name: 'Sovereign Seraph Diadem',
    nameZh: '👑 穹頂熾天使冠',
    slot: 'helmet',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    description: 'S-Rank radiant angelic circlet worn by high priestesses.',
    descriptionZh: '【S級】女牧師終極聖冠，綻放神聖光輝！',
    stats: { attack: 68, maxHp: 460, armor: 40, critChance: 0.12 },
  },
  leg_priest_dawn_scepter: {
    id: 'leg_priest_dawn_scepter',
    name: 'Eternity Dawn Scepter',
    nameZh: '✨ 永恆破曉神杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 24,
    appearanceTier: 3,
    description: 'S-Rank supreme scepter channeling pure celestial radiance.',
    descriptionZh: '【S級】女牧師傳說神杖，普攻三連引發強烈聖光審判！',
    stats: { attack: 144, maxHp: 420, armor: 34, critChance: 0.14, lifesteal: 0.08 },
  },
  leg_crypt_priest_mantle: {
    id: 'leg_crypt_priest_mantle',
    name: 'Sanctified Crypt Mantle',
    nameZh: '冥殿淨化聖衣',
    slot: 'armor',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 24,
    appearanceTier: 3,
    description: 'S-Rank consecrated mantle purifying dark crypt magic.',
    descriptionZh: '【S級】淨化冥界之力的女牧師傳說聖衣。',
    stats: { maxHp: 560, armor: 52, lifesteal: 0.06 },
  },
  leg_priest_blood_scepter: {
    id: 'leg_priest_blood_scepter',
    name: 'Scarlet Heresy Scepter',
    nameZh: '🩸 緋紅血典權杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 28,
    appearanceTier: 3,
    description: 'S-Rank blood-soaked scepter draining foes to mend allies.',
    descriptionZh: '【S級】鮮血君王掉落之女牧師緋紅神杖，超高吸血！',
    stats: { attack: 162, maxHp: 480, armor: 36, critChance: 0.16, lifesteal: 0.12 },
  },
  dragon_priest_scepter: {
    id: 'dragon_priest_scepter',
    name: 'Dragon-Soul Celestial Scepter',
    nameZh: '🐉 龍王滅世・蒼穹聖杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 28,
    appearanceTier: 3,
    description: 'S-Rank Dragon King Set Scepter — higher defense & balanced power!',
    descriptionZh: '【S級龍王套裝】女牧師專屬古龍聖杖：極高防禦與穩健聖光輸出！',
    stats: { attack: 158, maxHp: 620, armor: 58, critChance: 0.14, lifesteal: 0.08 },
  },
  dragon_priest_armor: {
    id: 'dragon_priest_armor',
    name: 'Dragon-Wing Seraph Vestments',
    nameZh: '🐉 龍王滅世・龍翼聖甲',
    slot: 'armor',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Dragon King winged vestments for Holy Priestess.',
    descriptionZh: '【S級龍王套裝】女牧師龍翼聖袍，穿戴展開金色龍翼！',
    stats: { maxHp: 720, armor: 72, moveSpeed: 0.08 },
  },
  saintess_priest_scepter: {
    id: 'saintess_priest_scepter',
    name: 'Saintess Seraphim Scepter',
    nameZh: '✨ 聖女套裝・神耀金羽聖杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Saintess Set Scepter — white-gold holy design with extreme offensive radiance!',
    descriptionZh: '【S級聖女套裝】女牧師純白聖金專屬神杖：高攻聖光爆發，白金聖女外觀！',
    stats: { attack: 174, maxHp: 460, armor: 30, critChance: 0.18, lifesteal: 0.1 },
  },
  blood_cult_priest_scepter: {
    id: 'blood_cult_priest_scepter',
    name: 'Blood Cult Crimson Chalice-Scepter',
    nameZh: '🩸 血教套裝・猩紅祭司血杖',
    slot: 'weapon',
    weaponType: 'holy_scepter',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Blood Cult Set Scepter — crimson red theme infused with blood-ritual power!',
    descriptionZh: '【S級血教套裝】女牧師專屬猩紅血教神杖：紅色主調＋血教魔紋爆發與超高吸血！',
    stats: { attack: 170, maxHp: 500, armor: 36, critChance: 0.18, lifesteal: 0.14 },
  },
  grade_d_priest_rosary: {
    id: 'grade_d_priest_rosary',
    name: 'Apprentice Prayer Rosary',
    nameZh: '見習祈禱念珠（D級）',
    slot: 'relic',
    classReq: 'priest',
    rarity: 'common',
    levelReq: 1,
    description: 'D-Rank priestess rosary.',
    descriptionZh: '女牧師【D級】入門道具。',
    stats: { attack: 6, maxHp: 45, armor: 4 },
  },
  grade_c_priest_chalice: {
    id: 'grade_c_priest_chalice',
    name: 'Silver Blessing Chalice',
    nameZh: '銀輝聖杯（C級）',
    slot: 'relic',
    classReq: 'priest',
    rarity: 'uncommon',
    levelReq: 6,
    description: 'C-Rank silver chalice boosting healing and health.',
    descriptionZh: '女牧師【C級】進階聖杯。',
    stats: { attack: 18, maxHp: 115, armor: 10, lifesteal: 0.03 },
  },
  grade_b_priest_censer: {
    id: 'grade_b_priest_censer',
    name: 'Golden Sanctuary Censer',
    nameZh: '聖域金香爐（B級）',
    slot: 'relic',
    classReq: 'priest',
    rarity: 'rare',
    levelReq: 12,
    description: 'B-Rank golden censer radiating sanctuary warmth.',
    descriptionZh: '女牧師【B級】精良聖器。',
    stats: { attack: 40, maxHp: 230, armor: 18, lifesteal: 0.05 },
  },
  grade_a_priest_relic: {
    id: 'grade_a_priest_relic',
    name: 'Radiant Cathedral Seal',
    nameZh: '大教堂神聖聖印（A級）',
    slot: 'relic',
    classReq: 'priest',
    rarity: 'epic',
    levelReq: 18,
    description: 'A-Rank cathedral seal with subtle luminous motes.',
    descriptionZh: '女牧師【A級】史詩聖印。',
    stats: { attack: 78, maxHp: 400, armor: 30, critChance: 0.12, lifesteal: 0.08 },
  },
  grade_s_priest_seraph_heart: {
    id: 'grade_s_priest_seraph_heart',
    name: 'Celestial Seraphim Core',
    nameZh: '✨ 熾天使・永恆聖核（S級）',
    slot: 'relic',
    classReq: 'priest',
    rarity: 'legendary',
    levelReq: 26,
    description: 'Supreme S-Rank Priestess core granting radiant power and unbreakable sustain.',
    descriptionZh: '女牧師終極【S級】專屬聖核：高防高血＋極致聖光治癒！',
    stats: { attack: 138, maxHp: 680, armor: 52, critChance: 0.16, lifesteal: 0.14 },
  },

  // ==================== SHADOW ASSASSIN (🗡️ 影襲男刺客) FULL PROGRESSION GEAR ====================
  starter_iron_daggers: {
    id: 'starter_iron_daggers',
    name: 'Worn Twin Daggers',
    nameZh: '樸素鐵雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'common',
    levelReq: 1,
    description: 'Balanced iron twin daggers built for blistering combo speed.',
    descriptionZh: '影襲男刺客專屬見習雙刃，全職極速連斬！',
    stats: { attack: 9, critChance: 0.04 },
  },
  starter_shadow_jerkin: {
    id: 'starter_shadow_jerkin',
    name: 'Dark Leather Vest',
    nameZh: '暗紋輕皮甲',
    slot: 'armor',
    classReq: 'assassin',
    rarity: 'common',
    levelReq: 1,
    description: 'Flexible dark-leather assassin vest.',
    descriptionZh: '影襲男刺客入門輕便皮甲。',
    stats: { maxHp: 28, armor: 4, moveSpeed: 0.03 },
  },
  meadow_shadow_daggers: {
    id: 'meadow_shadow_daggers',
    name: 'Nightfang Twin Blades',
    nameZh: '夜牙暗影雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'uncommon',
    levelReq: 4,
    description: 'C-Rank twin curved blades honed for crit strikes.',
    descriptionZh: '【C級】男刺客專屬夜牙雙刃，提升暴擊與吸血。',
    stats: { attack: 22, critChance: 0.08, lifesteal: 0.03 },
  },
  rare_assassin_feather_daggers: {
    id: 'rare_assassin_feather_daggers',
    name: 'Gale-Talon Twin Daggers',
    nameZh: '疾風爪影雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'rare',
    levelReq: 8,
    appearanceTier: 2,
    description: 'B-Rank wind-forged twin daggers with razor speed.',
    descriptionZh: '【B級】男刺客專屬疾風雙刃，極速暴擊＋移速加成！',
    stats: { attack: 48, critChance: 0.14, moveSpeed: 0.06, lifesteal: 0.05 },
  },
  epic_assassin_frost_daggers: {
    id: 'epic_assassin_frost_daggers',
    name: 'Rime-Shade Twin Daggers',
    nameZh: '寒影雙霜匕',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'epic',
    levelReq: 15,
    appearanceTier: 2,
    description: 'A-Rank frost-infused shadow daggers that carve through heavy armor.',
    descriptionZh: '【A級】男刺客專屬寒霜雙刃，超高暴擊與吸血續航！',
    stats: { attack: 86, maxHp: 180, critChance: 0.18, lifesteal: 0.07 },
  },
  epic_assassin_shadow_coat: {
    id: 'epic_assassin_shadow_coat',
    name: 'Phantom Weave Coat',
    nameZh: '幻影夜行戰衣',
    slot: 'armor',
    classReq: 'assassin',
    rarity: 'epic',
    levelReq: 14,
    appearanceTier: 2,
    description: 'A-Rank stealth coat bolstering HP, armor, and agility.',
    descriptionZh: '【A級】男刺客專屬夜行戰衣，大幅強化近戰容錯與閃避機動！',
    stats: { maxHp: 290, armor: 26, moveSpeed: 0.08, critChance: 0.08 },
  },
  epic_assassin_phantom_boots: {
    id: 'epic_assassin_phantom_boots',
    name: 'Silent Step Greaves',
    nameZh: '無聲瞬步戰靴',
    slot: 'belt',
    classReq: 'assassin',
    rarity: 'epic',
    levelReq: 18,
    appearanceTier: 2,
    description: 'A-Rank silent boots letting the assassin weave through boss combos.',
    descriptionZh: '【A級】男刺客專屬瞬步戰靴，極速步法＋額外血量。',
    stats: { maxHp: 210, armor: 20, moveSpeed: 0.15, critChance: 0.08 },
  },
  leg_assassin_night_mask: {
    id: 'leg_assassin_night_mask',
    name: 'Eclipse Phantom Visage',
    nameZh: '👑 蝕月影王面甲',
    slot: 'helmet',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 22,
    appearanceTier: 3,
    description: 'S-Rank nightblade visage enhancing lethal precision and survival.',
    descriptionZh: '【S級】男刺客終極影王面甲，高暴高生存！',
    stats: { attack: 74, maxHp: 390, armor: 34, critChance: 0.2 },
  },
  leg_assassin_abyss_daggers: {
    id: 'leg_assassin_abyss_daggers',
    name: 'Abyssal Eclipse Twinblades',
    nameZh: '🌑 深淵蝕月雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 24,
    appearanceTier: 3,
    description: 'S-Rank twin blades wreathed in purple eclipse flame.',
    descriptionZh: '【S級】男刺客傳說雙刃，暴擊撕裂＋10% 暗影吸血！',
    stats: { attack: 152, maxHp: 340, armor: 26, critChance: 0.24, lifesteal: 0.1 },
  },
  leg_crypt_assassin_shroud: {
    id: 'leg_crypt_assassin_shroud',
    name: 'Crypt Stalker Shroud',
    nameZh: '冥影潛行重衣',
    slot: 'armor',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 24,
    appearanceTier: 3,
    description: 'S-Rank reinforced shadow shroud built for endgame melee survival.',
    descriptionZh: '【S級】冥界刺客傳說戰衣，兼顧厚血護甲與極速。',
    stats: { maxHp: 520, armor: 46, moveSpeed: 0.1, lifesteal: 0.06 },
  },
  leg_assassin_blood_daggers: {
    id: 'leg_assassin_blood_daggers',
    name: 'Bloodmoon Twin Fangs',
    nameZh: '🩸 血月雙牙短刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 28,
    appearanceTier: 3,
    description: 'S-Rank crimson twin fangs forged in the Blood Dynasty.',
    descriptionZh: '【S級】鮮血君王掉落之男刺客血月雙刃！',
    stats: { attack: 170, maxHp: 380, armor: 28, critChance: 0.26, lifesteal: 0.14 },
  },
  dragon_assassin_daggers: {
    id: 'dragon_assassin_daggers',
    name: 'Dragon-Claw Twin Fangs',
    nameZh: '🐉 龍王滅世・龍爪雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 28,
    appearanceTier: 3,
    description: 'S-Rank Dragon King Twin Daggers — heavy armor & balanced lethal speed!',
    descriptionZh: '【S級龍王套裝】男刺客專屬龍爪雙刃：高防厚血近戰穩打！',
    stats: { attack: 164, maxHp: 540, armor: 52, critChance: 0.24, lifesteal: 0.1 },
  },
  dragon_assassin_armor: {
    id: 'dragon_assassin_armor',
    name: 'Dragon-Scale Shadow Mail',
    nameZh: '🐉 龍王滅世・龍鱗影甲',
    slot: 'armor',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Dragon King winged shadow mail.',
    descriptionZh: '【S級龍王套裝】男刺客龍鱗影甲，穿戴展開金色龍翼！',
    stats: { maxHp: 680, armor: 66, moveSpeed: 0.12 },
  },
  saintess_assassin_daggers: {
    id: 'saintess_assassin_daggers',
    name: 'Saintess Radiant Twinblades',
    nameZh: '✨ 聖女套裝・聖耀白金雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Saintess Set Twinblades — pure white-gold holy radiance with peak attack!',
    descriptionZh: '【S級聖女套裝】男刺客白金聖耀雙刃：極致攻擊爆發＋純白聖金外觀！',
    stats: { attack: 182, maxHp: 380, armor: 26, critChance: 0.28, lifesteal: 0.1 },
  },
  blood_cult_assassin_daggers: {
    id: 'blood_cult_assassin_daggers',
    name: 'Blood Cult Scarlet Twinblades',
    nameZh: '🩸 血教套裝・猩紅影殺雙刃',
    slot: 'weapon',
    weaponType: 'daggers',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 26,
    appearanceTier: 3,
    description: 'S-Rank Blood Cult Set Twinblades — crimson red theme infused with blood-cult runes!',
    descriptionZh: '【S級血教套裝】男刺客猩紅雙刃：全角色紅色主調＋血教魔紋＋超高吸血！',
    stats: { attack: 178, maxHp: 420, armor: 32, critChance: 0.28, lifesteal: 0.15 },
  },
  grade_d_assassin_charm: {
    id: 'grade_d_assassin_charm',
    name: 'Shadow Smoke Vial',
    nameZh: '暗影煙霧瓶（D級）',
    slot: 'relic',
    classReq: 'assassin',
    rarity: 'common',
    levelReq: 1,
    description: 'D-Rank assassin utility charm.',
    descriptionZh: '男刺客【D級】入門道具。',
    stats: { attack: 7, maxHp: 35, critChance: 0.04, moveSpeed: 0.04 },
  },
  grade_c_assassin_claw: {
    id: 'grade_c_assassin_claw',
    name: 'Obsidian Shadow Claw',
    nameZh: '黑曜影爪（C級）',
    slot: 'relic',
    classReq: 'assassin',
    rarity: 'uncommon',
    levelReq: 6,
    description: 'C-Rank shadow claw boosting crit and lifesteal.',
    descriptionZh: '男刺客【C級】進階影爪。',
    stats: { attack: 20, maxHp: 95, armor: 8, critChance: 0.08, lifesteal: 0.04 },
  },
  grade_b_assassin_badge: {
    id: 'grade_b_assassin_badge',
    name: 'Nightblade Syndicate Crest',
    nameZh: '夜刃暗盟徽章（B級）',
    slot: 'relic',
    classReq: 'assassin',
    rarity: 'rare',
    levelReq: 12,
    description: 'B-Rank assassin crest for melee agility & sustain.',
    descriptionZh: '男刺客【B級】精良暗徽。',
    stats: { attack: 44, maxHp: 210, armor: 16, critChance: 0.12, lifesteal: 0.06 },
  },
  grade_a_assassin_sigil: {
    id: 'grade_a_assassin_sigil',
    name: 'Phantom Eclipse Signet',
    nameZh: '蝕月幻影魔戒（A級）',
    slot: 'relic',
    classReq: 'assassin',
    rarity: 'epic',
    levelReq: 18,
    description: 'A-Rank eclipse signet with subtle violet aura.',
    descriptionZh: '男刺客【A級】史詩影戒。',
    stats: { attack: 84, maxHp: 350, armor: 26, critChance: 0.18, lifesteal: 0.09, moveSpeed: 0.08 },
  },
  grade_s_assassin_void_heart: {
    id: 'grade_s_assassin_void_heart',
    name: 'Void Nightblade Core',
    nameZh: '🌑 虛空影刃・極暗神核（S級）',
    slot: 'relic',
    classReq: 'assassin',
    rarity: 'legendary',
    levelReq: 26,
    description: 'Supreme S-Rank Assassin core maximizing evasion, crit, and melee lifesteal.',
    descriptionZh: '男刺客終極【S級】專屬神核：極致暴擊、極速與 15% 暗影吸血！',
    stats: { attack: 150, maxHp: 580, armor: 42, critChance: 0.26, lifesteal: 0.15, moveSpeed: 0.12 },
  },
};

/** Returns the crisp 32-bit pixel-art PNG icon URL for EVERY item in the game! */
export function getItemIconUrl(item: {
  id: string;
  slot: EquipSlot;
  weaponType?: WeaponId;
  rarity?: Rarity;
}): string {
  if (item.id.startsWith('grade_')) {
    if (item.id.includes('_priest_')) return './icons/icon-scepter.png';
    if (item.id.includes('_assassin_')) return './icons/icon-daggers.png';
    return `./icons/item-${item.id}.png?v=1`;
  }
  if (item.slot === 'weapon') {
    const isT1 = item.rarity === 'common';
    if (item.weaponType === 'egg_bazooka') return './icons/icon-egg.png';
    if (item.weaponType === 'fire_staff') {
      if (item.id === 'leg_mage_hellfire_scepter') return './icons/icon-staff-hellfire.png?v=1';
      if (item.id === 'dragon_mage_staff') return './icons/icon-staff-dragon.png?v=1';
      if (item.id === 'saintess_mage_staff') return './icons/icon-staff-saintess.png?v=1';
      if (item.id === 'blood_cult_mage_staff' || item.id === 'leg_mage_crimson_staff') {
        return './icons/icon-staff-blood.png?v=1';
      }
      return isT1 ? './icons/icon-staff-t1.png' : './icons/icon-staff.png';
    }
    if (item.weaponType === 'bow') {
      if (item.id === 'thalassyr_tempest_bow') return './icons/icon-bow-sea.png?v=1';
      if (item.id === 'dragon_archer_bow') return './icons/icon-bow-dragon.png?v=1';
      if (item.id === 'saintess_archer_bow') return './icons/icon-bow-saintess.png?v=1';
      if (item.id === 'blood_cult_archer_bow' || item.id === 'leg_archer_bloodmoon_bow') {
        return './icons/icon-bow-blood.png?v=1';
      }
      return isT1 ? './icons/icon-bow-t1.png' : './icons/icon-bow.png';
    }
    if (item.weaponType === 'axe') {
      if (item.id === 'goliath_titan_axe') return './icons/icon-axe-goliath.png?v=1';
      if (item.id === 'dragon_berserker_axe') return './icons/icon-axe-dragon.png?v=1';
      if (item.id === 'saintess_berserker_axe') return './icons/icon-axe-saintess.png?v=1';
      if (item.id === 'blood_cult_berserker_axe' || item.id === 'leg_berserker_nihil_axe') {
        return './icons/icon-axe-blood.png?v=1';
      }
      return isT1 ? './icons/icon-axe-t1.png' : './icons/icon-axe.png';
    }
    if (item.weaponType === 'holy_scepter') {
      if (item.id === 'leg_priest_dawn_scepter') return './icons/icon-scepter-dawn.png?v=1';
      if (item.id === 'saintess_priest_scepter') return './icons/icon-scepter-saintess.png?v=1';
      if (item.id === 'blood_cult_priest_scepter' || item.id === 'leg_priest_blood_scepter') {
        return './icons/icon-scepter-blood.png?v=1';
      }
      if (item.id === 'dragon_priest_scepter') return './icons/icon-scepter-dragon.png?v=1';
      return isT1 ? './icons/icon-scepter-t1.png' : './icons/icon-scepter.png';
    }
    if (item.weaponType === 'daggers') {
      if (item.id === 'starter_iron_daggers') return './icons/icon-dagger-iron.png?v=1';
      if (item.id === 'meadow_shadow_daggers') return './icons/icon-dagger-nightfang.png?v=1';
      if (item.id === 'rare_assassin_feather_daggers') return './icons/icon-dagger-gale.png?v=1';
      if (item.id === 'epic_assassin_frost_daggers') return './icons/icon-dagger-frost.png?v=1';
      if (item.id === 'leg_assassin_abyss_daggers') return './icons/icon-dagger-abyss.png?v=1';
      if (item.id === 'blood_cult_assassin_daggers' || item.id === 'leg_assassin_blood_daggers') {
        return './icons/icon-dagger-blood.png?v=1';
      }
      if (item.id === 'dragon_assassin_daggers') return './icons/icon-dagger-dragon.png?v=1';
      if (item.id === 'saintess_assassin_daggers') return './icons/icon-dagger-saintess.png?v=1';
      return isT1 ? './icons/icon-dagger-iron.png?v=1' : './icons/icon-dagger-abyss.png?v=1';
    }
    // Knight Swords
    if (item.id === 'cerberus_soulblade') return './icons/icon-sword-cerberus.png?v=1';
    if (item.id === 'dragon_knight_greatsword') return './icons/icon-sword-dragon.png?v=1';
    if (item.id === 'saintess_knight_sword') return './icons/icon-sword-saintess.png?v=1';
    if (item.id === 'blood_cult_knight_sword' || item.id === 'leg_knight_blood_greatsword') {
      return './icons/icon-sword-blood.png?v=1';
    }
    return isT1 ? './icons/icon-sword-t1.png' : './icons/icon-sword.png';
  }
  if (item.slot === 'armor') {
    if (item.id.includes('dragon_')) return './icons/icon-armor-dragon.png?v=1';
    if (item.id === 'saintess_seraph_armor') return './icons/icon-armor-saintess.png?v=1';
    if (item.id === 'blood_cult_armor') return './icons/icon-armor-blood.png?v=1';
    if (item.id === 'goliath_carapace' || item.id === 'sun_pharaoh_plate') return './icons/icon-armor-goliath.png?v=1';
    if (item.id.startsWith('leg_crypt_')) return './icons/icon-armor-crypt.png?v=1';
    return './icons/icon-armor.png?v=1';
  }
  if (item.slot === 'helmet') {
    if (item.id === 'thalassyr_crown') return './icons/wear-crown-sea.png?v=1';
    if (item.id === 'dragon_king_crown') return './icons/wear-dragon-crown.png?v=1';
    if (item.id === 'blood_cult_crown') return './icons/wear-crown-blood.png?v=1';
    if (item.id === 'saintess_halo_crown') return './icons/wear-crown-saintess.png?v=1';
    if (item.id === 'leg_priest_halo_diadem') return './icons/wear-crown-seraph.png?v=1';
    if (item.id === 'leg_knight_soulcrown_helm') return './icons/wear-crown-cerberus.png?v=1';
    if (item.id === 'leg_mage_astral_diadem') return './icons/wear-crown-astral.png?v=1';
    if (item.id === 'leg_archer_eclipse_hood') return './icons/wear-crown-eclipse.png?v=1';
    if (item.id === 'leg_assassin_night_mask') return './icons/wear-crown-phantom.png?v=1';
    if (item.id === 'leg_berserker_wolfking_helm') return './icons/wear-boar-helm.png?v=1';
    return './icons/icon-helmet.png?v=1';
  }
  if (item.slot === 'belt') {
    if (item.id === 'dragon_scale_greaves') return './icons/icon-belt-dragon.png?v=1';
    if (item.id === 'saintess_grace_greaves') return './icons/icon-belt-saintess.png?v=1';
    if (item.id === 'blood_cult_greaves') return './icons/icon-belt-blood.png?v=1';
    return './icons/icon-belt.png?v=1';
  }
  // Bespoke Boss Relic mappings
  if (item.id === 'moon_fox_magatama') return './icons/item-grade_a_mage_foxgem.png?v=1';
  if (item.id === 'dragon_heart_relic') return './icons/item-grade_s_berserker_dragonheart.png?v=1';
  if (item.id === 'blood_lord_sigil') return './icons/item-grade_a_berserker_bloodcrest.png?v=1';
  if (item.id === 'storm_griffin_charm') return './icons/item-grade_c_archer_feather.png?v=1';
  if (item.id === 'rare_feather_war_charm') return './icons/item-grade_b_knight_lancecrest.png?v=1';
  if (item.id === 'sea_serpent_relic') return './icons/item-grade_c_mage_orb.png?v=1';
  return './icons/icon-relic.png?v=1';
}

export interface ClassGradeShopOffer {
  templateId: string;
  grade: GradeTier;
  price: number;
}

/** Complete D -> C -> B -> A -> S Class-Specific Progression Item Shop Catalog for all 4 Classes! */
export const CLASS_GRADE_SHOP_CATALOG: Record<HeroClassId, ClassGradeShopOffer[]> = {
  // Premium gold sink pricing — looting Bosses/Elites/Secrets is MUCH faster & more rewarding than buying directly with Gold!
  knight: [
    { templateId: 'grade_d_knight_emblem', grade: 'D', price: 450 },
    { templateId: 'grade_c_knight_talisman', grade: 'C', price: 1400 },
    { templateId: 'grade_b_knight_lancecrest', grade: 'B', price: 3800 },
    { templateId: 'grade_a_knight_obsidian_seal', grade: 'A', price: 8500 },
    { templateId: 'grade_s_knight_sovereign_grail', grade: 'S', price: 18000 },
  ],
  mage: [
    { templateId: 'grade_d_mage_shard', grade: 'D', price: 450 },
    { templateId: 'grade_c_mage_orb', grade: 'C', price: 1400 },
    { templateId: 'grade_b_mage_grimoire', grade: 'B', price: 3800 },
    { templateId: 'grade_a_mage_foxgem', grade: 'A', price: 8500 },
    { templateId: 'grade_s_mage_astral_core', grade: 'S', price: 18000 },
  ],
  archer: [
    { templateId: 'grade_d_archer_quiver', grade: 'D', price: 450 },
    { templateId: 'grade_c_archer_feather', grade: 'C', price: 1400 },
    { templateId: 'grade_b_archer_bowstring', grade: 'B', price: 3800 },
    { templateId: 'grade_a_archer_venom_tip', grade: 'A', price: 8500 },
    { templateId: 'grade_s_archer_dragon_string', grade: 'S', price: 18000 },
  ],
  berserker: [
    { templateId: 'grade_d_berserker_fang', grade: 'D', price: 450 },
    { templateId: 'grade_c_berserker_warpaint', grade: 'C', price: 1400 },
    { templateId: 'grade_b_berserker_whetstone', grade: 'B', price: 3800 },
    { templateId: 'grade_a_berserker_bloodcrest', grade: 'A', price: 8500 },
    { templateId: 'grade_s_berserker_dragonheart', grade: 'S', price: 18000 },
  ],
  priest: [
    { templateId: 'grade_d_priest_rosary', grade: 'D', price: 450 },
    { templateId: 'grade_c_priest_chalice', grade: 'C', price: 1400 },
    { templateId: 'grade_b_priest_censer', grade: 'B', price: 3800 },
    { templateId: 'grade_a_priest_relic', grade: 'A', price: 8500 },
    { templateId: 'grade_s_priest_seraph_heart', grade: 'S', price: 18000 },
  ],
  assassin: [
    { templateId: 'grade_d_assassin_charm', grade: 'D', price: 450 },
    { templateId: 'grade_c_assassin_claw', grade: 'C', price: 1400 },
    { templateId: 'grade_b_assassin_badge', grade: 'B', price: 3800 },
    { templateId: 'grade_a_assassin_sigil', grade: 'A', price: 8500 },
    { templateId: 'grade_s_assassin_void_heart', grade: 'S', price: 18000 },
  ],
};

export function createItem(templateId: string, upgradeLevel = 0): GearItem {
  const tpl = ITEM_TEMPLATES[templateId] ?? ITEM_TEMPLATES.starter_rusty_sword;
  return {
    id: tpl.id,
    uid: nextItemUid(),
    name: tpl.name,
    nameZh: tpl.nameZh,
    slot: tpl.slot,
    weaponType: tpl.weaponType,
    classReq: tpl.classReq,
    rarity: tpl.rarity,
    levelReq: tpl.levelReq,
    upgradeLevel,
    appearanceTier: tpl.appearanceTier,
    sourceZh: tpl.sourceZh,
    sourceEn: tpl.sourceEn,
    description: tpl.description,
    descriptionZh: tpl.descriptionZh,
    stats: { ...tpl.stats },
  };
}

/** Returns class-tailored Boss drops spanning Rare -> Epic -> Legendary across all 8 Bosses! */
export function getClassBossDrops(bossId: BossId, heroClass: HeroClassId): string[] {
  if (bossId === 'chicken_king') {
    const wep: Record<HeroClassId, string> = {
      knight: 'rare_knight_crest_shieldblade',
      mage: 'rare_mage_feather_staff',
      archer: 'rare_archer_gale_bow',
      berserker: 'rare_berserker_rooster_axe',
      priest: 'rare_priest_feather_scepter',
      assassin: 'rare_assassin_feather_daggers',
    };
    return [wep[heroClass]];
  }
  if (bossId === 'tree_king') {
    const chest: Record<HeroClassId, string> = {
      knight: 'epic_knight_blossom_plate',
      mage: 'epic_mage_moon_robe',
      archer: 'epic_archer_wind_cloak',
      berserker: 'epic_berserker_wolf_mail',
      priest: 'epic_priest_moon_vestment',
      assassin: 'epic_assassin_shadow_coat',
    };
    return [chest[heroClass]];
  }
  if (bossId === 'beetle_king') {
    const belt: Record<HeroClassId, string> = {
      knight: 'epic_knight_scarab_greaves',
      mage: 'epic_mage_sun_sash',
      archer: 'epic_archer_dune_boots',
      berserker: 'epic_berserker_titan_belt',
      priest: 'epic_priest_grace_sash',
      assassin: 'epic_assassin_phantom_boots',
    };
    return [belt[heroClass]];
  }
  if (bossId === 'cerberus') {
    const helm: Record<HeroClassId, string> = {
      knight: 'leg_knight_soulcrown_helm',
      mage: 'leg_mage_astral_diadem',
      archer: 'leg_archer_eclipse_hood',
      berserker: 'leg_berserker_wolfking_helm',
      priest: 'leg_priest_halo_diadem',
      assassin: 'leg_assassin_night_mask',
    };
    const wep: Record<HeroClassId, string> = {
      knight: 'cerberus_soulblade',
      mage: 'leg_mage_hellfire_scepter',
      archer: 'thalassyr_tempest_bow',
      berserker: 'goliath_titan_axe',
      priest: 'leg_priest_dawn_scepter',
      assassin: 'leg_assassin_abyss_daggers',
    };
    return [helm[heroClass], wep[heroClass]];
  }
  if (bossId === 'frost_knight') {
    const frostWep: Record<HeroClassId, string> = {
      knight: 'epic_knight_frostblade',
      mage: 'epic_mage_rime_staff',
      archer: 'epic_archer_glacier_bow',
      berserker: 'epic_berserker_frost_axe',
      priest: 'epic_priest_frost_scepter',
      assassin: 'epic_assassin_frost_daggers',
    };
    return ['frost_knight_talisman', frostWep[heroClass]];
  }
  if (bossId === 'sea_serpent') {
    return ['sea_serpent_relic', 'epic_tidal_greaves'];
  }
  if (bossId === 'mimic_boss') {
    const wep: Record<HeroClassId, string> = {
      knight: 'epic_knight_frostblade',
      mage: 'epic_mage_rime_staff',
      archer: 'epic_archer_glacier_bow',
      berserker: 'epic_berserker_frost_axe',
      priest: 'epic_priest_frost_scepter',
      assassin: 'epic_assassin_frost_daggers',
    };
    return [wep[heroClass]];
  }
  if (bossId === 'crypt_warden') {
    const cryptArmor: Record<HeroClassId, string> = {
      knight: 'leg_crypt_knight_plate',
      mage: 'leg_crypt_mage_shroud',
      archer: 'leg_crypt_archer_mantle',
      berserker: 'leg_crypt_berserker_harness',
      priest: 'leg_crypt_priest_mantle',
      assassin: 'leg_crypt_assassin_shroud',
    };
    return ['crypt_warden_armor', cryptArmor[heroClass]];
  }
  if (bossId === 'storm_griffin') {
    return ['storm_griffin_charm'];
  }
  if (bossId === 'moon_fox') {
    return ['moon_fox_magatama'];
  }
  if (bossId === 'sun_pharaoh') {
    return ['sun_pharaoh_plate', 'earth_golem_relic'];
  }
  if (bossId === 'necro_knight') {
    const sRelic: Record<HeroClassId, string> = {
      knight: 'grade_s_knight_sovereign_grail',
      mage: 'grade_s_mage_astral_core',
      archer: 'grade_s_archer_dragon_string',
      berserker: 'grade_s_berserker_dragonheart',
      priest: 'grade_s_priest_seraph_heart',
      assassin: 'grade_s_assassin_void_heart',
    };
    return [sRelic[heroClass]];
  }
  if (bossId === 'dragon_king') {
    const dragonWep: Record<HeroClassId, string> = {
      knight: 'dragon_knight_greatsword',
      mage: 'dragon_mage_staff',
      archer: 'dragon_archer_bow',
      berserker: 'dragon_berserker_axe',
      priest: 'dragon_priest_scepter',
      assassin: 'dragon_assassin_daggers',
    };
    const dragonArm: Record<HeroClassId, string> = {
      knight: 'dragon_knight_armor',
      mage: 'dragon_mage_armor',
      archer: 'dragon_archer_armor',
      berserker: 'dragon_berserker_armor',
      priest: 'dragon_priest_armor',
      assassin: 'dragon_assassin_armor',
    };
    return [dragonWep[heroClass], dragonArm[heroClass], 'dragon_king_crown', 'dragon_scale_greaves', 'dragon_heart_relic'];
  }
  const bloodWep: Record<HeroClassId, string> = {
    knight: 'leg_knight_blood_greatsword',
    mage: 'leg_mage_crimson_staff',
    archer: 'leg_archer_bloodmoon_bow',
    berserker: 'leg_berserker_nihil_axe',
    priest: 'leg_priest_blood_scepter',
    assassin: 'leg_assassin_blood_daggers',
  };
  return ['blood_lord_sigil', bloodWep[heroClass]];
}

/** Returns guaranteed Legendary Dragon Armor / Greaves when slaying any of the 5 non-King Dragons (3 Wild + 2 Guards)! */
export function getDragonDrakeDropId(heroClass: HeroClassId, element: 'fire' | 'thunder'): string {
  if (element === 'thunder') return 'dragon_scale_greaves';
  const dragonArmor: Record<HeroClassId, string> = {
    knight: 'dragon_knight_armor',
    mage: 'dragon_mage_armor',
    archer: 'dragon_archer_armor',
    berserker: 'dragon_berserker_armor',
    priest: 'dragon_priest_armor',
    assassin: 'dragon_assassin_armor',
  };
  return dragonArmor[heroClass];
}

/** Returns guaranteed tiered class loot for each Co-op Raid Dungeon! */
export function getCoopRaidLootIds(
  dungeonId:
    | 'coop_nest'
    | 'coop_earth'
    | 'coop_fire'
    | 'coop_water'
    | 'coop_blood'
    | 'coop_pharaoh'
    | 'coop_dragon',
  heroClass: HeroClassId
): string[] {
  if (dungeonId === 'coop_nest') {
    return [getClassBossDrops('chicken_king', heroClass)[0], 'rare_feather_war_charm'];
  }
  if (dungeonId === 'coop_earth') {
    return [getClassBossDrops('beetle_king', heroClass)[0], getClassBossDrops('crypt_warden', heroClass)[1]];
  }
  if (dungeonId === 'coop_water') {
    return ['sea_serpent_relic', 'epic_tidal_greaves'];
  }
  if (dungeonId === 'coop_blood') {
    return getClassBossDrops('blood_lord', heroClass);
  }
  if (dungeonId === 'coop_pharaoh') {
    return getClassBossDrops('sun_pharaoh', heroClass);
  }
  if (dungeonId === 'coop_dragon') {
    return getClassBossDrops('dragon_king', heroClass);
  }
  return getClassBossDrops('cerberus', heroClass);
}

/** Full 5-piece S-Rank Saintess Set reward IDs tailored to the player's class (4 visible pieces + Saintess Relic)! */
export function getSaintessSetIds(heroClass: HeroClassId): string[] {
  const wep: Record<HeroClassId, string> = {
    knight: 'saintess_knight_sword',
    mage: 'saintess_mage_staff',
    archer: 'saintess_archer_bow',
    berserker: 'saintess_berserker_axe',
    priest: 'saintess_priest_scepter',
    assassin: 'saintess_assassin_daggers',
  };
  return [
    wep[heroClass],
    'saintess_seraph_armor',
    'saintess_halo_crown',
    'saintess_grace_greaves',
    'saintess_sanctuary_relic',
  ];
}

/** Full 5-piece S-Rank Blood Cult Usurper Set reward IDs tailored to the player's class (4 visible pieces + Blood Cult Relic)! */
export function getBloodCultSetIds(heroClass: HeroClassId): string[] {
  const wep: Record<HeroClassId, string> = {
    knight: 'blood_cult_knight_sword',
    mage: 'blood_cult_mage_staff',
    archer: 'blood_cult_archer_bow',
    berserker: 'blood_cult_berserker_axe',
    priest: 'blood_cult_priest_scepter',
    assassin: 'blood_cult_assassin_daggers',
  };
  return [
    wep[heroClass],
    'blood_cult_armor',
    'blood_cult_crown',
    'blood_cult_greaves',
    'blood_cult_relic',
  ];
}

/** Guaranteed random cross-class A-Rank (epic) gear from ALL 4 classes & slots (Weapon / Armor / Greaves / Relic)! */
export function rollRandomCrossClassARankItemId(): string {
  const pool = Object.values(ITEM_TEMPLATES)
    .filter((tpl) => tpl.rarity === 'epic' && tpl.weaponType !== 'egg_bazooka')
    .map((tpl) => tpl.id);
  if (pool.length === 0) return 'epic_knight_frostblade';
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Salvage / Sell gold value by rarity + upgrade level */
export function getItemSellValue(item: GearItem): number {
  const base: Record<Rarity, number> = {
    common: 18,
    uncommon: 55,
    rare: 140,
    epic: 320,
    legendary: 680,
  };
  return base[item.rarity] + item.upgradeLevel * 95;
}

/** Pick a progressive class-appropriate upgrade item for monsters & elites per zone! */
export function rollProgressiveLootId(zone: ZoneId, heroClass: HeroClassId, isElite: boolean): string {
  const classStage1: Record<HeroClassId, string> = {
    knight: 'ashwood_sword',
    mage: 'meadow_ember_rod',
    archer: 'meadow_longbow',
    berserker: 'boar_cleaver_axe',
    priest: 'meadow_priest_scepter',
    assassin: 'meadow_shadow_daggers',
  };
  const classStage2: Record<HeroClassId, string> = {
    knight: 'knight_runeblade',
    mage: 'rare_mage_feather_staff',
    archer: 'gm_bow',
    berserker: 'marauder_waraxe',
    priest: 'rare_priest_feather_scepter',
    assassin: 'rare_assassin_feather_daggers',
  };
  const classStage3Epic: Record<HeroClassId, string> = {
    knight: 'epic_knight_frostblade',
    mage: 'epic_mage_rime_staff',
    archer: 'epic_archer_glacier_bow',
    berserker: 'epic_berserker_frost_axe',
    priest: 'epic_priest_frost_scepter',
    assassin: 'epic_assassin_frost_daggers',
  };
  const classEpicArmor: Record<HeroClassId, string> = {
    knight: 'epic_knight_blossom_plate',
    mage: 'epic_mage_moon_robe',
    archer: 'epic_archer_wind_cloak',
    berserker: 'epic_berserker_wolf_mail',
    priest: 'epic_priest_moon_vestment',
    assassin: 'epic_assassin_shadow_coat',
  };

  if (zone === 'ashwood') {
    if (isElite) {
      return Math.random() < 0.55 ? classStage2[heroClass] : 'emerald_plume_helm';
    }
    const pool = [classStage1[heroClass], 'meadow_leather_belt', 'meadow_iron_helm', 'meadow_tunic'];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  if (zone === 'map_blossom' || zone === 'great_nest' || zone === 'elder_forest') {
    const pool = isElite
      ? [classStage2[heroClass], 'emerald_plume_helm', classEpicArmor[heroClass]]
      : [classStage2[heroClass], 'emerald_plume_helm', classStage1[heroClass]];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  if (zone === 'map_sunscar') {
    const midHigh = [classStage2[heroClass], classStage3Epic[heroClass], classEpicArmor[heroClass], 'savage_chickenbone_belt'];
    return midHigh[Math.floor(Math.random() * midHigh.length)];
  }
  const highPool = [classStage3Epic[heroClass], classEpicArmor[heroClass], 'savage_chickenbone_belt', 'gnarl_bark_plate'];
  return highPool[Math.floor(Math.random() * highPool.length)];
}

export function getEffectiveItemStats(item: GearItem): GearItem['stats'] {
  const upgMult = 1 + item.upgradeLevel * 0.12;
  const s = item.stats;
  // Balanced S-Rank (legendary) stat budget: keeps S-Rank cleanly ~30-40% stronger than A-Rank
  // without 4x-6x endgame stat inflation that lets players melt A/S Bosses in 15 basic hits!
  const isS = item.rarity === 'legendary';
  const atkScale = isS ? 0.62 : 1.0;
  const defHpScale = isS ? 0.78 : 1.0;
  const critScale = isS ? 0.42 : 1.0;
  const lsScale = isS ? 0.35 : 1.0;
  const elemScale = isS ? 0.45 : 1.0;
  return {
    attack: s.attack ? Math.round(s.attack * atkScale * upgMult) : undefined,
    maxHp: s.maxHp ? Math.round(s.maxHp * defHpScale * upgMult) : undefined,
    armor: s.armor ? Math.round(s.armor * defHpScale * upgMult) : undefined,
    critChance: s.critChance ? +(s.critChance * critScale * (1 + item.upgradeLevel * 0.06)).toFixed(3) : undefined,
    moveSpeed: s.moveSpeed,
    lifesteal: s.lifesteal ? +(s.lifesteal * lsScale).toFixed(3) : undefined,
    fireDamage: s.fireDamage ? Math.round(s.fireDamage * elemScale * upgMult) : undefined,
    bowDamage: s.bowDamage ? Math.round(s.bowDamage * elemScale * upgMult) : undefined,
  };
}

export function xpNeededForLevel(level: number): number {
  // Progressive Souls-like XP curve:
  // Lv.1 -> Lv.2 = 150 XP (EXACTLY 5 Meadow Slimes @ 30 XP each!)
  // Lv.2 -> Lv.3 = 282 XP (~9 Slimes), Lv.3 -> Lv.4 = 481 XP (~16 Slimes), growing steeper every level!
  return Math.round(150 + (level - 1) * 90 + Math.pow(level - 1, 1.85) * 42);
}

export function computePlayerStats(save: PlayerSaveData): ComputedStats {
  const cls = HERO_CLASSES[save.heroClass] ?? HERO_CLASSES.knight;
  const lvl = save.level;
  // Tight, disciplined Souls-like stat curve (no inflated 100k power creep — every level & Boss drop matters!)
  let maxHp = 90 + cls.baseHpBonus + (lvl - 1) * 12;
  let maxStamina = 100;
  let attack = 10 + Math.round(cls.baseAtkBonus * 0.65) + Math.round((lvl - 1) * 5.2);
  let armor = 2 + cls.baseArmorBonus + Math.floor(lvl * 0.85);
  let moveSpeed = Math.round(235 * (1 + cls.baseSpeedBonus));
  let critChance = 0.08 + cls.baseCritBonus;
  let critDamageMult = 1.75;
  // Weapon-Grade Attack Speed Curve:
  // Starter D-Rank is ~32% slower (0.68x) for weighty early combat;
  // C-Rank = 0.78x, B-Rank = 0.88x, A-Rank = 1.00x (original crisp speed!), S-Rank = 1.15x (fastest endgame prestige)!
  const weaponGradeSpeedMap: Record<Rarity, number> = {
    common: 0.68,
    uncommon: 0.78,
    rare: 0.88,
    epic: 1.0,
    legendary: 1.08,
  };
  const equippedWepRarity: Rarity = save.equipped.weapon?.rarity ?? 'common';
  let attackSpeed = weaponGradeSpeedMap[equippedWepRarity] ?? 0.68;
  let lifesteal = cls.baseLifesteal;
  let potionPower = 1.0;
  let goldFind = 1.0;
  let dodgeIframes = 0.36;
  let blastDamage = 1.0;
  let swordMult = 1.0;
  let swordArcBonus = 0;
  let staffMult = 1.0;
  let staffBurnDps = 0;
  let bowMult = 1.0;
  let bowPierce = 0;
  let axeMult = 1.0;
  let axeArmorBreak = 0.45; // Berserker axe naturally cracks armor!
  let scepterMult = 1.0;
  let scepterHealBonus = 0;
  let daggerMult = 1.0;
  let daggerEvasionBonus = 0;
  if (save.heroClass === 'assassin') {
    // Enhanced melee survivability for Shadow Assassin: +35% dodge i-frames!
    dodgeIframes *= 1.35;
  }
  let appearanceTier: 1 | 2 | 3 = 1;
  let weaponTier: 1 | 2 | 3 = 1;
  // Strict 4-Boss Full-Set Progression (weapon + armor + belt + helmet = 4/4 Full Set after Cerberus!):
  // Only collecting ALL 4 Main-Story Boss pieces transforms the hero into the full Evolved Class look from Class Select!
  let mainSetPieces = 0;

  for (const slot of Object.keys(save.equipped) as EquipSlot[]) {
    const it = save.equipped[slot];
    if (!it) continue;
    const eff = getEffectiveItemStats(it);
    if (eff.maxHp) maxHp += eff.maxHp;
    if (eff.attack) attack += eff.attack;
    if (eff.armor) armor += eff.armor;
    if (eff.critChance) critChance += eff.critChance;
    if (eff.moveSpeed) moveSpeed *= 1 + eff.moveSpeed;
    if (eff.lifesteal) lifesteal += eff.lifesteal;
    if (eff.fireDamage) staffMult += eff.fireDamage / 420;
    if (eff.bowDamage) bowMult += eff.bowDamage / 420;
    if (slot === 'weapon') {
      if (it.rarity === 'legendary') weaponTier = 3;
      else if (it.rarity !== 'common') weaponTier = 2;
      if (it.rarity !== 'common') mainSetPieces += 1;
    } else if (slot === 'armor' || slot === 'belt' || slot === 'helmet') {
      if (it.rarity !== 'common') mainSetPieces += 1;
    }
  }
  // Full 4/4 Main-Story Set (Boss #1 Weapon + Boss #2 Chest + Boss #3 Greaves + Boss #4 Cerberus Crown) unlocks FULL EVOLVED CLASS LOOK!
  if (mainSetPieces >= 4) {
    appearanceTier = 3;
    weaponTier = 3;
  }

  for (const node of TALENT_NODES) {
    const map = node.tab === 'hero' ? save.heroPointsSpent : save.weaponPointsSpent;
    const rank = map[node.id] || 0;
    if (rank <= 0) continue;
    const val = node.perRankValue * rank;
    switch (node.effectKey) {
      case 'maxHp': maxHp += val; break;
      case 'goldFind': goldFind += val; break;
      case 'armor': armor += val; break;
      case 'moveSpeed': moveSpeed *= 1 + val; break;
      case 'critChance': critChance += val; break;
      case 'blastDamage': blastDamage += val; break;
      case 'potionPower': potionPower += val; break;
      case 'maxStamina': maxStamina += val; break;
      case 'dodgeIframes': dodgeIframes += val; break;
      case 'lifesteal': lifesteal += val; break;
      case 'thornsArmor': armor += 18 * rank; maxHp += 60 * rank; break;
      case 'attackSpeed': attackSpeed += val; break;
      case 'swordDamage': swordMult += val; break;
      case 'swordArc': swordArcBonus += val; break;
      case 'swordBleed': armor += 5 * rank; swordMult += val; break;
      case 'swordWhirlwind': swordMult += 0.25; break;
      case 'staffDamage': staffMult += val; break;
      case 'staffBurn': staffBurnDps += val; break;
      case 'staffSplash': blastDamage += val; staffMult += val * 0.6; break;
      case 'staffMeteor': staffMult += 0.28; break;
      case 'bowDamage': bowMult += val; break;
      case 'bowPierce': bowPierce += val; break;
      case 'bowCrit': critChance += val; break;
      case 'bowVolley': bowMult += 0.24; break;
      case 'axeDamage': axeMult += val; break;
      case 'axeArmorBreak': axeArmorBreak += val; axeMult += 0.1 * rank; break;
      case 'axeBloodlust': lifesteal += val; maxHp += 25 * rank; break;
      case 'axeEarthshatter': axeMult += 0.3; break;
      case 'scepterDamage': scepterMult += val; break;
      case 'scepterHeal': scepterHealBonus += val; break;
      case 'scepterSmite': scepterMult += val; armor += 4 * rank; break;
      case 'scepterSanctuary': scepterMult += 0.25; scepterHealBonus += 0.25; break;
      case 'daggerDamage': daggerMult += val; break;
      case 'daggerEvasion': daggerEvasionBonus += val; critChance += 0.05 * rank; break;
      case 'daggerBleed': daggerMult += val; lifesteal += 0.02 * rank; break;
      case 'daggerShadowstep': daggerMult += 0.28; maxHp += 40; break;
    }
  }

  // Apply active Sovereign Crest ("王權聖紋") passive blessing if unlocked & equipped!
  if (save.activeCrest) {
    const c = save.activeCrest;
    const hasFeather = c === 'crest_feather' && save.defeatedBosses.includes('chicken_king');
    const hasBlossom = c === 'crest_blossom' && save.defeatedBosses.includes('tree_king');
    const hasEarth = c === 'crest_earth' && save.defeatedBosses.includes('beetle_king');
    const hasEnd = c === 'crest_end' && save.defeatedBosses.includes('cerberus');
    if (hasFeather) {
      maxHp *= 1.1;
      attack *= 1.1;
      moveSpeed *= 1.08;
    } else if (hasBlossom) {
      maxHp *= 1.2;
      potionPower += 0.35;
    } else if (hasEarth) {
      maxHp *= 1.15;
      maxStamina *= 1.25;
      critDamageMult += 0.15;
    } else if (hasEnd) {
      attack *= 1.22;
      critChance += 0.12;
      lifesteal += 0.04;
    }
  }

  // Side Quest ③ World Consequence: Returning the Bloodstained Oathblade redeems King Aldric -> Permanent Royal Blessing!
  if (save.storyProgress?.flags?.kingRedeemed) {
    maxHp += 150;
    attack += 25;
  }
  // Multi-stage Princess Wreath Side Quest permanent blessing!
  if (save.storyProgress?.flags?.princessWreathBlessed) {
    maxHp += 80;
    attack += 15;
  }
  // Golden Seeds strengthen Sacred Flask healing (+8% per seed collected!)
  if (save.goldenSeeds && save.goldenSeeds.length > 0) {
    potionPower += save.goldenSeeds.length * 0.08;
  }

  return {
    maxHp: Math.round(maxHp),
    maxStamina: Math.round(maxStamina),
    attack: Math.round(attack),
    armor: Math.round(armor),
    moveSpeed: Math.round(moveSpeed),
    critChance: Math.min(0.55, critChance),
    critDamageMult,
    attackSpeed,
    lifesteal: Math.min(0.14, lifesteal),
    potionPower,
    goldFind,
    dodgeIframes,
    blastDamage,
    swordMult,
    swordArcBonus,
    staffMult,
    staffBurnDps,
    bowMult,
    bowPierce,
    axeMult,
    axeArmorBreak,
    scepterMult,
    scepterHealBonus,
    daggerMult,
    daggerEvasionBonus,
    appearanceTier,
    weaponTier,
  };
}

export interface TryFightPreset {
  id: string;
  label: string;
  labelZh: string;
  zone: ZoneId;
  spawnX?: number;
  spawnY?: number;
  level: number;
  gold: number;
  unlockedEggBazooka: boolean;
  equippedIds: string[];
  defeatedBosses: BossId[];
}

export const TRY_FIGHT_PRESETS: TryFightPreset[] = [
  {
    id: 'ashwood',
    label: 'Ashwood (Lv.1 Start)',
    labelZh: '灰木營地 Lv.1',
    zone: 'ashwood',
    level: 1,
    gold: 80,
    unlockedEggBazooka: false,
    equippedIds: [],
    defeatedBosses: [],
  },
  {
    id: 'chicken',
    label: 'The Big Cock (Rec Lv.10)',
    labelZh: '第 1 關・巨雞王（建議 10 級）',
    zone: 'great_nest',
    level: 15,
    gold: 770,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'meadow_tunic', 'meadow_leather_belt'],
    defeatedBosses: [],
  },
  {
    id: 'evergaol_frost',
    label: 'Frost Evergaol (Rec Lv.14)',
    labelZh: '隱藏監牢 ①・霜刃騎士（建議 14 級）',
    zone: 'evergaol_frost',
    level: 16,
    gold: 880,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'meadow_tunic', 'meadow_leather_belt'],
    defeatedBosses: ['chicken_king'],
  },
  {
    id: 'elder_tree',
    label: 'The Elder Tree (Rec Lv.15)',
    labelZh: '第 2 關・古樹王（建議 15 級）',
    zone: 'elder_forest',
    level: 20,
    gold: 950,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'savage_chickenbone_belt', 'gnarl_bark_plate'],
    defeatedBosses: ['chicken_king'],
  },
  {
    id: 'temple_water',
    label: 'Temple of Water (Rec Lv.18)',
    labelZh: '隱藏神殿・水之神殿海龍王（建議 18 級）',
    zone: 'temple_water',
    level: 22,
    gold: 1600,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'gnarl_bark_plate', 'savage_chickenbone_belt', 'frost_knight_talisman'],
    defeatedBosses: ['chicken_king', 'tree_king'],
  },
  {
    id: 'temple_earth',
    label: 'Goliathorn (Rec Lv.20)',
    labelZh: '第 3 關・大地甲蟲王（建議 20 級）',
    zone: 'temple_earth',
    level: 25,
    gold: 1200,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'gnarl_bark_plate', 'savage_chickenbone_belt'],
    defeatedBosses: ['chicken_king', 'tree_king'],
  },
  {
    id: 'catacomb_crypt',
    label: "Hero's Catacomb (Rec Lv.22)",
    labelZh: '隱藏墓地・英靈地下墓地（建議 22 級）',
    zone: 'catacomb_crypt',
    level: 26,
    gold: 2100,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'gnarl_bark_plate', 'savage_chickenbone_belt', 'frost_knight_talisman'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king'],
  },
  {
    id: 'temple_fire',
    label: 'Temple of Fire (Rec Lv.25)',
    labelZh: '第 4 關・火焰神殿（建議 25 級）',
    zone: 'temple_fire',
    level: 30,
    gold: 2600,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'goliath_carapace', 'savage_chickenbone_belt', 'earth_golem_relic'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king', 'sea_serpent'],
  },
  {
    id: 'cerberus',
    label: 'Cerberus (Rec Lv.25)',
    labelZh: '第 4 關・三頭地獄犬（建議 25 級）',
    zone: 'temple_fire',
    spawnX: 2380,
    spawnY: 750,
    level: 30,
    gold: 2800,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'goliath_carapace', 'savage_chickenbone_belt', 'earth_golem_relic'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king', 'sea_serpent'],
  },
  {
    id: 'evergaol_blood',
    label: 'Blood Lord Evergaol (Rec Lv.28)',
    labelZh: '終局監牢 ②・鮮血君王（建議 28 級）',
    zone: 'evergaol_blood',
    level: 32,
    gold: 3500,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'crypt_warden_armor', 'savage_chickenbone_belt', 'frost_knight_talisman'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king', 'cerberus'],
  },
  {
    id: 'ruins_griffin',
    label: 'Storm Castle Ruins (Rec Lv.12)',
    labelZh: '新代表關卡 ①・風暴雷羽獅鷲王（建議 12 級）',
    zone: 'ruins_griffin',
    level: 14,
    gold: 840,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'meadow_tunic', 'meadow_leather_belt'],
    defeatedBosses: ['chicken_king'],
  },
  {
    id: 'shrine_fox',
    label: 'Crimson Fox Shrine (Rec Lv.17)',
    labelZh: '新代表關卡 ②・紅月九尾幻月狐（建議 17 級）',
    zone: 'shrine_fox',
    level: 20,
    gold: 1350,
    unlockedEggBazooka: false,
    equippedIds: ['emerald_plume_helm', 'gnarl_bark_plate', 'savage_chickenbone_belt', 'storm_griffin_charm'],
    defeatedBosses: ['chicken_king', 'tree_king'],
  },
  {
    id: 'pyramid_pharaoh',
    label: 'Golden Sun Pyramid (Rec Lv.23)',
    labelZh: '新代表關卡 ③・烈日法老王（建議 23 級）',
    zone: 'pyramid_pharaoh',
    level: 26,
    gold: 2300,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'gnarl_bark_plate', 'savage_chickenbone_belt', 'moon_fox_magatama'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king'],
  },
  {
    id: 'dragon_sanctum',
    label: 'Dragon King Throne (Rec Lv.30)',
    labelZh: '👑 蒼穹滅世古龍皇王座・德拉貢（建議 30 級）',
    zone: 'dragon_throne',
    level: 34,
    gold: 4800,
    unlockedEggBazooka: false,
    equippedIds: ['thalassyr_crown', 'sun_pharaoh_plate', 'dragon_scale_greaves', 'blood_lord_sigil'],
    defeatedBosses: ['chicken_king', 'tree_king', 'beetle_king', 'cerberus', 'blood_lord'],
  },
];

/** Create a brand-new Lv.1 Hero starting with HUMBLE basic gear to grow via drops! */
export function createDefaultSave(
  startLevel = 1,
  heroClass: HeroClassId = 'knight'
): PlayerSaveData {
  const cls = HERO_CLASSES[heroClass] ?? HERO_CLASSES.knight;
  const base: PlayerSaveData = {
    version: 2,
    heroClass,
    level: startLevel,
    xp: 0,
    gold: startLevel === 1 ? 60 : 400,
    hp: 120,
    potions: 3,
    chickenLegs: 3,
    activeWeapon: cls.primaryWeapon,
    unlockedEggBazooka: false,
    heroPointsSpent: {},
    weaponPointsSpent: {},
    equipped: {
      weapon: createItem(cls.starterWeaponId),
      armor: createItem(cls.starterArmorId),
    },
    inventory: [],
    defeatedBosses: [],
    currentZone: 'ashwood',
    deaths: 0,
    playTimeSec: 0,
    earthPuzzleSolved: false,
    waterPuzzleSolved: false,
    storyProgress: createInitialStoryProgress(),
    settings: {
      language: 'zh',
      controlMode: 'hybrid_dual',
      handedness: 'right_attack',
      difficulty: 'classic',
      cameraShake: 0.75,
      sfxVolume: 0.75,
      bgmVolume: 0.45,
    },
  };
  const stats = computePlayerStats(base);
  base.hp = stats.maxHp;
  return base;
}

export function createSaveFromPreset(
  preset: TryFightPreset,
  prevSettings?: PlayerSaveData['settings'],
  heroClass: HeroClassId = 'knight'
): PlayerSaveData {
  const cls = HERO_CLASSES[heroClass] ?? HERO_CLASSES.knight;
  const save = createDefaultSave(preset.level, heroClass);
  if (prevSettings) save.settings = { ...prevSettings };
  save.gold = preset.gold;
  save.unlockedEggBazooka = preset.unlockedEggBazooka;
  save.currentZone = preset.zone;
  save.defeatedBosses = [...preset.defeatedBosses];
  if (preset.zone === 'great_nest') unlockBossChapterInStory(save, 1);
  else if (preset.zone === 'elder_forest') unlockBossChapterInStory(save, 2);
  else if (preset.zone === 'temple_earth') unlockBossChapterInStory(save, 3);
  else if (preset.zone === 'temple_fire') unlockBossChapterInStory(save, 4);

  if (preset.level > 1) {
    save.equipped = {};
    // Give class-appropriate tier weapon for Try-a-Fight!
    const classWep =
      preset.level >= 19
        ? heroClass === 'knight'
          ? 'cerberus_soulblade'
          : heroClass === 'mage'
            ? 'gnarlheart_staff'
            : heroClass === 'archer'
              ? 'thalassyr_tempest_bow'
              : 'goliath_titan_axe'
        : preset.level >= 14
          ? heroClass === 'knight'
            ? 'knight_runeblade'
            : heroClass === 'mage'
              ? 'gnarlheart_staff'
              : heroClass === 'archer'
                ? 'gm_bow'
                : 'marauder_waraxe'
          : heroClass === 'knight'
            ? 'ashwood_sword'
            : heroClass === 'mage'
              ? 'meadow_ember_rod'
              : heroClass === 'archer'
                ? 'meadow_longbow'
                : 'boar_cleaver_axe';

    save.equipped.weapon = createItem(classWep, preset.level >= 19 ? 2 : preset.level >= 15 ? 1 : 0);
    for (const id of preset.equippedIds) {
      const it = createItem(id, preset.level >= 19 ? 2 : preset.level >= 15 ? 1 : 0);
      save.equipped[it.slot] = it;
    }
    save.activeWeapon = cls.primaryWeapon;
    save.potions = 8;
    save.chickenLegs = 20;

    if (preset.level >= 10) {
      save.heroPointsSpent['h_vitality'] = 3;
      save.heroPointsSpent['h_fleetfoot'] = 2;
      save.heroPointsSpent['h_ironskin'] = 2;
    }
    if (preset.level >= 15) {
      save.heroPointsSpent['h_pockets'] = 2;
      save.heroPointsSpent['h_keeneye'] = 2;
      save.heroPointsSpent['h_volatile'] = 2;
      save.heroPointsSpent['h_shadowstep'] = 1;
    }
    if (preset.level >= 19) {
      save.heroPointsSpent['h_reaper'] = 1;
      save.heroPointsSpent['h_mend'] = 2;
      save.heroPointsSpent['h_juggernaut'] = 1;
    }
  }

  const stats = computePlayerStats(save);
  save.hp = stats.maxHp;
  return save;
}
