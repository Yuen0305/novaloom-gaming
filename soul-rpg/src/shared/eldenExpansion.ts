import type { EnemyEntity, PhysickTearId, PlayerSaveData, SpiritAshId, ZoneId } from './types';

export type SpiritAshRole = 'tank' | 'ranged_dps' | 'assassin' | 'support' | 'apex';
export type SpiritAshTier = 'B' | 'A' | 'S';

export interface SpiritAshDef {
  id: SpiritAshId;
  icon: string;
  name: string;
  nameZh: string;
  tier: SpiritAshTier;
  tierLabelZh: string;
  ashLevel: number; // Fixed power level (Lv.5..25); Mimic Tear uses 0 = scales dynamically to player's own level (nerfed)!
  role: SpiritAshRole;
  roleLabelZh: string;
  bestForZh: string;
  taunt?: boolean;
  count: number;
  summary: string;
  summaryZh: string;
  unlockHintZh: string;
  hpRatio: number; // relative to player maxHp (balanced Soulslike helper ratios!)
  atkRatio: number; // relative to player attack
  speed: number;
  durationSec: number;
  color: string;
  ranged?: boolean;
  healsPlayer?: boolean;
  statusEffect?: 'bleed' | 'frost';
}

export const SPIRIT_ASHES: Record<SpiritAshId, SpiritAshDef> = {
  ash_wolves: {
    id: 'ash_wolves',
    icon: '🐺',
    name: 'Lone Wolf Bell',
    nameZh: '離群銀狼（雙狼）',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.5',
    ashLevel: 5,
    role: 'assassin',
    roleLabelZh: '🐺 雙狼包抄突襲',
    bestForZh: '全職業通用・干擾走位',
    count: 2,
    summary: 'Summons 2 agile spectral wolves that flank & distract foes.',
    summaryZh: '召喚 2 隻透明靈體銀狼包抄干擾敵人，分擔前期壓力。',
    unlockHintZh: '初始持有',
    hpRatio: 0.48,
    atkRatio: 0.24,
    speed: 245,
    durationSec: 32,
    color: '#80d8ff',
  },
  ash_bear: {
    id: 'ash_bear',
    icon: '🐻',
    name: 'Ironclad Runebear Bell',
    nameZh: '鐵甲裂地巨熊',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.11',
    ashLevel: 11,
    role: 'tank',
    roleLabelZh: '🛡️ 前排嘲諷重坦',
    bestForZh: '推薦配：法師／弓箭手（頂傷吸仇恨）',
    taunt: true,
    count: 1,
    summary: 'Tanky spectral bear that taunts enemies & absorbs hits for ranged heroes.',
    summaryZh: '重甲狂熊主動嘲諷吸住仇恨，讓法師／弓箭手爭取安全輸出空檔。',
    unlockHintZh: '地圖 ① 灰木原野高階精英掉落',
    hpRatio: 1.45,
    atkRatio: 0.34,
    speed: 175,
    durationSec: 38,
    color: '#ffab40',
  },
  ash_hawk: {
    id: 'ash_hawk',
    icon: '🦅',
    name: 'Stormhawk Bell',
    nameZh: '蒼櫻疾風雷鷹',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.13',
    ashLevel: 13,
    role: 'ranged_dps',
    roleLabelZh: '🌪️ 後排遊擊遠攻',
    bestForZh: '推薦配：騎士／狂戰士（空中支援）',
    count: 1,
    summary: 'Swift aerial spirit hawk kiting at range with light wind-feather volleys.',
    summaryZh: '後排拉打連射風刃羽毛，幫近戰補刀兼清小怪。',
    unlockHintZh: '地圖 ② 落櫻古林高階精英掉落',
    hpRatio: 0.62,
    atkRatio: 0.38,
    speed: 265,
    durationSec: 35,
    color: '#69f0ae',
    ranged: true,
  },
  ash_knight: {
    id: 'ash_knight',
    icon: '🛡️',
    name: 'Frostguard Knight Bell',
    nameZh: '永霜重甲騎士',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.14',
    ashLevel: 14,
    role: 'tank',
    roleLabelZh: '🛡️ 前排破甲騎士坦',
    bestForZh: '推薦配：法師／弓箭手（扛傷＋凍傷）',
    taunt: true,
    count: 1,
    summary: 'Armored front-line taunt knight whose frost greatsword chips armor.',
    summaryZh: '舉盾嘲諷穩守前線，永霜巨劍附帶少量【❄️ 凍傷】累積。',
    unlockHintZh: '地圖 ② 落櫻古林高階精英掉落',
    hpRatio: 1.35,
    atkRatio: 0.38,
    speed: 185,
    durationSec: 38,
    color: '#40c4ff',
    statusEffect: 'frost',
  },
  ash_lion: {
    id: 'ash_lion',
    icon: '🦁',
    name: 'Sunscar Flame Lion Bell',
    nameZh: '荒沙黃金炎獅王',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.20',
    ashLevel: 20,
    role: 'assassin',
    roleLabelZh: '🦁 高階狂暴出血猛獸',
    bestForZh: '推薦配：騎士／輔助（高階出血突擊）',
    count: 1,
    summary: 'High-tier desert lion that pounces & adds heavy Bleed buildup.',
    summaryZh: '高階黃金炎獅撲咬敵人，強力協助累積【🩸 出血】削血。',
    unlockHintZh: '地圖 ③ 荒沙遺跡高階精英掉落',
    hpRatio: 1.05,
    atkRatio: 0.52,
    speed: 255,
    durationSec: 40,
    color: '#ffd54f',
    statusEffect: 'bleed',
  },
  ash_mimic: {
    id: 'ash_mimic',
    icon: '✨',
    name: 'Mimic Tear Bell (Raid Legend)',
    nameZh: '👑 仿身淚滴（複製自己）',
    tier: 'S',
    tierLabelZh: 'S級 · 隨你等級 (弱化)',
    ashLevel: 0,
    role: 'apex',
    roleLabelZh: '👑 動態弱化分身',
    bestForZh: '隨玩家本身等級浮動（62% 攻 / 95% 血弱化版）',
    count: 1,
    summary: 'Scales dynamically to your own Level, nerfed to ~62% ATK & 95% HP so it stays balanced!',
    summaryZh: '強度完全取決於你本身等級，再作平衡弱化（約 62% 攻・95% 血），陪你並肩而不搶風頭！',
    unlockHintZh: '於【無盡沙霧迷域】迷宮中誤踏隱藏鏡像傳送門，擊敗「仿身淚滴（自己打自己）」後拾取！',
    hpRatio: 0.95,
    atkRatio: 0.62,
    speed: 235,
    durationSec: 45,
    color: '#e040fb',
  },
  ash_jellyfish: {
    id: 'ash_jellyfish',
    icon: '🪼',
    name: 'Spirit Jellyfish Aurelia',
    nameZh: '靈魂水母・庫拉拉',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.7',
    ashLevel: 7,
    role: 'support',
    roleLabelZh: '❄️ 控場凍傷＋副坦',
    bestForZh: '全職業適配（輔助掛凍傷）',
    taunt: true,
    count: 1,
    summary: 'Floating spectral jellyfish firing frost-venom bolts to draw light aggro.',
    summaryZh: '浮空透明水母，協助吸怪兼慢慢疊加【❄️ 凍傷】易傷。',
    unlockHintZh: '擊敗第 1 關巨雞王掉落',
    hpRatio: 1.25,
    atkRatio: 0.24,
    speed: 135,
    durationSec: 40,
    color: '#80deea',
    ranged: true,
    statusEffect: 'frost',
  },
  ash_militia: {
    id: 'ash_militia',
    icon: '🛡️',
    name: 'Ashwood Greatshield Soldiers (x2)',
    nameZh: '灰木雙盾英靈衛兵（雙人）',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.10',
    ashLevel: 10,
    role: 'tank',
    roleLabelZh: '🛡️ 雙盾銅牆壁壘',
    bestForZh: '推薦配：法師／弓箭手（雙人頂怪）',
    taunt: true,
    count: 2,
    summary: '2 armored greatshield phantoms holding the front line with taunt.',
    summaryZh: '召喚 2 名重盾衛兵同時喺前面頂怪，幫脆皮遠程拉開輸出空間。',
    unlockHintZh: '擊敗霜刃騎士解鎖',
    hpRatio: 0.96,
    atkRatio: 0.22,
    speed: 168,
    durationSec: 36,
    color: '#90caf9',
  },
  ash_storm_eagle: {
    id: 'ash_storm_eagle',
    icon: '⚡',
    name: 'Stormhawk Deenh',
    nameZh: '風暴古堡・雷羽戰鷹',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.15',
    ashLevel: 15,
    role: 'ranged_dps',
    roleLabelZh: '⚡ 後排雙發雷羽炮台',
    bestForZh: '推薦配：騎士／狂戰士（群清貫穿）',
    count: 1,
    summary: 'Storm-feathered warhawk firing twin piercing lightning feathers from backline.',
    summaryZh: '後排空中盤旋，雙發貫穿雷羽協助清理複數敵人。',
    unlockHintZh: '擊敗風暴古堡雷羽獅鷲王掉落',
    hpRatio: 0.72,
    atkRatio: 0.44,
    speed: 280,
    durationSec: 36,
    color: '#ffd54f',
    ranged: true,
  },
  ash_archer_maiden: {
    id: 'ash_archer_maiden',
    icon: '🏹',
    name: 'Latenna the Moonbow Maiden',
    nameZh: '月影白金神射手・拉緹娜',
    tier: 'B',
    tierLabelZh: 'B級 · Lv.16',
    ashLevel: 16,
    role: 'ranged_dps',
    roleLabelZh: '🏹 超遠程狙擊支援',
    bestForZh: '推薦配：騎士／狂戰士（穩定遠程）',
    count: 1,
    summary: 'Sniper spirit firing steady homing starlight arrows from safe backline.',
    summaryZh: '企喺你身後遠距安全位，穩定連射追蹤星光箭提供持續輸出。',
    unlockHintZh: '擊敗第 2 關古樹王解鎖',
    hpRatio: 0.58,
    atkRatio: 0.52,
    speed: 185,
    durationSec: 38,
    color: '#b388ff',
    ranged: true,
  },
  ash_fox_spirit: {
    id: 'ash_fox_spirit',
    icon: '🦊',
    name: 'Crimson Nine-Tail Fox Spirit (High-Tier)',
    nameZh: '紅月九尾靈狐（四足狐狸真身）',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.22',
    ashLevel: 22,
    role: 'ranged_dps',
    roleLabelZh: '🔥 高階後排三連狐火',
    bestForZh: '推薦配：騎士／狂戰士（高階遠程主炮）',
    count: 1,
    summary: 'HIGH-TIER RANGED: Four-legged kitsune kiting in backline with balanced 3-orb homing foxfire!',
    summaryZh: '高階遠程輸出骨灰！純四足九尾靈狐拉開後排距離連射【三發追蹤狐火】，幫近戰壓低王血！',
    unlockHintZh: '擊敗紅月狐妖神社九尾幻月狐掉落',
    hpRatio: 0.78,
    atkRatio: 0.64,
    speed: 280,
    durationSec: 40,
    color: '#ff4081',
    ranged: true,
  },
  ash_healer_maiden: {
    id: 'ash_healer_maiden',
    icon: '💖',
    name: 'Starlight Finger Maiden Therolina (High-Tier)',
    nameZh: '星淚治癒聖女・瑟琳娜',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.21',
    ashLevel: 21,
    role: 'support',
    roleLabelZh: '💖 高階專屬補師',
    bestForZh: '推薦配：狂戰士／騎士（穩健續航）',
    count: 1,
    summary: 'HIGH-TIER SUPPORT: Devoted healer restoring +7% Player HP every 5.2s plus light holy bolts!',
    summaryZh: '高階稀缺補師骨灰！每 5.2 秒為你回復 +7% 生命值，顯著提升續航同時保持硬核挑戰感！',
    unlockHintZh: '擊敗水之神殿海龍王解鎖',
    hpRatio: 0.95,
    atkRatio: 0.3,
    speed: 200,
    durationSec: 42,
    color: '#69f0ae',
    ranged: true,
    healsPlayer: true,
  },
  ash_sun_golem: {
    id: 'ash_sun_golem',
    icon: '🗿',
    name: 'Pharaoh Golden Sentinel Golem (S-Rank Raid)',
    nameZh: '烈日法老・黃金石像兵',
    tier: 'S',
    tierLabelZh: 'S級 · Lv.24（團本）',
    ashLevel: 24,
    role: 'tank',
    roleLabelZh: '🛡️ S級黃金巨坦',
    bestForZh: '推薦配：法師／弓箭手（最強團本肉盾）',
    taunt: true,
    count: 1,
    summary: 'S-RANK RAID TANK: Ancient golden colossus with top-tier tank HP, taunt aura & steady Poise slams!',
    summaryZh: 'S級團本黃金巨像重坦！全骨灰最高坦度＋嘲諷吸仇恨，為法師／弓箭手頂住猛烈攻勢！',
    unlockHintZh: '擊敗黃金金字塔【烈日法老王／S級法老團本】掉落',
    hpRatio: 1.98,
    atkRatio: 0.5,
    speed: 164,
    durationSec: 44,
    color: '#ffca28',
  },
  ash_black_knife: {
    id: 'ash_black_knife',
    icon: '🗡️',
    name: 'Black Knife Assassin Tiche (A-Rank Dagger Retainer)',
    nameZh: '黑刀刺客・狄希（守墓王麾下匕首親衛）',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.22',
    ashLevel: 22,
    role: 'assassin',
    roleLabelZh: '🗡️ A級匕首出血刺客',
    bestForZh: '推薦配：全職業（高階短匕快攻＋出血）',
    count: 1,
    summary: 'A-RANK ASSASSIN: Hooded dagger assassin serving the Crypt Warden, stacking rapid Bleed with crimson daggers.',
    summaryZh: 'A級高階刺客！黑刃守墓王麾下親衛，手持猩紅短刀匕首高速背刺，快速疊加【🩸 出血】助戰！',
    unlockHintZh: '擊敗第 9 關英靈地下墓地・黑刃守墓王掉落',
    hpRatio: 0.96,
    atkRatio: 0.62,
    speed: 310,
    durationSec: 42,
    color: '#ff1744',
    statusEffect: 'bleed',
  },
  ash_mist_scorpion: {
    id: 'ash_mist_scorpion',
    icon: '🦂',
    name: 'Crystal Mist Scorpion (High-Tier)',
    nameZh: '幽沙結晶巨蠍（迷霧禁區）',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.23',
    ashLevel: 23,
    role: 'tank',
    roleLabelZh: '🛡️❄️ 迷霧重甲毒坦',
    bestForZh: '推薦配：法師／弓箭手（嘲諷坦＋冰毒控場）',
    taunt: true,
    count: 1,
    summary: 'HIGH-TIER MIST REWARD: Armored crystal scorpion taunting foes while shooting frost-venom spikes!',
    summaryZh: '荒沙迷霧禁區掉落！厚甲紫晶巨蠍嘲諷吸怪兼射出寒毒結晶棘刺！',
    unlockHintZh: '擊殺【荒沙迷霧延伸禁區】幽沙結晶巨蠍掉落',
    hpRatio: 1.78,
    atkRatio: 0.48,
    speed: 175,
    durationSec: 42,
    color: '#ce93d8',
    statusEffect: 'frost',
  },
  ash_mist_anubis: {
    id: 'ash_mist_anubis',
    icon: '🐺',
    name: 'Mist Anubis Reaper (High-Tier)',
    nameZh: '沙霧冥神・阿努比斯親衛',
    tier: 'A',
    tierLabelZh: 'A級 · Lv.24',
    ashLevel: 24,
    role: 'assassin',
    roleLabelZh: '⚔️ 高階冥神雙彎刀',
    bestForZh: '全職業高階收割（迷霧深處強敵獎勵）',
    count: 1,
    summary: 'HIGH-TIER MIST REWARD: Towering twin-khopesh Anubis guardian slicing through armor with heavy Bleed!',
    summaryZh: '擊敗迷霧禁區深處【阿努比斯使徒】掉落！雙持猩紅金彎刀破甲連斬兼高頻出血！',
    unlockHintZh: '擊殺【荒沙迷霧延伸禁區】沙霧冥神阿努比斯掉落',
    hpRatio: 1.25,
    atkRatio: 0.66,
    speed: 295,
    durationSec: 42,
    color: '#ffd54f',
    statusEffect: 'bleed',
  },
  ash_necro_knight: {
    id: 'ash_necro_knight',
    icon: '💀',
    name: 'Mist Necromancer Knight Phantom (S-Rank Boss)',
    nameZh: '迷霧死靈騎士（S級禁區 Boss 骨灰）',
    tier: 'S',
    tierLabelZh: 'S級 · Lv.25（迷霧 Boss）',
    ashLevel: 25,
    role: 'apex',
    roleLabelZh: '💀 S級幽冥魂火劍聖',
    bestForZh: '全職業頂級 S 級萬能戰神（高傷重斬＋嘲諷坦＋凍傷）',
    taunt: true,
    count: 1,
    summary: 'S-RANK MIST BOSS REWARD: Supreme emerald death knight with boosted S-rank HP & ATK, cleaving armor while releasing soul-flames!',
    summaryZh: 'S級迷霧隱藏 Boss 骨灰！全面強化 S 級雙防與攻擊力，幽冥長劍重斬破甲兼吸住前排仇恨！',
    unlockHintZh: '擊敗【迷霧死靈騎士陵殿】三模式 Boss 迷霧死靈騎士王掉落',
    hpRatio: 1.92,
    atkRatio: 0.78,
    speed: 225,
    durationSec: 46,
    color: '#00e676',
    statusEffect: 'frost',
  },
  ash_void_drake: {
    id: 'ash_void_drake',
    icon: '🐉',
    name: 'Drakon, Original Sovereign Dragon (Raid Legend)',
    nameZh: '🐉 古龍皇原初靈體・德拉貢（單頭真身）',
    tier: 'S',
    tierLabelZh: '👑 最強 S級 · Lv.25',
    ashLevel: 25,
    role: 'apex',
    roleLabelZh: '👑 骨灰之王・三道龍息',
    bestForZh: '全骨灰第 1 名（Lv.25 上限平衡弱化版）',
    count: 1,
    summary: 'STRONGEST SUMMON (Lv.25 Cap, Balanced): Original single-headed translucent Dragon King firing 3-way breath!',
    summaryZh: '全骨灰排名第 1（Lv.25 等級上限・平衡弱化不超標）！透明單頭古龍真身噴射三道蒼雷龍息！',
    unlockHintZh: '通關【組隊古龍團本】或擊敗【古龍皇王座・德拉貢】獲得',
    hpRatio: 1.48,
    atkRatio: 0.72,
    speed: 265,
    durationSec: 45,
    color: '#80d8ff',
    ranged: true,
    statusEffect: 'frost',
  },
};

export const SPIRIT_ASH_LIST: SpiritAshDef[] = [
  SPIRIT_ASHES.ash_wolves,
  SPIRIT_ASHES.ash_jellyfish,
  SPIRIT_ASHES.ash_militia,
  SPIRIT_ASHES.ash_bear,
  SPIRIT_ASHES.ash_storm_eagle,
  SPIRIT_ASHES.ash_archer_maiden,
  SPIRIT_ASHES.ash_hawk,
  SPIRIT_ASHES.ash_knight,
  SPIRIT_ASHES.ash_fox_spirit,
  SPIRIT_ASHES.ash_healer_maiden,
  SPIRIT_ASHES.ash_lion,
  SPIRIT_ASHES.ash_sun_golem,
  SPIRIT_ASHES.ash_black_knife,
  SPIRIT_ASHES.ash_mist_scorpion,
  SPIRIT_ASHES.ash_mist_anubis,
  SPIRIT_ASHES.ash_necro_knight,
  SPIRIT_ASHES.ash_mimic,
  SPIRIT_ASHES.ash_void_drake,
];

/** Maps each map's hidden roaming High-Tier Field Sentinel to its unique Summoning Bell drop! */
export function getSpiritBellForSentinel(kind: EnemyEntity['kind']): SpiritAshId | null {
  switch (kind) {
    case 'sentinel_minor_1':
      return 'ash_wolves';
    case 'sentinel_major_1':
      return 'ash_bear';
    case 'sentinel_minor_2':
      return 'ash_hawk';
    case 'sentinel_major_2':
      return 'ash_knight';
    case 'sentinel_minor_3':
    case 'sentinel_major_3':
      return 'ash_lion';
    case 'sentinel_minor_4':
    case 'sentinel_major_4':
      return 'ash_lion';
    default:
      return null;
  }
}

export interface PhysickTearDef {
  id: PhysickTearId;
  icon: string;
  name: string;
  nameZh: string;
  desc: string;
  descZh: string;
  color: string;
  unlockHintZh: string;
}

export const PHYSICK_TEARS: Record<PhysickTearId, PhysickTearDef> = {
  tear_crimson: {
    id: 'tear_crimson',
    icon: '❤️',
    name: 'Crimson Crystal Tear',
    nameZh: '緋紅結晶露滴',
    desc: 'Instantly restores 60% Max HP + 10s gentle regeneration.',
    descZh: '瞬間回復 60% 最大血量，並於 10 秒內持續回血',
    color: '#ff5252',
    unlockHintZh: '初始持有',
  },
  tear_green: {
    id: 'tear_green',
    icon: '⚡',
    name: 'Greenburst Crystal Tear',
    nameZh: '湧綠結晶露滴',
    desc: '15s doubled stamina regen & +22% movement speed.',
    descZh: '15 秒內體力回復翻倍＋移動速度 +22%',
    color: '#69f0ae',
    unlockHintZh: '初始持有',
  },
  tear_bubble: {
    id: 'tear_bubble',
    icon: '🛡️',
    name: 'Opaline Bubbletear',
    nameZh: '珍珠泡狀露滴',
    desc: 'Wraps hero in a golden bubble that negates 80% of the next hit!',
    descZh: '生成護盾泡泡，為你抵擋下一次致命攻擊嘅 80% 傷害！',
    color: '#80d8ff',
    unlockHintZh: '擊敗【霜刃封印監牢】或【水之神殿】解鎖',
  },
  tear_flame: {
    id: 'tear_flame',
    icon: '🔥',
    name: 'Flame-Shrouding Cracked Tear',
    nameZh: '帶火破露滴',
    desc: '15s +30% Attack Power & +15% Crit Chance!',
    descZh: '15 秒內攻擊力 +30%＋暴擊率 +15%！',
    color: '#ffab40',
    unlockHintZh: '通關【英靈地下墓地】或【鮮血封印監牢】解鎖',
  },
};

export const PHYSICK_TEAR_LIST: PhysickTearDef[] = [
  PHYSICK_TEARS.tear_crimson,
  PHYSICK_TEARS.tear_green,
  PHYSICK_TEARS.tear_bubble,
  PHYSICK_TEARS.tear_flame,
];

export interface GoldenSeedNode {
  id: string;
  zone: ZoneId;
  x: number;
  y: number;
  labelZh: string;
}

/** 4 Golden Seed illusory saplings hidden across the 4 independent open-world maps! */
export const GOLDEN_SEED_NODES: GoldenSeedNode[] = [
  { id: 'seed_map1', zone: 'ashwood', x: 960, y: 3420, labelZh: '翡翠湖畔・黃金種子' },
  { id: 'seed_map2', zone: 'map_blossom', x: 2360, y: 3560, labelZh: '螢光霧沼・黃金種子' },
  { id: 'seed_map3', zone: 'map_sunscar', x: 4460, y: 1180, labelZh: '沙海綠洲・黃金種子' },
  { id: 'seed_map4', zone: 'map_caldera', x: 3260, y: 3540, labelZh: '硫磺晶谷・黃金種子' },
];

export function ensureEldenExpansion(save: PlayerSaveData): void {
  if (!save.goldenSeeds) save.goldenSeeds = [];
  if (save.editorUnlocked) {
    // Editor Mode unlocks all 18 Spirit Ashes for fast testing
    const allAshIds = SPIRIT_ASH_LIST.map((a) => a.id);
    const existing = new Set(save.unlockedAshes ?? []);
    for (const id of allAshIds) existing.add(id);
    save.unlockedAshes = Array.from(existing);
  } else if (!save.unlockedAshes || save.unlockedAshes.length === 0) {
    // Pure Player Mode starts with Lone Wolf Bell; earn all other Spirit Ashes by defeating Bosses & Elites and picking up their ground drops!
    save.unlockedAshes = ['ash_wolves'];
  }
  if (!save.equippedAsh) save.equippedAsh = 'ash_wolves';
  if (!save.unlockedTears) save.unlockedTears = ['tear_crimson', 'tear_green'];
  if (!save.physickMix || save.physickMix.length !== 2) {
    save.physickMix = ['tear_crimson', 'tear_green'];
  }
}

export function getMaxGraceFlasks(save: PlayerSaveData): number {
  const seeds = save.goldenSeeds?.length ?? 0;
  return 5 + seeds * 2;
}

export function getActiveGoldenSeedsForZone(save: PlayerSaveData, zone: ZoneId): GoldenSeedNode[] {
  const collected = save.goldenSeeds ?? [];
  return GOLDEN_SEED_NODES.filter((s) => s.zone === zone && !collected.includes(s.id));
}
