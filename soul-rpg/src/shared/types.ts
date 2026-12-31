export type ZoneId =
  | 'ashwood'
  | 'map_blossom'
  | 'map_sunscar'
  | 'map_mist_dunes'
  | 'map_caldera'
  | 'great_nest'
  | 'elder_forest'
  | 'temple_earth'
  | 'temple_water'
  | 'temple_fire'
  | 'evergaol_frost'
  | 'catacomb_crypt'
  | 'evergaol_blood'
  | 'ruins_griffin'
  | 'shrine_fox'
  | 'pyramid_pharaoh'
  | 'sanctum_necro'
  | 'sanctum_mimic'
  | 'dragon_sanctum'
  | 'dragon_throne';

export type BossId =
  | 'chicken_king'
  | 'tree_king'
  | 'beetle_king'
  | 'sea_serpent'
  | 'cerberus'
  | 'frost_knight'
  | 'crypt_warden'
  | 'blood_lord'
  | 'storm_griffin'
  | 'moon_fox'
  | 'sun_pharaoh'
  | 'dragon_king'
  | 'necro_knight'
  | 'mimic_boss';

export type SpiritAshId =
  | 'ash_wolves'
  | 'ash_jellyfish'
  | 'ash_militia'
  | 'ash_bear'
  | 'ash_storm_eagle'
  | 'ash_archer_maiden'
  | 'ash_hawk'
  | 'ash_knight'
  | 'ash_fox_spirit'
  | 'ash_healer_maiden'
  | 'ash_lion'
  | 'ash_sun_golem'
  | 'ash_black_knife'
  | 'ash_mist_scorpion'
  | 'ash_mist_anubis'
  | 'ash_necro_knight'
  | 'ash_mimic'
  | 'ash_void_drake';

export type PhysickTearId = 'tear_crimson' | 'tear_green' | 'tear_bubble' | 'tear_flame';

export type AshOfWarId =
  | 'aow_default'
  | 'aow_bloodhound'
  | 'aow_moonveil'
  | 'aow_lionclaw'
  | 'aow_froststomp'
  | 'aow_bloodslash';

export type CrestId = 'crest_feather' | 'crest_blossom' | 'crest_earth' | 'crest_end';

export type EndingId = 'age_of_ash' | 'age_of_order' | 'age_of_stars';

export type SideQuestId = 'sq_vane_oath' | 'sq_luna_needle' | 'sq_bal_sword';

export type CampSideQuestId =
  | 'bramble_caravan'
  | 'bramble_crown_crest'
  | 'bramble_moon_lantern'
  | 'bramble_princess_wreath'
  | 'bramble_sentinel_hunt';

export type AnySideQuestId = SideQuestId | CampSideQuestId;

export type NpcKind =
  | 'bramble'
  | 'king'
  | 'princess'
  | 'vane'
  | 'luna'
  | 'bal'
  | 'bounty_board'
  | 'forge_anvil'
  | 'desert_tent_woman'
  | 'auction_house'
  | 'saintess'
  | 'blood_cult';

export type HeroClassId = 'knight' | 'mage' | 'archer' | 'berserker' | 'priest' | 'assassin';

export type WeaponId = 'sword' | 'fire_staff' | 'bow' | 'axe' | 'holy_scepter' | 'daggers' | 'egg_bazooka';

export type EquipSlot = 'weapon' | 'helmet' | 'armor' | 'belt' | 'relic';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type TalentTabId = 'hero' | 'sword' | 'fire_staff' | 'bow' | 'axe' | 'holy_scepter' | 'daggers';

export type ControlMode = 'hybrid_dual' | 'punicon_single';

export type Handedness = 'right_attack' | 'left_attack';

export type ScreenOrientationMode = 'portrait' | 'landscape';

export type DifficultyMode = 'classic' | 'balanced';

export type Language = 'zh' | 'en';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ItemStats {
  attack?: number;
  maxHp?: number;
  armor?: number;
  critChance?: number;
  moveSpeed?: number;
  lifesteal?: number;
  fireDamage?: number;
  bowDamage?: number;
}

export interface GearItem {
  id: string;
  uid: string;
  name: string;
  nameZh: string;
  slot: EquipSlot;
  weaponType?: WeaponId;
  classReq?: HeroClassId;
  rarity: Rarity;
  levelReq: number;
  upgradeLevel: number;
  appearanceTier?: 1 | 2 | 3;
  sourceZh?: string;
  sourceEn?: string;
  description: string;
  descriptionZh: string;
  stats: ItemStats;
}

export interface TalentNodeDef {
  id: string;
  tab: TalentTabId;
  tier: 1 | 2 | 3 | 4;
  col: number; // 0..4 grid column
  maxRank: number;
  parents: string[];
  icon: string;
  name: string;
  nameZh: string;
  summary: string;
  summaryZh: string;
  perRankValue: number;
  effectKey:
    | 'maxHp'
    | 'goldFind'
    | 'armor'
    | 'moveSpeed'
    | 'critChance'
    | 'blastDamage'
    | 'potionPower'
    | 'maxStamina'
    | 'dodgeIframes'
    | 'lifesteal'
    | 'thornsArmor'
    | 'attackSpeed'
    | 'swordDamage'
    | 'swordArc'
    | 'swordBleed'
    | 'swordWhirlwind'
    | 'staffDamage'
    | 'staffBurn'
    | 'staffSplash'
    | 'staffMeteor'
    | 'bowDamage'
    | 'bowPierce'
    | 'bowCrit'
    | 'bowVolley'
    | 'axeDamage'
    | 'axeArmorBreak'
    | 'axeBloodlust'
    | 'axeEarthshatter'
    | 'scepterDamage'
    | 'scepterHeal'
    | 'scepterSmite'
    | 'scepterSanctuary'
    | 'daggerDamage'
    | 'daggerEvasion'
    | 'daggerBleed'
    | 'daggerShadowstep';
}

export interface ComputedStats {
  maxHp: number;
  maxStamina: number;
  attack: number;
  armor: number;
  moveSpeed: number;
  critChance: number;
  critDamageMult: number;
  attackSpeed: number;
  lifesteal: number;
  potionPower: number;
  goldFind: number;
  dodgeIframes: number;
  blastDamage: number;
  swordMult: number;
  swordArcBonus: number;
  staffMult: number;
  staffBurnDps: number;
  bowMult: number;
  bowPierce: number;
  axeMult: number;
  axeArmorBreak: number;
  scepterMult: number;
  scepterHealBonus: number;
  daggerMult: number;
  daggerEvasionBonus: number;
  appearanceTier: 1 | 2 | 3;
  weaponTier: 1 | 2 | 3;
}

export interface LootDrop {
  id: string;
  x: number;
  y: number;
  kind: 'gear' | 'gold' | 'potion' | 'chicken_leg' | 'ash';
  amount?: number;
  item?: GearItem;
  ashId?: SpiritAshId;
  rarity: Rarity;
  age: number;
  bobPhase: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  age: number;
  maxAge: number;
  vy: number;
}

export interface SpeechBubble {
  x: number;
  y: number;
  text: string;
  age: number;
  maxAge: number;
}

export interface WorldEvent {
  id: string;
  kind: 'merchant_ambush' | 'cursed_chest';
  x: number;
  y: number;
  title: string;
  titleZh: string;
  state: 'active' | 'rescued' | 'expired';
  timeRemaining: number;
  celebrateTimer: number;
  attackerIds: string[];
  speech?: string;
  rewardText?: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z?: number;
  vz?: number;
  size: number;
  color: string;
  alpha: number;
  age: number;
  maxAge: number;
  gravity?: number;
  glow?: boolean;
}

export interface Projectile {
  id: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  glowColor?: string;
  kind:
    | 'fireball'
    | 'arrow'
    | 'sword_wave'
    | 'axe_wave'
    | 'egg_rocket'
    | 'egg_shrapnel'
    | 'chicken_feather'
    | 'chicken_egg'
    | 'golden_orb'
    | 'water_bolt'
    | 'hell_fireball'
    | 'gold_coin_rain'
    | 'lightning_spear'
    | 'ahri_orb'
    | 'ahri_charm'
    | 'death_wave'
    | 'holy_orb';
  age: number;
  maxAge: number;
  pierceLeft: number;
  hitIds: Set<string>;
  homing?: boolean;
  /** Ahri Q Boomerang Spirit Orb: travels outward, then returns straight back to Boss! */
  returning?: boolean;
  returnAfterAge?: number;
  charmDuration?: number;
  splashRadius?: number;
  lifestealRatio?: number;
  burnDps?: number;
}

export interface Telegraph {
  id: string;
  kind: 'circle' | 'oval' | 'cone' | 'ring' | 'line' | 'fist';
  x: number;
  y: number;
  radius: number;
  radiusY?: number;
  angle?: number;
  arcSpread?: number;
  innerRadius?: number;
  maxRadius?: number;
  width?: number;
  length?: number;
  elapsed: number;
  duration: number;
  damage: number;
  jumpable: boolean;
  resolved: boolean;
  color: string;
  label?: string;
  sourceId?: string;
}

export interface EnemyEntity {
  id: string;
  /** Shared deterministic/network ID for real-time multiplayer wild monster sync */
  syncId?: string;
  /** Set when another online player lands the killing blow (last-hit gets EXP & Gold!) */
  killedByPeerName?: string;
  /** Tracks whether another online player opened combat on this mob (assisting hits deal 20%–30% damage) */
  engagedByPeerId?: string;
  engagedByPeerName?: string;
  localEngaged?: boolean;
  engagedResetTimer?: number;
  kind:
    | 'slime'
    | 'boar'
    | 'whirlwind_elite'
    | 'chicken_minion'
    | 'green_guardian'
    | 'earth_golem_elite'
    | 'water_spirit'
    | 'fire_imp'
    | 'leprechaun_sheamus'
    | 'leprechaun_finn'
    | 'leprechaun_decoy'
    | 'sentinel_major_1'
    | 'sentinel_minor_1'
    | 'sentinel_major_2'
    | 'sentinel_minor_2'
    | 'sentinel_major_3'
    | 'sentinel_minor_3'
    | 'sentinel_major_4'
    | 'sentinel_minor_4'
    | 'dragon_fire_guard'
    | 'dragon_thunder_guard'
    | 'dragon_wild_1'
    | 'dragon_wild_2'
    | 'dragon_wild_3'
    | 'dragon_wild_4'
    | 'dragon_wild_5'
    | 'dragon_wild_6'
    | 'mist_jackal'
    | 'mist_scorpion'
    | 'mist_reaper';
  name: string;
  nameZh: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  xpReward: number;
  goldReward: number;
  facing: number;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  burnTimer: number;
  burnDps: number;
  isElite?: boolean;
  isSentinel?: boolean;
  sentinelSize?: 'major' | 'minor';
  sentinelLevel?: number;
  sentinelUniqueId?: string;
  isDragon?: boolean;
  dragonUniqueId?: string;
  dragonElement?: 'fire' | 'thunder';
  homeX?: number;
  homeY?: number;
  patrolTargetX?: number;
  patrolTargetY?: number;
  alerted?: boolean;
  eventId?: string;
  regenPerSec?: number;
  whirlwindTimer?: number;
  speech?: string;
  speechTimer?: number;
}

export interface SpiritAllyEntity {
  id: string;
  ashId: SpiritAshId;
  nameZh: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  attack: number;
  speed: number;
  facing: number;
  attackCooldown: number;
  swingTimer: number;
  hitFlash: number;
  lifeTimer: number;
  maxLife: number;
  heroClass?: HeroClassId;
}

export interface BossEntity {
  id: BossId;
  name: string;
  nameZh: string;
  level: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  maxPhases?: 2 | 3;
  enraged: boolean;
  facing: number;
  aiState: string;
  aiTimer: number;
  attackIndex: number;
  hitFlash: number;
  burnTimer: number;
  burnDps: number;
  regenPerSec: number;
  shieldCount: number;
  shieldLabel?: string;
  shieldLabelZh?: string;
  frontArmorArc?: number; // Goliathorn deflects frontal melee hits
  stunTimer?: number; // Stagger / Poise Break Stun (2.2x critical punish window!)
  chargeChainLeft?: number; // Goliathorn Phase 2 Double-Chain Bull Charge counter!
  // Steam-grade Soulslike Poise & Status Buildup system!
  poise?: number;
  maxPoise?: number;
  bleedMeter?: number;
  frostMeter?: number;
  frostDebuffTimer?: number; // +20% damage taken while frostbitten!
  activeHead?: 'fire' | 'storm' | 'soul'; // Cerberus 3-Head elemental rotation!
  pullActiveTimer?: number; // Cerberus Soul Vortex gravity pull!
  // Three-Headed Six-Winged Six-Armed Grafted Dragon King mechanics!
  z?: number;
  airborneTimer?: number;
  airborneMaxDuration?: number;
  airborneTargetX?: number;
  airborneTargetY?: number;
  lightningSpears?: Array<{
    offsetX: number;
    offsetY: number;
    chargeTimer: number;
    maxCharge: number;
    launched: boolean;
  }>;
  // Blood Lord Moghr bubbling crimson blood pools & NIHIL ritual VFX!
  bloodPools?: Array<{ x: number; y: number; radius: number; ttl: number; tickTimer: number }>;
  bloodRitualTimer?: number;
  // Nine-Tail Moon Fox (Ahri-inspired!) Mirage Illusion Clones + Spirit Rush dashes + Orbiting Foxfire!
  mirageClones?: Array<{ x: number; y: number; facing: number; ttl: number; attackTimer: number }>;
  spiritRushLeft?: number;
  foxfireOrbs?: Array<{ angle: number; timer: number }>;
  // Original Signature Ultimate Mechanics for Frost Knight, Crypt Warden, Storm Griffin & Sun Pharaoh!
  frostPillars?: Array<{ x: number; y: number; ttl: number; burstDone: boolean }>;
  cryptChain?: { targetX: number; targetY: number; progress: number; ttl: number; hooked: boolean };
  deathDome?: { x: number; y: number; radius: number; ttl: number; tickTimer: number };
  cryptAerialTimer?: number;
  tornadoes?: Array<{ x: number; y: number; vx: number; vy: number; radius: number; ttl: number; hitTimer: number }>;
  solarBeam?: { angle: number; speed: number; ttl: number; length: number; tickTimer: number; twin?: boolean };
  necroSkulls?: Array<{ x: number; y: number; vx: number; vy: number; ttl: number }>;
  /** Nine-Tail Fox-tier Personal Signature Orbiting Constructs for ALL Bosses (ice swords, gravity boulders, golden feathers, blood stars, scarab sun-discs, sakura petals, sea bubbles, soul lanterns)! */
  orbitals?: Array<{
    angle: number;
    timer: number;
    kind: 'feather' | 'boulder' | 'ice_sword' | 'scarab' | 'skull' | 'blood_star' | 'petal' | 'bubble';
  }>;
  spiralAngle?: number; // Grandfather Gnarl rotating bullet-hell petal spiral!
  swimAngle?: number; // Thalassyr swimming around spiral arena
  tentacles?: Array<{
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    progress: number;
    active: boolean;
    hitDone: boolean;
  }>;
  speech?: string;
  speechTimer: number;
  /** For `mimic_boss`: exact mirror of the player's own HeroClass & Weapon! */
  mimicClass?: HeroClassId;
  mimicWeapon?: WeaponId;
  defeated: boolean;
  deathTimer: number;
}

export interface PushBlock {
  id: string;
  x: number;
  y: number;
  size: number;
  locked: boolean;
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  radius: number;
  activated: boolean;
}

export interface WaterSwitch {
  id: string;
  x: number;
  y: number;
  radius: number;
  activated: boolean;
}

export interface FlameTrap {
  x: number;
  y: number;
  width: number;
  height: number;
  period: number;
  offset: number;
  active: boolean;
}

export interface HazardPit {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'chasm' | 'water' | 'lava';
}

export interface PortalZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  targetZone: ZoneId;
  targetX: number;
  targetY: number;
  label: string;
  labelZh: string;
  requiresPuzzle?: boolean;
  /** Locks portal until all enemies in this zone are cleared (e.g. Twin Dragons -> Dragon King Throne!) */
  requiresClearEnemies?: boolean;
  /** Anonymous hidden secret portal: stays cryptic ("？？？") until this Boss is defeated! */
  hiddenUntilBoss?: BossId;
  anonymousLabel?: string;
  anonymousLabelZh?: string;
}

export interface PropObject {
  id: string;
  kind:
    | 'tree_pine'
    | 'tree_autumn'
    | 'tree_cherry'
    | 'tree_green_decor'
    | 'tree_dead'
    | 'cracked_boulder'
    | 'runestone'
    | 'torii_gate'
    | 'bamboo_clump'
    | 'stone_lantern'
    | 'giant_bones'
    | 'palm_tree'
    | 'crystal_spire'
    | 'sword_grave'
    | 'tent'
    | 'campfire'
    | 'bounty_board'
    | 'npc_bramble'
    | 'npc_king'
    | 'npc_princess'
    | 'npc_vane'
    | 'npc_luna'
    | 'npc_bal'
    | 'forge_anvil'
    | 'pillar_earth'
    | 'pillar_water'
    | 'scarab_statue'
    | 'brazier'
    | 'mushroom'
    | 'pot_of_gold'
    | 'bush'
    | 'desert_treasure_rock'
    | 'auction_house'
    | 'saintess_church'
    | 'blood_cult_sanctum';
  x: number;
  y: number;
  radius: number;
  hp?: number;
  maxHp?: number;
  destructible?: boolean;
  solid?: boolean;
}

export interface CustomButtonPlacement {
  /** Normalized screen X (0..100%) */
  xPct: number;
  /** Normalized screen Y (0..100%) */
  yPct: number;
  /** Scale multiplier (0.7..1.45) */
  scale: number;
}

export interface CustomTouchLayout {
  enabled: boolean;
  attack?: CustomButtonPlacement;
  skill?: CustomButtonPlacement;
  jump?: CustomButtonPlacement;
  interact?: CustomButtonPlacement;
  hotbar?: CustomButtonPlacement;
  opacity?: number; // 0.45..1.0
}

export interface GameSettings {
  language: Language;
  controlMode: ControlMode;
  handedness?: Handedness;
  screenOrientation?: ScreenOrientationMode;
  preferLandscape?: boolean;
  customTouchLayout?: CustomTouchLayout;
  difficulty: DifficultyMode;
  cameraShake: number; // 0..1
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
}

export interface StoryProgress {
  completedStages: string[];
  counts: Record<string, number>;
  collectedNodeIds: string[];
  metNpcs?: NpcKind[];
  activeSideQuests?: SideQuestId[];
  completedSideQuests?: SideQuestId[];
  sideCounts?: Record<string, number>;
  collectedSideNodeIds?: string[];
  activeCampQuests?: CampSideQuestId[];
  completedCampQuests?: CampSideQuestId[];
  campQuestStage?: Partial<Record<CampSideQuestId, number>>;
  campQuestCounts?: Record<string, number>;
  trackedSideQuestId?: AnySideQuestId | null;
  flags?: {
    vaneAlly?: boolean;
    princessSavedByNeedle?: boolean;
    kingRedeemed?: boolean;
    princessWreathBlessed?: boolean;
    desertTentQuizClaimed?: boolean;
    saintessQuestAccepted?: boolean;
    saintessReportStep?: number; // 0..8 — player returns to Ashwood Church to report to Saintess 8 times!
    saintessSetClaimed?: boolean;
    factionAllegiance?: 'saintess' | 'blood_cult';
    bloodUsurperClaimed?: boolean;
    wardrobeUnlockAll?: boolean; // Temporary dev/try-on unlock: bypasses classReq & stocks all gear into backpack!
    wardrobeSeeded?: boolean;
  };
}

export interface PlayerSaveData {
  version: number;
  heroClass: HeroClassId;
  level: number;
  xp: number;
  gold: number;
  hp: number;
  potions: number;
  chickenLegs: number;
  activeWeapon: WeaponId;
  unlockedEggBazooka: boolean;
  heroPointsSpent: Record<string, number>;
  weaponPointsSpent: Record<string, number>;
  equipped: Partial<Record<EquipSlot, GearItem>>;
  inventory: GearItem[];
  defeatedBosses: BossId[];
  currentZone: ZoneId;
  deaths: number;
  playTimeSec: number;
  earthPuzzleSolved: boolean;
  waterPuzzleSolved: boolean;
  storyProgress?: StoryProgress;
  activeCrest?: CrestId | null;
  endingChosen?: EndingId | null;
  claimedRoyalTiers?: number[];
  slainSentinels?: string[];
  slainDragons?: string[]; // Permanent 6-Dragon Census across the entire world (3 Wild Dragons + 2 Guards + 1 Dragon King = 6!)
  visitedStageStories?: string[]; // Tracks first-visit story intros for every representative Boss stage!
  goldenSeeds?: string[]; // Collected Golden Seeds across Maps 1-4 (+2 Max Flasks & +8% Heal Power each!)
  unlockedAshes?: SpiritAshId[]; // Elden Ring Spirit Ash Summons!
  equippedAsh?: SpiritAshId | null;
  unlockedTears?: PhysickTearId[]; // Elden Ring Flask of Wondrous Physick Crystal Tears!
  physickMix?: [PhysickTearId, PhysickTearId];
  unlockedAshesOfWar?: AshOfWarId[]; // Steam-grade swappable Weapon Arts (戰灰)!
  equippedAshOfWar?: AshOfWarId;
  discoveredMonuments?: string[]; // Elden Ring Sword Monuments (environmental storytelling!)
  editorUnlocked?: boolean;
  editorFreeRoam?: boolean;
  editorGodTour?: boolean;
  settings: GameSettings;
}
