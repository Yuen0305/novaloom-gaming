import type { HeroClassId, TalentTabId, WeaponId } from './types';

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  nameZh: string;
  title: string;
  titleZh: string;
  primaryWeapon: WeaponId;
  talentTab: TalentTabId;
  starterSpriteUrl: string;
  spriteUrl: string;
  starterWeaponIconUrl: string;
  weaponIconUrl: string;
  starterWeaponId: string;
  starterArmorId: string;
  baseHpBonus: number;
  baseAtkBonus: number;
  baseArmorBonus: number;
  baseSpeedBonus: number; // multiplier delta e.g. 0.12 = +12%
  baseCritBonus: number;
  baseLifesteal: number;
  skillName: string;
  skillNameZh: string;
  desc: string;
  descZh: string;
  ratings: { hp: number; atk: number; aspd: number; spd: number; def: number; crit: number }; // 1..5 bars (6 core attributes!)
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    nameZh: '白髮騎士',
    title: 'Sword & Shield Guardian',
    titleZh: '劍盾守護者（A 款）',
    primaryWeapon: 'sword',
    talentTab: 'sword',
    starterSpriteUrl: './sprites/class-knight-t1.png',
    spriteUrl: './sprites/class-knight.png',
    starterWeaponIconUrl: './icons/icon-sword-t1.png',
    weaponIconUrl: './icons/icon-sword.png',
    starterWeaponId: 'starter_rusty_sword',
    starterArmorId: 'starter_linen_tunic',
    baseHpBonus: 35,
    baseAtkBonus: 6,
    baseArmorBonus: 7,
    baseSpeedBonus: 0.02,
    baseCritBonus: 0.06,
    baseLifesteal: 0,
    skillName: 'Soul Whirlwind',
    skillNameZh: '主動戰技：360° 黃金旋風斬',
    desc: 'Balanced swordsman with Shield Guard (-12% damage taken) and +35% Boss Poise Break for faster 2x staggers.',
    descZh: '攻守兼備的經典白髮騎士！自帶【🛡️ 聖盾格擋（常駐減傷 12%）】＋【💥 普攻破架勢 +35%】更快打暈 Boss 處決！',
    ratings: { hp: 4, atk: 3, aspd: 4, spd: 3, def: 5, crit: 3 },
  },
  mage: {
    id: 'mage',
    name: 'Soul Mage',
    nameZh: '暗夜法師',
    title: 'Hooded Fireball Caster',
    titleZh: '暗夜連帽魂獵（C 款）',
    primaryWeapon: 'fire_staff',
    talentTab: 'fire_staff',
    starterSpriteUrl: './sprites/class-mage-t1.png',
    spriteUrl: './sprites/class-mage.png',
    starterWeaponIconUrl: './icons/icon-staff-t1.png',
    weaponIconUrl: './icons/icon-staff.png',
    starterWeaponId: 'starter_driftwood_staff',
    starterArmorId: 'starter_novice_robe',
    baseHpBonus: -10,
    baseAtkBonus: 14,
    baseArmorBonus: 1,
    baseSpeedBonus: 0.05,
    baseCritBonus: 0.06,
    baseLifesteal: 0,
    skillName: 'Cataclysm Fire Nova',
    skillNameZh: '主動戰技：焚世烈焰星爆',
    desc: 'Mysterious hooded caster hurling homing fireballs that ignite foes and erupt in fiery novas.',
    descZh: '神秘兜帽火焰法師！遠程施放追蹤火球點燃敵人，長按釋放全場爆裂烈焰星爆。',
    ratings: { hp: 1, atk: 5, aspd: 1, spd: 3, def: 1, crit: 3 },
  },
  archer: {
    id: 'archer',
    name: 'Ranger Archer',
    nameZh: '冒險弓箭手',
    title: 'Classic Bow Marksman',
    titleZh: '復古經典少年（D 款）',
    primaryWeapon: 'bow',
    talentTab: 'bow',
    starterSpriteUrl: './sprites/class-archer-t1.png',
    spriteUrl: './sprites/class-archer.png',
    starterWeaponIconUrl: './icons/icon-bow-t1.png',
    weaponIconUrl: './icons/icon-bow.png',
    starterWeaponId: 'starter_shortbow',
    starterArmorId: 'starter_scout_jerkin',
    baseHpBonus: -4,
    baseAtkBonus: 9,
    baseArmorBonus: 3,
    baseSpeedBonus: 0.13,
    baseCritBonus: 0.14,
    baseLifesteal: 0,
    skillName: 'Storm Volley',
    skillNameZh: '主動戰技：扇形暴雨箭陣',
    desc: 'Lightning-fast marksman with high crit, swift footwork, piercing arrows, and multi-shot volleys.',
    descZh: '靈活敏捷的復古弓箭手！全職最快攻速配高跑速與暴擊，連發貫穿箭與暴雨箭陣風箏 Boss。',
    ratings: { hp: 2, atk: 4, aspd: 5, spd: 4, def: 2, crit: 4 },
  },
  berserker: {
    id: 'berserker',
    name: 'Wolf Berserker',
    nameZh: '狼骨狂戰士',
    title: 'Battle Axe Crusher',
    titleZh: '狂野巨斧戰士（F 款）',
    primaryWeapon: 'axe',
    talentTab: 'axe',
    starterSpriteUrl: './sprites/class-berserker-t1.png',
    spriteUrl: './sprites/class-berserker.png',
    starterWeaponIconUrl: './icons/icon-axe-t1.png',
    weaponIconUrl: './icons/icon-axe.png',
    starterWeaponId: 'starter_iron_hatchet',
    starterArmorId: 'starter_pelt_vest',
    baseHpBonus: 72,
    baseAtkBonus: 5,
    baseArmorBonus: 2,
    baseSpeedBonus: -0.09,
    baseCritBonus: 0.08,
    baseLifesteal: 0.03,
    skillName: 'Titan Earthshatter',
    skillNameZh: '主動戰技：狂暴碎地巨斧斬',
    desc: 'Highest HP juggernaut with slowest full-HP footwork: every 1% HP lost micro-scales Bloodlust in order — DEF (99%), Speed (<=80%), ATK & Attack Speed (<=60%) — peaking at MAXIMUM CAP at 30% HP to surpass all classes!',
    descZh: '滿血步速最慢但血量全職最高！每跌 1% 血即時微調強化：①99%起加防 ➜ ②≤80%加跑速 ➜ ③≤60%加攻＋攻速，壓到【三成血 30%】全數值拉滿封頂（反超其他職業）並靠 13% 吸血高技術控血！',
    ratings: { hp: 5, atk: 2, aspd: 3, spd: 1, def: 2, crit: 3 },
  },
  priest: {
    id: 'priest',
    name: 'Holy Priestess',
    nameZh: '神聖女牧師',
    title: 'Radiant Light Cleric',
    titleZh: '聖光治癒女祭司（G 款）',
    primaryWeapon: 'holy_scepter',
    talentTab: 'holy_scepter',
    starterSpriteUrl: './sprites/class-priest-t1.png?v=2',
    spriteUrl: './sprites/class-priest.png?v=2',
    starterWeaponIconUrl: './icons/icon-scepter-t1.png',
    weaponIconUrl: './icons/icon-scepter.png',
    starterWeaponId: 'starter_oak_scepter',
    starterArmorId: 'starter_cleric_vestment',
    baseHpBonus: -2,
    baseAtkBonus: 3,
    baseArmorBonus: 6,
    baseSpeedBonus: -0.02,
    baseCritBonus: 0.05,
    baseLifesteal: 0.04,
    skillName: 'Sanctuary Prayer / Celestial Smite',
    skillNameZh: '主動戰技：雙形態【🕊️ 聖域大治癒 ⇄ ⚡ 天界聖雷審判】',
    desc: 'Graceful Holy Priestess with Dual-Stance Converter: Heal Stance has lowest basic attack (0.82x) + 3rd-hit +8% HP heal & 38% HP Sanctuary Heal; Smite Stance boosts basic attack (1.18x) + 3rd-hit AOE smite & Celestial Lightning Pillars!',
    descZh: '優雅聖潔嘅神聖女牧師！附帶【🔄 雙形態轉換器】：保護補血模式普攻最低（0.82×）但每 3 下回血 8% 兼放 38% 大群補；切換攻擊審判模式普攻即時提升（1.18×）並可施放天界聖雷審判！',
    ratings: { hp: 2, atk: 1, aspd: 2, spd: 2, def: 4, crit: 2 },
  },
  assassin: {
    id: 'assassin',
    name: 'Shadow Assassin',
    nameZh: '影襲男刺客',
    title: 'Twin-Blade Nightblade',
    titleZh: '暗影雙刃刺客（H 款）',
    primaryWeapon: 'daggers',
    talentTab: 'daggers',
    starterSpriteUrl: './sprites/class-assassin-t1.png?v=2',
    spriteUrl: './sprites/class-assassin.png?v=2',
    starterWeaponIconUrl: './icons/icon-daggers-t1.png',
    weaponIconUrl: './icons/icon-daggers.png',
    starterWeaponId: 'starter_iron_daggers',
    starterArmorId: 'starter_shadow_jerkin',
    baseHpBonus: -6,
    baseAtkBonus: 11,
    baseArmorBonus: 4,
    baseSpeedBonus: 0.16,
    baseCritBonus: 0.2,
    baseLifesteal: 0.06,
    skillName: 'Phantom Thousand Cuts',
    skillNameZh: '主動戰技：瞬影千刃斬',
    desc: 'Fastest-moving glass-cannon Nightblade (#2 ATK & #2 ASPD) fortified for melee combat with 18% passive Shadow Evasion, +35% dodge i-frames, 6% siphon lifesteal & post-dodge Ambush (1.85x Crit + 8% HP heal)!',
    descZh: '全職最快移速＋第 2 攻速／攻擊嘅脆皮高爆雙刃刺客！靠【💨 18% 被動暗影閃避】＋【翻滾無敵幀 +35%】＋【6% 吸血】＋【背刺必暴回血 8%】喺近戰極限生存！',
    ratings: { hp: 2, atk: 4, aspd: 5, spd: 5, def: 3, crit: 5 },
  },
};

export const HERO_CLASS_LIST: HeroClassDef[] = [
  HERO_CLASSES.knight,
  HERO_CLASSES.mage,
  HERO_CLASSES.archer,
  HERO_CLASSES.berserker,
  HERO_CLASSES.priest,
  HERO_CLASSES.assassin,
];

export function getHeroSpriteUrl(heroClass: HeroClassId, appearanceTier: 1 | 2 | 3): string {
  const cls = HERO_CLASSES[heroClass] ?? HERO_CLASSES.knight;
  return appearanceTier <= 1 ? cls.starterSpriteUrl : cls.spriteUrl;
}

export function getHeroWeaponIconUrl(weapon: WeaponId, weaponTier: 1 | 2 | 3): string {
  if (weapon === 'egg_bazooka') return './icons/icon-egg.png';
  const suffix = weaponTier <= 1 ? '-t1' : '';
  if (weapon === 'sword') return `./icons/icon-sword${suffix}.png`;
  if (weapon === 'fire_staff') return `./icons/icon-staff${suffix}.png`;
  if (weapon === 'bow') return `./icons/icon-bow${suffix}.png`;
  if (weapon === 'axe') return `./icons/icon-axe${suffix}.png`;
  if (weapon === 'holy_scepter') return `./icons/icon-scepter${suffix}.png`;
  if (weapon === 'daggers') return `./icons/icon-daggers${suffix}.png`;
  return `./icons/icon-sword${suffix}.png`;
}
