import { getBossGrade } from '../shared/items';
import type {
  BossEntity,
  BossId,
  DifficultyMode,
  EnemyEntity,
  Projectile,
  PropObject,
  Telegraph,
} from '../shared/types';

export interface BossContext {
  playerX: number;
  playerY: number;
  playerZ: number;
  difficulty: DifficultyMode;
  isCoopRaid?: boolean;
  enemies: EnemyEntity[];
  props: PropObject[];
  projectiles: Projectile[];
  telegraphs: Telegraph[];
  spawnEnemy: (kind: EnemyEntity['kind'], x: number, y: number) => void;
  addSpeech: (x: number, y: number, text: string, duration?: number) => void;
  addShake: (amount: number) => void;
  onEnrage: (boss: BossEntity) => void;
  playSfx: (name: string) => void;
  pullPlayerToward?: (tx: number, ty: number, strength: number) => void;
}

let teleSeq = 1;
function nextTeleId(): string {
  teleSeq += 1;
  return `tl_${teleSeq}`;
}

let projSeq = 1;
function nextBossProjId(): string {
  projSeq += 1;
  return `bp_${projSeq}`;
}

export function createBossEntity(
  id: BossId,
  x: number,
  y: number,
  difficulty: DifficultyMode
): BossEntity {
  const b = buildRawBossEntity(id, x, y, difficulty);
  // Stage 6+ Bosses (level >= 17) have 3 FULL LIVES / 3 PHASES; Mimic Tear Duel & earlier Bosses have 2 Phases!
  b.maxPhases = id === 'mimic_boss' ? 2 : b.level >= 17 ? 3 : 2;
  return b;
}

function buildRawBossEntity(
  id: BossId,
  x: number,
  y: number,
  difficulty: DifficultyMode
): BossEntity {
  // Geometric Tier Scaling from B-Rank upward:
  // C-Rank = baseline; B-Rank = 2x jump (~52.8k); A-Rank = EXACTLY 2x B-Rank (~106.2k); S-Rank = EXACTLY 2x A-Rank (~212.4k)!
  const hpMult = difficulty === 'classic' ? 1.8 : 1.25;
  switch (id) {
    case 'chicken_king':
      return {
        id,
        name: 'Grafted Rooster Lord',
        nameZh: '接羽君王・巨雞王',
        level: 10,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 68,
        hp: Math.round(11000 * hpMult),
        maxHp: Math.round(11000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'flock_shield',
        aiTimer: 1.5,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 12,
        shieldLabel: 'Guard chicks (+50% DEF)',
        shieldLabelZh: '護衛小雞（母雞防禦+50%・會擋招）',
        speech: '想偷雞？門都沒有！',
        speechTimer: 2.5,
        defeated: false,
        deathTimer: 0,
      };

    case 'tree_king':
      return {
        id,
        name: 'Moonlit Elder Tree',
        nameZh: '滿櫻古神・古樹王',
        level: 15,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 105,
        hp: Math.round(17500 * hpMult),
        maxHp: Math.round(17500 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'guardians',
        aiTimer: 1.45,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 6,
        shieldLabel: 'green guardians left',
        shieldLabelZh: '剩餘綠樹守衛',
        spiralAngle: 0,
        speech: '先斬綠樹守衛破盾！小心安全道與旋轉花彈！',
        speechTimer: 4.0,
        defeated: false,
        deathTimer: 0,
      };

    case 'beetle_king':
      return {
        id,
        name: 'General Goliathorn',
        nameZh: '碎地將軍・巨角甲蟲王',
        level: 20,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 76,
        hp: Math.round(32000 * hpMult),
        maxHp: Math.round(32000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI,
        aiState: 'stalk',
        aiTimer: 1.5,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        frontArmorArc: Math.PI * 0.72,
        stunTimer: 0,
        speech: '正面硬甲彈刀！引誘衝撞石柱即可破甲暈眩！',
        speechTimer: 3.5,
        defeated: false,
        deathTimer: 0,
      };

    case 'sea_serpent':
      return {
        id,
        name: 'Thalassyr',
        nameZh: '海龍王 · Thalassyr',
        level: 19,
        x,
        y,
        homeX: 1937,
        homeY: 630,
        vx: 0,
        vy: 0,
        radius: 74,
        hp: Math.round(30000 * hpMult),
        maxHp: Math.round(30000 * hpMult),
        phase: 1,
        enraged: false,
        facing: 0,
        aiState: 'swim',
        aiTimer: 1.5,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        swimAngle: Math.PI,
        tentacles: [],
        speech: '凡人，沉沒喺深淵漩渦入面吧！',
        speechTimer: 3.2,
        defeated: false,
        deathTimer: 0,
      };

    case 'cerberus':
      return {
        id,
        name: 'Cerberus, Beast of the Soulcrown',
        nameZh: '魂冠三首神獸・三頭地獄犬',
        level: 25,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 92,
        hp: Math.round(124000 * hpMult),
        maxHp: Math.round(124000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI,
        aiState: 'prowl',
        aiTimer: 1.4,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        activeHead: 'fire',
        pullActiveTimer: 0,
        speech: '三首輪換：烈焰・雷霆・冥魂吸扯！',
        speechTimer: 3.8,
        defeated: false,
        deathTimer: 0,
      };

    case 'frost_knight':
      return {
        id,
        name: 'Rimeblade Knight Varg',
        nameZh: '霜刃騎士・瓦爾格',
        level: 14,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 56,
        hp: Math.round(14500 * hpMult),
        maxHp: Math.round(14500 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'duel',
        aiTimer: 1.2,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '封印監牢決鬥！接我永霜劍技！',
        speechTimer: 3.2,
        defeated: false,
        deathTimer: 0,
      };

    case 'crypt_warden':
      return {
        id,
        name: 'Black-Iron Crypt Warden',
        nameZh: '黑刃守墓王・冥鐵巨像',
        level: 22,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 74,
        hp: Math.round(56000 * hpMult),
        maxHp: Math.round(56000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI,
        aiState: 'stalk',
        aiTimer: 1.35,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '擅闖英靈地下墓地者，化為骸骨吧！',
        speechTimer: 3.4,
        defeated: false,
        deathTimer: 0,
      };

    case 'blood_lord':
      return {
        id,
        name: 'Moghr, Lord of Blood',
        nameZh: '鮮血君王・莫格爾',
        level: 28,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 78,
        hp: Math.round(155000 * hpMult),
        maxHp: Math.round(155000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.25,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '歡迎來到鮮血王朝……準備迎接 NIHIL 之禮！',
        speechTimer: 3.6,
        defeated: false,
        deathTimer: 0,
      };

    case 'storm_griffin':
      return {
        id,
        name: 'Stormhawk Griffin Lord',
        nameZh: '風暴古堡・雷羽獅鷲王',
        level: 12,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 64,
        hp: Math.round(26000 * hpMult),
        maxHp: Math.round(26000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.35,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '⛈️ 擅闖風暴古堡者，化作雷霆灰燼吧！',
        speechTimer: 3.0,
        defeated: false,
        deathTimer: 0,
      };

    case 'moon_fox':
      return {
        id,
        name: 'Crimson Nine-Tail Moon Fox',
        nameZh: '紅月神社・九尾幻月狐',
        level: 24,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 62,
        hp: Math.round(112000 * hpMult),
        maxHp: Math.round(112000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.3,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '🦊 紅月高懸，迷失喺九尾狐火幻境之中吧！',
        speechTimer: 3.0,
        defeated: false,
        deathTimer: 0,
      };

    case 'sun_pharaoh':
      return {
        id,
        name: 'Eternal Sun Pharaoh',
        nameZh: '黃金金字塔・烈日法老王',
        level: 23,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 76,
        hp: Math.round(102000 * hpMult),
        maxHp: Math.round(102000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.4,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '☀️ 凡人，跪拜喺永恆太陽神嘅烈日光輝之下！',
        speechTimer: 3.0,
        defeated: false,
        deathTimer: 0,
      };

    case 'necro_knight':
      return {
        id,
        name: 'Mist Necromancer Knight Lord',
        nameZh: '💀 迷霧死靈騎士王・莫德雷德',
        level: 28,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 74,
        hp: Math.round(138000 * hpMult),
        maxHp: Math.round(138000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI,
        aiState: 'stalk',
        aiTimer: 1.35,
        attackIndex: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        speech: '💀 迷失喺無盡沙霧之中吧……成為亡靈軍團嘅一員！',
        speechTimer: 3.4,
        defeated: false,
        deathTimer: 0,
      };

    case 'dragon_king':
      return {
        id,
        name: 'Drakon, Sovereign of Ash & Thunder',
        nameZh: '🐉 蒼穹滅世古龍皇・德拉貢',
        level: 30,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 96,
        hp: Math.round(175000 * hpMult),
        maxHp: Math.round(175000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.35,
        attackIndex: -1,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        z: 0,
        airborneTimer: 0,
        airborneMaxDuration: 3.0,
        lightningSpears: [],
        speech: '🐉 吾乃蒼穹滅世古龍皇・德拉貢！接我蒼穹墜擊與雷電矛！',
        speechTimer: 3.8,
        defeated: false,
        deathTimer: 0,
      };

    case 'mimic_boss':
      return {
        id,
        name: 'Mimic Tear · Silver Mirror Self',
        nameZh: '🪞 仿身淚滴・鏡像分身（你自己）',
        level: 20,
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        radius: 38,
        hp: Math.round(108000 * hpMult),
        maxHp: Math.round(108000 * hpMult),
        phase: 1,
        enraged: false,
        facing: Math.PI / 2,
        aiState: 'stalk',
        aiTimer: 1.25,
        attackIndex: -1,
        hitFlash: 0,
        burnTimer: 0,
        burnDps: 0,
        regenPerSec: 0,
        shieldCount: 0,
        mimicClass: 'knight',
        mimicWeapon: 'sword',
        speech: '🪞 銀汞倒影成形……準備好同「你自己」對決未？！',
        speechTimer: 3.5,
        defeated: false,
        deathTimer: 0,
      };
  }
}

export function spawnInitialBossAdds(boss: BossEntity, ctx: BossContext): void {
  if (boss.id === 'chicken_king') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.spawnEnemy('chicken_minion', boss.x + Math.cos(a) * 140, boss.y + Math.sin(a) * 110);
    }
  } else if (boss.id === 'tree_king') {
    const cx = boss.homeX;
    const cy = boss.homeY;
    const spots = [
      { x: cx - 360, y: cy + 80 },
      { x: cx + 360, y: cy + 80 },
      { x: cx - 250, y: cy + 320 },
      { x: cx + 250, y: cy + 320 },
      { x: cx, y: cy + 220 },
      { x: cx, y: cy + 430 },
    ];
    for (const s of spots) {
      ctx.spawnEnemy('green_guardian', s.x, s.y);
    }
  }
}

/**
 * Nine-Tail Fox-tier Personal Orbiting Constructs for ALL Bosses:
 * Every Boss spins its own signature floating weapons/relics around its body (ice swords, gravity boulders,
 * golden crown-feathers, blood stars, scarab sun-discs, sakura petals, abyssal bubbles, emerald soul-lanterns)
 * and fires them sequentially with clear visual rhythm!
 */
function tickBossOrbitals(boss: BossEntity, dtRaw: number, ctx: BossContext, dmgScale: number): void {
  if (!boss.orbitals || boss.orbitals.length === 0) return;
  const cfgMap = {
    feather: { color: '#ffd54f', glow: '#ff6d00', spd: 370, dmg: 26, projKind: 'chicken_feather' as const },
    petal: { color: '#ff80ab', glow: '#ffd54f', spd: 320, dmg: 30, projKind: 'golden_orb' as const },
    boulder: { color: '#ce93d8', glow: '#ffd54f', spd: 350, dmg: 44, projKind: 'golden_orb' as const },
    bubble: { color: '#4dd0e1', glow: '#e0f7fa', spd: 310, dmg: 36, projKind: 'water_bolt' as const },
    ice_sword: { color: '#e1f5fe', glow: '#00e5ff', spd: 390, dmg: 32, projKind: 'water_bolt' as const },
    blood_star: { color: '#ff1744', glow: '#ff8a80', spd: 380, dmg: 46, projKind: 'hell_fireball' as const },
    scarab: { color: '#ffea00', glow: '#ff6d00', spd: 360, dmg: 42, projKind: 'golden_orb' as const },
    skull: { color: '#00e676', glow: '#80d8ff', spd: 365, dmg: 38, projKind: 'water_bolt' as const },
  };
  for (let i = boss.orbitals.length - 1; i >= 0; i--) {
    const ob = boss.orbitals[i];
    ob.angle += dtRaw * 3.1;
    ob.timer -= dtRaw;
    if (ob.timer <= 0) {
      const ox = boss.x + Math.cos(ob.angle) * (boss.radius + 32);
      const oy = boss.y + Math.sin(ob.angle) * (boss.radius + 32);
      const a = Math.atan2(ctx.playerY - oy, ctx.playerX - ox);
      const cfg = cfgMap[ob.kind];
      ctx.projectiles.push({
        id: nextBossProjId(),
        fromPlayer: false,
        x: ox,
        y: oy,
        vx: Math.cos(a) * cfg.spd,
        vy: Math.sin(a) * cfg.spd,
        radius: ob.kind === 'boulder' ? 14 : 11,
        damage: Math.round(cfg.dmg * dmgScale),
        color: cfg.color,
        glowColor: cfg.glow,
        kind: cfg.projKind,
        age: 0,
        maxAge: 2.3,
        pierceLeft: 0,
        hitIds: new Set(),
      });
      ctx.playSfx('cast');
      boss.orbitals.splice(i, 1);
    }
  }
}

function spawnBossOrbitals(
  boss: BossEntity,
  kind: NonNullable<BossEntity['orbitals']>[number]['kind'],
  count: number
): void {
  boss.orbitals = [];
  for (let i = 0; i < count; i++) {
    boss.orbitals.push({
      angle: (i / count) * Math.PI * 2,
      timer: 0.72 + i * 0.34,
      kind,
    });
  }
}

/**
 * BESPOKE 3-MODE PHASE 3 SIGNATURE ENGINE FOR ALL 9 THREE-PHASE BOSSES!
 * Mirrors Necromancer Knight's showpiece 3-Mode template so EVERY Stage 6+ Boss transforms its combat
 * archetype in Mode 3/3 (In-Then-Out Dances, Gravity Pulls, Twin 180° Lasers, Nine-Tail Mandala, Death-Dome 6-Blade Rings, etc.)
 * while ALWAYS preserving clear dodgeable safe gaps for skilled counterattacks!
 */
function emitPhase3DodgeablePattern(boss: BossEntity, ctx: BossContext, toPlayerAngle: number, dmgScale: number): void {
  if ((boss.phase ?? 1) < 3) return;

  if (boss.id === 'moon_fox') {
    // Mode 3【🌺 紅月九尾結界】: 9-Petal Star Mandala with 2 opposite glowing safe lanes + Twin Boomerang Orbs!
    for (let i = 0; i < 9; i++) {
      if (i === 2 || i === 6) continue;
      const a = toPlayerAngle + (i / 9) * Math.PI * 2;
      ctx.telegraphs.push({
        id: nextTeleId(),
        kind: 'circle',
        x: Math.max(250, Math.min(1450, ctx.playerX + Math.cos(a) * 145)),
        y: Math.max(250, Math.min(1350, ctx.playerY + Math.sin(a) * 145)),
        radius: 56,
        elapsed: -(i % 2) * 0.14,
        duration: 0.92,
        damage: Math.round(54 * dmgScale),
        jumpable: false,
        resolved: false,
        color: '#ff80ab',
        label: '🌺 九尾結界',
        sourceId: boss.id,
      });
    }
    boss.speech = '🌺 模式三【紅月九尾結界】：九瓣櫻陣降臨，從雙隙突圍！';
    boss.speechTimer = 1.9;
    return;
  }

  if (boss.id === 'sea_serpent') {
    // Mode 3【🌀 深淵大漩渦】: Abyssal Whirlpool Gravity Pull + In-Then-Out Tsunami Geyser Ring (2 safe lanes!)
    boss.pullActiveTimer = 1.15;
    spawnBossOrbitals(boss, 'bubble', 5);
    ctx.telegraphs.push({
      id: nextTeleId(),
      kind: 'circle',
      x: 1937,
      y: 630,
      radius: 155,
      elapsed: 0,
      duration: 0.96,
      damage: Math.round(62 * dmgScale),
      jumpable: false,
      resolved: false,
      color: '#4dd0e1',
      label: '🌀 漩渦內爆（先外退）',
      sourceId: boss.id,
    });
    for (let i = 0; i < 8; i++) {
      if (i === 1 || i === 5) continue;
      const a = toPlayerAngle + (i / 8) * Math.PI * 2;
      ctx.telegraphs.push({
        id: nextTeleId(),
        kind: 'circle',
        x: Math.max(1540, Math.min(2330, 1937 + Math.cos(a) * 260)),
        y: Math.max(240, Math.min(1020, 630 + Math.sin(a) * 235)),
        radius: 68,
        elapsed: -0.74,
        duration: 0.94,
        damage: Math.round(64 * dmgScale),
        jumpable: false,
        resolved: false,
        color: '#00e5ff',
        label: '🌊 外環海嘯（再內進！）',
        sourceId: boss.id,
      });
    }
    boss.speech = '🌀 模式三【深淵大漩渦】：引力旋渦＋內外雙潮汐！';
    boss.speechTimer = 2.0;
    return;
  }

  if (boss.id === 'beetle_king') {
    // Mode 3【💥 大地崩裂霸主】: Starscourge Gravity Pull + In-Then-Out Meteor Crater Ring + 5 Floating Gravity Boulders!
    boss.pullActiveTimer = 1.1;
    spawnBossOrbitals(boss, 'boulder', 5);
    ctx.telegraphs.push({
      id: nextTeleId(),
      kind: 'circle',
      x: boss.x,
      y: boss.y,
      radius: 170,
      elapsed: 0,
      duration: 0.96,
      damage: Math.round(68 * dmgScale),
      jumpable: false,
      resolved: false,
      color: '#ce93d8',
      label: '☄️ 碎星重力內爆',
      sourceId: boss.id,
    });
    for (let i = 0; i < 8; i++) {
      if (i === 0 || i === 4) continue;
      const a = toPlayerAngle + (i / 8) * Math.PI * 2;
      ctx.telegraphs.push({
        id: nextTeleId(),
        kind: 'circle',
        x: Math.max(2190, Math.min(3280, boss.x + Math.cos(a) * 285)),
        y: Math.max(190, Math.min(1310, boss.y + Math.sin(a) * 285)),
        radius: 72,
        elapsed: -0.72,
        duration: 0.94,
        damage: Math.round(66 * dmgScale),
        jumpable: false,
        resolved: false,
        color: '#ffab40',
        label: '💥 隕石外環',
        sourceId: boss.id,
      });
    }
    boss.speech = '💥 模式三【大地崩裂霸主】：碎星引力拉扯＋內外隕石環！';
    boss.speechTimer = 2.0;
    return;
  }

  if (boss.id === 'crypt_warden') {
    // Mode 3【💀 命定之死領域】: Blade-Storm Sphere + 6-Blade Execution Ring (2 escape corridors) + 4-Way Death Cross!
    boss.deathDome = { x: boss.x, y: boss.y, radius: 165, ttl: 2.8, tickTimer: 0.25 };
    for (let i = 0; i < 8; i++) {
      if (i === 2 || i === 6) continue;
      const a = toPlayerAngle + (i / 8) * Math.PI * 2;
      ctx.telegraphs.push({
        id: nextTeleId(),
        kind: 'circle',
        x: Math.max(1990, Math.min(2850, ctx.playerX + Math.cos(a) * 145)),
        y: Math.max(250, Math.min(1250, ctx.playerY + Math.sin(a) * 145)),
        radius: 58,
        elapsed: -0.2,
        duration: 0.92,
        damage: Math.round(64 * dmgScale),
        jumpable: false,
        resolved: false,
        color: '#ff1744',
        label: '💀 命定處決陣',
        sourceId: boss.id,
      });
    }
    boss.speech = '💀 模式三【命定之死領域】：萬刃劍獄＋雙隙黑刃處決！';
    boss.speechTimer = 2.0;
    return;
  }

  if (boss.id === 'sun_pharaoh') {
    // Mode 3【👑 永恆太陽神降臨】: Upgrades Solar Beam to TWIN 180° Opposite Sweeping Lasers + 5 Golden Scarabs!
    spawnBossOrbitals(boss, 'scarab', 5);
    boss.solarBeam = {
      angle: toPlayerAngle - 0.85,
      speed: 1.05,
      ttl: 3.8,
      length: 720,
      tickTimer: 0.25,
      twin: true,
    };
    boss.speech = '👑 模式三【永恆太陽神降臨】：雙極 180° 日晷雷射＋五聖甲金盤！';
    boss.speechTimer = 2.0;
    return;
  }

  if (boss.id === 'blood_lord') {
    // Mode 3【🦇 鮮血王朝真祖】: Blood Vortex Gravity Pull + Ring of Bubbling Blood Pools (2 safe corridors) + 5 Blood Stars!
    boss.pullActiveTimer = 1.05;
    spawnBossOrbitals(boss, 'blood_star', 5);
    if (!boss.bloodPools) boss.bloodPools = [];
    for (let i = 0; i < 8; i++) {
      if (i === 1 || i === 5) continue;
      const a = toPlayerAngle + (i / 8) * Math.PI * 2;
      const px = Math.max(260, Math.min(1540, ctx.playerX + Math.cos(a) * 155));
      const py = Math.max(260, Math.min(1540, ctx.playerY + Math.sin(a) * 155));
      ctx.telegraphs.push({
        id: nextTeleId(),
        kind: 'circle',
        x: px,
        y: py,
        radius: 60,
        elapsed: -0.22,
        duration: 0.94,
        damage: Math.round(62 * dmgScale),
        jumpable: false,
        resolved: false,
        color: '#ff1744',
        label: '🩸 血海真祖陣',
        sourceId: boss.id,
      });
      boss.bloodPools.push({ x: px, y: py, radius: 66, ttl: 5.5, tickTimer: 0.45 });
    }
    while (boss.bloodPools.length > 8) boss.bloodPools.shift();
    boss.speech = '🦇 模式三【鮮血王朝真祖】：鮮血漩渦拉扯＋雙道血海結界！';
    boss.speechTimer = 2.0;
    return;
  }

  // Cerberus (模式三【👑 三首合鳴】) & Dragon King (模式三【👑 滅世六翼龍神】): In-Then-Out Crown/Dragon Ring with 2 wide safe corridors!
  const col = boss.id === 'dragon_king' ? '#40c4ff' : '#e040fb';
  const ringSlots = 8;
  const safeGapA = Math.floor(Math.abs(boss.attackIndex * 3 + 1)) % ringSlots;
  const safeGapB = (safeGapA + 4) % ringSlots;
  for (let i = 0; i < ringSlots; i++) {
    if (i === safeGapA || i === safeGapB) continue;
    const a = toPlayerAngle + (i / ringSlots) * Math.PI * 2;
    ctx.telegraphs.push({
      id: nextTeleId(),
      kind: 'circle',
      x: ctx.playerX + Math.cos(a) * 145,
      y: ctx.playerY + Math.sin(a) * 145,
      radius: 56,
      elapsed: -0.22,
      duration: 0.92,
      damage: Math.round(58 * dmgScale),
      jumpable: false,
      resolved: false,
      color: col,
      label: boss.id === 'dragon_king' ? '👑 滅世炎雷陣' : '👑 三首魂冠陣',
      sourceId: boss.id,
    });
  }
}

export function updateBossAI(boss: BossEntity, dtRaw: number, ctx: BossContext): void {
  if (boss.defeated) {
    boss.deathTimer += dtRaw;
    return;
  }

  // FAIR PHASE-GRADUATED DIFFICULTY CURVE:
  // - Boss walk speed gently steps up by Phase (Phase 1 < Phase 2 < Phase 3) via raw dt (NEVER glued to the player!).
  // - True challenge comes from dense, varied skill patterns that ALWAYS leave dodgeable safe gaps for counterattacks!
  const curPhase = boss.phase ?? (boss.enraged ? 2 : 1);
  const skillTempo = curPhase >= 3 ? 1.46 : curPhase === 2 ? 1.24 : 0.85;
  const dt = ctx.difficulty === 'classic' ? dtRaw * skillTempo : dtRaw * (curPhase >= 3 ? 1.15 : curPhase === 2 ? 1.0 : 0.72);
  const moveScale = curPhase >= 3 ? 1.18 : curPhase === 2 ? 1.0 : 0.78;
  const moveDt = dtRaw * moveScale;
  if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dtRaw);
  if (boss.speechTimer > 0) boss.speechTimer = Math.max(0, boss.speechTimer - dtRaw);
  if (boss.pullActiveTimer && boss.pullActiveTimer > 0) {
    boss.pullActiveTimer = Math.max(0, boss.pullActiveTimer - dtRaw);
    ctx.pullPlayerToward?.(boss.x, boss.y, curPhase >= 3 ? 230 : boss.enraged ? 200 : 155);
  }
  if (boss.stunTimer && boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dtRaw);
    return;
  }

  // Burn DoT
  if (boss.burnTimer > 0) {
    boss.burnTimer -= dt;
    boss.hp = Math.max(1, boss.hp - boss.burnDps * dt);
  }

  // Health regen (The Big Cock regenerates while flock is alive or slowly!)
  if (boss.regenPerSec > 0 && boss.hp < boss.maxHp) {
    const mult = boss.shieldCount > 0 ? 1.5 : 0.4;
    boss.hp = Math.min(boss.maxHp, boss.hp + boss.regenPerSec * mult * dt);
  }

  // Update shield count from live minions
  if (boss.id === 'chicken_king') {
    boss.shieldCount = ctx.enemies.filter((e) => e.kind === 'chicken_minion').length;
  } else if (boss.id === 'tree_king') {
    boss.shieldCount = ctx.enemies.filter((e) => e.kind === 'green_guardian').length;
  }

  const dx = ctx.playerX - boss.x;
  const dy = ctx.playerY - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  const toPlayerAngle = Math.atan2(dy, dx);
  const grade = getBossGrade(boss.id);
  // Strict S-Rank Boss Strength Hierarchy:
  // #1 Ancient Dragon King (2.20x) > #2 Blood Lord (2.08x) > #3 Twin Fire/Thunder Drakes > #4 Necro Knight (1.96x)
  // > #5 Cerberus (1.88x) > #6 Nine-Tail Fox (1.80x) > #7 Sun Pharaoh (1.74x)!
  const sRankDmgMap: Partial<Record<BossId, number>> = {
    dragon_king: 2.2,
    blood_lord: 2.08,
    necro_knight: 1.96,
    cerberus: 1.88,
    mimic_boss: 1.82,
    moon_fox: 1.8,
    sun_pharaoh: 1.74,
  };
  const gradeDmgMult =
    grade === 'S' ? (sRankDmgMap[boss.id] ?? 1.85) : grade === 'A' ? 1.48 : grade === 'B' ? 1.24 : 1.0;
  const dmgScale =
    (ctx.difficulty === 'classic' ? 1.65 : 0.72) *
    gradeDmgMult *
    (curPhase >= 3 ? 1.52 : boss.enraged ? 1.32 : 1.0);

  // Tick every Boss's Nine-Tail Fox-tier Personal Orbiting Constructs!
  tickBossOrbitals(boss, dtRaw, ctx, dmgScale);

  // ==================== 1. THE BIG COCK / MOTHER HEN (PHASE 1 CALM -> PHASE 2 FAIR FURY!) ====================
  if (boss.id === 'chicken_king') {
    boss.facing = toPlayerAngle;
    // Graduated fair movement: Phase 1 ~70 px/s -> Phase 2 ~112 px/s (always slower than player 225 px/s!)
    const speed = boss.enraged ? 112 : 90;
    const standoff = boss.enraged ? 175 : 265;
    if (dist > standoff) {
      boss.x += (dx / dist) * speed * moveDt;
      boss.y += (dy / dist) * speed * moveDt;
    } else if (dist < 140 && !boss.enraged) {
      boss.x -= (dx / dist) * (speed * 0.45) * moveDt;
      boss.y -= (dy / dist) * (speed * 0.45) * moveDt;
    }
    boss.x = Math.max(540, Math.min(1660, boss.x));
    boss.y = Math.max(240, Math.min(1140, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (boss.attackIndex === 0) {
        // Phase 1: clean 6-feather fan + 3 Orbiting Golden Crown-Feathers; Phase 2: ferocious 11-feather aimed fan + 14-feather Nova Ring!
        spawnBossOrbitals(boss, 'feather', boss.enraged ? 4 : 3);
        const count = boss.enraged ? 11 : 6;
        const spread = boss.enraged ? 1.38 : 1.05;
        for (let i = 0; i < count; i++) {
          const a = toPlayerAngle - spread / 2 + (spread * i) / (count - 1);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 52,
            y: boss.y + Math.sin(a) * 52,
            vx: Math.cos(a) * (boss.enraged ? 495 : 330),
            vy: Math.sin(a) * (boss.enraged ? 495 : 330),
            radius: boss.enraged ? 11 : 10,
            damage: Math.round((boss.enraged ? 48 : 34) * dmgScale),
            color: boss.enraged ? '#ffab40' : '#fff8e7',
            glowColor: boss.enraged ? '#ff1744' : '#ffe082',
            kind: 'chicken_feather',
            age: 0,
            maxAge: 2.8,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        if (boss.enraged) {
          const nova = 14;
          for (let j = 0; j < nova; j++) {
            const na = (j / nova) * Math.PI * 2 + toPlayerAngle * 0.3;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x + Math.cos(na) * 44,
              y: boss.y + Math.sin(na) * 44,
              vx: Math.cos(na) * 335,
              vy: Math.sin(na) * 335,
              radius: 10,
              damage: Math.round(42 * dmgScale),
              color: '#ff5252',
              glowColor: '#ffea00',
              kind: 'chicken_feather',
              age: 0,
              maxAge: 2.9,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
          boss.speech = '🔥 狂暴金羽風暴・全向爆射！';
          boss.speechTimer = 1.7;
        }
        ctx.playSfx('chicken');
        boss.aiTimer = boss.enraged ? 1.15 : 1.9;
      } else if (boss.attackIndex === 1) {
        // Phase 1: Single Golden Shockwave Ring; Phase 2: TWIN STAGGERED JUMPABLE SHOCKWAVE RINGS (1-2 rhythm!)
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 50,
          innerRadius: 30,
          maxRadius: boss.enraged ? 620 : 560,
          elapsed: 0,
          duration: boss.enraged ? 1.18 : 1.78,
          damage: Math.round((boss.enraged ? 68 : 48) * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ffd54f',
          label: 'JUMP!',
          sourceId: boss.id,
        });
        if (boss.enraged) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 50,
            innerRadius: 30,
            maxRadius: 640,
            elapsed: -0.52, // Second wave fires 0.52s after first — forces double jump!
            duration: 1.15,
            damage: Math.round(74 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#ff1744',
            label: '🔥 連環跳！',
            sourceId: boss.id,
          });
        }
        boss.speech = boss.enraged ? '🔥 雙重狂暴金光波！連跳兩次閃避！' : '護衛小雞，擋住！';
        boss.speechTimer = 1.9;
        ctx.playSfx('shockwave');
        ctx.addShake(boss.enraged ? 12 : 9);
        boss.aiTimer = boss.enraged ? 1.45 : 2.1;
      } else if (boss.attackIndex === 2) {
        // Phase 1: 3 Egg-Bombs; Phase 2: 7 Sky-Fall Golden Egg Rain + Guard Chick Reinforcement!
        const bombs = boss.enraged ? 7 : 3;
        for (let i = 0; i < bombs; i++) {
          const ang = (i / Math.max(1, bombs - 1)) * Math.PI * 2;
          const ox =
            i === 0
              ? ctx.playerX
              : boss.enraged
                ? ctx.playerX + Math.cos(ang) * (135 + (i % 2) * 75)
                : ctx.playerX + (Math.random() - 0.5) * 240;
          const oy =
            i === 0
              ? ctx.playerY
              : boss.enraged
                ? ctx.playerY + Math.sin(ang) * (135 + (i % 2) * 75)
                : ctx.playerY + (Math.random() - 0.5) * 240;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(520, Math.min(1680, ox)),
            y: Math.max(220, Math.min(1160, oy)),
            radius: boss.enraged ? 78 : 72,
            elapsed: boss.enraged ? -(i * 0.08) : 0,
            duration: boss.enraged ? 0.8 : 1.15,
            damage: Math.round((boss.enraged ? 60 : 42) * dmgScale),
            jumpable: false,
            resolved: false,
            color: boss.enraged ? '#ff1744' : '#ff5722',
            sourceId: boss.id,
          });
        }
        if (boss.enraged && ctx.enemies.filter((e) => e.kind === 'chicken_minion').length < 6) {
          ctx.spawnEnemy('chicken_minion', boss.x + 95, boss.y + 40);
          ctx.spawnEnemy('chicken_minion', boss.x - 95, boss.y + 40);
          boss.speech = '🔥 天降爆蛋雨！狂暴護衛雞出擊！';
          boss.speechTimer = 1.8;
        }
        boss.aiTimer = boss.enraged ? 1.3 : 2.0;
      } else {
        // Phase 2 EXCLUSIVE: Sky-Plunge Berserk Dive-Slam + 8-Way Impact Feather Burst!
        const tx = Math.max(540, Math.min(1660, ctx.playerX));
        const ty = Math.max(240, Math.min(1140, ctx.playerY));
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: tx,
          y: ty,
          radius: 108,
          elapsed: 0,
          duration: 0.68,
          damage: Math.round(78 * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ff1744',
          label: '🔥 狂暴俯衝！',
          sourceId: boss.id,
        });
        boss.x += (tx - boss.x) * 0.56;
        boss.y += (ty - boss.y) * 0.56;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + toPlayerAngle;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 410,
            vy: Math.sin(a) * 410,
            radius: 11,
            damage: Math.round(46 * dmgScale),
            color: '#ffea00',
            glowColor: '#ff1744',
            kind: 'chicken_feather',
            age: 0,
            maxAge: 2.4,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🔥 狂暴俯衝重砸！閃開！';
        boss.speechTimer = 1.7;
        ctx.playSfx('boss_slam');
        ctx.addShake(13);
        boss.aiTimer = 1.15;
      }
    }
    return;
  }

  // ==================== 2. GRANDFATHER GNARL (PHASE 2: COUNTER-ROTATING TWIN SPIRAL + ALTERNATING FISTS + SAKURA WRATH RING!) ====================
  if (boss.id === 'tree_king') {
    boss.facing = Math.PI / 2;
    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (boss.attackIndex === 0) {
        // Summon Orbiting Glowing Sakura Spirit Petals around Grandfather Gnarl's canopy!
        spawnBossOrbitals(boss, 'petal', boss.enraged ? 5 : 3);
        // Phase 1: 4 fists one side; Phase 2: 6 rapid alternating safe-lane fists covering wide sweep!
        const leftSweep = Math.floor(boss.spiralAngle ?? 0) % 2 === 0;
        const laneStart = leftSweep ? 520 : 1140;
        const count = boss.enraged ? 6 : 4;
        for (let i = 0; i < count; i++) {
          const fx = Math.max(460, Math.min(1940, laneStart + i * 150));
          const fy = Math.max(430, Math.min(1260, ctx.playerY + (i % 2 === 0 ? -55 : 55)));
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'fist',
            x: fx,
            y: fy,
            radius: boss.enraged ? 90 : 84,
            elapsed: boss.enraged ? -(i * 0.1) : 0,
            duration: (boss.enraged ? 0.86 : 1.32) + i * 0.1,
            damage: Math.round((boss.enraged ? 62 : 42) * dmgScale),
            jumpable: false,
            resolved: false,
            color: boss.enraged ? '#ff1744' : '#ef5350',
            label: 'v v v',
            sourceId: boss.id,
          });
        }
        boss.speech = boss.enraged
          ? '🔥 狂暴巨藤六連砸！快速穿過安全道！'
          : leftSweep
            ? '巨藤重拳掃蕩左側！往右避開！'
            : '巨藤重拳掃蕩右側！往左避開！';
        boss.speechTimer = 2.0;
        ctx.playSfx('boss_slam');
        boss.aiTimer = boss.enraged ? 1.4 : 2.35;
      } else if (boss.attackIndex === 1) {
        // Phase 1: 7-arm golden spiral; Phase 2: COUNTER-ROTATING TWIN SOLAR-CRIMSON BULLET-HELL SPIRALS!
        const arms = boss.enraged ? 10 : 7;
        boss.spiralAngle = (boss.spiralAngle ?? 0) + (boss.enraged ? 0.58 : 0.45);
        const baseA = boss.spiralAngle;
        const rings = boss.enraged ? 2 : 1;
        for (let r = 0; r < rings; r++) {
          const spd = (boss.enraged ? 325 : 225) - r * 55;
          const dir = r === 0 ? 1 : -1;
          for (let i = 0; i < arms; i++) {
            const a = baseA * dir + r * 0.28 + (i / arms) * Math.PI * 2;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x + Math.cos(a) * 85,
              y: boss.y + 40 + Math.sin(a) * 55,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              radius: boss.enraged ? 14 : 13,
              damage: Math.round((boss.enraged ? 46 : 32) * dmgScale),
              color: r === 1 ? '#ff4081' : '#ffd54f',
              glowColor: r === 1 ? '#ff1744' : '#ffab00',
              kind: 'golden_orb',
              age: 0,
              maxAge: 4.2,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        }
        boss.speech = boss.enraged ? '🔥 陰陽雙重血櫻螺旋彈幕！穿縫閃避！' : '櫻花日光螺旋彈幕！穿縫閃避！';
        boss.speechTimer = 1.9;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.45 : 2.45;
      } else if (boss.attackIndex === 2) {
        // Phase 1: 6-root cage; Phase 2: 7-root Crimson Cage + 3 Tracking Sap Meteors + Guardian Heal!
        const nodes = boss.enraged ? 7 : 6;
        const gapIdx = Math.floor(Math.random() * nodes);
        for (let i = 0; i < nodes; i++) {
          if (i === gapIdx) continue;
          const a = (i / nodes) * Math.PI * 2;
          const rx = Math.max(460, Math.min(1940, ctx.playerX + Math.cos(a) * 124));
          const ry = Math.max(420, Math.min(1260, ctx.playerY + Math.sin(a) * 124));
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: rx,
            y: ry,
            radius: boss.enraged ? 66 : 62,
            elapsed: 0,
            duration: boss.enraged ? 0.92 : 1.38,
            damage: Math.round((boss.enraged ? 56 : 38) * dmgScale),
            jumpable: true,
            resolved: false,
            color: boss.enraged ? '#e91e63' : '#66bb6a',
            label: 'ROOTS!',
            sourceId: boss.id,
          });
        }
        if (boss.enraged) {
          for (let m = 0; m < 3; m++) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'circle',
              x: Math.max(460, Math.min(1940, ctx.playerX + (m - 1) * 155)),
              y: Math.max(420, Math.min(1260, ctx.playerY + (m % 2 === 0 ? -90 : 90))),
              radius: 74,
              elapsed: -(0.35 + m * 0.18),
              duration: 0.82,
              damage: Math.round(62 * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#ff1744',
              label: 'SAP!',
              sourceId: boss.id,
            });
          }
        }
        if (boss.enraged && boss.shieldCount > 0 && boss.hp < boss.maxHp) {
          const heal = Math.round(boss.maxHp * 0.05);
          boss.hp = Math.min(boss.maxHp, boss.hp + heal);
          boss.speech = '🔥 血櫻守衛回血＋荊棘隕石！先清守衛！';
          boss.speechTimer = 2.2;
        } else {
          boss.speech = boss.enraged ? '🔥 血荊牢籠＋追蹤樹汁隕石！' : '荊棘樹根牢籠！找缺口逃出！';
          boss.speechTimer = 1.9;
        }
        ctx.playSfx('shockwave');
        boss.aiTimer = boss.enraged ? 1.45 : 2.3;
      } else {
        // Phase 2 EXCLUSIVE: Wrath of the Ancient Grove — Massive Jumpable Crimson Sakura Shockwave + 12 Petal Volley!
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y + 40,
          radius: 70,
          innerRadius: 36,
          maxRadius: 680,
          elapsed: 0,
          duration: 1.28,
          damage: Math.round(74 * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ff4081',
          label: '🔥 櫻濤跳躍！',
          sourceId: boss.id,
        });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + (boss.spiralAngle ?? 0);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 80,
            y: boss.y + 40 + Math.sin(a) * 55,
            vx: Math.cos(a) * 380,
            vy: Math.sin(a) * 380,
            radius: 12,
            damage: Math.round(48 * dmgScale),
            color: '#f48fb1',
            glowColor: '#ff1744',
            kind: 'golden_orb',
            age: 0,
            maxAge: 3.4,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🔥 滿櫻古神怒濤！跳過血櫻震波！';
        boss.speechTimer = 2.0;
        ctx.playSfx('shockwave');
        ctx.addShake(12);
        boss.aiTimer = 1.45;
      }
    }
    return;
  }

  // ==================== 3. GOLIATHORN (PHASE 2: DOUBLE-CHAIN BULL CHARGE + 3-WAY TRIDENT FISSURE + TWIN QUAKE RING!) ====================
  if (boss.id === 'beetle_king') {
    const angleDiff = Math.atan2(Math.sin(toPlayerAngle - boss.facing), Math.cos(toPlayerAngle - boss.facing));
    const turnSpeed =
      boss.aiState === 'charge'
        ? 0.14
        : boss.aiState === 'windup_charge'
          ? 0.55
          : boss.enraged
            ? 1.75
            : 1.0;
    boss.facing += Math.max(-turnSpeed * dt, Math.min(turnSpeed * dt, angleDiff));

    if (boss.aiState === 'windup_charge') {
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        boss.aiState = 'charge';
        boss.aiTimer = boss.enraged ? 0.92 : 1.05;
        boss.speech = boss.enraged ? '🔥 碎星狂牛衝鋒！' : '💥 巨角衝鋒！';
        boss.speechTimer = 1.2;
        ctx.playSfx('shockwave');
      }
    } else if (boss.aiState === 'charge') {
      const spd = curPhase >= 3 ? 520 : boss.enraged ? 470 : 380;
      boss.x += Math.cos(boss.facing) * spd * dtRaw;
      boss.y += Math.sin(boss.facing) * spd * dtRaw;
      boss.aiTimer -= dtRaw;

      // Check collision with any Sandstone Pillar in Goliathorn's arena -> MASSIVE 3.5s ARMOR-CRACK STUN!
      const hitPillar = ctx.props.some(
        (pr) =>
          pr.kind === 'pillar_earth' &&
          Math.hypot(pr.x - boss.x, pr.y - boss.y) < boss.radius + pr.radius + 8
      );
      const hitWall = boss.x <= 2195 || boss.x >= 3285 || boss.y <= 185 || boss.y >= 1315;
      if (hitPillar || hitWall) {
        boss.stunTimer = 3.5;
        boss.chargeChainLeft = 0;
        boss.aiState = 'recover';
        boss.aiTimer = 0.7;
        boss.speech = '💫 撞柱破甲暈眩！快趁機輸出 2 倍傷害！';
        boss.speechTimer = 3.5;
        ctx.addShake(16);
        ctx.playSfx('boss_slam');
      } else if (boss.aiTimer <= 0) {
        // Phase 2 EXCLUSIVE: Double-Chain Bull Charge — immediately pivots for a 2nd charge unless stunned!
        if (boss.enraged && (boss.chargeChainLeft ?? 0) > 0) {
          boss.chargeChainLeft = (boss.chargeChainLeft ?? 1) - 1;
          boss.aiState = 'windup_charge';
          boss.aiTimer = 0.44;
          boss.facing = toPlayerAngle;
          boss.speech = '🔥 二段連環衝鋒！快引去撞石柱！';
          boss.speechTimer = 1.5;
          ctx.playSfx('fire_roar');
          ctx.addShake(10);
        } else {
          boss.aiState = 'recover';
          boss.aiTimer = boss.enraged ? 1.05 : 1.75;
          ctx.addShake(9);
          ctx.playSfx('boss_slam');
        }
      }
    } else {
      if (dist > 220 && boss.aiState !== 'recover') {
        const moveSpd = 104;
        boss.x += Math.cos(boss.facing) * moveSpd * moveDt;
        boss.y += Math.sin(boss.facing) * moveSpd * moveDt;
      }
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        boss.attackIndex = (boss.attackIndex + 1) % 3;
        if (curPhase >= 3 && boss.attackIndex === 1) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
        if (boss.attackIndex === 0) {
          // Summon Radahn-style Floating Purple-Gold Gravity Boulders hovering around Goliathorn!
          spawnBossOrbitals(boss, 'boulder', curPhase >= 3 ? 5 : boss.enraged ? 4 : 3);
          // Phase 1: Single line fissure; Phase 2: 3-WAY TRIDENT SEISMIC FISSURE ERUPTION!
          const lanes = boss.enraged ? [-0.36, 0, 0.36] : [0];
          const steps = boss.enraged ? 5 : 4;
          for (const laneOff of lanes) {
            const laneA = toPlayerAngle + laneOff;
            for (let i = 0; i < steps; i++) {
              const dStep = 115 + i * 105;
              const fx = Math.max(2190, Math.min(3280, boss.x + Math.cos(laneA) * dStep));
              const fy = Math.max(180, Math.min(1320, boss.y + Math.sin(laneA) * dStep));
              ctx.telegraphs.push({
                id: nextTeleId(),
                kind: 'oval',
                x: fx,
                y: fy,
                radius: boss.enraged ? 72 : 68,
                radiusY: 52,
                elapsed: -(i * 0.12),
                duration: boss.enraged ? 0.68 : 0.92,
                damage: Math.round((boss.enraged ? 64 : 44) * dmgScale),
                jumpable: false,
                resolved: false,
                color: boss.enraged ? '#ff1744' : '#ff7043',
                sourceId: boss.id,
              });
            }
          }
          boss.speech = boss.enraged ? '🔥 三叉大地震裂！走夾縫躲避！' : '直線地裂震波！橫向走位躲開！';
          boss.speechTimer = 1.9;
          ctx.playSfx('boss_slam');
          boss.aiState = 'stalk';
          boss.aiTimer = boss.enraged ? 1.45 : 2.3;
        } else if (boss.attackIndex === 1) {
          // Phase 1: Single Bull Charge; Phase 2: DOUBLE-CHAIN BULL CHARGE (chargeChainLeft = 1 extra chain!)
          boss.aiState = 'windup_charge';
          boss.aiTimer = boss.enraged ? 0.48 : 0.68;
          boss.chargeChainLeft = boss.enraged ? 1 : 0;
          boss.facing = toPlayerAngle;
          boss.speech = boss.enraged
            ? '🔥 連環二段角撞！引誘撞柱破甲！'
            : '⚠ 蓄力角撞！引誘撞向石柱可暈眩破防！';
          boss.speechTimer = 1.8;
          for (let k = 1; k <= 3; k++) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'oval',
              x: Math.max(2190, Math.min(3280, boss.x + Math.cos(boss.facing) * (k * 120))),
              y: Math.max(180, Math.min(1320, boss.y + Math.sin(boss.facing) * (k * 120))),
              radius: 46,
              radiusY: 38,
              elapsed: 0,
              duration: boss.aiTimer,
              damage: Math.round(34 * dmgScale),
              jumpable: true,
              resolved: false,
              color: '#ffab00',
              sourceId: boss.id,
            });
          }
          ctx.playSfx('shockwave');
        } else {
          // Phase 1: Single Seismic Ring; Phase 2: TWIN SEISMIC SHOCKWAVES + 10 FLYING SANDSTONE SHARDS!
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 60,
            innerRadius: 36,
            maxRadius: boss.enraged ? 540 : 460,
            elapsed: 0,
            duration: boss.enraged ? 1.2 : 1.75,
            damage: Math.round((boss.enraged ? 62 : 42) * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#ffb74d',
            label: 'JUMP!',
            sourceId: boss.id,
          });
          if (boss.enraged) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'ring',
              x: boss.x,
              y: boss.y,
              radius: 60,
              innerRadius: 36,
              maxRadius: 560,
              elapsed: -0.5,
              duration: 1.18,
              damage: Math.round(68 * dmgScale),
              jumpable: true,
              resolved: false,
              color: '#ff3d00',
              label: '🔥 連環震波！',
              sourceId: boss.id,
            });
            for (let s = 0; s < 10; s++) {
              const sa = (s / 10) * Math.PI * 2 + boss.facing;
              ctx.projectiles.push({
                id: nextBossProjId(),
                fromPlayer: false,
                x: boss.x + Math.cos(sa) * 56,
                y: boss.y + Math.sin(sa) * 56,
                vx: Math.cos(sa) * 380,
                vy: Math.sin(sa) * 380,
                radius: 12,
                damage: Math.round(46 * dmgScale),
                color: '#ffab40',
                glowColor: '#ff3d00',
                kind: 'golden_orb',
                age: 0,
                maxAge: 2.8,
                pierceLeft: 0,
                hitIds: new Set(),
              });
            }
            boss.speech = '🔥 雙重碎地震波＋碎岩飛散！';
            boss.speechTimer = 1.9;
          }
          boss.aiState = 'stalk';
          boss.aiTimer = boss.enraged ? 1.45 : 2.35;
        }
      }
    }
    boss.x = Math.max(2170, Math.min(3300, boss.x));
    boss.y = Math.max(170, Math.min(1330, boss.y));
    return;
  }

  // ==================== 4. THALASSYR (WATER TEMPLE SEA SERPENT — BALANCED MELEE-REACHABLE ORBIT!) ====================
  if (boss.id === 'sea_serpent') {
    // Swims tightly along the walkable turquoise-gold spiral rim so BOTH Melee (Knight/Berserker) AND Ranged can engage fairly!
    const centerX = 1937;
    const centerY = 630;
    const orbitRx = 275;
    const orbitRy = 235;
    const swimSpeed = boss.enraged ? 0.95 : 0.36;
    boss.swimAngle = (boss.swimAngle ?? Math.PI) + swimSpeed * dt;
    boss.x = centerX + Math.cos(boss.swimAngle) * orbitRx;
    boss.y = centerY + Math.sin(boss.swimAngle) * orbitRy;
    boss.facing = Math.atan2(centerY - boss.y, centerX - boss.x);

    // Update animated water tentacles
    if (boss.tentacles) {
      for (const t of boss.tentacles) {
        if (!t.active) continue;
        t.progress += dt * (boss.enraged ? 1.35 : 1.0);
        if (t.progress >= 1.2) t.active = false;
      }
      boss.tentacles = boss.tentacles.filter((t) => t.active);
    }

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackIndex = (boss.attackIndex + 1) % 3;
      if (curPhase >= 3 && boss.attackIndex === 2) {
        emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      } else if (curPhase === 2 && boss.attackIndex === 1) {
        // Mode 2【🫧 泡泡牢籠潮汐】: Summons 5 Orbiting Bioluminescent Bubbles!
        spawnBossOrbitals(boss, 'bubble', 5);
      }
      if (boss.attackIndex === 0) {
        // Water Tentacle Strikes onto the spiral arena!
        const strikes = boss.enraged ? 4 : 2;
        for (let i = 0; i < strikes; i++) {
          const tx = Math.max(1540, Math.min(2330, ctx.playerX + (i === 0 ? 0 : (Math.random() - 0.5) * 240)));
          const ty = Math.max(220, Math.min(1020, ctx.playerY + (i === 0 ? 0 : (Math.random() - 0.5) * 240)));
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: tx,
            y: ty,
            radius: 74,
            elapsed: 0,
            duration: boss.enraged ? 0.85 : 1.08,
            damage: Math.round(68 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#26c6da',
            label: 'TENTACLE!',
            sourceId: boss.id,
          });
          boss.tentacles = boss.tentacles || [];
          boss.tentacles.push({
            x: boss.x,
            y: boss.y,
            targetX: tx,
            targetY: ty,
            progress: 0,
            active: true,
            hitDone: false,
          });
        }
        const quips = ['太慢喇，陸地小鬼！', '食我深海觸手！', '漩渦會將你吞噬！'];
        boss.speech = quips[Math.floor(Math.random() * quips.length)];
        boss.speechTimer = 2.0;
        ctx.playSfx('water_splash');
        boss.aiTimer = boss.enraged ? 1.45 : 1.95;
      } else if (boss.attackIndex === 1) {
        // Tidal bolt fan from serpent's jaws
        const shots = boss.enraged ? 9 : 6;
        for (let i = 0; i < shots; i++) {
          const a = toPlayerAngle + ((i - (shots - 1) / 2) * 0.22);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * (boss.enraged ? 380 : 300),
            vy: Math.sin(a) * (boss.enraged ? 380 : 300),
            radius: 13,
            damage: Math.round(52 * dmgScale),
            color: '#4dd0e1',
            glowColor: '#00acc1',
            kind: 'water_bolt',
            age: 0,
            maxAge: 3.4,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.55 : 2.1;
      } else {
        // Spiral tidal shockwave ring from arena center! (Phase 2: Twin Staggered Tsunami Rings!)
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: centerX,
          y: centerY,
          radius: 40,
          innerRadius: 24,
          maxRadius: boss.enraged ? 520 : 420,
          elapsed: 0,
          duration: boss.enraged ? 1.25 : 1.7,
          damage: Math.round(64 * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#00e5ff',
          label: 'JUMP!',
          sourceId: boss.id,
        });
        if (boss.enraged) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: centerX,
            y: centerY,
            radius: 40,
            innerRadius: 24,
            maxRadius: 540,
            elapsed: -0.5,
            duration: 1.22,
            damage: Math.round(72 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#40c4ff',
            label: '🌊 連環海嘯！',
            sourceId: boss.id,
          });
        }
        ctx.playSfx('shockwave');
        boss.aiTimer = boss.enraged ? 1.45 : 2.25;
      }
    }
    return;
  }

  // ==================== 5. CERBERUS (FINAL BOSS — 3 PHASES: TRI-HEAD CONVERGENCE CATACLYSM!) ====================
  if (boss.id === 'cerberus') {
    boss.facing = toPlayerAngle;
    const spd = 114;
    if (!(boss.pullActiveTimer && boss.pullActiveTimer > 0)) {
      const standoff = boss.enraged ? 205 : 265;
      if (dist > standoff) {
        boss.x += (dx / dist) * spd * moveDt;
        boss.y += (dy / dist) * spd * moveDt;
      } else if (dist < 150 && !boss.enraged) {
        boss.x -= (dx / dist) * (spd * 0.4) * moveDt;
        boss.y -= (dy / dist) * (spd * 0.4) * moveDt;
      }
    }
    boss.x = Math.max(2240, Math.min(3340, boss.x));
    boss.y = Math.max(330, Math.min(1260, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (curPhase >= 3 && boss.attackIndex % 2 === 1) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      if (boss.attackIndex === 0) {
        // HEAD 1: 🔥 FIRE HEAD — Co-op Raid Exclusive: 3-Head Triple-Angle Hellfire Cones + Cross Lava Fissures + Hellhound Pack Adds!
        boss.activeHead = 'fire';
        const coneOffsets = ctx.isCoopRaid ? [-0.62, 0, 0.62] : [0];
        for (const off of coneOffsets) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: boss.enraged || ctx.isCoopRaid ? 520 : 450,
            angle: toPlayerAngle + off,
            arcSpread: ctx.isCoopRaid ? 0.56 : boss.enraged ? 1.42 : 0.92,
            elapsed: 0,
            duration: boss.enraged ? 0.92 : 1.32,
            damage: Math.round((boss.enraged || ctx.isCoopRaid ? 84 : 54) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ff1744',
            sourceId: boss.id,
          });
        }
        if (ctx.isCoopRaid && ctx.enemies.length < 3) {
          ctx.spawnEnemy('fire_imp', Math.max(2260, boss.x - 240), Math.max(360, boss.y - 160));
          ctx.spawnEnemy('whirlwind_elite', Math.max(2260, boss.x - 220), Math.min(1180, boss.y + 160));
        }
        const blasts = boss.enraged || ctx.isCoopRaid ? 6 : 2;
        for (let i = 0; i < blasts; i++) {
          const r = 120 + i * 68;
          const a = toPlayerAngle + (Math.random() - 0.5) * 0.9;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(2220, Math.min(3460, boss.x + Math.cos(a) * r)),
            y: Math.max(200, Math.min(1300, boss.y + Math.sin(a) * r)),
            radius: 70,
            elapsed: boss.enraged ? -(i * 0.08) : 0,
            duration: boss.enraged ? 0.85 : 1.25,
            damage: Math.round((boss.enraged ? 66 : 48) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ff3d00',
            sourceId: boss.id,
          });
        }
        if (boss.enraged) {
          for (let f = 0; f < 8; f++) {
            const a = toPlayerAngle - 0.8 + (1.6 * f) / 7;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x + Math.cos(a) * 65,
              y: boss.y + Math.sin(a) * 65,
              vx: Math.cos(a) * 410,
              vy: Math.sin(a) * 410,
              radius: 13,
              damage: Math.round(52 * dmgScale),
              color: '#ff5722',
              glowColor: '#ffea00',
              kind: 'hell_fireball',
              age: 0,
              maxAge: 2.8,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        }
        boss.speech = boss.enraged ? '🔥 烈焰之首・滅世煉獄火海！' : '🔥 烈焰之首・煉獄吐息！';
        boss.speechTimer = 1.9;
        ctx.playSfx('fire_roar');
        ctx.addShake(boss.enraged ? 12 : 9);
        boss.aiTimer = boss.enraged ? 1.45 : 2.35;
      } else if (boss.attackIndex === 1) {
        // HEAD 2: ⚡ STORM HEAD — Phase 2: 6 Rapid Sky-Lightning Strikes + Twin Jumpable Thunder Rings!
        boss.activeHead = 'storm';
        const strikes = boss.enraged ? 6 : 3;
        for (let i = 0; i < strikes; i++) {
          const jitterX = i === 0 ? 0 : (Math.random() - 0.5) * 210;
          const jitterY = i === 0 ? 0 : (Math.random() - 0.5) * 210;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(2220, Math.min(3460, ctx.playerX + jitterX)),
            y: Math.max(200, Math.min(1300, ctx.playerY + jitterY)),
            radius: 76,
            elapsed: -(i * 0.16),
            duration: boss.enraged ? 0.68 : 0.92,
            damage: Math.round((boss.enraged ? 68 : 48) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ffea00',
            label: '⚡ THUNDER',
            sourceId: boss.id,
          });
        }
        if (boss.enraged) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 55,
            innerRadius: 34,
            maxRadius: 560,
            elapsed: 0,
            duration: 1.2,
            damage: Math.round(70 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#00e5ff',
            label: '⚡ JUMP!',
            sourceId: boss.id,
          });
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 55,
            innerRadius: 34,
            maxRadius: 580,
            elapsed: -0.48,
            duration: 1.18,
            damage: Math.round(74 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#ffea00',
            label: '⚡ 連環雷波！',
            sourceId: boss.id,
          });
        }
        boss.speech = boss.enraged ? '⚡ 雷霆之首・天雷六連＋雙重雷環！' : '⚡ 雷霆之首・天雷連擊！';
        boss.speechTimer = 1.9;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.55 : 2.4;
      } else if (boss.attackIndex === 2) {
        // HEAD 3: 💀 SOUL HEAD — Phase 2: Strong 265 Gravity Vortex Pull + 275px Doom Circle + 12 Radial Soul Orbs!
        boss.activeHead = 'soul';
        const pullDur = boss.enraged ? 1.42 : 1.75;
        boss.pullActiveTimer = pullDur;
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: boss.x,
          y: boss.y,
          radius: boss.enraged ? 275 : 220,
          elapsed: 0,
          duration: pullDur,
          damage: Math.round((boss.enraged ? 86 : 62) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#e040fb',
          label: 'ESCAPE!',
          sourceId: boss.id,
        });
        if (boss.enraged) {
          for (let s = 0; s < 12; s++) {
            const sa = (s / 12) * Math.PI * 2;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x + Math.cos(sa) * 70,
              y: boss.y + Math.sin(sa) * 70,
              vx: Math.cos(sa) * 340,
              vy: Math.sin(sa) * 340,
              radius: 13,
              damage: Math.round(52 * dmgScale),
              color: '#e040fb',
              glowColor: '#ff1744',
              kind: 'hell_fireball',
              age: 0,
              maxAge: 3.1,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        }
        boss.speech = boss.enraged ? '💀 冥魂深淵吞噬＋魂彈爆發！快跳離！' : '💀 冥魂之首・深淵吸扯！快向外翻滾逃離！';
        boss.speechTimer = 2.1;
        ctx.playSfx('shockwave');
        ctx.addShake(13);
        boss.aiTimer = pullDur + (boss.enraged ? 0.78 : 1.35);
      } else {
        // Phase 2 EXCLUSIVE: 👑 永恆魂冠・三首齊鳴 (ALL 3 HEADS STRIKE SIMULTANEOUSLY!)
        boss.activeHead = 'fire';
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'cone',
          x: boss.x,
          y: boss.y,
          radius: 490,
          angle: toPlayerAngle,
          arcSpread: 1.15,
          elapsed: 0,
          duration: 1.05,
          damage: Math.round(80 * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#ff1744',
          sourceId: boss.id,
        });
        for (let i = 0; i < 4; i++) {
          const a = toPlayerAngle + (i < 2 ? -0.9 : 0.9) + (i % 2) * 0.35;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(2220, Math.min(3460, ctx.playerX + Math.cos(a) * 145)),
            y: Math.max(200, Math.min(1300, ctx.playerY + Math.sin(a) * 145)),
            radius: 74,
            elapsed: -0.25,
            duration: 0.78,
            damage: Math.round(70 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ffea00',
            label: '⚡',
            sourceId: boss.id,
          });
        }
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 60,
          innerRadius: 34,
          maxRadius: 620,
          elapsed: -0.35,
          duration: 1.25,
          damage: Math.round(78 * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#e040fb',
          label: '👑 魂冠震波！',
          sourceId: boss.id,
        });
        boss.speech = '👑 永恆魂冠・三首齊鳴！烈焰・雷霆・魂波同降！';
        boss.speechTimer = 2.4;
        ctx.playSfx('fire_roar');
        ctx.addShake(15);
        boss.aiTimer = 1.65;
      }
    }
    return;
  }

  // ==================== 6. FROST KNIGHT VARG (❄️ TRUE ICE/SNOW/FREEZE DUELIST — NON-STICKY + DODGEABLE SAFE GAPS!) ====================
  if (boss.id === 'frost_knight') {
    // Tick delayed shattering Ice-Crystal Pillars left along his Iaijutsu dash path (clean 90° diagonal safe lanes!)
    if (boss.frostPillars && boss.frostPillars.length > 0) {
      for (const fp of boss.frostPillars) {
        fp.ttl -= dtRaw;
        if (fp.ttl <= 0 && !fp.burstDone) {
          fp.burstDone = true;
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.4;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: fp.x,
              y: fp.y,
              vx: Math.cos(a) * (boss.enraged ? 305 : 245),
              vy: Math.sin(a) * (boss.enraged ? 305 : 245),
              radius: 9,
              damage: Math.round((boss.enraged ? 34 : 24) * dmgScale),
              color: '#e1f5fe',
              glowColor: '#00e5ff',
              kind: 'water_bolt',
              age: 0,
              maxAge: 1.9,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
          ctx.playSfx('clink');
        }
      }
      boss.frostPillars = boss.frostPillars.filter((f) => f.ttl > 0);
    }

    boss.facing = toPlayerAngle;
    // Fair, non-sticky Frost Swordsman speed: Phase 1 ~75 px/s -> Phase 2 ~106 px/s (NEVER glues onto player!)
    const spd = boss.enraged ? 106 : 96;
    if (dist > 135) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    } else if (dist < 82) {
      boss.x -= (dx / dist) * (spd * 0.35) * moveDt;
      boss.y -= (dy / dist) * (spd * 0.35) * moveDt;
    }
    boss.x = Math.max(240, Math.min(1360, boss.x));
    boss.y = Math.max(240, Math.min(1360, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (boss.attackIndex === 0) {
        // Skill 1: ❄️ 霜刃連斬＋冰錐扇＋懸浮冰晶符文劍陣 (Carian/Vergil-style orbiting Frost Swords!)
        spawnBossOrbitals(boss, 'ice_sword', boss.enraged ? 5 : 4);
        const hits = 2;
        for (let h = 0; h < hits; h++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: boss.enraged ? 185 : 165,
            angle: toPlayerAngle + (h % 2 === 0 ? -0.18 : 0.18),
            arcSpread: 1.35,
            elapsed: -(h * 0.42),
            duration: boss.enraged ? 0.62 : 0.78,
            damage: Math.round((boss.enraged ? 42 : 28) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#80d8ff',
            label: `❄️ 霜刃斬 ${h + 1}`,
            sourceId: boss.id,
          });
        }
        // 5-way Ice Shard Fan with wide gaps to step through & punish!
        const shards = boss.enraged ? 7 : 5;
        for (let s = 0; s < shards; s++) {
          const off = (s - (shards - 1) / 2) * 0.28;
          const a = toPlayerAngle + off;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 40,
            y: boss.y + Math.sin(a) * 40,
            vx: Math.cos(a) * (boss.enraged ? 315 : 265),
            vy: Math.sin(a) * (boss.enraged ? 315 : 265),
            radius: 10,
            damage: Math.round((boss.enraged ? 32 : 22) * dmgScale),
            color: '#e1f5fe',
            glowColor: '#00e5ff',
            kind: 'water_bolt',
            age: 0,
            maxAge: 2.2,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '❄️ 永霜劍氣・冰錐散射！找空位閃避再反擊！';
        boss.speechTimer = 1.6;
        ctx.playSfx('sword');
        boss.aiTimer = boss.enraged ? 1.55 : 1.95;
      } else if (boss.attackIndex === 1) {
        // Skill 2 (SIGNATURE ICE/FREEZE): ❄️ 暴風雪冰封結界 (Dense Blizzard Ring with 2 Guaranteed Safe Gaps -> FREEZES player if hit!)
        const slots = boss.enraged ? 8 : 6;
        const gap1 = Math.floor(Math.random() * slots);
        const gap2 = (gap1 + Math.floor(slots / 2)) % slots;
        for (let i = 0; i < slots; i++) {
          if (i === gap1 || i === gap2) continue; // 2 clear safe pockets to stand in and counterattack!
          const a = toPlayerAngle + (i / slots) * Math.PI * 2;
          const rad = 145;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(250, Math.min(1350, ctx.playerX + Math.cos(a) * rad)),
            y: Math.max(250, Math.min(1350, ctx.playerY + Math.sin(a) * rad)),
            radius: 64,
            elapsed: -(i % 2) * 0.14,
            duration: boss.enraged ? 0.92 : 1.1,
            damage: Math.round((boss.enraged ? 46 : 34) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#00e5ff',
            label: '❄️ 冰封暴雪',
            sourceId: boss.id,
          });
        }
        // Center blizzard warning circle under player's current spot (step into either safe gap!)
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: ctx.playerX,
          y: ctx.playerY,
          radius: 56,
          elapsed: 0,
          duration: boss.enraged ? 0.88 : 1.05,
          damage: Math.round((boss.enraged ? 44 : 32) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#00e5ff',
          label: '❄️ 冰封凍結',
          sourceId: boss.id,
        });
        boss.speech = '❄️ 暴風雪冰封結界！快鑽入空隙避開凍結！';
        boss.speechTimer = 1.9;
        ctx.playSfx('thunder');
        ctx.addShake(8);
        boss.aiTimer = boss.enraged ? 1.85 : 2.15;
      } else if (boss.attackIndex === 2) {
        // Skill 3: ❄️ 冰晶鏡像斬道 (Controlled readable dash leaving 4 Shattering Ice Pillars + Jumpable Frost Ring!)
        const sx = boss.x;
        const sy = boss.y;
        const tx = Math.max(260, Math.min(1340, ctx.playerX));
        const ty = Math.max(260, Math.min(1340, ctx.playerY));
        boss.x += (tx - sx) * 0.42;
        boss.y += (ty - sy) * 0.42;
        boss.frostPillars = boss.frostPillars || [];
        const pillars = boss.enraged ? 4 : 3;
        for (let p = 1; p <= pillars; p++) {
          const frac = p / (pillars + 1);
          boss.frostPillars.push({
            x: sx + (boss.x - sx) * frac,
            y: sy + (boss.y - sy) * frac,
            ttl: 0.95 + p * 0.16,
            burstDone: false,
          });
        }
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 48,
          innerRadius: 26,
          maxRadius: 480,
          elapsed: -0.15,
          duration: boss.enraged ? 1.32 : 1.55,
          damage: Math.round((boss.enraged ? 48 : 34) * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#80d8ff',
          label: '❄️ 冰環 JUMP!',
          sourceId: boss.id,
        });
        boss.speech = '❄️ 冰晶鏡像斬道！跳躍閃避冰環與冰柱！';
        boss.speechTimer = 1.7;
        ctx.playSfx('whirlwind');
        ctx.addShake(8);
        boss.aiTimer = boss.enraged ? 1.75 : 2.1;
      } else {
        // Skill 4 (Phase 2 Signature): ❄️ 絕對零度・極寒雪花陣 (Alternating 6-petal Snowflake Freeze Zones with clear counter gaps!)
        for (let ring = 0; ring < 2; ring++) {
          const baseA = toPlayerAngle + ring * (Math.PI / 6);
          const rDist = ring === 0 ? 155 : 285;
          for (let k = 0; k < 5; k++) {
            const a = baseA + (k / 6) * Math.PI * 2; // 1 wide missing petal per ring = guaranteed safe lane!
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'circle',
              x: Math.max(260, Math.min(1340, boss.x + Math.cos(a) * rDist)),
              y: Math.max(260, Math.min(1340, boss.y + Math.sin(a) * rDist)),
              radius: 62,
              elapsed: -(ring * 0.42),
              duration: 0.96,
              damage: Math.round(52 * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#00e5ff',
              label: '❄️ 冰封暴雪',
              sourceId: boss.id,
            });
          }
        }
        boss.speech = '❄️ 絕對零度・極寒雪花暴風！趁雪隙反擊！';
        boss.speechTimer = 1.9;
        ctx.playSfx('boss_slam');
        ctx.addShake(10);
        boss.aiTimer = 2.0;
      }
    }
    return;
  }

  // ==================== 7. BLACK BLADE CRYPT WARDEN (👑 FLAGSHIP MALIKETH-INSPIRED BOSS: DESTINED DEATH KIT!) ====================
  if (boss.id === 'crypt_warden') {
    // 1. Tick Spectral Soul-Chain Hook
    if (boss.cryptChain) {
      boss.cryptChain.ttl -= dtRaw;
      boss.cryptChain.progress = Math.min(1, boss.cryptChain.progress + dtRaw * 2.8);
      if (boss.cryptChain.progress >= 0.75 && !boss.cryptChain.hooked) {
        const tipX = boss.x + (boss.cryptChain.targetX - boss.x) * boss.cryptChain.progress;
        const tipY = boss.y + (boss.cryptChain.targetY - boss.y) * boss.cryptChain.progress;
        if (Math.hypot(ctx.playerX - tipX, ctx.playerY - tipY) < 92) {
          boss.cryptChain.hooked = true;
          ctx.pullPlayerToward?.(boss.x, boss.y, 440);
          boss.speech = '⛓️ 勾魂鎖鏈命中！拉入黑刃處決！';
          boss.speechTimer = 1.4;
          ctx.playSfx('clink');
        }
      } else if (boss.cryptChain.hooked && boss.cryptChain.ttl > 0.25) {
        ctx.pullPlayerToward?.(boss.x, boss.y, 340);
      }
      if (boss.cryptChain.ttl <= 0) boss.cryptChain = undefined;
    }

    // 2. Tick Destined Death Blade-Storm Sphere (`命定之死・萬刃劍獄`)
    if (boss.deathDome) {
      boss.deathDome.ttl -= dtRaw;
      boss.deathDome.tickTimer = Math.max(0, boss.deathDome.tickTimer - dtRaw);
      if (boss.deathDome.ttl <= 0) boss.deathDome = undefined;
    }

    // 3. Tick Aerial Leap Hover (`躍空黑刃劍氣`)
    if (boss.cryptAerialTimer && boss.cryptAerialTimer > 0) {
      boss.cryptAerialTimer = Math.max(0, boss.cryptAerialTimer - dtRaw);
      const frac = boss.cryptAerialTimer / 1.15;
      boss.z = Math.sin(frac * Math.PI) * 135;
      if (boss.cryptAerialTimer <= 0) {
        boss.z = 0;
        ctx.addShake(13);
        ctx.playSfx('boss_slam');
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 56,
          innerRadius: 30,
          maxRadius: 560,
          elapsed: 0,
          duration: boss.enraged ? 1.08 : 1.38,
          damage: Math.round((boss.enraged ? 72 : 52) * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ff1744',
          label: '💀 命定震波 JUMP!',
          sourceId: boss.id,
        });
      }
    } else {
      boss.z = 0;
    }

    boss.facing = toPlayerAngle;
    const spd = 108;
    if (dist > 120 && !(boss.cryptAerialTimer && boss.cryptAerialTimer > 0)) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    }
    boss.x = Math.max(1980, Math.min(2860, boss.x));
    boss.y = Math.max(240, Math.min(1260, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackIndex = (boss.attackIndex + 1) % 4;
      if (curPhase >= 3 && boss.attackIndex === 2) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      if (boss.attackIndex === 0) {
        // FLAGSHIP SKILL ①: ⚔️ 命定之死・黑刃紅黑連斬 + 貫穿黑紅劍氣!
        const hits = boss.enraged ? 3 : 2;
        for (let s = 0; s < hits; s++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: boss.enraged ? 255 : 220,
            angle: toPlayerAngle + (s % 2 === 0 ? -0.22 : 0.22),
            arcSpread: 1.85,
            elapsed: -(s * 0.42),
            duration: boss.enraged ? 0.56 : 0.78,
            damage: Math.round((boss.enraged ? 72 : 52) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ff1744',
            label: `⚔️ 黑刃斬 ${s + 1}`,
            sourceId: boss.id,
          });
        }
        // Launch Crimson-Black Destined Death Crescent Wave (`death_wave`)!
        ctx.projectiles.push({
          id: nextBossProjId(),
          fromPlayer: false,
          x: boss.x + Math.cos(toPlayerAngle) * 52,
          y: boss.y + Math.sin(toPlayerAngle) * 52,
          vx: Math.cos(toPlayerAngle) * (boss.enraged ? 520 : 410),
          vy: Math.sin(toPlayerAngle) * (boss.enraged ? 520 : 410),
          radius: 22,
          damage: Math.round((boss.enraged ? 62 : 44) * dmgScale),
          color: '#ff1744',
          glowColor: '#1a050b',
          kind: 'death_wave',
          age: 0,
          maxAge: 2.5,
          pierceLeft: 2,
          hitIds: new Set(),
        });
        boss.speech = boss.enraged ? '⚔️ 命定黑刃・三連絕斬！' : '⚔️ 黑刃・命定斬擊！';
        boss.speechTimer = 1.7;
        ctx.playSfx('boss_slam');
        ctx.addShake(9);
        boss.aiTimer = boss.enraged ? 1.25 : 1.9;
      } else if (boss.attackIndex === 1) {
        // FLAGSHIP SKILL ②: ⛓️ 冥界勾魂鎖鏈 (Spectral Soul-Chain Hook + Execution Cleave!)
        boss.cryptChain = {
          targetX: ctx.playerX,
          targetY: ctx.playerY,
          progress: 0,
          ttl: 1.15,
          hooked: false,
        };
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: boss.x + Math.cos(toPlayerAngle) * 85,
          y: boss.y + Math.sin(toPlayerAngle) * 85,
          radius: boss.enraged ? 180 : 150,
          elapsed: -0.35,
          duration: boss.enraged ? 0.65 : 0.9,
          damage: Math.round((boss.enraged ? 82 : 58) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#d50000',
          label: '⛓️ 勾魂黑刃處決',
          sourceId: boss.id,
        });
        boss.speech = '⛓️ 專屬技・冥界勾魂鎖鏈！拉入黑刃斬！';
        boss.speechTimer = 1.7;
        ctx.playSfx('whirlwind');
        ctx.addShake(11);
        boss.aiTimer = boss.enraged ? 1.25 : 1.9;
      } else if (boss.attackIndex === 2) {
        // FLAGSHIP SKILL ③ (Maliketh Signature!): 🌙 躍空黑刃三連劍氣 — leaps into mid-air firing 3-5 Destined Death Crescent Waves + plunge shockwave!
        boss.cryptAerialTimer = 1.15;
        const waves = boss.enraged ? 5 : 3;
        const spread = boss.enraged ? 1.05 : 0.72;
        for (let w = 0; w < waves; w++) {
          const a = toPlayerAngle - spread / 2 + (spread * w) / (waves - 1);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 46,
            y: boss.y + Math.sin(a) * 46,
            vx: Math.cos(a) * (boss.enraged ? 540 : 430),
            vy: Math.sin(a) * (boss.enraged ? 540 : 430),
            radius: 22,
            damage: Math.round((boss.enraged ? 60 : 44) * dmgScale),
            color: '#ff1744',
            glowColor: '#0e0206',
            kind: 'death_wave',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 2,
            hitIds: new Set(),
          });
        }
        boss.speech = boss.enraged
          ? '🌙 專屬技・躍空命定五連黑刃劍氣！'
          : '🌙 專屬技・躍空黑刃三連劍氣！';
        boss.speechTimer = 1.85;
        ctx.playSfx('whirlwind');
        ctx.addShake(10);
        boss.aiTimer = boss.enraged ? 1.45 : 2.1;
      } else {
        // FLAGSHIP SKILL ④ (Ultimate Signature!): 💀 命定之死・萬刃劍獄 (Destined Death Blade-Storm Sphere + Radial Crescent Waves!)
        boss.deathDome = {
          x: boss.x,
          y: boss.y,
          radius: boss.enraged ? 245 : 205,
          ttl: boss.enraged ? 3.2 : 2.5,
          tickTimer: 0.35,
        };
        const burstWaves = boss.enraged ? 8 : 4;
        for (let k = 0; k < burstWaves; k++) {
          const a = (k / burstWaves) * Math.PI * 2 + toPlayerAngle;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 60,
            y: boss.y + Math.sin(a) * 60,
            vx: Math.cos(a) * (boss.enraged ? 430 : 340),
            vy: Math.sin(a) * (boss.enraged ? 430 : 340),
            radius: 20,
            damage: Math.round((boss.enraged ? 58 : 42) * dmgScale),
            color: '#ff1744',
            glowColor: '#1a050b',
            kind: 'death_wave',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 1,
            hitIds: new Set(),
          });
        }
        boss.speech = '💀 奧義・命定之死 萬刃劍獄！！快撤離紅黑斬域！';
        boss.speechTimer = 2.2;
        ctx.playSfx('fire_roar');
        ctx.addShake(15);
        boss.aiTimer = boss.enraged ? 1.9 : 2.35;
      }
    }
    return;
  }

  // ==================== 8. BLOOD LORD MOGHR (🩸 BLOOD POLEARM MELEE + BLOOD POOLS + NIHIL LIFESTEAL RITUAL!) ====================
  if (boss.id === 'blood_lord') {
    if (boss.bloodRitualTimer && boss.bloodRitualTimer > 0) {
      boss.bloodRitualTimer = Math.max(0, boss.bloodRitualTimer - dtRaw);
    }
    // Tick lingering Bubbling Crimson Blood Pools on the floor!
    if (boss.bloodPools && boss.bloodPools.length > 0) {
      for (const pool of boss.bloodPools) {
        pool.ttl -= dtRaw;
        pool.tickTimer -= dtRaw;
      }
      boss.bloodPools = boss.bloodPools.filter((p) => p.ttl > 0);
    }

    boss.facing = toPlayerAngle;
    const spd = 104;
    // Trident Polearm Melee-Mid Reach (130px)!
    if (dist > 130) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    }
    boss.x = Math.max(260, Math.min(1540, boss.x));
    boss.y = Math.max(260, Math.min(1540, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (curPhase >= 3 && boss.attackIndex === 1) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      if (boss.attackIndex === 0) {
        // Summon 3-4 Orbiting Crimson Blood-Star Sigils + Blood Trident Sweep!
        spawnBossOrbitals(boss, 'blood_star', curPhase >= 3 ? 5 : boss.enraged ? 4 : 3);
        // Signature Melee Basic Attack: Blood Trident Thrust + Wide Crimson Sweep (spilling a Blood Pool!)
        for (let t = 0; t < 2; t++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: t === 0 ? 225 : 260,
            angle: toPlayerAngle,
            arcSpread: t === 0 ? 0.65 : 1.75,
            elapsed: -(t * 0.42),
            duration: boss.enraged ? 0.56 : 0.78,
            damage: Math.round((boss.enraged ? 72 : 52) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#d50000',
            label: t === 0 ? '🩸 血戟直刺' : '🩸 鮮血橫掃',
            sourceId: boss.id,
          });
        }
        if (!boss.bloodPools) boss.bloodPools = [];
        boss.bloodPools.push({
          x: Math.max(260, Math.min(1540, boss.x + Math.cos(toPlayerAngle) * 140)),
          y: Math.max(260, Math.min(1540, boss.y + Math.sin(toPlayerAngle) * 140)),
          radius: 88,
          ttl: 7.5,
          tickTimer: 0.4,
        });
        if (boss.bloodPools.length > 7) boss.bloodPools.shift();
        boss.speech = '🩸 鮮血三叉戟・突刺橫掃！小心血池！';
        boss.speechTimer = 1.7;
        ctx.playSfx('whirlwind');
        boss.aiTimer = boss.enraged ? 1.25 : 1.9;
      } else if (boss.attackIndex === 1) {
        // Signature Blood Art: Bloodboon Talon Scatter -> spawns 3–5 Bubbling Crimson Blood Pools + Blood Orbs!
        const drops = boss.enraged ? 5 : 3;
        if (!boss.bloodPools) boss.bloodPools = [];
        for (let i = 0; i < drops; i++) {
          const px = Math.max(260, Math.min(1540, ctx.playerX + (i === 0 ? 0 : (Math.random() - 0.5) * 320)));
          const py = Math.max(260, Math.min(1540, ctx.playerY + (i === 0 ? 0 : (Math.random() - 0.5) * 320)));
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: px,
            y: py,
            radius: 84,
            elapsed: -(i * 0.14),
            duration: boss.enraged ? 0.72 : 0.98,
            damage: Math.round((boss.enraged ? 68 : 48) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#ff1744',
            label: '🩸 鮮血噴湧',
            sourceId: boss.id,
          });
          boss.bloodPools.push({ x: px, y: py, radius: 84, ttl: 7.5, tickTimer: 0.9 });
        }
        while (boss.bloodPools.length > 7) boss.bloodPools.shift();
        boss.speech = '🩸 授血之爪！地面湧現滾燙鮮血池！';
        boss.speechTimer = 1.85;
        ctx.playSfx('fire_roar');
        boss.aiTimer = boss.enraged ? 1.4 : 2.05;
      } else if (boss.attackIndex === 2) {
        // Signature Elden Ring Blood Ritual: NIHIL! (Swirling crimson blood vortex + Lifesteal + 1-3 Jumpable Blood Waves!)
        boss.bloodRitualTimer = 1.85;
        const healAmt = Math.round(boss.maxHp * (boss.enraged ? 0.045 : 0.03));
        boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
        const waves = boss.enraged ? 3 : 1;
        for (let w = 0; w < waves; w++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 56,
            innerRadius: 32,
            maxRadius: 680,
            elapsed: -(w * 0.52),
            duration: 1.15,
            damage: Math.round((boss.enraged ? 82 : 60) * dmgScale),
            jumpable: true,
            resolved: false,
            color: w % 2 === 0 ? '#ff1744' : '#b71c1c',
            label: boss.enraged ? `🩸 NIHIL ${w + 1}/3！` : '🩸 鮮血儀式 JUMP!',
            sourceId: boss.id,
          });
        }
        boss.speech = boss.enraged ? '🩸 NIHIL！NIHIL！NIHIL！鮮血噬魂回復！' : '🩸 鮮血儀式・噬血震波！';
        boss.speechTimer = 2.4;
        ctx.playSfx('shockwave');
        ctx.addShake(15);
        boss.aiTimer = boss.enraged ? 2.0 : 2.1;
      } else {
        // Phase 2 Exclusive: Blood Dynasty Crimson Vortex Pull + 14 Swirling Blood-Drops!
        boss.bloodRitualTimer = 1.5;
        boss.pullActiveTimer = 1.0;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + toPlayerAngle;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 60,
            y: boss.y + Math.sin(a) * 60,
            vx: Math.cos(a) * 380,
            vy: Math.sin(a) * 380,
            radius: 13,
            damage: Math.round(56 * dmgScale),
            color: '#d50000',
            glowColor: '#ff5252',
            kind: 'hell_fireball',
            age: 0,
            maxAge: 3.1,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🩸 鮮血王朝・血海漩渦！';
        boss.speechTimer = 2.0;
        ctx.playSfx('fire_roar');
        ctx.addShake(14);
        boss.aiTimer = 1.5;
      }
    }
    return;
  }

  // ==================== 9. STORM GRIFFIN (🏹 RANGED AERIAL SNIPER + ORIGINAL SIGNATURE: 🌪️ ROAMING STORM TORNADOES!) ====================
  if (boss.id === 'storm_griffin') {
    // Tick live roaming spinning Storm Tornadoes!
    if (boss.tornadoes && boss.tornadoes.length > 0) {
      for (const tor of boss.tornadoes) {
        tor.ttl -= dtRaw;
        tor.hitTimer = Math.max(0, tor.hitTimer - dtRaw);
        tor.x += tor.vx * dtRaw;
        tor.y += tor.vy * dtRaw;
        if (tor.x < 240 || tor.x > 1460) tor.vx = -tor.vx;
        if (tor.y < 240 || tor.y > 1360) tor.vy = -tor.vy;
      }
      boss.tornadoes = boss.tornadoes.filter((t) => t.ttl > 0);
    }

    boss.facing = toPlayerAngle;
    const spd = 122;
    // True Ranged Kiter: maintains 260-350px aerial range, fair speed so melee can close in after dodging!
    if (dist > 340) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    } else if (dist < 200) {
      boss.x -= (dx / dist) * (spd * 0.72) * moveDt;
      boss.y -= (dy / dist) * (spd * 0.72) * moveDt;
    } else {
      // Aerial lateral strafing orbit while keeping player at ranged distance!
      const perpX = -dy / dist;
      const perpY = dx / dist;
      boss.x += perpX * (spd * 0.65) * moveDt;
      boss.y += perpY * (spd * 0.65) * moveDt;
    }
    boss.x = Math.max(240, Math.min(1460, boss.x));
    boss.y = Math.max(240, Math.min(1360, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (boss.attackIndex === 0) {
        // High-Speed Piercing Storm-Feather Sniper Volley (遠攻高速雷羽狙擊連射!)
        const count = boss.enraged ? 9 : 5;
        const spread = boss.enraged ? 1.15 : 0.78;
        for (let i = 0; i < count; i++) {
          const a = toPlayerAngle - spread / 2 + (spread * i) / (count - 1);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 52,
            y: boss.y + Math.sin(a) * 52,
            vx: Math.cos(a) * (boss.enraged ? 540 : 420),
            vy: Math.sin(a) * (boss.enraged ? 540 : 420),
            radius: 10,
            damage: Math.round((boss.enraged ? 38 : 26) * dmgScale),
            color: '#ffd54f',
            glowColor: '#80d8ff',
            kind: 'arrow',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = boss.enraged ? '🏹 疾風九連雷羽狙擊！' : '🏹 遠程雷羽連射！';
        boss.speechTimer = 1.5;
        ctx.playSfx('bow');
        boss.aiTimer = boss.enraged ? 1.05 : 1.7;
      } else if (boss.attackIndex === 1) {
        // Twin Converging Ranged Gale-Blade Streams (雙翼遠程風刃交錯夾擊!)
        for (const side of [-1, 1]) {
          const sx = boss.x + Math.cos(toPlayerAngle + (Math.PI / 2) * side) * 95;
          const sy = boss.y + Math.sin(toPlayerAngle + (Math.PI / 2) * side) * 95;
          const aim = Math.atan2(ctx.playerY - sy, ctx.playerX - sx);
          const bolts = boss.enraged ? 3 : 2;
          for (let b = 0; b < bolts; b++) {
            const spdB = (boss.enraged ? 490 : 380) + b * 65;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: sx,
              y: sy,
              vx: Math.cos(aim) * spdB,
              vy: Math.sin(aim) * spdB,
              radius: 11,
              damage: Math.round((boss.enraged ? 40 : 28) * dmgScale),
              color: '#80d8ff',
              glowColor: '#ffd54f',
              kind: 'golden_orb',
              age: 0,
              maxAge: 2.8,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        }
        boss.speech = '🏹 雙翼風刃交錯遠射！';
        boss.speechTimer = 1.5;
        ctx.playSfx('bow');
        boss.aiTimer = boss.enraged ? 1.15 : 1.75;
      } else if (boss.attackIndex === 2) {
        // ORIGINAL SIGNATURE SKILL: 🌪️ 雙生龍捲風暴 (Summons 2-3 Live Roaming Spinning Storm Tornadoes!)
        boss.tornadoes = boss.tornadoes || [];
        const cnt = boss.enraged ? 3 : 2;
        for (let t = 0; t < cnt; t++) {
          const a = toPlayerAngle + (t - (cnt - 1) / 2) * 0.65;
          boss.tornadoes.push({
            x: boss.x + Math.cos(a) * 80,
            y: boss.y + Math.sin(a) * 80,
            vx: Math.cos(a) * (boss.enraged ? 185 : 135),
            vy: Math.sin(a) * (boss.enraged ? 185 : 135),
            radius: 56,
            ttl: boss.enraged ? 8.0 : 6.5,
            hitTimer: 0.3,
          });
        }
        while (boss.tornadoes.length > 4) boss.tornadoes.shift();
        boss.speech = '🌪️ 獨創技・雙生龍捲風暴！遊走颶風席捲全場！';
        boss.speechTimer = 1.8;
        ctx.playSfx('whirlwind');
        ctx.addShake(9);
        boss.aiTimer = boss.enraged ? 1.3 : 1.95;
      } else {
        // Phase 2 Exclusive: High-Speed Aerial Strafe Dash firing 12 Sideways Feathers!
        const dashSide = Math.random() < 0.5 ? 1 : -1;
        boss.x = Math.max(260, Math.min(1440, boss.x + (-dy / dist) * 260 * dashSide));
        boss.y = Math.max(260, Math.min(1340, boss.y + (dx / dist) * 260 * dashSide));
        const newAim = Math.atan2(ctx.playerY - boss.y, ctx.playerX - boss.x);
        for (let i = 0; i < 11; i++) {
          const a = newAim + (i - 5) * 0.16;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 510,
            vy: Math.sin(a) * 510,
            radius: 10,
            damage: Math.round(42 * dmgScale),
            color: '#ffea00',
            glowColor: '#80d8ff',
            kind: 'arrow',
            age: 0,
            maxAge: 2.5,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🏹 狂風極速掠射！';
        boss.speechTimer = 1.5;
        ctx.playSfx('bow');
        ctx.addShake(10);
        boss.aiTimer = 1.2;
      }
    }
    return;
  }

  // ==================== 10. NINE-TAIL MOON FOX (🦊 DREAMY JAPANESE KITSUNE · AUTHENTIC LOL AHRI Q/W/E/R KIT!) ====================
  if (boss.id === 'moon_fox') {
    // 1. Tick Ahri W Orbiting Fox-Fire flames locking onto player one by one!
    if (boss.foxfireOrbs && boss.foxfireOrbs.length > 0) {
      for (const fo of boss.foxfireOrbs) {
        fo.angle += dtRaw * 5.2;
        fo.timer -= dtRaw;
        if (fo.timer <= 0) {
          const fx = boss.x + Math.cos(fo.angle) * 74;
          const fy = boss.y + Math.sin(fo.angle) * 74;
          const aim = Math.atan2(ctx.playerY - fy, ctx.playerX - fx);
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: fx,
            y: fy,
            vx: Math.cos(aim) * (boss.enraged ? 430 : 340),
            vy: Math.sin(aim) * (boss.enraged ? 430 : 340),
            radius: 11,
            damage: Math.round((boss.enraged ? 42 : 28) * dmgScale),
            color: '#80d8ff',
            glowColor: '#ff80ab',
            kind: 'hell_fireball',
            age: 0,
            maxAge: 2.8,
            pierceLeft: 0,
            hitIds: new Set(),
            homing: true,
          });
          ctx.playSfx('cast');
        }
      }
      boss.foxfireOrbs = boss.foxfireOrbs.filter((f) => f.timer > 0);
    }

    // 2. Tick shimmering Mirage Illusion Clones (九尾幻術分身!)
    if (boss.mirageClones && boss.mirageClones.length > 0) {
      for (const cl of boss.mirageClones) {
        cl.ttl -= dtRaw;
        cl.facing = Math.atan2(ctx.playerY - cl.y, ctx.playerX - cl.x);
        cl.attackTimer -= dtRaw;
        if (cl.attackTimer <= 0 && cl.ttl > 0.4) {
          cl.attackTimer = boss.enraged ? 1.55 : 2.1;
          const a = cl.facing;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: cl.x + Math.cos(a) * 38,
            y: cl.y + Math.sin(a) * 38,
            vx: Math.cos(a) * (boss.enraged ? 340 : 265),
            vy: Math.sin(a) * (boss.enraged ? 340 : 265),
            radius: 10,
            damage: Math.round((boss.enraged ? 34 : 22) * dmgScale),
            color: '#f48fb1',
            glowColor: '#80d8ff',
            kind: 'hell_fireball',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
      }
      boss.mirageClones = boss.mirageClones.filter((c) => c.ttl > 0);
    }

    boss.facing = toPlayerAngle;
    const spd = 114;
    if (dist > 340) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    } else if (dist < 175) {
      boss.x -= (dx / dist) * (spd * 0.85) * moveDt;
      boss.y -= (dy / dist) * (spd * 0.85) * moveDt;
    }
    boss.x = Math.max(240, Math.min(1460, boss.x));
    boss.y = Math.max(240, Math.min(1360, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackIndex = (boss.attackIndex + 1) % 4;
      if (curPhase >= 3 && boss.attackIndex === 2) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      if (boss.attackIndex === 0) {
        // AHRI R (靈魄突襲) + MIRAGE ILLUSION CLONES (夢幻櫻月分身幻影)!
        const cloneCount = boss.enraged ? 3 : 2;
        const spots = [
          { x: 460, y: 480 },
          { x: 1240, y: 480 },
          { x: 460, y: 1080 },
          { x: 1240, y: 1080 },
        ];
        for (let i = spots.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [spots[i], spots[j]] = [spots[j], spots[i]];
        }
        boss.x = spots[0].x;
        boss.y = spots[0].y;
        boss.mirageClones = spots.slice(1, 1 + cloneCount).map((s, idx) => ({
          x: s.x,
          y: s.y,
          facing: Math.atan2(ctx.playerY - s.y, ctx.playerX - s.x),
          ttl: boss.enraged ? 8.0 : 6.5,
          attackTimer: 0.75 + idx * 0.35,
        }));
        // Fire 3 ethereal Spirit Rush bolts on dash!
        const aimAfter = Math.atan2(ctx.playerY - boss.y, ctx.playerX - boss.x);
        for (const off of [-0.28, 0, 0.28]) {
          const a = aimAfter + off;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 390,
            vy: Math.sin(a) * 390,
            radius: 11,
            damage: Math.round((boss.enraged ? 40 : 28) * dmgScale),
            color: '#80d8ff',
            glowColor: '#ff80ab',
            kind: 'water_bolt',
            age: 0,
            maxAge: 2.5,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '✨ 靈魄突襲・九尾櫻月幻影分身！';
        boss.speechTimer = 1.9;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.3 : 1.95;
      } else if (boss.attackIndex === 1) {
        // AHRI Q (欺詐寶珠 — BOOMERANG SPIRIT ORB!): flies out AND boomerangs back to Nine-Tail Fox!
        const orbs = boss.enraged ? 3 : 1;
        for (let k = 0; k < orbs; k++) {
          const a = toPlayerAngle + (k - (orbs - 1) / 2) * 0.35;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 48,
            y: boss.y + Math.sin(a) * 48,
            vx: Math.cos(a) * (boss.enraged ? 480 : 410),
            vy: Math.sin(a) * (boss.enraged ? 480 : 410),
            radius: 18,
            damage: Math.round((boss.enraged ? 58 : 42) * dmgScale),
            color: '#80d8ff',
            glowColor: '#ff80ab',
            kind: 'ahri_orb',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 4,
            hitIds: new Set(),
            returning: false,
            returnAfterAge: 0.78,
          });
        }
        boss.speech = '🔮 欺詐寶珠！小心去程同回旋兩段傷害！';
        boss.speechTimer = 1.7;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.25 : 1.85;
      } else if (boss.attackIndex === 2) {
        // AHRI E (傾城魅惑 — GLOWING PINK HEART KISS!): hitting player CHARMS them toward Moon Fox!
        const hearts = boss.enraged ? 3 : 1;
        for (let h = 0; h < hearts; h++) {
          const a = toPlayerAngle + (h - (hearts - 1) / 2) * 0.28;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 46,
            y: boss.y + Math.sin(a) * 46,
            vx: Math.cos(a) * (boss.enraged ? 460 : 375),
            vy: Math.sin(a) * (boss.enraged ? 460 : 375),
            radius: 16,
            damage: Math.round((boss.enraged ? 48 : 34) * dmgScale),
            color: '#ff4081',
            glowColor: '#f8bbd0',
            kind: 'ahri_charm',
            age: 0,
            maxAge: 2.8,
            pierceLeft: 0,
            hitIds: new Set(),
            charmDuration: boss.enraged ? 1.8 : 1.45,
          });
        }
        boss.speech = '💖 傾城魅惑！千祈唔好中咗粉紅愛心！';
        boss.speechTimer = 1.8;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.3 : 1.9;
      } else {
        // AHRI W (妖異狐火 — 3-5 Orbiting Foxfire Flames!) + Sakura Moon Curse Ring!
        const count = boss.enraged ? 5 : 3;
        boss.foxfireOrbs = Array.from({ length: count }, (_, idx) => ({
          angle: (idx / count) * Math.PI * 2,
          timer: 0.45 + idx * 0.28,
        }));
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 52,
          innerRadius: 28,
          maxRadius: 580,
          elapsed: 0,
          duration: 1.25,
          damage: Math.round((boss.enraged ? 58 : 40) * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ff80ab',
          label: '🌸 櫻月波！',
          sourceId: boss.id,
        });
        boss.speech = '🔥 妖異狐火環繞！鎖定追蹤！';
        boss.speechTimer = 1.7;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.45 : 2.0;
      }
    }
    return;
  }

  // ==================== 11. ETERNAL SUN PHARAOH (🔮 SOLAR MAGE + ORIGINAL SIGNATURE: ☀️ LIVE ROTATING SUN-DIAL LASER BEAM!) ====================
  if (boss.id === 'sun_pharaoh') {
    if (boss.solarBeam) {
      boss.solarBeam.ttl -= dtRaw;
      boss.solarBeam.angle += boss.solarBeam.speed * dtRaw;
      boss.solarBeam.tickTimer = Math.max(0, boss.solarBeam.tickTimer - dtRaw);
      if (boss.solarBeam.ttl <= 0) boss.solarBeam = undefined;
    }

    boss.facing = toPlayerAngle;
    const spd = 92;
    // Pure High-Priest Caster: keeps stately spellcasting distance (310px)!
    if (dist > 360) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    } else if (dist < 210) {
      boss.x -= (dx / dist) * (spd * 0.72) * moveDt;
      boss.y -= (dy / dist) * (spd * 0.72) * moveDt;
    }
    boss.x = Math.max(260, Math.min(1540, boss.x));
    boss.y = Math.max(260, Math.min(1440, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = boss.enraged ? 4 : 3;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (curPhase >= 3 && boss.attackIndex === 1) emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      if (boss.attackIndex === 0) {
        // Summon 4 Orbiting Golden Scarab Sun-Discs alongside the Rotating Solar Sundial Beam!
        spawnBossOrbitals(boss, 'scarab', curPhase >= 3 ? 5 : 4);
        // ORIGINAL SIGNATURE SKILL: ☀️ 太陽神日晷旋轉雷射光束 (In 3-4P Co-op Raid: TWIN 180° OPPOSITE SOLAR LASERS + Scarab Golem Guards!)
        boss.solarBeam = {
          angle: toPlayerAngle - 0.85,
          speed: boss.enraged || ctx.isCoopRaid ? 1.18 : 0.82,
          ttl: boss.enraged || ctx.isCoopRaid ? 4.2 : 3.2,
          length: ctx.isCoopRaid ? 740 : 660,
          tickTimer: 0.25,
          twin: Boolean(ctx.isCoopRaid),
        };
        if (ctx.isCoopRaid && ctx.enemies.length < 3) {
          ctx.spawnEnemy('earth_golem_elite', Math.max(340, boss.x - 210), Math.min(1320, boss.y + 180));
          ctx.spawnEnemy('water_spirit', Math.min(1460, boss.x + 210), Math.min(1320, boss.y + 180));
        }
        boss.speech = ctx.isCoopRaid
          ? '☀️ 團本奧義・雙極太陽神 180° 雙向雷射＋聖甲石像護駕！'
          : '☀️ 獨創技・太陽神日晷旋轉光束！快跟住順時針跑！';
        boss.speechTimer = 2.0;
        ctx.playSfx('fire_roar');
        ctx.addShake(10);
        boss.aiTimer = boss.enraged ? 2.4 : 3.0;
      } else if (boss.attackIndex === 1) {
        // Sequential Golden Hieroglyphic Rune Mines (In 3-4P Co-op Raid: 3x3 Pyramid Checkerboard Hieroglyph Grid!)
        if (ctx.isCoopRaid) {
          for (let gx = -1; gx <= 1; gx++) {
            for (let gy = -1; gy <= 1; gy++) {
              ctx.telegraphs.push({
                id: nextTeleId(),
                kind: 'circle',
                x: Math.max(280, Math.min(1520, ctx.playerX + gx * 210)),
                y: Math.max(280, Math.min(1420, ctx.playerY + gy * 210)),
                radius: 84,
                elapsed: -(((gx + gy + 2) % 2) * 0.45),
                duration: 0.92,
                damage: Math.round(74 * dmgScale),
                jumpable: false,
                resolved: false,
                color: '#ffab00',
                label: '🔺 法老棋盤',
                sourceId: boss.id,
              });
            }
          }
          boss.speech = '🔺 團本技・金字塔 3×3 法老象形棋盤咒陣！';
        } else {
          const cnt = boss.enraged ? 8 : 5;
          for (let i = 0; i < cnt; i++) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'circle',
              x: Math.max(260, Math.min(1540, ctx.playerX + (i === 0 ? 0 : (Math.random() - 0.5) * 380))),
              y: Math.max(260, Math.min(1440, ctx.playerY + (i === 0 ? 0 : (Math.random() - 0.5) * 380))),
              radius: 86,
              elapsed: -(i * 0.14),
              duration: boss.enraged ? 0.74 : 1.02,
              damage: Math.round((boss.enraged ? 70 : 50) * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#ffab00',
              label: '🔮 黃金咒文',
              sourceId: boss.id,
            });
          }
          boss.speech = '🔮 法老黃金咒文雷區！';
        }
        boss.speechTimer = 1.6;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.35 : 2.0;
      } else if (boss.attackIndex === 2) {
        // Homing Golden Solar Arcane Spheres!
        const orbs = boss.enraged ? 6 : 4;
        for (let i = 0; i < orbs; i++) {
          const a = (i / orbs) * Math.PI * 2 + toPlayerAngle;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 68,
            y: boss.y + Math.sin(a) * 68,
            vx: Math.cos(a) * (boss.enraged ? 290 : 230),
            vy: Math.sin(a) * (boss.enraged ? 290 : 230),
            radius: 14,
            damage: Math.round((boss.enraged ? 58 : 42) * dmgScale),
            color: '#ffea00',
            glowColor: '#ff6d00',
            kind: 'golden_orb',
            age: 0,
            maxAge: 3.8,
            pierceLeft: 0,
            hitIds: new Set(),
            homing: true,
          });
        }
        boss.speech = '🔮 太陽神追蹤光球！';
        boss.speechTimer = 1.6;
        ctx.playSfx('cast');
        boss.aiTimer = boss.enraged ? 1.35 : 1.95;
      } else {
        // Phase 2 Exclusive: Eternal Solar Eclipse (Gravity Pull + Jumpable Sun Ring + 12 Corona Orbs!)
        boss.pullActiveTimer = 0.95;
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: boss.x,
          y: boss.y,
          radius: 56,
          innerRadius: 32,
          maxRadius: 680,
          elapsed: 0,
          duration: 1.15,
          damage: Math.round(76 * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ffea00',
          label: '☀️ 日蝕震波！',
          sourceId: boss.id,
        });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 58,
            y: boss.y + Math.sin(a) * 58,
            vx: Math.cos(a) * 365,
            vy: Math.sin(a) * 365,
            radius: 13,
            damage: Math.round(54 * dmgScale),
            color: '#ffea00',
            glowColor: '#ff6d00',
            kind: 'hell_fireball',
            age: 0,
            maxAge: 3.0,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🔮 永恆日蝕大魔法！';
        boss.speechTimer = 1.8;
        ctx.playSfx('fire_roar');
        ctx.addShake(14);
        boss.aiTimer = 1.5;
      }
    }
    return;
  }

  // ==================== 12. DRAKON, SOVEREIGN OF ASH & THUNDER (DEDICATED SOLO SUMMIT BOSS · REC LV.30!) ====================
  if (boss.id === 'dragon_king') {
    // 1. Update Orbiting Floating Lightning Spears beside the Dragon King (launch STRICTLY vertically forward: vx=0, vy>0!)
    if (boss.lightningSpears && boss.lightningSpears.length > 0) {
      for (const sp of boss.lightningSpears) {
        if (sp.launched) continue;
        sp.chargeTimer -= dtRaw;
        if (sp.chargeTimer <= 0) {
          sp.launched = true;
          const sx = boss.x + sp.offsetX;
          const sy = boss.y + sp.offsetY;
          const spearSpeed = boss.enraged ? 740 : 630;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: sx,
            y: sy,
            vx: 0, // Strictly straight vertically forward!
            vy: spearSpeed,
            radius: 15,
            damage: Math.round((boss.enraged ? 76 : 54) * dmgScale),
            color: '#40c4ff',
            glowColor: '#ffea00',
            kind: 'lightning_spear',
            age: 0,
            maxAge: 3.2,
            pierceLeft: 2,
            hitIds: new Set(),
          });
          ctx.playSfx('thunder');
          ctx.addShake(5);
        }
      }
      boss.lightningSpears = boss.lightningSpears.filter((s) => !s.launched);
    }

    // 2. Signature Skill A: 3-Second Sky Ascent & Red-Zone Meteor Crash! (Real-time 3.0s countdown!)
    if (boss.airborneTimer && boss.airborneTimer > 0) {
      const totalDur = boss.airborneMaxDuration ?? 3.0;
      boss.airborneTimer = Math.max(0, boss.airborneTimer - dtRaw);
      const elapsed = totalDur - boss.airborneTimer;

      // First 1.5s: soar high up to z=430 while softly tracking player; Final 1.5s: LOCK red zone so player can cleanly dodge!
      if (elapsed < 0.55) {
        boss.z = (elapsed / 0.55) * 430;
      } else if (boss.airborneTimer > 0.35) {
        boss.z = 430 + Math.sin(elapsed * 5) * 14;
      } else {
        // Final 0.35s: blazing supersonic meteor dive slam!
        boss.z = Math.max(0, (boss.airborneTimer / 0.35) * 430);
      }

      if (boss.airborneTimer > 1.45) {
        const tx = boss.airborneTargetX ?? ctx.playerX;
        const ty = boss.airborneTargetY ?? ctx.playerY;
        const trackRate = Math.min(1, dtRaw * 2.5);
        boss.airborneTargetX = Math.max(300, Math.min(1900, tx + (ctx.playerX - tx) * trackRate));
        boss.airborneTargetY = Math.max(300, Math.min(1560, ty + (ctx.playerY - ty) * trackRate));
      }

      if (boss.airborneTimer <= 0) {
        // METEOR LANDING CRASH!
        const lx = boss.airborneTargetX ?? boss.x;
        const ly = boss.airborneTargetY ?? boss.y;
        boss.x = lx;
        boss.y = ly;
        boss.z = 0;
        boss.airborneTimer = 0;
        // Immediate lethal crater impact inside the Red Warning Zone!
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: lx,
          y: ly,
          radius: boss.enraged ? 260 : 225,
          elapsed: 0.05,
          duration: 0.06,
          damage: Math.round((boss.enraged ? 115 : 84) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#ff1744',
          label: '☄️ METEOR!',
          sourceId: boss.id,
        });
        // Jumpable Volcanic-Thunder Outer Crater Shockwave Ring!
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'ring',
          x: lx,
          y: ly,
          radius: 75,
          innerRadius: 36,
          maxRadius: 720,
          elapsed: 0,
          duration: 1.18,
          damage: Math.round((boss.enraged || ctx.isCoopRaid ? 88 : 58) * dmgScale),
          jumpable: true,
          resolved: false,
          color: '#ff3d00',
          label: '☄️ 墜擊震波 JUMP!',
          sourceId: boss.id,
        });
        if (ctx.isCoopRaid) {
          // Co-op Raid Exclusive: 4 Secondary Surrounding Fire Meteors + Twin Delayed Shockwave Ring!
          const dirs = [
            { dx: -250, dy: -160 },
            { dx: 250, dy: -160 },
            { dx: -250, dy: 160 },
            { dx: 250, dy: 160 },
          ];
          for (const d of dirs) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'circle',
              x: Math.max(260, Math.min(1740, lx + d.dx)),
              y: Math.max(260, Math.min(1540, ly + d.dy)),
              radius: 115,
              elapsed: -0.25,
              duration: 0.72,
              damage: Math.round(78 * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#ff5722',
              label: '☄️ 副隕石',
              sourceId: boss.id,
            });
          }
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: lx,
            y: ly,
            radius: 75,
            innerRadius: 36,
            maxRadius: 760,
            elapsed: -0.48,
            duration: 1.15,
            damage: Math.round(82 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#40c4ff',
            label: '⚡ 連環雷波 JUMP!',
            sourceId: boss.id,
          });
        }
        // 12 Radial Fire & Lightning Crater Embers!
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const isFire = k % 2 === 0;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: lx + Math.cos(a) * 58,
            y: ly + Math.sin(a) * 58,
            vx: Math.cos(a) * (boss.enraged ? 430 : 340),
            vy: Math.sin(a) * (boss.enraged ? 430 : 340),
            radius: 13,
            damage: Math.round((boss.enraged ? 58 : 42) * dmgScale),
            color: isFire ? '#ff5722' : '#40c4ff',
            glowColor: isFire ? '#ffea00' : '#e0f7fa',
            kind: isFire ? 'hell_fireball' : 'water_bolt',
            age: 0,
            maxAge: 2.6,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '💥 滅世龍皇墜擊！！';
        boss.speechTimer = 1.6;
        ctx.playSfx('explosion');
        ctx.playSfx('fire_roar');
        ctx.addShake(22);
        boss.aiTimer = boss.enraged ? 1.35 : 1.95;
      }
      return;
    }

    boss.z = 0;
    boss.facing = toPlayerAngle;
    const spd = 112;
    if (dist > 220) {
      boss.x += (dx / dist) * spd * moveDt;
      boss.y += (dy / dist) * spd * moveDt;
    }
    boss.x = Math.max(320, Math.min(1880, boss.x));
    boss.y = Math.max(280, Math.min(1480, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      const moveCount = 6;
      boss.attackIndex = (boss.attackIndex + 1) % moveCount;
      if (curPhase >= 3 && (boss.attackIndex === 2 || boss.attackIndex === 5)) {
        emitPhase3DodgeablePattern(boss, ctx, toPlayerAngle, dmgScale);
      }

      if (boss.attackIndex === 0) {
        // Skill 1 (USER SIGNATURE): ⚡ 雷電矛陣 — 3-4 Floating Lightning Spears (In 3-4P Co-op Raid: 5-LANE SPEAR BARRAGE + Dragon Escorts!)
        const spearOffsets = ctx.isCoopRaid
          ? [
              { ox: -240, oy: -22 },
              { ox: -120, oy: 18 },
              { ox: 0, oy: 48 },
              { ox: 120, oy: 18 },
              { ox: 240, oy: -22 },
            ]
          : boss.enraged
            ? [
                { ox: -185, oy: -18 },
                { ox: -95, oy: 24 },
                { ox: 95, oy: 24 },
                { ox: 185, oy: -18 },
              ]
            : [
                { ox: -155, oy: 8 },
                { ox: 0, oy: 52 },
                { ox: 155, oy: 8 },
              ];
        boss.lightningSpears = spearOffsets.map((o, idx) => ({
          offsetX: o.ox,
          offsetY: o.oy,
          chargeTimer: (boss.enraged ? 0.95 : 1.15) + idx * (boss.enraged ? 0.2 : 0.26),
          maxCharge: (boss.enraged ? 0.95 : 1.15) + idx * (boss.enraged ? 0.2 : 0.26),
          launched: false,
        }));
        if (ctx.isCoopRaid && ctx.enemies.length < 3) {
          ctx.spawnEnemy('fire_imp', Math.max(340, boss.x - 240), Math.min(1440, boss.y + 220));
          ctx.spawnEnemy('water_spirit', Math.min(1660, boss.x + 240), Math.min(1440, boss.y + 220));
        }
        boss.speech = ctx.isCoopRaid
          ? '⚡ 團本奧義・五連審判雷電矛齊射＋炎雷龍衛出擊！'
          : boss.enraged
            ? '⚡ 四連雷電矛結陣！垂直貫穿前方！'
            : '⚡ 雷電矛浮現！小心垂直前方射線！';
        boss.speechTimer = 2.0;
        ctx.playSfx('thunder');
        ctx.addShake(8);
        boss.aiTimer = boss.enraged ? 1.55 : 2.15;
      } else if (boss.attackIndex === 1) {
        // Skill 2 (GRAFTED FIRE DRAGON HEAD): 🔥 左首紅蓮火龍・滅世噴火!
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'cone',
          x: boss.x - 42,
          y: boss.y,
          radius: boss.enraged ? 560 : 460,
          angle: toPlayerAngle,
          arcSpread: boss.enraged ? 1.28 : 0.98,
          elapsed: 0,
          duration: boss.enraged ? 0.78 : 1.05,
          damage: Math.round((boss.enraged ? 88 : 62) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#ff5722',
          label: '🔥 接肢火龍・噴火',
          sourceId: boss.id,
        });
        const embers = boss.enraged ? 7 : 4;
        for (let i = 0; i < embers; i++) {
          const a = toPlayerAngle + (i - (embers - 1) / 2) * 0.22;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x - 40 + Math.cos(a) * 65,
            y: boss.y + Math.sin(a) * 65,
            vx: Math.cos(a) * (boss.enraged ? 445 : 345),
            vy: Math.sin(a) * (boss.enraged ? 445 : 345),
            radius: 13,
            damage: Math.round((boss.enraged ? 56 : 40) * dmgScale),
            color: '#ff7043',
            glowColor: '#ffab00',
            kind: 'hell_fireball',
            age: 0,
            maxAge: 2.5,
            pierceLeft: 0,
            hitIds: new Set(),
          });
        }
        boss.speech = '🔥 左首火龍覺醒・紅蓮噴火！';
        boss.speechTimer = 1.65;
        ctx.playSfx('fire_roar');
        ctx.addShake(11);
        boss.aiTimer = boss.enraged ? 1.25 : 1.9;
      } else if (boss.attackIndex === 2) {
        // Skill 3 (USER SIGNATURE): ☄️ 蒼穹飛昇・預計 3 秒落地紅圈預警!
        boss.airborneTimer = 3.0;
        boss.airborneMaxDuration = 3.0;
        boss.airborneTargetX = Math.max(320, Math.min(1880, ctx.playerX));
        boss.airborneTargetY = Math.max(320, Math.min(1540, ctx.playerY));
        boss.speech = '☄️ 六翼飛昇蒼穹！3 秒後隕落——快避開紅色預警圈！';
        boss.speechTimer = 2.8;
        ctx.playSfx('shockwave');
        ctx.addShake(12);
      } else if (boss.attackIndex === 3) {
        // Skill 4 (GRAFTED THUNDER DRAGON HEAD): ⚡ 右首蒼雷古龍・連鎖落雷!
        const cnt = boss.enraged ? 8 : 5;
        for (let i = 0; i < cnt; i++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(280, Math.min(1920, ctx.playerX + (i === 0 ? 0 : (Math.random() - 0.5) * 380))),
            y: Math.max(260, Math.min(1600, ctx.playerY + (i === 0 ? 0 : (Math.random() - 0.5) * 380))),
            radius: 88,
            elapsed: -(i * 0.12),
            duration: boss.enraged ? 0.68 : 0.96,
            damage: Math.round((boss.enraged ? 82 : 58) * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#40c4ff',
            label: '⚡ 接肢雷龍・落雷',
            sourceId: boss.id,
          });
        }
        boss.speech = '⚡ 右首雷龍降臨・連鎖天雷！';
        boss.speechTimer = 1.65;
        ctx.playSfx('thunder');
        ctx.addShake(11);
        boss.aiTimer = boss.enraged ? 1.3 : 1.95;
      } else if (boss.attackIndex === 4) {
        // Skill 5 (SIX-ARM GRAFTED FRENZY): 🐾 六臂接肢・連環龍爪狂裂!
        const swipes = boss.enraged ? 2 : 1;
        for (let s = 0; s < swipes; s++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: boss.enraged ? 355 : 295,
            angle: toPlayerAngle + (s === 0 ? -0.22 : 0.22),
            arcSpread: 1.75,
            elapsed: -(s * 0.34),
            duration: boss.enraged ? 0.6 : 0.85,
            damage: Math.round((boss.enraged ? 86 : 60) * dmgScale),
            jumpable: false,
            resolved: false,
            color: s === 0 ? '#ffab40' : '#ff5252',
            label: '🐾 六臂龍爪狂裂',
            sourceId: boss.id,
          });
        }
        boss.speech = '🐾 六臂接肢・龍爪狂風撕裂！';
        boss.speechTimer = 1.6;
        ctx.playSfx('whirlwind');
        ctx.addShake(12);
        boss.aiTimer = boss.enraged ? 1.25 : 1.85;
      } else {
        // Skill 6 (COOL BONUS SIGNATURE): 🌟 三首共鳴・炎雷雙極掃射＋六翼龍威震波!
        boss.pullActiveTimer = boss.enraged ? 1.0 : 0.65;
        // Twin converging Fire + Thunder beams from Left & Right grafted heads!
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'cone',
          x: boss.x - 50,
          y: boss.y,
          radius: 540,
          angle: toPlayerAngle - 0.42,
          arcSpread: 0.56,
          elapsed: 0,
          duration: boss.enraged ? 0.82 : 1.08,
          damage: Math.round((boss.enraged ? 90 : 64) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#ff3d00',
          label: '🔥 炎極光束',
          sourceId: boss.id,
        });
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'cone',
          x: boss.x + 50,
          y: boss.y,
          radius: 540,
          angle: toPlayerAngle + 0.42,
          arcSpread: 0.56,
          elapsed: 0,
          duration: boss.enraged ? 0.82 : 1.08,
          damage: Math.round((boss.enraged ? 90 : 64) * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#00e5ff',
          label: '⚡ 雷極光束',
          sourceId: boss.id,
        });
        // Jumpable Sovereign Shockwave Ring(s)!
        const waves = boss.enraged ? 2 : 1;
        for (let w = 0; w < waves; w++) {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 64,
            innerRadius: 34,
            maxRadius: 740,
            elapsed: -(w * 0.52),
            duration: 1.15,
            damage: Math.round((boss.enraged ? 88 : 62) * dmgScale),
            jumpable: true,
            resolved: false,
            color: w % 2 === 0 ? '#ffd54f' : '#40c4ff',
            label: boss.enraged ? `🐉 六翼龍威 ${w + 1}/2！` : '🐉 JUMP!',
            sourceId: boss.id,
          });
        }
        // In Phase 2, ALSO unleash a 16-orb alternating Fire/Thunder Nova!
        if (boss.enraged) {
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + toPlayerAngle;
            const isFire = i % 2 === 0;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x + Math.cos(a) * 72,
              y: boss.y + Math.sin(a) * 72,
              vx: Math.cos(a) * 410,
              vy: Math.sin(a) * 410,
              radius: 13,
              damage: Math.round(58 * dmgScale),
              color: isFire ? '#ff5722' : '#40c4ff',
              glowColor: isFire ? '#ffd54f' : '#e0f7fa',
              kind: isFire ? 'hell_fireball' : 'water_bolt',
              age: 0,
              maxAge: 3.0,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
        }
        boss.speech = boss.enraged
          ? '🌟 三首共鳴・炎雷雙極滅世＋六翼震波！'
          : '🌟 三首共鳴・炎雷雙極射線！往中縫閃避並起跳！';
        boss.speechTimer = 1.95;
        ctx.playSfx('fire_roar');
        ctx.playSfx('shockwave');
        ctx.addShake(16);
        boss.aiTimer = boss.enraged ? 1.85 : 2.1;
      }
    }
    return;
  }

  // ==================== 13. MIST NECROMANCER KNIGHT LORD — SHOWPIECE 3-MODE BOSS PROTOTYPE! ====================
  // Mode 1 (Phase 1): ⚔️ 幽冥劍聖模式 (Honorable Misty Greatsword Duelist + Orbiting Soul-Lanterns)
  // Mode 2 (Phase 2): 💀 亡靈領主模式 (Backline Necromancer Commander raising Mist Minions + Homing Skulls + Tombstone Rush-Corridor)
  // Mode 3 (Phase 3): 🌑 噬魂死神模式 (Soul-Reaper Avatar: Gravity Vortex + In-Then-Out Death-Judgment Rings + 6 Plunging Swords + 3-Dash Harvest)
  if (boss.id === 'necro_knight') {
    // Tick homing emerald Necromantic Skulls drifting through the sanctum mist!
    if (boss.necroSkulls && boss.necroSkulls.length > 0) {
      for (const sk of boss.necroSkulls) {
        sk.ttl -= dtRaw;
        const sa = Math.atan2(ctx.playerY - sk.y, ctx.playerX - sk.x);
        const spdSk = curPhase >= 3 ? 205 : 165;
        sk.vx += (Math.cos(sa) * spdSk - sk.vx) * Math.min(1, dtRaw * 2.2);
        sk.vy += (Math.sin(sa) * spdSk - sk.vy) * Math.min(1, dtRaw * 2.2);
        sk.x += sk.vx * dtRaw;
        sk.y += sk.vy * dtRaw;
      }
      boss.necroSkulls = boss.necroSkulls.filter((s) => s.ttl > 0);
    }

    boss.facing = toPlayerAngle;
    const minX = 240;
    const maxX = 1560;
    const minY = 230;
    const maxY = 1270;

    // Distinct Movement Archetype PER MODE!
    if (curPhase === 1) {
      // MODE 1 (Duelist): Calm measured melee approach (88 px/s, 130px sword standoff)
      if (dist > 130) {
        boss.x += (dx / dist) * 96 * moveDt;
        boss.y += (dy / dist) * 96 * moveDt;
      }
    } else if (curPhase === 2) {
      // MODE 2 (Necromancer Commander): Keeps tactical backline command range (290px) & orbits sideways while summoning undead!
      if (dist > 340) {
        boss.x += (dx / dist) * 98 * moveDt;
        boss.y += (dy / dist) * 98 * moveDt;
      } else if (dist < 220) {
        boss.x -= (dx / dist) * 86 * moveDt;
        boss.y -= (dy / dist) * 86 * moveDt;
      } else {
        boss.x += (-dy / dist) * 72 * moveDt;
        boss.y += (dx / dist) * 72 * moveDt;
      }
    } else {
      // MODE 3 (Soul-Reaper Avatar): Glides smoothly at mid-close range (~160px) setting up Reaper choreography!
      if (dist > 165) {
        boss.x += (dx / dist) * 108 * moveDt;
        boss.y += (dy / dist) * 108 * moveDt;
      }
    }
    boss.x = Math.max(minX, Math.min(maxX, boss.x));
    boss.y = Math.max(minY, Math.min(maxY, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackIndex = (boss.attackIndex + 1) % 3;

      // ========== MODE 1: ⚔️ 幽冥劍聖模式 (HONORABLE DUELIST) ==========
      if (curPhase === 1) {
        if (boss.attackIndex === 0) {
          // 1A: ⚔️ 幽綠重劍二連斬＋裂地劍氣
          for (let h = 0; h < 2; h++) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'cone',
              x: boss.x,
              y: boss.y,
              radius: 215,
              angle: toPlayerAngle + (h === 0 ? -0.22 : 0.22),
              arcSpread: 1.5,
              elapsed: -(h * 0.42),
              duration: 0.76,
              damage: Math.round(50 * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#00e676',
              label: `⚔️ 幽冥劍斬 ${h + 1}`,
              sourceId: boss.id,
            });
          }
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(toPlayerAngle) * 52,
            y: boss.y + Math.sin(toPlayerAngle) * 52,
            vx: Math.cos(toPlayerAngle) * 380,
            vy: Math.sin(toPlayerAngle) * 380,
            radius: 16,
            damage: Math.round(40 * dmgScale),
            color: '#00e676',
            glowColor: '#80d8ff',
            kind: 'water_bolt',
            age: 0,
            maxAge: 2.4,
            pierceLeft: 2,
            hitIds: new Set(),
          });
          boss.speech = '⚔️ 模式一【幽冥劍聖】：接我幽綠重劍二連斬！';
          boss.speechTimer = 1.7;
          ctx.playSfx('boss_slam');
          ctx.addShake(8);
          boss.aiTimer = 1.85;
        } else if (boss.attackIndex === 1) {
          // 1B: 🏮 懸浮魂燈劍陣 (4 Orbiting Emerald Soul-Lanterns shooting staggered darts!)
          spawnBossOrbitals(boss, 'skull', 4);
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 52,
            innerRadius: 26,
            maxRadius: 460,
            elapsed: 0,
            duration: 1.48,
            damage: Math.round(46 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#00e676',
            label: '🏮 魂燈震波 JUMP!',
            sourceId: boss.id,
          });
          boss.speech = '🏮 幽冥魂燈護身！一邊跳波一邊閃避魂彈！';
          boss.speechTimer = 1.75;
          ctx.playSfx('cast');
          boss.aiTimer = 1.95;
        } else {
          // 1C: 👻 迷霧幻步背刺 (Telegraphed flank blink with clear reaction window)
          const flankA = toPlayerAngle + Math.PI * 0.85;
          boss.x = Math.max(minX, Math.min(maxX, ctx.playerX + Math.cos(flankA) * 145));
          boss.y = Math.max(minY, Math.min(maxY, ctx.playerY + Math.sin(flankA) * 145));
          const strikeA = Math.atan2(ctx.playerY - boss.y, ctx.playerX - boss.x);
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: boss.x,
            y: boss.y,
            radius: 225,
            angle: strikeA,
            arcSpread: 1.4,
            elapsed: 0,
            duration: 0.84,
            damage: Math.round(56 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#69f0ae',
            label: '👻 迷霧幻步斬',
            sourceId: boss.id,
          });
          boss.speech = '👻 迷霧幻步……留心側後方！';
          boss.speechTimer = 1.6;
          ctx.playSfx('whirlwind');
          ctx.addShake(8);
          boss.aiTimer = 1.9;
        }
        return;
      }

      // ========== MODE 2: 💀 亡靈領主模式 (NECROMANCER COMMANDER — SUMMONS + SKULLS + TOMBSTONE CORRIDOR!) ==========
      if (curPhase === 2) {
        if (boss.attackIndex === 0) {
          // 2A: ☠️ 喚醒亡靈軍團 (Raises Mist Jackals + Mist Reaper from the crypt floor!)
          const aliveUndead = ctx.enemies.filter((e) => e.kind === 'mist_jackal' || e.kind === 'mist_reaper').length;
          if (aliveUndead < 3) {
            ctx.spawnEnemy('mist_jackal', Math.max(minX, boss.x - 130), Math.max(minY, boss.y - 100));
            ctx.spawnEnemy('mist_jackal', Math.max(minX, boss.x - 130), Math.min(maxY, boss.y + 100));
            if (aliveUndead < 1) {
              ctx.spawnEnemy('mist_reaper', Math.min(maxX, boss.x + 110), boss.y);
            }
          }
          spawnBossOrbitals(boss, 'skull', 5);
          boss.speech = '💀 模式二【亡靈領主】：甦醒吧，沙霧亡靈大軍！';
          boss.speechTimer = 2.0;
          ctx.playSfx('fire_roar');
          ctx.addShake(10);
          boss.aiTimer = 1.95;
        } else if (boss.attackIndex === 1) {
          // 2B: 🏮 亡靈提燈・追蹤顱骨圍獵 (5 Homing Emerald Necro Skulls closing in from all angles!)
          boss.necroSkulls = boss.necroSkulls || [];
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + toPlayerAngle;
            boss.necroSkulls.push({
              x: boss.x + Math.cos(a) * 86,
              y: boss.y + Math.sin(a) * 86,
              vx: Math.cos(a) * 155,
              vy: Math.sin(a) * 155,
              ttl: 6.2,
            });
          }
          while (boss.necroSkulls.length > 8) boss.necroSkulls.shift();
          boss.speech = '🏮 亡靈提燈・五重怨靈顱骨圍獵！';
          boss.speechTimer = 1.85;
          ctx.playSfx('cast');
          boss.aiTimer = 1.75;
        } else {
          // 2C: ⚰️ 幽冥棺陣封鎖 (Dense Tombstone Curse Grid leaving a straight Rush-Corridor straight toward the Boss!)
          const perpX = -Math.sin(toPlayerAngle);
          const perpY = Math.cos(toPlayerAngle);
          for (let step = 1; step <= 4; step++) {
            const cx = boss.x + Math.cos(toPlayerAngle) * (step * 125);
            const cy = boss.y + Math.sin(toPlayerAngle) * (step * 125);
            // Place cursed tombstones on BOTH flanks of the corridor (center path stays open for bold counter-rush!)
            for (const side of [-1, 1]) {
              for (const mult of [1, 2]) {
                ctx.telegraphs.push({
                  id: nextTeleId(),
                  kind: 'circle',
                  x: Math.max(minX, Math.min(maxX, cx + perpX * side * (115 * mult))),
                  y: Math.max(minY, Math.min(maxY, cy + perpY * side * (115 * mult))),
                  radius: 56,
                  elapsed: -(step * 0.12),
                  duration: 0.92,
                  damage: Math.round(58 * dmgScale),
                  jumpable: false,
                  resolved: false,
                  color: '#00e676',
                  label: '⚰️ 幽冥墓碑陣',
                  sourceId: boss.id,
                });
              }
            }
          }
          boss.speech = '⚰️ 幽冥棺陣封鎖！敢沿住中路直衝破陣反擊嗎？！';
          boss.speechTimer = 2.0;
          ctx.playSfx('shockwave');
          ctx.addShake(11);
          boss.aiTimer = 2.1;
        }
        return;
      }

      // ========== MODE 3: 🌑 噬魂死神模式 (SOUL-REAPER AVATAR — GRAVITY IN/OUT DANCE + PLUNGING SWORDS + 3-DASH HARVEST!) ==========
      if (boss.attackIndex === 0) {
        // 3A: 🌌 噬魂旋渦引力＋生死審判內外雙環 (In-then-Out Souls/FFXIV Dance with Guaranteed Safe Pockets!)
        boss.pullActiveTimer = 1.25;
        // Inner Death-Burst Circle (explodes first -> dodge OUT!)
        ctx.telegraphs.push({
          id: nextTeleId(),
          kind: 'circle',
          x: boss.x,
          y: boss.y,
          radius: 175,
          elapsed: 0,
          duration: 0.98,
          damage: Math.round(68 * dmgScale),
          jumpable: false,
          resolved: false,
          color: '#e040fb',
          label: '🌑 噬魂內爆（先外退）',
          sourceId: boss.id,
        });
        // Outer Staggered Ring of 8 Judgment Orbs leaving 2 wide safe gaps (explodes AFTER inner -> step back IN to punish!)
        for (let i = 0; i < 8; i++) {
          if (i === 1 || i === 5) continue; // 2 guaranteed opposite safe pockets!
          const a = toPlayerAngle + (i / 8) * Math.PI * 2;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(minX, Math.min(maxX, boss.x + Math.cos(a) * 285)),
            y: Math.max(minY, Math.min(maxY, boss.y + Math.sin(a) * 285)),
            radius: 74,
            elapsed: -0.78,
            duration: 0.95,
            damage: Math.round(70 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#00e676',
            label: '🌑 外環審判（再內進反擊！）',
            sourceId: boss.id,
          });
        }
        boss.speech = '🌑 模式三【噬魂死神】：先退外圈、再衝內圈反擊！';
        boss.speechTimer = 2.2;
        ctx.playSfx('fire_roar');
        ctx.addShake(14);
        boss.aiTimer = 2.25;
      } else if (boss.attackIndex === 1) {
        // 3B: ⚔️ 幽冥萬劍降臨 (6 Plunging Spectral Greatswords around player with 2 opposite Escape Lanes + 4-way Soul Cross!)
        const safeA = Math.floor(Math.random() * 8);
        const safeB = (safeA + 4) % 8;
        for (let i = 0; i < 8; i++) {
          if (i === safeA || i === safeB) continue;
          const a = (i / 8) * Math.PI * 2;
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'circle',
            x: Math.max(minX, Math.min(maxX, ctx.playerX + Math.cos(a) * 145)),
            y: Math.max(minY, Math.min(maxY, ctx.playerY + Math.sin(a) * 145)),
            radius: 62,
            elapsed: -(i % 2) * 0.16,
            duration: 0.92,
            damage: Math.round(64 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#00e676',
            label: '⚔️ 萬劍降臨',
            sourceId: boss.id,
          });
        }
        for (let k = 0; k < 4; k++) {
          const a = toPlayerAngle + (k / 4) * Math.PI * 2 + Math.PI / 4;
          ctx.projectiles.push({
            id: nextBossProjId(),
            fromPlayer: false,
            x: boss.x + Math.cos(a) * 48,
            y: boss.y + Math.sin(a) * 48,
            vx: Math.cos(a) * 400,
            vy: Math.sin(a) * 400,
            radius: 15,
            damage: Math.round(52 * dmgScale),
            color: '#e040fb',
            glowColor: '#00e676',
            kind: 'death_wave',
            age: 0,
            maxAge: 2.5,
            pierceLeft: 2,
            hitIds: new Set(),
          });
        }
        spawnBossOrbitals(boss, 'skull', 6);
        boss.speech = '⚔️ 幽冥萬劍降臨！從雙重安全通道突圍！';
        boss.speechTimer = 2.0;
        ctx.playSfx('thunder');
        ctx.addShake(12);
        boss.aiTimer = 2.0;
      } else {
        // 3C: 💀 死神三連瞬斬收割 (3 Telegraphed Reaper Scythe Crosses + Exhausted Counter-Burst Window!)
        const dashTargets = [
          { x: Math.max(minX, Math.min(maxX, ctx.playerX - 150)), y: Math.max(minY, Math.min(maxY, ctx.playerY - 90)) },
          { x: Math.max(minX, Math.min(maxX, ctx.playerX + 150)), y: Math.max(minY, Math.min(maxY, ctx.playerY + 90)) },
          { x: Math.max(minX, Math.min(maxX, ctx.playerX)), y: Math.max(minY, Math.min(maxY, ctx.playerY - 140)) },
        ];
        dashTargets.forEach((pt, idx) => {
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'cone',
            x: pt.x,
            y: pt.y,
            radius: 215,
            angle: Math.atan2(ctx.playerY - pt.y, ctx.playerX - pt.x),
            arcSpread: 1.25,
            elapsed: -(idx * 0.42),
            duration: 0.72,
            damage: Math.round(66 * dmgScale),
            jumpable: false,
            resolved: false,
            color: idx === 2 ? '#e040fb' : '#00e676',
            label: `💀 死神收割 ${idx + 1}/3`,
            sourceId: boss.id,
          });
        });
        boss.x = dashTargets[2].x;
        boss.y = dashTargets[2].y;
        boss.speech = '💀 死神三連瞬斬收割！閃過第三斬即可大破綻反擊！';
        boss.speechTimer = 2.2;
        ctx.playSfx('whirlwind');
        ctx.addShake(13);
        boss.aiTimer = 2.45; // Generous counterattack punish window after dodging the 3-dash combo!
      }
    }
    return;
  }

  // ==================== HIDDEN MIRROR DUEL BOSS: MIMIC TEAR (FIGHT YOURSELF!) ====================
  if (boss.id === 'mimic_boss') {
    const mCls = boss.mimicClass ?? 'knight';
    const isRanged = mCls === 'mage' || mCls === 'archer';
    const moveSpd = boss.enraged ? 155 : 122;

    // Class-authentic spacing: Mage/Archer mirrors kite & strafe; Knight/Berserker mirrors close in!
    if (isRanged) {
      if (dist < 220) {
        boss.x -= (dx / Math.max(1, dist)) * moveSpd * dt;
        boss.y -= (dy / Math.max(1, dist)) * moveSpd * dt;
      } else if (dist > 390) {
        boss.x += (dx / Math.max(1, dist)) * moveSpd * dt;
        boss.y += (dy / Math.max(1, dist)) * moveSpd * dt;
      } else {
        const strafe = toPlayerAngle + Math.PI / 2;
        boss.x += Math.cos(strafe) * moveSpd * 0.75 * dt;
        boss.y += Math.sin(strafe) * moveSpd * 0.75 * dt;
      }
    } else if (dist > 90) {
      boss.x += (dx / Math.max(1, dist)) * moveSpd * dt;
      boss.y += (dy / Math.max(1, dist)) * moveSpd * dt;
    }
    boss.x = Math.max(140, Math.min(1560, boss.x));
    boss.y = Math.max(140, Math.min(1120, boss.y));

    boss.aiTimer -= dt;
    if (boss.aiTimer <= 0) {
      boss.attackIndex = (boss.attackIndex + 1) % 3;

      if (mCls === 'mage') {
        if (boss.attackIndex === 0) {
          // Mirror Mage: Homing Silver-Arcane Volley!
          const cnt = boss.enraged ? 5 : 3;
          for (let i = 0; i < cnt; i++) {
            const a = toPlayerAngle + (i - (cnt - 1) / 2) * 0.24;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x,
              y: boss.y,
              vx: Math.cos(a) * 320,
              vy: Math.sin(a) * 320,
              radius: 13,
              damage: Math.round(48 * dmgScale),
              color: '#e040fb',
              kind: 'hell_fireball',
              age: 0,
              maxAge: 2.8,
              pierceLeft: 0,
              hitIds: new Set(),
              homing: true,
            });
          }
          boss.speech = boss.enraged ? '🪞 鏡像奧術・五重追蹤銀炎彈！' : '🪞 鏡像法杖・三重銀炎彈！';
          boss.speechTimer = 2.0;
          ctx.playSfx('cast');
          boss.aiTimer = boss.enraged ? 1.75 : 2.1;
        } else if (boss.attackIndex === 1) {
          // Mirror Mage: Twin Meteor Rings (leave clear gaps!)
          for (let i = 0; i < (boss.enraged ? 3 : 2); i++) {
            const a = (i * Math.PI * 2) / 3 + boss.facing;
            const ox = i === 0 ? ctx.playerX : ctx.playerX + Math.cos(a) * 140;
            const oy = i === 0 ? ctx.playerY : ctx.playerY + Math.sin(a) * 140;
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'circle',
              x: ox,
              y: oy,
              radius: 95,
              elapsed: -i * 0.2,
              duration: 0.95,
              damage: Math.round(62 * dmgScale),
              jumpable: false,
              resolved: false,
              color: '#ce93d8',
              label: '🪞 鏡像隕星！',
              sourceId: boss.id,
            });
          }
          boss.speech = '🪞 銀汞隕星召喚！走位避開紫圈！';
          boss.speechTimer = 2.0;
          ctx.playSfx('fire_roar');
          boss.aiTimer = 2.15;
        } else {
          // Mirror Mage: Blink & Jumpable Silver Pulse Ring!
          const blinkA = toPlayerAngle + Math.PI * 0.72;
          boss.x = Math.max(180, Math.min(1520, ctx.playerX + Math.cos(blinkA) * 260));
          boss.y = Math.max(180, Math.min(1080, ctx.playerY + Math.sin(blinkA) * 260));
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 36,
            innerRadius: 36,
            maxRadius: 380,
            elapsed: 0,
            duration: 1.05,
            damage: Math.round(54 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#80d8ff',
            label: '🪞 鏡像衝擊環（可跳過）',
            sourceId: boss.id,
          });
          boss.speech = '🪞 鏡像閃現・銀波擴散！';
          boss.speechTimer = 2.0;
          ctx.playSfx('shockwave');
          boss.aiTimer = 2.0;
        }
      } else if (mCls === 'archer') {
        if (boss.attackIndex === 0) {
          // Mirror Archer: 5-Arrow Fan Volley!
          const cnt = boss.enraged ? 7 : 5;
          for (let i = 0; i < cnt; i++) {
            const a = toPlayerAngle + (i - (cnt - 1) / 2) * 0.16;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x,
              y: boss.y,
              vx: Math.cos(a) * 440,
              vy: Math.sin(a) * 440,
              radius: 9,
              damage: Math.round(44 * dmgScale),
              color: '#80f8ff',
              kind: 'arrow',
              age: 0,
              maxAge: 2.2,
              pierceLeft: 0,
              hitIds: new Set(),
            });
          }
          boss.speech = '🪞 鏡像散射箭雨！';
          boss.speechTimer = 1.8;
          ctx.playSfx('bow');
          boss.aiTimer = boss.enraged ? 1.65 : 2.0;
        } else if (boss.attackIndex === 1) {
          // Mirror Archer: Piercing Sniper Shot Telegraph Line!
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'line',
            x: boss.x,
            y: boss.y,
            radius: 26,
            width: 44,
            length: 560,
            angle: toPlayerAngle,
            elapsed: 0,
            duration: 0.85,
            damage: Math.round(68 * dmgScale),
            jumpable: false,
            resolved: false,
            color: '#00e5ff',
            label: '🪞 鏡像穿雲狙擊！',
            sourceId: boss.id,
          });
          boss.speech = '🪞 鎖定完成——接我鏡像穿雲箭！';
          boss.speechTimer = 1.9;
          ctx.playSfx('bow');
          boss.aiTimer = 2.0;
        } else {
          // Mirror Archer: Backflip Dash + Homing Arrows!
          const retreatA = toPlayerAngle + Math.PI;
          boss.x = Math.max(160, Math.min(1540, boss.x + Math.cos(retreatA) * 180));
          boss.y = Math.max(160, Math.min(1100, boss.y + Math.sin(retreatA) * 180));
          for (let i = -1; i <= 1; i++) {
            const a = toPlayerAngle + i * 0.35;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x,
              y: boss.y,
              vx: Math.cos(a) * 300,
              vy: Math.sin(a) * 300,
              radius: 10,
              damage: Math.round(46 * dmgScale),
              color: '#e040fb',
              kind: 'arrow',
              age: 0,
              maxAge: 2.6,
              pierceLeft: 0,
              hitIds: new Set(),
              homing: true,
            });
          }
          boss.speech = '🪞 疾風後撤・追蹤銀箭！';
          boss.speechTimer = 1.9;
          ctx.playSfx('bow');
          boss.aiTimer = 2.1;
        }
      } else {
        // Knight / Berserker Mirror Melee Duel!
        if (boss.attackIndex === 0) {
          // 2-Hit Forward Dash Cleave!
          const lunge = Math.min(130, Math.max(0, dist - 64));
          boss.x += Math.cos(toPlayerAngle) * lunge;
          boss.y += Math.sin(toPlayerAngle) * lunge;
          for (let hit = 0; hit < (boss.enraged ? 3 : 2); hit++) {
            ctx.telegraphs.push({
              id: nextTeleId(),
              kind: 'cone',
              x: boss.x,
              y: boss.y,
              radius: mCls === 'berserker' ? 168 : 150,
              angle: toPlayerAngle + (hit % 2 === 0 ? -0.14 : 0.14),
              arcSpread: mCls === 'berserker' ? 1.45 : 1.2,
              elapsed: -hit * 0.34,
              duration: 0.68,
              damage: Math.round((mCls === 'berserker' ? 60 : 52) * dmgScale),
              jumpable: false,
              resolved: false,
              color: mCls === 'berserker' ? '#ff7043' : '#80d8ff',
              label: mCls === 'berserker' ? '🪞 鏡像狂斧連斬！' : '🪞 鏡像騎士連斬！',
              sourceId: boss.id,
            });
          }
          boss.speech = mCls === 'berserker' ? '🪞 接我鏡像狂戰重斧連劈！' : '🪞 接我鏡像聖劍連斬！';
          boss.speechTimer = 1.9;
          ctx.playSfx('whirlwind');
          boss.aiTimer = boss.enraged ? 1.85 : 2.15;
        } else if (boss.attackIndex === 1) {
          // Signature Jumpable Shockwave Slam (Sword-Qi / Earthshatter)!
          ctx.telegraphs.push({
            id: nextTeleId(),
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            radius: 34,
            innerRadius: 34,
            maxRadius: 360,
            elapsed: 0,
            duration: 1.0,
            damage: Math.round(58 * dmgScale),
            jumpable: true,
            resolved: false,
            color: '#e040fb',
            label: '🪞 鏡像碎地波（跳躍閃避！）',
            sourceId: boss.id,
          });
          boss.speech = '🪞 鏡像戰技・銀汞衝擊波！快跳！';
          boss.speechTimer = 2.0;
          ctx.playSfx('shockwave');
          ctx.addShake(8);
          boss.aiTimer = 2.05;
        } else {
          // Mid-Range Silver Sword-Qi / Axe-Wave Crescent!
          const waves = boss.enraged ? 3 : 2;
          for (let i = 0; i < waves; i++) {
            const a = toPlayerAngle + (i - (waves - 1) / 2) * 0.28;
            ctx.projectiles.push({
              id: nextBossProjId(),
              fromPlayer: false,
              x: boss.x,
              y: boss.y,
              vx: Math.cos(a) * 350,
              vy: Math.sin(a) * 350,
              radius: 16,
              damage: Math.round(52 * dmgScale),
              color: '#80f8ff',
              kind: 'death_wave',
              age: 0,
              maxAge: 2.0,
              pierceLeft: 1,
              hitIds: new Set(),
            });
          }
          boss.speech = '🪞 銀汞劍氣斬波！趁空隙反擊！';
          boss.speechTimer = 1.9;
          ctx.playSfx('sword');
          boss.aiTimer = 2.15;
        }
      }
    }
  }
}
