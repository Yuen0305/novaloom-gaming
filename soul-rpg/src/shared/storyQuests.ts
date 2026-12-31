import type {
  AnySideQuestId,
  BossId,
  CampSideQuestId,
  CrestId,
  EnemyEntity,
  NpcKind,
  PlayerSaveData,
  SideQuestId,
  StoryProgress,
  ZoneId,
} from './types';

export interface SovereignCrestDef {
  id: CrestId;
  bossId: BossId;
  name: string;
  nameZh: string;
  holderZh: string;
  holderEn: string;
  summary: string;
  summaryZh: string;
  loreZh: string;
  color: string;
  icon: string;
}

/** Four Sovereign Crests ("王權聖紋") dropped by the 4 Demigod Bosses — equip 1 active blessing at a time! */
export const SOVEREIGN_CRESTS: Record<CrestId, SovereignCrestDef> = {
  crest_feather: {
    id: 'crest_feather',
    bossId: 'chicken_king',
    name: 'Crest of Grafted Feathers',
    nameZh: '接羽聖紋',
    holderZh: '接羽君王・巨雞王',
    holderEn: 'Grafted Rooster Lord',
    summary: 'Max HP +10% · ATK +10% · Move Speed +8%',
    summaryZh: '最大生命 +10% · 攻擊力 +10% · 移動速度 +8%',
    loreZh: '從「接羽君王・巨雞王」奪取的第一枚王權聖紋，凝聚萬羽殘魂的均衡祝福。',
    color: '#ffd54f',
    icon: '🪶',
  },
  crest_blossom: {
    id: 'crest_blossom',
    bossId: 'tree_king',
    name: 'Crest of Moonlit Blossom',
    nameZh: '櫻月聖紋',
    holderZh: '滿櫻古神・古樹王',
    holderEn: 'Moonlit Elder Tree',
    summary: 'Max HP +20% · Potion Healing +35%',
    summaryZh: '最大生命 +20% · 藥水回復量 +35%',
    loreZh: '從「滿櫻古神・古樹王」奪取的第二枚王權聖紋，蘊含萬物重生的月櫻靈息。',
    color: '#f48fb1',
    icon: '🌸',
  },
  crest_earth: {
    id: 'crest_earth',
    bossId: 'beetle_king',
    name: 'Crest of Shattered Earth',
    nameZh: '碎地聖紋',
    holderZh: '碎地將軍・巨角甲蟲王',
    holderEn: 'General Goliathorn',
    summary: 'Max HP +15% · Max Stamina +25% · Crit DMG +15%',
    summaryZh: '最大生命 +15% · 耐力上限 +25% · 暴擊傷害 +15%',
    loreZh: '從「碎地將軍・巨角甲蟲王」奪取的第三枚王權聖紋，燃燒不屈戰神的重力威壓。',
    color: '#ffab40',
    icon: '🪲',
  },
  crest_end: {
    id: 'crest_end',
    bossId: 'cerberus',
    name: 'Crest of Terminus',
    nameZh: '終焉聖紋',
    holderZh: '魂冠三首神獸・三頭地獄犬',
    holderEn: 'Cerberus, Beast of the Soulcrown',
    summary: 'ATK +22% · Crit Chance +12% · Lifesteal +4%',
    summaryZh: '攻擊力 +22% · 暴擊率 +12% · 攻擊吸血 +4%',
    loreZh: '從「魂冠三首神獸・三頭地獄犬」奪取的終極王權聖紋，執掌命運之死的無上神威。',
    color: '#e040fb',
    icon: '👑',
  },
};

export const SOVEREIGN_CREST_LIST: SovereignCrestDef[] = [
  SOVEREIGN_CRESTS.crest_feather,
  SOVEREIGN_CRESTS.crest_blossom,
  SOVEREIGN_CRESTS.crest_earth,
  SOVEREIGN_CRESTS.crest_end,
];

export interface RoyalRankInfo {
  tier: number;
  titleZh: string;
  titleEn: string;
  rewardGold: number;
  rewardPotions: number;
  rewardLegs: number;
  kingQuoteZh: string;
}

export const ROYAL_RANKS: RoyalRankInfo[] = [
  {
    tier: 0,
    titleZh: '受賜福的褪魂者',
    titleEn: 'Tarnished of Grace',
    rewardGold: 100,
    rewardPotions: 1,
    rewardLegs: 1,
    kingQuoteZh: '「你竟然行到嚟呢座殘破王座……吾乃灰木衰王阿爾德里克。永恆魂冠已碎，四位半神背叛咗王國，連小女艾莉婭都決意獨自前往焦土成為燃刺薪柴……去東境落櫻古林搵『斷羽騎士・維恩』，佢知道點樣攻入巨雞巢穴。」',
  },
  {
    tier: 1,
    titleZh: '接羽授勳騎士',
    titleEn: 'Knight of the Plume',
    rewardGold: 260,
    rewardPotions: 2,
    rewardLegs: 2,
    kingQuoteZh: '「【接羽聖紋】重現光芒了！接下來踏入落櫻古林，尋找『盲眼星見女・露娜』——佢係唯一記得如何打開古櫻聖殿同阻止悲劇嘅人。」',
  },
  {
    tier: 2,
    titleZh: '雙紋王座近衛',
    titleEn: 'Twin-Crest Vanguard',
    rewardGold: 480,
    rewardPotions: 3,
    rewardLegs: 3,
    kingQuoteZh: '「兩枚王權聖紋齊鳴！雙指與先祖已承認你嘅成王資格——高階組隊遠征權限已為你解封。前往第三地圖荒沙遺跡，搵老將『鐵砧巴爾』吧。」',
  },
  {
    tier: 3,
    titleZh: '碎地護國大將軍',
    titleEn: 'Grand Marshal of the Realm',
    rewardGold: 780,
    rewardPotions: 4,
    rewardLegs: 4,
    kingQuoteZh: '「連昔日王國第一大將『碎地將軍』都獲得安息了……艾莉婭正喺焦土煉獄等待燃起神炎。如果你搵到唔使佢犧牲嘅方法……求你救下小女！」',
  },
  {
    tier: 4,
    titleZh: '永恆魂冠新王',
    titleEn: 'Lord of the Soulcrown',
    rewardGold: 1500,
    rewardPotions: 6,
    rewardLegs: 6,
    kingQuoteZh: '「四枚王權聖紋重歸一統。老夫嘅時代終於可以安息……願你為交界四界帶來新時代！」',
  },
];

export function getRoyalRank(save: PlayerSaveData): RoyalRankInfo {
  const crests = getUnlockedCrests(save).length;
  return ROYAL_RANKS[Math.min(4, crests)];
}

export function getUnlockedCrests(save: PlayerSaveData): SovereignCrestDef[] {
  return SOVEREIGN_CREST_LIST.filter((c) => save.defeatedBosses.includes(c.bossId));
}

export function getCrestForBoss(bossId: BossId): SovereignCrestDef | null {
  return SOVEREIGN_CREST_LIST.find((c) => c.bossId === bossId) ?? null;
}

export interface StoryNodeDef {
  id: string;
  zone: ZoneId;
  x: number;
  y: number;
  label: string;
  labelZh: string;
  color: string;
  isSideQuest?: boolean;
}

export type StoryTrialId = 'ch1_ambush' | 'ch2_runes' | 'ch3_altar' | 'ch4_braziers';

export interface StoryObjectiveDef {
  key: string;
  zone: ZoneId;
  kind: 'kill' | 'gather' | 'interact_forge' | 'interact_npc' | 'defeat_boss' | 'story_trial';
  targetEnemyKinds?: EnemyEntity['kind'][];
  targetBossId?: BossId;
  targetNpcKind?: NpcKind;
  trialId?: StoryTrialId;
  nodeIds?: string[];
  required: number;
  label: string;
  labelZh: string;
}

export interface StoryDialogueLine {
  speakerZh: string;
  speakerEn: string;
  roleZh: string;
  avatar: string;
  color: string;
  textZh: string;
  textEn: string;
  choices?: Array<{
    labelZh: string;
    labelEn: string;
    replyZh: string;
    replyEn: string;
  }>;
}

export interface StoryDialogueScript {
  id: string;
  lines: StoryDialogueLine[];
}

export const STORY_TRIAL_LAYOUT = {
  ch1_ambush: { zone: 'map_blossom' as ZoneId, x: 960, y: 2040 },
  ch2_runes: {
    zone: 'map_blossom' as ZoneId,
    pillars: [
      { idx: 0, symbol: '🌙', nameZh: '月之石碑', nameEn: 'Moon Obelisk', x: 2320, y: 1740, color: '#80d8ff' },
      { idx: 1, symbol: '🌸', nameZh: '櫻之石碑', nameEn: 'Sakura Obelisk', x: 2800, y: 1740, color: '#f48fb1' },
      { idx: 2, symbol: '⭐', nameZh: '星之石碑', nameEn: 'Star Obelisk', x: 2560, y: 2260, color: '#ffd54f' },
    ],
  },
  ch3_altar: { zone: 'map_sunscar' as ZoneId, x: 2860, y: 2060, radius: 220, durationSec: 18 },
  ch4_braziers: {
    zone: 'map_caldera' as ZoneId,
    timeLimitSec: 45,
    bonusSec: 18,
    braziers: [
      { idx: 0, nameZh: '北崖聖火盆（蒼白劍塚）', nameEn: 'North Cliff Brazier', x: 2860, y: 920 },
      { idx: 1, nameZh: '裂谷聖火盆（熔岩裂谷）', nameEn: 'Magma Rift Brazier', x: 2860, y: 2100 },
      { idx: 2, nameZh: '硫磺聖火盆（硫磺晶谷）', nameEn: 'Sulfur Flats Brazier', x: 2860, y: 3280 },
    ],
  },
} as const;

export const STORY_DIALOGUES: Record<string, StoryDialogueScript> = {
  king_intro: {
    id: 'king_intro',
    lines: [
      {
        speakerZh: '衰王・阿爾德里克',
        speakerEn: 'Fallen King Aldric',
        roleZh: '灰木先王',
        avatar: '👑',
        color: '#ffd54f',
        textZh: '「終於有受賜福喚醒嘅褪魂者登上呢座殘破王座了……《永恆魂冠》碎裂之後，四位半神各自奪走一枚王權聖紋，連荒野野獸都陷入狂暴。」',
        textEn: '"At last, a Tarnished soul ascends this ruined dais... Since the Eternal Soulcrown shattered, four Demigods have hoarded the Sovereign Crests."',
      },
      {
        speakerZh: '衰王・阿爾德里克',
        speakerEn: 'Fallen King Aldric',
        roleZh: '灰木先王',
        avatar: '👑',
        color: '#ffd54f',
        textZh: '「年輕嘅旅人，喺我交出東境通行印記之前，話我知——你踏上呢段受苦之路，係為咗咩？」',
        textEn: '"Before I grant you the Eastern Pass, tell me — why do you walk this harsh road?"',
        choices: [
          {
            labelZh: '「為咗重鑄永恆魂冠，結束呢場混亂！」',
            labelEn: '"To reforge the Soulcrown and end the chaos!"',
            replyZh: '「好志氣！先幫我清除原野 5 隻狂暴史萊姆／野豬，之後即刻東行過【東境石門】，去落櫻古林【櫻岸哨所】支援我嘅舊部下——斷羽騎士維恩！」',
            replyEn: '"Spoken like a true champion! Cull 5 frenzied beasts here, then cross the Eastern Gate to aid Sir Vane at Sakura Outpost!"',
          },
          {
            labelZh: '「我只係想挑戰最強嘅半神，證明實力。」',
            labelEn: '"I seek only to test my blade against the Demigods."',
            replyZh: '「哼，夠坦白！強者最唔缺就係戰場——先清走 5 隻狂暴史萊姆／野豬試下刀鋒，再去東方落櫻【櫻岸哨所】搵斷羽騎士維恩，佢知點破巨雞巢穴霧門！」',
            replyEn: '"Blunt and fearless! Clear 5 beasts to warm your blade, then seek Sir Vane at Sakura Outpost in the east!"',
          },
        ],
      },
    ],
  },
  vane_siege_start: {
    id: 'vane_siege_start',
    lines: [
      {
        speakerZh: '斷羽騎士・維恩',
        speakerEn: 'Sir Vane',
        roleZh: '前王室先鋒',
        avatar: '🪶',
        color: '#90caf9',
        textZh: '「係老國王派你嚟嘅？！小心——巨雞君王嘅突襲部隊追蹤住我嘅氣味殺到【櫻岸哨所】啦！」',
        textEn: '"Sent by the King?! Look out — the Rooster Lord\'s raiding party just tracked me to Sakura Outpost!"',
      },
      {
        speakerZh: '斷羽騎士・維恩',
        speakerEn: 'Sir Vane',
        roleZh: '前王室先鋒',
        avatar: '🪶',
        color: '#90caf9',
        textZh: '「幫我頂住呢兩波圍攻！只要守住哨所、斬殺佢哋嘅突襲隊長，我就將【右半破印符節】親手交俾你！」',
        textEn: '"Help me hold the outpost for two waves! Defeat their captain and the Right Medallion is yours!"',
      },
    ],
  },
  vane_siege_clear: {
    id: 'vane_siege_clear',
    lines: [
      {
        speakerZh: '斷羽騎士・維恩',
        speakerEn: 'Sir Vane',
        roleZh: '前王室先鋒',
        avatar: '🪶',
        color: '#90caf9',
        textZh: '「漂亮！！好耐冇見過咁俐落嘅身手！呢塊【巢穴破印符節（右片）】你收好，返灰木營地鍛造砧合拼就可以打破巨雞霧門。」',
        textEn: '"Magnificent fighting! Take the Right Medallion and unite it at Ashwood Camp Forge to shatter the Nest seal."',
        choices: [
          {
            labelZh: '「多謝並肩作戰！巨雞君王交俾我！」',
            labelEn: '"Thanks for fighting beside me — I\'ll end the Rooster Lord!"',
            replyZh: '「記住：佢啲護衛小雞會幫母雞擋招同撐高 50% 防禦，先清小雞再跳過金光震盪波！我會喺哨所等你凱旋！」',
            replyEn: '"Remember: clear his guard chicks first to drop his +50% defense, and jump the golden rings!"',
          },
          {
            labelZh: '「你喺度守好哨所，其他唔使擔心。」',
            labelEn: '"Hold the outpost; I\'ll handle the rest."',
            replyZh: '「哈哈，果然有大將之風！返灰木營地合拼符節、再清 1 隻旋風守門菁英，就直上北方巨雞巢穴啦！」',
            replyEn: '"Spoken like a true warrior! Unite the medallion back at Ashwood Camp and claim that first Crest!"',
          },
        ],
      },
    ],
  },
  luna_riddle: {
    id: 'luna_riddle',
    lines: [
      {
        speakerZh: '盲眼星見女・露娜',
        speakerEn: 'Seeress Luna',
        roleZh: '月影占星師',
        avatar: '🌙',
        color: '#e1bee7',
        textZh: '「你身上帶住第一枚王權聖紋嘅氣息……但通往北面【古櫻聖殿門】嘅結界已經被滿櫻古神鎖死。」',
        textEn: '"You carry the warmth of the first Crest... yet the Elder Sanctum to the north is sealed tight."',
      },
      {
        speakerZh: '盲眼星見女・露娜',
        speakerEn: 'Seeress Luna',
        roleZh: '月影占星師',
        avatar: '🌙',
        color: '#e1bee7',
        textZh: '「先幫我淨化附近 4 隻漩渦水靈，然後記實星象口訣——按順序觸碰占星台周圍三座古代石碑：【① 🌙 月之石碑 ➜ ② 🌸 櫻之石碑 ➜ ③ ⭐ 星之石碑】！」',
        textEn: '"Purify 4 Water Spirits, then awaken the 3 Obelisks around this Observatory in sacred order: 1. Moon -> 2. Sakura -> 3. Star!"',
        choices: [
          {
            labelZh: '「記實咗：先月、再櫻、最後星！」',
            labelEn: '"Got it: Moon, then Sakura, then Star!"',
            replyZh: '「冇錯！只要三座石碑依序共鳴，古櫻結界就會裂開。小心——觸錯順序石碑會反噬重置，睇清每座碑上嘅標記先行！」',
            replyEn: '"Precisely! Read each obelisk mark carefully — the wrong sequence resets the seal!"',
          },
          {
            labelZh: '「點解滿櫻古神會發狂？」',
            labelEn: '"Why did the Moonlit Elder Tree go mad?"',
            replyZh: '「魂冠碎裂嗰夜，月光枯竭，古神為咗留住最後一季櫻花而吞噬咗櫻月聖紋……去喚醒【月 ➜ 櫻 ➜ 星】石碑，俾佢一場安息吧。」',
            replyEn: '"It swallowed the Blossom Crest to keep the petals from falling forever... Awaken Moon -> Sakura -> Star and grant it peace."',
          },
        ],
      },
    ],
  },
  bal_ritual_clear: {
    id: 'bal_ritual_clear',
    lines: [
      {
        speakerZh: '鑄鐵老兵・鐵砧巴爾',
        speakerEn: 'Iron Veteran Bal',
        roleZh: '碎地軍團舊副官',
        avatar: '⚒️',
        color: '#ffcc80',
        textZh: '「沙暴古祭壇嘅戰火衝上雲霄了！！我喺營地都聽到戰鼓共鳴聲——你頂住成群沙暴怪守完祭壇，真係條硬漢！」',
        textEn: '"The War Brazier blazed straight into the clouds! You held the ritual ring against the whole desert horde!"',
        choices: [
          {
            labelZh: '「點樣先破到碎地將軍嘅鐵甲？」',
            labelEn: '"How do I crack General Goliathorn\'s armor?"',
            replyZh: '「好問題！將軍正面甲殼硬如鋼鐵會彈刀——等佢蓄力直衝嗰陣，引佢狠狠撞落神殿砂岩巨柱，佢會成個暈眩 3.5 秒，嗰陣打正面都係 2 倍破防暴傷！」',
            replyEn: '"Bait his bull-charge straight into a sandstone pillar! He\'ll stagger for 3.5s and take 2x break damage from any angle!"',
          },
          {
            labelZh: '「我會俾將軍一場堂堂正正嘅決戰。」',
            labelEn: '"I\'ll give the General an honorable warrior\'s end."',
            replyZh: '「多謝你……返【斷鐵營地】鍛造砧敲響最後一擊祭典戰鼓，北境【大地神殿門】就會為你敞開！」',
            replyEn: '"Thank you... Sound the final war drum at Ironclad Outpost Forge to unseal the Earth Temple!"',
          },
        ],
      },
    ],
  },
  princess_meet: {
    id: 'princess_meet',
    lines: [
      {
        speakerZh: '薪火公主・艾莉婭',
        speakerEn: 'Kindling Princess Elia',
        roleZh: '灰木王室么女',
        avatar: '👸',
        color: '#f8bbd0',
        textZh: '「你終於跨越三界來到【黑曜堡壘】了，褪魂者。東方【火焰神殿門】被『拒絕之刺』徹底封死，普通武器根本砍唔開。」',
        textEn: '"You\'ve crossed three realms to reach Obsidian Bastion. The Eastern Fire Temple is sealed by Impenetrable Thorns."',
      },
      {
        speakerZh: '薪火公主・艾莉婭',
        speakerEn: 'Kindling Princess Elia',
        roleZh: '灰木王室么女',
        avatar: '👸',
        color: '#f8bbd0',
        textZh: '「先清除裂谷周邊 4 隻吐息炎魔，之後我會將王室引火炬交俾你——你要喺限時內一口氣點燃焦土三處聖火盆（蒼白劍塚 ➜ 熔岩裂谷 ➜ 硫磺晶谷），喚醒燒毀拒絕之刺嘅神炎！」',
        textEn: '"Clear 4 Fire Imps first, then carry my torch in a timed run to ignite all 3 Sacred Braziers across the North Cliffs, Magma Rift, and Sulfur Flats!"',
        choices: [
          {
            labelZh: '「放心，我一定會喺火滅前點亮全部火盆！」',
            labelEn: '"Count on me — I\'ll light every brazier before the flame fades!"',
            replyZh: '「每點燃一座火盆都會幫你補充火焰時間同震退周圍炎魔！小心腳下岩漿裂縫，我會喺堡壘為你祈禱。」',
            replyEn: '"Each brazier you ignite extends your flame timer and blasts back nearby imps! Stay safe!"',
          },
          {
            labelZh: '「點燃神炎之後，你會點？」',
            labelEn: '"What happens to you once the Sacred Flame ignites?"',
            replyZh: '「……唔使擔心我。我從離開王城嗰日開始，就已經做好身為薪火公主嘅覺悟了。去吧，褪魂者！」',
            replyEn: '"...Do not worry for me. I knew my duty the day I left the royal capital. Go, Tarnished!"',
          },
        ],
      },
    ],
  },
  story_dragon_sanctum: {
    id: 'story_dragon_sanctum',
    lines: [
      {
        speakerZh: '蒼穹滅世古龍皇・德拉貢',
        speakerEn: 'Drakon, Sovereign of Ash & Thunder',
        roleZh: '世間僅存六龍之皇・滅龍之夜倖存者',
        avatar: '🐲',
        color: '#ff5722',
        textZh:
          '「你竟然擊敗鮮血君王、搵到落櫻西北秘境嘅無名石陣！當年國王屠盡龍族，全大陸只剩 6 條野外巨龍同我呢位古龍皇——先過到前段【紅蓮炎龍】與【蒼穹雷龍】嗰關，再登上聖峰王座同我一對一決戰吧！」',
        textEn:
          '"You defeated the Blood Lord and found the nameless seal! Clear my Fire and Thunder Drakes on the lower causeway, then ascend to face Drakon, Sovereign of Ash & Thunder, alone!"',
      },
      {
        speakerZh: '蒼穹滅世古龍皇・德拉貢',
        speakerEn: 'Drakon, Sovereign of Ash & Thunder',
        roleZh: '蒼穹隕落・垂直雷電矛・全職龍族神裝',
        avatar: '⚡',
        color: '#ffd54f',
        textZh:
          '「王座之上只有你同我！接我蒼穹 3 秒紅圈隕落與雷電矛陣，打贏即可奪得全職業傳說龍武與龍王冠！」',
        textEn:
          '"On the summit, only you and I stand! Survive my 3-second Sky Meteor Crash and Lightning Spears to claim Legendary Dragon Gear!"',
      },
    ],
  },
  story_ruins_griffin: {
    id: 'story_ruins_griffin',
    lines: [
      {
        speakerZh: '風暴古堡・雷羽獅鷲王',
        speakerEn: 'Stormhawk Griffin Lord',
        roleZh: '灰木西北古堡霸主',
        avatar: '⛈️',
        color: '#ffd54f',
        textZh:
          '「昔日守衛王城北翼嘅風暴獅鷲軍團，喺魂冠碎裂後只剩我獨守呢座雷霆古堡。能穿過颶風同落雷者，方有資格繼承我嘅【雷羽戰鷹骨灰】！」',
        textEn:
          '"Once guardian of the royal citadel, I alone defend these storm-swept ruins. Survive my lightning to claim the Stormhawk Spirit Ash!"',
      },
    ],
  },
  story_shrine_fox: {
    id: 'story_shrine_fox',
    lines: [
      {
        speakerZh: '紅月神社・九尾幻月狐',
        speakerEn: 'Crimson Nine-Tail Moon Fox',
        roleZh: '落櫻古林千年妖狐',
        avatar: '🦊',
        color: '#ff4081',
        textZh:
          '「嘻嘻，竟然有凡人穿過落櫻迷霧搵到紅月神社？我同星月古神曾立下千年幻約——睇穿我九尾狐火同幻影瞬步，我就將【九尾靈狐骨灰】同紅月勾玉贈予你！」',
        textEn:
          '"A mortal found the Crimson Moon Shrine? See through my nine-tail foxfire and claim my Spirit Ash and Magatama!"',
      },
    ],
  },
  story_pyramid_pharaoh: {
    id: 'story_pyramid_pharaoh',
    lines: [
      {
        speakerZh: '黃金金字塔・烈日法老王',
        speakerEn: 'Eternal Sun Pharaoh',
        roleZh: '荒沙古王朝不朽太陽王',
        avatar: '☀️',
        color: '#ffea00',
        textZh:
          '「喺阿爾德里克建國之前，荒沙曾係太陽王朝嘅輝煌國度。呢座黃金金字塔埋藏住永不熄滅嘅太陽神鎧同黃金石像衛隊——證明你配得上太陽之王嘅力量！」',
        textEn:
          '"Long before King Aldric, the Sun Dynasty ruled these sands. Prove yourself worthy of the Solar Regalia and Golden Golem Ash!"',
      },
    ],
  },
  story_evergaol_frost: {
    id: 'story_evergaol_frost',
    lines: [
      {
        speakerZh: '霜刃騎士・瓦爾格',
        speakerEn: 'Frostblade Knight Varg',
        roleZh: '封印監牢孤高劍聖',
        avatar: '❄️',
        color: '#80d8ff',
        textZh:
          '「我因拒絕參與王室嘅滅龍屠殺而被囚禁喺呢座寒霜監牢。既然你打開咗封印，就用你嘅劍技同骨灰，檢驗我磨練百年嘅永霜劍法！」',
        textEn:
          '"Imprisoned here for refusing the King\'s Dragon Purge, I have honed my frostblade for a century. Show me your steel!"',
      },
    ],
  },
  story_catacomb_crypt: {
    id: 'story_catacomb_crypt',
    lines: [
      {
        speakerZh: '黑刃守墓王・冥鐵巨像',
        speakerEn: 'Black-Iron Crypt Warden',
        roleZh: '英靈地下墓地鎮守者',
        avatar: '💀',
        color: '#ce93d8',
        textZh:
          '「呢座地下墓地安葬住所有挑戰永恆魂冠失敗嘅古代英雄。突破火牆陷阱來到我面前嘅褪魂者，準備接受黑刀與冥鐵嘅審判！」',
        textEn:
          '"Here rest all heroes who fell seeking the Soulcrown. Face the judgment of black iron!"',
      },
    ],
  },
  story_evergaol_blood: {
    id: 'story_evergaol_blood',
    lines: [
      {
        speakerZh: '鮮血君王・莫格爾',
        speakerEn: 'Moghr, Lord of Blood',
        roleZh: '蒼白劍塚禁忌半神',
        avatar: '🩸',
        color: '#ff1744',
        textZh:
          '「歡迎光臨鮮血王朝嘅誕生之地……當三聲 NIHIL 響徹蒼白劍塚之時，新時代嘅鮮血神武將只屬於能活落嚟嘅王者！」',
        textEn:
          '"Welcome to the birthplace of our Blood Dynasty... Survive the triple NIHIL rite to claim our supreme crimson arms!"',
      },
    ],
  },
};

export interface StoryStageDef {
  id: string;
  chapter: 1 | 2 | 3 | 4;
  stepIndex: 1 | 2 | 3 | 4;
  homeZone: ZoneId;
  title: string;
  titleZh: string;
  storyText: string;
  storyTextZh: string;
  milestoneBannerZh?: string;
  milestoneBannerSubZh?: string;
  objectives: StoryObjectiveDef[];
  rewardXp: number;
  rewardGold: number;
  rewardPotions?: number;
}

export interface SideQuestDef {
  id: SideQuestId;
  giverNpc: NpcKind;
  turnInNpc: NpcKind;
  title: string;
  titleZh: string;
  summaryZh: string;
  impactZh: string;
  objectives: StoryObjectiveDef[];
  rewardXp: number;
  rewardGold: number;
  flagKey: 'vaneAlly' | 'princessSavedByNeedle' | 'kingRedeemed';
  completeBannerZh: string;
  completeBannerSubZh: string;
}

export const STORY_NODES: Record<string, StoryNodeDef> = {
  // === Main Story Nodes ===
  n_ch1_dew_1: { id: 'n_ch1_dew_1', zone: 'map_blossom', x: 1320, y: 1680, label: 'Nest Medallion (Right I)', labelZh: '巢穴破印符節（右片 I）', color: '#f48fb1' },
  n_ch1_dew_2: { id: 'n_ch1_dew_2', zone: 'map_blossom', x: 1680, y: 2380, label: 'Nest Medallion (Right II)', labelZh: '巢穴破印符節（右片 II）', color: '#f48fb1' },
  n_ch1_dew_3: { id: 'n_ch1_dew_3', zone: 'map_blossom', x: 1420, y: 2660, label: 'Nest Medallion (Right III)', labelZh: '巢穴破印符節（右片 III）', color: '#f48fb1' },

  n_ch2_ember_1: { id: 'n_ch2_ember_1', zone: 'ashwood', x: 1160, y: 2880, label: 'Blossom Glintstone Key I', labelZh: '古櫻輝石鑰匙（上）', color: '#40c4ff' },
  n_ch2_ember_2: { id: 'n_ch2_ember_2', zone: 'ashwood', x: 3560, y: 1840, label: 'Blossom Glintstone Key II', labelZh: '古櫻輝石鑰匙（下）', color: '#40c4ff' },
  n_ch2_sand_1: { id: 'n_ch2_sand_1', zone: 'map_sunscar', x: 1260, y: 1740, label: 'Starlight Sandstone Sigil I', labelZh: '星月砂岩印記（左）', color: '#ffd54f' },
  n_ch2_sand_2: { id: 'n_ch2_sand_2', zone: 'map_sunscar', x: 1420, y: 2480, label: 'Starlight Sandstone Sigil II', labelZh: '星月砂岩印記（右）', color: '#ffd54f' },

  n_ch3_resin_1: { id: 'n_ch3_resin_1', zone: 'map_blossom', x: 2240, y: 1620, label: 'Ancient Sakura Resin I', labelZh: '古櫻聖脂 I', color: '#f06292' },
  n_ch3_resin_2: { id: 'n_ch3_resin_2', zone: 'map_blossom', x: 2620, y: 2460, label: 'Ancient Sakura Resin II', labelZh: '古櫻聖脂 II', color: '#f06292' },
  n_ch3_water_1: { id: 'n_ch3_water_1', zone: 'ashwood', x: 1080, y: 3160, label: 'Emerald Cold Spring I', labelZh: '翡翠冷泉 I', color: '#4dd0e1' },
  n_ch3_water_2: { id: 'n_ch3_water_2', zone: 'ashwood', x: 1220, y: 2480, label: 'Emerald Cold Spring II', labelZh: '翡翠冷泉 II', color: '#4dd0e1' },
  n_ch3_obs_1: { id: 'n_ch3_obs_1', zone: 'map_caldera', x: 1260, y: 1740, label: 'Obsidian Breaker Core I', labelZh: '黑曜破甲石 I', color: '#ff5722' },
  n_ch3_obs_2: { id: 'n_ch3_obs_2', zone: 'map_caldera', x: 1380, y: 2460, label: 'Obsidian Breaker Core II', labelZh: '黑曜破甲石 II', color: '#ff5722' },

  n_ch4_relic_1: { id: 'n_ch4_relic_1', zone: 'ashwood', x: 2800, y: 780, label: 'Featherwood Kindling Plume', labelZh: '引火聖物：羽林金羽', color: '#ffea00' },
  n_ch4_relic_2: { id: 'n_ch4_relic_2', zone: 'map_blossom', x: 2920, y: 1120, label: 'Blossom Kindling Petal', labelZh: '引火聖物：櫻魂花瓣', color: '#f48fb1' },
  n_ch4_relic_3: { id: 'n_ch4_relic_3', zone: 'map_sunscar', x: 2920, y: 1180, label: 'Scarab Kindling Sunstone', labelZh: '引火聖物：聖甲太陽石', color: '#ffab00' },

  // === Side Quest ② Nodes: 3 Unburned Star-Tears across Maps 1, 2, 3 ===
  sq_tear_1: { id: 'sq_tear_1', zone: 'ashwood', x: 860, y: 3180, label: 'Unburned Star-Tear (Emerald)', labelZh: '無火星淚・翡翠之淚', color: '#b388ff', isSideQuest: true },
  sq_tear_2: { id: 'sq_tear_2', zone: 'map_blossom', x: 3420, y: 1460, label: 'Unburned Star-Tear (Sakura)', labelZh: '無火星淚・月櫻之淚', color: '#b388ff', isSideQuest: true },
  sq_tear_3: { id: 'sq_tear_3', zone: 'map_sunscar', x: 3820, y: 1220, label: 'Unburned Star-Tear (Dunes)', labelZh: '無火星淚・荒沙之淚', color: '#b388ff', isSideQuest: true },

  // === Multi-Stage Camp Side Quest Nodes (Only appear after player accepts the quest from Bramble!) ===
  sq_caravan_ledger: { id: 'sq_caravan_ledger', zone: 'ashwood', x: 1620, y: 3260, label: 'Caravan Wax Ledger', labelZh: '商隊火漆帳冊', color: '#80d8ff', isSideQuest: true },
  sq_royal_seal: { id: 'sq_royal_seal', zone: 'ashwood', x: 920, y: 3360, label: 'Old Royal Silver Seal', labelZh: '舊王室銀印', color: '#ffd54f', isSideQuest: true },
  sq_moon_lamp: { id: 'sq_moon_lamp', zone: 'map_blossom', x: 3620, y: 2280, label: 'Extinguished Moon Lantern', labelZh: '熄滅的月影古燈', color: '#80d8ff', isSideQuest: true },
  sq_moon_altar: { id: 'sq_moon_altar', zone: 'map_sunscar', x: 2860, y: 2060, label: 'Sandstorm Altar Pedestal', labelZh: '點亮沙暴古祭壇燈座', color: '#ce93d8', isSideQuest: true },
  sq_princess_flower: { id: 'sq_princess_flower', zone: 'ashwood', x: 2980, y: 3620, label: 'White-Star Wildflower', labelZh: '公主最愛的白星野花', color: '#fce4ec', isSideQuest: true },
  sq_princess_sakura: { id: 'sq_princess_sakura', zone: 'map_blossom', x: 2720, y: 1840, label: 'Everblooming Sakura Bough', labelZh: '永不凋謝的月櫻枝', color: '#f48fb1', isSideQuest: true },
};

export interface CampQuestStageDef {
  title: string;
  titleZh: string;
  summaryZh: string;
  objective: StoryObjectiveDef;
  hintPoint?: { x: number; y: number };
}

export interface CampSideQuestDef {
  id: CampSideQuestId;
  title: string;
  titleZh: string;
  pitchZh: string;
  unlockReq:
    | { kind: 'none' }
    | { kind: 'met_npc'; npcKinds: NpcKind[]; reqLabelZh: string; reqLabelEn: string }
    | { kind: 'chapters'; minChapters: number; reqLabelZh: string; reqLabelEn: string };
  stages: CampQuestStageDef[];
  rewardXp: number;
  rewardGold: number;
  rewardPotions: number;
  rewardLegs: number;
  flagOnComplete?: 'princessWreathBlessed';
  completeBannerZh: string;
  completeBannerSubZh: string;
}

/** 5 Multi-Stage Optional Side Quests offered by Bramble at Ashwood Camp (must be manually accepted to activate guidance arrow!) */
export const CAMP_SIDE_QUESTS: Record<CampSideQuestId, CampSideQuestDef> = {
  bramble_caravan: {
    id: 'bramble_caravan',
    title: 'Lost Caravan Ledger',
    titleZh: '《灰木失落的商隊帳冊》',
    pitchZh: '前幾日有商隊喺西南【翠溪木橋】過河時遭荒原野豬劫掠，重要嘅火漆帳冊跌咗喺河岸邊。幫我搵返帳冊再教訓啲野豬啦！',
    unlockReq: { kind: 'none' },
    stages: [
      {
        title: 'Recover the Wax Ledger near Emerald Bridge',
        titleZh: '階段 1/3：前往灰木【翠溪木橋】南岸拾回火漆帳冊',
        summaryZh: '去西南方【翠溪木橋】南岸尋回遺落的商隊火漆帳冊。',
        objective: {
          key: 'cq_caravan_1',
          zone: 'ashwood',
          kind: 'gather',
          nodeIds: ['sq_caravan_ledger'],
          required: 1,
          label: 'Recover Ledger south of Emerald Bridge',
          labelZh: '於灰木【翠溪木橋】南岸拾取商隊帳冊',
        },
      },
      {
        title: 'Clear 3 Wild Boars in Westwood',
        titleZh: '階段 2/3：於灰木【西林荒原】討伐 3 隻搶貨的荒原野豬',
        summaryZh: '清除遊蕩在【西林荒原】與灰木原野的 3 隻荒原野豬。',
        hintPoint: { x: 1140, y: 2480 },
        objective: {
          key: 'cq_caravan_2',
          zone: 'ashwood',
          kind: 'kill',
          targetEnemyKinds: ['boar'],
          required: 3,
          label: 'Slay 3 Wild Boars in Ashwood',
          labelZh: '於灰木原野討伐 3 隻荒原野豬',
        },
      },
      {
        title: 'Report back to Bramble at Ashwood Camp',
        titleZh: '階段 3/3：返回【灰木營地】向布蘭布爾交付帳冊',
        summaryZh: '帶著帳冊回到【灰木營地】向布蘭布爾回報領賞。',
        objective: {
          key: 'cq_caravan_3',
          zone: 'ashwood',
          kind: 'interact_npc',
          targetNpcKind: 'bramble',
          required: 1,
          label: 'Return to Bramble at Ashwood Camp',
          labelZh: '返回【灰木營地】找布蘭布爾回報',
        },
      },
    ],
    rewardXp: 280,
    rewardGold: 220,
    rewardPotions: 2,
    rewardLegs: 2,
    completeBannerZh: '📜 營地委託完成：《灰木失落的商隊帳冊》',
    completeBannerSubZh: '獲得 280 XP・220 金幣・紅水×2・烤雞腿×2！',
  },

  bramble_crown_crest: {
    id: 'bramble_crown_crest',
    title: 'Silver Seal of the Fallen Crown',
    titleZh: '《殘破王冠的舊銀印》',
    pitchZh: '既然你已經北上【北境殘破王座】見過老國王……我喺佢當年撤退嘅路線搵到線索：舊王室銀印沉喺西南【翡翠湖畔】，而王徽碎片就俾落櫻【南岸櫻谷】嘅旋風掠奪者搶走咗。',
    unlockReq: {
      kind: 'met_npc',
      npcKinds: ['king'],
      reqLabelZh: '需先於【北境殘破王座】見過衰王・阿爾德里克',
      reqLabelEn: 'Requires meeting Fallen King Aldric first',
    },
    stages: [
      {
        title: 'Salvage the Royal Silver Seal at Emerald Lake',
        titleZh: '階段 1/3：前往灰木【翡翠湖畔】打撈舊王室銀印',
        summaryZh: '穿過【翠溪木橋】前往西南方【翡翠湖畔】打撈銀印。',
        objective: {
          key: 'cq_crown_1',
          zone: 'ashwood',
          kind: 'gather',
          nodeIds: ['sq_royal_seal'],
          required: 1,
          label: 'Salvage Royal Seal at Emerald Lake',
          labelZh: '於灰木【翡翠湖畔】打撈舊王室銀印',
        },
      },
      {
        title: 'Defeat 2 Whirlwind Elites in Blossom Highlands',
        titleZh: '階段 2/3：前往落櫻古林【南岸櫻谷】擊敗 2 隻旋風掠奪者',
        summaryZh: '跨過【東境石門】進入地圖 ② 落櫻古林，斬殺 2 隻旋風掠奪者奪回碎片。',
        hintPoint: { x: 2320, y: 3420 },
        objective: {
          key: 'cq_crown_2',
          zone: 'map_blossom',
          kind: 'kill',
          targetEnemyKinds: ['whirlwind_elite'],
          required: 2,
          label: 'Slay 2 Whirlwind Elites in Map 2',
          labelZh: '於地圖 ② 落櫻古林擊敗 2 隻旋風菁英',
        },
      },
      {
        title: 'Deliver the Seal & Shards to Bramble',
        titleZh: '階段 3/3：返回【灰木營地】交給布蘭布爾修復保管',
        summaryZh: '回到地圖 ①【灰木營地】找布蘭布爾交付銀印領賞。',
        objective: {
          key: 'cq_crown_3',
          zone: 'ashwood',
          kind: 'interact_npc',
          targetNpcKind: 'bramble',
          required: 1,
          label: 'Return to Bramble at Ashwood Camp',
          labelZh: '返回【灰木營地】找布蘭布爾交付',
        },
      },
    ],
    rewardXp: 680,
    rewardGold: 460,
    rewardPotions: 3,
    rewardLegs: 2,
    completeBannerZh: '📜 營地委託完成：《殘破王冠的舊銀印》',
    completeBannerSubZh: '獲得 680 XP・460 金幣・紅水×3・烤雞腿×2！',
  },

  bramble_moon_lantern: {
    id: 'bramble_moon_lantern',
    title: 'Lantern of Moonriver Bridge',
    titleZh: '《月河天橋的引魂古燈》',
    pitchZh: '聽講你喺落櫻古林見過維恩或者露娜？落櫻【月河天橋】旁有盞熄滅多年嘅月影古燈，若果注滿水靈月華再放上荒沙【沙暴古祭壇】，就能為迷失嘅旅人照亮邊界！',
    unlockReq: {
      kind: 'met_npc',
      npcKinds: ['vane', 'luna'],
      reqLabelZh: '需先於落櫻古林見過【維恩】或【露娜】',
      reqLabelEn: 'Requires meeting Sir Vane or Seeress Luna in Map 2',
    },
    stages: [
      {
        title: 'Retrieve the Extinguished Moon Lantern at Moonriver Bridge',
        titleZh: '階段 1/4：前往落櫻【月河天橋】旁拾取月影古燈',
        summaryZh: '前往地圖 ② 落櫻古林東側【月河天橋】旁拾取古燈。',
        objective: {
          key: 'cq_lamp_1',
          zone: 'map_blossom',
          kind: 'gather',
          nodeIds: ['sq_moon_lamp'],
          required: 1,
          label: 'Pick up Moon Lantern near Moonriver Bridge',
          labelZh: '於落櫻【月河天橋】旁拾取月影古燈',
        },
      },
      {
        title: 'Purify 4 Water Spirits in Blossom Highlands',
        titleZh: '階段 2/4：於【地圖 ② 落櫻古林】淨化 4 隻漩渦水靈重燃燈芯',
        summaryZh: '於落櫻古林討伐 4 隻漩渦水靈收集月華靈光。',
        hintPoint: { x: 2600, y: 2400 },
        objective: {
          key: 'cq_lamp_2',
          zone: 'map_blossom',
          kind: 'kill',
          targetEnemyKinds: ['water_spirit'],
          required: 4,
          label: 'Defeat 4 Water Spirits in Map 2',
          labelZh: '於落櫻古林討伐 4 隻漩渦水靈',
        },
      },
      {
        title: 'Place the Lit Lantern on Sandstorm Altar (Map 3)',
        titleZh: '階段 3/4：攜古燈前往荒沙【沙暴古祭壇】點亮燈座',
        summaryZh: '跨過【荒沙邊界門】至地圖 ③ 中央【沙暴古祭壇】安放引魂古燈。',
        objective: {
          key: 'cq_lamp_3',
          zone: 'map_sunscar',
          kind: 'gather',
          nodeIds: ['sq_moon_altar'],
          required: 1,
          label: 'Light the Lantern at Sandstorm Altar (Map 3)',
          labelZh: '於荒沙【沙暴古祭壇】點亮引魂燈座',
        },
      },
      {
        title: 'Report back to Bramble at Ashwood Camp',
        titleZh: '階段 4/4：返回【灰木營地】向布蘭布爾報喜',
        summaryZh: '回到地圖 ①【灰木營地】找布蘭布爾領取豐厚報酬。',
        objective: {
          key: 'cq_lamp_4',
          zone: 'ashwood',
          kind: 'interact_npc',
          targetNpcKind: 'bramble',
          required: 1,
          label: 'Return to Bramble at Ashwood Camp',
          labelZh: '返回【灰木營地】找布蘭布爾回報',
        },
      },
    ],
    rewardXp: 1150,
    rewardGold: 720,
    rewardPotions: 3,
    rewardLegs: 3,
    completeBannerZh: '📜 營地委託完成：《月河天橋的引魂古燈》',
    completeBannerSubZh: '獲得 1,150 XP・720 金幣・紅水×3・烤雞腿×3！',
  },

  bramble_princess_wreath: {
    id: 'bramble_princess_wreath',
    title: "Princess Elia's Childhood Wreath",
    titleZh: '《艾莉婭公主的童年花冠》',
    pitchZh: '你喺【黑曜堡壘】見到艾莉婭公主了嗎……既然你親眼見過佢，呢個封存多年嘅木盒應該交俾你：入面係公主細個逃出王城前織到一半嘅花冠，一直等緊齊全嘅野花同櫻枝。',
    unlockReq: {
      kind: 'met_npc',
      npcKinds: ['princess'],
      reqLabelZh: '需先於【黑曜堡壘】見過薪火公主・艾莉婭',
      reqLabelEn: 'Requires meeting Princess Elia at Obsidian Bastion first',
    },
    stages: [
      {
        title: 'Pick the White-Star Wildflower in South Ashwood',
        titleZh: '階段 1/4：前往灰木【南境荒林】採摘白星野花',
        summaryZh: '去地圖 ①【南境荒林】採摘公主兒時最愛的白星野花。',
        objective: {
          key: 'cq_wreath_1',
          zone: 'ashwood',
          kind: 'gather',
          nodeIds: ['sq_princess_flower'],
          required: 1,
          label: 'Pick White-Star Wildflower in South Ashwood',
          labelZh: '於灰木【南境荒林】採摘白星野花',
        },
      },
      {
        title: 'Gather Everblooming Sakura near Moonlit Observatory',
        titleZh: '階段 2/4：前往落櫻【月影占星台】旁折取永不凋謝的月櫻枝',
        summaryZh: '前往地圖 ②【月影占星台】周邊採集永不凋謝的月櫻枝。',
        objective: {
          key: 'cq_wreath_2',
          zone: 'map_blossom',
          kind: 'gather',
          nodeIds: ['sq_princess_sakura'],
          required: 1,
          label: 'Gather Everblooming Sakura in Map 2',
          labelZh: '於落櫻【月影占星台】旁採集月櫻枝',
        },
      },
      {
        title: 'Collect Warm Ember Thread from 3 Fire Imps in Map 4',
        titleZh: '階段 3/4：於焦土【灰燼北崖／熔岩裂谷】擊敗 3 隻炎魔取燼絲',
        summaryZh: '在【地圖 ④ 焦土煉獄】討伐 3 隻吐息炎魔取得編織花冠用的溫熱燼絲。',
        hintPoint: { x: 2860, y: 1680 },
        objective: {
          key: 'cq_wreath_3',
          zone: 'map_caldera',
          kind: 'kill',
          targetEnemyKinds: ['fire_imp'],
          required: 3,
          label: 'Defeat 3 Fire Imps in Ashen Caldera',
          labelZh: '於焦土煉獄擊敗 3 隻吐息炎魔',
        },
      },
      {
        title: 'Present the Completed Wreath to Princess Elia (or King Aldric)',
        titleZh: '階段 4/4：將織好的花冠呈獻給【艾莉婭公主】（或【北境殘破王座】先王）',
        summaryZh: '帶著完成的花冠前往【黑曜堡壘】交給艾莉婭公主（若公主已遠去，則獻給地圖 ①【北境殘破王座】的阿爾德里克王）。',
        objective: {
          key: 'cq_wreath_4',
          zone: 'map_caldera',
          kind: 'interact_npc',
          targetNpcKind: 'princess',
          required: 1,
          label: 'Deliver Wreath to Princess Elia (or King Aldric)',
          labelZh: '將花冠交給艾莉婭公主（或老國王）',
        },
      },
    ],
    rewardXp: 2200,
    rewardGold: 1400,
    rewardPotions: 4,
    rewardLegs: 4,
    flagOnComplete: 'princessWreathBlessed',
    completeBannerZh: '💐 委託完成：《艾莉婭公主的童年花冠》',
    completeBannerSubZh: '獲得永久【花冠微光祝福：生命 +80・攻擊 +15】與 2,200 XP！',
  },

  bramble_sentinel_hunt: {
    id: 'bramble_sentinel_hunt',
    title: 'High Sentinel Extermination',
    titleZh: '《高階野外守衛討伐懸賞》',
    pitchZh: '你已經手握至少兩枚王權聖紋，實力非比尋常。灰木同落櫻野外遊蕩嘅兩位精靈小守衛一直威脅旅人——如果你敢接呢份高危懸賞，清完返來我有重賞！',
    unlockReq: {
      kind: 'chapters',
      minChapters: 2,
      reqLabelZh: '需先奪取至少 2 枚王權聖紋（討伐巨雞王＋古樹王）',
      reqLabelEn: 'Requires at least 2 Sovereign Crests',
    },
    stages: [
      {
        title: 'Slay the Grove Spirit Warden (Lv.20) in Map 1',
        titleZh: '階段 1/3：斬殺灰木原野遊蕩的「翠林精靈小守衛 (Lv.20)」',
        summaryZh: '於地圖 ① 灰木原野尋找並永久斬殺高階守衛「翠林精靈小守衛」。',
        hintPoint: { x: 1260, y: 1920 },
        objective: {
          key: 'cq_hunt_1',
          zone: 'ashwood',
          kind: 'kill',
          targetEnemyKinds: ['sentinel_minor_1'],
          required: 1,
          label: 'Slay Grove Spirit Warden in Map 1',
          labelZh: '斬殺地圖 ① 翠林精靈小守衛 (Lv.20)',
        },
      },
      {
        title: 'Slay the Sakura Wisp Guard (Lv.26) in Map 2',
        titleZh: '階段 2/3：斬殺落櫻古林遊蕩的「落櫻精靈小守衛 (Lv.26)」',
        summaryZh: '於地圖 ② 落櫻古林尋找並永久斬殺高階守衛「落櫻精靈小守衛」。',
        hintPoint: { x: 3960, y: 1380 },
        objective: {
          key: 'cq_hunt_2',
          zone: 'map_blossom',
          kind: 'kill',
          targetEnemyKinds: ['sentinel_minor_2'],
          required: 1,
          label: 'Slay Sakura Wisp Guard in Map 2',
          labelZh: '斬殺地圖 ② 落櫻精靈小守衛 (Lv.26)',
        },
      },
      {
        title: 'Claim the Grand Bounty from Bramble',
        titleZh: '階段 3/3：返回【灰木營地】向布蘭布爾領取獵魔大賞',
        summaryZh: '回到地圖 ①【灰木營地】向布蘭布爾交付討伐憑證。',
        objective: {
          key: 'cq_hunt_3',
          zone: 'ashwood',
          kind: 'interact_npc',
          targetNpcKind: 'bramble',
          required: 1,
          label: 'Claim Bounty from Bramble at Ashwood Camp',
          labelZh: '返回【灰木營地】找布蘭布爾領賞',
        },
      },
    ],
    rewardXp: 2400,
    rewardGold: 1800,
    rewardPotions: 5,
    rewardLegs: 5,
    completeBannerZh: '🏆 營地高危懸賞完成：《高階守衛討伐》',
    completeBannerSubZh: '獲得 2,400 XP・1,800 金幣・紅水×5・烤雞腿×5！',
  },
};

export const CAMP_SIDE_QUEST_LIST: CampSideQuestDef[] = [
  CAMP_SIDE_QUESTS.bramble_caravan,
  CAMP_SIDE_QUESTS.bramble_crown_crest,
  CAMP_SIDE_QUESTS.bramble_moon_lantern,
  CAMP_SIDE_QUESTS.bramble_princess_wreath,
  CAMP_SIDE_QUESTS.bramble_sentinel_hunt,
];

export function isCampQuestUnlocked(save: PlayerSaveData, q: CampSideQuestDef): boolean {
  const sp = ensureStoryProgress(save);
  const req = q.unlockReq;
  if (req.kind === 'none') return true;
  if (req.kind === 'met_npc') {
    const met = sp.metNpcs ?? [];
    return req.npcKinds.some((k) => met.includes(k));
  }
  return getCompletedMainChaptersCount(save) >= req.minChapters;
}

export function getActiveCampStage(
  save: PlayerSaveData,
  qId: CampSideQuestId
): { stage: CampQuestStageDef; index: number; total: number } | null {
  const sp = ensureStoryProgress(save);
  const q = CAMP_SIDE_QUESTS[qId];
  if (!q || !sp.activeCampQuests?.includes(qId) || sp.completedCampQuests?.includes(qId)) return null;
  const idx = Math.min(q.stages.length - 1, Math.max(0, sp.campQuestStage?.[qId] ?? 0));
  return { stage: q.stages[idx], index: idx, total: q.stages.length };
}

export function getCampStageProgress(
  save: PlayerSaveData,
  qId: CampSideQuestId
): { current: number; required: number; ready: boolean } {
  const sp = ensureStoryProgress(save);
  const curInfo = getActiveCampStage(save, qId);
  if (!curInfo) return { current: 0, required: 1, ready: false };
  const obj = curInfo.stage.objective;
  // Auto-credit permanently slain Sentinels if the player already killed that Sentinel before accepting the hunt!
  let cur = sp.campQuestCounts?.[obj.key] ?? 0;
  if (obj.kind === 'kill' && obj.targetEnemyKinds) {
    const slain = save.slainSentinels ?? [];
    if (obj.targetEnemyKinds.includes('sentinel_minor_1') && slain.includes('ashwood_minor')) {
      cur = Math.max(cur, 1);
    }
    if (obj.targetEnemyKinds.includes('sentinel_minor_2') && slain.includes('map_blossom_minor')) {
      cur = Math.max(cur, 1);
    }
  }
  cur = Math.min(obj.required, cur);
  return { current: cur, required: obj.required, ready: cur >= obj.required };
}

/** 3 Parallel Side Quests (hidden world consequences are Editor-only — never spoiled in player UI!) */
export const SIDE_QUESTS: Record<SideQuestId, SideQuestDef> = {
  sq_vane_oath: {
    id: 'sq_vane_oath',
    giverNpc: 'vane',
    turnInNpc: 'vane',
    title: "Side Request: Sir Vane's Broken Plume",
    titleZh: '委託《斷羽誓約》替維恩討伐翡翠大樹守衛',
    summaryZh: '斷羽騎士維恩昔日敗於【地圖 ① 灰木原野】遊蕩嘅「翡翠大樹守衛（Lv.22）」。等你足夠強大時斬殺 1 隻，再返落櫻古林【櫻岸哨所】向維恩復命。',
    impactZh: '[Editor Only] Vane weakens Boss #3 Goliathorn by 15% HP & alters King dialogue.',
    objectives: [
      {
        key: 'sq_vane_kill',
        zone: 'ashwood',
        kind: 'kill',
        targetEnemyKinds: ['sentinel_major_1'],
        required: 1,
        label: 'Slay Emerald Tree Sentinel in Map 1',
        labelZh: '斬殺地圖 ① 翡翠大樹守衛 (Lv.22)',
      },
    ],
    rewardXp: 750,
    rewardGold: 520,
    flagKey: 'vaneAlly',
    completeBannerZh: '⚔ 委託完成：斷羽騎士・維恩重拾佩劍',
    completeBannerSubZh: '維恩向你鄭重致敬，收起長弓轉身踏上旅途。',
  },
  sq_luna_needle: {
    id: 'sq_luna_needle',
    giverNpc: 'luna',
    turnInNpc: 'luna',
    title: "Side Request: Seeress Luna's Star-Tear Needle",
    titleZh: '委託《無火星淚》替露娜收集三界星淚',
    summaryZh: '盲眼星見女露娜託你尋覓散落三界嘅 3 滴紫色「無火星淚」（灰木【翡翠湖畔】、落櫻【月河天橋】北岸、荒沙東北方），帶返落櫻古林【月影占星台】交俾露娜。',
    impactZh: '[Editor Only] Crafts Star-Tear Needle to save Princess Elia at Ch.4-2 & unlock Secret Ending C.',
    objectives: [
      {
        key: 'sq_luna_tears',
        zone: 'ashwood',
        kind: 'gather',
        nodeIds: ['sq_tear_1', 'sq_tear_2', 'sq_tear_3'],
        required: 3,
        label: 'Gather 3 Unburned Star-Tears (Maps 1, 2, 3)',
        labelZh: '於灰木翡翠湖、落櫻東岸、荒沙東北採集 3 滴無火星淚',
      },
    ],
    rewardXp: 1100,
    rewardGold: 680,
    flagKey: 'princessSavedByNeedle',
    completeBannerZh: '✨ 委託完成：獲得【星淚無垢金針】',
    completeBannerSubZh: '露娜將微光流轉嘅金針交到你手中，低聲祝願旅途平安。',
  },
  sq_bal_sword: {
    id: 'sq_bal_sword',
    giverNpc: 'bal',
    turnInNpc: 'king',
    title: "Side Request: Veteran Bal's Bloodstained Oathblade",
    titleZh: '委託《染血誓劍》尋回先王遺失的舊劍',
    summaryZh: '鐵砧巴爾提起灰木老國王阿爾德里克遺失嘅「染血誓劍」正落喺【地圖 ③ 荒沙遺跡】「黃金聖甲大守衛 (Lv.34)」手中。奪回後親手帶返地圖 ①【北境殘破王座】交還老國王。',
    impactZh: '[Editor Only] Redeems King Aldric (+150 HP / +25 ATK) & unlocks True Ending B.',
    objectives: [
      {
        key: 'sq_bal_kill',
        zone: 'map_sunscar',
        kind: 'kill',
        targetEnemyKinds: ['sentinel_major_3'],
        required: 1,
        label: 'Slay Golden Scarab Sentinel in Map 3',
        labelZh: '斬殺地圖 ③ 黃金聖甲大守衛 (Lv.34)',
      },
    ],
    rewardXp: 1650,
    rewardGold: 950,
    flagKey: 'kingRedeemed',
    completeBannerZh: '👑 委託完成：先王阿爾德里克收回誓劍',
    completeBannerSubZh: '老國王賜予永久【先王祝福：生命 +150・攻擊 +25】。',
  },
};

export const SIDE_QUEST_LIST: SideQuestDef[] = [
  SIDE_QUESTS.sq_vane_oath,
  SIDE_QUESTS.sq_luna_needle,
  SIDE_QUESTS.sq_bal_sword,
];

/** NPC-Driven Interconnected 4-Chapter Main Story (Elden Ring Structure!) */
export const STORY_STAGES: StoryStageDef[] = [
  // ==================== CHAPTER 1: MAP 1 (RUINED THRONE -> SIR VANE -> GRAFTED ROOSTER LORD) ====================
  {
    id: 'ch1_1',
    chapter: 1,
    stepIndex: 1,
    homeZone: 'ashwood',
    title: 'Ch.1-1: Audience at the Ruined Throne & Feather Plague',
    titleZh: '第一章 (1/4)：北上殘破王座拜見衰王・清查接羽異變',
    storyText: 'The Eternal Soulcrown shattered into 4 Sovereign Crests. Head north from Ashwood Camp to the Northern Ruined Throne to speak with King Aldric, and hunt 5 frenzied beasts.',
    storyTextZh: '《永恆魂冠》破碎後，衰王阿爾德里克獨守灰木北方【北境殘破王座】！由【灰木營地】向北出發拜見老國王，並於原野討伐 5 隻狂暴史萊姆／野豬，領取【東境石門】通行印記。',
    milestoneBannerZh: '👑 奉衰王敕令：東行前往落櫻古林【櫻岸哨所】',
    milestoneBannerSubZh: '【東境石門】已開！向正東跨入【地圖 ② 落櫻古林】，於西側【櫻岸哨所】尋訪斷羽騎士・維恩。',
    objectives: [
      {
        key: 'ch1_1_king',
        zone: 'ashwood',
        kind: 'interact_npc',
        targetNpcKind: 'king',
        required: 1,
        label: 'Speak with King Aldric at Northern Ruined Throne',
        labelZh: '前往【北境殘破王座】與阿爾德里克王對話',
      },
      {
        key: 'ch1_1_feathers',
        zone: 'ashwood',
        kind: 'kill',
        targetEnemyKinds: ['slime', 'boar'],
        required: 5,
        label: 'Hunt 5 Slimes or Boars in Ashwood',
        labelZh: '於灰木原野討伐 5 隻史萊姆／野豬',
      },
    ],
    rewardXp: 150,
    rewardGold: 130,
    rewardPotions: 1,
  },
  {
    id: 'ch1_2',
    chapter: 1,
    stepIndex: 2,
    homeZone: 'ashwood',
    title: 'Ch.1-2: Defend Sakura Outpost with Sir Vane',
    titleZh: '第一章 (2/4)：馳援落櫻【櫻岸哨所】・並肩擊退兩波突襲！',
    storyText: 'Cross Eastern Border Gate into Map 2, speak with Sir Vane at Sakura Outpost, and fight off the 2-wave feathered ambush to earn the Right Medallion!',
    storyTextZh: '經【東境石門】跨入【地圖 ② 落櫻古林】西側【櫻岸哨所】搵斷羽騎士・維恩對話！觸發 2 波突襲圍攻戰，與維恩並肩斬殺突襲隊長奪取【右半破印符節】！',
    milestoneBannerZh: '⚔ 哨所解圍成功！獲得【右半破印符節】！',
    milestoneBannerSubZh: '維恩親手交付符節！折返地圖 ①【灰木營地】鍛造砧合拼左右符節！',
    objectives: [
      {
        key: 'ch1_2_vane',
        zone: 'map_blossom',
        kind: 'interact_npc',
        targetNpcKind: 'vane',
        required: 1,
        label: 'Speak with Sir Vane at Sakura Outpost (Map 2)',
        labelZh: '前往落櫻【櫻岸哨所】與維恩對話',
      },
      {
        key: 'ch1_2_ambush',
        zone: 'map_blossom',
        kind: 'story_trial',
        trialId: 'ch1_ambush',
        required: 1,
        label: 'Repel the 2-Wave Ambush at Sakura Outpost',
        labelZh: '擊退【櫻岸哨所】2 波突襲敵軍',
      },
    ],
    rewardXp: 280,
    rewardGold: 220,
    rewardPotions: 2,
  },
  {
    id: 'ch1_3',
    chapter: 1,
    stepIndex: 3,
    homeZone: 'ashwood',
    title: 'Ch.1-3: Unite the Medallion & Slay the Gatekeeper',
    titleZh: '第一章 (3/4)：折返合拼符節・斬殺守門惡兆菁英',
    storyText: 'Return to Map 1 Ashwood Camp! Unite both Medallion halves at the Camp Forge and slay 1 Whirlwind Marauder blocking the northern Nest.',
    storyTextZh: '返回【地圖 ① 灰木營地】鍛造砧合拼左右半符節，並於野外斬殺 1 隻旋風掠奪者菁英，徹底解除正北【巨雞巢穴門】封印！',
    milestoneBannerZh: '⚔ 北境【巨雞巢穴門】霧門解封！',
    milestoneBannerSubZh: '向正北穿過【巨雞巢穴門】挑戰半神【接羽君王・巨雞王】，奪取第一枚王權聖紋！',
    objectives: [
      {
        key: 'ch1_3_forge',
        zone: 'ashwood',
        kind: 'interact_forge',
        required: 1,
        label: 'Unite Medallion at Ashwood Camp Forge',
        labelZh: '於【灰木營地】鍛造砧合拼符節',
      },
      {
        key: 'ch1_3_elite',
        zone: 'ashwood',
        kind: 'kill',
        targetEnemyKinds: ['whirlwind_elite'],
        required: 1,
        label: 'Slay 1 Whirlwind Elite in Ashwood',
        labelZh: '於灰木原野擊敗 1 隻旋風菁英',
      },
    ],
    rewardXp: 360,
    rewardGold: 260,
    rewardPotions: 2,
  },
  {
    id: 'ch1_4',
    chapter: 1,
    stepIndex: 4,
    homeZone: 'ashwood',
    title: 'Ch.1-4: Demigod #1 — Grafted Rooster Lord',
    titleZh: '第一章 (4/4)：討伐半神 ①・接羽君王巨雞王',
    storyText: 'Pass through the northern fog gate in Map 1 and slay Demigod #1: Grafted Rooster Lord to claim the Crest of Grafted Feathers!',
    storyTextZh: '北上穿過巨雞巢穴霧門，討伐貪婪接羽嘅半神【接羽君王・巨雞王】，奪取第一枚王權聖紋【接羽聖紋】！',
    objectives: [
      {
        key: 'ch1_4_boss',
        zone: 'great_nest',
        kind: 'defeat_boss',
        targetBossId: 'chicken_king',
        required: 1,
        label: 'Slay Demigod #1: Grafted Rooster Lord',
        labelZh: '討伐半神 ①：接羽君王・巨雞王',
      },
    ],
    rewardXp: 500,
    rewardGold: 400,
  },

  // ==================== CHAPTER 2: MAP 2 (SEERESS LUNA -> GLINTSTONE KEY -> MOONLIT ELDER TREE) ====================
  {
    id: 'ch2_1',
    chapter: 2,
    stepIndex: 1,
    homeZone: 'map_blossom',
    title: 'Ch.2-1: Seek Seeress Luna & Cleanse the Springs',
    titleZh: '第二章 (1/4)：拜訪盲眼星見女・露娜並淨化靈泉',
    storyText: 'Travel deep into Map 2 (Blossom Highlands) to speak with Seeress Luna AND purify 4 corrupted Water Spirits!',
    storyTextZh: '踏入【地圖 ② 落櫻古林】中央【月影占星台】尋訪【盲眼星見女・露娜】，同時討伐 4 隻漩渦水靈淨化靈泉。',
    objectives: [
      {
        key: 'ch2_1_luna',
        zone: 'map_blossom',
        kind: 'interact_npc',
        targetNpcKind: 'luna',
        required: 1,
        label: 'Speak with Seeress Luna at Moonlit Observatory',
        labelZh: '前往落櫻【月影占星台】與露娜對話',
      },
      {
        key: 'ch2_1_spirits',
        zone: 'map_blossom',
        kind: 'kill',
        targetEnemyKinds: ['water_spirit'],
        required: 4,
        label: 'Purify Water Spirits in Blossom Highlands',
        labelZh: '於落櫻古林淨化 4 隻漩渦水靈',
      },
    ],
    rewardXp: 440,
    rewardGold: 290,
    rewardPotions: 1,
  },
  {
    id: 'ch2_2',
    chapter: 2,
    stepIndex: 2,
    homeZone: 'map_blossom',
    title: 'Ch.2-2: Solve the Moon-Sakura-Star Obelisk Puzzle',
    titleZh: '第二章 (2/4)：星象機關解密・依序點亮【月 ➜ 櫻 ➜ 星】三石碑！',
    storyText: 'Awaken the 3 Ancient Runic Obelisks around Moonlit Observatory in Seeress Luna\'s sacred order: 1. Moon -> 2. Sakura -> 3. Star!',
    storyTextZh: '依照露娜傳授嘅星象口訣，喺【月影占星台】周圍按順序觸碰三座古代石碑：【① 🌙 月之石碑 ➜ ② 🌸 櫻之石碑 ➜ ③ ⭐ 星之石碑】破解結界！',
    milestoneBannerZh: '🔮 三碑共鳴！古櫻結界裂開！',
    milestoneBannerSubZh: '斬殺 1 隻落櫻旋風菁英並返【櫻岸哨所】鍛造砧，徹底解封北境【古櫻聖殿門】！',
    objectives: [
      {
        key: 'ch2_2_runes',
        zone: 'map_blossom',
        kind: 'story_trial',
        trialId: 'ch2_runes',
        required: 1,
        label: 'Awaken 3 Obelisks in order: Moon -> Sakura -> Star',
        labelZh: '依序點亮【月 ➜ 櫻 ➜ 星】三座符文石碑',
      },
    ],
    rewardXp: 520,
    rewardGold: 360,
    rewardPotions: 2,
  },
  {
    id: 'ch2_3',
    chapter: 2,
    stepIndex: 3,
    homeZone: 'map_blossom',
    title: 'Ch.2-3: Slay the Blossom Warden & Unseal the Sanctum',
    titleZh: '第二章 (3/4)：斬殺落櫻守門菁英・於哨所解封古櫻聖殿',
    storyText: 'Defeat 1 Whirlwind Elite patrolling Blossom Highlands, then interact with the Sakura Outpost Forge to unlock the Elder Sanctum!',
    storyTextZh: '擊敗 1 隻遊蕩落櫻古林嘅旋風菁英，再返西側【櫻岸哨所】鍛造砧鑄造解封鑰匙，打開正北【古櫻聖殿門】！',
    milestoneBannerZh: '🌸 北境【古櫻聖殿門】霧門開啟！',
    milestoneBannerSubZh: '北上討伐【滿櫻古神・古樹王】集齊 2 枚王權聖紋，即可解鎖高階組隊副本！',
    objectives: [
      {
        key: 'ch2_3_elite',
        zone: 'map_blossom',
        kind: 'kill',
        targetEnemyKinds: ['whirlwind_elite'],
        required: 1,
        label: 'Slay 1 Whirlwind Elite in Blossom Highlands',
        labelZh: '於落櫻古林擊敗 1 隻旋風菁英',
      },
      {
        key: 'ch2_3_forge',
        zone: 'map_blossom',
        kind: 'interact_forge',
        required: 1,
        label: 'Unseal Sanctum at Sakura Outpost Forge',
        labelZh: '返落櫻【櫻岸哨所】鍛造砧解封聖殿',
      },
    ],
    rewardXp: 640,
    rewardGold: 440,
    rewardPotions: 2,
  },
  {
    id: 'ch2_4',
    chapter: 2,
    stepIndex: 4,
    homeZone: 'map_blossom',
    title: 'Ch.2-4: Demigod #2 — Moonlit Elder Tree (Unlocks Co-op!)',
    titleZh: '第二章 (4/4)：討伐半神 ②・滿櫻古神（集齊 2 聖紋開組隊副本！）',
    storyText: 'Defeat Demigod #2: Moonlit Elder Tree to claim the Crest of Moonlit Blossom & earn High-Tier Co-op Raid access!',
    storyTextZh: '北上討伐【滿櫻古神・古樹王】奪取第二枚王權聖紋【櫻月聖紋】！集齊兩枚聖紋正式解鎖「高階組隊遠征副本」！',
    objectives: [
      {
        key: 'ch2_4_boss',
        zone: 'elder_forest',
        kind: 'defeat_boss',
        targetBossId: 'tree_king',
        required: 1,
        label: 'Slay Demigod #2: Moonlit Elder Tree',
        labelZh: '討伐半神 ②：滿櫻古神・古樹王',
      },
    ],
    rewardXp: 900,
    rewardGold: 650,
  },

  // ==================== CHAPTER 3: MAP 3 (VETERAN BAL -> BEETLE FESTIVAL -> GENERAL GOLIATHORN) ====================
  {
    id: 'ch3_1',
    chapter: 3,
    stepIndex: 1,
    homeZone: 'map_sunscar',
    title: 'Ch.3-1: Meet Iron Veteran Bal & Claim Festival Banners',
    titleZh: '第三章 (1/4)：拜見鑄鐵老兵・巴爾並奪取祭典戰旗',
    storyText: 'Speak with Iron Veteran Bal (General Goliathorn\'s former lieutenant) in Map 3, and slay 3 Earth Golem Elites to reclaim the Festival Banners!',
    storyTextZh: '前往【地圖 ③ 荒沙遺跡】西側【斷鐵營地】拜見【鑄鐵老兵・鐵砧巴爾】，並擊敗 3 隻聖甲蟲巨像奪回祭典戰旗。',
    objectives: [
      {
        key: 'ch3_1_bal',
        zone: 'map_sunscar',
        kind: 'interact_npc',
        targetNpcKind: 'bal',
        required: 1,
        label: 'Speak with Iron Veteran Bal at Ironclad Outpost',
        labelZh: '前往荒沙【斷鐵營地】與老兵巴爾對話',
      },
      {
        key: 'ch3_1_golems',
        zone: 'map_sunscar',
        kind: 'kill',
        targetEnemyKinds: ['earth_golem_elite'],
        required: 3,
        label: 'Defeat Earth Golems in Sunscar Ruins',
        labelZh: '於荒沙遺跡擊敗 3 隻聖甲蟲巨像',
      },
    ],
    rewardXp: 850,
    rewardGold: 540,
    rewardPotions: 2,
  },
  {
    id: 'ch3_2',
    chapter: 3,
    stepIndex: 2,
    homeZone: 'map_sunscar',
    title: 'Ch.3-2: Hold the Sandstorm Ritual Altar (Survival Trial)',
    titleZh: '第三章 (2/4)：守環祭典試煉・死守【沙暴古祭壇】點燃戰鼓！',
    storyText: 'Step into the Sandstorm Altar at Map 3 center to ignite the 18-second Ritual Circle! Stay inside and survive the desert assault until 100%!',
    storyTextZh: '前往地圖 ③ 中央【沙暴古祭壇】踏入法陣開啟 18 秒守環試煉！留喺發光黃金法陣內抵禦沙暴敵軍衝鋒直到充能 100%！',
    milestoneBannerZh: '🔥 沙暴祭壇戰火衝天！',
    milestoneBannerSubZh: '返回【斷鐵營地】鍛造砧敲響最後戰鼓，開啟北境【大地神殿門】！',
    objectives: [
      {
        key: 'ch3_2_altar',
        zone: 'map_sunscar',
        kind: 'story_trial',
        trialId: 'ch3_altar',
        required: 1,
        label: 'Hold the Ritual Circle at Sandstorm Altar (100%)',
        labelZh: '守住【沙暴古祭壇】黃金法陣直到 100%',
      },
    ],
    rewardXp: 1050,
    rewardGold: 680,
    rewardPotions: 2,
  },
  {
    id: 'ch3_3',
    chapter: 3,
    stepIndex: 3,
    homeZone: 'map_sunscar',
    title: 'Ch.3-3: Sound the Festival Drum at Ironclad Outpost',
    titleZh: '第三章 (3/4)：返營敲響甲蟲祭典戰鼓・開啟大地神殿門',
    storyText: 'Return to Ironclad Outpost Forge in Map 3 to sound the War Drum and unseal the Earth Temple!',
    storyTextZh: '返回地圖 ③ 西側【斷鐵營地】鍛造砧敲響「甲蟲祭典」戰鼓，徹底開啟北境【大地神殿門】！',
    milestoneBannerZh: '🥁 北境【大地神殿門】甲蟲祭典揭幕！',
    milestoneBannerSubZh: '向正北進入【大地神殿門】迎戰【碎地將軍・巨角甲蟲王】，奪取第三枚王權聖紋！',
    objectives: [
      {
        key: 'ch3_3_forge',
        zone: 'map_sunscar',
        kind: 'interact_forge',
        required: 1,
        label: 'Sound Festival Drum at Ironclad Outpost Forge',
        labelZh: '返荒沙【斷鐵營地】鍛造砧敲響祭典戰鼓',
      },
    ],
    rewardXp: 1150,
    rewardGold: 780,
    rewardPotions: 2,
  },
  {
    id: 'ch3_4',
    chapter: 3,
    stepIndex: 4,
    homeZone: 'map_sunscar',
    title: 'Ch.3-4: Demigod #3 — General Goliathorn',
    titleZh: '第三章 (4/4)：討伐半神 ③・碎地將軍巨角甲蟲王',
    storyText: 'Enter the Earth Temple and triumph against General Goliathorn to claim the Crest of Shattered Earth!',
    storyTextZh: '北上進入大地神殿！引誘【碎地將軍・巨角甲蟲王】撞向砂岩巨柱破甲暈眩，奪取第三枚王權聖紋【碎地聖紋】！',
    objectives: [
      {
        key: 'ch3_4_boss',
        zone: 'temple_earth',
        kind: 'defeat_boss',
        targetBossId: 'beetle_king',
        required: 1,
        label: 'Slay Demigod #3: General Goliathorn',
        labelZh: '討伐半神 ③：碎地將軍・巨角甲蟲王',
      },
    ],
    rewardXp: 1450,
    rewardGold: 980,
  },

  // ==================== CHAPTER 4: MAP 4 (KINDLING PRINCESS ELIA -> BURN THE THORNS -> CERBERUS) ====================
  {
    id: 'ch4_1',
    chapter: 4,
    stepIndex: 1,
    homeZone: 'map_caldera',
    title: 'Ch.4-1: Meet Kindling Princess Elia & Quell the Imps',
    titleZh: '第四章 (1/4)：焦土再會「薪火公主・艾莉婭」並熄滅炎魔陣',
    storyText: 'Find Kindling Princess Elia at Obsidian Bastion (Map 4 West) and defeat 5 Fire Imps across the Magma Rift.',
    storyTextZh: '前往【地圖 ④ 焦土煉獄】西側【黑曜堡壘】與【薪火公主・艾莉婭】對話，並於【熔岩裂谷】周邊擊敗 5 隻吐息炎魔瓦解外圍火陣。',
    objectives: [
      {
        key: 'ch4_1_princess',
        zone: 'map_caldera',
        kind: 'interact_npc',
        targetNpcKind: 'princess',
        required: 1,
        label: 'Speak with Princess Elia at Obsidian Bastion',
        labelZh: '前往焦土【黑曜堡壘】與艾莉婭公主對話',
      },
      {
        key: 'ch4_1_imps',
        zone: 'map_caldera',
        kind: 'kill',
        targetEnemyKinds: ['fire_imp'],
        required: 5,
        label: 'Slay Fire Imps in Ashen Caldera',
        labelZh: '於焦土【熔岩裂谷】周邊擊敗 5 隻炎魔',
      },
    ],
    rewardXp: 1380,
    rewardGold: 900,
    rewardPotions: 2,
  },
  {
    id: 'ch4_2',
    chapter: 4,
    stepIndex: 2,
    homeZone: 'map_caldera',
    title: 'Ch.4-2: Timed Torch Relay — Ignite 3 Sacred Braziers!',
    titleZh: '第四章 (2/4)：限時聖火接力・一口氣點燃焦土 3 座聖火盆！',
    storyText: 'Ignite all 3 Sacred Braziers across Map 4 (Pale Ash Cliffs -> Magma Rift -> Sulfur Flats) before the flame timer runs out! Each brazier extends the timer by +18s!',
    storyTextZh: '手執艾莉婭公主嘅王室火炬！喺限時內一口氣點燃焦土三大地貌嘅 3 座聖火盆（北崖【蒼白劍塚】・中央【熔岩裂谷】・南方【硫磺晶谷】），每點燃一座即補充 +18 秒時間並震退炎魔！',
    milestoneBannerZh: '🔥 巨人神炎點燃！拒絕之刺化為灰燼！',
    milestoneBannerSubZh: '返回【地圖 ④ 黑曜堡壘】鍛造砧鑄造「終焉聖印」，準備東行踏入【火焰神殿門】！',
    objectives: [
      {
        key: 'ch4_2_braziers',
        zone: 'map_caldera',
        kind: 'story_trial',
        trialId: 'ch4_braziers',
        required: 1,
        label: 'Ignite all 3 Sacred Braziers in Map 4 before time runs out',
        labelZh: '限時點燃焦土 3 座聖火盆（北崖・裂谷・硫磺）',
      },
    ],
    rewardXp: 1650,
    rewardGold: 1150,
    rewardPotions: 3,
  },
  {
    id: 'ch4_3',
    chapter: 4,
    stepIndex: 3,
    homeZone: 'map_caldera',
    title: 'Ch.4-3: Unleash Destined Death & Slay the Vanguard',
    titleZh: '第四章 (3/4)：鍛造終焉聖印・斬殺煉獄衛士',
    storyText: 'Return to Map 4 Obsidian Bastion! Forge the Seal of Terminus and defeat 2 Caldera Elites to open the final throne.',
    storyTextZh: '返回【地圖 ④ 黑曜堡壘】鍛造砧鑄造「終焉聖印」，並於【熔岩裂谷】周邊斬殺 2 隻焦土菁英，開啟正東【火焰神殿門】！',
    milestoneBannerZh: '👑 東境【火焰神殿門】最終王座大開！',
    milestoneBannerSubZh: '向正東穿過【火焰神殿門】，直面【魂冠三首神獸・三頭地獄犬】！',
    objectives: [
      {
        key: 'ch4_3_forge',
        zone: 'map_caldera',
        kind: 'interact_forge',
        required: 1,
        label: 'Forge Seal of Terminus at Obsidian Bastion',
        labelZh: '於焦土【黑曜堡壘】鍛造砧鑄造終焉聖印',
      },
      {
        key: 'ch4_3_elites',
        zone: 'map_caldera',
        kind: 'kill',
        targetEnemyKinds: ['whirlwind_elite', 'earth_golem_elite'],
        required: 2,
        label: 'Slay 2 Caldera Elites in Map 4',
        labelZh: '於焦土原野擊敗 2 隻煉獄菁英',
      },
    ],
    rewardXp: 1900,
    rewardGold: 1350,
    rewardPotions: 3,
  },
  {
    id: 'ch4_4',
    chapter: 4,
    stepIndex: 4,
    homeZone: 'map_caldera',
    title: 'Ch.4-4: Final God — Cerberus, Beast of the Soulcrown',
    titleZh: '第四章 (4/4)：弑神決戰・魂冠三首神獸三頭地獄犬',
    storyText: 'Confront Cerberus, Beast of the Soulcrown, claim the Crest of Terminus, and decide the fate of the Eternal Soulcrown!',
    storyTextZh: '東行踏入火焰神殿最終王座，討伐【魂冠三首神獸・三頭地獄犬】，奪取【終焉聖紋】並迎來屬於你嘅結局！',
    objectives: [
      {
        key: 'ch4_4_boss',
        zone: 'temple_fire',
        kind: 'defeat_boss',
        targetBossId: 'cerberus',
        required: 1,
        label: 'Slay Cerberus, Beast of the Soulcrown',
        labelZh: '弑神決戰：魂冠三首神獸・三頭地獄犬',
      },
    ],
    rewardXp: 2600,
    rewardGold: 2000,
  },
];

export function createInitialStoryProgress(): StoryProgress {
  return {
    completedStages: [],
    counts: {},
    collectedNodeIds: [],
    metNpcs: [],
    activeSideQuests: [],
    completedSideQuests: [],
    sideCounts: {},
    collectedSideNodeIds: [],
    activeCampQuests: [],
    completedCampQuests: [],
    campQuestStage: {},
    campQuestCounts: {},
    trackedSideQuestId: null,
    flags: {},
  };
}

export function ensureStoryProgress(save: PlayerSaveData): StoryProgress {
  if (!save.storyProgress) {
    save.storyProgress = createInitialStoryProgress();
  }
  const sp = save.storyProgress;
  if (!sp.metNpcs) sp.metNpcs = [];
  if (!sp.activeSideQuests) sp.activeSideQuests = [];
  if (!sp.completedSideQuests) sp.completedSideQuests = [];
  if (!sp.sideCounts) sp.sideCounts = {};
  if (!sp.collectedSideNodeIds) sp.collectedSideNodeIds = [];
  if (!sp.activeCampQuests) sp.activeCampQuests = [];
  if (!sp.completedCampQuests) sp.completedCampQuests = [];
  if (!sp.campQuestStage) sp.campQuestStage = {};
  if (!sp.campQuestCounts) sp.campQuestCounts = {};
  if (sp.trackedSideQuestId === undefined) sp.trackedSideQuestId = null;
  if (!sp.flags) sp.flags = {};

  const markChapterDone = (ch: 1 | 2 | 3 | 4) => {
    for (const st of STORY_STAGES) {
      if (st.chapter === ch && !sp.completedStages.includes(st.id)) {
        sp.completedStages.push(st.id);
      }
    }
  };
  if (save.defeatedBosses.includes('chicken_king')) markChapterDone(1);
  if (save.defeatedBosses.includes('tree_king')) {
    markChapterDone(1);
    markChapterDone(2);
  }
  if (save.defeatedBosses.includes('beetle_king')) {
    markChapterDone(1);
    markChapterDone(2);
    markChapterDone(3);
  }
  if (save.defeatedBosses.includes('cerberus')) {
    markChapterDone(1);
    markChapterDone(2);
    markChapterDone(3);
    markChapterDone(4);
  }
  if (!save.activeCrest) {
    const unlocked = getUnlockedCrests(save);
    if (unlocked.length > 0) save.activeCrest = unlocked[unlocked.length - 1].id;
  }
  return sp;
}

export function unlockBossChapterInStory(save: PlayerSaveData, chapter: 1 | 2 | 3 | 4): void {
  const sp = ensureStoryProgress(save);
  for (const st of STORY_STAGES) {
    if (st.chapter < chapter || (st.chapter === chapter && st.stepIndex < 4)) {
      if (!sp.completedStages.includes(st.id)) sp.completedStages.push(st.id);
    }
  }
}

export function getCurrentStoryStage(save: PlayerSaveData): StoryStageDef | null {
  const sp = ensureStoryProgress(save);
  for (const st of STORY_STAGES) {
    if (!sp.completedStages.includes(st.id)) return st;
  }
  return null;
}

export function getCompletedMainChaptersCount(save: PlayerSaveData): number {
  const sp = ensureStoryProgress(save);
  let count = 0;
  if (sp.completedStages.includes('ch1_4') || save.defeatedBosses.includes('chicken_king')) count += 1;
  if (sp.completedStages.includes('ch2_4') || save.defeatedBosses.includes('tree_king')) count += 1;
  if (sp.completedStages.includes('ch3_4') || save.defeatedBosses.includes('beetle_king')) count += 1;
  if (sp.completedStages.includes('ch4_4') || save.defeatedBosses.includes('cerberus')) count += 1;
  return count;
}

export function isCoopRaidUnlocked(save: PlayerSaveData): boolean {
  return getCompletedMainChaptersCount(save) >= 2;
}

export function getCoopLockReason(save: PlayerSaveData, lang: 'zh' | 'en'): string | null {
  const done = getCompletedMainChaptersCount(save);
  if (done >= 2) return null;
  return lang === 'zh'
    ? `🔒 高階組隊副本未解鎖！需先集齊 2 枚「王權聖紋」（目前 ${done}/2：討伐巨雞王＋古樹王）`
    : `🔒 High-Tier Co-op Locked! Claim 2 Sovereign Crests first (${done}/2)`;
}

export function isRegionBorderUnlocked(
  targetZone: ZoneId,
  defeatedBosses: string[],
  storyProgress?: StoryProgress
): boolean {
  const done = storyProgress?.completedStages ?? [];
  if (targetZone === 'map_blossom') {
    return defeatedBosses.includes('chicken_king') || done.includes('ch1_1');
  }
  if (targetZone === 'map_sunscar') {
    return defeatedBosses.includes('tree_king') || done.includes('ch2_2');
  }
  if (targetZone === 'map_caldera') {
    return defeatedBosses.includes('beetle_king') || done.includes('ch3_2');
  }
  return true;
}

export function getStoryBossLockReason(
  targetZone: ZoneId,
  defeatedBosses: string[],
  lang: 'zh' | 'en',
  storyProgress?: StoryProgress
): string | null {
  if (!storyProgress) return null;
  const done = storyProgress.completedStages;
  if (targetZone === 'great_nest' && !defeatedBosses.includes('chicken_king') && !done.includes('ch1_3')) {
    return lang === 'zh'
      ? '🔒 巢穴霧門封印中！請先完成第一章前 3 關主線（拜見衰王➜尋維恩➜合拼符節）'
      : '🔒 Fog Gate Sealed! Complete Chapter 1 Stages 1–3 first!';
  }
  if (targetZone === 'elder_forest' && !defeatedBosses.includes('tree_king') && !done.includes('ch2_3')) {
    return lang === 'zh'
      ? '🔒 古櫻聖殿封印中！請先完成第二章前 3 關主線（訪露娜➜尋輝石鑰匙➜解封）'
      : '🔒 Sanctum Sealed! Complete Chapter 2 Stages 1–3 first!';
  }
  if (targetZone === 'temple_earth' && !defeatedBosses.includes('beetle_king') && !done.includes('ch3_3')) {
    return lang === 'zh'
      ? '🔒 神殿祭典未開！請先完成第三章前 3 關主線（見巴爾➜集雙界聖物➜敲響戰鼓）'
      : '🔒 Festival Sealed! Complete Chapter 3 Stages 1–3 first!';
  }
  if (targetZone === 'temple_fire' && !defeatedBosses.includes('cerberus') && !done.includes('ch4_3')) {
    return lang === 'zh'
      ? '🔒 拒絕之刺封路！請先完成第四章前 3 關主線（見公主➜集三界聖火➜鑄終焉印）'
      : '🔒 Impenetrable Thorns! Complete Chapter 4 Stages 1–3 first!';
  }
  return null;
}

/** Returns ALL uncollected Story AND Active Side-Quest Gathering Nodes visible on the given zone! */
export function getActiveStoryNodesForZone(save: PlayerSaveData, zone: ZoneId): StoryNodeDef[] {
  const sp = ensureStoryProgress(save);
  const out: StoryNodeDef[] = [];
  const stage = getCurrentStoryStage(save);
  if (stage) {
    for (const obj of stage.objectives) {
      if (obj.kind !== 'gather' || !obj.nodeIds || obj.zone !== zone) continue;
      for (const nid of obj.nodeIds) {
        if (sp.collectedNodeIds.includes(nid)) continue;
        const def = STORY_NODES[nid];
        if (def && def.zone === zone) out.push(def);
      }
    }
  }
  for (const sqId of sp.activeSideQuests ?? []) {
    if (sp.completedSideQuests?.includes(sqId)) continue;
    const sq = SIDE_QUESTS[sqId];
    if (!sq) continue;
    for (const obj of sq.objectives) {
      if (obj.kind !== 'gather' || !obj.nodeIds) continue;
      for (const nid of obj.nodeIds) {
        if (sp.collectedSideNodeIds?.includes(nid)) continue;
        const def = STORY_NODES[nid];
        if (def && def.zone === zone) out.push(def);
      }
    }
  }
  // Multi-stage Camp Side Quest gather nodes (ONLY visible for the current active stage AFTER manually accepted!)
  for (const cqId of sp.activeCampQuests ?? []) {
    if (sp.completedCampQuests?.includes(cqId)) continue;
    const curInfo = getActiveCampStage(save, cqId);
    if (!curInfo) continue;
    const obj = curInfo.stage.objective;
    if (obj.kind !== 'gather' || !obj.nodeIds || obj.zone !== zone) continue;
    for (const nid of obj.nodeIds) {
      if (sp.collectedSideNodeIds?.includes(nid)) continue;
      const def = STORY_NODES[nid];
      if (def && def.zone === zone) out.push(def);
    }
  }
  return out;
}

export function getObjectiveProgress(save: PlayerSaveData, obj: StoryObjectiveDef): number {
  const sp = ensureStoryProgress(save);
  if (obj.kind === 'defeat_boss' && obj.targetBossId) {
    return save.defeatedBosses.includes(obj.targetBossId) ? 1 : 0;
  }
  return Math.min(obj.required, sp.counts[obj.key] ?? 0);
}

export function getSideQuestProgress(save: PlayerSaveData, sq: SideQuestDef): { current: number; required: number; readyToTurnIn: boolean } {
  const sp = ensureStoryProgress(save);
  const obj = sq.objectives[0];
  const cur = Math.min(obj.required, sp.sideCounts?.[obj.key] ?? 0);
  return { current: cur, required: obj.required, readyToTurnIn: cur >= obj.required };
}
