import type {
  AnySideQuestId,
  AshOfWarId,
  BossEntity,
  BossId,
  CampSideQuestId,
  ComputedStats,
  CrestId,
  EndingId,
  EnemyEntity,
  FlameTrap,
  FloatingText,
  GearItem,
  LootDrop,
  NpcKind,
  Particle,
  PhysickTearId,
  PlayerSaveData,
  PressurePlate,
  Projectile,
  PropObject,
  PushBlock,
  SideQuestId,
  SpeechBubble,
  SpiritAllyEntity,
  SpiritAshId,
  Telegraph,
  WaterSwitch,
  WeaponId,
  WorldEvent,
  ZoneId,
} from '../shared/types';
import {
  ensureEldenExpansion,
  getActiveGoldenSeedsForZone,
  getMaxGraceFlasks,
  getSpiritBellForSentinel,
  SPIRIT_ASHES,
  type GoldenSeedNode,
} from '../shared/eldenExpansion';
import {
  ASHES_OF_WAR,
  ensureSteamUpgrades,
  getActiveBuildSynergy,
  getMonumentsForZone,
  type LoreMonumentDef,
} from '../shared/steamUpgrades';
import { getRegionMicroBiome } from '../render/SoulTilemap';
import {
  CLASS_LABELS_ZH,
  computePlayerStats,
  createItem,
  getBossGrade,
  getClassBossDrops,
  getDragonDrakeDropId,
  getBloodCultSetIds,
  getItemSellValue,
  getMonsterGrade,
  getSaintessSetIds,
  ITEM_TEMPLATES,
  rollProgressiveLootId,
  rollRandomCrossClassARankItemId,
  xpNeededForLevel,
} from '../shared/items';
import {
  ASHWOOD_CAMP,
  ASHWOOD_COOP_RIFT,
  EARTH_GATE_GAP_Y1,
  EARTH_GATE_GAP_Y2,
  EARTH_GATE_X,
  getBossZoneLockReason,
  ZONES,
  type ZoneDef,
} from '../shared/worldData';
import {
  CAMP_SIDE_QUESTS,
  ensureStoryProgress,
  getActiveCampStage,
  getActiveStoryNodesForZone,
  getCampStageProgress,
  getCoopLockReason,
  getCrestForBoss,
  getCurrentStoryStage,
  getObjectiveProgress,
  getRoyalRank,
  getSideQuestProgress,
  isCampQuestUnlocked,
  isCoopRaidUnlocked,
  ROYAL_RANKS,
  SIDE_QUESTS,
  SOVEREIGN_CRESTS,
  STORY_DIALOGUES,
  STORY_TRIAL_LAYOUT,
  type StoryNodeDef,
  type StoryTrialId,
} from '../shared/storyQuests';
import { createBossEntity, spawnInitialBossAdds, updateBossAI } from './BossAI';

export interface EngineHooks {
  onPlaySfx: (name: string) => void;
  onZoneChanged: (zone: ZoneId, boss?: BossEntity | null) => void;
  onBossEnrage: (boss: BossEntity) => void;
  onBossDefeated: (boss: BossEntity) => void;
  onLootToast: (item: GearItem) => void;
  onInteractNpc: (kind: NpcKind) => void;
  onRestAtGrace?: () => void;
  onInspectMonument?: (monument: LoreMonumentDef) => void;
  onSaveRequested: () => void;
  onPlayerDeath: () => void;
  onStoryMilestone?: (title: string, subtitle: string) => void;
  onStoryDialogue?: (scriptId: string) => void;
  onEndingReady?: () => void;
}

let entitySeq = 1;
function nextId(prefix: string): string {
  entitySeq += 1;
  return `${prefix}_${entitySeq}`;
}

export interface VfxEvent {
  type: 'slash' | 'explosion' | 'clink' | 'dash' | 'flash';
  x: number;
  y: number;
  z?: number;
  angle?: number;
  radius?: number;
  flipDir?: boolean;
  kind?: 'egg' | 'fire' | 'water' | 'earth' | 'hellfire';
  isWhirlwind?: boolean;
  spawnHealOrb?: boolean;
  facingLeft?: boolean;
  tier?: 1 | 2 | 3;
  color?: string;
}

export class SoulEngine {
  public save: PlayerSaveData;
  public stats: ComputedStats;
  public zoneDef: ZoneDef;

  // Player dynamic state
  public px = 1120;
  public py = 960;
  public pz = 0; // Jump height!
  public vz = 0;
  public pvx = 0;
  public pvy = 0;
  public pFacing = Math.PI / 2;
  public stamina = 100;
  public invulnTimer = 0;
  public attackCooldown = 0;
  public skillCooldown = 0;
  public skillMaxCooldown = 0;
  private skillCdToastCooldown = 0;
  private lifestealCooldown = 0;
  public attackSwingTimer = 0;
  public attackSwingAngle = 0;
  public swingDir = 1; // Alternates +1 (forehand) / -1 (backhand) for fluid sword combos!
  public weaponRecoilTimer = 0;
  public whirlwindTimer = 0;
  public chargeRatio = 0; // 0..1 while holding attack for special skill
  public isCharging = false;
  public jumpCooldown = 0;
  public safeX = 1120;
  public safeY = 960;
  public hitLagTimer = 0;
  public shakeAmount = 0;
  public camKickX = 0;
  public camKickY = 0;
  public buffTimer = 0; // Purple soul buff timer (matches screenshot!)
  public charmTimer = 0; // Ahri E Charm duration (pulls player helplessly toward Nine-Tail Fox!)
  public freezeTimer = 0; // Frost Knight Blizzard Freeze duration (encased in ice!)
  public frostSlowTimer = 0; // Frost Knight Ice Shard chill slow duration!
  public knockVx = 0; // Boss launch/knockback horizontal velocity
  public knockVy = 0;
  public knockTimer = 0; // Active airborne launch knockback duration
  public bossContactKnockCd = 0; // Anti-juggle cooldown between Boss contact launches
  public comboStep = 0; // 0 -> 1 -> 2 (3rd hit = empowered skill finisher!)
  public comboResetTimer = 0;
  public dodgeWindowTimer = 0; // 280ms tight skill window for Perfect Dodge!
  public counterBuffTimer = 0; // 2.6s Counter Crit buff after Perfect Dodge!
  public holyBarrierTimer = 0; // Priest Sanctuary Prayer 40% damage reduction barrier!
  public shadowAmbushTimer = 0; // Assassin post-dodge guaranteed 1.85x crit + 8% HP heal!
  public priestStance: 'heal' | 'smite' = 'heal'; // Priest Dual-Mode Stance Switcher: Heal (補血) <-> Smite (傷害)!
  public skillBursts: Array<{
    kind: 'knight_whirl' | 'mage_nova' | 'archer_barrage' | 'berserker_quake' | 'priest_heal' | 'priest_smite' | 'assassin_cuts';
    x: number;
    y: number;
    fromX?: number;
    fromY?: number;
    angle: number;
    age: number;
    maxAge: number;
    radius: number;
  }> = [];
  public potionCooldown = 0; // Prevents potion-spam facetanking
  public autoAttackHeld = false; // Twin-stick / move-while-attacking continuous fire!
  public dead = false;
  public respawnTimer = 0;
  public lastDeathGoldLost = 0;
  // Co-op Raid Boss & Downed Revive state (driven by SoulOnlineClient when in a Co-op Dungeon!)
  public coopMode = false;
  public coopDowned = false;
  public coopReviveProgress = 0; // 0..1 when teammate stands nearby
  public onCoopBossHit?: (dmg: number) => void;
  public onCoopInteractPortal?: () => void;
  public onOverworldMobHit?: (payload: {
    zone: ZoneId;
    syncId: string;
    dmg: number;
    burnDps: number;
    hpAfter: number;
    maxHp: number;
    alreadyScaledAssist?: boolean;
  }) => void;
  public localOnlinePlayerId = '';
  private mobSyncSeq = 0;

  // Live zone entities
  public enemies: EnemyEntity[] = [];
  public allies: SpiritAllyEntity[] = [];
  public boss: BossEntity | null = null;
  // Elden Ring Expansion combat mechanics (Spirit Ash Summons + Flask of Wondrous Physick!)
  public ashUsedInZone = false;
  public physickReady = true;
  public bubbleShieldActive = false;
  public physickFlameTimer = 0;
  public physickRegenTimer = 0;
  public physickHasteTimer = 0;
  // Steam-grade 160ms Input Buffer & Blood Exultation proc buff!
  public bufferedJumpTimer = 0;
  public bufferedAttackTimer = 0;
  public bloodExultTimer = 0;
  public projectiles: Projectile[] = [];
  public telegraphs: Telegraph[] = [];
  public loot: LootDrop[] = [];
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public speeches: SpeechBubble[] = [];
  public vfxQueue: VfxEvent[] = [];
  public props: PropObject[] = [];
  public pushBlocks: PushBlock[] = [];
  public pressurePlates: PressurePlate[] = [];
  public waterSwitches: WaterSwitch[] = [];
  public flameTraps: FlameTrap[] = [];
  public time = 0;

  // Rainbow Leprechaun special event & Open-World Random Events (Merchant Ambush / Cursed Chest!)
  public rainbowEventActive = false;
  public rainbowTimer = 0;
  public rainbowPos = { x: 960, y: 3020 };
  public activeWorldEvent: WorldEvent | null = null;
  public worldEventCooldown = 14;
  private worldEventsSpawnedCount = 0;

  // Interactive Main Story Trials (Ambush Defense / Rune Pillar Puzzle / Hold-the-Altar / Timed Braziers!)
  public activeTrial: {
    id: StoryTrialId;
    wave?: number;
    enemyIds?: string[];
    litPillars?: number[];
    pillarCooldown?: number;
    holdActive?: boolean;
    holdProgress?: number;
    holdDuration?: number;
    spawnTimer?: number;
    litBraziers?: number[];
    timeLeft?: number;
  } | null = null;
  private overworldRespawnTimer = 0;
  private portalLockToastCd = 0;
  private lastAttackWasCounter = false;

  // Input state
  public moveInput = { x: 0, y: 0 };
  public aimAngle: number | null = null;

  private hooks: EngineHooks;

  constructor(save: PlayerSaveData, hooks: EngineHooks) {
    this.save = save;
    this.hooks = hooks;
    ensureStoryProgress(this.save);
    this.stats = computePlayerStats(save);
    this.stamina = this.stats.maxStamina;
    const safeZone: ZoneId = ZONES[save.currentZone] ? save.currentZone : 'ashwood';
    this.zoneDef = ZONES[safeZone];
    this.loadZone(safeZone, undefined, undefined, true);
  }

  public recomputeStats(healDelta = false): void {
    const oldMax = this.stats.maxHp;
    const oldTier = this.stats.appearanceTier;
    const oldWepTier = this.stats.weaponTier;
    this.stats = computePlayerStats(this.save);
    if (healDelta && this.stats.maxHp > oldMax) {
      this.save.hp += this.stats.maxHp - oldMax;
    }
    this.save.hp = Math.min(this.stats.maxHp, Math.max(1, this.save.hp));
    this.stamina = Math.min(this.stats.maxStamina, this.stamina);
    if (this.stats.appearanceTier > oldTier) {
      this.texts.push({
        x: this.px,
        y: this.py - 46,
        text: this.stats.appearanceTier === 3 ? '傳說戰甲覺醒!' : '戰甲外觀進化!',
        color: '#ffd54f',
        size: 18,
        age: 0,
        maxAge: 1.6,
        vy: -34,
      });
    } else if (this.stats.weaponTier > oldWepTier) {
      this.texts.push({
        x: this.px,
        y: this.py - 42,
        text: '武器外觀升級!',
        color: '#69f0ae',
        size: 16,
        age: 0,
        maxAge: 1.4,
        vy: -32,
      });
    }
  }

  public loadZone(zoneId: ZoneId, spawnX?: number, spawnY?: number, skipIntroDialogue = false): void {
    const safeZone: ZoneId = ZONES[zoneId] ? zoneId : 'ashwood';
    const def = ZONES[safeZone];
    this.zoneDef = def;
    this.save.currentZone = safeZone;
    this.px = spawnX ?? def.spawnX;
    this.py = spawnY ?? def.spawnY;
    this.pz = 0;
    this.vz = 0;
    this.skillCooldown = 0;
    this.lifestealCooldown = 0;
    this.knockVx = 0;
    this.knockVy = 0;
    this.knockTimer = 0;
    this.bossContactKnockCd = 0;
    this.safeX = this.px;
    this.safeY = this.py;
    this.dead = false;
    ensureEldenExpansion(this.save);
    ensureSteamUpgrades(this.save);
    this.allies = [];
    this.ashUsedInZone = false;
    this.physickReady = true;
    this.projectiles = [];
    this.telegraphs = [];
    this.loot = [];
    this.particles = [];
    this.texts = [];
    this.speeches = [];
    this.enemies = [];
    this.boss = null;

    this.props = def.props.map((p) => ({ ...p }));
    if (def.isRegionOverworld) {
      this.populateRichRegionScenery(def);
    }
    // Map 3 (荒沙遺跡): add a second scenic Nomad Oasis Tent for the Mystery Woman Riddle Event!
    if (zoneId === 'map_sunscar') {
      this.props.push({
        id: 'm3_tent_oasis',
        kind: 'tent',
        x: 3080,
        y: 2240,
        radius: 48,
        solid: true,
      });
    }
    // High-tier Maps (荒沙遺跡, 迷霧禁區 & 焦土煉獄): spawn 4 RANDOMIZED breakable A-Rank Treasure Rocks!
    if (zoneId === 'map_sunscar' || zoneId === 'map_mist_dunes' || zoneId === 'map_caldera') {
      this.spawnRandomDesertTreasureRocks(def, 4);
    }
    // ONLY if Princess Elia was SAVED via Seeress Luna's Side Quest (Star-Tear Needle!) does she return alive to the Ruined Royal Dais beside King Aldric!
    if (
      zoneId === 'ashwood' &&
      this.save.defeatedBosses.includes('cerberus') &&
      this.save.storyProgress?.flags?.princessSavedByNeedle
    ) {
      this.props.push({
        id: 'princess_home',
        kind: 'npc_princess',
        x: 2545,
        y: 1245,
        radius: 24,
        solid: true,
      });
    }
    // If Princess sacrificed herself at the Thorns (default tragic Melina route without Side Quest #2), remove her living body in Map 4 after Ch.4-2!
    if (
      zoneId === 'map_caldera' &&
      this.save.storyProgress?.completedStages.includes('ch4_2') &&
      !this.save.storyProgress?.flags?.princessSavedByNeedle
    ) {
      this.props = this.props.filter((p) => p.id !== 'princess_kindling');
    }
    this.pushBlocks = (def.pushBlocks || []).map((b) => ({ ...b }));
    this.pressurePlates = (def.pressurePlates || []).map((p) => ({
      ...p,
      activated: zoneId === 'temple_earth' && this.save.earthPuzzleSolved,
    }));
    this.waterSwitches = (def.waterSwitches || []).map((w) => ({
      ...w,
      activated: zoneId === 'temple_water' && this.save.waterPuzzleSolved,
    }));
    this.flameTraps = (def.flameTraps || []).map((f) => ({ ...f }));

    // If earth puzzle was already solved, snap blocks onto plates
    if (zoneId === 'temple_earth' && this.save.earthPuzzleSolved) {
      for (let i = 0; i < this.pushBlocks.length && i < this.pressurePlates.length; i++) {
        this.pushBlocks[i].x = this.pressurePlates[i].x;
        this.pushBlocks[i].y = this.pressurePlates[i].y;
        this.pushBlocks[i].locked = true;
      }
    }

    const slainDragons = new Set(this.save.slainDragons ?? []);
    this.mobSyncSeq = 0;
    def.enemySpawns.forEach((sp, spIdx) => {
      if (sp.kind.startsWith('dragon_wild_') && slainDragons.has(sp.kind)) {
        return;
      }
      const spawned = this.spawnEnemy(sp.kind, sp.x, sp.y);
      spawned.syncId = `${def.id}:s_${spIdx}`;
    });

    // Spawn the 6 Worldview Surviving Apex Dragons randomly across later Main Story Maps 2, 3, 4 (2 per map, largest field elites!)
    if (def.wildDragonConfig && def.wildDragonConfig.spawnPool.length >= def.wildDragonConfig.dragons.length) {
      const dPool = [...def.wildDragonConfig.spawnPool];
      for (let i = dPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [dPool[i], dPool[j]] = [dPool[j], dPool[i]];
      }
      def.wildDragonConfig.dragons.forEach((dKind, idx) => {
        if (!slainDragons.has(dKind)) {
          const spot = dPool[idx % dPool.length];
          const dr = this.spawnEnemy(dKind, spot.x, spot.y);
          dr.syncId = `${def.id}:dr_${dKind}`;
        }
      });
    }

    // Spawn EXACTLY 2 High-Tier Roaming Field Sentinels per independent map (1 Major + 1 Minor) — PERMANENTLY DEAD once slain!
    if (def.sentinelConfig && def.sentinelConfig.spawnPool.length >= 2) {
      const pool = [...def.sentinelConfig.spawnPool];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const slainSet = new Set(this.save.slainSentinels ?? []);
      const majorId = `${def.id}_major`;
      const minorId = `${def.id}_minor`;
      if (!slainSet.has(majorId)) {
        const major = this.spawnEnemy(def.sentinelConfig.majorKind, pool[0].x, pool[0].y);
        major.sentinelUniqueId = majorId;
        major.syncId = `${def.id}:sen_major`;
      }
      if (!slainSet.has(minorId)) {
        const minor = this.spawnEnemy(def.sentinelConfig.minorKind, pool[1].x, pool[1].y);
        minor.sentinelUniqueId = minorId;
        minor.syncId = `${def.id}:sen_minor`;
      }
    }

    // Randomly spawn ~10 Mid-Tier Elites per independent map (these DO respawn over time!)
    if (def.midEliteConfig && def.midEliteConfig.count > 0) {
      for (let i = 0; i < def.midEliteConfig.count; i++) {
        this.spawnRandomMidElite(def, false);
      }
    }

    if (def.bossId && def.bossSpawn) {
      this.boss = createBossEntity(
        def.bossId,
        def.bossSpawn.x,
        def.bossSpawn.y,
        this.save.settings.difficulty
      );
      spawnInitialBossAdds(this.boss, this.getBossContext());

      // Hidden Mirror Duel: Mimic Tear dynamically mirrors YOUR exact Hero Class, Level, Weapon & scaled HP!
      if (def.bossId === 'mimic_boss') {
        const clsNames: Record<string, [string, string]> = {
          knight: ['騎士', 'Knight'],
          mage: ['法師', 'Mage'],
          archer: ['弓箭手', 'Archer'],
          berserker: ['狂戰士', 'Berserker'],
          priest: ['女牧師', 'Priestess'],
          assassin: ['男刺客', 'Assassin'],
        };
        const [cZh, cEn] = clsNames[this.save.heroClass] ?? ['騎士', 'Knight'];
        const classic = this.save.settings.difficulty === 'classic';
        const mirroredHp = Math.max(8500, Math.round(this.stats.maxHp * (classic ? 13 : 9.5)));
        this.boss.mimicClass = this.save.heroClass;
        this.boss.mimicWeapon = this.save.activeWeapon;
        this.boss.level = Math.max(15, this.save.level);
        this.boss.maxHp = mirroredHp;
        this.boss.hp = mirroredHp;
        this.boss.nameZh = `🪞 仿身淚滴・鏡像${cZh}（你自己）`;
        this.boss.name = `Mimic Tear · Mirror ${cEn}`;
        this.hooks.onStoryMilestone?.(
          '🪞 你突然跌入咗無盡沙霧嘅隱藏鏡像裂隙！',
          `眼前竟然係你自己嘅銀汞鏡像【${cZh}】——擊敗自己奪取【✨ 仿身淚滴】骨灰！`
        );
      }

      // Side Quest ① World Consequence: Sir Vane joins the Beetle Festival & weakens Goliathorn by 15% HP at start!
      if (def.bossId === 'beetle_king' && this.save.storyProgress?.flags?.vaneAlly) {
        const strike = Math.round(this.boss.maxHp * 0.15);
        this.boss.hp = Math.max(1, this.boss.hp - strike);
        this.hooks.onStoryMilestone?.(
          '⚔ 斷羽騎士・維恩響應祭典誓約！',
          `維恩的破甲箭雨貫穿碎地將軍甲殼，開場直接削弱巨角甲蟲王 ${strike} 血量 (15%)！`
        );
      }
    }

    this.rainbowEventActive = false;
    this.rainbowTimer = zoneId === 'ashwood' ? 18 : 9999;
    this.rainbowPos = { x: 960, y: 3020 };
    this.activeWorldEvent = null;
    this.worldEventCooldown = def.isRegionOverworld ? 14 : 9999;
    this.activeTrial = null;
    this.syncActiveStoryTrialForZone();

    this.hooks.onZoneChanged(zoneId, this.boss);

    // Auto-trigger bespoke Stage Intro Story Dialogue on first visit to any Representative / Dragon stage (unless bypassed by Quick Inspector)!
    const stageStoryId = `story_${zoneId}`;
    if (!skipIntroDialogue && STORY_DIALOGUES[stageStoryId]) {
      if (!this.save.visitedStageStories) this.save.visitedStageStories = [];
      if (!this.save.visitedStageStories.includes(zoneId)) {
        this.save.visitedStageStories.push(zoneId);
        this.hooks.onStoryDialogue?.(stageStoryId);
        this.hooks.onSaveRequested();
      }
    }
  }

  public syncActiveStoryTrialForZone(): void {
    const stage = getCurrentStoryStage(this.save);
    if (!stage) {
      this.activeTrial = null;
      return;
    }
    const trialObj = stage.objectives.find(
      (o) => o.kind === 'story_trial' && o.zone === this.zoneDef.id && getObjectiveProgress(this.save, o) < o.required
    );
    if (!trialObj?.trialId) {
      this.activeTrial = null;
      return;
    }
    if (this.activeTrial?.id === trialObj.trialId) return;
    if (trialObj.trialId === 'ch2_runes') {
      this.activeTrial = { id: 'ch2_runes', litPillars: [], pillarCooldown: 0 };
    } else if (trialObj.trialId === 'ch3_altar') {
      this.activeTrial = {
        id: 'ch3_altar',
        holdActive: false,
        holdProgress: 0,
        holdDuration: STORY_TRIAL_LAYOUT.ch3_altar.durationSec,
        spawnTimer: 1.5,
      };
    } else if (trialObj.trialId === 'ch4_braziers') {
      this.activeTrial = {
        id: 'ch4_braziers',
        litBraziers: [],
        timeLeft: STORY_TRIAL_LAYOUT.ch4_braziers.timeLimitSec,
      };
    } else {
      this.activeTrial = null;
    }
  }

  public startCh1AmbushTrial(): void {
    if (this.zoneDef.id !== 'map_blossom') return;
    const stage = getCurrentStoryStage(this.save);
    if (!stage || stage.id !== 'ch1_2') return;
    const obj = stage.objectives.find((o) => o.trialId === 'ch1_ambush');
    if (!obj || getObjectiveProgress(this.save, obj) >= obj.required) return;
    if (this.activeTrial?.id === 'ch1_ambush') return;

    const cx = STORY_TRIAL_LAYOUT.ch1_ambush.x;
    const cy = STORY_TRIAL_LAYOUT.ch1_ambush.y;
    // Keep surrounding wild overworld mobs out of Sakura Outpost so they NEVER pile into Sir Vane's 2-wave trial!
    for (const wild of this.enemies) {
      if (wild.eventId !== 'trial_ch1_ambush' && Math.hypot(wild.x - cx, wild.y - cy) < 760) {
        if (wild.homeX !== undefined) wild.x = wild.homeX;
        if (wild.homeY !== undefined) wild.y = wild.homeY;
      }
    }
    const ids: string[] = [];
    // Trimmed Wave 1: 2 raiders only (clean, fair fight with zero wild mob pile-up!)
    const wave1: Array<{ kind: EnemyEntity['kind']; dx: number; dy: number }> = [
      { kind: 'boar', dx: 220, dy: -90 },
      { kind: 'water_spirit', dx: 250, dy: 70 },
    ];
    for (const w of wave1) {
      const en = this.spawnEnemy(w.kind, cx + w.dx, cy + w.dy);
      en.eventId = 'trial_ch1_ambush';
      ids.push(en.id);
    }
    this.activeTrial = { id: 'ch1_ambush', wave: 1, enemyIds: ids, spawnTimer: 1.8 };
    this.hooks.onPlaySfx('shockwave');
    this.addFloatingText(this.px, this.py - 56, '⚔ 突襲波次 1/2（2隻敵軍）！與斷羽騎士維恩並肩作戰！', '#ff8a65', 18);
  }

  public activateRunePillar(pillarIdx: number): boolean {
    if (this.activeTrial?.id !== 'ch2_runes') return false;
    const lit = this.activeTrial.litPillars ?? [];
    if (lit.includes(pillarIdx)) return false;
    const pillar = STORY_TRIAL_LAYOUT.ch2_runes.pillars[pillarIdx];
    if (!pillar) return false;

    const expectedIdx = lit.length;
    if (pillarIdx === expectedIdx) {
      lit.push(pillarIdx);
      this.activeTrial.litPillars = lit;
      this.spawnBurst(pillar.x, pillar.y, pillar.color, 26, 170);
      this.hooks.onPlaySfx('unlock');
      this.addFloatingText(
        pillar.x,
        pillar.y - 48,
        `✨ 點亮【${pillar.symbol} ${pillar.nameZh}】(${lit.length}/3)！`,
        pillar.color,
        17
      );
      if (lit.length === 3) {
        this.completeStoryTrial('ch2_runes');
      }
      return true;
    } else {
      this.activeTrial.litPillars = [];
      this.activeTrial.pillarCooldown = 1.4;
      this.spawnBurst(pillar.x, pillar.y, '#ff5252', 20, 150);
      this.hooks.onPlaySfx('clink');
      this.addShake(6);
      this.addFloatingText(
        pillar.x,
        pillar.y - 52,
        '❌ 順序錯誤！口訣：① 🌙 月 ➜ ② 🌸 櫻 ➜ ③ ⭐ 星',
        '#ff8a80',
        16
      );
      return false;
    }
  }

  public igniteStoryBrazier(brazierIdx: number): boolean {
    if (this.activeTrial?.id !== 'ch4_braziers') return false;
    const lit = this.activeTrial.litBraziers ?? [];
    if (lit.includes(brazierIdx)) return false;
    const br = STORY_TRIAL_LAYOUT.ch4_braziers.braziers[brazierIdx];
    if (!br) return false;

    if (lit.length === 0) {
      this.activeTrial.timeLeft = STORY_TRIAL_LAYOUT.ch4_braziers.timeLimitSec;
    } else {
      this.activeTrial.timeLeft = (this.activeTrial.timeLeft ?? 30) + STORY_TRIAL_LAYOUT.ch4_braziers.bonusSec;
    }
    lit.push(brazierIdx);
    this.activeTrial.litBraziers = lit;
    this.spawnBurst(br.x, br.y, '#ff9100', 34, 210);
    this.addShake(9);
    this.hooks.onPlaySfx('fire_roar');
    for (const en of this.enemies) {
      if (en.isSentinel) continue;
      if (Math.hypot(en.x - br.x, en.y - br.y) < 260) {
        this.damageEnemy(en, Math.round(this.stats.attack * 3.5));
      }
    }
    this.addFloatingText(
      br.x,
      br.y - 54,
      `🔥 點燃【${br.nameZh}】(${lit.length}/3) · 時間 +18秒！`,
      '#ffea00',
      17
    );
    if (lit.length === 3) {
      this.completeStoryTrial('ch4_braziers');
    }
    return true;
  }

  public completeStoryTrial(trialId: StoryTrialId): void {
    const stage = getCurrentStoryStage(this.save);
    if (!stage) return;
    const sp = ensureStoryProgress(this.save);
    const obj = stage.objectives.find((o) => o.kind === 'story_trial' && o.trialId === trialId);
    if (!obj) return;
    sp.counts[obj.key] = obj.required;
    this.activeTrial = null;
    this.spawnBurst(this.px, this.py, '#ffd54f', 36, 220);
    this.hooks.onPlaySfx('victory');
    this.checkStoryStageCompletion();
    this.hooks.onSaveRequested();
    if (trialId === 'ch1_ambush') {
      this.hooks.onStoryDialogue?.('vane_siege_clear');
    } else if (trialId === 'ch3_altar') {
      this.hooks.onStoryDialogue?.('bal_ritual_clear');
    }
  }

  private updateStoryTrials(dt: number): void {
    if (!this.activeTrial) {
      this.syncActiveStoryTrialForZone();
      if (!this.activeTrial) return;
    }
    const tr = this.activeTrial;
    if (tr.id === 'ch1_ambush') {
      const alive = this.enemies.filter((e) => e.eventId === 'trial_ch1_ambush');
      // Sir Vane actively supports the player during his defense with piercing silver-gold knight blade waves!
      if (alive.length > 0) {
        tr.spawnTimer = (tr.spawnTimer ?? 2.4) - dt;
        if (tr.spawnTimer <= 0) {
          tr.spawnTimer = 2.6;
          const target = alive[0];
          const vx = 965;
          const vy = 2040;
          const ang = Math.atan2(target.y - vy, target.x - vx);
          this.projectiles.push({
            id: nextId('vane_blade'),
            fromPlayer: true,
            kind: 'arrow',
            x: vx + Math.cos(ang) * 26,
            y: vy + Math.sin(ang) * 26,
            vx: Math.cos(ang) * 640,
            vy: Math.sin(ang) * 640,
            radius: 16,
            damage: Math.max(48, Math.round(this.stats.attack * 1.15)),
            color: '#80d8ff',
            age: 0,
            maxAge: 1.4,
            pierceLeft: 2,
            hitIds: new Set<string>(),
          });
          this.spawnBurst(vx + Math.cos(ang) * 22, vy + Math.sin(ang) * 22, '#ffd54f', 8, 110);
          this.addFloatingText(vx, vy - 54, '⚔ 斷羽斬擊支援！', '#80d8ff', 13);
        }
      }
      if (alive.length === 0) {
        if (tr.wave === 1) {
          tr.wave = 2;
          const cx = STORY_TRIAL_LAYOUT.ch1_ambush.x;
          const cy = STORY_TRIAL_LAYOUT.ch1_ambush.y;
          // Trimmed Wave 2: Captain + 1 boar only (2 total — clean & crisp!)
          const cap = this.spawnEnemy('whirlwind_elite', cx + 240, cy - 30);
          cap.nameZh = '接羽突襲隊長';
          cap.eventId = 'trial_ch1_ambush';
          const b1 = this.spawnEnemy('boar', cx + 210, cy + 95);
          b1.eventId = 'trial_ch1_ambush';
          this.hooks.onPlaySfx('fire_roar');
          this.addShake(8);
          this.addFloatingText(this.px, this.py - 56, '⚔ 突襲波次 2/2（2隻敵軍）！斬殺【接羽突襲隊長】！', '#ff5252', 18);
        } else {
          this.completeStoryTrial('ch1_ambush');
        }
      }
    } else if (tr.id === 'ch2_runes') {
      if (tr.pillarCooldown && tr.pillarCooldown > 0) {
        tr.pillarCooldown = Math.max(0, tr.pillarCooldown - dt);
        return;
      }
      for (const p of STORY_TRIAL_LAYOUT.ch2_runes.pillars) {
        if (Math.hypot(this.px - p.x, this.py - p.y) < 58 && !(tr.litPillars ?? []).includes(p.idx)) {
          this.activateRunePillar(p.idx);
          break;
        }
      }
    } else if (tr.id === 'ch3_altar') {
      const cfg = STORY_TRIAL_LAYOUT.ch3_altar;
      const dist = Math.hypot(this.px - cfg.x, this.py - cfg.y);
      if (!tr.holdActive && dist < cfg.radius * 0.72) {
        tr.holdActive = true;
        this.hooks.onPlaySfx('shockwave');
        this.addFloatingText(cfg.x, cfg.y - 60, '🛡️ 沙暴祭壇試煉開始！守住黃金法陣直到 100%！', '#ffd54f', 18);
      }
      if (tr.holdActive) {
        if (dist <= cfg.radius) {
          tr.holdProgress = Math.min(cfg.durationSec, (tr.holdProgress ?? 0) + dt);
        }
        tr.spawnTimer = (tr.spawnTimer ?? 2) - dt;
        if (tr.spawnTimer <= 0) {
          tr.spawnTimer = 5.4;
          const aliveRaiders = this.enemies.filter((e) => e.eventId === 'trial_ch3_altar').length;
          if (aliveRaiders < 4) {
            const ang = Math.random() * Math.PI * 2;
            const kind: EnemyEntity['kind'] = Math.random() < 0.35 ? 'earth_golem_elite' : 'boar';
            const en = this.spawnEnemy(kind, cfg.x + Math.cos(ang) * 320, cfg.y + Math.sin(ang) * 320);
            en.eventId = 'trial_ch3_altar';
          }
        }
        if ((tr.holdProgress ?? 0) >= cfg.durationSec) {
          this.enemies = this.enemies.filter((e) => e.eventId !== 'trial_ch3_altar');
          this.addShake(12);
          this.completeStoryTrial('ch3_altar');
        }
      }
    } else if (tr.id === 'ch4_braziers') {
      const lit = tr.litBraziers ?? [];
      for (const br of STORY_TRIAL_LAYOUT.ch4_braziers.braziers) {
        if (!lit.includes(br.idx) && Math.hypot(this.px - br.x, this.py - br.y) < 68) {
          this.igniteStoryBrazier(br.idx);
          break;
        }
      }
      if (this.activeTrial?.id === 'ch4_braziers' && (this.activeTrial.litBraziers?.length ?? 0) > 0) {
        this.activeTrial.timeLeft = Math.max(0, (this.activeTrial.timeLeft ?? 0) - dt);
        if (this.activeTrial.timeLeft <= 0) {
          this.activeTrial.litBraziers = [];
          this.activeTrial.timeLeft = STORY_TRIAL_LAYOUT.ch4_braziers.timeLimitSec;
          this.hooks.onPlaySfx('clink');
          this.addFloatingText(this.px, this.py - 54, '💨 聖火熄滅了！重新點燃任意聖火盆再試！', '#ff8a80', 17);
        }
      }
    }
  }

  private spawnRandomMidElite(def: ZoneDef, avoidPlayer: boolean): EnemyEntity | null {
    const cfg = def.midEliteConfig;
    if (!cfg || cfg.kinds.length === 0) return null;
    const kind = cfg.kinds[Math.floor(Math.random() * cfg.kinds.length)];
    let sx = 800;
    let sy = 800;
    for (let attempt = 0; attempt < 28; attempt++) {
      const cx = 300 + Math.random() * (def.width - 600);
      const cy = 300 + Math.random() * (def.height - 600);
      const nearCamp =
        def.safeCamp && Math.hypot(cx - def.safeCamp.x, cy - def.safeCamp.y) < 580;
      const nearPlayer = avoidPlayer && Math.hypot(cx - this.px, cy - this.py) < 640;
      const inPit = def.pits.some(
        (p) => cx > p.x - 90 && cx < p.x + p.w + 90 && cy > p.y - 90 && cy < p.y + p.h + 90
      );
      const tooCloseOther = this.enemies.some(
        (en) => en.isElite && Math.hypot(en.x - cx, en.y - cy) < 220
      );
      if (!nearCamp && !nearPlayer && !inPit && !tooCloseOther) {
        sx = Math.round(cx);
        sy = Math.round(cy);
        break;
      }
      if (attempt === 27) {
        sx = Math.round(cx);
        sy = Math.round(cy);
      }
    }
    return this.spawnEnemy(kind, sx, sy);
  }

  public spawnEnemy(kind: EnemyEntity['kind'], x: number, y: number): EnemyEntity {
    const isClassic = this.save.settings.difficulty === 'classic';
    // True Elden Ring / Souls-like mob lethality + independent region scaling across Maps 1-4!
    const regionMult = this.zoneDef.isRegionOverworld ? (this.zoneDef.mobStatMult ?? 1.0) : 1.0;
    const hpScale = (isClassic ? 2.65 : 0.75) * regionMult;
    const diffScale = hpScale;
    const dmgScale = (isClassic ? 2.55 : 0.72) * (1 + (regionMult - 1) * 0.45);
    const spdScale = isClassic ? 1.24 : 0.92;
    const xpMult = regionMult;
    let e: EnemyEntity;

    // Elden Ring-style Roaming Field Sentinels (Major & Minor Spirit Guardians — meant to be AVOIDED until next map!)
    const sentinelDefs: Record<
      string,
      { name: string; nameZh: string; size: 'major' | 'minor'; level: number; hp: number; dmg: number; spd: number; radius: number; xp: number; gold: number }
    > = {
      sentinel_major_1: {
        name: 'Emerald Tree Sentinel',
        nameZh: '翡翠大樹守衛（大守衛）',
        size: 'major',
        level: 22,
        hp: 4200,
        dmg: 96,
        spd: 122,
        radius: 40,
        xp: 650,
        gold: 420,
      },
      sentinel_minor_1: {
        name: 'Grove Spirit Warden',
        nameZh: '翠林精靈小守衛',
        size: 'minor',
        level: 20,
        hp: 2500,
        dmg: 76,
        spd: 146,
        radius: 28,
        xp: 420,
        gold: 260,
      },
      sentinel_major_2: {
        name: 'Blossom Blade Sentinel',
        nameZh: '蒼櫻劍靈大守衛',
        size: 'major',
        level: 28,
        hp: 8600,
        dmg: 142,
        spd: 132,
        radius: 42,
        xp: 1250,
        gold: 680,
      },
      sentinel_minor_2: {
        name: 'Sakura Wisp Guard',
        nameZh: '落櫻精靈小守衛',
        size: 'minor',
        level: 26,
        hp: 5200,
        dmg: 112,
        spd: 154,
        radius: 29,
        xp: 820,
        gold: 440,
      },
      sentinel_major_3: {
        name: 'Golden Scarab Sentinel',
        nameZh: '黃金聖甲大守衛',
        size: 'major',
        level: 34,
        hp: 15500,
        dmg: 192,
        spd: 138,
        radius: 44,
        xp: 2100,
        gold: 980,
      },
      sentinel_minor_3: {
        name: 'Sandstorm Spirit Guard',
        nameZh: '沙暴精靈小守衛',
        size: 'minor',
        level: 32,
        hp: 9400,
        dmg: 152,
        spd: 160,
        radius: 30,
        xp: 1350,
        gold: 640,
      },
      sentinel_major_4: {
        name: 'Abyssal Flame Executioner',
        nameZh: '獄炎深淵大守衛',
        size: 'major',
        level: 40,
        hp: 25000,
        dmg: 245,
        spd: 146,
        radius: 46,
        xp: 3400,
        gold: 1450,
      },
      sentinel_minor_4: {
        name: 'Cinder Wraith Guard',
        nameZh: '燼魂精靈小守衛',
        size: 'minor',
        level: 38,
        hp: 14800,
        dmg: 195,
        spd: 168,
        radius: 31,
        xp: 2200,
        gold: 920,
      },
    };
    const sDef = sentinelDefs[kind];
    if (sDef) {
      const sHpMult = isClassic ? 1.0 : 0.65;
      e = {
        id: nextId('sn'),
        kind,
        name: sDef.name,
        nameZh: sDef.nameZh,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: sDef.radius,
        hp: Math.round(sDef.hp * sHpMult),
        maxHp: Math.round(sDef.hp * sHpMult),
        damage: Math.round(sDef.dmg * (isClassic ? 1.0 : 0.68)),
        speed: sDef.spd,
        xpReward: sDef.xp,
        goldReward: sDef.gold,
        facing: Math.random() * Math.PI * 2,
        stateTimer: 1.8,
        attackCooldown: 0.6,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        isElite: true,
        isSentinel: true,
        sentinelSize: sDef.size,
        sentinelLevel: sDef.level,
        homeX: x,
        homeY: y,
        patrolTargetX: x,
        patrolTargetY: y,
        alerted: false,
      };
      // Global +50% Monster HP boost; S-Rank Sentinels tuned up so Full S-Rank players hold only ~10% 1v1 edge!
      const isSRankSentinel = getMonsterGrade(e) === 'S';
      e.hp = Math.round(e.hp * (isSRankSentinel ? 2.0 : 1.5));
      e.maxHp = e.hp;
      if (isSRankSentinel) {
        e.damage = Math.round(e.damage * 1.3);
      }
      this.enemies.push(e);
      return e;
    }

    // Worldview: 6 Surviving Wild Apex Dragons across Maps 2-4 (largest field elites!) + 2 Guard Drakes in dragon_sanctum!
    const dragonDefs: Record<
      string,
      {
        name: string;
        nameZh: string;
        element: 'fire' | 'thunder';
        level: number;
        hp: number;
        dmg: number;
        spd: number;
        radius: number;
        xp: number;
        gold: number;
      }
    > = {
      dragon_wild_1: {
        name: 'Ignis, Surviving Fire Drake',
        nameZh: '🔥 殘存赤炎龍・伊格尼斯（建議 Lv.20+）',
        element: 'fire',
        level: 22,
        hp: 9600,
        dmg: 112,
        spd: 132,
        radius: 50,
        xp: 1450,
        gold: 780,
      },
      dragon_wild_2: {
        name: 'Voltair, Surviving Thunder Drake',
        nameZh: '⚡ 殘存月雷龍・雷鳴翼（建議 Lv.20+）',
        element: 'thunder',
        level: 23,
        hp: 10400,
        dmg: 120,
        spd: 142,
        radius: 50,
        xp: 1580,
        gold: 840,
      },
      dragon_wild_3: {
        name: 'Cinderbone, Surviving Sand Drake',
        nameZh: '🔥 殘存沙骸火龍・赤骨翼（建議 Lv.20+）',
        element: 'fire',
        level: 25,
        hp: 14200,
        dmg: 148,
        spd: 138,
        radius: 52,
        xp: 2200,
        gold: 1100,
      },
      dragon_wild_4: {
        name: 'Aurevolt, Desert Thunder Drake',
        nameZh: '⚡ 殘存荒沙雷龍・金電翼（建議 Lv.20+）',
        element: 'thunder',
        level: 26,
        hp: 15200,
        dmg: 156,
        spd: 148,
        radius: 52,
        xp: 2380,
        gold: 1180,
      },
      dragon_wild_5: {
        name: 'Pyroclast, Caldera Fire Drake',
        nameZh: '🔥 殘存煉獄紅蓮火龍（最強龍菁英）',
        element: 'fire',
        level: 28,
        hp: 19500,
        dmg: 185,
        spd: 144,
        radius: 54,
        xp: 3100,
        gold: 1480,
      },
      dragon_wild_6: {
        name: 'Tempestus, Caldera Thunder Drake',
        nameZh: '⚡ 殘存蒼穹古雷龍（最強龍菁英）',
        element: 'thunder',
        level: 28,
        hp: 19500,
        dmg: 185,
        spd: 152,
        radius: 54,
        xp: 3100,
        gold: 1480,
      },
      dragon_fire_guard: {
        name: 'Crimson Guard Drake (Fire)',
        nameZh: '🔥 龍王親衛・紅蓮火龍',
        element: 'fire',
        level: 28,
        hp: 88000,
        dmg: 195,
        spd: 142,
        radius: 48,
        xp: 3600,
        gold: 1800,
      },
      dragon_thunder_guard: {
        name: 'Azure Guard Drake (Thunder)',
        nameZh: '⚡ 龍王親衛・蒼雷古龍',
        element: 'thunder',
        level: 28,
        hp: 88000,
        dmg: 195,
        spd: 152,
        radius: 48,
        xp: 3600,
        gold: 1800,
      },
    };
    const dDef = dragonDefs[kind];
    if (dDef) {
      const dHpMult = isClassic ? 1.0 : 0.62;
      e = {
        id: nextId('dr'),
        kind,
        name: dDef.name,
        nameZh: dDef.nameZh,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: dDef.radius,
        hp: Math.round(dDef.hp * dHpMult),
        maxHp: Math.round(dDef.hp * dHpMult),
        damage: Math.round(dDef.dmg * (isClassic ? 1.0 : 0.65)),
        speed: dDef.spd,
        xpReward: dDef.xp,
        goldReward: dDef.gold,
        facing: Math.PI / 2,
        stateTimer: 1.5,
        attackCooldown: 0.75,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        isElite: true,
        isDragon: true,
        dragonUniqueId: kind,
        dragonElement: dDef.element,
        sentinelLevel: dDef.level,
        homeX: x,
        homeY: y,
        patrolTargetX: x,
        patrolTargetY: y,
        alerted: false,
      };
      // Global +50% Monster HP boost; S-Rank Wild Apex Dragons tuned to ~10% below Full S-Rank players!
      // (Guard Drakes stay calibrated at exact #3 S-Rank twin total = 264k!)
      const isWildDrake = kind.startsWith('dragon_wild_');
      e.hp = Math.round(e.hp * (isWildDrake ? 2.0 : 1.5));
      e.maxHp = e.hp;
      if (isWildDrake) {
        e.damage = Math.round(e.damage * 1.32);
      }
      this.enemies.push(e);
      return e;
    }

    switch (kind) {
      case 'slime':
        e = {
          id: nextId('en'),
          kind,
          name: 'Meadow Slime',
          nameZh: '草原史萊姆',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 18,
          hp: Math.round(98 * hpScale), // ~240 HP in classic (~10 hits at Lv.1!)
          maxHp: Math.round(98 * hpScale),
          damage: Math.round(17 * dmgScale), // ~41 dmg (~3 hits kills Lv.1!)
          speed: Math.round(98 * spdScale),
          xpReward: Math.round(30 * xpMult), // Exactly 5 Slimes = 150 XP = Lv.1 -> Lv.2 in Map 1!
          goldReward: Math.round(22 * xpMult),
          facing: 0,
          stateTimer: 0.9,
          attackCooldown: 0.45,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'boar':
        e = {
          id: nextId('en'),
          kind,
          name: 'Wild Boar',
          nameZh: '荒原野豬',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 22,
          hp: Math.round(196 * hpScale), // ~480 HP in classic!
          maxHp: Math.round(196 * hpScale),
          damage: Math.round(25 * dmgScale), // ~60 dmg (2 hits kills Lv.1-2!)
          speed: Math.round(138 * spdScale),
          xpReward: Math.round(55 * xpMult),
          goldReward: Math.round(42 * xpMult),
          facing: 0,
          stateTimer: 1.0,
          attackCooldown: 0.5,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'whirlwind_elite':
        e = {
          id: nextId('en'),
          kind,
          name: 'Whirlwind Marauder',
          nameZh: '旋風菁英掠奪者',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 27,
          hp: Math.round(780 * hpScale), // ~1,910 HP!
          maxHp: Math.round(780 * hpScale),
          damage: Math.round(34 * dmgScale), // ~82 dmg!
          speed: Math.round(126 * spdScale),
          xpReward: Math.round(135 * xpMult),
          goldReward: Math.round(120 * xpMult),
          facing: 0,
          stateTimer: 1.1,
          attackCooldown: 0.6,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
          whirlwindTimer: 0,
        };
        break;
      case 'chicken_minion':
        e = {
          id: nextId('en'),
          kind,
          name: 'Flock Chicken',
          nameZh: '狂暴護衛雞',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 17,
          hp: Math.round(390 * hpScale), // ~955 HP! Lethal flock guardians!
          maxHp: Math.round(390 * hpScale),
          damage: Math.round(24 * dmgScale), // ~58 dmg peck + feather dart!
          speed: Math.round(162 * spdScale),
          xpReward: 20,
          goldReward: 15,
          facing: 0,
          stateTimer: 0.8 + Math.random() * 1.4,
          attackCooldown: 0.55,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'green_guardian':
        e = {
          id: nextId('en'),
          kind,
          name: 'Green Guardian',
          nameZh: '綠樹守衛',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 28,
          hp: Math.round(820 * hpScale),
          maxHp: Math.round(820 * hpScale),
          damage: Math.round(36 * dmgScale),
          speed: Math.round(96 * spdScale),
          xpReward: 85,
          goldReward: 55,
          facing: 0,
          stateTimer: 0,
          attackCooldown: 0.68,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'earth_golem_elite':
        e = {
          id: nextId('en'),
          kind,
          name: 'Scarab Sentinel',
          nameZh: '聖甲蟲巨像菁英',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 36,
          hp: Math.round(2800 * hpScale),
          maxHp: Math.round(2800 * hpScale),
          damage: Math.round(44 * dmgScale),
          speed: Math.round(94 * spdScale),
          xpReward: Math.round(220 * xpMult),
          goldReward: Math.round(260 * xpMult),
          facing: 0,
          stateTimer: 1.3,
          attackCooldown: 0.85,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
        };
        break;
      case 'water_spirit':
        e = {
          id: nextId('en'),
          kind,
          name: 'Tidal Wisp',
          nameZh: '漩渦水靈',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 22,
          hp: Math.round(1150 * hpScale),
          maxHp: Math.round(1150 * hpScale),
          damage: Math.round(34 * dmgScale),
          speed: Math.round(118 * spdScale),
          xpReward: Math.round(95 * xpMult),
          goldReward: Math.round(95 * xpMult),
          facing: 0,
          stateTimer: 0,
          attackCooldown: 1.1,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'fire_imp':
        e = {
          id: nextId('en'),
          kind,
          name: 'Hall of Breath Imp',
          nameZh: '吐息之廳炎魔',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 24,
          hp: Math.round(2600 * hpScale),
          maxHp: Math.round(2600 * hpScale),
          damage: Math.round(44 * dmgScale),
          speed: Math.round(138 * spdScale),
          xpReward: Math.round(140 * xpMult),
          goldReward: Math.round(180 * xpMult),
          facing: 0,
          stateTimer: 0,
          attackCooldown: 0.9,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          regenPerSec: this.save.settings.difficulty === 'classic' ? 60 : 12,
        };
        break;
      case 'leprechaun_sheamus':
        e = {
          id: nextId('en'),
          kind,
          name: 'Lucky Sheamus',
          nameZh: '幸運矮精靈・希莫斯',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 22,
          hp: Math.round(920 * diffScale),
          maxHp: Math.round(920 * diffScale),
          damage: 28,
          speed: 155,
          xpReward: 260,
          goldReward: 320,
          facing: 0,
          stateTimer: 3.5,
          attackCooldown: 1.2,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
          speech: "Catch me if ye can!",
          speechTimer: 3.0,
        };
        break;
      case 'mist_jackal':
        e = {
          id: nextId('en'),
          kind,
          name: 'Mist Jackal Stalker',
          nameZh: '沙霧胡狼獵手',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 23,
          hp: Math.round(1450 * hpScale),
          maxHp: Math.round(1450 * hpScale),
          damage: Math.round(44 * dmgScale),
          speed: Math.round(148 * spdScale),
          xpReward: Math.round(310 * xpMult),
          goldReward: Math.round(290 * xpMult),
          facing: 0,
          stateTimer: 1.2,
          attackCooldown: 0.55,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
      case 'mist_scorpion':
        e = {
          id: nextId('en'),
          kind,
          name: 'Crystal Sand Scorpion',
          nameZh: '晶沙毒蠍菁英',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 28,
          hp: Math.round(2400 * hpScale),
          maxHp: Math.round(2400 * hpScale),
          damage: Math.round(54 * dmgScale),
          speed: Math.round(122 * spdScale),
          xpReward: Math.round(520 * xpMult),
          goldReward: Math.round(460 * xpMult),
          facing: 0,
          stateTimer: 1.6,
          attackCooldown: 1.4,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
        };
        break;
      case 'mist_reaper':
        e = {
          id: nextId('en'),
          kind,
          name: 'Mist Anubis Reaper',
          nameZh: '迷霧阿努比斯死神',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 32,
          hp: Math.round(3650 * hpScale),
          maxHp: Math.round(3650 * hpScale),
          damage: Math.round(66 * dmgScale),
          speed: Math.round(134 * spdScale),
          xpReward: Math.round(820 * xpMult),
          goldReward: Math.round(720 * xpMult),
          facing: 0,
          stateTimer: 1.9,
          attackCooldown: 0.75,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
        };
        break;
      case 'leprechaun_finn':
        e = {
          id: nextId('en'),
          kind,
          name: 'Grumbling Finn',
          nameZh: '暴躁矮精靈・芬恩',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 24,
          hp: Math.round(1050 * diffScale),
          maxHp: Math.round(1050 * diffScale),
          damage: 34,
          speed: 118,
          xpReward: 280,
          goldReward: 420,
          facing: 0,
          stateTimer: 2.5,
          attackCooldown: 1.4,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
          isElite: true,
          speech: 'Hands off me gold!',
          speechTimer: 3.0,
        };
        break;
      case 'leprechaun_decoy':
      default:
        e = {
          id: nextId('en'),
          kind: 'leprechaun_decoy',
          name: 'Sheamus Copy',
          nameZh: '矮精靈分身',
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 18,
          hp: 140,
          maxHp: 140,
          damage: 16,
          speed: 145,
          xpReward: 25,
          goldReward: 25,
          facing: 0,
          stateTimer: 0,
          attackCooldown: 1.0,
          hitFlash: 0,
          burnTimer: 0,
          burnDps: 0,
        };
        break;
    }
    // Global +50% Monster HP boost across ALL enemies; S-Rank wild elites tuned so Full S-Rank players hold ~10% 1v1 edge!
    const isSRankMob = getMonsterGrade(e) === 'S';
    e.hp = Math.round(e.hp * (isSRankMob ? 2.0 : 1.5));
    e.maxHp = e.hp;
    if (isSRankMob) {
      e.damage = Math.round(e.damage * 1.34);
    }
    this.enemies.push(e);
    return e;
  }

  public triggerJumpOrDodge(dirX?: number, dirY?: number): boolean {
    if (this.dead) return false;
    if (this.pz > 2 || this.jumpCooldown > 0) {
      // Steam-grade 160ms Input Buffering so rapid taps right before landing/CD end never drop!
      this.bufferedJumpTimer = 0.16;
      return false;
    }
    if (this.stamina < 22) return false;
    this.bufferedJumpTimer = 0;

    this.stamina -= 22;
    this.vz = 470; // High snappy jump arc to clear shockwaves, chasms & lava!
    this.pz = 2;
    this.invulnTimer = Math.max(this.invulnTimer, this.stats.dodgeIframes);
    this.dodgeWindowTimer = 0.28; // Tight skill window for Perfect Dodge counter!
    if (this.save.heroClass === 'assassin') {
      // Enhanced melee Assassin passive: dodging arms Shadow Ambush (1.85x Crit + 8% Max HP Heal)!
      this.shadowAmbushTimer = 2.5;
    }
    this.jumpCooldown = 0.46;

    const dx = dirX ?? this.moveInput.x;
    const dy = dirY ?? this.moveInput.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.1) {
      this.pFacing = Math.atan2(dy, dx);
      this.pvx = (dx / len) * (this.stats.moveSpeed * 1.48);
      this.pvy = (dy / len) * (this.stats.moveSpeed * 1.48);
    } else {
      this.pvx = Math.cos(this.pFacing) * (this.stats.moveSpeed * 1.2);
      this.pvy = Math.sin(this.pFacing) * (this.stats.moveSpeed * 1.2);
    }

    this.spawnBurst(this.px, this.py, '#fff59d', 8, 90);
    this.vfxQueue.push({
      type: 'dash',
      x: this.px,
      y: this.py,
      z: 6,
      facingLeft: Math.cos(this.pFacing) < 0,
      tier: this.stats.appearanceTier,
    });
    this.hooks.onPlaySfx('jump');
    return true;
  }

  public selectWeapon(w: WeaponId): boolean {
    if (w === 'egg_bazooka' && !this.save.unlockedEggBazooka) {
      this.addFloatingText(
        this.px,
        this.py - 38,
        this.save.settings.language === 'zh'
          ? '🔑 雞蛋火箭炮需輸入 Editor 指令碼解鎖！'
          : '🔑 Egg Bazooka requires Editor Secret Code!',
        '#ffd54f',
        14
      );
      return false;
    }
    this.save.activeWeapon = w;
    this.hooks.onPlaySfx('click');
    return true;
  }

  /** Strict UPPERCASE-ONLY secret code redemption: `ZXCV` unlocks Editor Mode, `ASDFG` unlocks Egg Bazooka! */
  public redeemEditorCode(
    rawCode: string
  ): { ok: boolean; kind?: 'editor' | 'bazooka'; msgZh: string; msgEn: string } {
    const clean = rawCode.trim();
    if (clean === 'ZXCV') {
      this.save.editorUnlocked = true;
      this.save.editorFreeRoam = true;
      this.spawnBurst(this.px, this.py, '#40c4ff', 32, 200);
      this.addFloatingText(
        this.px,
        this.py - 52,
        this.save.settings.language === 'zh'
          ? '🛠️ Editor 模式已解鎖！'
          : '🛠️ Editor Mode UNLOCKED!',
        '#40c4ff',
        18
      );
      this.hooks.onPlaySfx('victory');
      this.hooks.onSaveRequested();
      return {
        ok: true,
        kind: 'editor',
        msgZh: '✅ 已解鎖 Editor 模式！巡檢面板、自由傳送與試穿工具已開啟。',
        msgEn: '✅ Editor Mode unlocked! Inspector, Free-Roam & Wardrobe tools enabled.',
      };
    }
    if (clean === 'ASDFG') {
      this.save.unlockedEggBazooka = true;
      this.save.activeWeapon = 'egg_bazooka';
      this.spawnBurst(this.px, this.py, '#ffea00', 36, 220);
      this.addFloatingText(
        this.px,
        this.py - 52,
        this.save.settings.language === 'zh'
          ? '👑 專屬代碼驗證成功！解鎖最強神武【🥚 雞蛋火箭炮】！'
          : '👑 Secret Code Accepted! Ultimate 【🥚 Egg Bazooka】 UNLOCKED!',
        '#ffea00',
        18
      );
      this.hooks.onPlaySfx('victory');
      this.hooks.onSaveRequested();
      return {
        ok: true,
        kind: 'bazooka',
        msgZh: '✅ 驗證成功！已解鎖並裝備全遊戲最強神武【🥚 雞蛋火箭炮】！',
        msgEn: '✅ Verified! Ultimate 【🥚 Egg Bazooka】 unlocked & equipped!',
      };
    }
    this.hooks.onPlaySfx('clink');
    return {
      ok: false,
      msgZh: '❌ 代碼無效（專屬代碼必須全大寫）。',
      msgEn: '❌ Invalid code (secret codes must be UPPERCASE).',
    };
  }

  public isAttackingNow(): boolean {
    return (
      this.attackSwingTimer > 0 ||
      this.weaponRecoilTimer > 0 ||
      this.whirlwindTimer > 0 ||
      this.isCharging ||
      this.autoAttackHeld
    );
  }

  public usePotion(): boolean {
    if (this.dead || this.coopDowned || this.save.potions <= 0 || this.save.hp >= this.stats.maxHp) return false;
    if (this.isAttackingNow()) {
      this.addFloatingText(
        this.px,
        this.py - 38,
        this.save.settings.language === 'zh' ? '攻擊中無法補血!' : "Can't heal while attacking!",
        '#ff8a80',
        13
      );
      return false;
    }
    if (this.potionCooldown > 0) {
      this.addFloatingText(
        this.px,
        this.py - 36,
        this.save.settings.language === 'zh'
          ? `藥水冷卻 ${this.potionCooldown.toFixed(1)}s`
          : `Potion CD ${this.potionCooldown.toFixed(1)}s`,
        '#ffb74d',
        13
      );
      return false;
    }
    this.save.potions -= 1;
    this.potionCooldown = this.save.settings.difficulty === 'classic' ? 3.2 : 1.0;
    const heal = Math.round(this.stats.maxHp * 0.4 * this.stats.potionPower);
    this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
    this.addFloatingText(this.px, this.py - 34, `+${heal} HP`, '#69f0ae', 18);
    this.spawnBurst(this.px, this.py, '#ff5252', 14, 110);
    this.hooks.onPlaySfx('heal');
    return true;
  }

  public useChickenLeg(): boolean {
    if (this.dead || this.coopDowned || this.save.chickenLegs <= 0) return false;
    if (this.isAttackingNow()) {
      this.addFloatingText(
        this.px,
        this.py - 38,
        this.save.settings.language === 'zh' ? '攻擊中無法補血!' : "Can't heal while attacking!",
        '#ff8a80',
        13
      );
      return false;
    }
    this.save.chickenLegs -= 1;
    const heal = Math.round(this.stats.maxHp * 0.25 * this.stats.potionPower);
    this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
    this.stamina = this.stats.maxStamina;
    this.buffTimer = 10; // 10s purple Soul Haste/Might buff!
    this.addFloatingText(this.px, this.py - 36, `+${heal} HP · MIGHT!`, '#ce93d8', 16);
    this.spawnBurst(this.px, this.py, '#ce93d8', 14, 120);
    this.hooks.onPlaySfx('heal');
    return true;
  }

  public findAutoAimAngle(): number {
    // Manual aim (mouse cursor or twin-stick Attack Orb drag) takes full priority!
    if (this.aimAngle !== null) return this.aimAngle;
    // Skillful tighter assist radius (350px) so positioning & kiting matter!
    let bestDist = 350;
    let bestAngle = this.pFacing;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Math.atan2(e.y - this.py, e.x - this.px);
      }
    }
    if (this.boss && !this.boss.defeated && this.boss.shieldCount === 0) {
      const d = Math.hypot(this.boss.x - this.px, this.boss.y - this.py);
      if (d < bestDist + 160) {
        bestAngle = Math.atan2(this.boss.y - this.py, this.boss.x - this.px);
      }
    } else if (this.boss && !this.boss.defeated && this.enemies.length === 0) {
      const d = Math.hypot(this.boss.x - this.px, this.boss.y - this.py);
      if (d < 540) {
        bestAngle = Math.atan2(this.boss.y - this.py, this.boss.x - this.px);
      }
    }
    return bestAngle;
  }

  private consumeCounterMultiplier(): number {
    if (this.counterBuffTimer > 0) {
      this.counterBuffTimer = 0;
      const syn = getActiveBuildSynergy(this.save);
      if (syn.hasSet2) {
        const heal = Math.round(this.stats.maxHp * 0.08);
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
      }
      this.addFloatingText(
        this.px,
        this.py - 46,
        this.save.settings.language === 'zh'
          ? syn.hasSet2
            ? '⚡ 2件套反擊 2.1× (+8% HP)!'
            : '⚡ 反擊暴擊!'
          : '⚡ COUNTER!',
        '#00e5ff',
        16
      );
      return syn.hasSet2 ? 2.1 : 1.85;
    }
    return 1.0;
  }

  public hasUnlockedSkill(): boolean {
    return (
      this.save.defeatedBosses.length > 0 ||
      Boolean(this.save.editorFreeRoam) ||
      (this.save.equippedAshOfWar && this.save.equippedAshOfWar !== 'aow_default') ||
      (this.save.unlockedEggBazooka && this.save.activeWeapon === 'egg_bazooka')
    );
  }

  public hasUnlockedComboFinisher(): boolean {
    return this.save.defeatedBosses.length >= 2;
  }

  public performPrimaryAttack(): void {
    if (this.dead || this.coopDowned) return;
    if (this.attackCooldown > 0) {
      // 160ms Attack Input Buffering for buttery Steam ARPG combo feel!
      this.bufferedAttackTimer = 0.16;
      return;
    }
    this.bufferedAttackTimer = 0;
    const weapon = this.save.activeWeapon;
    const angle = this.findAutoAimAngle();
    this.pFacing = angle;
    const rage = this.getBerserkerRageBonuses();
    const haste = (this.buffTimer > 0 ? 1.25 : 1.0) * this.stats.attackSpeed * rage.atkSpdMult;

    // Lv.1 starts with PURE basic attacks only; defeating Boss #2 (Grandfather Gnarl) unlocks the Empowered 3-Hit Combo Finisher!
    this.comboStep = this.comboResetTimer > 0 ? (this.comboStep + 1) % 3 : 0;
    this.comboResetTimer = 1.15;
    const isFinisher = this.comboStep === 2 && this.hasUnlockedComboFinisher();
    const comboMult = isFinisher ? 1.42 : 1.0;
    const counterMult = this.consumeCounterMultiplier();
    this.lastAttackWasCounter = counterMult > 1;
    const physickAtkMult = (this.physickFlameTimer > 0 ? 1.3 : 1.0) * (this.bloodExultTimer > 0 ? 1.25 : 1.0);
    const rageAtk = rage.atkMult;
    const baseAtk =
      this.stats.attack *
      (this.buffTimer > 0 ? 1.2 : 1.0) *
      physickAtkMult *
      rageAtk *
      comboMult *
      counterMult;

    // 4-Piece Set Resonance Bonus: Every 3rd attack automatically unleashes a Golden Soul Arc Wave!
    if (this.comboStep === 2 && getActiveBuildSynergy(this.save).hasSet4) {
      this.projectiles.push({
        id: nextId('sw'),
        fromPlayer: true,
        x: this.px + Math.cos(angle) * 26,
        y: this.py + Math.sin(angle) * 26,
        vx: Math.cos(angle) * 640,
        vy: Math.sin(angle) * 640,
        radius: 14,
        damage: baseAtk * 1.15,
        color: '#ffd54f',
        glowColor: '#ffea00',
        kind: 'golden_orb',
        age: 0,
        maxAge: 1.2,
        pierceLeft: 3,
        hitIds: new Set(),
      });
    }

    const isSRankWeapon = this.save.equipped.weapon?.rarity === 'legendary';
    const isThirdHit = this.comboStep === 2;
    const isDragonWep = Boolean(this.save.equipped.weapon?.id.includes('dragon'));
    const isSaintessWep = Boolean(this.save.equipped.weapon?.id.includes('saintess'));

    if (weapon === 'sword') {
      // Attack Speed #3: Knight (0.26s)
      this.attackCooldown = (isFinisher ? 0.32 : 0.26) / haste;
      this.attackSwingTimer = isFinisher ? 0.25 : 0.2;
      this.attackSwingAngle = angle;
      this.swingDir = -this.swingDir;
      const range = (isFinisher ? 116 : 94) * (1 + this.stats.swordArcBonus);
      const dmg = baseAtk * 1.15 * this.stats.swordMult;
      this.applyMeleeArc(angle, range, isFinisher ? 2.35 : 1.9, dmg, isFinisher);
      this.vfxQueue.push({
        type: 'slash',
        x: this.px,
        y: this.py,
        angle,
        radius: range * 0.9,
        flipDir: this.swingDir < 0,
        isWhirlwind: false,
      });
      // S-Rank Sword Signature: Every 3rd basic attack unleashes a mid-range piercing Crescent Sword-Qi Wave!
      if (isSRankWeapon && isThirdHit) {
        const wCol = isSaintessWep ? '#fff59d' : isDragonWep ? '#ff6d00' : '#40c4ff';
        const gCol = isSaintessWep ? '#ffea00' : isDragonWep ? '#40c4ff' : '#80d8ff';
        this.projectiles.push({
          id: nextId('swq'),
          fromPlayer: true,
          x: this.px + Math.cos(angle) * 32,
          y: this.py + Math.sin(angle) * 32,
          vx: Math.cos(angle) * 560,
          vy: Math.sin(angle) * 560,
          radius: 24,
          damage: dmg * 0.95,
          color: wCol,
          glowColor: gCol,
          kind: 'sword_wave',
          age: 0,
          maxAge: 0.56,
          pierceLeft: 3,
          hitIds: new Set(),
        });
      }
      if (isFinisher) {
        this.spawnBurst(this.px + Math.cos(angle) * 44, this.py + Math.sin(angle) * 44, '#ffd54f', 10, 120);
      }
      this.hooks.onPlaySfx('sword');
    } else if (weapon === 'fire_staff') {
      // Attack Speed #6 (slowest cadence, highest single-hit arcane burst!): Mage (0.40s, 1.62x)
      this.attackCooldown = (isFinisher ? 0.46 : 0.4) / haste;
      this.weaponRecoilTimer = 0.28;
      const dmg = baseAtk * 1.62 * this.stats.staffMult;
      // Fire directly from the forward-pointed tip of the Mage's staff!
      const handDir = Math.cos(angle) < -0.15 ? -1 : 1;
      const staffTipX = this.px + handDir * 13 + Math.cos(angle) * 35;
      const staffTipY = this.py + 6 + Math.sin(angle) * 35;
      this.spawnBurst(staffTipX, staffTipY, isSaintessWep ? '#fff59d' : '#ffab40', 6, 85);
      // S-Rank Staff Signature: Spread multi-orbs on every shot + 3-orb homing starburst on every 3rd hit!
      const angles = isSRankWeapon
        ? isThirdHit
          ? [angle - 0.24, angle, angle + 0.24]
          : [angle - 0.11, angle + 0.11]
        : isFinisher
          ? [angle - 0.14, angle + 0.14]
          : [angle];
      for (const a of angles) {
        const isHomingShot = !isSRankWeapon || isThirdHit;
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: staffTipX,
          y: staffTipY,
          vx: Math.cos(a) * (isSRankWeapon && isThirdHit ? 590 : 540),
          vy: Math.sin(a) * (isSRankWeapon && isThirdHit ? 590 : 540),
          radius: isFinisher || (isSRankWeapon && isThirdHit) ? 13 : 11,
          damage: angles.length >= 3 ? dmg * 0.62 : angles.length === 2 ? dmg * 0.72 : dmg,
          color: isSaintessWep ? '#fff59d' : isDragonWep ? '#ff6d00' : '#ff9800',
          glowColor: isSaintessWep ? '#ffea00' : isDragonWep ? '#40c4ff' : '#ff3d00',
          kind: 'fireball',
          age: 0,
          maxAge: 1.5,
          pierceLeft: isSRankWeapon && isThirdHit ? 1 : 0,
          hitIds: new Set(),
          homing: isHomingShot,
          splashRadius: 54,
          burnDps: this.stats.staffBurnDps || Math.round(dmg * 0.25),
        });
      }
      this.hooks.onPlaySfx('cast');
    } else if (weapon === 'bow') {
      // Attack Speed #1 (FASTEST!): Archer (0.20s)
      this.attackCooldown = (isFinisher ? 0.24 : 0.2) / haste;
      this.weaponRecoilTimer = 0.16;
      const dmg = baseAtk * 0.92 * this.stats.bowMult;
      // S-Rank Bow Signature: Every shot fires a 3-arrow spread volley, AND every 3rd hit fires auto-homing arrows!
      const angles = isSRankWeapon
        ? [angle - 0.13, angle, angle + 0.13]
        : isFinisher
          ? [angle - 0.08, angle + 0.08]
          : [angle];
      for (const a of angles) {
        const autoHoming = isSRankWeapon && isThirdHit;
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 22,
          y: this.py + Math.sin(a) * 22,
          vx: Math.cos(a) * (autoHoming ? 780 : 740),
          vy: Math.sin(a) * (autoHoming ? 780 : 740),
          radius: autoHoming ? 10 : 8,
          damage: angles.length >= 3 ? dmg * 0.56 : angles.length === 2 ? dmg * 0.74 : dmg,
          color: autoHoming ? '#ffea00' : isFinisher ? '#80d8ff' : '#ffe082',
          glowColor: autoHoming ? '#40c4ff' : isFinisher ? '#40c4ff' : '#fff59d',
          kind: 'arrow',
          age: 0,
          maxAge: 1.35,
          pierceLeft: this.stats.bowPierce + (isFinisher || autoHoming ? 1 : 0),
          homing: autoHoming,
          hitIds: new Set(),
        });
      }
      this.hooks.onPlaySfx('bow');
    } else if (weapon === 'axe') {
      // Attack Speed #4: Berserker (0.31s full HP -> surges to 0.26s at 30% HP cap!)
      this.attackCooldown = (isFinisher ? 0.37 : 0.31) / haste;
      this.attackSwingTimer = isFinisher ? 0.28 : 0.24;
      this.attackSwingAngle = angle;
      this.swingDir = -this.swingDir;
      const range = isFinisher ? 124 : 104;
      const dmg = baseAtk * 1.05 * this.stats.axeMult;
      const bypassArmor = this.stats.axeArmorBreak >= 0.45 || isFinisher;
      this.applyMeleeArc(angle, range, isFinisher ? 2.5 : 2.15, dmg, bypassArmor);
      this.vfxQueue.push({
        type: 'slash',
        x: this.px,
        y: this.py,
        angle,
        radius: range * 0.95,
        flipDir: this.swingDir < 0,
        isWhirlwind: false,
      });
      // S-Rank Axe Signature: Every 3rd basic attack cleaves forward a mid-range Flame/Holy Shockwave Slash!
      if (isSRankWeapon && isThirdHit) {
        const aCol = isSaintessWep ? '#ffd54f' : '#ff5252';
        const gCol = isSaintessWep ? '#fff59d' : '#ff6d00';
        this.projectiles.push({
          id: nextId('axw'),
          fromPlayer: true,
          x: this.px + Math.cos(angle) * 34,
          y: this.py + Math.sin(angle) * 34,
          vx: Math.cos(angle) * 470,
          vy: Math.sin(angle) * 470,
          radius: 30,
          damage: dmg * 0.92,
          color: aCol,
          glowColor: gCol,
          kind: 'axe_wave',
          age: 0,
          maxAge: 0.62,
          pierceLeft: 4,
          hitIds: new Set(),
        });
      }
      if (isFinisher) {
        this.vfxQueue.push({
          type: 'explosion',
          x: this.px + Math.cos(angle) * 56,
          y: this.py + Math.sin(angle) * 56,
          radius: 72,
          kind: 'earth',
        });
      }
      this.addShake(isFinisher ? 7 : 4.5);
      this.hooks.onPlaySfx('boss_slam');
    } else if (weapon === 'holy_scepter') {
      // HOLY PRIESTESS DUAL-STANCE BASIC ATTACK:
      // - Heal/Protect Stance (保護補血模式): Lowest basic attack (0.82x) + every 3rd hit pulses +8% Max HP Holy Heal!
      // - Smite/Attack Stance (攻擊審判模式): Strong boosted basic attack (1.48x, 3rd hit 1.72x wider splash) with azure-gold bolts!
      // Attack Speed #5: Priest (0.35s)
      this.attackCooldown = (isFinisher ? 0.41 : 0.35) / haste;
      this.weaponRecoilTimer = 0.16;
      const isSmite = this.priestStance === 'smite';
      const stanceMult = isSmite ? (isThirdHit ? 1.72 : 1.48) : 0.82;
      const dmg = baseAtk * stanceMult * this.stats.scepterMult;
      const angles = isSRankWeapon && isThirdHit ? [angle - 0.2, angle, angle + 0.2] : [angle];
      for (const a of angles) {
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 24,
          y: this.py + Math.sin(a) * 24,
          vx: Math.cos(a) * (isSmite ? 660 : 580),
          vy: Math.sin(a) * (isSmite ? 660 : 580),
          radius: isThirdHit ? 14 : 11,
          damage: angles.length >= 3 ? dmg * 0.68 : dmg,
          color: isSmite ? '#fff59d' : '#e8f5e9',
          glowColor: isSmite ? '#40c4ff' : '#69f0ae',
          kind: 'holy_orb',
          age: 0,
          maxAge: 1.45,
          pierceLeft: isThirdHit ? 1 : 0,
          hitIds: new Set(),
          homing: true,
          splashRadius: isSmite && isThirdHit ? 82 : isThirdHit ? 58 : 38,
        });
      }
      if (isThirdHit && !isSmite) {
        const healAmt = Math.max(8, Math.round(this.stats.maxHp * 0.08 * (1 + this.stats.scepterHealBonus)));
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + healAmt);
        this.spawnBurst(this.px, this.py, '#69f0ae', 14, 130);
        this.addFloatingText(this.px, this.py - 36, `+${healAmt} ✨`, '#69f0ae', 15);
      }
      this.hooks.onPlaySfx('cast');
    } else if (weapon === 'daggers') {
      // Attack Speed #2: Shadow Assassin (0.22s) + Post-Dodge Shadow Ambush (1.85x Crit + 8% HP Heal)!
      this.attackCooldown = (isFinisher ? 0.26 : 0.22) / haste;
      this.attackSwingTimer = isFinisher ? 0.19 : 0.16;
      this.attackSwingAngle = angle;
      this.swingDir = -this.swingDir;
      const isAmbush = this.shadowAmbushTimer > 0;
      if (isAmbush) this.shadowAmbushTimer = 0;
      const range = isAmbush ? 104 : isFinisher ? 92 : 78;
      const dmg = baseAtk * 0.84 * this.stats.daggerMult * (isAmbush ? 1.85 : 1.0);
      this.applyMeleeArc(angle, range, isFinisher ? 2.2 : 1.85, dmg, isAmbush || isFinisher);
      this.vfxQueue.push({
        type: 'slash',
        x: this.px,
        y: this.py,
        angle,
        radius: range * 0.92,
        flipDir: this.swingDir < 0,
        isWhirlwind: false,
      });
      if (isAmbush) {
        const healAmt = Math.max(8, Math.round(this.stats.maxHp * 0.08));
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + healAmt);
        this.spawnBurst(this.px, this.py, '#e040fb', 14, 145);
        this.addFloatingText(
          this.px,
          this.py - 40,
          this.save.settings.language === 'zh' ? `🗡️ 暗影背刺！+${healAmt}` : `🗡️ AMBUSH! +${healAmt}`,
          '#ea80fc',
          15
        );
      }
      if (isSRankWeapon && isThirdHit) {
        this.projectiles.push({
          id: nextId('shw'),
          fromPlayer: true,
          x: this.px + Math.cos(angle) * 28,
          y: this.py + Math.sin(angle) * 28,
          vx: Math.cos(angle) * 620,
          vy: Math.sin(angle) * 620,
          radius: 22,
          damage: dmg * 0.9,
          color: '#e040fb',
          glowColor: '#80d8ff',
          kind: 'sword_wave',
          age: 0,
          maxAge: 0.56,
          pierceLeft: 3,
          hitIds: new Set(),
        });
      }
      this.hooks.onPlaySfx('slash');
    } else if (weapon === 'egg_bazooka') {
      // EDITOR SECRET CODE (`ASDFGH`) UNDISPUTED #1 STRONGEST WEAPON: Rapid Homing Colossal Golden Egg Rockets!
      this.attackCooldown = 0.2 / haste;
      this.weaponRecoilTimer = 0.18;
      const dmg = (baseAtk * 6.8 + 520) * this.stats.blastDamage;
      this.projectiles.push({
        id: nextId('pr'),
        fromPlayer: true,
        x: this.px + Math.cos(angle) * 26,
        y: this.py + Math.sin(angle) * 26,
        vx: Math.cos(angle) * 740,
        vy: Math.sin(angle) * 740,
        radius: 20,
        damage: dmg,
        color: '#fff8e1',
        glowColor: '#ffea00',
        kind: 'egg_rocket',
        age: 0,
        maxAge: 2.0,
        pierceLeft: 2,
        hitIds: new Set(),
        homing: true,
        splashRadius: 190,
        lifestealRatio: 0.16,
      });
      this.addShake(6);
      this.hooks.onPlaySfx('egg_launch');
    }
  }

  /** Class/weapon active skill cooldown (prevents infinite skill spamming while keeping skills impactful!). */
  public getSkillCooldownDuration(): number {
    const isAdminEgg = this.save.activeWeapon === 'egg_bazooka' && this.save.unlockedEggBazooka;
    if (isAdminEgg) return 1.8;
    const activeAow = this.save.equippedAshOfWar ?? 'aow_default';
    if (activeAow !== 'aow_default') return 6.0;
    const w = this.save.activeWeapon;
    if (w === 'sword') return 5.5;
    if (w === 'fire_staff') return 6.0;
    if (w === 'bow') return 5.0;
    if (w === 'axe') return 7.0;
    if (w === 'holy_scepter') return this.priestStance === 'heal' ? 8.5 : 6.0;
    if (w === 'daggers') return 6.5;
    return 6.0;
  }

  public performHoldSkill(): void {
    if (this.dead || this.coopDowned) return;
    const bossCount = this.save.defeatedBosses.length;
    if (!this.hasUnlockedSkill()) {
      this.addFloatingText(
        this.px,
        this.py - 46,
        this.save.settings.language === 'zh'
          ? '🔒 擊敗大 Boss ①【巨雞王】解鎖專屬大招！'
          : '🔒 Defeat Boss #1 (Big Cock) to unlock Weapon Skill!',
        '#ffd54f',
        14
      );
      this.performPrimaryAttack();
      return;
    }
    if (this.skillCooldown > 0) {
      if (this.skillCdToastCooldown <= 0) {
        this.skillCdToastCooldown = 0.55;
        const left = this.skillCooldown.toFixed(1);
        this.addFloatingText(
          this.px,
          this.py - 46,
          this.save.settings.language === 'zh' ? `⏳ 戰技冷卻中 ${left}s` : `⏳ Skill CD ${left}s`,
          '#b0bec5',
          14
        );
      }
      return;
    }
    const isAdminEgg = this.save.activeWeapon === 'egg_bazooka' && this.save.unlockedEggBazooka;
    ensureSteamUpgrades(this.save);
    const activeAow = !isAdminEgg ? (this.save.equippedAshOfWar ?? 'aow_default') : 'aow_default';
    const aowDef = ASHES_OF_WAR[activeAow];
    const stamCost = isAdminEgg ? 0 : activeAow !== 'aow_default' ? aowDef.staminaCost : bossCount >= 3 ? 16 : 24;
    if (this.stamina < stamCost) {
      this.performPrimaryAttack();
      return;
    }
    this.stamina -= stamCost;
    const cd = this.getSkillCooldownDuration();
    this.skillCooldown = cd;
    this.skillMaxCooldown = cd;
    const weapon = this.save.activeWeapon;
    const angle = this.findAutoAimAngle();
    this.pFacing = angle;
    const bossSkillTierMult = bossCount >= 4 ? 1.5 : bossCount >= 2 ? 1.28 : 1.0;
    const counterMult = this.consumeCounterMultiplier();
    this.lastAttackWasCounter = counterMult > 1;
    const physickAtkMult = (this.physickFlameTimer > 0 ? 1.3 : 1.0) * (this.bloodExultTimer > 0 ? 1.25 : 1.0);
    const baseAtk =
      this.stats.attack *
      (this.buffTimer > 0 ? 1.25 : 1.0) *
      physickAtkMult *
      bossSkillTierMult *
      counterMult;

    // ===== STEAM-GRADE SWAPPABLE ASHES OF WAR (戰灰技能!) =====
    if (activeAow !== 'aow_default') {
      this.executeAshOfWar(activeAow, angle, baseAtk);
      this.attackCooldown = 0.42;
      return;
    }

    if (weapon === 'sword') {
      // 360° GOLDEN HOLY SWORD WHIRLWIND (Triple Radiant Rings + 8 Orbiting Sword Afterimages!)
      this.whirlwindTimer = 0.48;
      this.invulnTimer = Math.max(this.invulnTimer, 0.28);
      const bonus = this.save.weaponPointsSpent['s_whirlwind'] ? 1.55 : 1.0;
      const dmg = baseAtk * 2.4 * this.stats.swordMult * this.stats.blastDamage * bonus;
      this.applyMeleeArc(angle, 146 * (1 + this.stats.swordArcBonus), Math.PI * 2, dmg, true);
      this.vfxQueue.push({ type: 'slash', x: this.px, y: this.py, angle, radius: 138, isWhirlwind: true });
      this.skillBursts.push({ kind: 'knight_whirl', x: this.px, y: this.py, angle, age: 0, maxAge: 0.65, radius: 152 });
      this.spawnBurst(this.px, this.py, '#ffd54f', 32, 220);
      this.spawnBurst(this.px, this.py, '#ffffff', 16, 175);
      this.addShake(8);
      this.hooks.onPlaySfx('whirlwind');
    } else if (weapon === 'fire_staff') {
      // CATACLYSM FIRE NOVA (Rotating Arcane Hexagram Magic Circle + 12 Homing Firebolts!)
      const count = this.save.weaponPointsSpent['f_meteor'] ? 12 : 8;
      const dmg = baseAtk * 1.75 * this.stats.staffMult * this.stats.blastDamage;
      for (let i = 0; i < count; i++) {
        const a = angle + (i / count) * Math.PI * 2;
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 20,
          y: this.py + Math.sin(a) * 20,
          vx: Math.cos(a) * 460,
          vy: Math.sin(a) * 460,
          radius: 14,
          damage: dmg,
          color: '#ff6d00',
          glowColor: '#ffea00',
          kind: 'fireball',
          age: 0,
          maxAge: 1.5,
          pierceLeft: 0,
          hitIds: new Set(),
          homing: true,
          splashRadius: 72,
          burnDps: (this.stats.staffBurnDps || 30) * 1.5,
        });
      }
      this.skillBursts.push({ kind: 'mage_nova', x: this.px, y: this.py, angle, age: 0, maxAge: 0.78, radius: 165 });
      this.spawnBurst(this.px, this.py, '#ff6d00', 34, 240);
      this.spawnBurst(this.px, this.py, '#ffea00', 18, 190);
      this.addShake(9);
      this.hooks.onPlaySfx('fire_roar');
    } else if (weapon === 'bow') {
      // SKYSTORM GALE ARROW BARRAGE (Luminous Gale Circle + Wind Ribbons + Piercing Fan Volley!)
      const arrows = this.save.weaponPointsSpent['b_volley'] ? 7 : 5;
      const spread = 0.76;
      const dmg = baseAtk * 1.45 * this.stats.bowMult * this.stats.blastDamage;
      for (let i = 0; i < arrows; i++) {
        const a = angle - spread / 2 + (spread * i) / (arrows - 1);
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 22,
          y: this.py + Math.sin(a) * 22,
          vx: Math.cos(a) * 780,
          vy: Math.sin(a) * 780,
          radius: 10,
          damage: dmg,
          color: '#80d8ff',
          glowColor: '#40c4ff',
          kind: 'arrow',
          age: 0,
          maxAge: 1.35,
          pierceLeft: this.stats.bowPierce + 1,
          hitIds: new Set(),
        });
      }
      this.skillBursts.push({ kind: 'archer_barrage', x: this.px, y: this.py, angle, age: 0, maxAge: 0.58, radius: 135 });
      this.spawnBurst(this.px, this.py, '#80d8ff', 24, 200);
      this.hooks.onPlaySfx('bow');
      this.addShake(6);
    } else if (weapon === 'axe') {
      // BERSERKER TITAN EARTHSHATTER (Crimson Seismic Star Fissures + Triple Shockwaves — balanced cooldown, no free heal orb spam!)
      this.whirlwindTimer = 0.44;
      this.invulnTimer = Math.max(this.invulnTimer, 0.18);
      const bonus = this.save.weaponPointsSpent['a_earthshatter'] ? 1.55 : 1.0;
      const dmg = baseAtk * 2.65 * this.stats.axeMult * this.stats.blastDamage * bonus;
      this.applyMeleeArc(angle, 158, Math.PI * 2, dmg, true);
      this.vfxQueue.push({ type: 'slash', x: this.px, y: this.py, angle, radius: 150, isWhirlwind: true });
      this.vfxQueue.push({
        type: 'explosion',
        x: this.px,
        y: this.py,
        radius: 148,
        kind: 'earth',
        spawnHealOrb: false,
      });
      this.skillBursts.push({ kind: 'berserker_quake', x: this.px, y: this.py, angle, age: 0, maxAge: 0.82, radius: 175 });
      this.spawnBurst(this.px, this.py, '#ff1744', 32, 230);
      this.spawnBurst(this.px, this.py, '#ff9100', 20, 180);
      this.addShake(12);
      this.hooks.onPlaySfx('explosion');
    } else if (weapon === 'holy_scepter') {
      // PRIESTESS DUAL-STANCE CONVERTER SKILL:
      // 1) Heal Stance (🕊️ 補血形態): Pure Sanctuary Mass Heal (38% HP + Spirit Allies Heal + 4.5s Holy Barrier + Heavenly Beams!)
      // 2) Smite Stance (⚡ 審判傷害形態): 5 Descending Celestial Lightning Pillars + 8-Way Sacred Starburst Volley!
      const hasCap = Boolean(this.save.weaponPointsSpent['p_sanctuary']);
      if (this.priestStance === 'heal') {
        const healAmt = Math.max(26, Math.round(this.stats.maxHp * 0.38 * (1 + this.stats.scepterHealBonus)));
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + healAmt);
        for (const al of this.allies) {
          al.hp = Math.min(al.maxHp, al.hp + Math.round(al.maxHp * 0.45));
        }
        this.holyBarrierTimer = hasCap ? 6.0 : 4.5;
        this.skillBursts.push({ kind: 'priest_heal', x: this.px, y: this.py, angle, age: 0, maxAge: 0.95, radius: 175 });
        this.spawnBurst(this.px, this.py, '#fff59d', 36, 220);
        this.spawnBurst(this.px, this.py, '#69f0ae', 20, 170);
        this.addFloatingText(
          this.px,
          this.py - 48,
          this.save.settings.language === 'zh' ? `🕊️ 天使聖域治癒！+${healAmt} HP・聖盾護體` : `🕊️ SANCTUARY HEAL! +${healAmt} HP`,
          '#69f0ae',
          17
        );
        this.addShake(5);
        this.hooks.onPlaySfx('heal');
      } else {
        const dmg = baseAtk * 3.85 * this.stats.scepterMult * this.stats.blastDamage * (hasCap ? 1.55 : 1.0);
        this.applyMeleeArc(angle, 195, Math.PI * 2, dmg, true);
        for (let i = 0; i < 8; i++) {
          const a = angle + (i / 8) * Math.PI * 2;
          this.projectiles.push({
            id: nextId('pr'),
            fromPlayer: true,
            x: this.px + Math.cos(a) * 24,
            y: this.py + Math.sin(a) * 24,
            vx: Math.cos(a) * 580,
            vy: Math.sin(a) * 580,
            radius: 15,
            damage: dmg * 0.48,
            color: '#fff9c4',
            glowColor: '#40c4ff',
            kind: 'holy_orb',
            age: 0,
            maxAge: 1.45,
            pierceLeft: 1,
            hitIds: new Set(),
            homing: true,
            splashRadius: 68,
          });
        }
        this.skillBursts.push({ kind: 'priest_smite', x: this.px, y: this.py, angle, age: 0, maxAge: 0.85, radius: 190 });
        this.spawnBurst(this.px, this.py, '#ffd54f', 36, 250);
        this.spawnBurst(this.px, this.py, '#40c4ff', 22, 210);
        this.addFloatingText(
          this.px,
          this.py - 48,
          this.save.settings.language === 'zh' ? '⚡ 天界聖雷審判！' : '⚡ CELESTIAL SMITE!',
          '#ffd54f',
          18
        );
        this.addShake(10);
        this.hooks.onPlaySfx('fire_roar');
      }
    } else if (weapon === 'daggers') {
      // ASSASSIN PHANTOM THOUSAND CUTS (4 Shadow Afterimages + Crisscrossing Neon Amethyst Slash Lasers + Heal!)
      const hasCap = Boolean(this.save.weaponPointsSpent['d_shadowstep']);
      const startX = this.px;
      const startY = this.py;
      this.whirlwindTimer = 0.42;
      this.invulnTimer = Math.max(this.invulnTimer, 0.58);
      this.shadowAmbushTimer = 2.5;
      const dashDist = 155;
      const nx = Math.max(60, Math.min(this.zoneDef.width - 60, this.px + Math.cos(angle) * dashDist));
      const ny = Math.max(60, Math.min(this.zoneDef.height - 60, this.py + Math.sin(angle) * dashDist));
      this.px = nx;
      this.py = ny;
      const dmg = baseAtk * 2.75 * this.stats.daggerMult * this.stats.blastDamage * (hasCap ? 1.65 : 1.0);
      this.applyMeleeArc(angle, 155, Math.PI * 2, dmg, true);
      const healAmt = Math.max(12, Math.round(this.stats.maxHp * (hasCap ? 0.22 : 0.1)));
      this.save.hp = Math.min(this.stats.maxHp, this.save.hp + healAmt);
      this.skillBursts.push({
        kind: 'assassin_cuts',
        x: this.px,
        y: this.py,
        fromX: startX,
        fromY: startY,
        angle,
        age: 0,
        maxAge: 0.72,
        radius: 162,
      });
      this.spawnBurst(this.px, this.py, '#e040fb', 34, 240);
      this.spawnBurst(this.px, this.py, '#80d8ff', 18, 200);
      this.addFloatingText(
        this.px,
        this.py - 44,
        this.save.settings.language === 'zh' ? `🌑 瞬影千刃斬！+${healAmt} HP` : `🌑 PHANTOM CUTS! +${healAmt} HP`,
        '#ea80fc',
        17
      );
      this.addShake(9);
      this.hooks.onPlaySfx('slash');
    } else if (weapon === 'egg_bazooka') {
      // EDITOR SECRET CODE (`ASDFGH`) ULTIMATE BARRAGE: 9 Homing Colossal Golden Egg Rockets obliterating everything!
      const eggs = 9;
      const spread = 1.05;
      const dmg = (baseAtk * 9.5 + 800) * this.stats.blastDamage;
      for (let i = 0; i < eggs; i++) {
        const a = angle - spread / 2 + (spread * i) / (eggs - 1);
        this.projectiles.push({
          id: nextId('pr'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 26,
          y: this.py + Math.sin(a) * 26,
          vx: Math.cos(a) * 760,
          vy: Math.sin(a) * 760,
          radius: 22,
          damage: dmg,
          color: '#fff9c4',
          glowColor: '#ffea00',
          kind: 'egg_rocket',
          age: 0,
          maxAge: 2.0,
          pierceLeft: 2,
          hitIds: new Set(),
          homing: true,
          splashRadius: 215,
          lifestealRatio: 0.2,
        });
      }
      this.addShake(14);
      this.hooks.onPlaySfx('egg_launch');
    }
    this.attackCooldown = 0.42;
  }

  /** Toggles Holy Priestess active skill between Heal Stance (補血形態) and Smite Stance (天罰傷害形態)! */
  public togglePriestStance(): 'heal' | 'smite' {
    this.priestStance = this.priestStance === 'heal' ? 'smite' : 'heal';
    const zh = this.save.settings.language === 'zh';
    this.spawnBurst(this.px, this.py, this.priestStance === 'heal' ? '#69f0ae' : '#ffd54f', 16, 145);
    this.addFloatingText(
      this.px,
      this.py - 46,
      this.priestStance === 'heal'
        ? zh
          ? '🕊️ 切換【聖療補血形態】'
          : '🕊️ Stance: HEAL'
        : zh
          ? '⚡ 切換【天罰傷害形態】'
          : '⚡ Stance: SMITE DMG',
      this.priestStance === 'heal' ? '#69f0ae' : '#ffd54f',
      16
    );
    this.hooks.onPlaySfx('unlock');
    return this.priestStance;
  }

  /** Safely retreats from any Boss / Dungeon arena back to its entrance portal in the Overworld (zero death penalty!). */
  public retreatFromBossArena(): boolean {
    if (this.zoneDef.isRegionOverworld) return false;
    const exitPortal = this.zoneDef.portals[0];
    this.coopMode = false;
    this.coopDowned = false;
    this.dead = false;
    this.telegraphs = [];
    this.projectiles = [];
    this.save.hp = Math.max(this.save.hp, Math.round(this.stats.maxHp * 0.5));
    if (exitPortal) {
      this.loadZone(exitPortal.targetZone, exitPortal.targetX, exitPortal.targetY);
    } else {
      this.loadZone('ashwood');
    }
    this.hooks.onPlaySfx('click');
    this.hooks.onSaveRequested();
    return true;
  }

  public tryInteract(): boolean {
    if (this.dead) return false;
    // 1. Pick up nearby loot
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      if (Math.hypot(l.x - this.px, l.y - this.py) < 80) {
        this.collectLoot(i);
        return true;
      }
    }
    // 1.5 Collect nearby active Story Gathering Node or Golden Seed!
    for (const node of getActiveStoryNodesForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(node.x - this.px, node.y - this.py) < 84) {
        this.collectStoryNode(node);
        return true;
      }
    }
    for (const seed of getActiveGoldenSeedsForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(seed.x - this.px, seed.y - this.py) < 84) {
        this.collectGoldenSeed(seed);
        return true;
      }
    }
    for (const mon of getMonumentsForZone(this.zoneDef.id)) {
      if (Math.hypot(mon.x - this.px, mon.y - this.py) < 90) {
        this.inspectLoreMonument(mon);
        return true;
      }
    }
    // 2. Talk to King Aldric / Princess Elia / Sir Vane / Seeress Luna / Veteran Bal / Bramble / Bounty Board / Forge Anvil / Site of Grace Campfire
    for (const p of this.props) {
      if (
        (p.kind === 'campfire' ||
          p.kind === 'npc_bramble' ||
          p.kind === 'npc_king' ||
          p.kind === 'npc_princess' ||
          p.kind === 'npc_vane' ||
          p.kind === 'npc_luna' ||
          p.kind === 'npc_bal' ||
          p.kind === 'bounty_board' ||
          p.kind === 'forge_anvil' ||
          p.kind === 'auction_house' ||
          p.kind === 'saintess_church' ||
          p.kind === 'blood_cult_sanctum' ||
          (p.kind === 'tent' && this.zoneDef.id === 'map_sunscar')) &&
        Math.hypot(p.x - this.px, p.y - this.py) < (p.kind === 'tent' || p.kind === 'auction_house' || p.kind === 'saintess_church' || p.kind === 'blood_cult_sanctum' ? 132 : 96)
      ) {
        if (p.kind === 'blood_cult_sanctum') {
          this.hooks.onInteractNpc('blood_cult');
          return true;
        }
        if (p.kind === 'saintess_church') {
          this.hooks.onInteractNpc('saintess');
          return true;
        }
        if (p.kind === 'auction_house') {
          this.hooks.onInteractNpc('auction_house');
          return true;
        }
        if (p.kind === 'tent' && this.zoneDef.id === 'map_sunscar') {
          this.hooks.onInteractNpc('desert_tent_woman');
          return true;
        }
        if (p.kind === 'campfire') {
          this.restAtSiteOfGrace();
          this.hooks.onRestAtGrace?.();
          return true;
        } else if (p.kind === 'npc_bramble') {
          this.onStoryNpcTalk('bramble');
          this.hooks.onInteractNpc('bramble');
        } else if (p.kind === 'npc_king') {
          this.onStoryNpcTalk('king');
          this.hooks.onInteractNpc('king');
        } else if (p.kind === 'npc_princess') {
          if (p.id === 'princess_suli_altar' && !this.save.defeatedBosses.includes('blood_lord')) {
            this.addFloatingText(
              this.px,
              this.py - 48,
              this.save.settings.language === 'zh'
                ? '🩸 雪莉公主被困喺鮮血獻祭台！先斬殺鮮血君王打破血陣！'
                : '🩸 Princess Sherry is sealed on the Blood Altar! Defeat Blood Lord Moghr first!',
              '#ff5252',
              15
            );
            this.hooks.onPlaySfx('clink');
            return true;
          }
          if (p.id === 'princess_captive' && !this.save.defeatedBosses.includes('cerberus')) {
            this.addFloatingText(
              this.px,
              this.py - 48,
              this.save.settings.language === 'zh'
                ? '⛓️ 艾莉婭公主懸吊喺半空牢籠！先擊敗三頭地獄犬解救佢！'
                : '⛓️ Princess Elia is suspended high above! Defeat Cerberus to free her!',
              '#80d8ff',
              15
            );
            this.hooks.onPlaySfx('clink');
            return true;
          }
          this.onStoryNpcTalk('princess');
          this.hooks.onInteractNpc('princess');
        } else if (p.kind === 'npc_vane') {
          this.onStoryNpcTalk('vane');
          this.hooks.onInteractNpc('vane');
        } else if (p.kind === 'npc_luna') {
          this.onStoryNpcTalk('luna');
          this.hooks.onInteractNpc('luna');
        } else if (p.kind === 'npc_bal') {
          this.onStoryNpcTalk('bal');
          this.hooks.onInteractNpc('bal');
        } else if (p.kind === 'bounty_board') {
          this.hooks.onInteractNpc('bounty_board');
        } else {
          this.onStoryForgeInteract();
          this.hooks.onInteractNpc('forge_anvil');
        }
        return true;
      }
    }
    // 2.5 Ashwood High-Tier Co-op Raid Rift Portal (Requires >= 2 Main Story Chapters cleared, bypassed in Editor Free Roam!)
    if (
      this.zoneDef.id === 'ashwood' &&
      Math.hypot(ASHWOOD_COOP_RIFT.x - this.px, ASHWOOD_COOP_RIFT.y - this.py) < 92
    ) {
      const coopLock = this.save.editorFreeRoam
        ? null
        : getCoopLockReason(this.save, this.save.settings.language);
      if (coopLock) {
        this.addFloatingText(this.px, this.py - 46, coopLock, '#ff8a80', 14);
        this.hooks.onPlaySfx('clink');
        return true;
      }
      this.onCoopInteractPortal?.();
      return true;
    }
    // 3. Portals (Souls-like Boss Fog-Wall Lock: cannot leave Boss arena until Boss is defeated or player dies & respawns at Camp!)
    const bossArenaLocked =
      !this.zoneDef.isRegionOverworld &&
      Boolean(this.boss && !this.boss.defeated) &&
      !this.save.editorFreeRoam;
    for (const portal of this.zoneDef.portals) {
      if (Math.hypot(portal.x - this.px, portal.y - this.py) < portal.radius + 24) {
        if (bossArenaLocked) {
          this.addFloatingText(
            this.px,
            this.py - 46,
            this.save.settings.language === 'zh'
              ? '🌫️ Boss 霧門已封印！唯有擊敗 Boss 或戰敗返回營地！'
              : '🌫️ Fog Wall Sealed! Defeat the Boss or fall in battle!',
            '#ff8a80',
            15
          );
          this.hooks.onPlaySfx('clink');
          return true;
        }
        if (
          portal.requiresClearEnemies &&
          !this.save.editorFreeRoam &&
          this.enemies.length > 0
        ) {
          this.addFloatingText(
            this.px,
            this.py - 46,
            this.save.settings.language === 'zh'
              ? `🔒 先擊敗本區雙龍（剩餘 ${this.enemies.length} 條）即可開啟古龍皇傳送門！`
              : `🔒 Defeat remaining ${this.enemies.length} Dragons to unlock the Dragon King Portal!`,
            '#ffab40',
            15
          );
          this.hooks.onPlaySfx('clink');
          return true;
        }
        if (
          portal.hiddenUntilBoss &&
          !this.save.editorFreeRoam &&
          !this.save.defeatedBosses.includes(portal.hiddenUntilBoss)
        ) {
          this.addFloatingText(
            this.px,
            this.py - 46,
            this.save.settings.language === 'zh'
              ? '？？？……無名古陣沉睡中，似在等待某位終局君王隕落嘅氣息…'
              : '??? ...This nameless seal slumbers until a dark monarch falls...',
            '#b0bec5',
            15
          );
          this.hooks.onPlaySfx('clink');
          return true;
        }
        const lockMsg =
          this.coopMode || this.save.editorFreeRoam
            ? null
            : getBossZoneLockReason(
                portal.targetZone,
                this.save.defeatedBosses,
                this.save.settings.language,
                this.save.storyProgress
              );
        if (lockMsg) {
          this.addFloatingText(this.px, this.py - 46, lockMsg, '#ff8a80', 15);
          this.hooks.onPlaySfx('clink');
          return true;
        }
        this.loadZone(portal.targetZone, portal.targetX, portal.targetY);
        this.hooks.onSaveRequested();
        return true;
      }
    }
    return false;
  }

  public getNearbyInteractLabel(): string | null {
    const zh = this.save.settings.language === 'zh';
    for (const node of getActiveStoryNodesForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(node.x - this.px, node.y - this.py) < 86) {
        return zh ? `[E] ✨ 採集主線材料：${node.labelZh}` : `[E] ✨ Gather: ${node.label}`;
      }
    }
    for (const seed of getActiveGoldenSeedsForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(seed.x - this.px, seed.y - this.py) < 86) {
        return zh ? `[E] 🌱 拾取【${seed.labelZh}】(+2紅水上限)` : `[E] 🌱 Collect Golden Seed (+2 Flasks)`;
      }
    }
    for (const mon of getMonumentsForZone(this.zoneDef.id)) {
      if (Math.hypot(mon.x - this.px, mon.y - this.py) < 90) {
        return zh ? `[E] 🗿 閱讀古戰場劍碑：${mon.titleZh}` : `[E] 🗿 Read ${mon.titleEn}`;
      }
    }
    for (const p of this.props) {
      const talkRange = p.kind === 'tent' || p.kind === 'auction_house' || p.kind === 'saintess_church' || p.kind === 'blood_cult_sanctum' ? 132 : 96;
      if (Math.hypot(p.x - this.px, p.y - this.py) < talkRange) {
        if (p.kind === 'blood_cult_sanctum') {
          return zh ? '[E] 🩸 進入血教赤月聖殿（陣營叛變／效忠抉擇）' : '[E] 🩸 Enter Blood Cult Sanctum (Faction Choice)';
        }
        if (p.kind === 'saintess_church') {
          return zh ? '[E] ⛪ 進入聖女教堂 · 塞蕾絲聖女長篇任務（S級聖女套裝）' : '[E] ⛪ Enter Saintess Church (S-Rank Saintess Set)';
        }
        if (p.kind === 'auction_house') {
          return zh ? '[E] 🏛️ 進入落櫻拍賣行（拍賣師交易）' : '[E] 🏛️ Enter Sakura Auction House';
        }
        if (p.kind === 'tent' && this.zoneDef.id === 'map_sunscar') {
          return zh ? '[E] ⛺ 進入帳篷 · 神秘女子問答（答中送隨機 A級裝備）' : '[E] ⛺ Enter Tent · Mystery Woman Riddle (Random A-Rank Gear)';
        }
        if (p.kind === 'campfire') return zh ? '[E] 🔥 賜福休息（補滿紅水／骨灰／靈藥）' : '[E] 🔥 Rest at Site of Grace';
        if (p.kind === 'npc_king') return zh ? '[E] 👑 拜見衰王・阿爾德里克（殘破王座）' : '[E] 👑 Speak with Fallen King Aldric';
        if (p.kind === 'npc_vane') return zh ? '[E] 🪶 與斷羽騎士・維恩對話（主線／支線）' : '[E] 🪶 Talk to Sir Vane';
        if (p.kind === 'npc_luna') return zh ? '[E] 🌙 與盲眼星見女・露娜對話（主線／支線）' : '[E] 🌙 Talk to Seeress Luna';
        if (p.kind === 'npc_bal') return zh ? '[E] ⚒️ 與鑄鐵老兵・巴爾對話（主線／支線）' : '[E] ⚒️ Talk to Veteran Bal';
        if (p.kind === 'npc_princess') {
          if (p.id === 'princess_suli_altar') {
            if (!this.save.defeatedBosses.includes('blood_lord')) {
              return zh
                ? '🩸 獻祭台上的雪莉公主（先斬殺鮮血君王解封！）'
                : '🩸 Princess Sherry on Sacrifice Altar (Defeat Blood Lord first!)';
            }
            return zh
              ? '[E] 👸 解救祭壇上的雪莉公主！'
              : '[E] 👸 Rescue Princess Sherry on the Altar!';
          }
          if (p.id === 'princess_captive' && !this.save.defeatedBosses.includes('cerberus')) {
            return zh
              ? '⛓️ 艾莉婭公主被吊喺半空！先擊敗三頭地獄犬解救'
              : '⛓️ Princess Elia is suspended overhead — Defeat Cerberus!';
          }
          const saved =
            this.save.defeatedBosses.includes('cerberus') &&
            Boolean(this.save.storyProgress?.flags?.princessSavedByNeedle);
          return saved
            ? zh
              ? '[E] 👸 與艾莉婭公主對話（領取星月祝福）'
              : '[E] 👸 Talk to Princess Elia (Blessing)'
            : zh
              ? '[E] 👸 與薪火公主・艾莉婭對話'
              : '[E] 👸 Talk to Kindling Princess Elia';
        }
        if (p.kind === 'npc_bramble') return zh ? '[E] 與賜福引路人布蘭布爾對話' : '[E] Talk to Bramble';
        if (p.kind === 'bounty_board') return zh ? '[E] 查看懸賞佈告欄' : '[E] Inspect Bounty Board';
        if (p.kind === 'forge_anvil') return zh ? '[E] 營地鍛造' : '[E] Camp Forge';
      }
    }
    if (
      this.zoneDef.id === 'ashwood' &&
      Math.hypot(ASHWOOD_COOP_RIFT.x - this.px, ASHWOOD_COOP_RIFT.y - this.py) < 92
    ) {
      const coopLock = this.save.editorFreeRoam ? null : getCoopLockReason(this.save, zh ? 'zh' : 'en');
      if (coopLock) return coopLock;
      return zh ? '[E] 開啟高階組隊副本傳送門' : '[E] Open High-Tier Co-op Rift';
    }
    const bossArenaLockedLabel =
      !this.zoneDef.isRegionOverworld &&
      Boolean(this.boss && !this.boss.defeated) &&
      !this.save.editorFreeRoam;
    for (const portal of this.zoneDef.portals) {
      if (Math.hypot(portal.x - this.px, portal.y - this.py) < portal.radius + 28) {
        if (bossArenaLockedLabel) {
          return zh ? '🌫️ 霧門已封印（擊敗 Boss 方可離開）' : '🌫️ Fog Wall Sealed (Defeat Boss)';
        }
        if (
          portal.requiresClearEnemies &&
          !this.save.editorFreeRoam &&
          this.enemies.length > 0
        ) {
          return zh
            ? `🔒 傳送門封印中（先擊敗本區剩餘 ${this.enemies.length} 條古龍！）`
            : `🔒 Portal Sealed (Slay ${this.enemies.length} Dragons first!)`;
        }
        if (
          portal.hiddenUntilBoss &&
          !this.save.editorFreeRoam &&
          !this.save.defeatedBosses.includes(portal.hiddenUntilBoss)
        ) {
          return zh
            ? `[E] 調查：${portal.anonymousLabelZh ?? '？？？'}`
            : `[E] Inspect: ${portal.anonymousLabel ?? '???'}`;
        }
        const lockMsg =
          this.coopMode || this.save.editorFreeRoam
            ? null
            : getBossZoneLockReason(
                portal.targetZone,
                this.save.defeatedBosses,
                zh ? 'zh' : 'en',
                this.save.storyProgress
              );
        if (lockMsg) return lockMsg;
        return zh ? `[E] 進入：${portal.labelZh}` : `[E] Enter: ${portal.label}`;
      }
    }
    return null;
  }

  public update(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.time += dt;
    this.save.playTimeSec += dt;

    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - dt * 28);
    this.camKickX *= Math.pow(0.0005, dt);
    this.camKickY *= Math.pow(0.0005, dt);
    if (this.hitLagTimer > 0) {
      this.hitLagTimer = Math.max(0, this.hitLagTimer - dt);
      return;
    }

    if (this.dead) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.dead = false;
        this.save.hp = this.stats.maxHp;
        this.stamina = this.stats.maxStamina;
        const respawnZone: ZoneId =
          this.zoneDef.isRegionOverworld
            ? this.zoneDef.id
            : this.zoneDef.id === 'elder_forest' || this.zoneDef.id === 'shrine_fox'
              ? 'map_blossom'
              : this.zoneDef.id === 'temple_earth' || this.zoneDef.id === 'catacomb_crypt' || this.zoneDef.id === 'pyramid_pharaoh'
                ? 'map_sunscar'
                : this.zoneDef.id === 'temple_fire' || this.zoneDef.id === 'evergaol_blood'
                  ? 'map_caldera'
                  : this.zoneDef.id === 'dragon_sanctum' || this.zoneDef.id === 'dragon_throne'
                    ? 'map_blossom'
                    : 'ashwood';
        this.loadZone(respawnZone);
      }
      if (!this.dead && this.boss && !this.boss.defeated) {
      if (this.boss.bloodPools && this.pz < 12) {
        for (const pool of this.boss.bloodPools) {
          if (pool.tickTimer <= 0 && Math.hypot(this.px - pool.x, this.py - pool.y) < pool.radius) {
            pool.tickTimer = 0.65;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 32 : 16, false);
            this.addFloatingText(this.px, this.py - 36, '🩸 血池灼燒!', '#ff5252', 14);
          }
        }
      }
      if (this.boss.tornadoes && this.pz < 20) {
        for (const tor of this.boss.tornadoes) {
          if (tor.hitTimer <= 0 && Math.hypot(this.px - tor.x, this.py - tor.y) < tor.radius + 14) {
            tor.hitTimer = 0.55;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 36 : 18, false);
            this.addFloatingText(this.px, this.py - 36, '🌪️ 龍捲風撕裂!', '#80d8ff', 14);
          }
        }
      }
      if (this.boss.deathDome && this.boss.deathDome.tickTimer <= 0) {
        const dd = this.boss.deathDome;
        if (Math.hypot(this.px - dd.x, this.py - dd.y) < dd.radius + 10) {
          dd.tickTimer = 0.42;
          this.damagePlayer(this.save.settings.difficulty === 'classic' ? 42 : 20, false);
          this.addFloatingText(this.px, this.py - 38, '💀 命定之死萬刃割裂!', '#ff1744', 15);
        }
      }
      if (this.boss.necroSkulls && this.boss.necroSkulls.length > 0) {
        for (let si = this.boss.necroSkulls.length - 1; si >= 0; si--) {
          const sk = this.boss.necroSkulls[si];
          if (Math.hypot(this.px - sk.x, this.py - sk.y) < 30 && this.pz < 18) {
            this.boss.necroSkulls.splice(si, 1);
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 46 : 22, false);
            this.addFloatingText(this.px, this.py - 38, '💀 死靈顱骨噬魂!', '#00e676', 15);
          }
        }
      }
      if (this.boss.solarBeam && this.boss.solarBeam.tickTimer <= 0) {
        const sb = this.boss.solarBeam;
        const bx = this.boss.x;
        const by = this.boss.y;
        const beamAngles = sb.twin ? [sb.angle, sb.angle + Math.PI] : [sb.angle];
        for (const ang of beamAngles) {
          const ex = bx + Math.cos(ang) * sb.length;
          const ey = by + Math.sin(ang) * sb.length;
          const segDx = ex - bx;
          const segDy = ey - by;
          const tProj = Math.max(0, Math.min(1, ((this.px - bx) * segDx + (this.py - by) * segDy) / (sb.length * sb.length)));
          const nearX = bx + segDx * tProj;
          const nearY = by + segDy * tProj;
          if (Math.hypot(this.px - nearX, this.py - nearY) < 28) {
            sb.tickTimer = 0.45;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 54 : 26, false);
            this.addFloatingText(this.px, this.py - 38, '☀️ 日晷光束灼傷!', '#ffea00', 15);
            break;
          }
        }
      }
    }

    this.updateParticlesAndTexts(dt);
      return;
    }

    // Cooldowns & regen
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dodgeWindowTimer > 0) this.dodgeWindowTimer = Math.max(0, this.dodgeWindowTimer - dt);
    if (this.counterBuffTimer > 0) this.counterBuffTimer = Math.max(0, this.counterBuffTimer - dt);
    if (this.holyBarrierTimer > 0) this.holyBarrierTimer = Math.max(0, this.holyBarrierTimer - dt);
    if (this.shadowAmbushTimer > 0) this.shadowAmbushTimer = Math.max(0, this.shadowAmbushTimer - dt);
    for (let i = this.skillBursts.length - 1; i >= 0; i--) {
      this.skillBursts[i].age += dt;
      if (this.skillBursts[i].age >= this.skillBursts[i].maxAge) {
        this.skillBursts.splice(i, 1);
      }
    }
    if (this.comboResetTimer > 0) this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.potionCooldown > 0) this.potionCooldown = Math.max(0, this.potionCooldown - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillCdToastCooldown > 0) this.skillCdToastCooldown = Math.max(0, this.skillCdToastCooldown - dt);
    if (this.lifestealCooldown > 0) this.lifestealCooldown = Math.max(0, this.lifestealCooldown - dt);
    if (this.attackSwingTimer > 0) this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
    if (this.weaponRecoilTimer > 0) this.weaponRecoilTimer = Math.max(0, this.weaponRecoilTimer - dt);
    if (this.whirlwindTimer > 0) this.whirlwindTimer = Math.max(0, this.whirlwindTimer - dt);
    if (this.jumpCooldown > 0) this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    if (this.buffTimer > 0) this.buffTimer = Math.max(0, this.buffTimer - dt);
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.frostSlowTimer > 0) this.frostSlowTimer = Math.max(0, this.frostSlowTimer - dt);
    if (this.charmTimer > 0) {
      this.charmTimer = Math.max(0, this.charmTimer - dt);
      if (this.boss && !this.boss.defeated) {
        const cdx = this.boss.x - this.px;
        const cdy = this.boss.y - this.py;
        const cd = Math.hypot(cdx, cdy);
        if (cd > 58) {
          this.px += (cdx / cd) * 125 * dt;
          this.py += (cdy / cd) * 125 * dt;
        }
      }
    }
    if (this.bloodExultTimer > 0) this.bloodExultTimer = Math.max(0, this.bloodExultTimer - dt);
    if (this.physickFlameTimer > 0) this.physickFlameTimer = Math.max(0, this.physickFlameTimer - dt);
    if (this.physickHasteTimer > 0) this.physickHasteTimer = Math.max(0, this.physickHasteTimer - dt);
    if (this.bufferedJumpTimer > 0) {
      this.bufferedJumpTimer = Math.max(0, this.bufferedJumpTimer - dt);
      if (this.pz <= 2 && this.jumpCooldown <= 0 && this.stamina >= 22) {
        this.triggerJumpOrDodge();
      }
    }
    if (this.bufferedAttackTimer > 0) {
      this.bufferedAttackTimer = Math.max(0, this.bufferedAttackTimer - dt);
      if (this.attackCooldown <= 0 && !this.isCharging) {
        this.performPrimaryAttack();
      }
    }
    if (this.boss && !this.boss.defeated && this.boss.frostDebuffTimer && this.boss.frostDebuffTimer > 0) {
      this.boss.frostDebuffTimer = Math.max(0, this.boss.frostDebuffTimer - dt);
    }
    // Boss super-armor poise naturally recovers over time so casual hits can NEVER chain-stagger Bosses!
    if (this.boss && !this.boss.defeated && !(this.boss.stunTimer && this.boss.stunTimer > 0) && this.boss.poise && this.boss.poise > 0) {
      this.boss.poise = Math.max(0, this.boss.poise - 14 * dt);
    }
    if (this.physickRegenTimer > 0) {
      this.physickRegenTimer = Math.max(0, this.physickRegenTimer - dt);
      if (this.save.hp < this.stats.maxHp) {
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + this.stats.maxHp * 0.04 * dt);
      }
    }
    if (this.portalLockToastCd > 0) this.portalLockToastCd = Math.max(0, this.portalLockToastCd - dt);

    // Continuous Move-While-Attacking (Strafe-Kite fire when Attack/Twin-Stick held!)
    if (this.autoAttackHeld && !this.isCharging && !this.coopDowned && this.attackCooldown <= 0) {
      this.performPrimaryAttack();
    }

    const stamRegen = (28 + (this.stats.maxStamina - 100) * 0.28) * (this.physickHasteTimer > 0 ? 2.0 : 1.0);
    this.stamina = Math.min(this.stats.maxStamina, this.stamina + stamRegen * dt);

    // Campfire gentle healing on ALL 4 Independent Region Maps (only when out of immediate combat!)
    if (
      this.zoneDef.safeCamp &&
      Math.hypot(this.px - this.zoneDef.safeCamp.x, this.py - this.zoneDef.safeCamp.y) < 175
    ) {
      const threatNear = this.enemies.some((en) => Math.hypot(en.x - this.px, en.y - this.py) < 220);
      if (!threatNear && this.save.hp < this.stats.maxHp) {
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + 24 * dt);
      }
    }

    // Overworld gradual monster + Mid-Tier Elite respawn on all 4 doubled 5600x4200 Region Maps!
    // (High-Tier Field Sentinels & Wild Surviving Dragons NEVER respawn once slain!)
    if (this.zoneDef.isRegionOverworld) {
      const baseAlive = this.enemies.filter((en) => !en.isSentinel && !en.isDragon && !en.isElite).length;
      const midTarget = this.zoneDef.midEliteConfig?.count ?? 0;
      const midAlive = this.enemies.filter((en) => !en.isSentinel && !en.isDragon && Boolean(en.isElite)).length;
      if (baseAlive < 20 || midAlive < midTarget) {
        this.overworldRespawnTimer += dt;
        if (this.overworldRespawnTimer >= 18) {
          this.overworldRespawnTimer = 0;
          let spawned = 0;
          for (const sp of this.zoneDef.enemySpawns) {
            if (sp.kind.startsWith('dragon_')) continue;
            if (spawned >= 4) break;
            if (Math.hypot(sp.x - this.px, sp.y - this.py) < 640) continue;
            const occupied = this.enemies.some((en) => Math.hypot(en.x - sp.x, en.y - sp.y) < 160);
            if (!occupied) {
              this.spawnEnemy(sp.kind, sp.x, sp.y);
              spawned += 1;
            }
          }
          // Respawn slain Mid-Tier Elites randomly up to target count (~10 per map)
          const needMid = Math.min(3, Math.max(0, midTarget - midAlive));
          for (let m = 0; m < needMid; m++) {
            this.spawnRandomMidElite(this.zoneDef, true);
          }
        }
      }
    }

    // Open-World Random Events & Interactive Main Story Trials!
    this.updateWorldEvents(dt);
    this.updateStoryTrials(dt);

    // Charge tracking
    if (this.isCharging) {
      this.chargeRatio = Math.min(1, this.chargeRatio + dt * 2.1);
    } else {
      this.chargeRatio = Math.max(0, this.chargeRatio - dt * 4);
    }

    // Movement + Jump physics
    this.updatePlayerMovement(dt);

    // Zone Puzzles & Traps
    this.updatePuzzlesAndTraps(dt);

    // Rainbow Leprechaun Event in Ashwood Meadow!
    this.updateRainbowEvent(dt);

    // Enemies & Spirit Ash Allies
    this.updateEnemies(dt);
    this.updateAllies(dt);

    // Boss
    if (this.boss) {
      updateBossAI(this.boss, dt, this.getBossContext());
    }

    // Auto-collect nearby Golden Seeds when walking right over them!
    for (const seed of getActiveGoldenSeedsForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(seed.x - this.px, seed.y - this.py) < 52) {
        this.collectGoldenSeed(seed);
      }
    }

    // Projectiles & Telegraphs
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);

    // Auto-absorb ALL non-gear drops (gold, potions, chicken legs) straight into the player from ANY distance!
    // Gear items remain cleanly on the ground for the player to walk up and collect.
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      l.age += dt;
      const dx = this.px - l.x;
      const dy = this.py - l.y;
      const d = Math.hypot(dx, dy);
      if (l.kind !== 'gear' && l.kind !== 'ash') {
        if (l.age > 0.16 && d > 1) {
          const pullSpeed = Math.min(1040, 380 + l.age * 620);
          const step = Math.min(d, pullSpeed * dt);
          l.x += (dx / d) * step;
          l.y += (dy / d) * step;
        }
        if (d < 48 || l.age > 2.2) {
          this.collectLoot(i);
        }
        continue;
      }
      if (d < 48 && l.age > 0.25) {
        this.collectLoot(i);
      }
    }
    // Hard anti-lag safety caps on projectiles & telegraphs
    if (this.projectiles.length > 90) {
      this.projectiles.splice(0, this.projectiles.length - 90);
    }
    if (this.telegraphs.length > 28) {
      this.telegraphs.splice(0, this.telegraphs.length - 28);
    }

    // Auto-collect nearby active Story Gathering Nodes when walking right onto them!
    for (const node of getActiveStoryNodesForZone(this.save, this.zoneDef.id)) {
      if (Math.hypot(node.x - this.px, node.y - this.py) < 52) {
        this.collectStoryNode(node);
      }
    }

    // Auto-enter portal if walking right onto its center (after 1.2s grace, enforcing Fog Wall + Story + Boss Order!)
    if (this.time > 1.2) {
      const bossFogLocked =
        !this.zoneDef.isRegionOverworld &&
        Boolean(this.boss && !this.boss.defeated) &&
        !this.save.editorFreeRoam;
      for (const portal of this.zoneDef.portals) {
        const pd = Math.hypot(portal.x - this.px, portal.y - this.py);
        if (pd < portal.radius * 0.65) {
          const needsClear = Boolean(
            portal.requiresClearEnemies && !this.save.editorFreeRoam && this.enemies.length > 0
          );
          const isAnonymousHidden = Boolean(
            portal.hiddenUntilBoss &&
              !this.save.editorFreeRoam &&
              !this.save.defeatedBosses.includes(portal.hiddenUntilBoss)
          );
          const lockMsg = bossFogLocked
            ? this.save.settings.language === 'zh'
              ? '🌫️ Boss 霧門封印中！唯有擊敗 Boss 或戰敗返營地！'
              : '🌫️ Fog Wall Sealed! Defeat the Boss first!'
            : needsClear
              ? this.save.settings.language === 'zh'
                ? `🔒 先擊敗本區雙龍（剩餘 ${this.enemies.length} 條）即可開啟龍皇傳送門！`
                : `🔒 Defeat ${this.enemies.length} Dragons first!`
              : isAnonymousHidden
              ? this.save.settings.language === 'zh'
                ? '？？？……無名古老石陣暫時沒有反應…'
                : '??? ...The nameless stone seal does not stir yet...'
              : this.coopMode || this.save.editorFreeRoam
                ? null
                : getBossZoneLockReason(
                    portal.targetZone,
                    this.save.defeatedBosses,
                    this.save.settings.language,
                    this.save.storyProgress
                  );
          if (lockMsg) {
            const ang = Math.atan2(this.py - portal.y, this.px - portal.x);
            this.px = portal.x + Math.cos(ang) * (portal.radius * 0.85);
            this.py = portal.y + Math.sin(ang) * (portal.radius * 0.85);
            if (this.portalLockToastCd <= 0) {
              this.portalLockToastCd = 1.6;
              this.addFloatingText(this.px, this.py - 46, lockMsg, '#ff8a80', 15);
              this.hooks.onPlaySfx('clink');
            }
            return;
          }
          this.loadZone(portal.targetZone, portal.targetX, portal.targetY);
          this.hooks.onSaveRequested();
          return;
        }
      }
    }

    if (!this.dead && this.boss && !this.boss.defeated) {
      if (this.boss.bloodPools && this.pz < 12) {
        for (const pool of this.boss.bloodPools) {
          if (pool.tickTimer <= 0 && Math.hypot(this.px - pool.x, this.py - pool.y) < pool.radius) {
            pool.tickTimer = 0.65;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 32 : 16, false);
            this.addFloatingText(this.px, this.py - 36, '🩸 血池灼燒!', '#ff5252', 14);
          }
        }
      }
      if (this.boss.tornadoes && this.pz < 20) {
        for (const tor of this.boss.tornadoes) {
          if (tor.hitTimer <= 0 && Math.hypot(this.px - tor.x, this.py - tor.y) < tor.radius + 14) {
            tor.hitTimer = 0.55;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 36 : 18, false);
            this.addFloatingText(this.px, this.py - 36, '🌪️ 龍捲風撕裂!', '#80d8ff', 14);
          }
        }
      }
      if (this.boss.deathDome && this.boss.deathDome.tickTimer <= 0) {
        const dd = this.boss.deathDome;
        if (Math.hypot(this.px - dd.x, this.py - dd.y) < dd.radius + 10) {
          dd.tickTimer = 0.42;
          this.damagePlayer(this.save.settings.difficulty === 'classic' ? 42 : 20, false);
          this.addFloatingText(this.px, this.py - 38, '💀 命定之死萬刃割裂!', '#ff1744', 15);
        }
      }
      if (this.boss.necroSkulls && this.boss.necroSkulls.length > 0) {
        for (let si = this.boss.necroSkulls.length - 1; si >= 0; si--) {
          const sk = this.boss.necroSkulls[si];
          if (Math.hypot(this.px - sk.x, this.py - sk.y) < 30 && this.pz < 18) {
            this.boss.necroSkulls.splice(si, 1);
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 46 : 22, false);
            this.addFloatingText(this.px, this.py - 38, '💀 死靈顱骨噬魂!', '#00e676', 15);
          }
        }
      }
      if (this.boss.solarBeam && this.boss.solarBeam.tickTimer <= 0) {
        const sb = this.boss.solarBeam;
        const bx = this.boss.x;
        const by = this.boss.y;
        const beamAngles = sb.twin ? [sb.angle, sb.angle + Math.PI] : [sb.angle];
        for (const ang of beamAngles) {
          const ex = bx + Math.cos(ang) * sb.length;
          const ey = by + Math.sin(ang) * sb.length;
          const segDx = ex - bx;
          const segDy = ey - by;
          const tProj = Math.max(0, Math.min(1, ((this.px - bx) * segDx + (this.py - by) * segDy) / (sb.length * sb.length)));
          const nearX = bx + segDx * tProj;
          const nearY = by + segDy * tProj;
          if (Math.hypot(this.px - nearX, this.py - nearY) < 28) {
            sb.tickTimer = 0.45;
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 54 : 26, false);
            this.addFloatingText(this.px, this.py - 38, '☀️ 日晷光束灼傷!', '#ffea00', 15);
            break;
          }
        }
      }
    }

    if (this.bossContactKnockCd > 0) this.bossContactKnockCd = Math.max(0, this.bossContactKnockCd - dt);

    // Specific Heavy/Titan Bosses: colliding directly with their massive body launches & knocks the player flying!
    if (
      !this.dead &&
      !this.coopDowned &&
      this.boss &&
      !this.boss.defeated &&
      !(this.boss.airborneTimer && this.boss.airborneTimer > 0) &&
      this.pz < 22 &&
      this.bossContactKnockCd <= 0
    ) {
      const heavyKnockBosses = new Set([
        'beetle_king',
        'tree_king',
        'cerberus',
        'dragon_king',
        'storm_griffin',
        'necro_knight',
        'blood_lord',
      ]);
      if (heavyKnockBosses.has(this.boss.id)) {
        const contactDist = Math.hypot(this.px - this.boss.x, this.py - this.boss.y);
        if (contactDist < this.boss.radius + 18) {
          this.bossContactKnockCd = 0.85;
          const force = this.boss.id === 'dragon_king' || this.boss.id === 'beetle_king' ? 680 : 560;
          const lift = this.boss.id === 'dragon_king' ? 390 : 340;
          this.launchPlayer(this.boss.x, this.boss.y, force, lift, '💥 被巨型首領擊飛！');
          if (!this.save.editorGodTour) {
            this.damagePlayer(this.save.settings.difficulty === 'classic' ? 28 : 14, false);
          }
        }
      }
    }

    this.updateParticlesAndTexts(dt);
  }

  /** Launches & knocks the player flying through the air away from a heavy Boss collision or slam! */
  public launchPlayer(
    fromX: number,
    fromY: number,
    force = 560,
    liftVz = 340,
    label = '💥 擊飛！'
  ): void {
    const dx = this.px - fromX;
    const dy = this.py - fromY;
    const d = Math.hypot(dx, dy);
    const nx = d > 1 ? dx / d : Math.cos(this.pFacing + Math.PI);
    const ny = d > 1 ? dy / d : Math.sin(this.pFacing + Math.PI);
    this.knockVx = nx * force;
    this.knockVy = ny * force;
    this.knockTimer = 0.38;
    this.pz = Math.max(this.pz, 4);
    this.vz = Math.max(this.vz, liftVz);
    this.addShake(6.5);
    this.spawnBurst(this.px, this.py, '#ffab40', 14, 150);
    this.hooks.onPlaySfx('boss_slam');
    this.addFloatingText(this.px, this.py - 46, label, '#ffab40', 16);
  }

  private updatePlayerMovement(dt: number): void {
    if (this.coopDowned || this.freezeTimer > 0) {
      this.pvx = 0;
      this.pvy = 0;
      return;
    }
    const mx = this.moveInput.x;
    const my = this.moveInput.y;
    const len = Math.hypot(mx, my);
    // Smooth Strafe-Attack movement: 90% speed while attacking/kiting, 72% while charging skill!
    const attackingNow = this.attackSwingTimer > 0 || this.weaponRecoilTimer > 0 || this.autoAttackHeld;
    const tourBoost = this.save.editorGodTour ? 2.2 : 1.0;
    const physickSpd = this.physickHasteTimer > 0 ? 1.22 : 1.0;
    const frostPenalty = this.frostSlowTimer > 0 ? 0.62 : 1.0;
    const rageSpd = this.getBerserkerRageBonuses().speedMult;
    const speed =
      this.stats.moveSpeed *
      tourBoost *
      physickSpd *
      frostPenalty *
      rageSpd *
      (this.isCharging ? 0.72 : attackingNow ? 0.9 : 1.0);

    if (this.pz > 0) {
      // Mid-air steering + gravity
      this.vz -= 1420 * dt;
      this.pz += this.vz * dt;
      if (len > 0.08) {
        this.pvx += (mx / len) * speed * 2.6 * dt;
        this.pvy += (my / len) * speed * 2.6 * dt;
        const maxAir = speed * 1.5;
        const curSpd = Math.hypot(this.pvx, this.pvy);
        if (curSpd > maxAir) {
          this.pvx = (this.pvx / curSpd) * maxAir;
          this.pvy = (this.pvy / curSpd) * maxAir;
        }
      }
      if (this.pz <= 0) {
        this.pz = 0;
        this.vz = 0;
        this.spawnBurst(this.px, this.py + 8, '#d7ccc8', 5, 55);
      }
    } else if (len > 0.08) {
      this.pvx = (mx / len) * speed;
      this.pvy = (my / len) * speed;
      // Preserve attack aim angle during strafe-attacks so you can kite backwards while slashing/shooting!
      if (this.aimAngle !== null) {
        this.pFacing = this.aimAngle;
      } else if (!attackingNow) {
        this.pFacing = Math.atan2(my, mx);
      }
    } else {
      this.pvx *= Math.pow(0.001, dt);
      this.pvy *= Math.pow(0.001, dt);
      if (this.aimAngle !== null) {
        this.pFacing = this.aimAngle;
      }
    }

    let nextX = this.px + this.pvx * dt;
    let nextY = this.py + this.pvy * dt;
    if (this.knockTimer > 0) {
      this.knockTimer = Math.max(0, this.knockTimer - dt);
      nextX += this.knockVx * dt;
      nextY += this.knockVy * dt;
      const damp = Math.pow(0.06, dt);
      this.knockVx *= damp;
      this.knockVy *= damp;
    }

    // Bounds clamping
    const margin = 52;
    nextX = Math.max(margin, Math.min(this.zoneDef.width - margin, nextX));
    nextY = Math.max(margin, Math.min(this.zoneDef.height - margin, nextY));

    // Earth Temple sealed gate before puzzle solved!
    const earthGateClosed =
      this.zoneDef.id === 'temple_earth' && !this.save.earthPuzzleSolved;
    const walls = earthGateClosed
      ? [
          ...this.zoneDef.walls,
          {
            x: EARTH_GATE_X,
            y: EARTH_GATE_GAP_Y1,
            w: 64,
            h: EARTH_GATE_GAP_Y2 - EARTH_GATE_GAP_Y1,
          },
        ]
      : this.zoneDef.walls;

    for (const w of walls) {
      const clamped = this.resolveCircleRect(nextX, nextY, 18, w.x, w.y, w.w, w.h);
      nextX = clamped.x;
      nextY = clamped.y;
    }

    // Solid props
    for (const p of this.props) {
      if (!p.solid) continue;
      const dx = nextX - p.x;
      const dy = nextY - p.y;
      const minD = p.radius + 16;
      const d = Math.hypot(dx, dy);
      if (d < minD && d > 0.001) {
        nextX = p.x + (dx / d) * minD;
        nextY = p.y + (dy / d) * minD;
      }
    }

    // Pushable Earth Temple glyph blocks!
    for (const b of this.pushBlocks) {
      const half = b.size / 2;
      const dx = nextX - b.x;
      const dy = nextY - b.y;
      if (Math.abs(dx) < half + 16 && Math.abs(dy) < half + 16) {
        if (!b.locked && this.pz === 0) {
          if (Math.abs(dx) > Math.abs(dy)) {
            b.x -= Math.sign(dx) * 145 * dt;
          } else {
            b.y -= Math.sign(dy) * 145 * dt;
          }
          b.x = Math.max(1390, Math.min(1980, b.x));
          b.y = Math.max(160, Math.min(1340, b.y));
        }
        const resolved = this.resolveCircleRect(nextX, nextY, 16, b.x - half, b.y - half, b.size, b.size);
        nextX = resolved.x;
        nextY = resolved.y;
      }
    }

    this.px = nextX;
    this.py = nextY;

    // Check Hazard Pits (only dangerous when pz === 0, i.e., NOT jumping!)
    if (this.pz === 0) {
      let inPit: (typeof this.zoneDef.pits)[number] | null = null;
      for (const pit of this.zoneDef.pits) {
        // Water Temple bridge opens across pit 3 once water puzzle solved!
        if (
          this.zoneDef.id === 'temple_water' &&
          this.save.waterPuzzleSolved &&
          pit.x === 1180 &&
          this.py > 520 &&
          this.py < 740
        ) {
          continue;
        }
        if (
          this.px > pit.x + 8 &&
          this.px < pit.x + pit.w - 8 &&
          this.py > pit.y + 8 &&
          this.py < pit.y + pit.h - 8
        ) {
          inPit = pit;
          break;
        }
      }
      if (inPit) {
        const pitDmg = inPit.kind === 'lava' ? 52 : 34;
        this.damagePlayer(pitDmg, true);
        this.px = this.safeX;
        this.py = this.safeY;
        this.pvx = 0;
        this.pvy = 0;
        this.addFloatingText(
          this.px,
          this.py - 36,
          inPit.kind === 'lava'
            ? 'LAVA BURN!'
            : inPit.kind === 'water'
              ? 'SPLASH!'
              : 'CHASM FALL!',
          '#ff8a65',
          16
        );
      } else {
        // Record safe ledge spot (slight padding from edges)
        this.safeX = this.px;
        this.safeY = this.py;
      }
    }
  }

  private updatePuzzlesAndTraps(dt: number): void {
    // Earth Temple: 2 push blocks onto 2 pressure plates!
    if (this.zoneDef.id === 'temple_earth' && !this.save.earthPuzzleSolved) {
      let allActive = this.pressurePlates.length > 0;
      for (const plate of this.pressurePlates) {
        let onPlate = false;
        for (const block of this.pushBlocks) {
          if (Math.hypot(block.x - plate.x, block.y - plate.y) < plate.radius + 12) {
            block.x = plate.x;
            block.y = plate.y;
            block.locked = true;
            onPlate = true;
          }
        }
        plate.activated = onPlate;
        if (!onPlate) allActive = false;
      }
      if (allActive) {
        this.save.earthPuzzleSolved = true;
        this.addShake(12);
        this.hooks.onPlaySfx('unlock');
        this.addFloatingText(
          this.px,
          this.py - 44,
          this.save.settings.language === 'zh'
            ? '聖甲蟲封印門開啟！前進挑戰甲蟲王！'
            : 'SCARAB SEAL OPENED! FACE GOLIATHORN!',
          '#ffd54f',
          18
        );
        this.hooks.onSaveRequested();
      }
    }

    // Water Temple: activate 3 compass/coral switches to raise the bridge to Thalassyr!
    if (this.zoneDef.id === 'temple_water' && !this.save.waterPuzzleSolved) {
      let allOn = this.waterSwitches.length > 0;
      for (const sw of this.waterSwitches) {
        if (!sw.activated && Math.hypot(this.px - sw.x, this.py - sw.y) < sw.radius + 16) {
          sw.activated = true;
          this.hooks.onPlaySfx('unlock');
          this.spawnBurst(sw.x, sw.y, '#00e5ff', 18, 130);
          this.addFloatingText(sw.x, sw.y - 32, 'DIAL LIT!', '#00e5ff', 16);
        }
        if (!sw.activated) allOn = false;
      }
      if (allOn) {
        this.save.waterPuzzleSolved = true;
        this.addShake(10);
        this.addFloatingText(
          this.px,
          this.py - 44,
          this.save.settings.language === 'zh'
            ? '海龍橋升起！迎戰海龍王 Thalassyr！'
            : 'WATER BRIDGE RAISED! FACE THALASSYR!',
          '#4dd0e1',
          18
        );
        this.hooks.onSaveRequested();
      }
    }

    // Fire Temple: twin horizontal roaring flame walls!
    for (const ft of this.flameTraps) {
      const phase = ((this.time + ft.offset) % ft.period) / ft.period;
      ft.active = phase < 0.52;
      if (
        ft.active &&
        this.pz < 18 &&
        this.px > ft.x &&
        this.px < ft.x + ft.width &&
        this.py > ft.y - ft.height / 2 &&
        this.py < ft.y + ft.height / 2
      ) {
        this.damagePlayer(32, false);
      }
    }
  }

  private updateRainbowEvent(dt: number): void {
    if (this.zoneDef.id !== 'ashwood') return;
    if (!this.rainbowEventActive) {
      this.rainbowTimer -= dt;
      if (this.rainbowTimer <= 0) {
        this.rainbowEventActive = true;
        this.rainbowPos = { x: 960, y: 3020 };
        this.spawnEnemy('leprechaun_sheamus', this.rainbowPos.x - 45, this.rainbowPos.y + 20);
        this.spawnEnemy('leprechaun_finn', this.rainbowPos.x + 45, this.rainbowPos.y + 20);
        this.props.push({
          id: 'rainbow_pot',
          kind: 'pot_of_gold',
          x: this.rainbowPos.x,
          y: this.rainbowPos.y,
          radius: 26,
          solid: false,
        });
        this.addFloatingText(
          this.px,
          this.py - 48,
          this.save.settings.language === 'zh'
            ? '🌈 彩虹降臨灰木草原！矮精靈現身東北方！'
            : '🌈 RAINBOW EVENT! Leprechauns appeared NE!',
          '#ffd54f',
          17
        );
        this.hooks.onPlaySfx('unlock');
      }
    }
  }

  public spawnRandomWorldEvent(
    forcedKind?: WorldEvent['kind'],
    forcedPos?: { x: number; y: number }
  ): WorldEvent | null {
    if (!this.zoneDef.isRegionOverworld) return null;
    const zh = this.save.settings.language === 'zh';
    const kind: WorldEvent['kind'] =
      forcedKind ??
      (this.worldEventsSpawnedCount === 0 || Math.random() < 0.72
        ? 'merchant_ambush'
        : 'cursed_chest');

    // Pick a clean wild spot 520..920px away from player, outside safe camp and hazard pits!
    let ex = forcedPos?.x ?? this.px + 680;
    let ey = forcedPos?.y ?? this.py;
    if (!forcedPos) {
      for (let attempt = 0; attempt < 18; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 540 + Math.random() * 440;
        const cx = Math.max(360, Math.min(this.zoneDef.width - 360, this.px + Math.cos(ang) * dist));
        const cy = Math.max(360, Math.min(this.zoneDef.height - 360, this.py + Math.sin(ang) * dist));
        const tooCloseCamp =
          this.zoneDef.safeCamp &&
          Math.hypot(cx - this.zoneDef.safeCamp.x, cy - this.zoneDef.safeCamp.y) < 460;
        const inPit = this.zoneDef.pits.some(
          (p) => cx > p.x - 90 && cx < p.x + p.w + 90 && cy > p.y - 90 && cy < p.y + p.h + 90
        );
        if (!tooCloseCamp && !inPit) {
          ex = cx;
          ey = cy;
          break;
        }
      }
    }

    const evId = nextId('ev');
    const reg = this.zoneDef.regionIndex ?? 1;
    const raiderKinds: EnemyEntity['kind'][] =
      reg === 1
        ? ['slime', 'slime', 'slime', 'boar']
        : reg === 2
          ? ['boar', 'boar', 'water_spirit', 'water_spirit']
          : reg === 3
            ? ['boar', 'boar', 'whirlwind_elite', 'whirlwind_elite']
            : ['fire_imp', 'fire_imp', 'fire_imp', 'whirlwind_elite'];

    const attackerIds: string[] = [];
    for (let i = 0; i < raiderKinds.length; i++) {
      const a = (i / raiderKinds.length) * Math.PI * 2 + 0.4;
      const rx = ex + Math.cos(a) * 98;
      const ry = ey + Math.sin(a) * 86;
      const raider = this.spawnEnemy(raiderKinds[i], rx, ry);
      raider.eventId = evId;
      attackerIds.push(raider.id);
    }

    const ev: WorldEvent = {
      id: evId,
      kind,
      x: ex,
      y: ey,
      title: kind === 'merchant_ambush' ? 'Merchant Under Attack!' : 'Cursed Treasure Ambush!',
      titleZh: kind === 'merchant_ambush' ? '流浪商人遭到野怪包圍！' : '神秘封印寶箱伏擊！',
      state: 'active',
      timeRemaining: 100,
      celebrateTimer: 0,
      attackerIds,
      speech:
        kind === 'merchant_ambush'
          ? zh
            ? '救命呀！野怪包圍咗我！快幫手！'
            : 'Help! Monsters surrounded me!'
          : zh
            ? '擊退守衛野怪開啟寶箱！'
            : 'Defeat ambushers to open!',
    };
    this.activeWorldEvent = ev;
    this.worldEventsSpawnedCount += 1;

    this.addFloatingText(
      this.px,
      this.py - 54,
      zh
        ? `📢 隨機事件：${ev.titleZh}（睇小地圖黃金驚嘆號！）`
        : `📢 Random Event: ${ev.title} (Check Minimap !)`,
      '#ffd54f',
      16
    );
    this.hooks.onPlaySfx('unlock');
    return ev;
  }

  public completeWorldEvent(
    ev: WorldEvent,
    rngRoll: number = Math.random()
  ): { droppedGear: boolean } {
    const zh = this.save.settings.language === 'zh';
    const reg = this.zoneDef.regionIndex ?? 1;
    ev.state = 'rescued';
    ev.celebrateTimer = 6.5;
    this.spawnBurst(ev.x, ev.y, '#ffd54f', 30, 190);
    this.hooks.onPlaySfx('victory');

    const bonusXp = 95 * reg;
    const bonusGold = 85 * reg;
    this.gainXp(bonusXp);
    this.spawnLoot(ev.x - 24, ev.y + 18, 'gold', bonusGold);

    // ~1 in 15 chance (1 / 15 ≈ 6.67%) for a Rare Gear reward; otherwise generous Healing Potions & Chicken Legs!
    const droppedGear = rngRoll < 1 / 15;
    if (droppedGear) {
      const gearId = rollProgressiveLootId(this.zoneDef.id, this.save.heroClass, true);
      this.spawnGearDrop(ev.x, ev.y - 14, createItem(gearId));
      this.spawnLoot(ev.x + 26, ev.y + 18, 'potion', 1);
      ev.speech = zh
        ? '太感謝恩人！呢件稀世裝備請收下！'
        : 'Thank you hero! Take this rare gear!';
      ev.rewardText = zh ? '🎁 奇蹟獎勵（1/15機率）！獲得裝備！' : '🎁 Rare Gear Reward!';
      this.addFloatingText(ev.x, ev.y - 54, ev.rewardText, '#ffd54f', 19);
    } else {
      this.spawnLoot(ev.x + 22, ev.y + 14, 'potion', 2);
      this.spawnLoot(ev.x, ev.y + 28, 'chicken_leg', 2);
      ev.speech = zh
        ? '多謝出手相救！送你補血藥水同烤雞腿！'
        : 'Thank you! Here are healing supplies!';
      ev.rewardText = zh ? '🧪 救援謝禮：紅水×2 ＋ 烤雞腿×2 ＋ 金幣！' : '🧪 Reward: Potions + Legs + Gold!';
      this.addFloatingText(ev.x, ev.y - 50, ev.rewardText, '#69f0ae', 17);
    }
    this.hooks.onSaveRequested();
    return { droppedGear };
  }

  private updateWorldEvents(dt: number): void {
    if (!this.zoneDef.isRegionOverworld) return;
    const ev = this.activeWorldEvent;
    if (!ev) {
      this.worldEventCooldown -= dt;
      if (this.worldEventCooldown <= 0) {
        this.spawnRandomWorldEvent();
      }
      return;
    }

    if (ev.state === 'active') {
      ev.timeRemaining -= dt;
      const aliveAttackers = this.enemies.filter((e) => e.eventId === ev.id);
      if (aliveAttackers.length === 0) {
        this.completeWorldEvent(ev);
      } else if (ev.timeRemaining <= 0) {
        // Event timed out: clean up ambushers and queue next random event
        this.enemies = this.enemies.filter((e) => e.eventId !== ev.id);
        this.activeWorldEvent = null;
        this.worldEventCooldown = 42 + Math.random() * 14;
      }
    } else if (ev.state === 'rescued') {
      ev.celebrateTimer -= dt;
      if (ev.celebrateTimer <= 0) {
        this.activeWorldEvent = null;
        this.worldEventCooldown = 46 + Math.random() * 16;
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.speechTimer && e.speechTimer > 0) e.speechTimer = Math.max(0, e.speechTimer - dt);

      if (e.engagedResetTimer && e.engagedResetTimer > 0) {
        e.engagedResetTimer -= dt;
        if (e.engagedResetTimer <= 0) {
          e.engagedByPeerId = undefined;
          e.engagedByPeerName = undefined;
          e.localEngaged = false;
        }
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
      }
      if (e.regenPerSec && e.hp < e.maxHp && e.hp > 0) {
        e.hp = Math.min(e.maxHp, e.hp + e.regenPerSec * dt);
      }
      if (e.hp <= 0) {
        this.handleEnemyKilled(e);
        this.enemies.splice(i, 1);
        continue;
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      // ===== SURVIVING SIX DRAGONS AI (FIRE BREATH + LIGHTNING STRIKE + DRAGON CLAW SWIPE!) =====
      if (e.isDragon) {
        const hx = e.homeX ?? e.x;
        const hy = e.homeY ?? e.y;
        const isGuard = e.kind === 'dragon_fire_guard' || e.kind === 'dragon_thunder_guard';
        const playerInSafeCamp = this.isPlayerInCampSafeZone();
        const sightRange = isGuard ? 720 : 380;

        if (!isGuard && (playerInSafeCamp || Math.hypot(this.px - hx, this.py - hy) > 760)) {
          e.alerted = false;
        } else if (dist < sightRange) {
          if (!e.alerted) {
            e.alerted = true;
            e.speech =
              e.dragonElement === 'fire'
                ? '🔥 龍族殘魂不滅！嘗嘗紅蓮龍炎與龍爪吧！'
                : '⚡ 國王屠龍之仇必報！蒼穹落雷與龍爪！';
            e.speechTimer = 2.4;
            this.hooks.onPlaySfx('fire_roar');
          }
        }

        if (!e.alerted) {
          if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.05 * dt);
          const ptx = e.patrolTargetX ?? hx;
          const pty = e.patrolTargetY ?? hy;
          const pdx = ptx - e.x;
          const pdy = pty - e.y;
          const pdist = Math.hypot(pdx, pdy);
          if (pdist < 22) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 110 + Math.random() * 170;
            e.patrolTargetX = Math.max(220, Math.min(this.zoneDef.width - 220, hx + Math.cos(ang) * rad));
            e.patrolTargetY = Math.max(220, Math.min(this.zoneDef.height - 220, hy + Math.sin(ang) * rad));
          } else {
            e.facing = Math.atan2(pdy, pdx);
            e.x += (pdx / pdist) * (e.speed * 0.42) * dt;
            e.y += (pdy / pdist) * (e.speed * 0.42) * dt;
          }
          continue;
        }

        // Engaged Dragon Combat: maintain swooping range + alternate Elemental Skill (噴火 / 落雷) & 🐾 龍爪擊!
        e.facing = Math.atan2(dy, dx);
        const targetDist = isGuard ? 195 : 175;
        if (dist > targetDist) {
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
        } else if (dist < 105) {
          e.x -= (dx / dist) * (e.speed * 0.45) * dt;
          e.y -= (dy / dist) * (e.speed * 0.45) * dt;
        }
        e.x = Math.max(180, Math.min(this.zoneDef.width - 180, e.x));
        e.y = Math.max(180, Math.min(this.zoneDef.height - 180, e.y));

        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && dist < 560) {
          const useClaw = dist < 210 || Math.random() < 0.42;
          if (useClaw) {
            // Skill A: 🐾 龍爪擊 (Razor Dragon Claw Cone Swipe + forward pounce!)
            e.stateTimer = 2.15;
            e.x += (dx / dist) * Math.min(64, Math.max(0, dist - 70));
            e.y += (dy / dist) * Math.min(64, Math.max(0, dist - 70));
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'cone',
              x: e.x,
              y: e.y,
              radius: 235,
              angle: e.facing,
              arcSpread: 1.45,
              elapsed: 0,
              duration: 0.72,
              damage: Math.round(e.damage * 1.25),
              jumpable: false,
              resolved: false,
              color: e.dragonElement === 'fire' ? '#ff7043' : '#40c4ff',
              label: '🐾 龍爪擊',
              sourceId: e.id,
            });
            e.speech = '🐾 龍爪猛擊！';
            e.speechTimer = 1.3;
            this.hooks.onPlaySfx('whirlwind');
          } else if (e.dragonElement === 'fire') {
            // Skill B (Fire Dragon): 🔥 噴火 (Scorching Dragon Fire Breath Cone + Fireball Fan!)
            e.stateTimer = 2.65;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'cone',
              x: e.x,
              y: e.y,
              radius: 390,
              angle: e.facing,
              arcSpread: 0.95,
              elapsed: 0,
              duration: 0.9,
              damage: Math.round(e.damage * 1.32),
              jumpable: false,
              resolved: false,
              color: '#ff5722',
              label: '🔥 龍炎噴火',
              sourceId: e.id,
            });
            for (const off of [-0.24, 0, 0.24]) {
              const a = e.facing + off;
              this.projectiles.push({
                id: nextId('ep'),
                fromPlayer: false,
                x: e.x + Math.cos(a) * 42,
                y: e.y + Math.sin(a) * 42,
                vx: Math.cos(a) * 355,
                vy: Math.sin(a) * 355,
                radius: 12,
                damage: Math.round(e.damage * 0.92),
                color: '#ff5722',
                glowColor: '#ffca28',
                kind: 'hell_fireball',
                age: 0,
                maxAge: 2.3,
                pierceLeft: 0,
                hitIds: new Set(),
              });
            }
            e.speech = '🔥 紅蓮龍炎噴吐！';
            e.speechTimer = 1.45;
            this.hooks.onPlaySfx('fire_roar');
            this.addShake(7);
          } else {
            // Skill C (Thunder Dragon): ⚡ 落雷 (3-4 Sky Lightning Strike Circles!)
            e.stateTimer = 2.55;
            const bolts = isGuard ? 4 : 3;
            for (let b = 0; b < bolts; b++) {
              this.telegraphs.push({
                id: nextId('tl'),
                kind: 'circle',
                x: Math.max(200, Math.min(this.zoneDef.width - 200, this.px + (b === 0 ? 0 : (Math.random() - 0.5) * 280))),
                y: Math.max(200, Math.min(this.zoneDef.height - 200, this.py + (b === 0 ? 0 : (Math.random() - 0.5) * 280))),
                radius: 78,
                elapsed: -(b * 0.14),
                duration: 0.85,
                damage: Math.round(e.damage * 1.28),
                jumpable: false,
                resolved: false,
                color: '#40c4ff',
                label: '⚡ 龍雷落擊',
                sourceId: e.id,
              });
            }
            e.speech = '⚡ 蒼雷天降落雷！';
            e.speechTimer = 1.45;
            this.hooks.onPlaySfx('thunder');
            this.addShake(7);
          }
        }
        e.attackCooldown -= dt;
        if (dist < e.radius + 26 && e.attackCooldown <= 0 && this.pz < 16) {
          e.attackCooldown = 0.85;
          this.damagePlayer(e.damage, false);
        }
        continue;
      }

      // ===== ELDEN RING FIELD SENTINEL AI (PATROL / SIGHT AVOIDANCE / LEASH RESET / LETHAL COMBAT) =====
      if (e.isSentinel) {
        const hx = e.homeX ?? e.x;
        const hy = e.homeY ?? e.y;
        const playerHomeDist = Math.hypot(this.px - hx, this.py - hy);
        const safeCamp = this.zoneDef.safeCamp;
        const playerInSafeCamp = this.isPlayerInCampSafeZone();
        const sightRange = e.sentinelSize === 'major' ? 295 : 270;
        const isUnderleveled = this.save.level < (e.sentinelLevel ?? 20) - 3;

        // Menacing sight warning from afar so player knows to avoid!
        if (!e.alerted && dist < 440 && dist > sightRange && isUnderleveled && !(e.speechTimer && e.speechTimer > 0)) {
          e.speech =
            this.save.settings.language === 'zh'
              ? `☠️ Lv.${e.sentinelLevel} 野外強敵！建議繞路避戰！`
              : `☠️ Lv.${e.sentinelLevel} Field Sentinel! Avoid!`;
          e.speechTimer = 3.2;
        }

        if (playerInSafeCamp || playerHomeDist > 640) {
          e.alerted = false;
        } else if (dist < sightRange) {
          if (!e.alerted) {
            e.alerted = true;
            e.speech =
              this.save.settings.language === 'zh'
                ? isUnderleveled
                  ? '☠️ 不自量力！快逃回營地！'
                  : '⚔ 敢挑戰野外守衛，受死吧！'
                : isUnderleveled
                  ? '☠️ FOOLISH MORTAL! FLEE!'
                  : '⚔ FACE THE SENTINEL!';
            e.speechTimer = 2.4;
            this.hooks.onPlaySfx('shockwave');
          }
        }

        if (!e.alerted) {
          // Calm roaming patrol around wild anchor + gentle leash heal!
          if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08 * dt);
          const ptx = e.patrolTargetX ?? hx;
          const pty = e.patrolTargetY ?? hy;
          const pdx = ptx - e.x;
          const pdy = pty - e.y;
          const pdist = Math.hypot(pdx, pdy);
          if (pdist < 18) {
            // Wide organic wild roaming across the doubled map while steering clear of the starter safe camp!
            let tx = hx;
            let ty = hy;
            for (let attempt = 0; attempt < 8; attempt++) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 180 + Math.random() * 380;
              const cx = Math.max(260, Math.min(this.zoneDef.width - 260, hx + Math.cos(ang) * rad));
              const cy = Math.max(260, Math.min(this.zoneDef.height - 260, hy + Math.sin(ang) * rad));
              const nearCamp =
                safeCamp && Math.hypot(cx - safeCamp.x, cy - safeCamp.y) < 540;
              const inPit = this.zoneDef.pits.some(
                (p) => cx > p.x - 80 && cx < p.x + p.w + 80 && cy > p.y - 80 && cy < p.y + p.h + 80
              );
              if (!nearCamp && !inPit) {
                tx = cx;
                ty = cy;
                break;
              }
            }
            e.patrolTargetX = tx;
            e.patrolTargetY = ty;
          } else {
            e.facing = Math.atan2(pdy, pdx);
            e.x += (pdx / pdist) * (e.speed * 0.48) * dt;
            e.y += (pdy / pdist) * (e.speed * 0.48) * dt;
          }
          continue;
        }

        // Provoked Field Sentinel Combat (lethal to current-map players!)
        e.facing = Math.atan2(dy, dx);
        const gap = Math.max(0, (e.sentinelLevel ?? 20) - 3 - this.save.level);
        const sentinelDmgMult =
          this.save.settings.difficulty === 'classic' && gap > 0
            ? 1 + Math.min(1.6, gap * 0.14)
            : 1.0;

        if (dist > e.radius + 18) {
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && dist < 440) {
          if (e.sentinelSize === 'major') {
            // Major Sentinel: Jumpable Crimson-Gold Shockwave Slam!
            e.stateTimer = 2.45;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'ring',
              x: e.x,
              y: e.y,
              radius: 44,
              innerRadius: 24,
              maxRadius: 340,
              elapsed: 0,
              duration: 1.15,
              damage: Math.round(e.damage * 1.25 * sentinelDmgMult),
              jumpable: true,
              resolved: false,
              color: '#ff1744',
              label: 'JUMP!',
              sourceId: e.id,
            });
            this.hooks.onPlaySfx('shockwave');
            this.addShake(8);
          } else {
            // Minor Spirit Sentinel: 3-way Spirit Bolt Fan!
            e.stateTimer = 2.25;
            const baseA = Math.atan2(dy, dx);
            for (const off of [-0.24, 0, 0.24]) {
              const a = baseA + off;
              this.projectiles.push({
                id: nextId('ep'),
                fromPlayer: false,
                x: e.x + Math.cos(a) * 28,
                y: e.y + Math.sin(a) * 28,
                vx: Math.cos(a) * 390,
                vy: Math.sin(a) * 390,
                radius: 11,
                damage: Math.round(e.damage * sentinelDmgMult),
                color: '#e040fb',
                glowColor: '#ff1744',
                kind: 'hell_fireball',
                age: 0,
                maxAge: 2.2,
                pierceLeft: 0,
                hitIds: new Set(),
              });
            }
            this.hooks.onPlaySfx('cast');
          }
        }
        e.attackCooldown -= dt;
        if (dist < e.radius + 24 && e.attackCooldown <= 0 && this.pz < 16) {
          e.attackCooldown = 0.72;
          this.damagePlayer(Math.round(e.damage * sentinelDmgMult), false);
        }
        continue;
      }

      e.facing = Math.atan2(dy, dx);

      // Camp Safe Sanctuary (營地安全區 + 2格緩衝): wild mobs NEVER aggro or enter the camp!
      const campSafe = this.zoneDef.safeCamp;
      if (campSafe && !e.eventId && this.zoneDef.isRegionOverworld) {
        const mobCampDist = Math.hypot(e.x - campSafe.x, e.y - campSafe.y);
        if (mobCampDist < 310) {
          const pushAng = Math.atan2(e.y - campSafe.y, e.x - campSafe.x);
          e.x += Math.cos(pushAng) * Math.max(85, e.speed) * dt;
          e.y += Math.sin(pushAng) * Math.max(85, e.speed) * dt;
          continue;
        }
      }

      const inVaneTrialLock =
        this.activeTrial?.id === 'ch1_ambush' && e.eventId !== 'trial_ch1_ambush';
      const playerSafeInCamp = !e.eventId && this.isPlayerInCampSafeZone();
      const aggroRange = inVaneTrialLock || playerSafeInCamp ? 0 : this.zoneDef.isRegionOverworld ? 360 : 900;
      if (dist < aggroRange) {
        // Special behaviors
        if (e.kind === 'whirlwind_elite') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.whirlwindTimer = 1.6;
            e.stateTimer = 4.2;
          }
          if (e.whirlwindTimer && e.whirlwindTimer > 0) {
            e.whirlwindTimer -= dt;
            e.x += (dx / dist) * (e.speed * 1.45) * dt;
            e.y += (dy / dist) * (e.speed * 1.45) * dt;
            if (dist < e.radius + 32) this.damagePlayer(e.damage, false);
          } else if (dist > 34) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else if (e.kind === 'leprechaun_sheamus') {
          // Splits into decoy copies!
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 && this.enemies.filter((x) => x.kind === 'leprechaun_decoy').length < 2) {
            e.stateTimer = 5.5;
            this.spawnEnemy('leprechaun_decoy', e.x + 48, e.y);
            this.spawnEnemy('leprechaun_decoy', e.x - 48, e.y);
            e.speech = 'Double trouble!';
            e.speechTimer = 2.0;
          }
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
        } else if (e.kind === 'leprechaun_finn') {
          // Rains gold coin AoEs!
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.stateTimer = 2.6;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'circle',
              x: this.px,
              y: this.py,
              radius: 56,
              elapsed: 0,
              duration: 0.9,
              damage: 28,
              jumpable: false,
              resolved: false,
              color: '#ffd54f',
              label: 'GOLD RAIN',
            });
          }
          if (dist > 140) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else if (e.kind === 'mist_scorpion') {
          // Crystal Sand Scorpion: keeps mid-range & fires 3-way toxic cyan mist bolts!
          if (dist > 220) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          } else if (dist < 115) {
            e.x -= (dx / dist) * (e.speed * 0.6) * dt;
            e.y -= (dy / dist) * (e.speed * 0.6) * dt;
          }
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 2.05;
            const ba = Math.atan2(dy, dx);
            for (const off of [-0.24, 0, 0.24]) {
              const a = ba + off;
              this.projectiles.push({
                id: nextId('ep'),
                fromPlayer: false,
                x: e.x + Math.cos(a) * 26,
                y: e.y + Math.sin(a) * 26,
                vx: Math.cos(a) * 340,
                vy: Math.sin(a) * 340,
                radius: 10,
                damage: e.damage,
                color: '#4dd0e1',
                glowColor: '#00e676',
                kind: 'water_bolt',
                age: 0,
                maxAge: 2.3,
                pierceLeft: 0,
                hitIds: new Set(),
              });
            }
          }
        } else if (e.kind === 'mist_reaper') {
          // Mist Anubis Reaper: stalks out of the fog + wide emerald scythe cleave telegraph!
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 && dist < 260) {
            e.stateTimer = 2.6;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'cone',
              x: e.x,
              y: e.y,
              radius: 185,
              angle: Math.atan2(dy, dx),
              arcSpread: 1.45,
              elapsed: 0,
              duration: 0.78,
              damage: Math.round(e.damage * 1.3),
              jumpable: false,
              resolved: false,
              color: '#00e676',
              label: '💀 沙霧死神鐮',
            });
          }
          if (dist > e.radius + 22) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else if (e.kind === 'water_spirit' || e.kind === 'fire_imp') {
          // Ranged temple casters
          if (dist > 190) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          } else if (dist < 110) {
            e.x -= (dx / dist) * (e.speed * 0.7) * dt;
            e.y -= (dy / dist) * (e.speed * 0.7) * dt;
          }
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = e.kind === 'fire_imp' ? 1.45 : 1.9;
            this.projectiles.push({
              id: nextId('ep'),
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: (dx / dist) * 320,
              vy: (dy / dist) * 320,
              radius: 10,
              damage: e.damage,
              color: e.kind === 'fire_imp' ? '#ff5722' : '#4dd0e1',
              glowColor: e.kind === 'fire_imp' ? '#ffab00' : '#00e5ff',
              kind: e.kind === 'fire_imp' ? 'hell_fireball' : 'water_bolt',
              age: 0,
              maxAge: 2.5,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        } else if (e.kind === 'boar' && this.save.settings.difficulty === 'classic') {
          // Lethal Wild Boar: readable charge telegraph (-20% slower cadence)
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 && dist < 270 && dist > 55) {
            e.stateTimer = 2.35;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'circle',
              x: this.px + this.pvx * 0.16,
              y: this.py + this.pvy * 0.16,
              radius: 50,
              elapsed: 0,
              duration: 0.64,
              damage: Math.round(e.damage * 1.38),
              jumpable: true,
              resolved: false,
              color: '#ff5252',
              label: 'CHARGE',
            });
            e.x += (dx / dist) * 108;
            e.y += (dy / dist) * 108;
          } else if (dist > e.radius + 14) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else if (e.kind === 'slime' && this.save.settings.difficulty === 'classic') {
          // Aggressive Meadow Slime (-20% slower cadence)
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 && dist < 210) {
            e.stateTimer = 2.45;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'circle',
              x: this.px,
              y: this.py,
              radius: 48,
              elapsed: 0,
              duration: 0.74,
              damage: Math.round(e.damage * 1.32),
              jumpable: true,
              resolved: false,
              color: '#69f0ae',
            });
          }
          if (dist > e.radius + 14) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else if (e.kind === 'chicken_minion') {
          // Loyal Bodyguard Chickens: in Boss Phase 2 they enter BLOODLUST FRENZY (+58% speed, +70% faster feather & peck rate, +35% dmg!)
          const p2Frenzy = Boolean(this.boss && !this.boss.defeated && this.boss.enraged);
          const chickSpd = e.speed * (p2Frenzy ? 1.58 : 0.88);
          e.stateTimer -= dt * (p2Frenzy ? 1.7 : 0.9);
          if (this.save.settings.difficulty === 'classic' && e.stateTimer <= 0 && dist < 420 && dist > 70) {
            e.stateTimer = (p2Frenzy ? 1.65 : 2.8) + Math.random() * 0.65;
            this.projectiles.push({
              id: nextId('ep'),
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: (dx / dist) * (p2Frenzy ? 430 : 310),
              vy: (dy / dist) * (p2Frenzy ? 430 : 310),
              radius: 8,
              damage: Math.round(e.damage * (p2Frenzy ? 1.15 : 0.72)),
              color: p2Frenzy ? '#ffab40' : '#fff8e7',
              glowColor: p2Frenzy ? '#ff1744' : '#ffd54f',
              kind: 'chicken_feather',
              age: 0,
              maxAge: 2.0,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
          if (this.boss && this.boss.id === 'chicken_king' && !this.boss.defeated) {
            const idxNum = Number(e.id.split('_')[1] || 0);
            if (idxNum % 2 === 0) {
              const angleToPlayer = Math.atan2(this.py - this.boss.y, this.px - this.boss.x);
              const offset = ((idxNum % 5) - 2) * 0.28;
              const gx = this.boss.x + Math.cos(angleToPlayer + offset) * 96;
              const gy = this.boss.y + Math.sin(angleToPlayer + offset) * 96;
              const gdx = gx - e.x;
              const gdy = gy - e.y;
              const gd = Math.hypot(gdx, gdy) || 1;
              if (gd > 12) {
                e.x += (gdx / gd) * chickSpd * dt;
                e.y += (gdy / gd) * chickSpd * dt;
              }
            } else if (dist > e.radius + 14) {
              e.x += (dx / dist) * (chickSpd * 0.96) * dt;
              e.y += (dy / dist) * (chickSpd * 0.96) * dt;
            }
          } else if (dist > e.radius + 14) {
            e.x += (dx / dist) * chickSpd * dt;
            e.y += (dy / dist) * chickSpd * dt;
          }
        } else if (e.kind === 'green_guardian') {
          // Elder Tree Guardians (小樹人): Phase 1 calm patrol -> Phase 2 ENRAGED (+60% speed + fires tracking crimson sap thorns!)
          const p2Frenzy = Boolean(this.boss && !this.boss.defeated && this.boss.enraged);
          const guardSpd = e.speed * (p2Frenzy ? 1.6 : 0.85);
          if (dist > e.radius + 16) {
            e.x += (dx / dist) * guardSpd * dt;
            e.y += (dy / dist) * guardSpd * dt;
          }
          if (p2Frenzy && this.save.settings.difficulty === 'classic') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0 && dist < 440) {
              e.stateTimer = 1.85 + Math.random() * 0.5;
              this.projectiles.push({
                id: nextId('ep'),
                fromPlayer: false,
                x: e.x,
                y: e.y,
                vx: (dx / dist) * 380,
                vy: (dy / dist) * 380,
                radius: 10,
                damage: Math.round(e.damage * 1.15),
                color: '#ff4081',
                glowColor: '#ff1744',
                kind: 'golden_orb',
                age: 0,
                maxAge: 2.3,
                pierceLeft: 0,
                hitIds: new Set(),
              });
            }
          }
        } else if (e.kind === 'earth_golem_elite' && this.save.settings.difficulty === 'classic') {
          // Hulking Golem seismic shockwave slam (-20% slower cadence)
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 && dist < 240) {
            e.stateTimer = 2.88;
            this.telegraphs.push({
              id: nextId('tl'),
              kind: 'circle',
              x: e.x,
              y: e.y,
              radius: 120,
              elapsed: 0,
              duration: 0.82,
              damage: Math.round(e.damage * 1.4),
              jumpable: true,
              resolved: false,
              color: '#ffab00',
              label: 'SLAM',
            });
          }
          if (dist > e.radius + 16) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        } else {
          // Standard melee chase
          if (dist > e.radius + 14) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        }

        // Contact melee damage (Boss minions strike 65% faster & 35% harder during Boss Phase 2!)
        const isEnragedAdd = Boolean(
          this.boss &&
            !this.boss.defeated &&
            this.boss.enraged &&
            (e.kind === 'chicken_minion' || e.kind === 'green_guardian')
        );
        e.attackCooldown -= dt * (isEnragedAdd ? 1.65 : 1.0);
        if (dist < e.radius + 22 && e.attackCooldown <= 0 && this.pz < 16) {
          e.attackCooldown = this.save.settings.difficulty === 'classic' ? 0.78 : 0.95;
          this.damagePlayer(Math.round(e.damage * (isEnragedAdd ? 1.35 : 1.0)), false);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        if (p.kind === 'egg_rocket') this.explodeEggRocket(p);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Gentle homing for Fire Staff embers
      if (p.homing && p.fromPlayer) {
        let tx: number | null = null;
        let ty: number | null = null;
        let best = 360;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < best) {
            best = d;
            tx = e.x;
            ty = e.y;
          }
        }
        if (this.boss && !this.boss.defeated && this.boss.shieldCount === 0) {
          const d = Math.hypot(this.boss.x - p.x, this.boss.y - p.y);
          if (d < best + 120) {
            tx = this.boss.x;
            ty = this.boss.y;
          }
        }
        if (tx !== null && ty !== null) {
          const curA = Math.atan2(p.vy, p.vx);
          const wantA = Math.atan2(ty - p.y, tx - p.x);
          const diff = Math.atan2(Math.sin(wantA - curA), Math.cos(wantA - curA));
          const spd = Math.hypot(p.vx, p.vy);
          const nextA = curA + Math.max(-4.2 * dt, Math.min(4.2 * dt, diff));
          p.vx = Math.cos(nextA) * spd;
          p.vy = Math.sin(nextA) * spd;
        }
      }

      // Ahri Q Boomerang Spirit Orb: reverses mid-flight and races back to Nine-Tail Fox!
      if (!p.fromPlayer && p.kind === 'ahri_orb' && !p.returning && p.age >= (p.returnAfterAge ?? 0.78)) {
        p.returning = true;
        p.color = '#ff80ab';
        p.glowColor = '#ffffff';
        p.hitIds.clear();
      }
      if (!p.fromPlayer && p.kind === 'ahri_orb' && p.returning && this.boss && !this.boss.defeated) {
        const ra = Math.atan2(this.boss.y - p.y, this.boss.x - p.x);
        const rspd = 520;
        p.vx = Math.cos(ra) * rspd;
        p.vy = Math.sin(ra) * rspd;
        if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < 42) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Balanced Ranged vs Melee: Solid stone walls block player projectiles so ranged cannot snipe through walls!
      if (p.fromPlayer && this.zoneDef.walls.length > 0) {
        let hitWall = false;
        for (const w of this.zoneDef.walls) {
          if (p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          this.spawnBurst(p.x, p.y, '#cfd8dc', 5, 70);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.fromPlayer) {
        let consumed = false;
        // Check destructible props (trees/bushes + Desert A-Rank Treasure Rocks!)
        for (let k = this.props.length - 1; k >= 0; k--) {
          const prop = this.props[k];
          if (!prop.destructible || prop.hp === undefined) continue;
          if (Math.hypot(prop.x - p.x, prop.y - p.y) < prop.radius + p.radius) {
            prop.hp -= p.damage;
            const isRock = prop.kind === 'desert_treasure_rock';
            this.spawnBurst(prop.x, prop.y, isRock ? '#e040fb' : '#8bc34a', isRock ? 9 : 5, isRock ? 105 : 65);
            if (prop.hp <= 0) {
              this.onDestructiblePropBroken(prop);
              this.props.splice(k, 1);
            }
            consumed = true;
            break;
          }
        }

        // Hit enemies
        for (const e of this.enemies) {
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius) {
            p.hitIds.add(e.id);
            if (p.kind === 'egg_rocket') {
              this.explodeEggRocket(p);
              consumed = true;
              break;
            }
            this.damageEnemy(e, p.damage, p.burnDps);
            if (p.splashRadius) this.applySplashDamage(p.x, p.y, p.splashRadius, p.damage * 0.55, e.id);
            if (p.pierceLeft > 0) {
              p.pierceLeft -= 1;
            } else {
              consumed = true;
              break;
            }
          }
        }

        // Hit boss
        if (!consumed && this.boss && !this.boss.defeated && !p.hitIds.has(this.boss.id)) {
          if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < this.boss.radius + p.radius) {
            p.hitIds.add(this.boss.id);
            if (p.kind === 'egg_rocket') {
              this.explodeEggRocket(p);
              consumed = true;
            } else {
              this.damageBoss(
                this.boss,
                p.damage,
                Math.atan2(p.y - this.boss.y, p.x - this.boss.x),
                false,
                p.burnDps
              );
              consumed = true;
            }
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy/Boss projectile hitting player
        if (this.pz < 22 && Math.hypot(this.px - p.x, this.py - p.y) < 18 + p.radius) {
          if (!p.hitIds.has('player')) {
            p.hitIds.add('player');
            this.damagePlayer(p.damage, false);
            if (p.kind === 'ahri_charm') {
              this.charmTimer = p.charmDuration ?? 1.5;
              this.addFloatingText(this.px, this.py - 44, '💖 被九尾魅惑！', '#ff4081', 17);
            }
          }
          if (p.pierceLeft > 0) {
            p.pierceLeft -= 1;
          } else {
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private explodeEggRocket(p: Projectile): void {
    const r = p.splashRadius ?? 98;
    this.vfxQueue.push({
      type: 'explosion',
      x: p.x,
      y: p.y,
      radius: r,
      kind: 'egg',
      spawnHealOrb: Boolean(p.lifestealRatio),
    });
    this.spawnBurst(p.x, p.y, '#ffd54f', 22, 180);
    this.spawnBurst(p.x, p.y, '#fff9c4', 14, 130);
    this.addShake(6);
    this.hooks.onPlaySfx('explosion');

    let totalDealt = 0;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
        totalDealt += this.damageEnemy(e, p.damage, 0);
      }
    }
    if (this.boss && !this.boss.defeated) {
      if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) <= r + this.boss.radius) {
        // Explosive Egg Bazooka bypasses Goliathorn's front Clink armor!
        totalDealt += this.damageBoss(
          this.boss,
          p.damage,
          Math.atan2(p.y - this.boss.y, p.x - this.boss.x),
          true
        );
      }
    }
    if (p.lifestealRatio && totalDealt > 0) {
      const heal = Math.min(28, Math.max(2, Math.round(totalDealt * p.lifestealRatio)));
      this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
    }
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.elapsed += dt;
      if (t.elapsed < 0) continue; // Delayed Phase 2 staggered telegraph waiting to arm!

      if (t.kind === 'ring') {
        // Expanding shockwave ring! Check live collision with ring band; player can JUMP over!
        const progress = Math.min(1, t.elapsed / t.duration);
        const curR = t.radius + ((t.maxRadius ?? 420) - t.radius) * progress;
        const band = 26;
        const dist = Math.hypot(this.px - t.x, this.py - t.y);
        if (!t.resolved && Math.abs(dist - curR) < band) {
          if (t.jumpable && this.pz > 12) {
            // Cleanly jumped over!
            this.addFloatingText(this.px, this.py - 34, 'JUMPED!', '#80d8ff', 14);
            t.resolved = true;
          } else {
            this.damagePlayer(t.damage, false);
            t.resolved = true;
          }
        }
        if (t.elapsed >= t.duration) {
          this.telegraphs.splice(i, 1);
        }
        continue;
      }

      if (t.elapsed >= t.duration && !t.resolved) {
        t.resolved = true;
        this.resolveTelegraphImpact(t);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private resolveTelegraphImpact(t: Telegraph): void {
    const exKind =
      this.zoneDef.theme === 'water'
        ? 'water'
        : this.zoneDef.theme === 'earth'
          ? 'earth'
          : this.zoneDef.theme === 'fire'
            ? 'hellfire'
            : 'fire';
    this.vfxQueue.push({
      type: 'explosion',
      x: t.x,
      y: t.y,
      radius: Math.min(180, t.radius),
      kind: exKind,
    });
    this.spawnBurst(t.x, t.y, t.color, 18, 160);
    this.addShake(7);
    this.hooks.onPlaySfx('explosion');

    if (t.jumpable && this.pz > 16) return;

    let hitPlayer = false;
    if (t.kind === 'circle' || t.kind === 'fist') {
      if (Math.hypot(this.px - t.x, this.py - t.y) <= t.radius + 14) {
        this.damagePlayer(t.damage, false);
        hitPlayer = true;
      }
    } else if (t.kind === 'oval') {
      const rx = t.radius;
      const ry = t.radiusY ?? t.radius * 0.7;
      const nx = (this.px - t.x) / rx;
      const ny = (this.py - t.y) / ry;
      if (nx * nx + ny * ny <= 1.15) {
        this.damagePlayer(t.damage, false);
        hitPlayer = true;
      }
    } else if (t.kind === 'cone') {
      const dx = this.px - t.x;
      const dy = this.py - t.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= t.radius) {
        const a = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(a - (t.angle ?? 0)), Math.cos(a - (t.angle ?? 0))));
        if (diff <= (t.arcSpread ?? 1.0) / 2) {
          this.damagePlayer(t.damage, false);
          hitPlayer = true;
        }
      }
    }
    // Frost Knight Blizzard Freeze / Frost Slow status effect!
    if (hitPlayer && t.sourceId === 'frost_knight' && !this.save.editorGodTour) {
      if (t.label && (t.label.includes('冰封') || t.label.includes('暴雪'))) {
        this.freezeTimer = Math.max(this.freezeTimer, 0.85);
        this.frostSlowTimer = Math.max(this.frostSlowTimer, 2.5);
        this.addFloatingText(this.px, this.py - 52, '❄️ 冰封凍結！', '#00e5ff', 17);
      } else {
        this.frostSlowTimer = Math.max(this.frostSlowTimer, 2.2);
        this.addFloatingText(this.px, this.py - 46, '❄️ 冰霜緩速', '#80d8ff', 14);
      }
    }
  }

  private applyMeleeArc(
    angle: number,
    range: number,
    arc: number,
    rawDmg: number,
    bypassFrontArmor: boolean
  ): void {
    let hitAny = false;
    // Destructible props (including Desert A-Rank Treasure Rocks!)
    for (let k = this.props.length - 1; k >= 0; k--) {
      const prop = this.props[k];
      if (!prop.destructible || prop.hp === undefined) continue;
      const d = Math.hypot(prop.x - this.px, prop.y - this.py);
      if (d <= range + prop.radius) {
        prop.hp -= rawDmg;
        const isRock = prop.kind === 'desert_treasure_rock';
        this.spawnBurst(prop.x, prop.y, isRock ? '#e040fb' : '#8bc34a', isRock ? 10 : 6, isRock ? 115 : 75);
        hitAny = true;
        if (prop.hp <= 0) {
          this.onDestructiblePropBroken(prop);
          this.props.splice(k, 1);
        }
      }
    }

    for (const e of this.enemies) {
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy);
      if (d <= range + e.radius) {
        const a = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)));
        if (diff <= arc / 2) {
          this.damageEnemy(e, rawDmg, 0);
          // Minimal Souls-like poise knockback (cannot stun-lock mobs by mashing!)
          if (d > 1) {
            const kb = e.isElite ? 3 : 6;
            e.x += (dx / d) * kb;
            e.y += (dy / d) * kb;
          }
          hitAny = true;
        }
      }
    }

    if (this.boss && !this.boss.defeated) {
      const dx = this.boss.x - this.px;
      const dy = this.boss.y - this.py;
      const d = Math.hypot(dx, dy);
      if (d <= range + this.boss.radius) {
        const a = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)));
        if (diff <= arc / 2) {
          const hitFromAngle = Math.atan2(this.py - this.boss.y, this.px - this.boss.x);
          this.damageBoss(this.boss, rawDmg, hitFromAngle, bypassFrontArmor);
          hitAny = true;
        }
      }
    }

    if (hitAny) {
      // Keep combat buttery smooth (no jarring micro-freeze hit-stop stutter during Boss combos!)
      this.addShake(3.2);
      this.camKickX = Math.cos(angle) * 5.5;
      this.camKickY = Math.sin(angle) * 5.5;
    }
  }

  private spawnRandomDesertTreasureRocks(def: ZoneDef, count: number): void {
    const spawned: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 36; attempt++) {
        const rx = 420 + Math.random() * (def.width - 840);
        const ry = 420 + Math.random() * (def.height - 840);
        const nearCamp =
          def.safeCamp && Math.hypot(rx - def.safeCamp.x, ry - def.safeCamp.y) < 420;
        const nearPortal = def.portals.some((p) => Math.hypot(rx - p.x, ry - p.y) < 190);
        const inPit = def.pits.some(
          (p) => rx > p.x - 80 && rx < p.x + p.w + 80 && ry > p.y - 80 && ry < p.y + p.h + 80
        );
        const inWall = def.walls.some(
          (w) => rx > w.x - 70 && rx < w.x + w.w + 70 && ry > w.y - 70 && ry < w.y + w.h + 70
        );
        const tooClose = spawned.some((s) => Math.hypot(rx - s.x, ry - s.y) < 520);
        if (!nearCamp && !nearPortal && !inPit && !inWall && !tooClose) {
          spawned.push({ x: rx, y: ry });
          this.props.push({
            id: `desert_rock_${def.id}_${i}_${Date.now().toString(36)}`,
            kind: 'desert_treasure_rock',
            x: Math.round(rx),
            y: Math.round(ry),
            radius: 34,
            hp: 165,
            maxHp: 165,
            destructible: true,
            solid: true,
          });
          break;
        }
      }
    }
  }

  private onDestructiblePropBroken(prop: PropObject): void {
    if (prop.kind === 'desert_treasure_rock') {
      // 100% GUARANTEED random cross-class A-Rank (epic) gear drop!
      const tplId = rollRandomCrossClassARankItemId();
      const item = createItem(tplId);
      this.spawnGearDrop(prop.x, prop.y, item);
      this.spawnLoot(prop.x + 26, prop.y + 12, 'gold', 120 + Math.floor(Math.random() * 90));
      this.spawnBurst(prop.x, prop.y, '#e040fb', 24, 180);
      this.spawnBurst(prop.x, prop.y, '#ffd54f', 16, 150);
      this.addShake(6.5);
      this.hooks.onPlaySfx('unlock');
      this.addFloatingText(
        prop.x,
        prop.y - 42,
        this.save.settings.language === 'zh'
          ? `💎 擊碎秘石！掉落【A級】${item.nameZh}`
          : `💎 Treasure Rock Shattered! [A-Rank] ${item.name}`,
        '#ea80fc',
        16
      );
      return;
    }
    this.spawnBurst(prop.x, prop.y, '#6d4c41', 12, 110);
    if (Math.random() < 0.5) {
      this.spawnLoot(prop.x, prop.y, 'gold', 18 + Math.floor(Math.random() * 22));
    }
  }

  /** Called when the player answers the Map 3 Desert Tent Woman's riddle correctly: 100% GUARANTEES a random cross-class A-Rank item! */
  public claimDesertTentARankReward(): { item: GearItem; alreadyClaimed: boolean } {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    const alreadyClaimed = Boolean(flags.desertTentQuizClaimed);
    const item = createItem(rollRandomCrossClassARankItemId());
    if (!alreadyClaimed) {
      flags.desertTentQuizClaimed = true;
      this.save.inventory.push(item);
      this.hooks.onPlaySfx('unlock');
      this.hooks.onLootToast(item);
      this.addFloatingText(
        this.px,
        this.py - 52,
        this.save.settings.language === 'zh'
          ? `⛺ 獲得帳篷神秘贈禮：【A級】${item.nameZh}！`
          : `⛺ Desert Tent Gift: [A-Rank] ${item.name}!`,
        '#ea80fc',
        17
      );
      this.hooks.onSaveRequested();
    }
    return { item, alreadyClaimed };
  }

  /** Rescues Princess Suli from the Blood Sacrifice Altar after defeating Blood Lord Moghr! */
  public rescuePrincessSuli(): { alreadyRescued: boolean } {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    const alreadyRescued = Boolean(flags.princessSavedByNeedle && this.save.defeatedBosses.includes('blood_lord'));
    flags.princessSavedByNeedle = true;
    this.save.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStamina;
    this.counterBuffTimer = Math.max(this.counterBuffTimer, 25);
    this.hooks.onPlaySfx('victory');
    this.addFloatingText(
      this.px,
      this.py - 56,
      this.save.settings.language === 'zh'
        ? '👸 成功救出雪莉公主！全滿回復＋聖光祝福！'
        : '👸 Princess Sherry Rescued! Full Heal + Royal Blessing!',
      '#ffd54f',
      18
    );
    this.hooks.onSaveRequested();
    return { alreadyRescued };
  }

  /** Evaluates the 8-Stage Saintess Crusade (3 Main Story intersections + 5 EXCLUSIVE Saintess trials/boss; Finale = Necromancer Knight!) */
  public getSaintessQuestStatus(): {
    accepted: boolean;
    reportStep: number;
    claimed: boolean;
    stages: Array<{ no: number; icon: string; titleZh: string; linkZh: string; exclusive: boolean; done: boolean; reported: boolean }>;
    completedCount: number;
    canReportNext: boolean;
    allDone: boolean;
  } {
    ensureStoryProgress(this.save);
    const flags = this.save.storyProgress!.flags ?? {};
    const reportStep = Math.max(0, Math.min(8, flags.saintessReportStep ?? 0));
    const b = this.save.defeatedBosses;
    const metKing = Boolean(this.save.storyProgress?.metNpcs?.includes('king')) || b.includes('chicken_king');
    const rawStages = [
      { no: 1, icon: '⛪', titleZh: '①【聖女專屬】灰木聖水淨化', linkZh: '探索灰木原野並升至 Lv.4 淨化污穢', exclusive: true, done: this.save.level >= 4 || b.length >= 1 },
      { no: 2, icon: '👑', titleZh: '②【主線交匯】拜見衰王確認舊誓', linkZh: '揭示聖女・王室・血教三角宿怨', exclusive: false, done: metKing },
      { no: 3, icon: '🕯️', titleZh: '③【聖女專屬】落櫻聖燈驅散血霧', linkZh: '深入落櫻幽林並達 Lv.10 淨化結界', exclusive: true, done: this.save.level >= 10 || b.includes('tree_king') },
      { no: 4, icon: '⚔️', titleZh: '④【主線交匯】英靈墓地・黑刃守墓王', linkZh: '奪回教堂失落「命定之死」聖刃', exclusive: false, done: b.includes('crypt_warden') },
      { no: 5, icon: '💎', titleZh: '⑤【聖女專屬】荒沙血咒秘石淨化', linkZh: '踏足荒沙遺跡・打破血教詛咒秘石', exclusive: true, done: Boolean(flags.desertTentQuizClaimed) || this.save.level >= 18 || b.includes('beetle_king') },
      { no: 6, icon: '🌫️', titleZh: '⑥【聖女專屬】沙霧迷域亡魂超渡', linkZh: '深入無盡沙霧迷域・開闢死靈陵殿入口', exclusive: true, done: this.save.level >= 22 || b.includes('necro_knight') },
      { no: 7, icon: '🩸', titleZh: '⑦【主線交匯・分支】鮮血祭壇解封雪莉公主', linkZh: '斬殺鮮血君王・打破血祭救出雪莉公主', exclusive: false, done: b.includes('blood_lord') },
      { no: 8, icon: '💀', titleZh: '⑧【聖女最終關】迷霧死靈騎士王', linkZh: '超渡初代聖殿團長 ➜ 掉 S級骨灰＋領 S級聖女套裝', exclusive: true, done: b.includes('necro_knight') },
    ];
    const stages = rawStages.map((s) => ({
      ...s,
      reported: reportStep >= s.no,
    }));
    const nextStage = stages[reportStep];
    const canReportNext = Boolean(
      nextStage && (nextStage.done || this.save.editorFreeRoam) && reportStep < 8
    );
    const completedCount = stages.filter((s) => s.done).length;
    return {
      accepted: Boolean(flags.saintessQuestAccepted),
      reportStep,
      claimed: Boolean(flags.saintessSetClaimed),
      stages,
      completedCount,
      canReportNext,
      allDone: reportStep >= 8 || (completedCount >= 8) || Boolean(this.save.editorFreeRoam),
    };
  }

  public acceptSaintessQuest(): void {
    ensureStoryProgress(this.save);
    (this.save.storyProgress!.flags ??= {}).saintessQuestAccepted = true;
    this.hooks.onPlaySfx('unlock');
    this.hooks.onSaveRequested();
  }

  /** Reports back to Saintess Seraphina at Ashwood Church (8 round-trips total); Report #8 unlocks the full S-Rank Saintess Set! */
  public reportSaintessStage(): { ok: boolean; step: number; rewardedSet: GearItem[] } {
    const st = this.getSaintessQuestStatus();
    if (!st.canReportNext) return { ok: false, step: st.reportStep, rewardedSet: [] };
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    flags.saintessQuestAccepted = true;
    const nextStep = Math.min(8, st.reportStep + 1);
    flags.saintessReportStep = nextStep;
    const goldGain = 150 + nextStep * 75;
    this.save.gold += goldGain;
    this.gainXp(120 + nextStep * 65);
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 52,
      `🕊️ 完成聖女第 ${nextStep}/8 關回報！+${goldGain}g`,
      '#fff59d',
      16
    );
    let rewardedSet: GearItem[] = [];
    if (nextStep >= 8 && !flags.saintessSetClaimed) {
      const claim = this.claimSaintessSetReward();
      rewardedSet = claim.items;
    } else {
      this.hooks.onSaveRequested();
    }
    return { ok: true, step: nextStep, rewardedSet };
  }

  public claimSaintessSetReward(): { ok: boolean; items: GearItem[] } {
    const st = this.getSaintessQuestStatus();
    if (!st.allDone || st.claimed) return { ok: false, items: [] };
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    flags.saintessQuestAccepted = true;
    flags.saintessSetClaimed = true;
    const ids = getSaintessSetIds(this.save.heroClass);
    const items = ids.map((id) => createItem(id));
    for (const it of items) {
      this.save.inventory.push(it);
      this.hooks.onLootToast(it);
    }
    this.hooks.onPlaySfx('victory');
    this.addFloatingText(this.px, this.py - 56, '🕊️ 獲得全套【S級・聖女熾天使套裝】！', '#fff59d', 18);
    this.hooks.onSaveRequested();
    return { ok: true, items };
  }

  /** Switches player faction allegiance between Saintess Sanctuary & Blood Cult Stronghold! */
  public setFactionAllegiance(faction: 'saintess' | 'blood_cult'): void {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    flags.factionAllegiance = faction;
    this.hooks.onPlaySfx(faction === 'blood_cult' ? 'fire_roar' : 'unlock');
    this.addFloatingText(
      this.px,
      this.py - 54,
      faction === 'blood_cult'
        ? '🩸 你已叛變投靠【血教】！獲得鮮血使徒印記！'
        : '🕊️ 你已回歸／堅守【聖女教廷】！',
      faction === 'blood_cult' ? '#ff5252' : '#fff59d',
      17
    );
    this.hooks.onSaveRequested();
  }

  /**
   * Dark Usurper Betrayal Route:
   * Player betrayed Saintess to Blood Cult -> Slays Blood Lord Moghr -> Usurps his throne, sacrifices Princess Suli,
   * becomes the Supreme Blood Lord, and claims the full 5-Piece S-Rank Blood Cult Set + Blood Cult Relic!
   */
  public claimBloodUsurperEnding(): { ok: boolean; items: GearItem[] } {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    if (flags.factionAllegiance !== 'blood_cult') return { ok: false, items: [] };
    if (!this.save.defeatedBosses.includes('blood_lord') && !this.save.editorFreeRoam) {
      return { ok: false, items: [] };
    }
    if (flags.bloodUsurperClaimed) return { ok: false, items: [] };
    flags.bloodUsurperClaimed = true;
    const ids = getBloodCultSetIds(this.save.heroClass);
    const items = ids.map((id) => createItem(id));
    for (const it of items) {
      this.save.inventory.push(it);
      this.hooks.onLootToast(it);
    }
    this.save.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStamina;
    this.hooks.onPlaySfx('fire_roar');
    this.addFloatingText(
      this.px,
      this.py - 58,
      '🩸 弒王篡位！你已取代鮮血君王並獲得全套【S級血教套裝】！',
      '#ff1744',
      18
    );
    this.hooks.onSaveRequested();
    return { ok: true, items };
  }

  private applySplashDamage(
    x: number,
    y: number,
    radius: number,
    dmg: number,
    excludeId?: string
  ): void {
    for (const e of this.enemies) {
      if (e.id === excludeId) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, dmg, 0);
      }
    }
  }

  /**
   * Berserker Signature Per-1% HP Sequential Rage Passive (狂血每 1% 微調・30% 三成血封頂):
   * - Slowest attack speed (0.44s) & move speed (-9%) with highest HP (+72) and low base DEF (+2) at full HP
   * - Scales continuously on EVERY 1% HP dropped (missingPct = 1..70), capping strictly at <= 30% HP:
   *   1st Priority (99% -> 30% HP, 70 steps): Defense +0.20 DEF per 1% HP lost -> MAX CAP +14 DEF at 30% HP
   *   2nd Priority (80% -> 30% HP, 50 steps): Move Speed +0.48% per 1% HP lost -> MAX CAP +24% Speed at 30% HP
   *   3rd Priority (60% -> 30% HP, 30 steps): Attack +0.93% & Attack Speed +0.60% per 1% -> MAX CAP +28% ATK & +18% ASPD at 30% HP
   *   Missing-HP Lifesteal (99% -> 30% HP, 70 steps): +0.143% per 1% -> MAX CAP +10% extra (13% total) at 30% HP
   * At <= 30% HP (三成血), ALL stats reach exact maximum cap and surpass other classes, rewarding high-skill HP control!
   */
  public getBerserkerRageBonuses(): {
    tier: 0 | 1 | 2 | 3;
    missingPct: number;
    atPeakCap: boolean;
    bonusArmor: number;
    speedMult: number;
    atkMult: number;
    atkSpdMult: number;
    bonusLifesteal: number;
  } {
    if (this.save.heroClass !== 'berserker') {
      return {
        tier: 0,
        missingPct: 0,
        atPeakCap: false,
        bonusArmor: 0,
        speedMult: 1,
        atkMult: 1,
        atkSpdMult: 1,
        bonusLifesteal: 0,
      };
    }
    const hpRatio = Math.max(0, Math.min(1, this.save.hp / Math.max(1, this.stats.maxHp)));
    // Exact 1% HP drop increments from 99% HP (1) down to 30% HP (70 = MAX CAP)
    const missingPct = Math.min(70, Math.max(0, Math.floor((1 - hpRatio + 1e-9) * 100)));
    const atPeakCap = missingPct >= 70;

    // Lifesteal: scales every 1% HP lost from 99% -> 30% HP (capped at +6% extra -> 9% total so Berserker rewards skill without immortal healing!)
    const bonusLifesteal = (missingPct / 70) * 0.06;

    // 1st priority (99% -> 30% HP, 70 steps): +0.20 DEF per 1% HP lost -> MAX +14 DEF
    const bonusArmor = Math.round(missingPct * 0.2 * 10) / 10;

    // 2nd priority (<= 80% -> 30% HP, 50 steps): +0.48% Move Speed per 1% HP lost -> MAX +24%
    const spdSteps = Math.max(0, missingPct - 20);
    const speedMult = 1 + spdSteps * 0.0048;

    // 3rd priority (<= 60% -> 30% HP, 30 steps): +0.93% ATK & +0.60% ASPD per 1% -> MAX +28% ATK & +18% ASPD
    const atkSteps = Math.max(0, missingPct - 40);
    const atkMult = 1 + (atkSteps / 30) * 0.28;
    const atkSpdMult = 1 + (atkSteps / 30) * 0.18;

    const tier: 0 | 1 | 2 | 3 = missingPct >= 40 ? 3 : missingPct >= 20 ? 2 : missingPct >= 1 ? 1 : 0;
    return { tier, missingPct, atPeakCap, bonusArmor, speedMult, atkMult, atkSpdMult, bonusLifesteal };
  }

  /** Computes live lifesteal including Berserker's capped Missing-HP Bloodlust passive (up to +10% extra). */
  public getEffectiveLifesteal(): number {
    return this.stats.lifesteal + this.getBerserkerRageBonuses().bonusLifesteal;
  }

  private applyCombatLifesteal(dmg: number): void {
    const ls = this.getEffectiveLifesteal();
    if (ls <= 0 || this.save.hp >= this.stats.maxHp || this.lifestealCooldown > 0) return;
    // 0.45s internal cooldown + strict per-proc cap (<= 4.5% MaxHP / 24 HP) so AoE skills NEVER multi-proc full heals!
    this.lifestealCooldown = 0.45;
    const maxSingleHeal = Math.min(24, Math.max(4, Math.round(this.stats.maxHp * 0.045)));
    const heal = Math.min(maxSingleHeal, Math.max(1, Math.round(dmg * ls)));
    this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
    if (this.save.heroClass === 'berserker' && this.save.hp / Math.max(1, this.stats.maxHp) < 0.7) {
      this.addFloatingText(this.px + (Math.random() - 0.5) * 18, this.py - 34, `+${heal}`, '#ff5252', 12);
    }
  }

  /** True when the player stands inside the Overworld Camp Safe Sanctuary (camp plaza + ~2 tiles buffer = 280px). */
  public isPlayerInCampSafeZone(): boolean {
    const camp = this.zoneDef.safeCamp;
    if (!camp || !this.zoneDef.isRegionOverworld) return false;
    if (this.activeTrial?.id === 'ch1_ambush') return false;
    return Math.hypot(this.px - camp.x, this.py - camp.y) <= 280;
  }

  public damageEnemy(e: EnemyEntity, rawDmg: number, burnDps = 0): number {
    const isCrit = Math.random() < this.stats.critChance + (this.physickFlameTimer > 0 ? 0.15 : 0);
    let sentinelArmorMult = 1.0;
    let underleveledSentinel = false;
    if (e.isSentinel) {
      e.alerted = true;
      const isAdminEgg = this.save.activeWeapon === 'egg_bazooka' && this.save.unlockedEggBazooka;
      const gap = Math.max(0, (e.sentinelLevel ?? 20) - 3 - this.save.level);
      if (this.save.settings.difficulty === 'classic' && !isAdminEgg && gap > 0 && rawDmg < 50000) {
        sentinelArmorMult = Math.max(0.14, 1 - gap * 0.11);
        underleveledSentinel = true;
      }
    }
    if (e.isDragon && e.kind.startsWith('dragon_wild_') && this.save.level < 20) {
      e.alerted = true;
      const isAdminEgg = this.save.activeWeapon === 'egg_bazooka' && this.save.unlockedEggBazooka;
      if (this.save.settings.difficulty === 'classic' && !isAdminEgg && rawDmg < 50000) {
        sentinelArmorMult = 0.22;
        underleveledSentinel = true;
      }
    }
    const isAssistHit = !this.coopMode && !this.boss && Boolean(e.engagedByPeerId);
    // Assisting a friend on a shared wild monster deals strictly 20%–30% damage so co-op overworld stays challenging!
    const assistMult = isAssistHit ? 0.2 + Math.random() * 0.1 : 1.0;
    // Anti-Cheese Camp Safe Zone: attacking wild monsters from inside camp deals strictly 10% damage (prevents ranged camp-farming!)
    const inCampSafePenalty = !e.eventId && this.isPlayerInCampSafeZone();
    const campPenaltyMult = inCampSafePenalty ? 0.1 : 1.0;
    const dmg = Math.max(
      1,
      Math.round(rawDmg * sentinelArmorMult * assistMult * campPenaltyMult * (isCrit ? this.stats.critDamageMult : 1.0))
    );
    const effectiveBurnDps = burnDps * sentinelArmorMult * assistMult * campPenaltyMult;
    e.hp -= dmg;
    e.hitFlash = 0.14;
    if (!isAssistHit) {
      e.localEngaged = true;
    }
    e.engagedResetTimer = 12;
    if (effectiveBurnDps > 0) {
      e.burnTimer = 3.0;
      e.burnDps = Math.max(e.burnDps, effectiveBurnDps);
    }
    const zh = this.save.settings.language === 'zh';
    this.addFloatingText(
      e.x + (Math.random() - 0.5) * 20,
      e.y - e.radius - 8,
      inCampSafePenalty
        ? `${dmg} (${zh ? '⛺安全區10%' : '⛺Safe 10%'})`
        : underleveledSentinel
          ? `${dmg} (微傷・快逃!)`
          : isAssistHit
            ? `${dmg} (${zh ? '協戰30%' : 'Assist 30%'})`
            : isCrit
              ? `${dmg}!`
              : `${dmg}`,
      inCampSafePenalty
        ? '#b0bec5'
        : underleveledSentinel
          ? '#ff8a80'
          : isAssistHit
            ? '#80d8ff'
            : isCrit
              ? '#ffd54f'
              : '#ffffff',
      isCrit && !inCampSafePenalty ? 19 : inCampSafePenalty || isAssistHit ? 13 : 15
    );
    this.spawnBurst(e.x, e.y, isCrit ? '#ffd54f' : isAssistHit ? '#80d8ff' : '#ff8a65', 6, 95);
    this.applyCombatLifesteal(dmg);
    this.hooks.onPlaySfx('hit');
    if (!this.coopMode && !this.boss && e.syncId && this.onOverworldMobHit) {
      this.onOverworldMobHit({
        zone: this.zoneDef.id,
        syncId: e.syncId,
        dmg,
        burnDps: effectiveBurnDps,
        hpAfter: Math.max(0, e.hp),
        maxHp: e.maxHp,
        alreadyScaledAssist: isAssistHit,
      });
    }
    return dmg;
  }

  /** Exports live shared overworld wild monsters (called by Zone Host for real-time multiplayer sync). */
  public exportSharedOverworldMobs(): Array<{
    syncId: string;
    kind: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    facing: number;
    isElite?: boolean;
    isSentinel?: boolean;
    isDragon?: boolean;
  }> {
    if (this.coopMode || this.boss) return [];
    const out: Array<{
      syncId: string;
      kind: string;
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      facing: number;
      isElite?: boolean;
      isSentinel?: boolean;
      isDragon?: boolean;
    }> = [];
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.eventId) continue;
      if (!e.syncId) e.syncId = `${this.zoneDef.id}:d_${++this.mobSyncSeq}`;
      out.push({
        syncId: e.syncId,
        kind: e.kind,
        x: Math.round(e.x),
        y: Math.round(e.y),
        hp: Math.round(e.hp),
        maxHp: Math.round(e.maxHp),
        facing: Number(e.facing.toFixed(2)),
        isElite: e.isElite,
        isSentinel: e.isSentinel,
        isDragon: e.isDragon,
      });
    }
    return out;
  }

  /** Synchronizes local wild monsters to the shared Zone Host state so friends see & fight the exact same monsters! */
  public applySharedOverworldMobs(
    mobs: Array<{
      syncId: string;
      kind: string;
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      facing: number;
      engagedById?: string | null;
      engagedByName?: string | null;
    }>
  ): void {
    if (this.coopMode || this.boss) return;
    const bySync = new Map<string, EnemyEntity>();
    for (const e of this.enemies) {
      if (e.syncId) bySync.set(e.syncId, e);
    }
    const remoteIds = new Set<string>();
    for (const m of mobs) {
      if (!m.syncId || m.hp <= 0) continue;
      remoteIds.add(m.syncId);
      const local = bySync.get(m.syncId);
      const peerOwner = m.engagedById && m.engagedById !== this.localOnlinePlayerId ? m.engagedById : undefined;
      if (local) {
        // Smoothly pull toward shared position so both players attack the exact same monster spot!
        const dist = Math.hypot(m.x - local.x, m.y - local.y);
        if (dist > 280) {
          local.x = m.x;
          local.y = m.y;
        } else {
          local.x += (m.x - local.x) * 0.34;
          local.y += (m.y - local.y) * 0.34;
        }
        local.facing = m.facing;
        local.maxHp = Math.max(1, m.maxHp);
        local.hp = Math.min(local.hp, m.hp);
        if (Math.abs(local.hp - m.hp) > local.maxHp * 0.35) {
          local.hp = m.hp;
        }
        if (peerOwner) {
          local.engagedByPeerId = peerOwner;
          local.engagedByPeerName = m.engagedByName ?? undefined;
          local.engagedResetTimer = 12;
        } else if (!m.engagedById) {
          local.engagedByPeerId = undefined;
          local.engagedByPeerName = undefined;
        }
      } else {
        const spawned = this.spawnEnemy(m.kind as EnemyEntity['kind'], m.x, m.y);
        spawned.syncId = m.syncId;
        spawned.maxHp = Math.max(1, m.maxHp);
        spawned.hp = Math.min(spawned.maxHp, m.hp);
        spawned.facing = m.facing;
        if (peerOwner) {
          spawned.engagedByPeerId = peerOwner;
          spawned.engagedByPeerName = m.engagedByName ?? undefined;
          spawned.engagedResetTimer = 12;
        }
      }
    }
    // Remove stale non-event local mobs that are dead/absent on the shared Zone Host
    this.enemies = this.enemies.filter((e) => e.eventId || !e.syncId || remoteIds.has(e.syncId));
  }

  /** Applies a real-time hit/kill landed by an online teammate on a shared wild monster (Last-Hit gets EXP & Gold!). */
  public applyRemoteMobHit(evt: {
    zone: ZoneId;
    syncId: string;
    dmg: number;
    burnDps?: number;
    newHp: number;
    maxHp: number;
    byId?: string;
    byName: string;
    killed: boolean;
    assisted?: boolean;
    engagedById?: string | null;
    engagedByName?: string | null;
  }): void {
    if (this.coopMode || this.zoneDef.id !== evt.zone) return;
    const idx = this.enemies.findIndex((e) => e.syncId === evt.syncId);
    if (idx < 0) return;
    const e = this.enemies[idx];
    e.hp = Math.max(0, Math.min(e.hp - evt.dmg, evt.newHp));
    e.hitFlash = 0.14;
    const ownerId = evt.engagedById ?? evt.byId;
    if (ownerId && ownerId !== this.localOnlinePlayerId && !e.localEngaged) {
      e.engagedByPeerId = ownerId;
      e.engagedByPeerName = evt.engagedByName ?? evt.byName;
      e.engagedResetTimer = 12;
    }
    if (evt.burnDps && evt.burnDps > 0) {
      e.burnTimer = Math.max(e.burnTimer, 2.5);
      e.burnDps = Math.max(e.burnDps, evt.burnDps);
    }
    const zh = this.save.settings.language === 'zh';
    this.addFloatingText(
      e.x + (Math.random() - 0.5) * 20,
      e.y - e.radius - 10,
      evt.assisted ? `${evt.dmg} (${evt.byName}${zh ? '協戰' : ' Assist'})` : `${evt.dmg} (${evt.byName})`,
      '#80d8ff',
      14
    );
    this.spawnBurst(e.x, e.y, '#80d8ff', 5, 85);
    if (evt.killed || e.hp <= 0) {
      e.hp = 0;
      e.killedByPeerName = evt.byName;
      this.handleEnemyKilled(e);
      this.enemies.splice(idx, 1);
    }
  }

  public damageBoss(
    boss: BossEntity,
    rawDmg: number,
    hitFromAngle: number,
    bypassFrontArmor: boolean,
    burnDps = 0
  ): number {
    if (boss.defeated) return 0;

    // 1. Tree King Green Guardian Shield vs Mother Hen Chicken Body-Block + 50% Defense!
    if (boss.shieldCount > 0 && boss.id === 'tree_king') {
      this.addFloatingText(
        boss.x,
        boss.y - boss.radius - 12,
        'SHIELDED! Kill Green Trees!',
        '#b0bec5',
        14
      );
      this.hooks.onPlaySfx('clink');
      return 0;
    }

    if ((boss.airborneTimer ?? 0) > 0 && (boss.z ?? 0) > 60) {
      return 0;
    }

    let chickenDefMult = 1.0;
    if (boss.id === 'chicken_king' && boss.shieldCount > 0) {
      // Loyal Guard Chickens BODY-BLOCK incoming attacks aimed straight at Mother Hen (BOTH Phase 1 & Phase 2)!
      if (!bypassFrontArmor) {
        const blocker = this.enemies.find((en) => {
          if (en.kind !== 'chicken_minion' || en.hp <= 0) return false;
          const bd = Math.hypot(en.x - boss.x, en.y - boss.y);
          if (bd > 135) return false;
          const ba = Math.atan2(en.y - boss.y, en.x - boss.x);
          const diff = Math.abs(Math.atan2(Math.sin(ba - hitFromAngle), Math.cos(ba - hitFromAngle)));
          return diff < 0.62;
        });
        if (blocker) {
          this.damageEnemy(blocker, rawDmg, burnDps);
          this.addFloatingText(
            blocker.x,
            blocker.y - 34,
            this.save.settings.language === 'zh' ? '小雞擋招!' : 'BLOCKED!',
            '#ffe082',
            14
          );
          this.hooks.onPlaySfx('clink');
          return 0;
        }
      }
      // Whenever ANY guard chicken is alive, Mother Hen gains +50% Defense (takes 50% reduced damage)!
      chickenDefMult = 0.5;
    }

    // 2. Goliathorn's Front Carapace Armor Deflection ("Clink!") — COMPLETELY BROKEN during Pillar-Crash Stun!
    const isStunned = Boolean(boss.stunTimer && boss.stunTimer > 0);
    if (boss.frontArmorArc && !bypassFrontArmor && !isStunned) {
      const diff = Math.abs(
        Math.atan2(Math.sin(hitFromAngle - boss.facing), Math.cos(hitFromAngle - boss.facing))
      );
      if (diff < boss.frontArmorArc / 2) {
        const reduced = Math.max(1, Math.round(rawDmg * 0.15));
        boss.hp = Math.max(0, boss.hp - reduced);
        this.addFloatingText(boss.x + Math.cos(boss.facing) * 42, boss.y - 36, 'Clink', '#cfd8dc', 17);
        this.vfxQueue.push({
          type: 'clink',
          x: boss.x + Math.cos(boss.facing) * 55,
          y: boss.y + Math.sin(boss.facing) * 42,
        });
        this.spawnBurst(boss.x + Math.cos(boss.facing) * 55, boss.y + Math.sin(boss.facing) * 55, '#ffffff', 7, 130);
        this.hooks.onPlaySfx('clink');
        if (boss.hp <= 0) this.handleBossDefeated(boss);
        return reduced;
      }
    }

    const isCrit = Math.random() < this.stats.critChance + (this.physickFlameTimer > 0 ? 0.15 : 0);
    // Recommended Level + 5 Comfort Curve:
    // Each Boss has a recommended level (Lv.10 / 15 / 20 / 25); normal comfort victory expects player.level >= boss.level + 5!
    // Below boss.level + 5, non-counter player damage scales down unless landing Perfect Dodge Counter Crits or Admin Egg Bazooka.
    const comfortLevel = boss.level + 5;
    const levelGap = Math.max(0, comfortLevel - this.save.level);
    const isAdminEgg = this.save.activeWeapon === 'egg_bazooka' && this.save.unlockedEggBazooka;
    const levelPenalty =
      this.save.settings.difficulty === 'classic' &&
      !this.lastAttackWasCounter &&
      !isAdminEgg &&
      levelGap > 0 &&
      rawDmg < 50000
        ? Math.max(0.32, 1 - levelGap * 0.055)
        : 1.0;
    const stunBreakMult = isStunned ? 2.0 : 1.0;
    const frostDebuffMult = boss.frostDebuffTimer && boss.frostDebuffTimer > 0 ? 1.2 : 1.0;
    const dmg = Math.max(
      1,
      Math.round(
        rawDmg *
          chickenDefMult *
          levelPenalty *
          stunBreakMult *
          frostDebuffMult *
          (isCrit ? this.stats.critDamageMult : 1.0)
      )
    );
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlash = 0.12;
    if (burnDps > 0) {
      boss.burnTimer = 3.5;
      boss.burnDps = Math.max(boss.burnDps, burnDps * stunBreakMult);
    }

    // Bosses have heavy super-armor: 100% immune to knockback & normal-hit stagger!
    // ONLY rare Critical Hits (or Perfect Dodge Counters) chip a tiny sliver of Boss poise!
    const syn = getActiveBuildSynergy(this.save);
    const basePoiseHit =
      isCrit || this.lastAttackWasCounter
        ? (this.lastAttackWasCounter ? 18 : 12) *
          (syn.hasPoiseRelic ? 1.25 : 1.0)
        : 0;
    const bleedHit = syn.hasBloodRelic ? 22 : 0;
    const frostHit = syn.hasFrostRelic ? 18 : 0;
    this.applyBossPoiseAndStatus(boss, basePoiseHit, bleedHit, frostHit);

    this.addFloatingText(
      boss.x + (Math.random() - 0.5) * 40,
      boss.y - boss.radius * 0.65,
      isStunned
        ? `${dmg} 破防2×!`
        : chickenDefMult < 1
          ? `${dmg} (防+50%)`
          : isCrit
            ? `${dmg}!`
            : `${dmg}`,
      isStunned ? '#ffea00' : chickenDefMult < 1 ? '#cfd8dc' : isCrit ? '#ffd54f' : '#ffffff',
      isStunned || isCrit ? 22 : 16
    );
    this.spawnBurst(boss.x, boss.y, isCrit ? '#ffd54f' : '#ff7043', 8, 120);
    this.applyCombatLifesteal(dmg);

    this.hooks.onPlaySfx('hit');
    if (this.coopMode && this.onCoopBossHit) {
      this.onCoopBossHit(dmg);
    }
    if (!this.coopMode && boss.hp <= 0) {
      const maxPh = boss.maxPhases ?? (boss.level >= 17 ? 3 : 2);
      if (boss.phase === 1) {
        // Phase 1 defeated -> Phase 2 FULL HP Refill!
        this.triggerBossPhaseTwo(boss);
      } else if (boss.phase === 2 && maxPh >= 3) {
        // Stage 6+ Bosses (3 FULL LIVES / 3 PHASES): Phase 2 defeated -> Phase 3 Final Awakening!
        this.triggerBossPhaseThree(boss);
      } else {
        this.handleBossDefeated(boss);
      }
    }
    return dmg;
  }

  private triggerBossPhaseThree(boss: BossEntity): void {
    boss.phase = 3;
    boss.enraged = true;
    boss.maxHp = Math.round(boss.maxHp * 1.15);
    boss.hp = boss.maxHp;
    boss.aiState = 'stalk';
    boss.attackIndex = -1;
    boss.aiTimer = 1.05;
    boss.chargeChainLeft = 0;
    boss.z = 0;
    boss.airborneTimer = 0;
    boss.lightningSpears = [];
    this.telegraphs = [];
    this.addShake(22);
    this.spawnBurst(boss.x, boss.y, '#e040fb', 48, 260);
    this.spawnBurst(boss.x, boss.y, '#ffea00', 34, 210);
    this.hooks.onPlaySfx('fire_roar');

    this.telegraphs.push({
      id: nextId('tl'),
      kind: 'ring',
      x: boss.x,
      y: boss.y,
      radius: 56,
      innerRadius: 30,
      maxRadius: 620,
      elapsed: 0,
      duration: 1.28,
      damage: Math.round(this.save.settings.difficulty === 'classic' ? 98 : 44),
      jumpable: true,
      resolved: false,
      color: '#e040fb',
      label: '💀 PHASE 3 JUMP!',
      sourceId: boss.id,
    });

    const p3Lines: Partial<Record<BossEntity['id'], string>> = {
      moon_fox: '🌺 模式 3/3【紅月九尾結界】覺醒！九瓣櫻陣降臨！',
      sea_serpent: '🌀 模式 3/3【深淵大漩渦】覺醒！引力旋渦＋內外雙海嘯！',
      beetle_king: '💥 模式 3/3【大地崩裂霸主】覺醒！碎星引力＋五隕石轟炸！',
      crypt_warden: '💀 模式 3/3【命定之死領域】覺醒！萬刃劍獄＋黑刃處決陣！',
      sun_pharaoh: '👑 模式 3/3【永恆太陽神降臨】覺醒！雙極 180° 日晷雷射全開！',
      necro_knight: '🌑 模式 3/3【噬魂死神】覺醒！先退外圈、再衝內圈反擊！',
      cerberus: '👑 模式 3/3【三首合鳴・永恆魂冠】覺醒！炎雷魂三極齊發！',
      blood_lord: '🦇 模式 3/3【鮮血王朝真祖】覺醒！血海漩渦＋五重血咒星！',
      dragon_king: '👑 模式 3/3【滅世六翼龍神】覺醒！五矛齊降＋炎雷雙極！',
    };
    boss.speech = p3Lines[boss.id] ?? `💀 第三形態・最終死鬥覺醒！密集技能全開，搵空隙閃避反擊！`;
    boss.speechTimer = 2.0;
    this.hooks.onBossEnrage(boss);
  }

  /** Removes an unequipped item from backpack when listing it on the Online Player Auction House! */
  public removeItemFromInventory(uid: string): GearItem | null {
    const idx = this.save.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return null;
    const [removed] = this.save.inventory.splice(idx, 1);
    this.hooks.onSaveRequested();
    return removed;
  }

  /** Delivers a purchased or returned item from the Online Player Auction House directly into backpack! */
  public receiveAuctionItem(item: GearItem): void {
    this.save.inventory.push(item);
    this.hooks.onPlaySfx('unlock');
    this.hooks.onSaveRequested();
  }

  /** Buys a Class-Specific D/C/B/A/S Progression Item from the Camp Class Supply Shop! */
  public buyClassGradeItem(templateId: string, price: number): boolean {
    if (this.save.gold < price) return false;
    const item = createItem(templateId);
    if (item.classReq && item.classReq !== this.save.heroClass) return false;
    this.save.gold -= price;
    this.save.inventory.push(item);
    // Auto-equip if slot empty or strictly stronger rarity!
    const rarityOrder = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
    const cur = this.save.equipped[item.slot];
    if (!cur || rarityOrder[item.rarity] > rarityOrder[cur.rarity]) {
      this.equipItem(item.uid);
    }
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 46,
      this.save.settings.language === 'zh'
        ? `✨ 購入職業道具：${item.nameZh}！`
        : `✨ Bought: ${item.name}!`,
      '#ffd54f',
      16
    );
    this.hooks.onSaveRequested();
    return true;
  }

  private triggerBossPhaseTwo(boss: BossEntity): void {
    boss.phase = 2;
    boss.enraged = true;
    // Phase 2 Evolution: +25% Max HP second form + immediate awakening shockwave!
    boss.maxHp = Math.round(boss.maxHp * 1.25);
    boss.hp = boss.maxHp;
    boss.aiState = 'stalk';
    boss.attackIndex = -1;
    boss.aiTimer = 0.85;
    boss.chargeChainLeft = 0;
    boss.z = 0;
    boss.airborneTimer = 0;
    boss.lightningSpears = [];
    this.telegraphs = [];
    this.addShake(18);
    this.spawnBurst(boss.x, boss.y, '#ff1744', 44, 240);
    this.spawnBurst(boss.x, boss.y, '#ffd54f', 28, 180);
    this.hooks.onPlaySfx('fire_roar');

    // Immediate Awakening Phase 2 Jumpable Shockwave Ring!
    this.telegraphs.push({
      id: nextId('tl'),
      kind: 'ring',
      x: boss.x,
      y: boss.y,
      radius: 54,
      innerRadius: 30,
      maxRadius: 560,
      elapsed: 0,
      duration: 1.22,
      damage: Math.round((this.save.settings.difficulty === 'classic' ? 95 : 42)),
      jumpable: true,
      resolved: false,
      color: '#ff1744',
      label: '🔥 PHASE 2 JUMP!',
      sourceId: boss.id,
    });

    const rageLine =
      boss.id === 'chicken_king'
        ? '🔥 第二形態覺醒・狂暴金羽君王！接招雙重金光波！'
        : boss.id === 'tree_king'
          ? '🔥 第二形態覺醒・血櫻古神！陰陽花幕降臨！'
          : boss.id === 'beetle_king'
            ? '🔥 第二形態覺醒・碎星霸甲將軍！連環衝鋒開始！'
            : boss.id === 'frost_knight'
              ? '❄️ 第二形態覺醒・永霜暴風劍聖！'
              : boss.id === 'crypt_warden'
                ? '💀 第二形態覺醒・冥鐵亡靈守墓王！'
                : boss.id === 'blood_lord'
                  ? '🩸 第二形態覺醒・鮮血王朝 NIHIL 三連血波！'
                  : boss.id === 'sea_serpent'
                    ? '🌊 第二形態覺醒・深淵海龍怒濤！'
                    : boss.id === 'storm_griffin'
                      ? '⛈️ 第二形態覺醒・雷霆風暴獅鷲王！'
                      : boss.id === 'moon_fox'
                        ? '🦊 第二形態覺醒・紅月九尾幻境全開！'
                        : boss.id === 'sun_pharaoh'
                          ? '☀️ 第二形態覺醒・永恆太陽神降臨！'
                          : boss.id === 'dragon_king'
                            ? '🐉 第二形態覺醒・滅龍之仇！炎雷雙絕！'
                            : '🔥 第二形態覺醒・三首共鳴！永恆魂冠之怒！';
    boss.speech = rageLine;
    boss.speechTimer = 1.6;
    boss.aiTimer = Math.max(boss.aiTimer, 1.35);

    // Summon fresh loyal guard chickens for Phase 2 Mother Hen, or 4 Green Guardians for Phase 2 Grandfather Gnarl!
    if (boss.id === 'chicken_king') {
      const need = Math.max(0, 6 - this.enemies.filter((e) => e.kind === 'chicken_minion').length);
      for (let i = 0; i < need; i++) {
        const a = (i / Math.max(1, need)) * Math.PI * 2;
        this.spawnEnemy('chicken_minion', boss.x + Math.cos(a) * 115, boss.y + Math.sin(a) * 95);
      }
    } else if (boss.id === 'tree_king') {
      const spots = [
        { x: boss.homeX - 280, y: boss.homeY + 140 },
        { x: boss.homeX + 280, y: boss.homeY + 140 },
        { x: boss.homeX - 180, y: boss.homeY + 320 },
        { x: boss.homeX + 180, y: boss.homeY + 320 },
      ];
      for (const s of spots) this.spawnEnemy('green_guardian', s.x, s.y);
    }
    this.hooks.onBossEnrage(boss);
  }

  public triggerPerfectDodge(): void {
    this.dodgeWindowTimer = 0;
    this.invulnTimer = Math.max(this.invulnTimer, 0.55);
    this.counterBuffTimer = 2.6;
    this.stamina = Math.min(this.stats.maxStamina, this.stamina + 26);
    this.hitLagTimer = 0.018;
    this.addFloatingText(
      this.px,
      this.py - 46,
      this.save.settings.language === 'zh' ? '⚡ 完美閃避！反擊強化' : '⚡ PERFECT DODGE!',
      '#00e5ff',
      18
    );
    this.spawnBurst(this.px, this.py, '#00e5ff', 16, 155);
    this.hooks.onPlaySfx('unlock');
  }

  public damagePlayer(rawDmg: number, ignoreInvuln: boolean): void {
    if (this.dead || this.coopDowned || this.save.editorGodTour) return;
    // Camp Safe Sanctuary: wild monsters & stray projectiles CANNOT harm a player resting inside camp!
    if (!ignoreInvuln && this.isPlayerInCampSafeZone()) return;
    if (!ignoreInvuln && this.dodgeWindowTimer > 0) {
      this.triggerPerfectDodge();
      return;
    }
    if (!ignoreInvuln && this.invulnTimer > 0) return;
    // Enhanced Melee Shadow Assassin Passive: 18%+ passive Shadow Evasion (avoids 1-shots & primes Ambush!)
    if (!ignoreInvuln && this.save.heroClass === 'assassin') {
      const evadeChance = Math.min(0.35, 0.18 + this.stats.daggerEvasionBonus);
      if (Math.random() < evadeChance) {
        this.invulnTimer = 0.3;
        this.shadowAmbushTimer = 2.5;
        this.spawnBurst(this.px, this.py, '#e040fb', 10, 125);
        this.addFloatingText(
          this.px,
          this.py - 38,
          this.save.settings.language === 'zh' ? '💨 暗影閃避!' : '💨 SHADOW EVADE!',
          '#ea80fc',
          15
        );
        this.hooks.onPlaySfx('jump');
        return;
      }
    }
    const rawArmor = this.stats.armor + this.getBerserkerRageBonuses().bonusArmor;
    // S-Rank Bosses pierce 25% of player DEF so even Full S-Rank heroes still face genuine lethal danger if they don't dodge!
    const inSRankBoss = Boolean(this.boss && !this.boss.defeated && getBossGrade(this.boss.id) === 'S');
    const effectiveArmor = inSRankBoss ? rawArmor * 0.75 : rawArmor;
    const mitigation = 100 / (100 + effectiveArmor * 1.65);
    // Recommended Level + 5 Boss Pressure: fighting below (boss.level + 5) hits noticeably harder!
    const activeBossGap =
      this.save.settings.difficulty === 'classic' && this.boss && !this.boss.defeated
        ? Math.max(0, this.boss.level + 5 - this.save.level)
        : 0;
    const bossGapMult = 1 + Math.min(0.85, activeBossGap * 0.07);
    // Class Defensive Passives: Knight Shield (-12%), Priest Sanctuary Ward (-10%, or -46% with Holy Barrier)!
    const shieldBlockMult =
      this.save.heroClass === 'knight'
        ? 0.88
        : this.save.heroClass === 'priest'
          ? this.holyBarrierTimer > 0
            ? 0.54
            : 0.9
          : 1.0;
    let dmg = Math.max(4, Math.round(rawDmg * bossGapMult * mitigation * shieldBlockMult));
    // Elden Ring Opaline Bubbletear: negates 80% of the next incoming hit!
    if (this.bubbleShieldActive) {
      this.bubbleShieldActive = false;
      dmg = Math.max(1, Math.round(dmg * 0.2));
      this.spawnBurst(this.px, this.py, '#80d8ff', 20, 160);
      this.addFloatingText(
        this.px,
        this.py - 50,
        this.save.settings.language === 'zh' ? '🛡️ 珍珠泡護盾減傷 80%！' : '🛡️ BUBBLE SHIELD -80%!',
        '#80d8ff',
        16
      );
      this.hooks.onPlaySfx('clink');
    }
    this.save.hp = Math.max(0, this.save.hp - dmg);
    this.invulnTimer = this.save.settings.difficulty === 'classic' ? 0.36 : 0.55;
    this.addShake(8);
    this.addFloatingText(this.px, this.py - 32, `-${dmg}`, '#ff5252', 18);
    this.spawnBurst(this.px, this.py, '#ff1744', 10, 120);
    this.hooks.onPlaySfx('hurt');

    if (this.save.hp <= 0) {
      if (this.coopMode) {
        this.coopDowned = true;
        this.coopReviveProgress = 0;
        this.addFloatingText(
          this.px,
          this.py - 42,
          this.save.settings.language === 'zh' ? '倒地！等待隊友靠近救援…' : 'DOWNED! Teammate can revive!',
          '#ff8a65',
          16
        );
        return;
      }
      this.dead = true;
      this.respawnTimer = 2.4;
      this.save.deaths += 1;
      // Death Penalty: lose 10% of carried Gold upon each death!
      const goldLost = Math.floor(this.save.gold * 0.1);
      this.lastDeathGoldLost = goldLost;
      if (goldLost > 0) {
        this.save.gold = Math.max(0, this.save.gold - goldLost);
        this.spawnBurst(this.px, this.py, '#ffd54f', 18, 175);
        this.addFloatingText(
          this.px,
          this.py - 52,
          this.save.settings.language === 'zh'
            ? `💸 死亡懲罰：跌失 -${goldLost}g（10% 金幣）`
            : `💸 Death Penalty: Lost -${goldLost}g (10% Gold)`,
          '#ffd54f',
          17
        );
      }
      this.hooks.onPlayerDeath();
      this.hooks.onSaveRequested();
    }
  }

  private handleEnemyKilled(e: EnemyEntity): void {
    this.spawnBurst(e.x, e.y, e.isSentinel ? '#ffd54f' : '#ffca28', e.isSentinel ? 34 : 16, e.isSentinel ? 210 : 140);
    // Strict Last-Hit Rule for Shared Overworld Mobs: whoever lands the killing blow gets the EXP & Gold!
    if (e.killedByPeerName) {
      const zh = this.save.settings.language === 'zh';
      this.addFloatingText(
        e.x,
        e.y - 26,
        zh ? `⚔️ ${e.killedByPeerName} 尾刀擊殺` : `⚔️ Slain by ${e.killedByPeerName}`,
        '#b3e5fc',
        13
      );
      return;
    }
    // Exact progressive XP (5 Slimes @ 30 XP = 150 XP -> Lv.2, scaling steeper every level!)
    const xpGain = e.xpReward;
    this.gainXp(xpGain);
    this.addFloatingText(e.x, e.y - 26, `+${xpGain} XP`, '#80d8ff', e.isSentinel ? 16 : 13);

    const gold = Math.round(e.goldReward * this.stats.goldFind);
    this.spawnLoot(e.x, e.y, 'gold', gold);

    this.onStoryEnemyKilled(e);

    if (e.isDragon) {
      if (!this.save.slainDragons) this.save.slainDragons = [];
      const uid = e.dragonUniqueId ?? e.kind;
      if (!this.save.slainDragons.includes(uid)) {
        this.save.slainDragons.push(uid);
      }
      const drakeDropId = getDragonDrakeDropId(this.save.heroClass, e.dragonElement ?? 'fire');
      this.spawnGearDrop(e.x, e.y - 14, createItem(drakeDropId));
      this.spawnLoot(e.x + 26, e.y + 14, 'potion', 2);
      const count = this.save.slainDragons.length;
      const clearedVanguard =
        this.zoneDef.id === 'dragon_sanctum' &&
        this.enemies.filter((x) => x.id !== e.id && x.hp > 0).length === 0;
      if (clearedVanguard) {
        this.hooks.onStoryMilestone?.(
          '👑 炎雷雙龍討伐完成！古龍皇王座傳送門開啟！',
          '前往北方發光傳送門，進入【👑 蒼穹滅世古龍皇王座】單挑最終龍王德拉貢！'
        );
      }
      this.addFloatingText(
        e.x,
        e.y - 54,
        clearedVanguard
          ? '👑 雙龍試煉通過！北方古龍皇傳送門已開啟！'
          : this.save.settings.language === 'zh'
            ? `🐉 殘存巨龍討伐 (${count}/7)！掉落傳說龍族裝備！`
            : `🐉 SURVIVING DRAGON SLAIN (${count}/7)! DRAGON GEAR DROPPED!`,
        '#ffd54f',
        18
      );
      this.hooks.onPlaySfx('victory');
      this.hooks.onSaveRequested();
      return;
    }

    if (e.isSentinel) {
      // PERMANENT DEATH for High-Tier Field Sentinels: record unique ID so it NEVER respawns!
      if (e.sentinelUniqueId) {
        if (!this.save.slainSentinels) this.save.slainSentinels = [];
        if (!this.save.slainSentinels.includes(e.sentinelUniqueId)) {
          this.save.slainSentinels.push(e.sentinelUniqueId);
        }
      }
      // Returning to slay a Hidden Roaming High-Tier Sentinel permanently drops its unique Summoning Bell Spirit Beast!
      const bellId = getSpiritBellForSentinel(e.kind);
      const relicId = (e.sentinelLevel ?? 20) >= 32 ? 'earth_golem_relic' : 'leprechaun_charm';
      this.spawnGearDrop(e.x, e.y - 16, createItem(relicId));
      this.spawnLoot(e.x + 24, e.y + 16, 'potion', 2);
      if (bellId) {
        ensureEldenExpansion(this.save);
        if (!this.save.unlockedAshes!.includes(bellId)) {
          // Drop Spirit Ash Bell on the ground for MANUAL pickup (like gear)!
          this.spawnAshDrop(e.x, e.y + 18, bellId);
        }
      }
      this.addFloatingText(
        e.x,
        e.y - 54,
        this.save.settings.language === 'zh'
          ? '🏆 斬殺隱藏高階守衛！地面掉落骨灰鈴鐺與秘寶（走近拾取）！'
          : '🏆 HIDDEN SENTINEL SLAIN! SPIRIT ASH DROPPED ON GROUND!',
        '#ffd54f',
        18
      );
      this.hooks.onPlaySfx('victory');
      this.hooks.onSaveRequested();
      return;
    }

    if (e.kind === 'mist_scorpion') {
      this.spawnLoot(e.x + 20, e.y, 'potion', 1);
      if (Math.random() < 0.45) {
        this.spawnGearDrop(e.x, e.y - 12, createItem('earth_golem_relic'));
      }
      this.spawnAshDrop(e.x - 18, e.y + 16, 'ash_mist_scorpion');
    } else if (e.kind === 'mist_reaper') {
      this.spawnLoot(e.x + 20, e.y, 'potion', 2);
      this.spawnGearDrop(e.x, e.y - 14, createItem('leprechaun_charm'));
      this.spawnAshDrop(e.x - 18, e.y + 16, 'ash_mist_anubis');
    } else if (e.kind !== 'chicken_minion' && e.kind !== 'leprechaun_decoy' && Math.random() < 0.28) {
      this.spawnLoot(e.x + 18, e.y, Math.random() < 0.5 ? 'chicken_leg' : 'potion', 1);
    }
  }

  public collectStoryNode(node: StoryNodeDef): boolean {
    const sp = ensureStoryProgress(this.save);
    const zh = this.save.settings.language === 'zh';

    // Handle Side Quest Gathering Nodes (both World NPC Side Quests AND Multi-Stage Camp Side Quests!)
    if (node.isSideQuest) {
      if (sp.collectedSideNodeIds?.includes(node.id)) return false;
      for (const sqId of sp.activeSideQuests ?? []) {
        const sq = SIDE_QUESTS[sqId];
        if (!sq || sp.completedSideQuests?.includes(sqId)) continue;
        const obj = sq.objectives.find((o) => o.kind === 'gather' && o.nodeIds?.includes(node.id));
        if (!obj) continue;
        sp.collectedSideNodeIds!.push(node.id);
        sp.sideCounts![obj.key] = (sp.sideCounts![obj.key] ?? 0) + 1;
        const cur = Math.min(obj.required, sp.sideCounts![obj.key]);
        this.spawnBurst(node.x, node.y, node.color, 22, 150);
        this.hooks.onPlaySfx('unlock');
        this.addFloatingText(
          node.x,
          node.y - 36,
          zh ? `◈ 委託採集【${node.labelZh}】(${cur}/${obj.required})` : `◈ ${node.label} (${cur}/${obj.required})`,
          '#d1c4e9',
          16
        );
        this.hooks.onSaveRequested();
        return true;
      }
      for (const cqId of sp.activeCampQuests ?? []) {
        if (sp.completedCampQuests?.includes(cqId)) continue;
        const stInfo = getActiveCampStage(this.save, cqId);
        if (!stInfo) continue;
        const obj = stInfo.stage.objective;
        if (obj.kind !== 'gather' || !obj.nodeIds?.includes(node.id)) continue;
        sp.collectedSideNodeIds!.push(node.id);
        sp.campQuestCounts![obj.key] = (sp.campQuestCounts![obj.key] ?? 0) + 1;
        const cur = Math.min(obj.required, sp.campQuestCounts![obj.key]);
        this.spawnBurst(node.x, node.y, node.color, 22, 155);
        this.hooks.onPlaySfx('unlock');
        this.addFloatingText(
          node.x,
          node.y - 36,
          zh ? `◈ 獲得【${node.labelZh}】(${cur}/${obj.required})` : `◈ ${node.label} (${cur}/${obj.required})`,
          '#80d8ff',
          16
        );
        this.advanceCampQuestStageIfReady(cqId);
        this.hooks.onSaveRequested();
        return true;
      }
      return false;
    }

    if (sp.collectedNodeIds.includes(node.id)) return false;
    const stage = getCurrentStoryStage(this.save);
    if (!stage) return false;
    const obj = stage.objectives.find((o) => o.kind === 'gather' && o.nodeIds?.includes(node.id));
    if (!obj) return false;

    sp.collectedNodeIds.push(node.id);
    sp.counts[obj.key] = (sp.counts[obj.key] ?? 0) + 1;
    const cur = getObjectiveProgress(this.save, obj);
    this.spawnBurst(node.x, node.y, node.color, 20, 145);
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      node.x,
      node.y - 36,
      zh ? `✨ 獲得【${node.labelZh}】(${cur}/${obj.required})` : `✨ ${node.label} (${cur}/${obj.required})`,
      '#80d8ff',
      16
    );
    this.checkStoryStageCompletion();
    this.hooks.onSaveRequested();
    return true;
  }

  public onStoryNpcTalk(npcKind: NpcKind): void {
    const sp = ensureStoryProgress(this.save);
    // Record every met NPC so prerequisite-gated multi-stage side quests (e.g. Princess Elia / King Aldric) unlock naturally!
    if (!sp.metNpcs!.includes(npcKind)) {
      sp.metNpcs!.push(npcKind);
      this.hooks.onSaveRequested();
    }

    // Advance any accepted Multi-Stage Camp Side Quest whose current stage requires talking to this NPC!
    for (const cqId of [...(sp.activeCampQuests ?? [])]) {
      if (sp.completedCampQuests?.includes(cqId)) continue;
      const stInfo = getActiveCampStage(this.save, cqId);
      if (!stInfo) continue;
      const obj = stInfo.stage.objective;
      const princessGoneFallback =
        cqId === 'bramble_princess_wreath' &&
        obj.targetNpcKind === 'princess' &&
        npcKind === 'king' &&
        sp.completedStages.includes('ch4_2') &&
        !sp.flags?.princessSavedByNeedle;
      if (obj.kind === 'interact_npc' && (obj.targetNpcKind === npcKind || princessGoneFallback)) {
        sp.campQuestCounts![obj.key] = obj.required;
        this.advanceCampQuestStageIfReady(cqId);
        this.hooks.onSaveRequested();
      }
    }

    const stage = getCurrentStoryStage(this.save);
    if (!stage) return;
    let progressed = false;
    for (const obj of stage.objectives) {
      if (
        obj.kind === 'interact_npc' &&
        obj.targetNpcKind === npcKind &&
        getObjectiveProgress(this.save, obj) < obj.required
      ) {
        sp.counts[obj.key] = obj.required;
        progressed = true;
        this.spawnBurst(this.px, this.py, '#ffd54f', 18, 130);
        this.addFloatingText(
          this.px,
          this.py - 46,
          this.save.settings.language === 'zh' ? `📖 主線對話更新：${obj.labelZh}` : `📖 ${obj.label}`,
          '#ffd54f',
          15
        );
      }
    }
    if (progressed) {
      const completedWholeStage = this.checkStoryStageCompletion();
      let playedCutscene = false;
      if (stage.id === 'ch1_1' && npcKind === 'king') {
        this.hooks.onStoryDialogue?.('king_intro');
        playedCutscene = true;
      } else if (stage.id === 'ch1_2' && npcKind === 'vane') {
        this.startCh1AmbushTrial();
        this.hooks.onStoryDialogue?.('vane_siege_start');
        playedCutscene = true;
      } else if (stage.id === 'ch2_1' && npcKind === 'luna') {
        this.hooks.onStoryDialogue?.('luna_riddle');
        playedCutscene = true;
      } else if (stage.id === 'ch4_1' && npcKind === 'princess') {
        this.hooks.onStoryDialogue?.('princess_meet');
        playedCutscene = true;
      }
      if (!completedWholeStage && !playedCutscene) {
        const remaining = stage.objectives.find((o) => getObjectiveProgress(this.save, o) < o.required);
        if (remaining) {
          const cur = getObjectiveProgress(this.save, remaining);
          const zh = this.save.settings.language === 'zh';
          this.hooks.onStoryMilestone?.(
            zh ? `📖 主線指引：下一步目標！` : `📖 Main Story Next Step!`,
            zh
              ? `請前往完成：${remaining.labelZh} (${cur}/${remaining.required}) — 跟隨金色箭嘴方向即可抵達！`
              : `Next: ${remaining.label} (${cur}/${remaining.required}) — Follow the golden guidance arrow!`
          );
        }
      }
      this.hooks.onSaveRequested();
    } else if (stage.id === 'ch1_2' && npcKind === 'vane' && !this.activeTrial) {
      this.startCh1AmbushTrial();
    }
  }

  public acceptCampSideQuest(cqId: CampSideQuestId): boolean {
    const sp = ensureStoryProgress(this.save);
    const q = CAMP_SIDE_QUESTS[cqId];
    if (!q || !isCampQuestUnlocked(this.save, q)) return false;
    if (sp.activeCampQuests!.includes(cqId) || sp.completedCampQuests!.includes(cqId)) return false;
    sp.activeCampQuests!.push(cqId);
    sp.campQuestStage![cqId] = 0;
    // Automatically point the Violet-Cyan side-quest guidance arrow at the newly accepted quest!
    sp.trackedSideQuestId = cqId;
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 48,
      this.save.settings.language === 'zh'
        ? `◈ 已接取委託：${q.titleZh}（指引箭嘴已開啟！）`
        : `◈ Accepted: ${q.title} (Guidance ON!)`,
      '#80d8ff',
      15
    );
    // If stage 1 was already satisfied (e.g. player already slew that permanent Sentinel), advance cleanly!
    this.advanceCampQuestStageIfReady(cqId);
    this.hooks.onSaveRequested();
    return true;
  }

  public setTrackedSideQuest(id: AnySideQuestId | null): void {
    const sp = ensureStoryProgress(this.save);
    sp.trackedSideQuestId = id;
    this.hooks.onSaveRequested();
  }

  public advanceCampQuestStageIfReady(cqId: CampSideQuestId): boolean {
    const sp = ensureStoryProgress(this.save);
    const q = CAMP_SIDE_QUESTS[cqId];
    if (!q || !sp.activeCampQuests?.includes(cqId) || sp.completedCampQuests?.includes(cqId)) return false;
    const stInfo = getActiveCampStage(this.save, cqId);
    if (!stInfo) return false;
    const prog = getCampStageProgress(this.save, cqId);
    if (!prog.ready) return false;

    const zh = this.save.settings.language === 'zh';
    if (stInfo.index + 1 < q.stages.length) {
      // Advance to the next stage of this multi-stage quest!
      sp.campQuestStage![cqId] = stInfo.index + 1;
      const nextSt = q.stages[stInfo.index + 1];
      this.spawnBurst(this.px, this.py, '#80d8ff', 22, 160);
      this.hooks.onPlaySfx('unlock');
      this.addFloatingText(
        this.px,
        this.py - 56,
        zh ? `◈ 委託推進：${nextSt.titleZh}` : `◈ Next Stage: ${nextSt.title}`,
        '#80d8ff',
        15
      );
      // Recursively check if the next stage was ALSO pre-cleared (e.g. second permanent Sentinel already slain)
      if (nextSt.objective.kind === 'kill') {
        this.advanceCampQuestStageIfReady(cqId);
      }
      return true;
    }

    // Final stage completed -> award full quest rewards!
    sp.completedCampQuests!.push(cqId);
    if (sp.trackedSideQuestId === cqId) {
      const anotherCamp = (sp.activeCampQuests ?? []).find((id) => !sp.completedCampQuests!.includes(id));
      const anotherNpc = (sp.activeSideQuests ?? []).find((id) => !sp.completedSideQuests!.includes(id));
      sp.trackedSideQuestId = anotherCamp ?? anotherNpc ?? null;
    }
    if (q.flagOnComplete) {
      sp.flags![q.flagOnComplete] = true;
    }
    this.gainXp(q.rewardXp);
    this.save.gold += q.rewardGold;
    this.save.potions += q.rewardPotions;
    this.save.chickenLegs += q.rewardLegs;
    this.recomputeStats(true);
    this.spawnBurst(this.px, this.py, '#ce93d8', 36, 220);
    this.hooks.onPlaySfx('victory');
    this.hooks.onStoryMilestone?.(q.completeBannerZh, q.completeBannerSubZh);
    return true;
  }

  public acceptSideQuest(sqId: SideQuestId): boolean {
    const sp = ensureStoryProgress(this.save);
    if (sp.activeSideQuests!.includes(sqId) || sp.completedSideQuests!.includes(sqId)) return false;
    sp.activeSideQuests!.push(sqId);
    sp.trackedSideQuestId = sqId;
    const sq = SIDE_QUESTS[sqId];
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 48,
      this.save.settings.language === 'zh' ? `◈ 已接取委託：${sq.titleZh}` : `◈ Accepted: ${sq.title}`,
      '#ce93d8',
      15
    );
    this.hooks.onSaveRequested();
    return true;
  }

  public turnInSideQuest(sqId: SideQuestId): boolean {
    const sp = ensureStoryProgress(this.save);
    const sq = SIDE_QUESTS[sqId];
    if (!sq || !sp.activeSideQuests!.includes(sqId) || sp.completedSideQuests!.includes(sqId)) return false;
    const prog = getSideQuestProgress(this.save, sq);
    if (!prog.readyToTurnIn) return false;

    sp.completedSideQuests!.push(sqId);
    if (sp.trackedSideQuestId === sqId) {
      const anotherCamp = (sp.activeCampQuests ?? []).find((id) => !sp.completedCampQuests!.includes(id));
      const anotherNpc = (sp.activeSideQuests ?? []).find((id) => !sp.completedSideQuests!.includes(id));
      sp.trackedSideQuestId = anotherCamp ?? anotherNpc ?? null;
    }
    sp.flags![sq.flagKey] = true;
    this.gainXp(sq.rewardXp);
    this.save.gold += sq.rewardGold;
    this.recomputeStats(true);
    this.spawnBurst(this.px, this.py, '#e040fb', 34, 210);
    this.hooks.onPlaySfx('victory');
    this.hooks.onStoryMilestone?.(sq.completeBannerZh, sq.completeBannerSubZh);
    this.hooks.onSaveRequested();
    return true;
  }

  public onStoryForgeInteract(): void {
    const stage = getCurrentStoryStage(this.save);
    if (!stage) return;
    const sp = ensureStoryProgress(this.save);
    let progressed = false;
    for (const obj of stage.objectives) {
      if (obj.kind === 'interact_forge' && obj.zone === this.zoneDef.id && getObjectiveProgress(this.save, obj) < obj.required) {
        sp.counts[obj.key] = obj.required;
        progressed = true;
        this.spawnBurst(this.px, this.py, '#ffd54f', 22, 150);
        this.addFloatingText(
          this.px,
          this.py - 46,
          this.save.settings.language === 'zh' ? `⚒️ 主線鍛造完成：${obj.labelZh}！` : `⚒️ ${obj.label}!`,
          '#ffd54f',
          16
        );
      }
    }
    if (progressed) {
      const completedWholeStage = this.checkStoryStageCompletion();
      if (!completedWholeStage) {
        const remaining = stage.objectives.find((o) => getObjectiveProgress(this.save, o) < o.required);
        if (remaining) {
          const cur = getObjectiveProgress(this.save, remaining);
          const zh = this.save.settings.language === 'zh';
          this.hooks.onStoryMilestone?.(
            zh ? `📖 主線指引：下一步目標！` : `📖 Main Story Next Step!`,
            zh
              ? `請前往完成：${remaining.labelZh} (${cur}/${remaining.required}) — 跟隨金色箭嘴方向即可抵達！`
              : `Next: ${remaining.label} (${cur}/${remaining.required}) — Follow the golden guidance arrow!`
          );
        }
      }
      this.hooks.onSaveRequested();
    }
  }

  private onStoryEnemyKilled(e: EnemyEntity): void {
    const sp = ensureStoryProgress(this.save);
    const zh = this.save.settings.language === 'zh';

    // 1. Advance Simultaneous Active Side Quest kill objectives (e.g. Field Sentinels for Sir Vane / Veteran Bal!)
    for (const sqId of sp.activeSideQuests ?? []) {
      if (sp.completedSideQuests?.includes(sqId)) continue;
      const sq = SIDE_QUESTS[sqId];
      if (!sq) continue;
      for (const obj of sq.objectives) {
        if (
          obj.kind === 'kill' &&
          obj.targetEnemyKinds?.includes(e.kind) &&
          (sp.sideCounts![obj.key] ?? 0) < obj.required
        ) {
          sp.sideCounts![obj.key] = (sp.sideCounts![obj.key] ?? 0) + 1;
          this.addFloatingText(
            e.x,
            e.y - 52,
            zh ? `📜 支線達成：${obj.labelZh}！返去回報 NPC！` : `📜 Side Quest Ready: ${obj.label}!`,
            '#e040fb',
            15
          );
          this.hooks.onSaveRequested();
        }
      }
    }

    // 1.5 Advance accepted Multi-Stage Camp Side Quest kill objectives!
    for (const cqId of [...(sp.activeCampQuests ?? [])]) {
      if (sp.completedCampQuests?.includes(cqId)) continue;
      const stInfo = getActiveCampStage(this.save, cqId);
      if (!stInfo) continue;
      const obj = stInfo.stage.objective;
      if (
        obj.kind === 'kill' &&
        obj.zone === this.zoneDef.id &&
        obj.targetEnemyKinds?.includes(e.kind) &&
        (sp.campQuestCounts![obj.key] ?? 0) < obj.required
      ) {
        sp.campQuestCounts![obj.key] = (sp.campQuestCounts![obj.key] ?? 0) + 1;
        const cur = Math.min(obj.required, sp.campQuestCounts![obj.key]);
        this.addFloatingText(
          e.x,
          e.y - 52,
          zh ? `◈ ${obj.labelZh} (${cur}/${obj.required})` : `◈ ${obj.label} (${cur}/${obj.required})`,
          '#80d8ff',
          14
        );
        this.advanceCampQuestStageIfReady(cqId);
        this.hooks.onSaveRequested();
      }
    }

    // 2. Advance Active Main Story kill objectives
    const stage = getCurrentStoryStage(this.save);
    if (!stage) return;
    let progressed = false;
    for (const obj of stage.objectives) {
      if (
        obj.kind === 'kill' &&
        obj.zone === this.zoneDef.id &&
        obj.targetEnemyKinds?.includes(e.kind) &&
        getObjectiveProgress(this.save, obj) < obj.required
      ) {
        sp.counts[obj.key] = (sp.counts[obj.key] ?? 0) + 1;
        progressed = true;
        const cur = getObjectiveProgress(this.save, obj);
        this.addFloatingText(
          e.x,
          e.y - 44,
          zh ? `📖 ${obj.labelZh} (${cur}/${obj.required})` : `📖 ${obj.label} (${cur}/${obj.required})`,
          '#80d8ff',
          14
        );
      }
    }
    if (progressed) this.checkStoryStageCompletion();
  }

  public checkStoryStageCompletion(): boolean {
    const stage = getCurrentStoryStage(this.save);
    if (!stage) return false;
    const allDone = stage.objectives.every((o) => getObjectiveProgress(this.save, o) >= o.required);
    if (!allDone) return false;

    const sp = ensureStoryProgress(this.save);
    if (!sp.completedStages.includes(stage.id)) {
      sp.completedStages.push(stage.id);
    }
    this.gainXp(stage.rewardXp);
    this.save.gold += stage.rewardGold;
    if (stage.rewardPotions) this.save.potions += stage.rewardPotions;
    this.spawnBurst(this.px, this.py, '#ffd54f', 32, 200);
    this.hooks.onPlaySfx('levelup');

    const next = getCurrentStoryStage(this.save);
    const zh = this.save.settings.language === 'zh';
    if (stage.id === 'ch4_2') {
      // Major Elden Ring Reactive Branch: Did the player complete Seeress Luna's Side Quest ② to save Princess Elia?!
      if (sp.flags?.princessSavedByNeedle) {
        this.hooks.onStoryMilestone?.(
          '✨ 星淚無垢金針發動！艾莉婭公主獲救！',
          '你以星淚金針代替公主點燃神炎燒毀拒絕之刺！公主成功存活並解鎖【群星與公主真結局】！'
        );
      } else {
        this.hooks.onStoryMilestone?.(
          '🔥 薪火公主艾莉婭以身燃刺……拒絕之刺化為灰燼',
          '艾莉婭為開啟【火焰神殿門】獻出了最後的薪火……'
        );
      }
    } else if (stage.milestoneBannerZh && stage.milestoneBannerSubZh) {
      this.hooks.onStoryMilestone?.(stage.milestoneBannerZh, stage.milestoneBannerSubZh);
    }
    this.addFloatingText(
      this.px,
      this.py - 60,
      next
        ? zh
          ? `📖 主線推進！${next.titleZh}`
          : `📖 Stage Complete! Next: ${next.title}`
        : zh
          ? '👑 四枚王權聖紋齊備！'
          : '👑 All 4 Sovereign Crests Claimed!',
      '#ffd54f',
      18
    );
    this.hooks.onSaveRequested();
    return true;
  }

  public equipCrest(crestId: CrestId | null): boolean {
    if (crestId !== null) {
      const def = SOVEREIGN_CRESTS[crestId];
      if (!def || !this.save.defeatedBosses.includes(def.bossId)) return false;
    }
    this.save.activeCrest = crestId;
    this.recomputeStats(true);
    this.hooks.onPlaySfx('unlock');
    this.hooks.onSaveRequested();
    return true;
  }

  public chooseEnding(ending: EndingId): void {
    this.save.endingChosen = ending;
    this.spawnBurst(this.px, this.py, ending === 'age_of_stars' ? '#40c4ff' : '#ffd54f', 42, 230);
    this.hooks.onPlaySfx('victory');
    this.hooks.onSaveRequested();
  }

  public claimRoyalSupply(tier: number): boolean {
    const rank = ROYAL_RANKS[tier];
    if (!rank) return false;
    const currentTier = getRoyalRank(this.save).tier;
    if (tier > currentTier) return false;
    if (!this.save.claimedRoyalTiers) this.save.claimedRoyalTiers = [];
    if (this.save.claimedRoyalTiers.includes(tier)) return false;

    this.save.claimedRoyalTiers.push(tier);
    this.save.gold += rank.rewardGold;
    this.save.potions += rank.rewardPotions;
    this.save.chickenLegs += rank.rewardLegs;
    this.spawnBurst(this.px, this.py, '#ffd54f', 26, 170);
    this.addFloatingText(
      this.px,
      this.py - 48,
      this.save.settings.language === 'zh'
        ? `👑 王室賞賜：+${rank.rewardGold}g · 紅水×${rank.rewardPotions} · 雞腿×${rank.rewardLegs}`
        : `👑 Royal Grant: +${rank.rewardGold}g · ${rank.rewardPotions} Potions`,
      '#ffd54f',
      16
    );
    this.hooks.onPlaySfx('victory');
    this.hooks.onSaveRequested();
    return true;
  }

  public receivePrincessBlessing(): boolean {
    if (
      !this.save.defeatedBosses.includes('cerberus') ||
      !this.save.storyProgress?.flags?.princessSavedByNeedle
    ) {
      return false;
    }
    this.save.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStamina;
    this.buffTimer = Math.max(this.buffTimer, 18);
    this.spawnBurst(this.px, this.py, '#f48fb1', 28, 175);
    this.spawnBurst(this.px, this.py, '#ffd54f', 18, 140);
    this.addFloatingText(
      this.px,
      this.py - 48,
      this.save.settings.language === 'zh'
        ? '👸 艾莉婭公主的祝福：全滿回血＋18 秒神速狂勇！'
        : '👸 Princess Blessing: Full Heal + 18s Might!',
      '#f48fb1',
      17
    );
    this.hooks.onPlaySfx('heal');
    return true;
  }

  private handleBossDefeated(boss: BossEntity): void {
    boss.defeated = true;
    boss.deathTimer = 0;
    boss.z = 0;
    boss.airborneTimer = 0;
    boss.lightningSpears = [];
    if (boss.tentacles) boss.tentacles = [];
    this.telegraphs = [];
    // Clear leftover arena minions, stray projectiles, and queued blast spam so post-Boss FPS stays buttery 60+!
    if (!this.zoneDef.isRegionOverworld) {
      this.enemies = [];
    }
    this.projectiles = [];
    this.vfxQueue = [];
    if (this.particles.length > 48) {
      this.particles.length = 48;
    }
    this.addShake(14);
    this.spawnBurst(boss.x, boss.y, '#ffd54f', 28, 220);
    this.hooks.onPlaySfx('victory');

    if (!this.save.defeatedBosses.includes(boss.id)) {
      this.save.defeatedBosses.push(boss.id);
    }
    const newlyUnlockedCrest = getCrestForBoss(boss.id);
    if (newlyUnlockedCrest) {
      // Auto-equip newly claimed Sovereign Crest so player feels the Demigod power surge immediately!
      this.save.activeCrest = newlyUnlockedCrest.id;
      this.recomputeStats(true);
    }
    const wasCoopUnlocked = isCoopRaidUnlocked(this.save);
    ensureStoryProgress(this.save);
    this.checkStoryStageCompletion();
    if (!wasCoopUnlocked && isCoopRaidUnlocked(this.save)) {
      this.hooks.onStoryMilestone?.(
        '⚡ 雙指認可・高階組隊副本解鎖！',
        '你已集齊 2 枚王權聖紋（接羽聖紋＋櫻月聖紋），獲准進入 2–4 人高階組隊遠征副本！'
      );
      this.addFloatingText(
        this.px,
        this.py - 72,
        this.save.settings.language === 'zh'
          ? '⚡ 已集齊 2 枚聖紋！正式解鎖【高階組隊副本】！'
          : '⚡ 2 Crests Claimed! High-Tier Co-op Raids UNLOCKED!',
        '#00e5ff',
        19
      );
    }
    if (boss.id === 'cerberus' && !this.save.endingChosen) {
      this.hooks.onEndingReady?.();
    }

    // MULTI-CLASS TIERED BOSS DROPS (Rare -> Epic -> Legendary) + RANDOM CROSS-CLASS AUCTION DROP!
    // Every Boss drops your own class progression piece PLUS a random-class item (Knight/Mage/Archer/Berserker)
    // so e.g. a Knight can loot an Archer Bow or Mage Staff to list on the Player Auction House!
    const cls = this.save.heroClass;
    const dropIds = [...getClassBossDrops(boss.id, cls)];
    const allClasses: Array<PlayerSaveData['heroClass']> = ['knight', 'mage', 'archer', 'berserker'];
    const randomCls = allClasses[Math.floor(Math.random() * allClasses.length)];
    const crossDrops = getClassBossDrops(boss.id, randomCls);
    if (crossDrops.length > 0) {
      const pick = crossDrops[Math.floor(Math.random() * crossDrops.length)];
      if (!dropIds.includes(pick) || randomCls !== cls) {
        dropIds.push(pick);
      }
    }

    this.gainXp(boss.level * 120);
    this.spawnLoot(boss.x - 36, boss.y + 24, 'gold', boss.level * 60);
    this.spawnLoot(boss.x + 36, boss.y + 24, 'chicken_leg', 3);
    this.spawnLoot(boss.x, boss.y + 48, 'potion', 2);

    const dropBaseX = boss.id === 'sea_serpent' ? 1937 : boss.x;
    const dropBaseY = boss.id === 'sea_serpent' ? 630 : boss.y;
    dropIds.forEach((tplId, idx) => {
      const offX = dropIds.length === 1 ? 0 : (idx - (dropIds.length - 1) / 2) * 38;
      this.spawnGearDrop(dropBaseX + offX, dropBaseY, createItem(tplId));
    });

    // Every Boss drops its themed Spirit Ash on the ground for MANUAL pickup (matching Boss name & identity!)
    if (boss.id === 'chicken_king') {
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_jellyfish');
    } else if (boss.id === 'tree_king') {
      this.unlockAshOfWar('aow_moonveil');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_archer_maiden');
    } else if (boss.id === 'beetle_king') {
      this.unlockAshOfWar('aow_lionclaw');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_militia');
    } else if (boss.id === 'sea_serpent') {
      this.unlockEldenReward(undefined, 'tear_bubble');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_healer_maiden');
      this.unlockAshOfWar('aow_moonveil');
    } else if (boss.id === 'frost_knight') {
      this.unlockEldenReward(undefined, 'tear_bubble');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_knight');
      this.unlockAshOfWar('aow_froststomp');
    } else if (boss.id === 'crypt_warden') {
      this.unlockEldenReward(undefined, 'tear_flame');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_black_knife');
      this.unlockAshOfWar('aow_lionclaw');
    } else if (boss.id === 'blood_lord') {
      this.unlockEldenReward(undefined, 'tear_flame');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_black_knife');
      this.unlockAshOfWar('aow_bloodslash');
    } else if (boss.id === 'storm_griffin') {
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_storm_eagle');
      this.unlockAshOfWar('aow_bloodhound');
    } else if (boss.id === 'moon_fox') {
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_fox_spirit');
      this.unlockAshOfWar('aow_moonveil');
    } else if (boss.id === 'sun_pharaoh') {
      this.unlockEldenReward(undefined, 'tear_flame');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_sun_golem');
    } else if (boss.id === 'necro_knight') {
      this.unlockEldenReward(undefined, 'tear_flame');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_necro_knight');
      this.unlockAshOfWar('aow_bloodslash');
      this.spawnLoot(boss.x, boss.y - 26, 'gold', 2400);
    } else if (boss.id === 'dragon_king') {
      if (!this.save.slainDragons) this.save.slainDragons = [];
      if (!this.save.slainDragons.includes('dragon_king')) {
        this.save.slainDragons.push('dragon_king');
      }
      this.unlockEldenReward(undefined, 'tear_flame');
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_void_drake');
      this.unlockAshOfWar('aow_bloodslash');
    } else if (boss.id === 'cerberus') {
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_lion');
      this.unlockAshOfWar('aow_bloodslash');
    } else if (boss.id === 'mimic_boss') {
      this.spawnAshDrop(dropBaseX, dropBaseY + 34, 'ash_mimic');
      this.hooks.onStoryMilestone?.(
        '🪞 擊敗鏡像自我！地面掉落【✨ 仿身淚滴】骨灰！',
        '行埋去拾取發光骨灰光柱，就可以隨時召喚你嘅鏡像分身並肩作戰！'
      );
    }

    this.hooks.onBossDefeated(boss);
    this.hooks.onSaveRequested();
  }

  public gainXp(amount: number): void {
    this.save.xp += amount;
    let leveled = false;
    while (this.save.xp >= xpNeededForLevel(this.save.level) && this.save.level < 45) {
      this.save.xp -= xpNeededForLevel(this.save.level);
      this.save.level += 1;
      leveled = true;
    }
    if (leveled) {
      this.recomputeStats(true);
      this.save.hp = this.stats.maxHp;
      this.spawnBurst(this.px, this.py, '#ffd54f', 28, 190);
      this.addFloatingText(this.px, this.py - 48, `LEVEL UP! Lv.${this.save.level}`, '#ffd54f', 22);
      this.hooks.onPlaySfx('levelup');
    }
  }

  public spawnLoot(x: number, y: number, kind: 'gold' | 'potion' | 'chicken_leg', amount: number): void {
    // Cap ground non-gear loot at 36 items so long farming/Boss sessions never lag!
    if (this.loot.length >= 36) {
      const oldIdx = this.loot.findIndex((l) => l.kind !== 'gear');
      if (oldIdx >= 0) {
        const old = this.loot[oldIdx];
        if (old.kind === 'gold') this.save.gold += old.amount ?? 0;
        this.loot.splice(oldIdx, 1);
      }
    }
    this.loot.push({
      id: nextId('lt'),
      x,
      y,
      kind,
      amount,
      rarity: kind === 'gold' ? 'common' : 'uncommon',
      age: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  public spawnGearDrop(x: number, y: number, item: GearItem): void {
    this.loot.push({
      id: nextId('lt'),
      x,
      y,
      kind: 'gear',
      item,
      rarity: item.rarity,
      age: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  /** Drops a glowing spectral Spirit Ash bell on the ground for MANUAL pickup! */
  public spawnAshDrop(x: number, y: number, ashId: SpiritAshId): void {
    ensureEldenExpansion(this.save);
    // Avoid duplicate ground drops if already owned or already lying on the ground
    if (this.save.unlockedAshes?.includes(ashId)) return;
    if (this.loot.some((l) => l.kind === 'ash' && l.ashId === ashId)) return;
    const def = SPIRIT_ASHES[ashId];
    const rarity: LootDrop['rarity'] = def?.tier === 'S' ? 'legendary' : def?.tier === 'A' ? 'epic' : 'rare';
    this.loot.push({
      id: nextId('ashdrop'),
      x,
      y,
      kind: 'ash',
      ashId,
      rarity,
      age: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private collectLoot(index: number): void {
    const l = this.loot[index];
    this.loot.splice(index, 1);
    if (l.kind === 'gold') {
      const amt = l.amount ?? 20;
      this.save.gold += amt;
      this.addFloatingText(this.px, this.py - 30, `+${amt}g`, '#ffd54f', 15);
      this.hooks.onPlaySfx('coin');
    } else if (l.kind === 'potion') {
      this.save.potions += l.amount ?? 1;
      this.addFloatingText(this.px, this.py - 30, `+${l.amount ?? 1} 紅水`, '#ff8a80', 15);
      this.hooks.onPlaySfx('coin');
    } else if (l.kind === 'chicken_leg') {
      this.save.chickenLegs += l.amount ?? 1;
      this.addFloatingText(this.px, this.py - 30, `+${l.amount ?? 1} 烤雞腿`, '#ffcc80', 15);
      this.hooks.onPlaySfx('coin');
    } else if (l.kind === 'ash' && l.ashId) {
      this.unlockEldenReward(l.ashId);
      const def = SPIRIT_ASHES[l.ashId];
      this.spawnBurst(this.px, this.py, def?.color ?? '#80d8ff', 28, 175);
      this.addFloatingText(
        this.px,
        this.py - 46,
        `👻 拾取骨灰：${def?.icon ?? '👻'} ${def?.nameZh ?? l.ashId}`,
        '#80d8ff',
        17
      );
      this.hooks.onPlaySfx('loot');
      this.hooks.onSaveRequested();
    } else if (l.kind === 'gear' && l.item) {
      if (l.item.weaponType === 'egg_bazooka') {
        this.save.unlockedEggBazooka = true;
      }
      // Auto-equip if slot is empty, else add to inventory
      if (!this.save.equipped[l.item.slot]) {
        this.save.equipped[l.item.slot] = l.item;
        this.recomputeStats(true);
      } else {
        this.save.inventory.push(l.item);
      }
      this.hooks.onLootToast(l.item);
      this.hooks.onPlaySfx('loot');
      this.hooks.onSaveRequested();
    }
  }

  public equipItem(uid: string): boolean {
    const idx = this.save.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return false;
    const item = this.save.inventory[idx];
    const bypassClassLock = Boolean(this.save.editorUnlocked && this.save.storyProgress?.flags?.wardrobeUnlockAll);
    if (!bypassClassLock && item.classReq && item.classReq !== this.save.heroClass) {
      this.addFloatingText(
        this.px,
        this.py - 46,
        `🔒 此裝備為【${CLASS_LABELS_ZH[item.classReq]}】`,
        '#ff8a80',
        14
      );
      this.hooks.onPlaySfx('clink');
      return false;
    }
    this.save.inventory.splice(idx, 1);
    const prev = this.save.equipped[item.slot];
    if (prev) this.save.inventory.push(prev);
    this.save.equipped[item.slot] = item;
    if (item.weaponType) {
      if (item.weaponType === 'egg_bazooka') this.save.unlockedEggBazooka = true;
      this.save.activeWeapon = item.weaponType;
    }
    this.recomputeStats(true);
    this.hooks.onPlaySfx('click');
    this.hooks.onSaveRequested();
    return true;
  }

  public sellItem(uid: string): number {
    const idx = this.save.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return 0;
    const item = this.save.inventory[idx];
    const gold = getItemSellValue(item);
    this.save.inventory.splice(idx, 1);
    this.save.gold += gold;
    this.hooks.onPlaySfx('coin');
    this.hooks.onSaveRequested();
    return gold;
  }

  /** Crisp live quest/activity badge streamed to other online players in the shared open world! */
  public getLiveActivityLabelZh(): string {
    if (this.coopMode) return '⚔ 組隊副本激戰中';
    if (this.boss && !this.boss.defeated) return `🔥 挑戰 ${this.boss.nameZh}`;
    const sp = this.save.storyProgress;
    if (sp?.trackedSideQuestId) return '◈ 進行支線委託';
    const stage = getCurrentStoryStage(this.save);
    if (stage) return `📖 主線第 ${stage.chapter} 章`;
    return '👑 已通關主線・團本備戰';
  }

  public forgeUpgradeItem(uid: string): { ok: boolean; cost: number } {
    const all = [
      ...Object.values(this.save.equipped).filter((x): x is GearItem => Boolean(x)),
      ...this.save.inventory,
    ];
    const item = all.find((x) => x.uid === uid);
    if (!item || item.upgradeLevel >= 10) return { ok: false, cost: 0 };
    const cost = 180 + item.upgradeLevel * 220;
    if (this.save.gold < cost) return { ok: false, cost };
    this.save.gold -= cost;
    item.upgradeLevel += 1;
    this.recomputeStats(true);
    this.hooks.onPlaySfx('unlock');
    this.hooks.onSaveRequested();
    return { ok: true, cost };
  }

  /** Duplicate Fusion Forge: consumes 1 duplicate copy of an equipped item from backpack to upgrade +1 (up to +10) for only 60g! */
  public fuseDuplicateItem(uid: string): { ok: boolean; newLevel: number } {
    const equipped = Object.values(this.save.equipped).filter((x): x is GearItem => Boolean(x));
    const target = equipped.find((x) => x.uid === uid);
    if (!target || target.upgradeLevel >= 10) return { ok: false, newLevel: target?.upgradeLevel ?? 0 };
    const dupIdx = this.save.inventory.findIndex((x) => x.id === target.id && x.uid !== target.uid);
    if (dupIdx === -1) return { ok: false, newLevel: target.upgradeLevel };
    const fee = 60;
    if (this.save.gold < fee) return { ok: false, newLevel: target.upgradeLevel };
    this.save.gold -= fee;
    this.save.inventory.splice(dupIdx, 1);
    target.upgradeLevel += 1;
    this.recomputeStats(true);
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 48,
      `🔥 重複吞噬鍛造成功！${target.nameZh} +${target.upgradeLevel}`,
      '#ffd54f',
      16
    );
    this.hooks.onSaveRequested();
    return { ok: true, newLevel: target.upgradeLevel };
  }

  /**
   * Temporary Try-On Wardrobe Mode: unlocks ALL class equipment restrictions & places EVERY equipment piece
   * across all 4 classes (Knight, Mage, Archer, Berserker — D to S Rank, Dragon, Saintess & Blood Cult Sets)
   * straight into the backpack so the player can try everything on immediately!
   */
  public enableTemporaryTryOnWardrobe(): number {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    flags.wardrobeUnlockAll = true;
    flags.wardrobeSeeded = true;
    const existingIds = new Set<string>([
      ...this.save.inventory.map((i) => i.id),
      ...Object.values(this.save.equipped)
        .filter((x): x is GearItem => Boolean(x))
        .map((i) => i.id),
    ]);
    let added = 0;
    for (const tpl of Object.values(ITEM_TEMPLATES)) {
      if (tpl.id === 'egg_bazooka_might') continue;
      if (!existingIds.has(tpl.id)) {
        this.save.inventory.push(createItem(tpl.id));
        existingIds.add(tpl.id);
        added += 1;
      }
    }
    this.hooks.onSaveRequested();
    return added;
  }

  public setWardrobeUnlockAll(enabled: boolean): void {
    ensureStoryProgress(this.save);
    const flags = (this.save.storyProgress!.flags ??= {});
    flags.wardrobeUnlockAll = enabled;
    this.hooks.onSaveRequested();
  }

  public addFloatingText(x: number, y: number, text: string, color: string, size = 16): void {
    this.texts.push({ x, y, text, color, size, age: 0, maxAge: 1.05, vy: -46 });
    if (this.texts.length > 30) this.texts.shift();
  }

  public addSpeech(x: number, y: number, text: string, maxAge = 2.6): void {
    this.speeches.push({ x, y, text, age: 0, maxAge });
    if (this.speeches.length > 8) this.speeches.shift();
  }

  public addShake(amount: number): void {
    this.shakeAmount = Math.min(22, Math.max(this.shakeAmount, amount * this.save.settings.cameraShake));
  }

  public spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    const budget = Math.max(0, 140 - this.particles.length);
    const n = Math.min(count, budget || 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 3 + Math.random() * 4,
        color,
        alpha: 1,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.35,
        glow: true,
      });
    }
    if (this.particles.length > 140) {
      this.particles.splice(0, this.particles.length - 140);
    }
  }

  private updateParticlesAndTexts(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha = Math.max(0, 1 - p.age / p.maxAge);
      if (p.age >= p.maxAge) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.age += dt;
      t.y += t.vy * dt;
      t.vy *= 0.96;
      if (t.age >= t.maxAge) this.texts.splice(i, 1);
    }
    for (let i = this.speeches.length - 1; i >= 0; i--) {
      const s = this.speeches[i];
      s.age += dt;
      if (s.age >= s.maxAge) this.speeches.splice(i, 1);
    }
  }

  private resolveCircleRect(
    cx: number,
    cy: number,
    r: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number
  ): { x: number; y: number } {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    const dist = Math.hypot(dx, dy);
    if (dist < r) {
      if (dist > 0.001) {
        return { x: closestX + (dx / dist) * r, y: closestY + (dy / dist) * r };
      }
      return { x: rx - r, y: cy };
    }
    return { x: cx, y: cy };
  }

  // ==================== ELDEN RING EXPANSION: SITE OF GRACE, GOLDEN SEEDS, SPIRIT ASHES & WONDROUS PHYSICK ====================

  public restAtSiteOfGrace(): void {
    ensureEldenExpansion(this.save);
    const maxFlasks = getMaxGraceFlasks(this.save);
    this.save.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStamina;
    if (this.save.potions < maxFlasks) {
      this.save.potions = maxFlasks;
    }
    this.physickReady = true;
    this.ashUsedInZone = false;
    this.spawnBurst(this.px, this.py, '#ffd54f', 32, 180);
    this.hooks.onPlaySfx('heal');
    this.addFloatingText(
      this.px,
      this.py - 54,
      this.save.settings.language === 'zh'
        ? `🔥 賜福休息：全滿血・紅水補至 ${this.save.potions} 支・骨灰與靈藥已重置！`
        : `🔥 Site of Grace: Restored! Flasks ${this.save.potions} · Spirit Ash & Physick Ready!`,
      '#ffd54f',
      15
    );
    this.hooks.onSaveRequested();
  }

  public collectGoldenSeed(seed: GoldenSeedNode): boolean {
    ensureEldenExpansion(this.save);
    if (this.save.goldenSeeds!.includes(seed.id)) return false;
    this.save.goldenSeeds!.push(seed.id);
    this.save.potions += 2;
    this.recomputeStats(true);
    this.spawnBurst(seed.x, seed.y, '#ffea00', 30, 175);
    this.hooks.onPlaySfx('victory');
    this.addFloatingText(
      seed.x,
      seed.y - 44,
      this.save.settings.language === 'zh'
        ? `🌱 獲得【黃金種子】！賜福紅水上限 +2（現上限 ${getMaxGraceFlasks(this.save)}）＋補血 +8%！`
        : `🌱 Golden Seed Found! Max Flasks +2 (${getMaxGraceFlasks(this.save)})!`,
      '#ffea00',
      16
    );
    this.hooks.onSaveRequested();
    return true;
  }

  public unlockEldenReward(ashId?: SpiritAshId, tearId?: PhysickTearId): void {
    ensureEldenExpansion(this.save);
    const unlockedMsgs: string[] = [];
    if (ashId && !this.save.unlockedAshes!.includes(ashId)) {
      this.save.unlockedAshes!.push(ashId);
      this.save.equippedAsh = ashId;
      unlockedMsgs.push(`👻 骨灰【${SPIRIT_ASHES[ashId].nameZh}】`);
    }
    if (tearId && !this.save.unlockedTears!.includes(tearId)) {
      this.save.unlockedTears!.push(tearId);
      unlockedMsgs.push(`💧 靈藥露滴已解鎖`);
    }
    if (unlockedMsgs.length > 0) {
      this.hooks.onStoryMilestone?.(
        '✨ 艾爾登秘寶解鎖！',
        `獲得 ${unlockedMsgs.join(' ＋ ')}！可於賜福點或 HUD 立即使用！`
      );
      this.hooks.onSaveRequested();
    }
  }

  public equipSpiritAsh(ashId: SpiritAshId): boolean {
    ensureEldenExpansion(this.save);
    if (!this.save.unlockedAshes!.includes(ashId) && !this.save.editorFreeRoam) return false;
    this.save.equippedAsh = ashId;
    this.hooks.onPlaySfx('click');
    this.hooks.onSaveRequested();
    return true;
  }

  /** Instant 1-tap Spirit Ash test helper: equips & immediately summons the chosen Spirit Ash right beside the player! */
  public summonSpecificSpiritAshNow(ashId: SpiritAshId): boolean {
    ensureEldenExpansion(this.save);
    if (!this.save.unlockedAshes!.includes(ashId)) {
      this.save.unlockedAshes!.push(ashId);
    }
    this.save.equippedAsh = ashId;
    this.allies = [];
    this.ashUsedInZone = false;
    this.hooks.onSaveRequested();
    return this.summonSpiritAsh();
  }

  public setPhysickMix(slot: 0 | 1, tearId: PhysickTearId): boolean {
    ensureEldenExpansion(this.save);
    if (!this.save.unlockedTears!.includes(tearId) && !this.save.editorFreeRoam) return false;
    const mix: [PhysickTearId, PhysickTearId] = [...this.save.physickMix!] as [PhysickTearId, PhysickTearId];
    mix[slot] = tearId;
    this.save.physickMix = mix;
    this.hooks.onPlaySfx('click');
    this.hooks.onSaveRequested();
    return true;
  }

  public summonSpiritAsh(): boolean {
    if (this.dead || this.coopDowned) return false;
    ensureEldenExpansion(this.save);
    const ashId = this.save.equippedAsh ?? (this.save.editorFreeRoam ? 'ash_wolves' : null);
    if (!ashId) {
      this.addFloatingText(
        this.px,
        this.py - 46,
        this.save.settings.language === 'zh'
          ? '🔔 尚未持有召喚鈴鐺！擊殺各大地圖隱藏高階精英怪即會掉落猛獸鈴鐺！'
          : '🔔 No Summoning Bell yet! Slay hidden wild Sentinels to earn Spirit Beasts!',
        '#ffd54f',
        14
      );
      return false;
    }
    if (this.ashUsedInZone && this.allies.length > 0) {
      this.addFloatingText(
        this.px,
        this.py - 46,
        this.save.settings.language === 'zh' ? '👻 靈體骨灰已在場上作戰！' : '👻 Spirit Ashes already active!',
        '#80d8ff',
        14
      );
      return false;
    }
    if (this.ashUsedInZone) {
      this.addFloatingText(
        this.px,
        this.py - 46,
        this.save.settings.language === 'zh'
          ? '👻 每場戰鬥限召喚 1 次（在營地賜福點休息或換圖即重置）'
          : '👻 Once per area (rest at Site of Grace to recharge)',
        '#b0bec5',
        14
      );
      return false;
    }
    const def = SPIRIT_ASHES[ashId];
    this.ashUsedInZone = true;
    // Level-based Spirit Ash Scaling:
    // - Mimic Tear (ashLevel === 0) scales dynamically to the player's own Level (with nerf: 62% ATK / 95% HP)!
    // - All other Spirit Ashes use their own progression tier level (B: Lv.5-18, A: Lv.21-23, Strongest Dragon King: Lv.25 Cap!)
    const isMimic = ashId === 'ash_mimic' || def.ashLevel === 0;
    const baseHpPool = isMimic ? this.stats.maxHp : 140 + def.ashLevel * 28;
    const baseAtkPool = isMimic ? this.stats.attack : 16 + def.ashLevel * 3.6;
    for (let i = 0; i < def.count; i++) {
      const ang = this.pFacing + (i === 0 ? -0.7 : 0.7);
      const sx = this.px + Math.cos(ang) * 58;
      const sy = this.py + Math.sin(ang) * 58;
      const hp = Math.max(70, Math.round(baseHpPool * def.hpRatio));
      const atk = Math.max(8, Math.round(baseAtkPool * def.atkRatio));
      this.allies.push({
        id: nextId('ash'),
        ashId,
        nameZh: def.count > 1 ? `${def.nameZh.split('（')[0]} #${i + 1}` : def.nameZh.split('（')[0],
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        radius: ashId === 'ash_wolves' ? 18 : 22,
        hp,
        maxHp: hp,
        attack: atk,
        speed: def.speed,
        facing: this.pFacing,
        attackCooldown: 0.3,
        swingTimer: 0,
        hitFlash: 0,
        lifeTimer: def.durationSec,
        maxLife: def.durationSec,
        heroClass: ashId === 'ash_mimic' ? this.save.heroClass : undefined,
      });
    }
    this.spawnBurst(this.px, this.py, def.color, 26, 170);
    this.hooks.onPlaySfx('unlock');
    this.addFloatingText(
      this.px,
      this.py - 54,
      `🔔 搖響召魂鈴：召喚【${def.nameZh}】！`,
      def.color,
      16
    );
    return true;
  }

  public drinkWondrousPhysick(): boolean {
    if (this.dead || this.coopDowned) return false;
    if (this.isAttackingNow()) {
      this.addFloatingText(
        this.px,
        this.py - 38,
        this.save.settings.language === 'zh' ? '攻擊中無法飲用靈藥！' : "Can't drink while attacking!",
        '#ff8a80',
        13
      );
      return false;
    }
    if (!this.physickReady) {
      this.addFloatingText(
        this.px,
        this.py - 44,
        this.save.settings.language === 'zh'
          ? '💧 靈藥聖杯瓶已空（在賜福點休息或換圖即自動補滿）'
          : '💧 Physick empty (rest at Site of Grace to refill)',
        '#b0bec5',
        14
      );
      return false;
    }
    ensureEldenExpansion(this.save);
    this.physickReady = false;
    const mix = new Set(this.save.physickMix!);
    const labels: string[] = [];
    if (mix.has('tear_crimson')) {
      const heal = Math.round(this.stats.maxHp * 0.6);
      this.save.hp = Math.min(this.stats.maxHp, this.save.hp + heal);
      this.physickRegenTimer = 10;
      labels.push('❤️ 回血60%+緩回');
    }
    if (mix.has('tear_green')) {
      this.stamina = this.stats.maxStamina;
      this.physickHasteTimer = 15;
      labels.push('⚡ 體力疾走15s');
    }
    if (mix.has('tear_bubble')) {
      this.bubbleShieldActive = true;
      labels.push('🛡️ 珍珠護盾泡');
    }
    if (mix.has('tear_flame')) {
      this.physickFlameTimer = 15;
      labels.push('🔥 攻+30% 暴+15%');
    }
    this.spawnBurst(this.px, this.py, '#80d8ff', 28, 170);
    this.hooks.onPlaySfx('heal');
    this.addFloatingText(this.px, this.py - 56, `💧 飲用靈藥：${labels.join(' · ')}`, '#80d8ff', 15);
    return true;
  }

  private updateAllies(dt: number): void {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.lifeTimer -= dt;
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
      if (a.swingTimer > 0) a.swingTimer = Math.max(0, a.swingTimer - dt);
      if (a.attackCooldown > 0) a.attackCooldown = Math.max(0, a.attackCooldown - dt);
      if (a.lifeTimer <= 0 || a.hp <= 0) {
        this.spawnBurst(a.x, a.y, '#80d8ff', 14, 120);
        this.allies.splice(i, 1);
        continue;
      }

      // Find nearest target: live enemy or active Boss
      let targetX: number | null = null;
      let targetY: number | null = null;
      let targetEnemy: EnemyEntity | null = null;
      let targetBoss = false;
      let bestDist = 560;

      for (const en of this.enemies) {
        if (en.hp <= 0) continue;
        const d = Math.hypot(en.x - a.x, en.y - a.y);
        if (d < bestDist) {
          bestDist = d;
          targetX = en.x;
          targetY = en.y;
          targetEnemy = en;
        }
      }
      if (this.boss && !this.boss.defeated && (!targetEnemy || this.boss.shieldCount === 0)) {
        const d = Math.hypot(this.boss.x - a.x, this.boss.y - a.y);
        if (d < 780) {
          bestDist = d;
          targetX = this.boss.x;
          targetY = this.boss.y;
          targetEnemy = null;
          targetBoss = true;
        }
      }

      const ashDef = SPIRIT_ASHES[a.ashId];
      // Role 1 — TANK TAUNT AURA (🛡️ 熊／黃金石像／雙盾衛兵／永霜騎士／水母): actively intercepts & pulls nearby mobs onto the Tank so Mages & Archers stay safe!
      if (ashDef?.taunt) {
        for (const en of this.enemies) {
          if (en.hp <= 0 || en.isDragon) continue;
          const ed = Math.hypot(en.x - a.x, en.y - a.y);
          if (ed < 300 && ed > en.radius + a.radius + 8) {
            en.x += ((a.x - en.x) / ed) * (en.speed * 0.62) * dt;
            en.y += ((a.y - en.y) / ed) * (en.speed * 0.62) * dt;
          } else if (ed <= en.radius + a.radius + 14 && en.attackCooldown <= 0) {
            en.attackCooldown = 1.05;
            a.hp = Math.max(0, a.hp - Math.round(en.damage * 0.65));
            a.hitFlash = 0.14;
          }
        }
      }

      // Role 2 — SUPPORT HEALER (💖 星淚治癒聖女): balanced +7% Player HP sustain every 5.2s (meaningful without god-mode!)
      if (ashDef?.healsPlayer && !this.dead && this.save.hp < this.stats.maxHp && a.attackCooldown <= 0) {
        const healAmt = Math.max(10, Math.round(this.stats.maxHp * 0.07));
        this.save.hp = Math.min(this.stats.maxHp, this.save.hp + healAmt);
        a.attackCooldown = 5.2;
        a.swingTimer = 0.25;
        this.spawnBurst(this.px, this.py, '#69f0ae', 10, 110);
        this.addFloatingText(this.px, this.py - 36, `💖 聖女治癒 +${healAmt}`, '#69f0ae', 14);
      }

      if (targetX !== null && targetY !== null) {
        const dx = targetX - a.x;
        const dy = targetY - a.y;
        const d = Math.hypot(dx, dy) || 1;
        a.facing = Math.atan2(dy, dx);
        const isRangedAlly =
          Boolean(ashDef?.ranged) ||
          (a.ashId === 'ash_mimic' && (a.heroClass === 'mage' || a.heroClass === 'archer'));
        const engageDist = isRangedAlly ? 275 : targetBoss ? this.boss!.radius + a.radius + 14 : 48;

        if (d > engageDist) {
          a.x += (dx / d) * a.speed * dt;
          a.y += (dy / d) * a.speed * dt;
        } else if (isRangedAlly && ashDef?.role === 'ranged_dps' && d < 145) {
          // True Backline Ranged DPS Kiting (九尾狐／神射手／雷鷹): steps back when foes get too close!
          a.x -= (dx / d) * (a.speed * 0.72) * dt;
          a.y -= (dy / d) * (a.speed * 0.72) * dt;
        }

        if (d <= engageDist + 32 && a.attackCooldown <= 0) {
          a.attackCooldown =
            a.ashId === 'ash_wolves' || a.ashId === 'ash_hawk' || a.ashId === 'ash_black_knife' || a.ashId === 'ash_archer_maiden'
              ? 1.05
              : a.ashId === 'ash_fox_spirit' || a.ashId === 'ash_void_drake'
                ? 1.35
                : ashDef?.healsPlayer
                  ? 3.2
                  : 1.25;
          a.swingTimer = 0.22;
          if (isRangedAlly) {
            // Distinct signature multi-shot patterns (balanced split damage so ashes assist rather than solo Bosses!)
            const fanOffsets =
              a.ashId === 'ash_fox_spirit'
                ? [-0.22, 0, 0.22]
                : a.ashId === 'ash_void_drake'
                  ? [-0.24, 0, 0.24]
                  : a.ashId === 'ash_storm_eagle'
                    ? [-0.14, 0.14]
                    : [0];
            const perShotMult = fanOffsets.length >= 3 ? 0.42 : fanOffsets.length === 2 ? 0.56 : 1.0;
            for (const off of fanOffsets) {
              const fa = a.facing + off;
              this.projectiles.push({
                id: nextId('ap'),
                fromPlayer: true,
                x: a.x + Math.cos(fa) * 20,
                y: a.y + Math.sin(fa) * 20,
                vx: Math.cos(fa) * 600,
                vy: Math.sin(fa) * 600,
                radius: a.ashId === 'ash_void_drake' ? 14 : 10,
                damage: Math.max(8, Math.round(a.attack * perShotMult)),
                color: ashDef?.color ?? '#e040fb',
                glowColor: '#80d8ff',
                kind:
                  a.ashId === 'ash_fox_spirit' || a.ashId === 'ash_void_drake' || (a.ashId === 'ash_mimic' && a.heroClass === 'mage')
                    ? 'fireball'
                    : 'arrow',
                age: 0,
                maxAge: 1.45,
                pierceLeft: a.ashId === 'ash_hawk' || a.ashId === 'ash_storm_eagle' || a.ashId === 'ash_void_drake' ? 1 : 0,
                hitIds: new Set(),
                homing: a.ashId === 'ash_fox_spirit' || a.ashId === 'ash_archer_maiden' || (a.ashId === 'ash_mimic' && a.heroClass === 'mage'),
              });
            }
            if (targetBoss && this.boss && (ashDef?.statusEffect === 'frost' || a.ashId === 'ash_void_drake')) {
              this.applyBossPoiseAndStatus(this.boss, 0, 0, 9);
            }
          } else if (targetEnemy) {
            this.damageEnemy(targetEnemy, a.attack, a.ashId === 'ash_lion' || a.ashId === 'ash_black_knife' ? Math.round(a.attack * 0.25) : 0);
            this.spawnBurst(targetEnemy.x, targetEnemy.y, ashDef?.color ?? '#80d8ff', 6, 95);
          } else if (targetBoss && this.boss) {
            this.damageBoss(
              this.boss,
              a.attack,
              Math.atan2(a.y - this.boss.y, a.x - this.boss.x),
              a.ashId === 'ash_knight' || a.ashId === 'ash_bear' || a.ashId === 'ash_sun_golem' || a.ashId === 'ash_black_knife'
            );
            if (a.ashId === 'ash_bear' || a.ashId === 'ash_sun_golem') {
              this.applyBossPoiseAndStatus(this.boss, 0, 0, 0);
            } else if (a.ashId === 'ash_lion' || a.ashId === 'ash_black_knife') {
              this.applyBossPoiseAndStatus(this.boss, 0, a.ashId === 'ash_black_knife' ? 16 : 11, 0);
            } else if (ashDef?.statusEffect === 'frost' || a.ashId === 'ash_knight') {
              this.applyBossPoiseAndStatus(this.boss, 0, 0, 10);
            }
            this.spawnBurst(this.boss.x, this.boss.y, ashDef?.color ?? '#80d8ff', 6, 95);
          }
        }
      } else {
        // Orbit loyally near the hero when idle
        const dx = this.px - a.x;
        const dy = this.py - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 86) {
          a.facing = Math.atan2(dy, dx);
          a.x += (dx / d) * a.speed * 0.9 * dt;
          a.y += (dy / d) * a.speed * 0.9 * dt;
        }
      }
    }
  }

  public equipAshOfWar(id: AshOfWarId): boolean {
    ensureSteamUpgrades(this.save);
    if (!this.save.unlockedAshesOfWar!.includes(id) && !this.save.editorFreeRoam) return false;
    this.save.equippedAshOfWar = id;
    this.hooks.onPlaySfx('click');
    this.hooks.onSaveRequested();
    return true;
  }

  public unlockAshOfWar(id: AshOfWarId): void {
    ensureSteamUpgrades(this.save);
    if (!this.save.unlockedAshesOfWar!.includes(id)) {
      this.save.unlockedAshesOfWar!.push(id);
      this.addFloatingText(
        this.px,
        this.py - 68,
        `⚔️ 解鎖新戰灰：【${ASHES_OF_WAR[id].nameZh}】！`,
        ASHES_OF_WAR[id].color,
        16
      );
      this.hooks.onSaveRequested();
    }
  }

  /** Executes Steam-grade Swappable Ashes of War (Bloodhound's Step, Moonveil, Lion's Claw, Hoarfrost Stomp, Corpse Piler!) */
  private executeAshOfWar(aow: AshOfWarId, angle: number, baseAtk: number): void {
    const def = ASHES_OF_WAR[aow];
    this.hooks.onPlaySfx('ash_of_war');

    if (aow === 'aow_bloodhound') {
      // Bloodhound's Step: 0.48s Invulnerable Phantom Blink-Dash + Arrival Counter Arc!
      this.invulnTimer = Math.max(this.invulnTimer, 0.48);
      this.counterBuffTimer = Math.max(this.counterBuffTimer, 2.2);
      const dashDist = 175;
      const nx = Math.max(70, Math.min(this.zoneDef.width - 70, this.px + Math.cos(angle) * dashDist));
      const ny = Math.max(70, Math.min(this.zoneDef.height - 70, this.py + Math.sin(angle) * dashDist));
      this.vfxQueue.push({ type: 'dash', x: this.px, y: this.py, z: 8, facingLeft: Math.cos(angle) < 0, tier: this.stats.appearanceTier });
      this.px = nx;
      this.py = ny;
      this.applyMeleeArc(angle, 130, Math.PI * 1.6, baseAtk * 1.9, true);
      this.vfxQueue.push({ type: 'slash', x: this.px, y: this.py, angle, radius: 118, isWhirlwind: false });
      this.spawnBurst(this.px, this.py, '#80d8ff', 22, 180);
      this.addFloatingText(this.px, this.py - 46, '💨 獵犬步法！', '#80d8ff', 15);
    } else if (aow === 'aow_moonveil') {
      // Transient Moonlight: Piercing Azure Moonlight Beam Wave + Heavy Poise Damage!
      this.weaponRecoilTimer = 0.22;
      this.projectiles.push({
        id: nextId('mv'),
        fromPlayer: true,
        x: this.px + Math.cos(angle) * 28,
        y: this.py + Math.sin(angle) * 28,
        vx: Math.cos(angle) * 760,
        vy: Math.sin(angle) * 760,
        radius: 18,
        damage: baseAtk * 2.65,
        color: '#40c4ff',
        glowColor: '#00e5ff',
        kind: 'water_bolt',
        age: 0,
        maxAge: 1.35,
        pierceLeft: 4,
        hitIds: new Set(),
        splashRadius: 68,
      });
      if (this.boss && !this.boss.defeated && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < 560) {
        this.applyBossPoiseAndStatus(this.boss, def.poiseDamage, 0, 0);
      }
      this.vfxQueue.push({ type: 'slash', x: this.px, y: this.py, angle, radius: 120, isWhirlwind: false });
      this.addShake(7);
      this.addFloatingText(this.px, this.py - 46, '🌙 居合・隙月斬！', '#40c4ff', 15);
    } else if (aow === 'aow_lionclaw') {
      // Lion's Claw: Armored Somersault Forward Slam + MASSIVE +56 Poise Break!
      this.invulnTimer = Math.max(this.invulnTimer, 0.35);
      this.px = Math.max(70, Math.min(this.zoneDef.width - 70, this.px + Math.cos(angle) * 85));
      this.py = Math.max(70, Math.min(this.zoneDef.height - 70, this.py + Math.sin(angle) * 85));
      this.applyMeleeArc(angle, 155, Math.PI * 1.9, baseAtk * 3.1, true);
      if (this.boss && !this.boss.defeated && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < 220) {
        this.applyBossPoiseAndStatus(this.boss, def.poiseDamage, 0, 0);
      }
      this.vfxQueue.push({ type: 'explosion', x: this.px + Math.cos(angle) * 40, y: this.py + Math.sin(angle) * 40, radius: 120, kind: 'earth' });
      this.addShake(11);
      this.hooks.onPlaySfx('boss_slam');
      this.addFloatingText(this.px, this.py - 48, '🦁 獅子斬・破防重擊！', '#ffab40', 16);
    } else if (aow === 'aow_froststomp') {
      // Hoarfrost Stomp: 5-Way Ice Spike Fan + Heavy Frostbite Buildup (+46 Frost!)
      for (let i = -2; i <= 2; i++) {
        const a = angle + i * 0.2;
        this.projectiles.push({
          id: nextId('fs'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 24,
          y: this.py + Math.sin(a) * 24,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          radius: 14,
          damage: baseAtk * 1.65,
          color: '#b3e5fc',
          glowColor: '#40c4ff',
          kind: 'water_bolt',
          age: 0,
          maxAge: 1.1,
          pierceLeft: 2,
          hitIds: new Set(),
        });
      }
      if (this.boss && !this.boss.defeated && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < 420) {
        this.applyBossPoiseAndStatus(this.boss, def.poiseDamage, 0, 48);
      }
      this.spawnBurst(this.px, this.py, '#b3e5fc', 26, 190);
      this.addShake(8);
      this.addFloatingText(this.px, this.py - 48, '❄️ 凍霜踏地！', '#b3e5fc', 16);
    } else if (aow === 'aow_bloodslash') {
      // Corpse Piler: Twin Crimson Bloodflame Slashes + Massive Bleed Buildup (+52 Bleed!)
      this.applyMeleeArc(angle, 160, Math.PI * 1.75, baseAtk * 2.35, true);
      for (const off of [-0.18, 0.18]) {
        const a = angle + off;
        this.projectiles.push({
          id: nextId('bs'),
          fromPlayer: true,
          x: this.px + Math.cos(a) * 28,
          y: this.py + Math.sin(a) * 28,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          radius: 15,
          damage: baseAtk * 1.55,
          color: '#ff1744',
          glowColor: '#d50000',
          kind: 'hell_fireball',
          age: 0,
          maxAge: 1.0,
          pierceLeft: 2,
          hitIds: new Set(),
        });
      }
      if (this.boss && !this.boss.defeated && Math.hypot(this.boss.x - this.px, this.boss.y - this.py) < 380) {
        this.applyBossPoiseAndStatus(this.boss, def.poiseDamage, 52, 0);
      }
      this.spawnBurst(this.px, this.py, '#ff1744', 24, 190);
      this.addShake(9);
      this.addFloatingText(this.px, this.py - 48, '🩸 屍山血海・血刃斬！', '#ff1744', 16);
    }
  }

  /** Steam-grade Boss Poise/Stagger Break + Bleed (出血) & Frostbite (凍傷) status engine! */
  public applyBossPoiseAndStatus(
    boss: BossEntity,
    poiseAdd: number,
    bleedAdd: number,
    frostAdd: number
  ): void {
    if (boss.defeated) return;
    if (!boss.maxPoise) boss.maxPoise = 260 + boss.level * 8;
    if (boss.poise === undefined) boss.poise = 0;
    if (boss.bleedMeter === undefined) boss.bleedMeter = 0;
    if (boss.frostMeter === undefined) boss.frostMeter = 0;

    // 1. High-Threshold Crit-Only Poise Bar (Bosses NEVER get knocked back or chain-staggered by normal attacks!)
    if (!(boss.stunTimer && boss.stunTimer > 0) && poiseAdd > 0) {
      boss.poise = Math.min(boss.maxPoise, boss.poise + poiseAdd);
      if (boss.poise >= boss.maxPoise) {
        boss.poise = 0;
        boss.stunTimer = 1.8;
        this.hitLagTimer = 0.02;
        this.addShake(11);
        this.spawnBurst(boss.x, boss.y, '#ffea00', 32, 210);
        this.hooks.onPlaySfx('poise_break');
        this.addFloatingText(
          boss.x,
          boss.y - boss.radius - 48,
          this.save.settings.language === 'zh'
            ? '💥 暴擊破勢！(1.8秒 2× 傷害！)'
            : '💥 CRIT STANCE BREAK! (1.8s 2x!)',
          '#ffea00',
          20
        );
      }
    }

    // 2. Hemorrhage / Bleed Buildup (🩸 出血爆裂: 10% Boss Max HP burst!)
    if (bleedAdd > 0) {
      boss.bleedMeter += bleedAdd;
      if (boss.bleedMeter >= 100) {
        boss.bleedMeter = 0;
        const burst = Math.round(boss.maxHp * 0.1);
        boss.hp = Math.max(1, boss.hp - burst);
        this.addShake(9);
        this.spawnBurst(boss.x, boss.y, '#ff1744', 32, 210);
        this.hooks.onPlaySfx('bleed_proc');
        if (getActiveBuildSynergy(this.save).hasBloodRelic) {
          this.bloodExultTimer = 8;
        }
        this.addFloatingText(
          boss.x,
          boss.y - boss.radius - 22,
          `🩸 出血爆裂 -${burst}！`,
          '#ff1744',
          22
        );
      }
    }

    // 3. Frostbite Buildup (❄️ 凍傷破裂: 8% Boss Max HP burst + 10s +20% damage taken!)
    if (frostAdd > 0) {
      boss.frostMeter += frostAdd;
      if (boss.frostMeter >= 100) {
        boss.frostMeter = 0;
        const burst = Math.round(boss.maxHp * 0.08);
        boss.hp = Math.max(1, boss.hp - burst);
        boss.frostDebuffTimer = 10;
        this.addShake(8);
        this.spawnBurst(boss.x, boss.y, '#80d8ff', 30, 200);
        this.hooks.onPlaySfx('frost_proc');
        this.addFloatingText(
          boss.x,
          boss.y - boss.radius - 22,
          `❄️ 凍傷破裂 -${burst}（易傷+20%！）`,
          '#80d8ff',
          21
        );
      }
    }
  }

  /** Deterministically enriches all 4 open-world 5600x4200 maps with ~85 micro-biome-tailored 2.5D props (zero empty fields!) */
  private populateRichRegionScenery(def: ZoneDef): void {
    let seed = def.id === 'ashwood' ? 1013 : def.id === 'map_blossom' ? 2027 : def.id === 'map_sunscar' ? 3037 : 4049;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const targetCount = 86;
    let added = 0;
    for (let attempt = 0; attempt < 420 && added < targetCount; attempt++) {
      const x = Math.round(240 + rnd() * (def.width - 480));
      const y = Math.round(240 + rnd() * (def.height - 480));

      // Keep clear of safe camp, portals, spawn, pits, existing props & main central roads!
      if (def.safeCamp && Math.hypot(x - def.safeCamp.x, y - def.safeCamp.y) < 420) continue;
      if (Math.hypot(x - def.spawnX, y - def.spawnY) < 260) continue;
      if (def.portals.some((pt) => Math.hypot(x - pt.x, y - pt.y) < 240)) continue;
      if (def.pits.some((p) => x > p.x - 85 && x < p.x + p.w + 85 && y > p.y - 85 && y < p.y + p.h + 85)) continue;
      // Keep main cross-axis highways clear for smooth riding/running
      if (def.id === 'ashwood' && (Math.abs(x - 2800) < 120 || Math.abs(y - 2240) < 120)) continue;
      if (def.id !== 'ashwood' && (Math.abs(y - 2100) < 125 || (Math.abs(x - 2920) < 120 && y < 2100))) continue;
      if (this.props.some((pr) => Math.hypot(x - pr.x, y - pr.y) < 145)) continue;

      const sub = getRegionMicroBiome(def.id, x, y);
      const r = rnd();
      let kind: PropObject['kind'] = 'bush';
      let radius = 24;
      let solid = true;

      if (def.id === 'ashwood') {
        if (sub === 'withered') {
          kind = r < 0.55 ? 'tree_dead' : 'cracked_boulder';
          radius = kind === 'tree_dead' ? 32 : 28;
        } else if (sub === 'autumn') {
          kind = r < 0.55 ? 'tree_autumn' : r < 0.8 ? 'cracked_boulder' : 'bush';
          radius = kind === 'bush' ? 22 : 36;
        } else if (sub === 'wildflower_glade') {
          kind = r < 0.4 ? 'bush' : r < 0.72 ? 'runestone' : 'tree_pine';
          radius = kind === 'tree_pine' ? 36 : 24;
        } else {
          kind = r < 0.45 ? 'tree_pine' : r < 0.82 ? 'bush' : 'mushroom';
          radius = kind === 'tree_pine' ? 36 : 22;
        }
      } else if (def.id === 'map_blossom') {
        if (sub === 'bamboo_grove') {
          kind = r < 0.72 ? 'bamboo_clump' : 'stone_lantern';
          radius = kind === 'bamboo_clump' ? 28 : 20;
        } else if (sub === 'sacred_sakura') {
          kind = r < 0.55 ? 'tree_cherry' : 'stone_lantern';
          radius = kind === 'tree_cherry' ? 42 : 20;
        } else if (sub === 'mist_marsh') {
          kind = r < 0.65 ? 'mushroom' : 'runestone';
          radius = 24;
        } else if (sub === 'dusk_blossom') {
          kind = r < 0.5 ? 'tree_dead' : 'cracked_boulder';
          radius = 30;
        } else {
          kind = r < 0.5 ? 'tree_cherry' : r < 0.8 ? 'stone_lantern' : 'bush';
          radius = kind === 'tree_cherry' ? 42 : 22;
        }
      } else if (def.id === 'map_sunscar') {
        if (sub === 'oasis') {
          kind = r < 0.65 ? 'palm_tree' : 'bush';
          radius = 26;
        } else if (sub === 'bone_desert') {
          kind = r < 0.6 ? 'giant_bones' : 'cracked_boulder';
          radius = 32;
        } else if (sub === 'scorched_sand') {
          kind = r < 0.65 ? 'crystal_spire' : 'cracked_boulder';
          radius = 28;
        } else if (sub === 'sun_temple_ruin') {
          kind = r < 0.5 ? 'pillar_earth' : 'scarab_statue';
          radius = 32;
        } else {
          kind = r < 0.45 ? 'cracked_boulder' : r < 0.75 ? 'pillar_earth' : 'giant_bones';
          radius = 30;
        }
      } else {
        // map_caldera
        if (sub === 'pale_ash') {
          kind = r < 0.6 ? 'sword_grave' : 'tree_dead';
          radius = 26;
        } else if (sub === 'sulfur_flats') {
          kind = r < 0.7 ? 'crystal_spire' : 'cracked_boulder';
          radius = 28;
        } else if (sub === 'soulflame_stone') {
          kind = r < 0.55 ? 'brazier' : 'runestone';
          radius = 24;
        } else {
          kind = r < 0.45 ? 'cracked_boulder' : r < 0.75 ? 'brazier' : 'tree_dead';
          radius = 28;
        }
      }

      if (kind === 'bush') solid = false;
      this.props.push({
        id: `auto_${def.id}_${added}`,
        kind,
        x,
        y,
        radius,
        solid,
        destructible: kind === 'bush',
        hp: kind === 'bush' ? 30 : undefined,
        maxHp: kind === 'bush' ? 30 : undefined,
      });
      added += 1;
    }
  }

  public inspectLoreMonument(mon: LoreMonumentDef): void {
    if (!this.save.discoveredMonuments) this.save.discoveredMonuments = [];
    const isNew = !this.save.discoveredMonuments.includes(mon.id);
    if (isNew) {
      this.save.discoveredMonuments.push(mon.id);
      this.gainXp(60);
      this.spawnBurst(mon.x, mon.y, '#ffd54f', 24, 150);
      this.hooks.onPlaySfx('unlock');
      this.hooks.onSaveRequested();
    } else {
      this.hooks.onPlaySfx('click');
    }
    this.hooks.onInspectMonument?.(mon);
  }

  private getBossContext() {
    // Active Taunt Tank Spirit Ash (🐻 鐵甲巨熊 / 🗿 黃金石像 / 🛡️ 雙盾衛兵 / 永霜騎士) holds Boss front-line aggro for Mages & Archers!
    let targetX = this.px;
    let targetY = this.py;
    if (this.boss && !this.boss.defeated && this.allies.length > 0) {
      const tank = this.allies.find((al) => al.hp > 0 && SPIRIT_ASHES[al.ashId]?.taunt);
      if (tank) {
        const tankDist = Math.hypot(tank.x - this.boss.x, tank.y - this.boss.y);
        const playerDist = Math.hypot(this.px - this.boss.x, this.py - this.boss.y);
        if (tankDist < playerDist + 60 && tankDist < 420) {
          targetX = tank.x;
          targetY = tank.y;
        }
      }
    }
    return {
      playerX: targetX,
      playerY: targetY,
      playerZ: this.pz,
      difficulty: this.save.settings.difficulty,
      isCoopRaid: this.coopMode,
      enemies: this.enemies,
      props: this.props,
      projectiles: this.projectiles,
      telegraphs: this.telegraphs,
      spawnEnemy: (k: EnemyEntity['kind'], x: number, y: number) => this.spawnEnemy(k, x, y),
      addSpeech: (x: number, y: number, txt: string, d?: number) => this.addSpeech(x, y, txt, d),
      addShake: (a: number) => this.addShake(a),
      onEnrage: (b: BossEntity) => this.hooks.onBossEnrage(b),
      playSfx: (n: string) => this.hooks.onPlaySfx(n),
      pullPlayerToward: (tx: number, ty: number, strength: number) => {
        if (this.dead || this.coopDowned || this.pz > 12) return;
        const dx = tx - this.px;
        const dy = ty - this.py;
        const d = Math.hypot(dx, dy);
        if (d > 58) {
          this.px += (dx / d) * strength * 0.016;
          this.py += (dy / d) * strength * 0.016;
        }
      },
    };
  }
}
