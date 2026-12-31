import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SoulAccountStore } from '../server/SoulAccountStore';
import { SoulAuctionStore } from '../server/SoulAuctionStore';
import {
  CLASS_GRADE_SHOP_CATALOG,
  computePlayerStats,
  createDefaultSave,
  createItem,
  createSaveFromPreset,
  getBossGrade,
  getClassBossDrops,
  getCoopRaidLootIds,
  getItemIconUrl,
  getMonsterGrade,
  ITEM_TEMPLATES,
  RARITY_LABELS_ZH,
  TRY_FIGHT_PRESETS,
  xpNeededForLevel,
} from '../src/shared/items';
import {
  canLearnTalent,
  getTotalAvailableHeroPoints,
  TALENT_NODES,
} from '../src/shared/talents';
import { SoulEngine } from '../src/engine/SoulEngine';
import {
  CAMP_SIDE_QUESTS,
  getActiveCampStage,
  getActiveStoryNodesForZone,
  getCurrentStoryStage,
  isCampQuestUnlocked,
  isCoopRaidUnlocked,
  unlockBossChapterInStory,
} from '../src/shared/storyQuests';
import {
  ASHWOOD_COOP_RIFT,
  getCompassObjective,
  getGuidanceOfGraceTarget,
  getSideQuestGuidanceTarget,
  getSubRegionName,
  WORLD_SIX_DRAGONS,
  ZONES,
} from '../src/shared/worldData';
import { SoulOnlineManager, type WSLike } from '../server/SoulOnlineManager';
import { getRegionMicroBiome } from '../src/render/SoulTilemap';
import { ensureEldenExpansion, SPIRIT_ASHES, SPIRIT_ASH_LIST } from '../src/shared/eldenExpansion';

function createTestEngine(save = createDefaultSave(9)) {
  const events: string[] = [];
  const engine = new SoulEngine(save, {
    onPlaySfx: () => {},
    onZoneChanged: (z) => events.push(`zone:${z}`),
    onBossEnrage: (b) => events.push(`enrage:${b.id}`),
    onBossDefeated: (b) => events.push(`defeat:${b.id}`),
    onLootToast: (it) => events.push(`loot:${it.id}`),
    onInteractNpc: (k) => events.push(`npc:${k}`),
    onSaveRequested: () => events.push('save'),
    onPlayerDeath: () => events.push('death'),
    onStoryDialogue: (id) => events.push(`dialogue:${id}`),
  });
  return { engine, events };
}

describe('SOUL RPG Core Engine & Authentic Mechanics', () => {
  it('computes talent tree progression & hero stats accurately', () => {
    const save = createDefaultSave(9);
    expect(getTotalAvailableHeroPoints(save.level, save.heroPointsSpent)).toBe(8);

    const vitality = TALENT_NODES.find((n) => n.id === 'h_vitality')!;
    const fleetFoot = TALENT_NODES.find((n) => n.id === 'h_fleetfoot')!;
    expect(canLearnTalent(vitality, save.level, save.heroPointsSpent, save.weaponPointsSpent)).toBe(true);
    expect(canLearnTalent(fleetFoot, save.level, save.heroPointsSpent, save.weaponPointsSpent)).toBe(false);

    const before = computePlayerStats(save);
    save.heroPointsSpent['h_vitality'] = 2;
    expect(canLearnTalent(fleetFoot, save.level, save.heroPointsSpent, save.weaponPointsSpent)).toBe(true);
    save.heroPointsSpent['h_fleetfoot'] = 1;
    const after = computePlayerStats(save);

    expect(after.maxHp).toBe(before.maxHp + 36);
    expect(after.moveSpeed).toBeGreaterThan(before.moveSpeed);
  });

  it('enforces Chicken King flock shield, jumpable shockwave dodge & Egg Bazooka unlock', () => {
    const preset = TRY_FIGHT_PRESETS.find((p) => p.id === 'chicken')!;
    const { engine, events } = createTestEngine(createSaveFromPreset(preset));

    expect(engine.boss?.id).toBe('chicken_king');
    expect(engine.boss?.shieldCount).toBe(12);
    expect(engine.enemies.filter((e) => e.kind === 'chicken_minion').length).toBe(12);

    // While guard chickens are alive: Mother Hen takes 50% reduced damage (+50% DEF), and chicks body-block frontal hits!
    engine.stats.critChance = 0;
    const guardedHit = engine.damageBoss(engine.boss!, 1000, 0, true);
    expect(guardedHit).toBe(500);

    // Clear flock -> +50% defense drops completely (deals exact 2x damage!)
    engine.enemies = [];
    engine.update(0.02);
    expect(engine.boss?.shieldCount).toBe(0);
    const unguardedHit = engine.damageBoss(engine.boss!, 1000, 0, true);
    expect(unguardedHit).toBe(1000);

    // Test jumping over golden shockwave ring takes zero damage
    engine.telegraphs.push({
      id: 'test_ring',
      kind: 'ring',
      x: engine.px,
      y: engine.py,
      radius: 0,
      maxRadius: 20,
      elapsed: 0,
      duration: 0.2,
      damage: 50,
      jumpable: true,
      resolved: false,
      color: '#ffd54f',
    });
    const hpBefore = engine.save.hp;
    engine.triggerJumpOrDodge(1, 0);
    expect(engine.pz).toBeGreaterThan(0);
    engine.update(0.05);
    expect(engine.save.hp).toBe(hpBefore);

    // Defeating Phase 1 triggers FULL SECOND HEALTH BAR (Phase 2 Enraged + guard chickens!)
    engine.damageBoss(engine.boss!, 999999, 0, true);
    expect(engine.boss?.defeated).toBe(false);
    expect(engine.boss?.phase).toBe(2);
    expect(engine.boss?.enraged).toBe(true);
    expect(engine.boss?.hp).toBe(engine.boss?.maxHp);
    expect(events).toContain('enrage:chicken_king');

    // Defeating Phase 2 kills Boss, drops EXACTLY 1 signature class weapon, and keeps Egg Bazooka Admin-only!
    engine.loot = [];
    engine.damageBoss(engine.boss!, 999999, 0, true);
    expect(engine.boss?.defeated).toBe(true);
    expect(engine.save.unlockedEggBazooka).toBe(false);
    expect(events).toContain('defeat:chicken_king');
    const gearDrops = engine.loot.filter((l) => l.kind === 'gear');
    expect(gearDrops.length).toBeGreaterThanOrEqual(1);
    expect(gearDrops[0].item?.slot).toBe('weapon');

    // Admin Egg Bazooka is strictly locked for normal players, and is the strongest weapon when granted to Admin!
    expect(engine.selectWeapon('egg_bazooka')).toBe(false);
    engine.save.unlockedEggBazooka = true;
    expect(engine.selectWeapon('egg_bazooka')).toBe(true);
    engine.projectiles = [];
    engine.performPrimaryAttack();
    expect(engine.projectiles[0].kind).toBe('egg_rocket');
    expect(engine.projectiles[0].damage).toBeGreaterThan(500);
  });

  it('solves Earth Temple dual-stone pressure plate puzzle & triggers Goliathorn frontal Clink armor', () => {
    const preset = TRY_FIGHT_PRESETS.find((p) => p.id === 'temple_earth')!;
    const { engine } = createTestEngine(createSaveFromPreset(preset));

    expect(engine.save.earthPuzzleSolved).toBe(false);
    // Push both glyph blocks onto both pressure plates
    engine.pushBlocks[0].x = engine.pressurePlates[0].x;
    engine.pushBlocks[0].y = engine.pressurePlates[0].y;
    engine.pushBlocks[1].x = engine.pressurePlates[1].x;
    engine.pushBlocks[1].y = engine.pressurePlates[1].y;
    engine.update(0.02);
    expect(engine.save.earthPuzzleSolved).toBe(true);

    // Goliathorn frontal hit deflects ("Clink") while flank hit deals full damage
    expect(engine.boss?.id).toBe('beetle_king');
    const frontDmg = engine.damageBoss(engine.boss!, 1000, engine.boss!.facing, false);
    const backDmg = engine.damageBoss(engine.boss!, 1000, engine.boss!.facing + Math.PI, false);
    expect(backDmg).toBeGreaterThan(frontDmg * 5);
  });

  it('activates Water Temple 3 compass switches & spawns Thalassyr / Cerberus cleanly', () => {
    const waterPreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'temple_water')!;
    const { engine } = createTestEngine(createSaveFromPreset(waterPreset));
    expect(engine.boss?.id).toBe('sea_serpent');
    expect(engine.save.waterPuzzleSolved).toBe(false);

    for (const sw of engine.waterSwitches) {
      engine.px = sw.x;
      engine.py = sw.y;
      engine.update(0.02);
    }
    expect(engine.save.waterPuzzleSolved).toBe(true);

    const firePreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'temple_fire')!;
    const { engine: fireEng } = createTestEngine(createSaveFromPreset(firePreset));
    expect(fireEng.boss?.id).toBe('cerberus');
    expect(fireEng.boss?.maxHp).toBeGreaterThanOrEqual(24000);
    expect(fireEng.flameTraps.length).toBe(2);
  });

  it('supports all 4 playable hero classes starting Lv.1 humble gear & Berserker armor-shattering axe', () => {
    const k = createDefaultSave(1, 'knight');
    const m = createDefaultSave(1, 'mage');
    const a = createDefaultSave(1, 'archer');
    const b = createDefaultSave(1, 'berserker');

    expect(k.activeWeapon).toBe('sword');
    expect(m.activeWeapon).toBe('fire_staff');
    expect(a.activeWeapon).toBe('bow');
    expect(b.activeWeapon).toBe('axe');

    expect(k.equipped.weapon?.rarity).toBe('common');
    expect(m.equipped.weapon?.rarity).toBe('common');
    expect(a.equipped.weapon?.rarity).toBe('common');
    expect(b.equipped.weapon?.rarity).toBe('common');

    // Visual appearance & weapon start at Tier 1 (humble basic look) and evolve with gear!
    const kStats1 = computePlayerStats(k);
    expect(kStats1.appearanceTier).toBe(1);
    expect(kStats1.weaponTier).toBe(1);

    k.equipped.weapon = createItem('ashwood_sword');
    const kStatsWep = computePlayerStats(k);
    expect(kStatsWep.weaponTier).toBe(2);
    expect(kStatsWep.appearanceTier).toBe(1); // still humble clothes until armor upgrades!

    k.equipped.armor = createItem('gnarl_bark_plate');
    expect(computePlayerStats(k).appearanceTier).toBe(1); // Boss #2 Chest alone: still gathering full set!

    k.equipped.belt = createItem('savage_chickenbone_belt');
    expect(computePlayerStats(k).appearanceTier).toBe(1); // 3/4 pieces: still collecting final Boss #4 Cerberus Crown!

    k.equipped.helmet = createItem('thalassyr_crown');
    const kFull = computePlayerStats(k);
    expect(kFull.appearanceTier).toBe(3); // Full 4/4 Main-Story Set -> FULL EVOLVED CLASS APPEARANCE!
    expect(kFull.weaponTier).toBe(3);

    // Berserker Battle Axe shatters Goliathorn's front shell armor!
    const earthPreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'temple_earth')!;
    const { engine } = createTestEngine(createSaveFromPreset(earthPreset, undefined, 'berserker'));
    expect(engine.save.activeWeapon).toBe('axe');
    const hpBefore = engine.boss!.hp;
    engine.px = engine.boss!.x + Math.cos(engine.boss!.facing) * 70;
    engine.py = engine.boss!.y + Math.sin(engine.boss!.facing) * 70;
    engine.performPrimaryAttack();
    expect(engine.boss!.hp).toBeLessThan(hpBefore - 200);
  });

  it('supports strafe-attack movement, 3-hit combo finisher, and Perfect Dodge counter crit', () => {
    const { engine } = createTestEngine(createDefaultSave(5, 'mage'));
    // Move left while aiming right -> velocity goes left, facing stays right!
    engine.moveInput = { x: -1, y: 0 };
    engine.aimAngle = 0;
    engine.autoAttackHeld = true;
    engine.update(0.04);
    expect(engine.pvx).toBeLessThan(-100);
    expect(engine.pFacing).toBeCloseTo(0, 2);
    expect(engine.projectiles.length).toBeGreaterThanOrEqual(1);

    // Trigger dodge and receive hit during 280ms dodgeWindowTimer -> Perfect Dodge! (step outside safe camp first)
    engine.px = 3400;
    engine.py = 2200;
    engine.autoAttackHeld = false;
    engine.stamina = 60;
    engine.triggerJumpOrDodge(1, 0);
    const hpBefore = engine.save.hp;
    const stamAfterJump = engine.stamina;
    engine.damagePlayer(40, false);
    expect(engine.save.hp).toBe(hpBefore);
    expect(engine.counterBuffTimer).toBeGreaterThan(2.0);
    expect(engine.stamina).toBeGreaterThan(stamAfterJump);
  });

  it('syncs shared overworld players and Co-op Raid Boss rooms via SoulOnlineManager', () => {
    const mgr = new SoulOnlineManager();
    const sentA: Record<string, unknown>[] = [];
    const sentB: Record<string, unknown>[] = [];
    const wsA: WSLike = { readyState: 1, send: (d) => sentA.push(JSON.parse(d)) };
    const wsB: WSLike = { readyState: 1, send: (d) => sentB.push(JSON.parse(d)) };

    mgr.handleMessage(wsA, JSON.stringify({ type: 'hello', name: 'HeroA', heroClass: 'knight', zone: 'ashwood', x: 1000, y: 900 }));
    mgr.handleMessage(wsB, JSON.stringify({ type: 'hello', name: 'HeroB', heroClass: 'berserker', zone: 'ashwood', x: 1050, y: 920 }));

    // Create room on A, join on B, launch Co-op Raid Nest!
    mgr.handleMessage(wsA, JSON.stringify({ type: 'create_room', dungeonId: 'coop_nest' }));
    const roomMsg = [...sentA].reverse().find((m) => m.type === 'room_state') as { room?: { code: string } };
    const code = roomMsg?.room?.code;
    expect(code).toMatch(/^\d{4}$/);

    mgr.handleMessage(wsB, JSON.stringify({ type: 'join_room', code }));
    mgr.handleMessage(wsA, JSON.stringify({ type: 'start_coop' }));
    const startA = sentA.find((m) => m.type === 'coop_start') as { bossMaxHp?: number };
    const startB = sentB.find((m) => m.type === 'coop_start') as { bossMaxHp?: number };
    expect(startA?.bossMaxHp).toBeGreaterThan(15000);
    expect(startB?.bossMaxHp).toBe(startA?.bossMaxHp);

    // Shared Boss HP hit + victory broadcast to both players!
    mgr.handleMessage(wsA, JSON.stringify({ type: 'coop_boss_hit', dmg: 10000 }));
    mgr.handleMessage(wsB, JSON.stringify({ type: 'coop_boss_hit', dmg: 12000 }));
    expect(sentA.some((m) => m.type === 'coop_victory')).toBe(true);
    expect(sentB.some((m) => m.type === 'coop_victory')).toBe(true);

    mgr.dispose();
  });

  it('enforces Boss-only gear & skill unlocks while small mobs only grant XP for Talent Tree', () => {
    const { engine } = createTestEngine(createDefaultSave(1, 'knight'));
    // Lv.1 starts with 0 talent points, humble T1 gear, pure basic attacks, and 0 skills unlocked!
    expect(getTotalAvailableHeroPoints(engine.save.level, engine.save.heroPointsSpent)).toBe(0);
    expect(engine.stats.appearanceTier).toBe(1);
    expect(engine.stats.weaponTier).toBe(1);
    expect(engine.hasUnlockedSkill()).toBe(false);
    expect(engine.hasUnlockedComboFinisher()).toBe(false);

    // Hold-skill is locked before beating Boss #1 (does not trigger whirlwind)
    engine.stamina = 100;
    engine.performHoldSkill();
    expect(engine.whirlwindTimer).toBe(0);

    // Killing small mobs & elites drops ZERO gear, only XP/gold!
    engine.loot = [];
    const xpBefore = engine.save.xp;
    const elite = engine.spawnEnemy('whirlwind_elite', engine.px + 30, engine.py);
    engine.damageEnemy(elite, 99999);
    engine.update(0.02);
    expect(engine.save.xp + engine.save.level * 100).toBeGreaterThan(xpBefore + 100);
    expect(engine.loot.filter((l) => l.kind === 'gear').length).toBe(0);

    // Defeating Boss #1 unlocks Hold-Skill, Boss #2 unlocks Combo Finisher!
    engine.save.defeatedBosses.push('chicken_king');
    expect(engine.hasUnlockedSkill()).toBe(true);
    expect(engine.hasUnlockedComboFinisher()).toBe(false);
    engine.stamina = 100;
    engine.performHoldSkill();
    expect(engine.whirlwindTimer).toBeGreaterThan(0);

    engine.save.defeatedBosses.push('tree_king');
    expect(engine.hasUnlockedComboFinisher()).toBe(true);
  });

  it('enforces progressive XP (5 slimes for Lv.2) and lethal Boss 1 flock/tempo', () => {
    expect(xpNeededForLevel(1)).toBe(150);
    expect(xpNeededForLevel(2)).toBeGreaterThan(250);
    expect(xpNeededForLevel(3)).toBeGreaterThan(450);

    const { engine } = createTestEngine(createDefaultSave(1, 'knight'));
    for (let i = 0; i < 4; i++) {
      const s = engine.spawnEnemy('slime', engine.px + 40, engine.py);
      expect(s.maxHp).toBeGreaterThanOrEqual(220);
      engine.damageEnemy(s, 9999);
      engine.update(0.02);
    }
    expect(engine.save.level).toBe(1); // 4 slimes = 120 XP -> still Lv.1!
    const s5 = engine.spawnEnemy('slime', engine.px + 40, engine.py);
    engine.damageEnemy(s5, 9999);
    engine.update(0.02);
    expect(engine.save.level).toBe(2); // 5th slime = 150 XP -> Lv.2!

    const nestPreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'chicken')!;
    const { engine: nestEng } = createTestEngine(createSaveFromPreset(nestPreset));
    expect(nestEng.boss!.maxHp).toBeGreaterThanOrEqual(4500);
    const flockChicken = nestEng.enemies.find((e) => e.kind === 'chicken_minion')!;
    expect(flockChicken.maxHp).toBeGreaterThanOrEqual(900);
  });

  it('enforces strict 4-region independent map border progression (1->2->3->4) and Rec Level + 5 comfort scaling', () => {
    const { engine } = createTestEngine(createDefaultSave(10, 'knight'));
    expect(engine.zoneDef.id).toBe('ashwood');

    // Map 1 East Border Portal -> Map 2 (Blossom) is locked until Boss #1 (chicken_king) is defeated!
    const border1to2 = engine.zoneDef.portals.find((p) => p.targetZone === 'map_blossom')!;
    engine.px = border1to2.x;
    engine.py = border1to2.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('ashwood');

    engine.save.defeatedBosses.push('chicken_king');
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_blossom');

    // Map 2 East Border Portal -> Map 3 (Sunscar) is locked until Boss #2 (tree_king) is defeated!
    const border2to3 = engine.zoneDef.portals.find((p) => p.targetZone === 'map_sunscar')!;
    engine.px = border2to3.x;
    engine.py = border2to3.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_blossom');
    engine.save.defeatedBosses.push('tree_king');
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_sunscar');

    // Map 3 East Border Portal -> Map 4 (Caldera) is locked until Boss #3 (beetle_king) is defeated!
    const border3to4 = engine.zoneDef.portals.find((p) => p.targetZone === 'map_caldera')!;
    engine.px = border3to4.x;
    engine.py = border3to4.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_sunscar');
    engine.save.defeatedBosses.push('beetle_king');
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_caldera');

    // Map 4 -> Final Boss 4 (temple_fire) requires Chapter 4 pre-boss story stages!
    const firePortal = engine.zoneDef.portals.find((p) => p.targetZone === 'temple_fire')!;
    engine.px = firePortal.x;
    engine.py = firePortal.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_caldera'); // Still locked before Ch.4 story stages 1-3!
    unlockBossChapterInStory(engine.save, 4);
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('temple_fire');

    // Rec Level + 5 comfort scaling: Lv.15 deals full damage to Rec Lv.10 Boss #1; Lv.10 deals reduced damage!
    const lowEng = createTestEngine(createDefaultSave(10, 'knight')).engine;
    lowEng.loadZone('great_nest');
    lowEng.enemies = [];
    lowEng.update(0.02);
    lowEng.stats.critChance = 0;
    const hitAtRec = lowEng.damageBoss(lowEng.boss!, 1000, 0, true);

    const comfortEng = createTestEngine(createDefaultSave(15, 'knight')).engine;
    comfortEng.loadZone('great_nest');
    comfortEng.enemies = [];
    comfortEng.update(0.02);
    comfortEng.stats.critChance = 0;
    const hitAtPlus5 = comfortEng.damageBoss(comfortEng.boss!, 1000, 0, true);

    expect(hitAtPlus5).toBe(1000);
    expect(hitAtRec).toBeLessThan(800);
  });

  it('spawns exact 2 permanent-death High-Tier Sentinels and 10 random respawning Mid-Tier Elites per 5600x4200 map', () => {
    // All 4 independent region maps are doubled to 5600x4200!
    const { engine: map1Low } = createTestEngine(createDefaultSave(6, 'knight'));
    expect(map1Low.zoneDef.width).toBe(5600);
    expect(map1Low.zoneDef.height).toBe(4200);
    const sentinels1 = map1Low.enemies.filter((e) => e.isSentinel);
    expect(sentinels1.length).toBe(2);
    const midElites1 = map1Low.enemies.filter((e) => e.isElite && !e.isSentinel && !e.isDragon);
    expect(midElites1.length).toBe(10);

    const major1 = sentinels1.find((e) => e.sentinelSize === 'major')!;
    const minor1 = sentinels1.find((e) => e.sentinelSize === 'minor')!;
    expect(major1.sentinelLevel).toBe(22);
    expect(minor1.sentinelLevel).toBe(20);
    expect(major1.alerted).toBe(false);

    // Current-map Lv.6 player deals heavily crushed damage (< 30%) so they are meant to AVOID the Sentinel!
    map1Low.stats.critChance = 0;
    const earlyHit = map1Low.damageEnemy(major1, 1000);
    expect(earlyHit).toBeLessThan(300);

    // Returning from Map 2 at Lv.20 deals full damage, drops a Spirit Relic, AND permanently kills the High-Tier Sentinel!
    const { engine: map1Return } = createTestEngine(createDefaultSave(20, 'knight'));
    map1Return.px = 3400;
    map1Return.py = 2200;
    const majorReturn = map1Return.enemies.find((e) => e.isSentinel && e.sentinelSize === 'major')!;
    map1Return.stats.critChance = 0;
    const returnHit = map1Return.damageEnemy(majorReturn, 1000);
    expect(returnHit).toBe(1000);
    map1Return.loot = [];
    map1Return.damageEnemy(majorReturn, 99999);
    map1Return.update(0.02);
    expect(map1Return.loot.some((l) => l.kind === 'gear' && l.item?.slot === 'relic')).toBe(true);
    expect(map1Return.save.slainSentinels).toContain('ashwood_major');

    // Slay 1 Mid-Tier Elite too, then reload Map 1 -> High-Tier Sentinel stays PERMANENTLY DEAD (only 1 left), while Mid-Tier Elites respawn back to 10!
    const midElite = map1Return.enemies.find((e) => e.isElite && !e.isSentinel)!;
    map1Return.damageEnemy(midElite, 99999);
    map1Return.update(0.02);
    map1Return.loadZone('ashwood');
    expect(map1Return.enemies.filter((e) => e.isSentinel).length).toBe(1);
    expect(map1Return.enemies.filter((e) => e.isElite && !e.isSentinel && !e.isDragon).length).toBe(10);

    // Maps 2, 3, 4 are also 5600x4200 and each spawn exact 2 escalated Sentinels (Lv.28 / 34 / 40) + 10 Mid-Tier Elites!
    map1Return.loadZone('map_blossom');
    expect(map1Return.zoneDef.width).toBe(5600);
    expect(map1Return.enemies.filter((e) => e.isSentinel).length).toBe(2);
    expect(map1Return.enemies.filter((e) => e.isElite && !e.isSentinel && !e.isDragon).length).toBe(10);
    expect(map1Return.enemies.find((e) => e.sentinelSize === 'major')?.sentinelLevel).toBe(28);

    map1Return.loadZone('map_sunscar');
    expect(map1Return.zoneDef.width).toBe(5600);
    expect(map1Return.enemies.filter((e) => e.isSentinel).length).toBe(2);
    expect(map1Return.enemies.filter((e) => e.isElite && !e.isSentinel && !e.isDragon).length).toBe(10);
    expect(map1Return.enemies.find((e) => e.sentinelSize === 'major')?.sentinelLevel).toBe(34);

    map1Return.loadZone('map_caldera');
    expect(map1Return.zoneDef.width).toBe(5600);
    expect(map1Return.enemies.filter((e) => e.isSentinel).length).toBe(2);
    expect(map1Return.enemies.filter((e) => e.isElite && !e.isSentinel && !e.isDragon).length).toBe(10);
    expect(map1Return.enemies.find((e) => e.sentinelSize === 'major')?.sentinelLevel).toBe(40);
  });

  it('spawns Merchant Ambush random event and awards healing supplies or ~1/15 rare gear upon rescue', () => {
    const { engine } = createTestEngine(createDefaultSave(8, 'knight'));
    const ev = engine.spawnRandomWorldEvent('merchant_ambush', { x: 3400, y: 2240 })!;
    expect(ev.kind).toBe('merchant_ambush');
    expect(ev.state).toBe('active');
    const raiders = engine.enemies.filter((e) => e.eventId === ev.id);
    expect(raiders.length).toBe(4);

    // Test deterministic 14/15 roll (rng = 0.5 >= 1/15) -> healing consumables (potions + chicken legs), no gear!
    engine.loot = [];
    const commonRes = engine.completeWorldEvent(ev, 0.5);
    expect(commonRes.droppedGear).toBe(false);
    expect(engine.loot.some((l) => l.kind === 'potion')).toBe(true);
    expect(engine.loot.some((l) => l.kind === 'chicken_leg')).toBe(true);
    expect(engine.loot.some((l) => l.kind === 'gear')).toBe(false);

    // Test deterministic 1/15 rare gear roll (rng = 0.02 < 1/15) -> drops Gear!
    const ev2 = engine.spawnRandomWorldEvent('merchant_ambush', { x: 3500, y: 2240 })!;
    engine.loot = [];
    const rareRes = engine.completeWorldEvent(ev2, 0.02);
    expect(rareRes.droppedGear).toBe(true);
    expect(engine.loot.some((l) => l.kind === 'gear')).toBe(true);

    // Clearing all ambushers automatically triggers rescue during update()!
    const ev3 = engine.spawnRandomWorldEvent('merchant_ambush', { x: 3600, y: 2240 })!;
    for (const r of engine.enemies.filter((e) => e.eventId === ev3.id)) {
      engine.damageEnemy(r, 99999);
    }
    engine.update(0.02); // removes dead raiders
    engine.update(0.02); // detects 0 raiders left -> rescues merchant!
    expect(ev3.state).toBe('rescued');
  });

  it('runs unique Boss mechanics: Tree Spiral, Goliathorn Pillar-Crash 2x Stun, and Cerberus 3-Head Gravity Pull', () => {
    // 1. Boss #2 Tree King rotating solar spiral
    const treePreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'elder_tree')!;
    const { engine: treeEng } = createTestEngine(createSaveFromPreset(treePreset));
    expect(treeEng.boss!.level).toBe(15);
    treeEng.boss!.attackIndex = 0; // next -> 1 (Solar Spiral)
    treeEng.boss!.aiTimer = 0.01;
    treeEng.update(0.04);
    expect(treeEng.projectiles.filter((p) => p.kind === 'golden_orb').length).toBeGreaterThanOrEqual(7);
    expect(treeEng.boss!.spiralAngle).toBeGreaterThan(0);

    // 2. Boss #3 Goliathorn Pillar-Crash Stagger Stun breaks frontal Clink armor and deals 2x damage!
    const earthPreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'temple_earth')!;
    const { engine: earthEng } = createTestEngine(createSaveFromPreset(earthPreset));
    expect(earthEng.boss!.level).toBe(20);
    const pillar = earthEng.props.find((p) => p.kind === 'pillar_earth' && p.x > 2200)!;
    earthEng.boss!.aiState = 'charge';
    earthEng.boss!.aiTimer = 0.8;
    earthEng.boss!.x = pillar.x - 10;
    earthEng.boss!.y = pillar.y;
    earthEng.update(0.03);
    expect(earthEng.boss!.stunTimer).toBeGreaterThan(3.0);

    earthEng.stats.critChance = 0;
    const stunFrontHit = earthEng.damageBoss(earthEng.boss!, 1000, earthEng.boss!.facing, false);
    expect(stunFrontHit).toBe(2000); // 2x break damage even from the front!

    // 3. Boss #4 Cerberus 3-Head Elemental Rotation (Fire -> Storm -> Soul Gravity Pull)
    const cerbPreset = TRY_FIGHT_PRESETS.find((p) => p.id === 'cerberus')!;
    const { engine: cerbEng } = createTestEngine(createSaveFromPreset(cerbPreset));
    expect(cerbEng.boss!.level).toBe(25);
    cerbEng.boss!.attackIndex = 1; // next -> 2 (Soul Head Vortex Pull!)
    cerbEng.boss!.aiTimer = 0.01;
    cerbEng.px = cerbEng.boss!.x - 260;
    cerbEng.py = cerbEng.boss!.y;
    const startDist = Math.hypot(cerbEng.boss!.x - cerbEng.px, cerbEng.boss!.y - cerbEng.py);
    cerbEng.update(0.04);
    expect(cerbEng.boss!.activeHead).toBe('soul');
    expect(cerbEng.boss!.pullActiveTimer).toBeGreaterThan(1.0);
    cerbEng.update(0.04);
    const afterDist = Math.hypot(cerbEng.boss!.x - cerbEng.px, cerbEng.boss!.y - cerbEng.py);
    expect(afterDist).toBeLessThan(startDist); // Pulled inward toward Cerberus!
  });

  it('allows healing while moving with joystick, but blocks healing while actively attacking', () => {
    const { engine } = createTestEngine(createDefaultSave(5, 'knight'));
    engine.save.hp = Math.max(1, engine.stats.maxHp - 60);
    engine.save.potions = 3;
    engine.save.chickenLegs = 3;

    // 1. Actively moving (joystick held) WITHOUT attacking -> healing WORKS!
    engine.moveInput = { x: 1, y: 0 };
    engine.update(0.04);
    expect(engine.pvx).toBeGreaterThan(50);
    expect(engine.isAttackingNow()).toBe(false);
    expect(engine.usePotion()).toBe(true);
    expect(engine.save.potions).toBe(2);

    // 2. Actively attacking (swinging / charging / autoAttackHeld) -> healing BLOCKED!
    engine.save.hp = Math.max(1, engine.stats.maxHp - 60);
    engine.potionCooldown = 0;
    engine.performPrimaryAttack();
    expect(engine.isAttackingNow()).toBe(true);
    expect(engine.usePotion()).toBe(false);
    expect(engine.useChickenLeg()).toBe(false);
    expect(engine.save.potions).toBe(2);
    expect(engine.save.chickenLegs).toBe(3);

    // 3. Once attack finishes while still moving -> healing WORKS again!
    engine.attackSwingTimer = 0;
    engine.weaponRecoilTimer = 0;
    engine.autoAttackHeld = false;
    engine.isCharging = false;
    expect(engine.useChickenLeg()).toBe(true);
    expect(engine.save.chickenLegs).toBe(2);
  });

  it('enforces 4-stage cross-map Main Story quests before Bosses and locks High-Tier Co-op until 2 chapters cleared', () => {
    const { engine } = createTestEngine(createDefaultSave(5, 'knight'));
    let coopOpened = 0;
    engine.onCoopInteractPortal = () => {
      coopOpened += 1;
    };

    // 1. High-Tier Co-op Rift is strictly locked at 0 chapters!
    expect(isCoopRaidUnlocked(engine.save)).toBe(false);
    engine.px = ASHWOOD_COOP_RIFT.x;
    engine.py = ASHWOOD_COOP_RIFT.y;
    engine.tryInteract();
    expect(coopOpened).toBe(0);

    // 2. Boss #1 Great Nest is sealed until Chapter 1 Stages 1-3 are done!
    expect(getCurrentStoryStage(engine.save)?.id).toBe('ch1_1');
    const nestPortal = engine.zoneDef.portals.find((p) => p.targetZone === 'great_nest')!;
    engine.px = nestPortal.x;
    engine.py = nestPortal.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('ashwood');

    // Stage 1-1: Speak with Fallen King Aldric at Northern Ruined Throne + Slay 5 Slimes/Boars in Map 1 -> unlocks Stage 1-2 & Map 2 Border Pass!
    engine.onStoryNpcTalk('king');
    for (let i = 0; i < 5; i++) {
      const s = engine.spawnEnemy('slime', engine.px + 20, engine.py);
      engine.damageEnemy(s, 99999);
      engine.update(0.02);
    }
    expect(getCurrentStoryStage(engine.save)?.id).toBe('ch1_2');

    // Stage 1-2: Cross East Border Gate into Map 2 -> speak with Sir Vane -> triggers 2-Wave Outpost Ambush Defense!
    const border1to2 = engine.zoneDef.portals.find((p) => p.targetZone === 'map_blossom')!;
    engine.px = border1to2.x;
    engine.py = border1to2.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_blossom');

    engine.onStoryNpcTalk('vane');
    expect(engine.activeTrial?.id).toBe('ch1_ambush');
    expect(engine.activeTrial?.wave).toBe(1);
    // Defeat Wave 1 raiders -> spawns Wave 2 Captain!
    for (const r of engine.enemies.filter((e) => e.eventId === 'trial_ch1_ambush')) {
      engine.damageEnemy(r, 99999);
    }
    engine.update(0.02);
    engine.update(0.02);
    expect(engine.activeTrial?.wave).toBe(2);
    // Defeat Wave 2 -> completes Ch.1-2!
    for (const r of engine.enemies.filter((e) => e.eventId === 'trial_ch1_ambush')) {
      engine.damageEnemy(r, 99999);
    }
    engine.update(0.02);
    engine.update(0.02);
    expect(getCurrentStoryStage(engine.save)?.id).toBe('ch1_3');

    // Stage 1-3: Return to Map 1 -> Forge Anvil + slay 1 Whirlwind Elite -> unlocks Stage 1-4 (Boss #1)!
    engine.loadZone('ashwood');
    engine.onStoryForgeInteract();
    const elite = engine.spawnEnemy('whirlwind_elite', engine.px + 20, engine.py);
    engine.damageEnemy(elite, 99999);
    engine.update(0.02);
    expect(getCurrentStoryStage(engine.save)?.id).toBe('ch1_4');

    // Boss #1 Great Nest is now UNSEALED!
    engine.px = nestPortal.x;
    engine.py = nestPortal.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('great_nest');

    // Co-op still locked after only 1 chapter, unlocks after 2 chapters (chicken_king + tree_king)!
    engine.save.defeatedBosses.push('chicken_king');
    expect(isCoopRaidUnlocked(engine.save)).toBe(false);
    engine.save.defeatedBosses.push('tree_king');
    expect(isCoopRaidUnlocked(engine.save)).toBe(true);
    engine.loadZone('ashwood', ASHWOOD_COOP_RIFT.x, ASHWOOD_COOP_RIFT.y);
    engine.tryInteract();
    expect(coopOpened).toBe(1);
  });

  it('unlocks and applies all 4 Sovereign Crests (王權聖紋) and supports Dual Ending choices', () => {
    const { engine } = createTestEngine(createDefaultSave(15, 'knight'));
    const baseStats = computePlayerStats(engine.save);

    // Cannot equip locked Crest before defeating its Demigod
    expect(engine.equipCrest('crest_feather')).toBe(false);

    // Defeating Boss #1 unlocks & equips 接羽聖紋 (+10% HP/ATK, +8% SPD)
    engine.save.defeatedBosses.push('chicken_king');
    expect(engine.equipCrest('crest_feather')).toBe(true);
    expect(engine.stats.maxHp).toBeGreaterThan(baseStats.maxHp);
    expect(engine.stats.attack).toBeGreaterThan(baseStats.attack);
    expect(engine.stats.moveSpeed).toBeGreaterThan(baseStats.moveSpeed);

    // Switching to 櫻月聖紋 (+20% HP, +35% Potion Power) & 碎地聖紋 (+25% Stamina, +15% Crit DMG) & 終焉聖紋 (+22% ATK, +12% Crit)
    engine.save.defeatedBosses.push('tree_king', 'beetle_king', 'cerberus');
    expect(engine.equipCrest('crest_blossom')).toBe(true);
    expect(engine.stats.potionPower).toBeCloseTo(1.35, 2);

    expect(engine.equipCrest('crest_earth')).toBe(true);
    expect(engine.stats.maxStamina).toBe(125);
    expect(engine.stats.critDamageMult).toBeCloseTo(1.9, 2);

    expect(engine.equipCrest('crest_end')).toBe(true);
    expect(engine.stats.attack).toBeGreaterThan(Math.round(baseStats.attack * 1.15));
    expect(engine.stats.lifesteal).toBeGreaterThanOrEqual(0.04);

    // Dual Ending choice persists cleanly
    engine.chooseEnding('age_of_stars');
    expect(engine.save.endingChosen).toBe('age_of_stars');
    engine.chooseEnding('age_of_order');
    expect(engine.save.endingChosen).toBe('age_of_order');
  });

  it('supports King Aldric at Northern Ruined Throne & 3 simultaneous Side Quests altering Main Story outcomes', () => {
    const { engine } = createTestEngine(createDefaultSave(15, 'knight'));
    // King Aldric sits at the solemn Northern Ruined Dais (NOT right next to the starter tent!)
    const kingProp = engine.props.find((p) => p.kind === 'npc_king')!;
    expect(kingProp).toBeDefined();
    expect(Math.hypot(kingProp.x - 2800, kingProp.y - 2240)).toBeGreaterThan(800);

    // Royal Grant claim works once per rank
    const goldBefore = engine.save.gold;
    expect(engine.claimRoyalSupply(0)).toBe(true);
    expect(engine.claimRoyalSupply(0)).toBe(false);
    expect(engine.save.gold).toBe(goldBefore + 100);

    // Accept ALL 3 Side Quests simultaneously!
    expect(engine.acceptSideQuest('sq_vane_oath')).toBe(true);
    expect(engine.acceptSideQuest('sq_luna_needle')).toBe(true);
    expect(engine.acceptSideQuest('sq_bal_sword')).toBe(true);

    // 1. Side Quest ① (Sir Vane): Slay Map 1 Emerald Tree Sentinel -> turn in -> weakens Boss #3 Goliathorn by 15% HP!
    const major1 = engine.enemies.find((e) => e.kind === 'sentinel_major_1')!;
    engine.damageEnemy(major1, 99999);
    engine.update(0.02);
    expect(engine.turnInSideQuest('sq_vane_oath')).toBe(true);
    expect(engine.save.storyProgress?.flags?.vaneAlly).toBe(true);
    engine.loadZone('temple_earth');
    expect(engine.boss!.hp).toBe(engine.boss!.maxHp - Math.round(engine.boss!.maxHp * 0.15));

    // 2. Side Quest ② (Seeress Luna): Gather 3 Unburned Star-Tears across Maps 1, 2, 3 -> saves Princess Elia!
    for (const z of ['ashwood', 'map_blossom', 'map_sunscar'] as const) {
      engine.loadZone(z);
      const tear = getActiveStoryNodesForZone(engine.save, z).find((n) => n.isSideQuest)!;
      expect(tear).toBeDefined();
      engine.collectStoryNode(tear);
    }
    expect(engine.turnInSideQuest('sq_luna_needle')).toBe(true);
    expect(engine.save.storyProgress?.flags?.princessSavedByNeedle).toBe(true);

    // 3. Side Quest ③ (Veteran Bal -> King Aldric): Slay Map 3 Golden Sentinel -> turn in -> permanent +150 HP & +25 ATK!
    const hpBeforeRedeem = engine.stats.maxHp;
    const atkBeforeRedeem = engine.stats.attack;
    engine.loadZone('map_sunscar');
    engine.px = 1400;
    engine.py = 2100;
    const major3 = engine.enemies.find((e) => e.kind === 'sentinel_major_3')!;
    engine.damageEnemy(major3, 99999);
    engine.update(0.02);
    expect(engine.turnInSideQuest('sq_bal_sword')).toBe(true);
    expect(engine.save.storyProgress?.flags?.kingRedeemed).toBe(true);
    expect(engine.stats.maxHp).toBeGreaterThanOrEqual(hpBeforeRedeem + 150);
    expect(engine.stats.attack).toBeGreaterThanOrEqual(atkBeforeRedeem + 25);

    // All 4 independent region maps expose named sub-regions / landmarks for minimap & story directions!
    for (const zid of ['ashwood', 'map_blossom', 'map_sunscar', 'map_caldera'] as const) {
      expect((ZONES[zid].landmarks ?? []).length).toBeGreaterThanOrEqual(5);
    }
    expect(getSubRegionName('ashwood', 1555, 3010, 'zh')).toContain('翠溪木橋');
    expect(getSubRegionName('ashwood', 2480, 1245, 'zh')).toContain('北境殘破王座');
    expect(getSubRegionName('map_blossom', 3755, 2100, 'zh')).toContain('月河天橋');

    // After defeating Cerberus WITH the Star-Tear Needle, Princess Elia returns alive to the Ruined Throne and grants her blessing!
    engine.save.defeatedBosses.push('chicken_king', 'tree_king', 'beetle_king', 'cerberus');
    engine.loadZone('ashwood');
    expect(engine.props.some((p) => p.kind === 'npc_princess')).toBe(true);
    engine.save.hp = 10;
    expect(engine.receivePrincessBlessing()).toBe(true);
    expect(engine.save.hp).toBe(engine.stats.maxHp);
    expect(engine.buffTimer).toBeGreaterThanOrEqual(18);
  });

  it('supports Bramble manual multi-stage side quests with NPC encounter prerequisites and opt-in guidance arrows', () => {
    const { engine } = createTestEngine(createDefaultSave(5, 'knight'));

    // 1. Before manually accepting ANY side quest -> NO side-quest guidance arrow is active!
    expect(getSideQuestGuidanceTarget('ashwood', engine.px, engine.py, engine.save)).toBeNull();

    // 2. Princess Wreath & King Crown quests are LOCKED until you have met those NPCs!
    expect(isCampQuestUnlocked(engine.save, CAMP_SIDE_QUESTS.bramble_caravan)).toBe(true);
    expect(isCampQuestUnlocked(engine.save, CAMP_SIDE_QUESTS.bramble_crown_crest)).toBe(false);
    expect(isCampQuestUnlocked(engine.save, CAMP_SIDE_QUESTS.bramble_princess_wreath)).toBe(false);
    expect(engine.acceptCampSideQuest('bramble_princess_wreath')).toBe(false);

    // 3. Manually accept early 3-stage Caravan quest -> Side-Quest guidance arrow activates immediately toward Stage 1 (Emerald Bridge ledger)!
    expect(engine.acceptCampSideQuest('bramble_caravan')).toBe(true);
    const guide1 = getSideQuestGuidanceTarget('ashwood', engine.px, engine.py, engine.save);
    expect(guide1).not.toBeNull();
    expect(guide1!.x).toBe(1620);
    expect(guide1!.y).toBe(3260);

    // Stage 1/3: Gather Caravan Ledger -> auto-advances to Stage 2/3 (Slay 3 Wild Boars)
    const ledger = getActiveStoryNodesForZone(engine.save, 'ashwood').find((n) => n.id === 'sq_caravan_ledger')!;
    expect(ledger).toBeDefined();
    engine.collectStoryNode(ledger);
    expect(getActiveCampStage(engine.save, 'bramble_caravan')?.index).toBe(1);

    // Stage 2/3: Slay 3 Wild Boars -> auto-advances to Stage 3/3 (Return to Bramble)
    for (let i = 0; i < 3; i++) {
      const b = engine.spawnEnemy('boar', engine.px + 20, engine.py);
      engine.damageEnemy(b, 99999);
      engine.update(0.02);
    }
    expect(getActiveCampStage(engine.save, 'bramble_caravan')?.index).toBe(2);

    // Stage 3/3: Talk to Bramble -> completes quest and awards Gold + Potions!
    const goldBefore = engine.save.gold;
    engine.onStoryNpcTalk('bramble');
    expect(engine.save.storyProgress?.completedCampQuests).toContain('bramble_caravan');
    expect(engine.save.gold).toBe(goldBefore + 220);
    expect(getSideQuestGuidanceTarget('ashwood', engine.px, engine.py, engine.save)).toBeNull();

    // 4. Meeting Princess Elia unlocks the 4-stage Princess Childhood Wreath quest!
    engine.onStoryNpcTalk('princess');
    expect(isCampQuestUnlocked(engine.save, CAMP_SIDE_QUESTS.bramble_princess_wreath)).toBe(true);
    expect(engine.acceptCampSideQuest('bramble_princess_wreath')).toBe(true);
    expect(getSideQuestGuidanceTarget('ashwood', engine.px, engine.py, engine.save)?.x).toBe(2980);

    // Complete all 4 stages across Map 1 -> Map 2 -> Map 4 -> Deliver to Princess Elia!
    const flower = getActiveStoryNodesForZone(engine.save, 'ashwood').find((n) => n.id === 'sq_princess_flower')!;
    engine.collectStoryNode(flower);
    expect(getActiveCampStage(engine.save, 'bramble_princess_wreath')?.index).toBe(1);

    engine.loadZone('map_blossom');
    const sakura = getActiveStoryNodesForZone(engine.save, 'map_blossom').find((n) => n.id === 'sq_princess_sakura')!;
    engine.collectStoryNode(sakura);
    expect(getActiveCampStage(engine.save, 'bramble_princess_wreath')?.index).toBe(2);

    engine.loadZone('map_caldera');
    engine.px = 1400;
    engine.py = 2100;
    for (let i = 0; i < 3; i++) {
      const imp = engine.spawnEnemy('fire_imp', engine.px + 20, engine.py);
      engine.damageEnemy(imp, 99999);
      engine.update(0.02);
    }
    expect(getActiveCampStage(engine.save, 'bramble_princess_wreath')?.index).toBe(3);

    const hpBeforeWreath = engine.stats.maxHp;
    engine.onStoryNpcTalk('princess');
    expect(engine.save.storyProgress?.completedCampQuests).toContain('bramble_princess_wreath');
    expect(engine.save.storyProgress?.flags?.princessWreathBlessed).toBe(true);
    expect(engine.stats.maxHp).toBeGreaterThanOrEqual(hpBeforeWreath + 80);
  });

  it('pivots main story guidance directly from King Aldric to the nearest live Slime/Boar after speaking with the King', () => {
    const { engine } = createTestEngine(createDefaultSave(1, 'knight'));
    // Before meeting King Aldric: points to King at Northern Ruined Throne (2480, 1245)
    const beforeKing = getGuidanceOfGraceTarget('ashwood', engine.px, engine.py, engine.save, engine.enemies)!;
    expect(beforeKing.x).toBe(2480);
    expect(beforeKing.y).toBe(1245);
    expect(beforeKing.shortZh).toBe('拜見衰王');

    // Speak with King Aldric at Northern Ruined Throne
    engine.px = 2480;
    engine.py = 1280;
    engine.onStoryNpcTalk('king');

    // Immediately pivots to the nearest alive Slime/Boar (NOT the locked North Boss portal at y=260!)
    const afterKing = getGuidanceOfGraceTarget('ashwood', engine.px, engine.py, engine.save, engine.enemies)!;
    expect(afterKing.y).toBeGreaterThan(500);
    expect(afterKing.shortZh).toBe('討伐目標');

    // Compass objective immediately updates to the exact live kill step + direction + hint!
    const compass = getCompassObjective(
      'ashwood',
      engine.px,
      engine.py,
      engine.save.defeatedBosses,
      'zh',
      null,
      engine.save,
      engine.enemies
    );
    expect(compass.title).toContain('史萊姆／野豬');
    expect(compass.subtitle).toContain('步');
    expect(compass.hint).toContain('✦');
  });

  it('gives each of the 4 independent maps distinct, non-repetitive multi-biome quadrants', () => {
    // Map 1: Lush Emerald West vs Parched Withered East vs Autumn North vs Wildflower South
    expect(getRegionMicroBiome('ashwood', 1000, 3000)).toBe('emerald');
    expect(getRegionMicroBiome('ashwood', 4700, 2200)).toBe('withered');
    expect(getRegionMicroBiome('ashwood', 2800, 600)).toBe('autumn');
    expect(getRegionMicroBiome('ashwood', 2800, 3700)).toBe('wildflower_glade');

    // Map 2: Jade Bamboo West vs Sacred Torii North vs Bioluminescent Mist Marsh South vs Dusk East
    expect(getRegionMicroBiome('map_blossom', 800, 2100)).toBe('bamboo_grove');
    expect(getRegionMicroBiome('map_blossom', 2900, 600)).toBe('sacred_sakura');
    expect(getRegionMicroBiome('map_blossom', 2400, 3600)).toBe('mist_marsh');
    expect(getRegionMicroBiome('map_blossom', 4700, 2100)).toBe('dusk_blossom');

    // Map 3: Sunken Sun Temple North vs Hidden NE Palm Oasis vs South Bone Graveyard vs SE Scorched Dunes
    expect(getRegionMicroBiome('map_sunscar', 2500, 600)).toBe('sun_temple_ruin');
    expect(getRegionMicroBiome('map_sunscar', 4420, 1220)).toBe('oasis');
    expect(getRegionMicroBiome('map_sunscar', 2200, 3600)).toBe('bone_desert');
    expect(getRegionMicroBiome('map_sunscar', 4600, 2500)).toBe('scorched_sand');

    // Map 4: Silent Pale Ash North vs Molten Center vs Toxic Sulfur South vs Spectral Soulflame East
    expect(getRegionMicroBiome('map_caldera', 2800, 600)).toBe('pale_ash');
    expect(getRegionMicroBiome('map_caldera', 2400, 2100)).toBe('volcanic');
    expect(getRegionMicroBiome('map_caldera', 2800, 3600)).toBe('sulfur_flats');
    expect(getRegionMicroBiome('map_caldera', 4800, 2100)).toBe('soulflame_stone');
  });

  it('runs interactive Chapter 2 Rune Puzzle (Moon->Sakura->Star), Chapter 3 Hold-the-Altar Survival, and Chapter 4 Timed Braziers', () => {
    // 1. Chapter 2-2: Rune Sequence Obelisk Puzzle (wrong order resets; exact Moon->Sakura->Star completes!)
    const save2 = createDefaultSave(15, 'knight');
    save2.defeatedBosses.push('chicken_king');
    const { engine: eng2 } = createTestEngine(save2);
    eng2.save.storyProgress!.completedStages.push('ch2_1');
    eng2.loadZone('map_blossom');
    expect(eng2.activeTrial?.id).toBe('ch2_runes');

    // Wrong order (Sakura first) resets cleanly!
    expect(eng2.activateRunePillar(1)).toBe(false);
    expect(eng2.activeTrial?.litPillars?.length).toBe(0);

    // Exact order: 0 (Moon) -> 1 (Sakura) -> 2 (Star) solves puzzle & advances to ch2_3!
    expect(eng2.activateRunePillar(0)).toBe(true);
    expect(eng2.activateRunePillar(1)).toBe(true);
    expect(eng2.activateRunePillar(2)).toBe(true);
    expect(getCurrentStoryStage(eng2.save)?.id).toBe('ch2_3');

    // 2. Chapter 3-2: Sandstorm Hold-the-Altar Ritual Circle Survival!
    const save3 = createDefaultSave(22, 'knight');
    save3.defeatedBosses.push('chicken_king', 'tree_king');
    const { engine: eng3 } = createTestEngine(save3);
    eng3.save.storyProgress!.completedStages.push('ch3_1');
    eng3.loadZone('map_sunscar', 2860, 2060);
    expect(eng3.activeTrial?.id).toBe('ch3_altar');
    eng3.update(0.05);
    expect(eng3.activeTrial?.holdActive).toBe(true);
    eng3.activeTrial!.holdProgress = 17.98;
    eng3.update(0.05);
    expect(getCurrentStoryStage(eng3.save)?.id).toBe('ch3_3');

    // 3. Chapter 4-2: Timed 3-Brazier Sacred Flame Ignition Run!
    const save4 = createDefaultSave(28, 'knight');
    save4.defeatedBosses.push('chicken_king', 'tree_king', 'beetle_king');
    const { engine: eng4 } = createTestEngine(save4);
    eng4.save.storyProgress!.completedStages.push('ch4_1');
    eng4.loadZone('map_caldera');
    expect(eng4.activeTrial?.id).toBe('ch4_braziers');
    expect(eng4.igniteStoryBrazier(0)).toBe(true);
    expect(eng4.igniteStoryBrazier(1)).toBe(true);
    expect(eng4.igniteStoryBrazier(2)).toBe(true);
    expect(getCurrentStoryStage(eng4.save)?.id).toBe('ch4_3');
  });

  it('dramatically escalates Boss Phase 2 with +25% HP, awakening shockwave, and exclusive Phase 2 multi-wave patterns', () => {
    const save = createDefaultSave(25, 'knight');
    save.unlockedEggBazooka = true;
    const { engine } = createTestEngine(save);
    engine.loadZone('great_nest');
    const boss = engine.boss!;
    const p1MaxHp = boss.maxHp;
    engine.enemies = []; // clear guard chicks so damage lands directly

    // Trigger Phase 1 -> Phase 2 transformation
    engine.damageBoss(boss, 99999, 0, true);
    expect(boss.phase).toBe(2);
    expect(boss.enraged).toBe(true);
    expect(boss.maxHp).toBe(Math.round(p1MaxHp * 1.25));
    expect(boss.hp).toBe(boss.maxHp);
    // Immediate Phase 2 Awakening Shockwave Ring!
    expect(engine.telegraphs.some((t) => t.kind === 'ring' && t.jumpable)).toBe(true);

    // Move 0 in Phase 2 fires 11 aimed feathers + 14 radial 360° nova feathers = 25 projectiles!
    engine.projectiles = [];
    boss.aiTimer = 0.01;
    engine.update(0.05);
    expect(engine.projectiles.length).toBeGreaterThanOrEqual(25);

    // Move 1 in Phase 2 fires TWIN staggered jumpable shockwave rings (second delayed with elapsed < 0)!
    engine.telegraphs = [];
    boss.aiTimer = 0.01;
    engine.update(0.05);
    const rings = engine.telegraphs.filter((t) => t.kind === 'ring' && t.jumpable);
    expect(rings.length).toBe(2);
    expect(rings.some((r) => r.elapsed < 0)).toBe(true);
  });

  it('enforces strict anti-lag caps on ground loot, projectiles, and telegraphs under heavy load', () => {
    const { engine } = createTestEngine(createDefaultSave(10, 'knight'));
    const goldBefore = engine.save.gold;
    for (let i = 0; i < 80; i++) {
      engine.spawnLoot(engine.px + 300 + i, engine.py + 300, 'gold', 10);
    }
    expect(engine.loot.length).toBeLessThanOrEqual(36);
    // Excess gold is safely credited to player rather than lost!
    expect(engine.save.gold).toBeGreaterThan(goldBefore);

    for (let i = 0; i < 120; i++) {
      engine.projectiles.push({
        id: `stress_${i}`,
        fromPlayer: false,
        x: engine.px + 400,
        y: engine.py + 400,
        vx: 1,
        vy: 0,
        radius: 6,
        damage: 10,
        color: '#fff',
        kind: 'chicken_feather',
        age: 0,
        maxAge: 5,
        pierceLeft: 0,
        hitIds: new Set(),
      });
    }
    engine.update(0.02);
    expect(engine.projectiles.length).toBeLessThanOrEqual(90);
  });

  it('supports Elden Ring Expansion: 3 new hidden dungeons/Evergaols, Spirit Ash Summons, Wondrous Physick & Golden Seeds', () => {
    const save = createDefaultSave(24, 'knight');
    save.unlockedEggBazooka = true;
    const { engine } = createTestEngine(save);

    // 1. All 4 hidden expansion dungeons load cleanly with dedicated Bosses (total 8 playable Boss stages!)
    engine.loadZone('evergaol_frost');
    expect(engine.boss?.id).toBe('frost_knight');
    engine.loadZone('catacomb_crypt');
    expect(engine.boss?.id).toBe('crypt_warden');
    engine.loadZone('evergaol_blood');
    expect(engine.boss?.id).toBe('blood_lord');
    // Blood Lord Phase 2 triggers Triple NIHIL jumpable blood waves!
    engine.damageBoss(engine.boss!, 450000, 0, true);
    expect(engine.boss!.phase).toBe(2);
    engine.boss!.attackIndex = 1;
    engine.boss!.aiTimer = 0.01;
    engine.telegraphs = [];
    engine.update(0.05);
    expect(engine.telegraphs.filter((t) => t.kind === 'ring' && t.jumpable).length).toBe(3);

    // 2. Hidden Field Sentinels drop Summoning Bell Spirit Beasts (Map 1 -> Wolves/Bear, Map 4 -> Ultimate Mimic Tear!)
    engine.loadZone('ashwood');
    const sMinor1 = engine.enemies.find((e) => e.kind === 'sentinel_minor_1')!;
    engine.damageEnemy(sMinor1, 999999);
    engine.update(0.02);
    expect(engine.save.unlockedAshes).toContain('ash_wolves');
    expect(engine.summonSpiritAsh()).toBe(true);
    expect(engine.allies.length).toBe(2);
    expect(engine.summonSpiritAsh()).toBe(false); // Once per zone until Site of Grace rest

    // Shrouded Mist Dunes hides a secret trap portal into sanctum_mimic where you fight YOUR OWN Mirror Self to loot Mimic Tear!
    engine.loadZone('map_mist_dunes');
    expect(engine.zoneDef.portals.some((p) => p.targetZone === 'sanctum_mimic')).toBe(true);
    engine.loadZone('sanctum_mimic');
    expect(engine.boss?.id).toBe('mimic_boss');
    expect(engine.boss?.mimicClass).toBe('knight');
    // Defeat both phases of your Mirror Self -> Mimic Tear Spirit Ash drops on the ground for manual pickup!
    engine.damageBoss(engine.boss!, 999999, 0, true);
    engine.damageBoss(engine.boss!, 999999, 0, true);
    const ashDrop = engine.loot.find((l) => l.kind === 'ash' && l.ashId === 'ash_mimic');
    expect(ashDrop).toBeDefined();
    engine.px = ashDrop!.x;
    engine.py = ashDrop!.y;
    ashDrop!.age = 0.4;
    engine.update(0.02);
    expect(engine.save.unlockedAshes).toContain('ash_mimic');
    expect(engine.equipSpiritAsh('ash_mimic')).toBe(true);
    expect(engine.summonSpiritAsh()).toBe(true);
    expect(engine.allies[0].ashId).toBe('ash_mimic');
    expect(engine.allies[0].heroClass).toBe('knight');

    // 3. Wondrous Physick mixes Crystal Tears (Pearl Bubble Shield negates 80% of next hit!)
    engine.save.unlockedTears = ['tear_crimson', 'tear_green', 'tear_bubble', 'tear_flame'];
    engine.setPhysickMix(0, 'tear_bubble');
    engine.setPhysickMix(1, 'tear_flame');
    expect(engine.drinkWondrousPhysick()).toBe(true);
    expect(engine.bubbleShieldActive).toBe(true);
    expect(engine.physickFlameTimer).toBeGreaterThan(10);
    engine.damagePlayer(100, true);
    expect(engine.bubbleShieldActive).toBe(false); // Absorbed & shattered!

    // 4. Golden Seed + Site of Grace rest increases max flasks and recharges Physick + Spirit Ash!
    engine.loadZone('ashwood');
    engine.save.potions = 1;
    engine.ashUsedInZone = true;
    engine.physickReady = false;
    engine.collectGoldenSeed({ id: 'seed_map1', zone: 'ashwood', x: 960, y: 3420, labelZh: '翡翠湖畔・黃金種子' });
    engine.restAtSiteOfGrace();
    expect(engine.save.potions).toBeGreaterThanOrEqual(7); // 5 base + 2 from seed!
    expect(engine.ashUsedInZone).toBe(false);
    expect(engine.physickReady).toBe(true);
  });

  it('supports Steam-grade Ashes of War, Boss Poise/Stagger Break, Bleed/Frostbite procs & 8 Sword Monuments', () => {
    const save = createDefaultSave(24, 'knight');
    save.defeatedBosses.push('chicken_king');
    save.unlockedAshesOfWar = ['aow_default', 'aow_bloodhound', 'aow_lionclaw', 'aow_froststomp', 'aow_bloodslash'];
    const { engine } = createTestEngine(save);
    engine.loadZone('great_nest');
    const boss = engine.boss!;
    engine.enemies = [];

    // 1. Lion's Claw Ash of War deals massive Poise damage and breaks Boss Stance (3.5s Stagger!)
    expect(engine.equipAshOfWar('aow_lionclaw')).toBe(true);
    engine.px = boss.x - 100;
    engine.py = boss.y;
    engine.performHoldSkill();
    expect(boss.poise).toBeGreaterThan(40);
    engine.applyBossPoiseAndStatus(boss, 500, 0, 0);
    expect(boss.stunTimer).toBe(1.8);

    // 2. Bleed (10% Max HP burst) & Frostbite (8% Max HP burst + 10s +20% vuln debuff) trigger cleanly!
    const hpBeforeBleed = boss.hp;
    engine.applyBossPoiseAndStatus(boss, 0, 100, 0);
    expect(boss.hp).toBeLessThan(hpBeforeBleed);
    engine.applyBossPoiseAndStatus(boss, 0, 0, 100);
    expect(boss.frostDebuffTimer).toBe(10);

    // 3. Bloodhound's Step grants invulnerable blink-dash!
    expect(engine.equipAshOfWar('aow_bloodhound')).toBe(true);
    engine.stamina = 100;
    engine.skillCooldown = 0;
    const xBefore = engine.px;
    engine.pFacing = 0;
    engine.performHoldSkill();
    expect(engine.px).toBeGreaterThan(xBefore + 100);
    expect(engine.invulnTimer).toBeGreaterThanOrEqual(0.45);

    // 4. Inspecting an Ancient Sword Monument records it in Lore Codex & grants XP!
    engine.loadZone('ashwood');
    const xpBefore = engine.save.xp;
    engine.inspectLoreMonument({
      id: 'mon_m1_throne',
      zone: 'ashwood',
      x: 2480,
      y: 1380,
      titleZh: '【劍碑 I】永恆魂冠碎裂之夜',
      titleEn: 'Monument I',
      epitaphZh: 'Test',
      epitaphEn: 'Test',
    });
    expect(engine.save.discoveredMonuments).toContain('mon_m1_throne');
    expect(engine.save.xp).toBeGreaterThan(xpBefore);
  });

  it('drops multi-class Rare/Epic/Legendary Boss & Raid gear, enforces class locks, and supports salvaging for Gold', () => {
    // 1. Every class receives distinct Rare -> Epic -> Legendary equipment across all Bosses!
    const classes = ['knight', 'mage', 'archer', 'berserker'] as const;
    const boss2Chests = new Set(classes.map((c) => getClassBossDrops('tree_king', c)[0]));
    const boss3Belts = new Set(classes.map((c) => getClassBossDrops('beetle_king', c)[0]));
    const boss4Helms = new Set(classes.map((c) => getClassBossDrops('cerberus', c)[0]));
    const bloodWeps = new Set(classes.map((c) => getClassBossDrops('blood_lord', c)[1]));
    expect(boss2Chests.size).toBe(4);
    expect(boss3Belts.size).toBe(4);
    expect(boss4Helms.size).toBe(4);
    expect(bloodWeps.size).toBe(4);

    // Verify progressive rarity tiers: Boss 1 Rare -> Boss 2/3 Epic -> Boss 4 & Blood Lord Legendary
    expect(createItem(getClassBossDrops('chicken_king', 'mage')[0]).rarity).toBe('rare');
    expect(createItem(getClassBossDrops('tree_king', 'mage')[0]).rarity).toBe('epic');
    expect(createItem(getClassBossDrops('beetle_king', 'mage')[0]).rarity).toBe('epic');
    expect(createItem(getClassBossDrops('cerberus', 'mage')[0]).rarity).toBe('legendary');
    expect(createItem(getCoopRaidLootIds('coop_blood', 'archer')[1]).rarity).toBe('legendary');

    // 2. Class-exclusive equipment blocks wrong-class equip, accepts matching class, and salvages cleanly!
    const { engine } = createTestEngine(createDefaultSave(25, 'knight'));
    const mageRobe = createItem('epic_mage_moon_robe');
    const knightPlate = createItem('epic_knight_blossom_plate');
    engine.save.inventory.push(mageRobe, knightPlate);

    expect(engine.equipItem(mageRobe.uid)).toBe(false);
    expect(engine.equipItem(knightPlate.uid)).toBe(true);
    expect(engine.save.equipped.armor?.id).toBe('epic_knight_blossom_plate');

    const goldBefore = engine.save.gold;
    const earned = engine.sellItem(mageRobe.uid);
    expect(earned).toBeGreaterThanOrEqual(300);
    expect(engine.save.gold).toBe(goldBefore + earned);
  });

  it('syncs live shared-world player quest activities, server roster, and Endgame Co-op Raid V (Blood Lord)', () => {
    const mgr = new SoulOnlineManager();
    const sentA: Record<string, unknown>[] = [];
    const sentB: Record<string, unknown>[] = [];
    const wsA: WSLike = { readyState: 1, send: (d) => sentA.push(JSON.parse(d)) };
    const wsB: WSLike = { readyState: 1, send: (d) => sentB.push(JSON.parse(d)) };

    try {
      mgr.handleMessage(wsA, JSON.stringify({
        type: 'hello',
        name: '騎士阿明',
        heroClass: 'knight',
        level: 26,
        zone: 'ashwood',
        x: 1200,
        y: 1100,
        activityZh: '📖 主線第 1 章',
      }));
      mgr.handleMessage(wsB, JSON.stringify({
        type: 'hello',
        name: '法師阿琳',
        heroClass: 'mage',
        level: 28,
        zone: 'map_blossom',
        x: 1800,
        y: 1900,
        activityZh: '◈ 進行支線委託',
      }));

      // Roster broadcasts both live online players with their map & quest activities!
      const latestLobby = [...sentA].reverse().find((m) => m.type === 'lobby_info') as
        | { roster?: Array<{ name: string; activityZh: string; zone: string }> }
        | undefined;
      expect(latestLobby?.roster?.length).toBe(2);
      expect(latestLobby?.roster?.some((r) => r.name === '法師阿琳' && r.activityZh === '◈ 進行支線委託')).toBe(true);

      // Host creates Endgame Post-Main-Story Co-op Raid V (Blood Lord), friend joins & launches!
      mgr.handleMessage(wsA, JSON.stringify({ type: 'create_room', dungeonId: 'coop_blood' }));
      const roomMsg = [...sentA].reverse().find((m) => m.type === 'room_state') as
        | { room?: { code: string; dungeonId: string } }
        | undefined;
      expect(roomMsg?.room?.dungeonId).toBe('coop_blood');

      mgr.handleMessage(wsB, JSON.stringify({ type: 'join_room', code: roomMsg!.room!.code }));
      mgr.handleMessage(wsA, JSON.stringify({ type: 'start_coop' }));
      const startB = [...sentB].reverse().find((m) => m.type === 'coop_start') as
        | { zone?: string; bossId?: string; bossMaxHp?: number }
        | undefined;
      expect(startB?.zone).toBe('evergaol_blood');
      expect(startB?.bossId).toBe('blood_lord');
      expect(startB?.bossMaxHp).toBeGreaterThan(260000);
    } finally {
      mgr.dispose();
    }
  });

  it('locks Boss arena exits until Boss defeat or death-respawn to Camp, adds 4 new Boss stages (12 total) & 15 Spirit Ashes', () => {
    const save = createDefaultSave(32, 'knight');
    const { engine } = createTestEngine(save);

    // 1. Verify all 18 Spirit Ashes exist (incl. 3 Mist Extension Ashes) and starter ash_wolves is ready immediately!
    expect(SPIRIT_ASH_LIST.length).toBe(18);
    expect(engine.summonSpiritAsh()).toBe(true);

    // 2. Verify all 4 new Representative Boss Dungeons load cleanly (total 12 Boss stages!)
    const newStages: Array<[typeof save.currentZone, string]> = [
      ['ruins_griffin', 'storm_griffin'],
      ['shrine_fox', 'moon_fox'],
      ['pyramid_pharaoh', 'sun_pharaoh'],
      ['dragon_throne', 'dragon_king'],
    ];
    for (const [z, bid] of newStages) {
      engine.loadZone(z);
      expect(engine.boss?.id).toBe(bid);
    }

    // 3. Boss Fog-Wall Lock: walking to exit portal while Boss is alive does NOT allow leaving!
    engine.loadZone('ruins_griffin');
    const exitP = engine.zoneDef.portals[0];
    engine.px = exitP.x;
    engine.py = exitP.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('ruins_griffin');

    // 4. Dying inside a Boss arena respawns the player cleanly back at the region Safe Camp!
    engine.damagePlayer(999999, true);
    expect(engine.dead).toBe(true);
    engine.respawnTimer = 0.01;
    engine.update(0.05);
    expect(engine.dead).toBe(false);
    expect(engine.zoneDef.id).toBe('ashwood');

    // 5. Starlight Healer Maiden Spirit Ash actively heals the player in combat!
    engine.loadZone('shrine_fox');
    engine.save.unlockedAshes = ['ash_wolves', 'ash_healer_maiden', 'ash_void_drake'];
    expect(engine.equipSpiritAsh('ash_healer_maiden')).toBe(true);
    engine.save.hp = Math.round(engine.stats.maxHp * 0.4);
    const hpBefore = engine.save.hp;
    expect(engine.summonSpiritAsh()).toBe(true);
    engine.allies[0].attackCooldown = 0;
    engine.update(0.05);
    expect(engine.save.hp).toBeGreaterThan(hpBefore);
  });

  it('implements the Exact 6 Surviving Dragons Lore, Fire/Thunder Bodyguards, Dragon Skills, Class Dragon Gear & Stage Intro Stories', () => {
    // 1. Worldview: 6 Wild Surviving Apex Dragons (2 each across later Maps 2-4) + 1 Three-Headed Dragon King = 7 entries!
    expect(WORLD_SIX_DRAGONS.length).toBe(7);

    const save = createDefaultSave(32, 'archer');
    const { engine, events } = createTestEngine(save);

    // 2. Starter Map 1 has 0 dragons; Maps 2, 3, 4 each randomly spawn 2 Apex Wild Dragons (2 + 2 + 2 = 6 total!)
    expect(engine.enemies.filter((e) => e.isDragon).length).toBe(0);

    engine.loadZone('map_blossom');
    expect(engine.enemies.filter((e) => e.isDragon).length).toBe(2);

    // 2b. Map 2 NW Hidden Secret Corner portal is ANONYMOUS ("？？？") & SEALED until Blood Lord is defeated!
    const secretPortal = ZONES.map_blossom.portals.find((p) => p.id === 'to_dragon_sanctum')!;
    expect(secretPortal).toBeDefined();
    expect(secretPortal.hiddenUntilBoss).toBe('blood_lord');
    expect(secretPortal.anonymousLabelZh).toBe('？？？');
    engine.px = secretPortal.x;
    engine.py = secretPortal.y;
    expect(engine.getNearbyInteractLabel()).toContain('？？？');
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('map_blossom'); // still sealed before Blood Lord!

    // After defeating Blood Lord, returning to Map 2 NW corner unveils the Dragon Sanctum portal & enters dragon_sanctum!
    engine.save.defeatedBosses.push('blood_lord');
    expect(engine.getNearbyInteractLabel()).toContain('龍族聖道');
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('dragon_sanctum');

    engine.loadZone('map_sunscar');
    expect(engine.enemies.filter((e) => e.isDragon).length).toBe(2);

    engine.loadZone('map_caldera');
    expect(engine.enemies.filter((e) => e.isDragon).length).toBe(2);

    // 2c. Lv.20+ Wild Dragon Scale Armor Wall: Lv.15 deals heavily crushed damage (<35%) vs Lv.25 full damage!
    const lowDragonEng = createTestEngine(createDefaultSave(15, 'knight')).engine;
    lowDragonEng.loadZone('map_blossom');
    const wildDragonLow = lowDragonEng.enemies.find((e) => e.isDragon)!;
    expect(wildDragonLow.sentinelLevel).toBeGreaterThanOrEqual(20);
    lowDragonEng.stats.critChance = 0;
    expect(lowDragonEng.damageEnemy(wildDragonLow, 1000)).toBeLessThan(350);

    const readyDragonEng = createTestEngine(createDefaultSave(25, 'knight')).engine;
    readyDragonEng.loadZone('map_blossom');
    readyDragonEng.px = 1400;
    readyDragonEng.py = 2100;
    const wildDragonReady = readyDragonEng.enemies.find((e) => e.isDragon)!;
    readyDragonEng.stats.critChance = 0;
    expect(readyDragonEng.damageEnemy(wildDragonReady, 1000)).toBe(1000);

    // 3. Separate 2-Stage Dragon Sanctum: Stage 1 (dragon_sanctum) has ONLY Fire & Thunder Drakes + sealed Portal -> Stage 2 (dragon_throne) SOLO Dragon King!
    engine.loadZone('dragon_sanctum');
    expect(events).toContain('dialogue:story_dragon_sanctum');
    expect(engine.boss).toBeNull();
    const fireGuard = engine.enemies.find((e) => e.kind === 'dragon_fire_guard')!;
    const thunderGuard = engine.enemies.find((e) => e.kind === 'dragon_thunder_guard')!;
    expect(fireGuard).toBeDefined();
    expect(thunderGuard).toBeDefined();
    expect(fireGuard.dragonElement).toBe('fire');
    expect(thunderGuard.dragonElement).toBe('thunder');

    // Portal to Dragon King Throne is SEALED while Fire & Thunder Drakes are alive!
    const thronePortal = engine.zoneDef.portals.find((p) => p.id === 'to_dragon_throne')!;
    expect(thronePortal.requiresClearEnemies).toBe(true);
    engine.px = thronePortal.x;
    engine.py = thronePortal.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('dragon_sanctum');

    // 4. Fire Dragon & Thunder Dragon unleash Flame Cone & Lightning Strikes in Stage 1!
    engine.px = 1000;
    engine.py = 960;
    fireGuard.stateTimer = 0.01;
    thunderGuard.stateTimer = 0.01;
    engine.update(0.05);
    expect(engine.telegraphs.some((t) => t.sourceId === fireGuard.id)).toBe(true);
    expect(engine.telegraphs.some((t) => t.sourceId === thunderGuard.id)).toBe(true);

    // 5. Slaying Fire & Thunder Guards records Dragon Census, drops Dragon Armor, AND unlocks the Throne Portal!
    engine.damageEnemy(fireGuard, 999999);
    engine.update(0.05);
    expect(engine.save.slainDragons).toContain('dragon_fire_guard');
    expect(
      engine.loot.some(
        (l) => l.kind === 'gear' && l.item?.slot === 'armor' && l.item?.rarity === 'legendary' && l.item?.nameZh.includes('龍')
      )
    ).toBe(true);
    engine.damageEnemy(thunderGuard, 999999);
    engine.update(0.05);
    expect(engine.enemies.length).toBe(0);

    // Portal now unlocks and warps into the SEPARATE Solo Dragon King Throne (`dragon_throne`)!
    engine.px = thronePortal.x;
    engine.py = thronePortal.y;
    engine.tryInteract();
    expect(engine.zoneDef.id).toBe('dragon_throne');
    expect(engine.boss?.id).toBe('dragon_king');
    expect(engine.enemies.length).toBe(0);

    // 6. All 4 Classes have dedicated Legendary Dragon Weapons (Dragon Sword / Dragon Staff / Dragon Bow / Dragon Axe) from Dragon King!
    expect(getClassBossDrops('dragon_king', 'knight')).toContain('dragon_knight_greatsword');
    expect(getClassBossDrops('dragon_king', 'mage')).toContain('dragon_mage_staff');
    expect(getClassBossDrops('dragon_king', 'archer')).toContain('dragon_archer_bow');
    expect(getClassBossDrops('dragon_king', 'berserker')).toContain('dragon_berserker_axe');

    // 7. Solo Dragon King Throne (Drakon) Skills:
    engine.px = 1000;
    engine.py = 1120;
    const dk = engine.boss!;
    dk.attackIndex = -1;
    dk.aiTimer = 0.01;
    engine.update(0.05);
    expect((dk.lightningSpears ?? []).length).toBeGreaterThanOrEqual(3);
    for (const sp of dk.lightningSpears!) sp.chargeTimer = 0.01;
    engine.update(0.05);
    const launchedSpears = engine.projectiles.filter((p) => p.kind === 'lightning_spear');
    expect(launchedSpears.length).toBeGreaterThanOrEqual(3);
    for (const ls of launchedSpears) {
      expect(ls.vx).toBe(0);
      expect(ls.vy).toBeGreaterThan(500);
    }

    //    (b) 3-Second Sky Ascent & Red-Zone Meteor Crash (invincible while flying high, then slams down at 0.0s)!
    dk.attackIndex = 1; // next move = 2 (Sky Ascent)
    dk.aiTimer = 0.01;
    engine.update(0.05);
    expect(dk.airborneTimer).toBeGreaterThan(2.5);
    for (let i = 0; i < 12; i++) engine.update(0.05); // climbs high into the sky (~0.6s)!
    expect(dk.z).toBeGreaterThan(200);
    expect(engine.damageBoss(dk, 500, 0, true)).toBe(0); // untargetable while soaring high!
    dk.airborneTimer = 0.02;
    engine.telegraphs = [];
    engine.update(0.05); // Meteor Crash impact!
    expect(dk.z).toBe(0);
    expect(engine.telegraphs.some((t) => t.kind === 'ring' && t.jumpable && t.sourceId === 'dragon_king')).toBe(true);

    // 8. Verify Distinct Boss Original Signature Skills across EVERY Boss:
    //    (a) Blood Lord: Bubbling Blood Pools
    engine.loadZone('evergaol_blood');
    const bl = engine.boss!;
    bl.attackIndex = -1;
    bl.aiTimer = 0.01;
    engine.update(0.05);
    expect((bl.bloodPools ?? []).length).toBeGreaterThanOrEqual(1);

    //    (b) Dreamy Japanese Nine-Tail Fox (LoL Ahri Q/W/E/R!):
    engine.loadZone('shrine_fox');
    const mf = engine.boss!;
    mf.attackIndex = -1; // move 0: R Spirit Rush + Mirage Clones!
    mf.aiTimer = 0.01;
    engine.update(0.05);
    expect((mf.mirageClones ?? []).length).toBeGreaterThanOrEqual(2);

    mf.attackIndex = 0; // move 1: Q Boomerang Spirit Orb!
    mf.aiTimer = 0.01;
    engine.update(0.05);
    const orb = engine.projectiles.find((p) => p.kind === 'ahri_orb')!;
    expect(orb).toBeDefined();
    orb.age = 0.9;
    engine.update(0.05);
    expect(orb.returning).toBe(true);

    mf.attackIndex = 1; // move 2: E Pink Heart Charm!
    mf.aiTimer = 0.01;
    engine.update(0.05);
    const charm = engine.projectiles.find((p) => p.kind === 'ahri_charm')!;
    expect(charm).toBeDefined();
    charm.x = engine.px;
    charm.y = engine.py;
    engine.invulnTimer = 0;
    engine.update(0.02);
    expect(engine.charmTimer).toBeGreaterThan(0.5);

    mf.attackIndex = 2; // move 3: W Orbiting Fox-Fire!
    mf.aiTimer = 0.01;
    engine.update(0.05);
    expect((mf.foxfireOrbs ?? []).length).toBeGreaterThanOrEqual(3);

    //    (c) Frost Knight: Shattering Ice-Crystal Pillar Trail (Move 2)
    engine.loadZone('evergaol_frost');
    const fk = engine.boss!;
    fk.attackIndex = 1; // next -> move 2: Frost Mirror Pillar Slash
    fk.aiTimer = 0.01;
    engine.update(0.05);
    expect((fk.frostPillars ?? []).length).toBeGreaterThanOrEqual(3);

    //    (d) Flagship Black Blade Crypt Warden: Soul-Chain Hook + Aerial Destined Death Crescent Waves + Destined Death Blade-Storm Sphere!
    engine.loadZone('catacomb_crypt');
    const cw = engine.boss!;
    cw.attackIndex = 0; // move 1: Soul-Chain Hook
    cw.aiTimer = 0.01;
    engine.update(0.05);
    expect(cw.cryptChain).toBeDefined();

    cw.attackIndex = 1; // move 2: Aerial Black-Blade 3-Wave Flurry (Maliketh Signature!)
    cw.aiTimer = 0.01;
    engine.update(0.05);
    expect(cw.cryptAerialTimer).toBeGreaterThan(0.5);
    expect(engine.projectiles.filter((p) => p.kind === 'death_wave').length).toBeGreaterThanOrEqual(3);

    cw.attackIndex = 2; // move 3: Destined Death Blade-Storm Sphere (`deathDome`)!
    cw.aiTimer = 0.01;
    engine.update(0.05);
    expect(cw.deathDome).toBeDefined();
    expect(cw.deathDome!.ttl).toBeGreaterThan(2.0);

    //    (d2) Verify accurate Boss Grade mapping (C/B/A/S — Frost Knight & Tree King are C-Rank, Storm Griffin is B-Rank, Blood Lord is S-Rank!)
    expect(getBossGrade('chicken_king')).toBe('C');
    expect(getBossGrade('tree_king')).toBe('C');
    expect(getBossGrade('frost_knight')).toBe('C');
    expect(getBossGrade('storm_griffin')).toBe('B');
    expect(getBossGrade('blood_lord')).toBe('S');
    // Editor unlocks all 18 Spirit Ashes for testing; balanced Lv.5-25 hierarchy (Dragon King #1 Lv.25, A-tier Lv.21-24 incl. Mist Ashes, Mimic dynamically nerfed to player level)!
    engine.save.editorUnlocked = true;
    ensureEldenExpansion(engine.save);
    expect(engine.save.unlockedAshes?.length).toBe(18);
    expect(SPIRIT_ASH_LIST.length).toBe(18);
    expect(SPIRIT_ASH_LIST.every((a) => Boolean(a.role && a.roleLabelZh && a.bestForZh))).toBe(true);
    expect(SPIRIT_ASH_LIST.filter((a) => a.taunt).length).toBeGreaterThanOrEqual(4);
    expect(SPIRIT_ASHES.ash_void_drake.ashLevel).toBe(25);
    expect(SPIRIT_ASHES.ash_mimic.ashLevel).toBe(0);
    expect(engine.summonSpecificSpiritAshNow('ash_mimic')).toBe(true);
    expect(engine.allies[0].attack).toBeLessThan(engine.stats.attack); // Nerfed below player!
    expect(engine.summonSpecificSpiritAshNow('ash_void_drake')).toBe(true);
    expect(engine.allies[0].ashId).toBe('ash_void_drake');
    expect(engine.allies[0].nameZh).toContain('古龍皇原初靈體');
    engine.projectiles = [];
    engine.allies[0].attackCooldown = 0;
    engine.allies[0].x = cw.x - 160;
    engine.allies[0].y = cw.y;
    engine.update(0.05);
    expect(engine.projectiles.filter((p) => p.fromPlayer).length).toBeGreaterThanOrEqual(3);

    //    (e) Storm Griffin: Roaming Twin Storm Tornadoes
    engine.loadZone('ruins_griffin');
    const sg = engine.boss!;
    sg.attackIndex = 1; // move 2: Twin Storm Tornadoes
    sg.aiTimer = 0.01;
    engine.update(0.05);
    expect((sg.tornadoes ?? []).length).toBeGreaterThanOrEqual(2);

    //    (f) Sun Pharaoh: Live Continuous Rotating Solar Sundial Beam
    engine.loadZone('pyramid_pharaoh');
    const sp = engine.boss!;
    sp.attackIndex = -1; // move 0: Solar Sundial Beam
    sp.aiTimer = 0.01;
    engine.update(0.05);
    expect(sp.solarBeam).toBeDefined();
    expect(sp.solarBeam!.ttl).toBeGreaterThan(3.0);
  });

  it('persists Player Accounts with Permanent Unique Friend IDs (SOUL-XXXX), Cloud Saves, and Mutual Add Friend by ID', () => {
    const tmpFile = path.join(os.tmpdir(), `soul-accounts-test-${Date.now()}.json`);
    try {
      const store = new SoulAccountStore(tmpFile);
      const saveA = createDefaultSave(12, 'knight');
      const regA = store.register('騎士阿明', '1234', saveA);
      expect(regA.ok).toBe(true);
      if (!regA.ok) return;
      expect(regA.account.friendId).toMatch(/^SOUL-\d{4,}$/);

      const saveB = createDefaultSave(15, 'mage');
      const regB = store.register('法師阿琳', 'abcd', saveB);
      expect(regB.ok).toBe(true);
      if (!regB.ok) return;
      expect(regB.account.friendId).not.toBe(regA.account.friendId);

      // Reload from disk to verify persistence across restarts!
      const reloaded = new SoulAccountStore(tmpFile);
      const loginA = reloaded.login(regA.account.friendId, '1234');
      expect(loginA.ok).toBe(true);
      if (!loginA.ok) return;
      expect(loginA.account.username).toBe('騎士阿明');
      expect((loginA.save as { level?: number })?.level).toBe(12);

      // Add Friend by Unique Friend ID (mutual!)
      const addRes = reloaded.addFriend(loginA.token, regB.account.friendId);
      expect(addRes.ok).toBe(true);
      if (!addRes.ok) return;
      expect(addRes.account.friends.some((f) => f.friendId === regB.account.friendId)).toBe(true);

      const meB = reloaded.getByToken(regB.token);
      expect(meB?.account.friends.some((f) => f.friendId === regA.account.friendId)).toBe(true);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('safely boots saves saved inside story-dialogue zones without TDZ crash and runs distinct 3-4P Co-op Raid Boss patterns', () => {
    // 1. Regression test for iPhone startup black-screen fix: booting a save saved in shrine_fox / dragon_sanctum MUST NOT fire onSaveRequested during construction!
    let savedDuringConstruct = false;
    const savedInFox = createDefaultSave(22, 'knight');
    savedInFox.currentZone = 'shrine_fox';
    const foxEng = new SoulEngine(savedInFox, {
      onPlaySfx: () => {},
      onZoneChanged: () => {},
      onBossEnrage: () => {},
      onBossDefeated: () => {},
      onLootToast: () => {},
      onInteractNpc: () => {},
      onSaveRequested: () => {
        savedDuringConstruct = true;
      },
      onPlayerDeath: () => {},
    });
    expect(savedDuringConstruct).toBe(false);
    expect(foxEng.zoneDef.id).toBe('shrine_fox');

    // 2. Flagship 3-4P Lv.20+ Co-op Raid Bosses each run UNIQUE, theme-specific attack patterns & Raid Mob waves!
    foxEng.coopMode = true;

    //    (a) Raid ① Cerberus: 3-Angle Triple Hellfire Cones + spawns Hellfire Imps/Marauders
    foxEng.loadZone('temple_fire', undefined, undefined, true);
    foxEng.enemies = [];
    foxEng.boss!.attackIndex = -1;
    foxEng.boss!.aiTimer = 0.01;
    foxEng.update(0.05);
    expect(foxEng.telegraphs.filter((t) => t.kind === 'cone').length).toBe(3);
    expect(foxEng.enemies.length).toBeGreaterThanOrEqual(2);

    //    (b) Raid ② Sun Pharaoh: Twin 180° Counter-Sweeping Solar Lasers + 3x3 Hieroglyph Grid + Golden Golem Guards
    foxEng.loadZone('pyramid_pharaoh', undefined, undefined, true);
    foxEng.enemies = [];
    foxEng.boss!.attackIndex = -1;
    foxEng.boss!.aiTimer = 0.01;
    foxEng.update(0.05);
    expect(foxEng.boss!.solarBeam?.twin).toBe(true);
    expect(foxEng.enemies.some((e) => e.kind === 'earth_golem_elite')).toBe(true);
    foxEng.telegraphs = [];
    foxEng.boss!.attackIndex = 0; // move 1: 3x3 Hieroglyph Checkerboard Grid (9 telegraphs!)
    foxEng.boss!.aiTimer = 0.01;
    foxEng.update(0.05);
    expect(foxEng.telegraphs.filter((t) => t.kind === 'circle').length).toBe(9);

    //    (c) Raid ③ Sovereign Dragon Drakon: 5-Lane Vertical Lightning Spears + Dragon Escorts
    foxEng.loadZone('dragon_throne', undefined, undefined, true);
    foxEng.enemies = [];
    foxEng.boss!.attackIndex = -1;
    foxEng.boss!.aiTimer = 0.01;
    foxEng.update(0.05);
    expect((foxEng.boss!.lightningSpears ?? []).length).toBe(5);
    expect(foxEng.enemies.length).toBeGreaterThanOrEqual(2);
  });

  it('supports standalone heavy-fog Shrouded Mist Dunes -> Necromancer Sanctum 3-Mode Boss, UPPERCASE-ONLY ZXCV/ASDFG secret codes, and Boss personal orbitals', () => {
    const save = createDefaultSave(24, 'knight');
    // Default boot is Pure Player Mode with Traditional Chinese!
    expect(save.settings.language).toBe('zh');
    expect(Boolean(save.editorUnlocked)).toBe(false);
    expect(Boolean(save.editorFreeRoam)).toBe(false);

    const { engine } = createTestEngine(save);

    // 0. Strict UPPERCASE-ONLY Secret Codes: `ZXCV` unlocks Editor Mode, `ASDFG` unlocks Egg Bazooka!
    expect(engine.save.unlockedEggBazooka).toBe(false);
    expect(engine.redeemEditorCode('SOULADMIN').ok).toBe(false);
    expect(engine.redeemEditorCode('WRONG').ok).toBe(false);
    expect(engine.redeemEditorCode('zxcv').ok).toBe(false);
    expect(engine.redeemEditorCode('asdfg').ok).toBe(false);
    expect(engine.redeemEditorCode('ASDFGH').ok).toBe(false);
    expect(engine.save.editorUnlocked).toBeFalsy();
    expect(engine.save.unlockedEggBazooka).toBe(false);

    const zxcvRes = engine.redeemEditorCode('ZXCV');
    expect(zxcvRes.ok).toBe(true);
    expect(engine.save.editorUnlocked).toBe(true);
    expect(engine.save.editorFreeRoam).toBe(true);

    const asdfgRes = engine.redeemEditorCode('ASDFG');
    expect(asdfgRes.ok).toBe(true);
    expect(engine.save.unlockedEggBazooka).toBe(true);
    expect(engine.save.activeWeapon).toBe('egg_bazooka');

    // Auto-absorb non-gear loot (gold, potion, chicken_leg) from far away while gear stays on ground!
    const startGold = engine.save.gold;
    const startPotions = engine.save.potions;
    const startInvLen = engine.save.inventory.length;
    engine.spawnLoot(engine.px + 520, engine.py, 'gold', 77);
    engine.spawnLoot(engine.px - 480, engine.py, 'potion', 2);
    engine.spawnGearDrop(engine.px + 320, engine.py, createItem('sword_b_runeblade'));
    for (let step = 0; step < 60; step++) engine.update(0.04);
    expect(engine.save.gold).toBe(startGold + 77);
    expect(engine.save.potions).toBe(startPotions + 2);
    expect(engine.save.inventory.length).toBe(startInvLen); // gear stays on ground until walked over!
    expect(engine.loot.some((l) => l.kind === 'gear')).toBe(true);

    // Weapon-Grade Attack Speed Progression: D-Rank (-32% = 0.68x) -> A-Rank (1.00x) -> S-Rank (1.15x)!
    const dSave = createDefaultSave(1, 'knight');
    expect(computePlayerStats(dSave).attackSpeed).toBeCloseTo(0.68, 2);
    const aSave = createDefaultSave(15, 'knight');
    aSave.equipped.weapon = createItem('epic_knight_frostblade');
    expect(computePlayerStats(aSave).attackSpeed).toBeCloseTo(1.0, 2);
    const sSave = createDefaultSave(25, 'knight');
    sSave.equipped.weapon = createItem('cerberus_soulblade');
    expect(computePlayerStats(sSave).attackSpeed).toBeCloseTo(1.08, 2);

    // Berserker Per-1% HP Sequential Rage: 1st DEF (99%->30%), 2nd Speed (<=80%->30%), 3rd ATK+ASPD (<=60%->30%), MAX CAP at 30% HP!
    const bzSave = createDefaultSave(10, 'berserker');
    const { engine: bzEng } = createTestEngine(bzSave);
    const fullLs = bzEng.getEffectiveLifesteal();
    // Per-1% continuous micro-scaling: 95% HP vs 90% HP both strictly increase DEF while Speed & ATK remain 1.0
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.95);
    const t95 = bzEng.getBerserkerRageBonuses();
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.9);
    const t90 = bzEng.getBerserkerRageBonuses();
    expect(t95.tier).toBe(1);
    expect(t95.bonusArmor).toBeGreaterThan(0);
    expect(t90.bonusArmor).toBeGreaterThan(t95.bonusArmor);
    expect(t90.speedMult).toBe(1);
    expect(t90.atkMult).toBe(1);
    // At 70% HP (30% missing): Defense + Speed active, Attack still 1.0
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.7);
    const t70 = bzEng.getBerserkerRageBonuses();
    expect(t70.tier).toBe(2);
    expect(t70.speedMult).toBeGreaterThan(1);
    expect(t70.atkMult).toBe(1);
    // At 45% HP (55% missing): All 3 active, NOT yet at peak cap (peak cap is 30% HP!)
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.45);
    const t45 = bzEng.getBerserkerRageBonuses();
    expect(t45.tier).toBe(3);
    expect(t45.atPeakCap).toBe(false);
    expect(t45.atkMult).toBeGreaterThan(1);
    expect(t45.atkMult).toBeLessThan(1.28);
    // At 30% HP (三成血) & 15% HP: ALL stats hit & stay strictly at MAXIMUM CAP (+14 DEF, +24% SPD, +28% ATK, +18% ASPD, +10% LS)!
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.3);
    const t30 = bzEng.getBerserkerRageBonuses();
    expect(t30.tier).toBe(3);
    expect(t30.atPeakCap).toBe(true);
    expect(t30.bonusArmor).toBe(14);
    expect(t30.speedMult).toBeCloseTo(1.24, 2);
    expect(t30.atkMult).toBeCloseTo(1.28, 2);
    expect(t30.atkSpdMult).toBeCloseTo(1.18, 2);
    expect(bzEng.getEffectiveLifesteal()).toBeCloseTo(fullLs + 0.06, 2);
    bzEng.save.hp = Math.round(bzEng.stats.maxHp * 0.15);
    const t15 = bzEng.getBerserkerRageBonuses();
    expect(t15.atPeakCap).toBe(true);
    expect(t15.bonusArmor).toBe(14);
    expect(t15.atkMult).toBeCloseTo(1.28, 2);

    // Death Penalty: dying deducts exactly 10% of carried gold!
    engine.save.gold = 1000;
    engine.save.editorGodTour = false;
    engine.invulnTimer = 0;
    engine.damagePlayer(999999, true);
    expect(engine.dead).toBe(true);
    expect(engine.lastDeathGoldLost).toBe(100);
    expect(engine.save.gold).toBe(900);
    engine.dead = false;
    engine.save.hp = engine.stats.maxHp;
    engine.projectiles = [];
    engine.performPrimaryAttack();
    expect(engine.projectiles[0]?.kind).toBe('egg_rocket');
    expect(engine.projectiles[0]?.homing).toBe(true);
    expect(engine.projectiles[0]?.damage).toBeGreaterThan(engine.stats.attack * 5);

    // 1. Shrouded Mist Dunes is a STANDALONE heavy-fog map with a hidden Boss portal into sanctum_necro!
    engine.loadZone('map_sunscar', undefined, undefined, true);
    expect(engine.zoneDef.portals.some((p) => p.targetZone === 'map_mist_dunes')).toBe(true);

    engine.loadZone('map_mist_dunes', undefined, undefined, true);
    expect(engine.boss).toBeNull(); // Standalone overworld fog map!
    expect(engine.zoneDef.portals.some((p) => p.targetZone === 'sanctum_necro')).toBe(true);
    expect(engine.enemies.some((e) => e.kind === 'mist_jackal')).toBe(true);
    expect(engine.enemies.some((e) => e.kind === 'mist_scorpion')).toBe(true);
    expect(engine.enemies.some((e) => e.kind === 'mist_reaper')).toBe(true);

    // 2. Enter standalone sanctum_necro Boss Arena -> 3 DISTINCT MODES on Necromancer Knight!
    engine.loadZone('sanctum_necro', undefined, undefined, true);
    expect(engine.boss?.id).toBe('necro_knight');
    expect(engine.boss?.maxPhases).toBe(3);

    // Mode 1 (⚔️ 幽冥劍聖): Summons 4 Orbiting Emerald Soul-Lanterns (`orbitals: 'skull'`)!
    engine.boss!.attackIndex = 0; // next -> 1 (Mode 1B Orbiting Soul-Lanterns)
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect((engine.boss!.orbitals ?? []).length).toBeGreaterThanOrEqual(4);

    // Mode 2 (💀 亡靈領主): Raises undead minions + releases 5 Homing Necro Skulls!
    engine.damageBoss(engine.boss!, 999999, 0, true);
    expect(engine.boss!.phase).toBe(2);
    expect(engine.boss!.defeated).toBe(false);
    engine.enemies = [];
    engine.boss!.attackIndex = -1; // next -> 0 (Mode 2A Raise Undead!)
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect(engine.enemies.some((e) => e.kind === 'mist_jackal')).toBe(true);
    engine.boss!.attackIndex = 0; // next -> 1 (Mode 2B 5 Homing Necro Skulls!)
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect((engine.boss!.necroSkulls ?? []).length).toBeGreaterThanOrEqual(5);

    // Mode 3 (🌑 噬魂死神): Gravity Vortex Pull + In-Then-Out Staggered Death-Judgment Rings!
    engine.damageBoss(engine.boss!, 999999, 0, true);
    expect(engine.boss!.phase).toBe(3);
    expect(engine.boss!.defeated).toBe(false);
    engine.boss!.attackIndex = -1; // next -> 0 (Mode 3A Gravity Pull + In/Out Rings!)
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect(engine.boss!.pullActiveTimer).toBeGreaterThan(0.5);
    expect(engine.telegraphs.filter((t) => t.kind === 'circle').length).toBeGreaterThanOrEqual(6);
    engine.damageBoss(engine.boss!, 999999, 0, true);
    expect(engine.boss!.defeated).toBe(true);

    // 3. Frost Knight rework: non-sticky fair speed (< 120 px/s!) + Orbiting Frost Rune-Swords + Blizzard Freeze Ring!
    engine.loadZone('evergaol_frost', undefined, undefined, true);
    const fk = engine.boss!;
    expect(fk.maxPhases).toBe(2);
    fk.enraged = true;
    fk.phase = 2;
    fk.x = 400;
    fk.y = 800;
    engine.px = 900;
    engine.py = 800;
    const xBefore = fk.x;
    engine.update(0.5);
    expect(fk.x - xBefore).toBeLessThan(80);
    // Move 0 spawns Orbiting Frost Rune-Swords (`ice_sword`)!
    fk.attackIndex = -1;
    fk.aiTimer = 0.01;
    engine.update(0.05);
    expect((fk.orbitals ?? []).some((o) => o.kind === 'ice_sword')).toBe(true);
    // Move 1 Blizzard Freeze Ring spawns freeze telegraphs and freezes player on hit!
    engine.telegraphs = [];
    fk.attackIndex = 0;
    fk.aiTimer = 0.01;
    engine.update(0.05);
    const blizzardTele = engine.telegraphs.find((t) => t.label?.includes('冰封'));
    expect(blizzardTele).toBeDefined();
    engine.px = blizzardTele!.x;
    engine.py = blizzardTele!.y;
    blizzardTele!.elapsed = blizzardTele!.duration;
    engine.update(0.02);
    expect(engine.freezeTimer).toBeGreaterThan(0.5);

    // 4. ALL other 3-Phase Bosses trigger their bespoke Mode 3 Signature Mechanics!
    engine.loadZone('pyramid_pharaoh', undefined, undefined, true);
    engine.boss!.phase = 3;
    engine.boss!.enraged = true;
    engine.boss!.attackIndex = 0; // next -> 1 triggers Mode 3 Twin 180° Solar Laser!
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect(engine.boss!.solarBeam?.twin).toBe(true);

    engine.loadZone('temple_water', undefined, undefined, true);
    engine.boss!.phase = 3;
    engine.boss!.enraged = true;
    engine.boss!.attackIndex = 1; // next -> 2 triggers Mode 3 Abyssal Whirlpool Gravity Pull + Bubbles!
    engine.boss!.aiTimer = 0.01;
    engine.update(0.05);
    expect(engine.boss!.pullActiveTimer).toBeGreaterThan(0.5);
    expect((engine.boss!.orbitals ?? []).some((o) => o.kind === 'bubble')).toBe(true);

    // 5. Complete S / A / B / C / D Grade System for ALL 4 Classes' Progression Items AND All Monsters!
    expect(RARITY_LABELS_ZH.common).toContain('D級');
    expect(RARITY_LABELS_ZH.uncommon).toContain('C級');
    expect(RARITY_LABELS_ZH.rare).toContain('B級');
    expect(RARITY_LABELS_ZH.epic).toContain('A級');
    expect(RARITY_LABELS_ZH.legendary).toContain('S級');
    for (const cls of ['knight', 'mage', 'archer', 'berserker'] as const) {
      const offers = CLASS_GRADE_SHOP_CATALOG[cls];
      expect(offers.map((o) => o.grade)).toEqual(['D', 'C', 'B', 'A', 'S']);
      expect(offers.every((o) => ITEM_TEMPLATES[o.templateId]?.classReq === cls)).toBe(true);
    }
    engine.save.gold = 10000;
    expect(engine.buyClassGradeItem('grade_s_knight_sovereign_grail', 4800)).toBe(true);
    expect(engine.save.equipped.relic?.id).toBe('grade_s_knight_sovereign_grail');
    expect(getMonsterGrade({ kind: 'slime' })).toBe('D');
    expect(getMonsterGrade({ kind: 'boar' })).toBe('C');
    expect(getMonsterGrade({ kind: 'whirlwind_elite', isElite: true })).toBe('B');
    expect(getMonsterGrade({ kind: 'mist_reaper', isElite: true })).toBe('A');
    expect(getMonsterGrade({ kind: 'dragon_wild_1', isDragon: true })).toBe('S');

    // 6. Spirit Ash Tier Hierarchy (Stage 7+ ALL A-Rank, Black Knife A-Rank, Apex Co-op Raids S-Rank) & Co-op Raid Grades (A/S)!
    expect(SPIRIT_ASHES.ash_black_knife.tier).toBe('A');
    expect(SPIRIT_ASHES.ash_fox_spirit.tier).toBe('A');
    expect(SPIRIT_ASHES.ash_healer_maiden.tier).toBe('A');
    expect(SPIRIT_ASHES.ash_lion.tier).toBe('A');
    expect(SPIRIT_ASHES.ash_necro_knight.tier).toBe('S');
    expect(SPIRIT_ASHES.ash_necro_knight.ashLevel).toBe(25);
    expect(SPIRIT_ASHES.ash_necro_knight.atkRatio).toBeGreaterThanOrEqual(0.75);
    expect(SPIRIT_ASHES.ash_sun_golem.tier).toBe('S');
    expect(SPIRIT_ASHES.ash_mimic.tier).toBe('S');
    expect(SPIRIT_ASHES.ash_void_drake.tier).toBe('S');

    // 7. Persistent Server-Wide Player Auction House (List -> Bid -> Outbid Refund -> Buyout -> Claim Earnings -> Reload Persistence)!
    const aucFile = path.join(os.tmpdir(), `soul-auction-test-${Date.now()}.json`);
    try {
      const auc = new SoulAuctionStore(aucFile);
      const bowItem = createItem('dragon_archer_bow');
      const listed = auc.listItem({
        sellerId: 'SOUL-1001',
        sellerName: '騎士阿明',
        item: bowItem,
        startPrice: 500,
        buyoutPrice: 1200,
      });
      expect(listed.ok).toBe(true);
      if (!listed.ok) return;

      // Player B bids 600g -> Player C outbids at 800g -> Player B automatically gets 600g refunded to claimableGold!
      const bidB = auc.placeBid({ listingId: listed.listing.id, bidderId: 'SOUL-1002', bidderName: '弓手阿欣', amount: 600 });
      expect(bidB.ok).toBe(true);
      const bidC = auc.placeBid({ listingId: listed.listing.id, bidderId: 'SOUL-1003', bidderName: '法師阿傑', amount: 800 });
      expect(bidC.ok).toBe(true);
      expect(auc.getListings('SOUL-1002').claimableGold).toBe(600);

      // Player B buys out at 1200g -> Seller A gets 1200g claimableGold, Player C gets 800g refunded!
      const bought = auc.buyout({ listingId: listed.listing.id, buyerId: 'SOUL-1002' });
      expect(bought.ok).toBe(true);
      if (bought.ok) expect(bought.item.id).toBe('dragon_archer_bow');

      // Reload from disk to verify persistence!
      const reloadedAuc = new SoulAuctionStore(aucFile);
      expect(reloadedAuc.getListings('SOUL-1001').claimableGold).toBe(1200);
      expect(reloadedAuc.claimEarnings('SOUL-1001').gold).toBe(1200);
      expect(reloadedAuc.getListings('SOUL-1001').claimableGold).toBe(0);
    } finally {
      if (fs.existsSync(aucFile)) fs.unlinkSync(aucFile);
    }
  });

  it('places Sakura Auction House in Map 2, breakable A-Rank desert rocks & tent riddle in Map 3, full Dragon Set & Princess Suli altar in Blood Evergaol', () => {
    const save = createDefaultSave(1, 'knight');
    save.editorFreeRoam = true;
    const engine = new SoulEngine(save, {
      onPlaySfx: () => {},
      onZoneChanged: () => {},
      onBossEnrage: () => {},
      onBossDefeated: () => {},
      onLootToast: () => {},
      onInteractNpc: () => {},
      onSaveRequested: () => {},
      onPlayerDeath: () => {},
    });

    // 1. Map 2 (落櫻幽林) has physical Auction House near camp
    engine.loadZone('map_blossom', undefined, undefined, true);
    expect(engine.props.some((p) => p.kind === 'auction_house')).toBe(true);

    // 2. Map 3 (荒沙遺跡) spawns randomized breakable A-Rank Treasure Rocks + Desert Tent Riddle -> guaranteed random A-Rank gear!
    engine.loadZone('map_sunscar', undefined, undefined, true);
    const rocks = engine.props.filter((p) => p.kind === 'desert_treasure_rock');
    expect(rocks.length).toBeGreaterThanOrEqual(3);
    const tentReward = engine.claimDesertTentARankReward();
    expect(tentReward.alreadyClaimed).toBe(false);
    expect(tentReward.item.rarity).toBe('epic');

    // 3. Blood Evergaol has Princess Suli on the Sacrifice Altar & full Dragon King drop gives complete 4-piece Dragon Set!
    engine.loadZone('evergaol_blood', undefined, undefined, true);
    expect(engine.props.some((p) => p.id === 'princess_suli_altar')).toBe(true);
    engine.save.defeatedBosses.push('blood_lord');
    const rescue = engine.rescuePrincessSuli();
    expect(rescue.alreadyRescued).toBe(false);
    const dragonDrops = getClassBossDrops('dragon_king', 'knight');
    expect(dragonDrops).toContain('dragon_knight_greatsword');
    expect(dragonDrops).toContain('dragon_knight_armor');
    expect(dragonDrops).toContain('dragon_king_crown');
    expect(dragonDrops).toContain('dragon_scale_greaves');

    // 4. Map 1 (灰木新手原野) has Saintess Church, 8-Stage Round-Trip Triangle Quest (Finale = Necromancer Knight) & S-Rank Saintess Set!
    engine.loadZone('ashwood', undefined, undefined, true);
    expect(engine.props.some((p) => p.kind === 'saintess_church')).toBe(true);
    const saintSt = engine.getSaintessQuestStatus();
    expect(saintSt.stages.length).toBe(8);
    expect(saintSt.stages[6].titleZh).toContain('雪莉公主');
    expect(saintSt.stages[7].titleZh).toContain('死靈騎士王');
    const rep1 = engine.reportSaintessStage();
    expect(rep1.ok).toBe(true);
    expect(rep1.step).toBe(1);
    const saintClaim = engine.claimSaintessSetReward();
    expect(saintClaim.ok).toBe(true);
    expect(saintClaim.items.length).toBe(5); // 4 visible pieces + Saintess Relic!
    expect(ITEM_TEMPLATES.saintess_knight_sword.stats.attack!).toBeGreaterThan(
      ITEM_TEMPLATES.dragon_knight_greatsword.stats.attack!
    );
    expect(ITEM_TEMPLATES.dragon_knight_armor.stats.armor!).toBeGreaterThan(
      ITEM_TEMPLATES.saintess_seraph_armor.stats.armor!
    );

    // 5. S-Rank Weapon 3rd-Hit Sword-Qi Wave & S-Rank Bow 3-Arrow Spread + 3rd-Hit Homing Arrow!
    engine.save.equipped.weapon = createItem('dragon_knight_greatsword');
    engine.save.activeWeapon = 'sword';
    engine.projectiles = [];
    engine.comboStep = 1; // Next swing is 3rd hit!
    engine.comboResetTimer = 1;
    engine.attackCooldown = 0;
    engine.performPrimaryAttack();
    expect(engine.projectiles.some((p) => p.kind === 'sword_wave')).toBe(true);

    engine.save.equipped.weapon = createItem('saintess_archer_bow');
    engine.save.activeWeapon = 'bow';
    engine.projectiles = [];
    engine.comboStep = 1;
    engine.comboResetTimer = 1;
    engine.attackCooldown = 0;
    engine.performPrimaryAttack();
    expect(engine.projectiles.filter((p) => p.kind === 'arrow').length).toBe(3);
    expect(engine.projectiles.some((p) => p.kind === 'arrow' && p.homing)).toBe(true);

    // 6. Map 4 (焦土煉獄原野) has Blood Cult Stronghold in far SE dragon-guarded corner + Blood Usurper 5-piece set + Duplicate Fusion to +10!
    engine.loadZone('map_caldera', undefined, undefined, true);
    const bloodCultProp = engine.props.find((p) => p.kind === 'blood_cult_sanctum');
    expect(bloodCultProp).toBeTruthy();
    expect(bloodCultProp!.x).toBeGreaterThan(4000);
    engine.setFactionAllegiance('blood_cult');
    expect(engine.save.storyProgress?.flags?.factionAllegiance).toBe('blood_cult');
    engine.save.defeatedBosses.push('blood_lord');
    const usurpRes = engine.claimBloodUsurperEnding();
    expect(usurpRes.ok).toBe(true);
    expect(usurpRes.items.length).toBe(5); // 4 visible pieces + Blood Cult Relic!
    // Duplicate Fusion Forge upgrades equipped gear up to +10!
    const testSword = createItem('dragon_knight_greatsword', 9);
    engine.save.equipped.weapon = testSword;
    engine.save.inventory.push(createItem('dragon_knight_greatsword', 0));
    engine.save.gold = 200;
    const fused = engine.fuseDuplicateItem(testSword.uid);
    expect(fused.ok).toBe(true);
    expect(fused.newLevel).toBe(10);
    engine.setFactionAllegiance('saintess');
    expect(engine.save.storyProgress?.flags?.factionAllegiance).toBe('saintess');

    // 7. Heavy Bosses (e.g. Blood Lord / Dragon King / Beetle King) knock & launch player airborne on body collision!
    engine.loadZone('evergaol_blood', undefined, undefined, true);
    expect(engine.boss).toBeTruthy();
    engine.px = engine.boss!.x + 12;
    engine.py = engine.boss!.y;
    engine.pz = 0;
    engine.bossContactKnockCd = 0;
    const distBefore = Math.hypot(engine.px - engine.boss!.x, engine.py - engine.boss!.y);
    engine.update(0.05);
    expect(engine.knockTimer).toBeGreaterThan(0);
    expect(engine.pz).toBeGreaterThan(0);
    engine.update(0.12);
    const distAfter = Math.hypot(engine.px - engine.boss!.x, engine.py - engine.boss!.y);
    expect(distAfter).toBeGreaterThan(distBefore + 15);
  });

  it('syncs shared overworld wild monsters across online friends and awards EXP/Gold strictly to last-hit killer', () => {
    // 1. Two engines in the same overworld zone: Host (Player A) & Friend (Player B)
    const { engine: hostEng } = createTestEngine(createDefaultSave(10, 'knight'));
    const { engine: peerEng } = createTestEngine(createDefaultSave(10, 'mage'));
    hostEng.loadZone('ashwood', undefined, undefined, true);
    peerEng.loadZone('ashwood', undefined, undefined, true);

    const hostSnap = hostEng.exportSharedOverworldMobs();
    expect(hostSnap.length).toBeGreaterThan(0);
    const targetMob = hostSnap[0];
    expect(targetMob.syncId).toBeTruthy();

    // Move target mob on Host & sync to Peer -> Peer sees the EXACT shared mob!
    const hostMob = hostEng.enemies.find((e) => e.syncId === targetMob.syncId)!;
    hostMob.x = 1520;
    hostMob.y = 1140;
    peerEng.applySharedOverworldMobs(hostEng.exportSharedOverworldMobs());
    const peerMob = peerEng.enemies.find((e) => e.syncId === targetMob.syncId)!;
    expect(peerMob).toBeTruthy();

    // 2. Peer helps damage the shared mob (partial damage) -> Host sees HP drop!
    const startHp = hostMob.hp;
    hostEng.applyRemoteMobHit({
      zone: 'ashwood',
      syncId: targetMob.syncId,
      dmg: 25,
      newHp: Math.max(1, startHp - 25),
      maxHp: hostMob.maxHp,
      byName: 'popoismydog',
      killed: false,
    });
    expect(hostMob.hp).toBe(Math.max(1, startHp - 25));

    // 3. Peer lands the KILLING BLOW (last-hit) -> Mob dies on Host, Host gets ZERO EXP & ZERO Gold!
    const xpBeforePeerKill = hostEng.save.xp;
    const goldBeforePeerKill = hostEng.save.gold;
    const lootBeforePeerKill = hostEng.loot.length;
    hostEng.applyRemoteMobHit({
      zone: 'ashwood',
      syncId: targetMob.syncId,
      dmg: 99999,
      newHp: 0,
      maxHp: hostMob.maxHp,
      byName: 'popoismydog',
      killed: true,
    });
    expect(hostEng.enemies.some((e) => e.syncId === targetMob.syncId)).toBe(false);
    expect(hostEng.save.xp).toBe(xpBeforePeerKill);
    expect(hostEng.save.gold).toBe(goldBeforePeerKill);
    expect(hostEng.loot.length).toBe(lootBeforePeerKill);

    // 4. Assisting a friend's already-engaged wild monster deals strictly 20%–30% damage (not 100%)!
    hostEng.px = 3400;
    hostEng.py = 2200;
    const assistTarget = hostEng.enemies[0];
    assistTarget.hp = 1000;
    assistTarget.maxHp = 1000;
    assistTarget.engagedByPeerId = 'peer_popo';
    assistTarget.engagedByPeerName = 'popoismydog';
    hostEng.stats.critChance = 0; // deterministic non-crit check
    const assistDealt = hostEng.damageEnemy(assistTarget, 100);
    expect(assistDealt).toBeGreaterThanOrEqual(20);
    expect(assistDealt).toBeLessThanOrEqual(30);

    // 5. Conversely, when YOU engage & land the killing blow -> 100% damage + YOU receive EXP & Gold!
    const secondMob = hostEng.enemies[1] ?? hostEng.enemies[0];
    secondMob.engagedByPeerId = undefined;
    const xpBeforeMyKill = hostEng.save.xp;
    const lootBeforeMyKill = hostEng.loot.length;
    hostEng.damageEnemy(secondMob, 99999);
    hostEng.update(0.016);
    expect(hostEng.save.xp).toBeGreaterThan(xpBeforeMyKill);
    expect(hostEng.loot.length).toBeGreaterThan(lootBeforeMyKill);

    // 6. Server SoulOnlineManager enforces 20%–30% assist damage & relays zone_mob_hit_evt accurately!
    const mgr = new SoulOnlineManager();
    const msgsA: Record<string, unknown>[] = [];
    const msgsB: Record<string, unknown>[] = [];
    const wsA: WSLike = { readyState: 1, send: (d) => msgsA.push(JSON.parse(d)) };
    const wsB: WSLike = { readyState: 1, send: (d) => msgsB.push(JSON.parse(d)) };
    try {
      mgr.handleMessage(wsA, JSON.stringify({ type: 'hello', name: 'HostA', zone: 'ashwood', x: 1000, y: 900 }));
      mgr.handleMessage(wsB, JSON.stringify({ type: 'hello', name: 'FriendB', zone: 'ashwood', x: 1020, y: 910 }));
      mgr.handleMessage(
        wsA,
        JSON.stringify({
          type: 'zone_mobs_state',
          zone: 'ashwood',
          mobs: [{ syncId: 'ashwood:s_0', kind: 'slime', x: 1200, y: 950, hp: 500, maxHp: 500, facing: 0 }],
        })
      );
      // HostA opens fight (100% damage: 100 -> 400 HP)
      mgr.handleMessage(
        wsA,
        JSON.stringify({
          type: 'zone_mob_hit',
          zone: 'ashwood',
          syncId: 'ashwood:s_0',
          dmg: 100,
          hpAfter: 400,
          maxHp: 500,
        })
      );
      // FriendB assists unscaled 100 -> Server clamps to 20%–30% (20..30 dmg)!
      mgr.handleMessage(
        wsB,
        JSON.stringify({
          type: 'zone_mob_hit',
          zone: 'ashwood',
          syncId: 'ashwood:s_0',
          dmg: 100,
          hpAfter: 300,
          maxHp: 500,
        })
      );
      const assistEvt = msgsA.find((m) => m.type === 'zone_mob_hit_evt');
      expect(assistEvt).toBeTruthy();
      expect(assistEvt?.assisted).toBe(true);
      expect(Number(assistEvt?.dmg)).toBeGreaterThanOrEqual(20);
      expect(Number(assistEvt?.dmg)).toBeLessThanOrEqual(30);
      expect(assistEvt?.killed).toBe(false);
    } finally {
      mgr.dispose();
    }
  });

  it('supports Holy Priestess & enhanced-survivability Shadow Assassin with 6-row stat bars and full Dragon/Saintess/Blood Cult sets', () => {
    // 1. All 6 classes define 6-row stat ratings (HP, ATK, ASPD, SPD, DEF, CRIT) and full boss/set loot tables!
    const allSix = ['knight', 'mage', 'archer', 'berserker', 'priest', 'assassin'] as const;
    for (const cid of allSix) {
      const save = createDefaultSave(10, cid);
      const st = computePlayerStats(save);
      expect(st.maxHp).toBeGreaterThan(100);
      expect(getClassBossDrops('dragon_king', cid).length).toBeGreaterThanOrEqual(5);
      expect(getClassBossDrops('chicken_king', cid).length).toBeGreaterThanOrEqual(1);
    }

    // 2. Holy Priestess: Heal Stance has lowest basic attack + 3rd-hit heal; Smite Stance boosts basic attack & unleashes 8-way holy orbs!
    const pSave = createDefaultSave(15, 'priest');
    const { engine: pEng } = createTestEngine(pSave);
    pEng.save.hp = Math.round(pEng.stats.maxHp * 0.5);
    const hpBefore3rd = pEng.save.hp;
    pEng.comboStep = 1;
    pEng.comboResetTimer = 1;
    pEng.attackCooldown = 0;
    pEng.performPrimaryAttack();
    const healModeOrb = pEng.projectiles.find((pr) => pr.kind === 'holy_orb');
    expect(healModeOrb).toBeTruthy();
    expect(pEng.save.hp).toBeGreaterThan(hpBefore3rd);

    // Switch to Smite Stance -> basic attack orb deals noticeably higher damage!
    expect(pEng.togglePriestStance()).toBe('smite');
    pEng.projectiles = [];
    pEng.comboStep = 0;
    pEng.attackCooldown = 0;
    pEng.performPrimaryAttack();
    const smiteModeOrb = pEng.projectiles.find((pr) => pr.kind === 'holy_orb');
    expect(smiteModeOrb).toBeTruthy();
    expect(smiteModeOrb!.damage).toBeGreaterThan(healModeOrb!.damage * 1.25);

    // Verify exact 6-class rankings across ATK, Move Speed, HP, and Attack Speed!
    const statsOf = (c: 'knight' | 'mage' | 'archer' | 'berserker' | 'priest' | 'assassin') =>
      computePlayerStats(createDefaultSave(10, c));
    // ATK: Mage > Assassin > Archer > Knight > Berserker > Priest
    expect(statsOf('mage').attack).toBeGreaterThan(statsOf('assassin').attack);
    expect(statsOf('assassin').attack).toBeGreaterThan(statsOf('archer').attack);
    expect(statsOf('archer').attack).toBeGreaterThan(statsOf('knight').attack);
    expect(statsOf('knight').attack).toBeGreaterThan(statsOf('berserker').attack);
    expect(statsOf('berserker').attack).toBeGreaterThan(statsOf('priest').attack);
    // SPD: Assassin > Archer > Mage > Knight > Priest > Berserker
    expect(statsOf('assassin').moveSpeed).toBeGreaterThan(statsOf('archer').moveSpeed);
    expect(statsOf('archer').moveSpeed).toBeGreaterThan(statsOf('mage').moveSpeed);
    expect(statsOf('mage').moveSpeed).toBeGreaterThan(statsOf('knight').moveSpeed);
    expect(statsOf('knight').moveSpeed).toBeGreaterThan(statsOf('priest').moveSpeed);
    expect(statsOf('priest').moveSpeed).toBeGreaterThan(statsOf('berserker').moveSpeed);
    // HP: Berserker > Knight > squishy quartet (Priest, Archer, Assassin, Mage)
    expect(statsOf('berserker').maxHp).toBeGreaterThan(statsOf('knight').maxHp);
    expect(statsOf('knight').maxHp).toBeGreaterThan(statsOf('priest').maxHp);
    expect(statsOf('knight').maxHp).toBeGreaterThan(statsOf('archer').maxHp);
    expect(statsOf('knight').maxHp).toBeGreaterThan(statsOf('assassin').maxHp);
    expect(statsOf('knight').maxHp).toBeGreaterThan(statsOf('mage').maxHp);
    // ASPD (smaller cooldown = faster): Archer < Assassin < Knight < Berserker < Priest < Mage
    const cdOf = (c: 'knight' | 'mage' | 'archer' | 'berserker' | 'priest' | 'assassin') => {
      const { engine: eng } = createTestEngine(createDefaultSave(10, c));
      eng.attackCooldown = 0;
      eng.performPrimaryAttack();
      return eng.attackCooldown;
    };
    expect(cdOf('archer')).toBeLessThan(cdOf('assassin'));
    expect(cdOf('assassin')).toBeLessThan(cdOf('knight'));
    expect(cdOf('knight')).toBeLessThan(cdOf('berserker'));
    expect(cdOf('berserker')).toBeLessThan(cdOf('priest'));
    expect(cdOf('priest')).toBeLessThan(cdOf('mage'));

    pEng.togglePriestStance(); // back to heal
    pEng.save.defeatedBosses.push('chicken_king');
    pEng.save.hp = Math.round(pEng.stats.maxHp * 0.4);
    const hpBeforeSkill = pEng.save.hp;
    expect(pEng.priestStance).toBe('heal');
    pEng.performHoldSkill();
    expect(pEng.save.hp).toBeGreaterThan(hpBeforeSkill);
    expect(pEng.holyBarrierTimer).toBeGreaterThan(3);
    expect(pEng.skillBursts.some((b) => b.kind === 'priest_heal')).toBe(true);
    // Toggle Priestess Stance Converter to Smite (Damage Mode) -> unleashes 8-way holy orbs + priest_smite pillars!
    expect(pEng.togglePriestStance()).toBe('smite');
    pEng.stamina = pEng.stats.maxStamina;
    pEng.skillCooldown = 0;
    pEng.projectiles = [];
    pEng.performHoldSkill();
    expect(pEng.projectiles.filter((pr) => pr.kind === 'holy_orb').length).toBe(8);
    expect(pEng.skillBursts.some((b) => b.kind === 'priest_smite')).toBe(true);

    // 3. Shadow Assassin: enhanced melee survivability (+35% dodge i-frames, 6% base lifesteal, post-dodge Shadow Ambush heal!)
    const aSave = createDefaultSave(15, 'assassin');
    const aStats = computePlayerStats(aSave);
    expect(aStats.dodgeIframes).toBeGreaterThan(0.45);
    expect(aStats.lifesteal).toBeGreaterThanOrEqual(0.06);
    const { engine: aEng } = createTestEngine(aSave);
    aEng.triggerJumpOrDodge(1, 0);
    expect(aEng.shadowAmbushTimer).toBeGreaterThan(2);
    aEng.save.hp = Math.round(aEng.stats.maxHp * 0.6);
    const hpBeforeAmbush = aEng.save.hp;
    aEng.attackCooldown = 0;
    aEng.performPrimaryAttack();
    expect(aEng.shadowAmbushTimer).toBe(0);
    expect(aEng.save.hp).toBeGreaterThan(hpBeforeAmbush);

    // 4. Verify ALL 10 legendary crowns/headgear AND Priest endgame scepters have strictly unique bespoke icons!
    const crownIds = [
      'thalassyr_crown',
      'dragon_king_crown',
      'blood_cult_crown',
      'saintess_halo_crown',
      'leg_priest_halo_diadem',
      'leg_knight_soulcrown_helm',
      'leg_mage_astral_diadem',
      'leg_archer_eclipse_hood',
      'leg_assassin_night_mask',
      'leg_berserker_wolfking_helm',
    ];
    const crownIcons = new Set(crownIds.map((id) => getItemIconUrl(ITEM_TEMPLATES[id])));
    expect(crownIcons.size).toBe(crownIds.length);

    const scepterIds = [
      'leg_priest_dawn_scepter',
      'saintess_priest_scepter',
      'blood_cult_priest_scepter',
      'dragon_priest_scepter',
    ];
    const scepterIcons = new Set(scepterIds.map((id) => getItemIconUrl(ITEM_TEMPLATES[id])));
    expect(scepterIcons.size).toBe(scepterIds.length);

    const daggerIds = [
      'starter_iron_daggers',
      'meadow_shadow_daggers',
      'rare_assassin_feather_daggers',
      'epic_assassin_frost_daggers',
      'leg_assassin_abyss_daggers',
      'blood_cult_assassin_daggers',
      'dragon_assassin_daggers',
      'saintess_assassin_daggers',
    ];
    const daggerIcons = new Set(daggerIds.map((id) => getItemIconUrl(ITEM_TEMPLATES[id])));
    expect(daggerIcons.size).toBe(daggerIds.length);

    // 5. Verify ALL S-Rank Swords, Axes, Staves, Bows, Armors & Greaves have unique bespoke icons!
    const sSwordIcons = new Set(
      ['cerberus_soulblade', 'dragon_knight_greatsword', 'saintess_knight_sword', 'blood_cult_knight_sword'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sSwordIcons.size).toBe(4);
    const sAxeIcons = new Set(
      ['goliath_titan_axe', 'dragon_berserker_axe', 'saintess_berserker_axe', 'blood_cult_berserker_axe'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sAxeIcons.size).toBe(4);
    const sStaffIcons = new Set(
      ['leg_mage_hellfire_scepter', 'dragon_mage_staff', 'saintess_mage_staff', 'blood_cult_mage_staff'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sStaffIcons.size).toBe(4);
    const sBowIcons = new Set(
      ['thalassyr_tempest_bow', 'dragon_archer_bow', 'saintess_archer_bow', 'blood_cult_archer_bow'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sBowIcons.size).toBe(4);
    const sArmorIcons = new Set(
      ['dragon_knight_armor', 'saintess_seraph_armor', 'blood_cult_armor', 'goliath_carapace', 'leg_crypt_knight_plate'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sArmorIcons.size).toBe(5);
    const sBeltIcons = new Set(
      ['dragon_scale_greaves', 'saintess_grace_greaves', 'blood_cult_greaves'].map(
        (id) => getItemIconUrl(ITEM_TEMPLATES[id])
      )
    );
    expect(sBeltIcons.size).toBe(3);
  });

  it('enforces class skill cooldowns, caps Berserker AoE lifesteal, and applies buffed Boss HP', () => {
    const save = createDefaultSave(15, 'berserker');
    save.defeatedBosses.push('chicken_king');
    const { engine } = createTestEngine(save);
    // Stage 8-11 all S-Rank + Strict S-Rank Power Hierarchy:
    // Dragon King (#1) > Blood Lord (#2) > Twin Fire/Thunder Drakes (#3) > Necro Knight (#4) > Cerberus (#5) > Nine-Tail Fox (#6) > Sun Pharaoh (#7) > A-Rank Crypt Warden
    expect(getBossGrade('moon_fox')).toBe('S');
    expect(getBossGrade('sun_pharaoh')).toBe('S');
    expect(getBossGrade('cerberus')).toBe('S');
    expect(getBossGrade('blood_lord')).toBe('S');
    expect(getBossGrade('crypt_warden')).toBe('A');
    engine.loadZone('catacomb_crypt');
    const aCryptHp = engine.boss!.maxHp;
    engine.loadZone('pyramid_pharaoh');
    const sPharaohHp = engine.boss!.maxHp;
    engine.loadZone('shrine_fox');
    const sFoxHp = engine.boss!.maxHp;
    engine.loadZone('temple_fire');
    const sCerbHp = engine.boss!.maxHp;
    engine.loadZone('sanctum_necro');
    const sNecroHp = engine.boss!.maxHp;
    engine.loadZone('dragon_sanctum');
    const sTwinDrakesHp = engine.enemies
      .filter((e) => e.kind === 'dragon_fire_guard' || e.kind === 'dragon_thunder_guard')
      .reduce((acc, e) => acc + e.maxHp, 0);
    engine.loadZone('evergaol_blood');
    const sBloodHp = engine.boss!.maxHp;
    engine.loadZone('dragon_throne');
    const sDragonHp = engine.boss!.maxHp;
    expect(sDragonHp).toBeGreaterThan(sBloodHp);
    expect(sBloodHp).toBeGreaterThan(sTwinDrakesHp);
    expect(sTwinDrakesHp).toBeGreaterThan(sNecroHp);
    expect(sNecroHp).toBeGreaterThan(sCerbHp);
    expect(sCerbHp).toBeGreaterThan(sFoxHp);
    expect(sFoxHp).toBeGreaterThan(sPharaohHp);
    expect(sPharaohHp).toBeGreaterThan(aCryptHp * 1.8);
    engine.loadZone('elder_forest');

    // Berserker skill enters 7.0s cooldown and blocks immediate spamming
    engine.stamina = engine.stats.maxStamina;
    engine.performHoldSkill();
    expect(engine.skillCooldown).toBeCloseTo(7.0, 1);
    const burstsAfterFirst = engine.skillBursts.length;
    engine.performHoldSkill();
    expect(engine.skillBursts.length).toBe(burstsAfterFirst);

    // Berserker Earthshatter must NOT spawn free heal orbs and lifesteal obeys 0.45s ICD + single-proc cap
    const hasHealOrbExplosion = engine.vfxQueue.some((v) => v.type === 'explosion' && v.spawnHealOrb);
    expect(hasHealOrbExplosion).toBe(false);
    engine.save.hp = Math.round(engine.stats.maxHp * 0.4);
    const hpBefore = engine.save.hp;
    engine.spawnEnemy('slime', engine.px + 20, engine.py);
    engine.spawnEnemy('slime', engine.px + 25, engine.py);
    engine.damageEnemy(engine.enemies[0], 5000);
    engine.damageEnemy(engine.enemies[1], 5000);
    const healed = engine.save.hp - hpBefore;
    expect(healed).toBeGreaterThan(0);
    expect(healed).toBeLessThanOrEqual(24);

    // Bosses ignore non-crit poise buildup (no easy chain-stagger from normal hits!)
    engine.stats.critChance = 0;
    engine.boss!.poise = 0;
    engine.boss!.stunTimer = 0;
    engine.damageBoss(engine.boss!, 500, 0, true);
    expect(engine.boss!.poise).toBe(0);
    expect(engine.boss!.stunTimer).toBe(0);

    // Camp Safe Sanctuary: wild mobs cannot hurt player inside camp, and player ranged/melee attacks from camp deal strictly 10% damage!
    engine.loadZone('ashwood');
    const camp = engine.zoneDef.safeCamp!;
    engine.px = camp.x + 60;
    engine.py = camp.y;
    expect(engine.isPlayerInCampSafeZone()).toBe(true);
    const campHpBefore = engine.save.hp;
    engine.damagePlayer(200, false);
    expect(engine.save.hp).toBe(campHpBefore);
    engine.stats.critChance = 0;
    const targetMob = engine.spawnEnemy('slime', camp.x + 360, camp.y);
    const campDmg = engine.damageEnemy(targetMob, 100);
    expect(campDmg).toBe(10);
    // Stepping outside camp restores 100% damage
    engine.px = camp.x + 340;
    expect(engine.isPlayerInCampSafeZone()).toBe(false);
    const outsideDmg = engine.damageEnemy(targetMob, 100);
    expect(outsideDmg).toBe(100);

    // S-Rank gear rebalance check: Saintess/Dragon/Blood Cult S-Rank stays disciplined (no 4.5x staffMult or 85% crit one-shotting Bosses!)
    const sMageSave = createDefaultSave(30, 'mage');
    sMageSave.equipped.weapon = createItem('saintess_mage_staff');
    sMageSave.equipped.armor = createItem('saintess_seraph_armor');
    sMageSave.equipped.helmet = createItem('saintess_halo_crown');
    sMageSave.equipped.belt = createItem('saintess_grace_greaves');
    sMageSave.equipped.relic = createItem('saintess_sanctuary_relic');
    const sMageStats = computePlayerStats(sMageSave);
    expect(sMageStats.attack).toBeLessThan(650);
    expect(sMageStats.staffMult).toBeLessThan(1.7);
    expect(sMageStats.critChance).toBeLessThanOrEqual(0.55);
    expect(sMageStats.lifesteal).toBeLessThanOrEqual(0.14);

    // Even a Lv.30 Full S-Rank Dragon Knight still faces genuine danger inside S-Rank Boss stages (takes >= 85 dmg per heavy hit!)
    const sKnightSave = createDefaultSave(30, 'knight');
    sKnightSave.equipped.weapon = createItem('dragon_knight_greatsword');
    sKnightSave.equipped.armor = createItem('dragon_knight_armor');
    sKnightSave.equipped.helmet = createItem('dragon_king_crown');
    sKnightSave.equipped.belt = createItem('dragon_scale_greaves');
    const { engine: sBossEng } = createTestEngine(sKnightSave);
    sBossEng.loadZone('dragon_throne');
    const hpBeforeSBossHit = sBossEng.save.hp;
    sBossEng.damagePlayer(300, false);
    const sBossHitTaken = hpBeforeSBossHit - sBossEng.save.hp;
    expect(sBossHitTaken).toBeGreaterThanOrEqual(85);
    expect(sBossHitTaken).toBeLessThan(sBossEng.stats.maxHp * 0.4);
  });
});
