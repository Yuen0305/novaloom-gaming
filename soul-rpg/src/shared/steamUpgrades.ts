import type { AshOfWarId, PlayerSaveData } from './types';

export interface AshOfWarDef {
  id: AshOfWarId;
  icon: string;
  name: string;
  nameZh: string;
  staminaCost: number;
  poiseDamage: number;
  color: string;
  tagZh: string;
  descZh: string;
  unlockHintZh: string;
}

export const ASHES_OF_WAR: Record<AshOfWarId, AshOfWarDef> = {
  aow_default: {
    id: 'aow_default',
    icon: '⚔️',
    name: 'Class Signature Art',
    nameZh: '職業固有戰技',
    staminaCost: 22,
    poiseDamage: 24,
    color: '#ffd54f',
    tagZh: '平衡泛用',
    descZh: '施放本職業專屬蓄力大招（旋風斬／火球新星／多重齊射／裂地斧）',
    unlockHintZh: '擊敗第 1 關【巨雞王】解鎖',
  },
  aow_bloodhound: {
    id: 'aow_bloodhound',
    icon: '💨',
    name: "Bloodhound's Step",
    nameZh: '戰灰：獵犬步法',
    staminaCost: 16,
    poiseDamage: 18,
    color: '#80d8ff',
    tagZh: '無敵瞬移反殺',
    descZh: '化作殘影超長距離無敵閃現（0.48秒無敵幀），落地自動斬出反擊弧光！',
    unlockHintZh: '初始可用（高技術閃避流首選）',
  },
  aow_moonveil: {
    id: 'aow_moonveil',
    icon: '🌙',
    name: 'Transient Moonlight',
    nameZh: '戰灰：居合・隙月斬',
    staminaCost: 24,
    poiseDamage: 38,
    color: '#40c4ff',
    tagZh: '遠程破甲月波',
    descZh: '拔刀斬出高速貫穿蒼藍月光波，無視正面硬甲並造成高額架勢崩潰值！',
    unlockHintZh: '擊敗【古樹王】或【水之神殿海龍王】解鎖',
  },
  aow_lionclaw: {
    id: 'aow_lionclaw',
    icon: '🦁',
    name: "Lion's Claw",
    nameZh: '戰灰：獅子斬',
    staminaCost: 28,
    poiseDamage: 56,
    color: '#ffab40',
    tagZh: '極致破防處決',
    descZh: '霸體前躍重砸！造成巨額傷害與 +56 架勢衝擊，極速打出 Boss 跪地處決！',
    unlockHintZh: '擊敗【巨角甲蟲王】或【英靈地下墓地】解鎖',
  },
  aow_froststomp: {
    id: 'aow_froststomp',
    icon: '❄️',
    name: 'Hoarfrost Stomp',
    nameZh: '戰灰：凍霜踏地',
    staminaCost: 22,
    poiseDamage: 26,
    color: '#b3e5fc',
    tagZh: '凍傷破防易傷',
    descZh: '踏出扇形冰刺爆裂，快速累積【❄️ 凍傷】引爆 8% 最大血量並令 Boss 易傷 +20%！',
    unlockHintZh: '擊敗【霜刃封印監牢・瓦爾格】解鎖',
  },
  aow_bloodslash: {
    id: 'aow_bloodslash',
    icon: '🩸',
    name: 'Corpse Piler',
    nameZh: '戰灰：屍山血海・血刃斬',
    staminaCost: 24,
    poiseDamage: 28,
    color: '#ff1744',
    tagZh: '出血爆血秒殺',
    descZh: '斬出雙重血焰刀波，高速累積【🩸 出血】直接引爆 Boss 10% 最大生命值！',
    unlockHintZh: '擊敗【鮮血封印監牢・莫格爾】或【三頭地獄犬】解鎖',
  },
};

export const ASH_OF_WAR_LIST: AshOfWarDef[] = [
  ASHES_OF_WAR.aow_default,
  ASHES_OF_WAR.aow_bloodhound,
  ASHES_OF_WAR.aow_moonveil,
  ASHES_OF_WAR.aow_lionclaw,
  ASHES_OF_WAR.aow_froststomp,
  ASHES_OF_WAR.aow_bloodslash,
];

export interface ActiveBuildSynergy {
  highTierPieces: number;
  hasSet2: boolean;
  hasSet4: boolean;
  hasFrostRelic: boolean;
  hasBloodRelic: boolean;
  hasPoiseRelic: boolean;
  bonusesZh: string[];
}

export function ensureSteamUpgrades(save: PlayerSaveData): void {
  if (!save.unlockedAshesOfWar) {
    save.unlockedAshesOfWar = ['aow_default', 'aow_bloodhound'];
  }
  if (!save.equippedAshOfWar) {
    save.equippedAshOfWar = 'aow_default';
  }
}

/** Computes Steam-grade Diablo/Elden Ring Set Resonance & Unique Relic Passives from equipped gear! */
export function getActiveBuildSynergy(save: PlayerSaveData): ActiveBuildSynergy {
  const eq = Object.values(save.equipped).filter(Boolean);
  const highTierPieces = eq.filter(
    (it) => it && (it.rarity === 'rare' || it.rarity === 'epic' || it.rarity === 'legendary')
  ).length;
  const hasSet2 = highTierPieces >= 2;
  const hasSet4 = highTierPieces >= 4;
  const hasFrostRelic = eq.some((it) => it?.id === 'frost_knight_talisman');
  const hasBloodRelic = eq.some((it) => it?.id === 'blood_lord_sigil');
  const hasPoiseRelic = eq.some((it) => it?.id === 'earth_golem_relic');

  const bonusesZh: string[] = [];
  if (hasSet2) bonusesZh.push('【2件套共鳴】完美閃避反擊倍率升至 2.1× 並回復 8% 生命！');
  if (hasSet4) bonusesZh.push('【4件套魂冠覺醒】每第 3 下普攻附帶金色魂波＋架勢衝擊 +25%！');
  if (hasFrostRelic) bonusesZh.push('【永霜護符特效】所有攻擊附帶 ❄️ 凍傷積蓄！');
  if (hasBloodRelic) bonusesZh.push('【鮮血魔印特效】所有攻擊附帶 🩸 出血積蓄，引爆出血後攻擊 +25%！');
  if (hasPoiseRelic) bonusesZh.push('【巨像遺物特效】所有招式對 Boss 架勢破壞力 +40%！');

  return {
    highTierPieces,
    hasSet2,
    hasSet4,
    hasFrostRelic,
    hasBloodRelic,
    hasPoiseRelic,
    bonusesZh,
  };
}

// ==================== ELDEN RING ENVIRONMENTAL STORYTELLING: SWORD MONUMENTS & BOSS REMEMBRANCES ====================

export interface LoreMonumentDef {
  id: string;
  zone: import('./types').ZoneId;
  x: number;
  y: number;
  titleZh: string;
  titleEn: string;
  epitaphZh: string;
  epitaphEn: string;
}

/** 8 Ancient Sword Monuments scattered across Maps 1-4 explaining the shattered world's hidden history! */
export const LORE_MONUMENTS: LoreMonumentDef[] = [
  {
    id: 'mon_m1_throne',
    zone: 'ashwood',
    x: 2480,
    y: 1380,
    titleZh: '【劍碑 I】永恆魂冠碎裂之夜',
    titleEn: '[Monument I] Night of the Shattered Crown',
    epitaphZh:
      '「王權紀元終結之夜，永恆魂冠於王座之上崩裂為四枚王權聖紋。\n衰王阿爾德里克為護住幼女艾莉婭，任由雙手被神炎焚盡，自此長跪殘破王座，靜候不受血脈束縛的『褪魂者』降臨。」',
    epitaphEn:
      '"On the night the Eternal Soulcrown shattered into four Sovereign Crests, King Aldric burned his own hands shielding young Princess Elia—kneeling ever since to await a Soulless wanderer."',
  },
  {
    id: 'mon_m1_withered',
    zone: 'ashwood',
    x: 4220,
    y: 1840,
    titleZh: '【劍碑 II】枯寒荒原之旱',
    titleEn: '[Monument II] The Parched Eastern Steppe',
    epitaphZh:
      '「接羽君王奪走第一枚聖紋後，強行截斷翠溪之脈以築巨巢。\n西岸翠湖依舊生機勃勃，東原卻一夜枯寒；無數戰敗騎士嘅殘軀被佢『接羽』成狂暴護衛雞，永世為其擋箭。」',
    epitaphEn:
      '"After claiming the First Crest, the Grafted Rooster dammed the Emerald River. The West remained lush while the East withered overnight—its fallen knights grafted into his frenzied flock."',
  },
  {
    id: 'mon_m2_torii',
    zone: 'map_blossom',
    x: 2920,
    y: 960,
    titleZh: '【劍碑 III】滿櫻古神與盲眼之誓',
    titleEn: '[Monument III] The Moonlit Tree & Blindfolded Vow',
    epitaphZh:
      '「昔日滿櫻古神乃星月女神嘅守護聖樹，卻因吞噬櫻月聖紋而陷入永恆沉睡。\n星見女露娜自願蒙上銀布，以雙目為代價窺見『無垢星淚金針』嘅秘密——唯有此針，能免去公主以身燃刺之悲劇。」',
    epitaphEn:
      '"Once guardian of the Moon, the Elder Tree fell into madness upon absorbing the Blossom Crest. Seeress Luna veiled her eyes to foresee the Unburned Star-Tear Needle—the sole way to spare Princess Elia."',
  },
  {
    id: 'mon_m2_marsh',
    zone: 'map_blossom',
    x: 2460,
    y: 3180,
    titleZh: '【劍碑 IV】沉沒嘅月河水神殿',
    titleEn: '[Monument IV] The Sunken Water Sanctum',
    epitaphZh:
      '「星月古文明曾於翡翠湖底築起螺旋水神殿，供奉海龍王 Thalassyr。\n當王國陷入內戰，神殿沉入湖心，唯餘三座水盤機關仍在等待真正嘅勇者喚醒神橋。」',
    epitaphEn:
      '"Before the civil war, the spiral Water Temple honored Thalassyr beneath Emerald Lake. Three tidal dials still await a worthy hero to raise the submerged bridge."',
  },
  {
    id: 'mon_m3_bones',
    zone: 'map_sunscar',
    x: 2420,
    y: 3320,
    titleZh: '【劍碑 V】碎地將軍嘅最後遠征',
    titleEn: '[Monument V] General Goliathorn’s Last Stand',
    epitaphZh:
      '「巨角將軍曾係阿爾德里克王最忠誠嘅盾衛，喺荒沙遺跡獨自力抗南境巨獸群七日七夜。\n即便白骨鋪滿裂谷、理智被碎地聖紋侵蝕殆盡，佢依然憑本能守住黃金神殿，唔容任何弱者踏入。」',
    epitaphEn:
      '"Once King Aldric’s staunchest general, Goliathorn held off the southern leviathans for seven days. Even after madness claimed him, his armored instincts guard the Sun Temple."',
  },
  {
    id: 'mon_m3_oasis',
    zone: 'map_sunscar',
    x: 4280,
    y: 1320,
    titleZh: '【劍碑 VI】沙海綠洲嘅黃金幼苗',
    titleEn: '[Monument VI] Sapling of the Desert Oasis',
    epitaphZh:
      '「魂冠碎裂之際，四粒黃金種子隨神風飄落四角秘境。\n凡拾得種子者，皆能於營地賜福之火中凝結更多聖杯紅水，以凡人之軀與半神一戰。」',
    epitaphEn:
      '"When the Soulcrown shattered, four Golden Seeds drifted to hidden corners of the realm, allowing mortals to condense richer healing flasks at every Site of Grace."',
  },
  {
    id: 'mon_m4_ash',
    zone: 'map_caldera',
    x: 2480,
    y: 920,
    titleZh: '【劍碑 VII】蒼白劍塚與鮮血王朝',
    titleEn: '[Monument VII] Pale Ash Graves & The Blood Dynasty',
    epitaphZh:
      '「北崖插滿咗歷代挑戰火焰神殿失敗嘅英靈長劍。\n喺劍塚最深處，傳說中嘅異端半神『鮮血君王莫格爾』以封印監牢藏身，靜待能承受 NIHIL 三連血波嘅新王降臨。」',
    epitaphEn:
      '"Countless blades mark heroes who fell short of the Fire Temple. Deep within the northern ash hides Moghr, Lord of Blood, awaiting a monarch who can survive his triple NIHIL rite."',
  },
  {
    id: 'mon_m4_gate',
    zone: 'map_caldera',
    x: 4720,
    y: 2100,
    titleZh: '【劍碑 VIII】薪火公主艾莉婭嘅抉擇',
    titleEn: '[Monument VIII] Princess Elia’s Silent Vow',
    epitaphZh:
      '「火焰神殿門前長滿咗『拒絕之刺』，唯有以王室血脈點燃三座聖火盆方能焚毀。\n三頭地獄犬將艾莉婭高懸於神殿半空牢籠之中——奪回終焉聖紋之日，世界嘅命運將由你親手改寫。」',
    epitaphEn:
      '"Impenetrable Thorns seal the Fire Temple, yielding only to royal kindling. With Elia suspended high above Cerberus, the fate of the new age rests solely in your hands."',
  },
];

export interface BossRemembranceDef {
  bossId: import('./types').BossId;
  icon: string;
  titleZh: string;
  loreZh: string;
}

export const BOSS_REMEMBRANCES: BossRemembranceDef[] = [
  {
    bossId: 'chicken_king',
    icon: '🪶',
    titleZh: '接羽君王的追憶',
    loreZh: '曾經只是王庭最卑微嘅羽衛，因執迷於力量而將無數戰死騎士接枝上身。即便化作龐然狂暴巨雞，佢仍然恐懼被奪去王冠，死死靠護衛小雞圍成血肉高牆。',
  },
  {
    bossId: 'tree_king',
    icon: '🌸',
    titleZh: '滿櫻古神的追憶',
    loreZh: '在千年落櫻中守護月河源頭嘅古老精靈樹。聖紋嘅狂氣令佢將所有外來者視為伐木賊，唯有先安息佢身邊六位綠樹守衛，古神先會露出真正嘅樹心。',
  },
  {
    bossId: 'beetle_king',
    icon: '🪲',
    titleZh: '碎地將軍的追憶',
    loreZh: '阿爾德里克王麾下不敗嘅黃金盾將。佢正面嘅聖甲蟲重甲刀槍不入，但每一次捨身衝鋒撞碎石柱，都係佢最後殘存嘅武人榮耀——求一個堂堂正正擊敗佢嘅對手。',
  },
  {
    bossId: 'cerberus',
    icon: '🔥',
    titleZh: '魂冠三首神獸的追憶',
    loreZh: '由「永恆魂冠」最後殘火孕育而生嘅三首魔獸：烈焰代表王權、雷霆代表審判、冥魂代表輪迴。佢並非邪惡，而係阻止弱者染指新時代王座嘅最後試煉。',
  },
  {
    bossId: 'frost_knight',
    icon: '❄️',
    titleZh: '霜刃騎士瓦爾格的追憶',
    loreZh: '拒絕效忠任何半神嘅孤高寒霜劍士，自願步入東原封印監牢磨練劍技，只為等待一位能以完美閃避與佢正面交鋒嘅褪魂者。',
  },
  {
    bossId: 'sea_serpent',
    icon: '🌊',
    titleZh: '海龍王 Thalassyr 的追憶',
    loreZh: '潛伏於翡翠湖底螺旋神殿嘅深淵古龍。佢見證過三個王朝興衰，認為凡人嘅王冠終將沉入大海，唯有用實力征服海嘯者方能戴上佢嘅海王冠。',
  },
  {
    bossId: 'crypt_warden',
    icon: '💀',
    titleZh: '黑刃守墓王的追憶',
    loreZh: '鎮守英靈地下墓地嘅冥鐵巨像，體內封存住歷代戰死英雄嘅靈魂骨灰。擊敗佢之後，最強嘅「仿身淚滴」終於承認你為新主。',
  },
  {
    bossId: 'blood_lord',
    icon: '🩸',
    titleZh: '鮮血君王莫格爾的追憶',
    loreZh: '窺視永恆魂冠之外禁忌神明嘅鮮血半神。佢喺蒼白劍塚深處詠唱三聲 NIHIL，企圖建立永夜鮮血王朝，係整片大陸最危險嘅終局試煉。',
  },
  {
    bossId: 'storm_griffin',
    icon: '⛈️',
    titleZh: '雷羽獅鷲王的追憶',
    loreZh: '曾盤踞於灰木西北風暴古堡嘅雷霆空中霸主。雙翼一振即捲起颶風與落雷，唯有熟悉跳躍與閃避節奏嘅勇者先能馴服佢嘅雷羽戰鷹骨灰。',
  },
  {
    bossId: 'moon_fox',
    icon: '🦊',
    titleZh: '紅月九尾幻月狐的追憶',
    loreZh: '棲息於落櫻東南紅月神社嘅千年狐妖。佢以九尾狐火編織幻境，既考驗勇者嘅走位，亦喺戰敗後將靈狐骨灰託付俾真正嘅強者。',
  },
  {
    bossId: 'sun_pharaoh',
    icon: '☀️',
    titleZh: '烈日法老王的追憶',
    loreZh: '統治荒沙古王朝嘅不朽太陽王。沉睡喺東北黃金金字塔深處，手持雙重日輪射線與黃金石像衛隊，靜待足以承繼太陽神鎧嘅王者。',
  },
  {
    bossId: 'dragon_king',
    icon: '🐲',
    titleZh: '龍族末王・滅世古龍王的追憶',
    loreZh: '當年國王軍發動「滅龍之夜」屠盡龍族，全大陸僅存最後 6 條龍：3 條散落灰木、落櫻、荒沙，另外紅蓮火龍、蒼雷古龍誓死守護末代龍王於【龍族遺骸聖峰】。擊敗佢即可奪得各職業傳說龍甲、龍弓、龍劍與古龍幼崽骨灰！',
  },
];

export function getMonumentsForZone(zone: import('./types').ZoneId): LoreMonumentDef[] {
  return LORE_MONUMENTS.filter((m) => m.zone === zone);
}

