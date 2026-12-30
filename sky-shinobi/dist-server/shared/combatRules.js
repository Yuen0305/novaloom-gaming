import { BUILDING_BY_ID, CLASSES, MYTHIC_RELIC, NINJAS, NINJA_BY_ID, SOUL_BOARD_NODES, SOUL_NODE_BY_ID, WEAPONS, WEAPON_BY_ID, emptyRuneBag, } from './catalog.js';
export function createStarterSave(playerName = '浮空見習忍') {
    const starterNinjas = NINJAS.filter((n) => n.starter);
    const ownedNinjas = {};
    for (const n of starterNinjas) {
        const starterWeapon = WEAPONS.find((w) => w.classId === n.classId && w.starter) ??
            WEAPONS.find((w) => w.classId === n.classId);
        ownedNinjas[n.id] = {
            ninjaId: n.id,
            // Give S2 unlocked on starter heroes so players can experience S1+S2 right away!
            unlockedNodes: ['n_start', 'n1_s2'],
            limitBreak: 0,
            affinity: 40,
            awakened: false,
            equippedWeaponId: starterWeapon.id,
        };
    }
    return {
        version: 1,
        playerName,
        rank: 1,
        gems: 300, // Enough for an instant 10+1 summon!
        gold: 2400,
        runes: {
            red: 45,
            blue: 45,
            green: 45,
            yellow: 45,
            purple: 45,
            orange: 45,
            rainbow: 3,
        },
        partyIds: starterNinjas.map((n) => n.id),
        ownedNinjas,
        ownedWeaponIds: WEAPONS.filter((w) => w.starter).map((w) => w.id),
        buildings: [
            { slotIndex: 0, typeId: 'main_shrine', level: 1 },
            { slotIndex: 1, typeId: 'gold_mine', level: 1 },
            { slotIndex: 2, typeId: 'tea_house', level: 1 },
        ],
        questProgress: {},
        pityCounter: 0,
        totalSummons: 0,
        newbieMythicRolled: false,
        hasMythicRelic: false,
        lastMineCollectMs: Date.now(),
        coopClears: 0,
    };
}
export function getVillageBonusesForClass(save, classId) {
    const totals = { hpPct: 0, spPct: 0, atkPct: 0, defPct: 0, critPct: 0 };
    for (const b of save.buildings) {
        const def = BUILDING_BY_ID[b.typeId];
        if (!def)
            continue;
        if (def.targetClass !== 'all' && def.targetClass !== classId)
            continue;
        totals.hpPct += (def.statPerLevel.hpPct || 0) * b.level;
        totals.spPct += (def.statPerLevel.spPct || 0) * b.level;
        totals.atkPct += (def.statPerLevel.atkPct || 0) * b.level;
        totals.defPct += (def.statPerLevel.defPct || 0) * b.level;
        totals.critPct += (def.statPerLevel.critPct || 0) * b.level;
    }
    return totals;
}
export function computeNinjaStats(save, ninjaId) {
    const def = NINJA_BY_ID[ninjaId];
    const owned = save.ownedNinjas[ninjaId];
    if (!def || !owned) {
        return {
            level: 1,
            maxHp: 450,
            maxSp: 120,
            atk: 180,
            def: 90,
            crit: 100,
            spPerHit: 6,
            healBonusPct: 0,
            s2Unlocked: true,
            hasMythicAura: false,
        };
    }
    const classMeta = CLASSES[def.classId];
    const weapon = WEAPON_BY_ID[owned.equippedWeaponId];
    let hp = def.baseStats.hp;
    let sp = def.baseStats.sp;
    let atk = def.baseStats.atk;
    let defense = def.baseStats.def;
    let crit = def.baseStats.crit;
    let s2Unlocked = false;
    let awakened = owned.awakened;
    for (const nodeId of owned.unlockedNodes) {
        const node = SOUL_NODE_BY_ID[nodeId];
        if (!node)
            continue;
        if (node.kind === 'hp')
            hp += node.value;
        else if (node.kind === 'sp')
            sp += node.value;
        else if (node.kind === 'atk')
            atk += node.value;
        else if (node.kind === 'def')
            defense += node.value;
        else if (node.kind === 'crit')
            crit += node.value;
        else if (node.kind === 's2_unlock')
            s2Unlocked = true;
        else if (node.kind === 'awakening')
            awakened = true;
    }
    // Awakening grants +15% all base stats (classic Shironeko Friendship Awakening!)
    if (awakened) {
        hp = Math.round(hp * 1.15);
        sp = Math.round(sp * 1.12);
        atk = Math.round(atk * 1.15);
        defense = Math.round(defense * 1.15);
        crit = Math.round(crit * 1.15);
    }
    // Limit break (0..4) adds +6% per LB
    const lbMult = 1 + owned.limitBreak * 0.06;
    hp = Math.round(hp * lbMult);
    sp = Math.round(sp * lbMult);
    atk = Math.round(atk * lbMult);
    defense = Math.round(defense * lbMult);
    crit = Math.round(crit * lbMult);
    // Weapon flat + passive bonuses
    if (weapon) {
        atk += weapon.atk;
        defense += weapon.def;
        crit += weapon.crit;
        if (weapon.atkPctBonus) {
            atk = Math.round(atk * (1 + weapon.atkPctBonus / 100));
        }
    }
    // Floating Ninja Village permanent building buffs
    const town = getVillageBonusesForClass(save, def.classId);
    const mythicPct = save.hasMythicRelic ? MYTHIC_RELIC.statBoostPct : 0;
    hp = Math.round(hp * (1 + (town.hpPct + mythicPct) / 100));
    sp = Math.round(sp * (1 + (town.spPct + mythicPct) / 100));
    atk = Math.round(atk * (1 + (town.atkPct + mythicPct) / 100));
    defense = Math.round(defense * (1 + (town.defPct + mythicPct) / 100));
    crit = Math.round(crit * (1 + (town.critPct + mythicPct) / 100));
    // Level 1..100 mapped cleanly from unlocked Soul Board nodes (24 nodes -> Lv 100, +5 per Limit Break -> Lv 120)
    const unlockedCount = Math.max(1, owned.unlockedNodes.length);
    const baseLevel = Math.min(100, Math.round(1 + ((unlockedCount - 1) / (SOUL_BOARD_NODES.length - 1)) * 99));
    const level = baseLevel + owned.limitBreak * 5;
    return {
        level,
        maxHp: hp,
        maxSp: sp,
        atk,
        def: defense,
        crit,
        spPerHit: classMeta.spPerHit + (weapon?.spRecoveryBonus || 0),
        healBonusPct: weapon?.healBonusPct || 0,
        s2Unlocked,
        hasMythicAura: save.hasMythicRelic,
    };
}
// ==================== DAMAGE & MATCHUP FORMULA ====================
export function getDamageTypeMultiplier(primary, secondary, enemy) {
    const types = secondary ? [primary, secondary] : [primary];
    // If any of the ninja's damage types hits weakness, trigger WEAK (1.5x)
    for (const t of types) {
        if (enemy.weakness.includes(t))
            return { mult: 1.5, label: 'WEAK' };
    }
    // If all types are resisted, trigger RESIST (0.55x)
    if (types.every((t) => enemy.resist.includes(t))) {
        return { mult: 0.55, label: 'RESIST' };
    }
    return { mult: 1.0, label: '' };
}
export function getElementMultiplier(atkEl, defEl) {
    if (atkEl === 'none' || defEl === 'none')
        return 1.0;
    if ((atkEl === 'water' && defEl === 'fire') ||
        (atkEl === 'fire' && defEl === 'thunder') ||
        (atkEl === 'thunder' && defEl === 'water')) {
        return 1.3;
    }
    return 1.0;
}
export function calculateDamage(params) {
    const rand = params.rng ?? Math.random;
    const { mult: typeMult, label: matchup } = getDamageTypeMultiplier(params.damageType, params.secondaryDamageType, params.enemy);
    const elMult = getElementMultiplier(params.element, params.enemy.element);
    const buffMult = 1 + (params.atkBuffPct || 0) / 100;
    const chargeMult = params.charged ? 1.45 : 1.0;
    const critChance = Math.min(0.75, 0.1 + params.crit / 600);
    const isCrit = rand() < critChance;
    const critMult = isCrit ? 1.65 : 1.0;
    const variance = 0.94 + rand() * 0.12;
    const raw = params.atk * params.powerMult * typeMult * elMult * buffMult * chargeMult * critMult * variance;
    return {
        damage: Math.max(1, Math.round(raw)),
        isCrit,
        matchup,
    };
}
/**
 * Core Shironeko i-frame & Red-Flash Dangerous Attack (DA) check:
 * - Flick Dodge ('dodge') evades EVERYTHING including Red-Flash DA!
 * - Skill i-frames ('s1' / 's2') evade normal yellow attacks, EXCEPT Red-Flash DA pierces skill i-frames!
 * - Lancer Just Guard blocks normal attacks & triggers SP refill, while DA requires dodge!
 */
export function resolveIncomingEnemyHit(params) {
    if (params.action === 'dodge') {
        return { outcome: 'evaded_dodge', finalDamage: 0, spGain: 0, interruptSkill: false };
    }
    if (!params.isDangerousAttack && (params.action === 's1' || params.action === 's2')) {
        return { outcome: 'evaded_skill', finalDamage: 0, spGain: 0, interruptSkill: false };
    }
    if (!params.isDangerousAttack && params.action === 'guard' && params.justGuardWindow) {
        return { outcome: 'just_guard', finalDamage: 0, spGain: 45, interruptSkill: false };
    }
    if (params.shieldHits > 0) {
        return { outcome: 'shield_blocked', finalDamage: 0, spGain: 0, interruptSkill: false };
    }
    const defMitigation = Math.max(0.32, 1 - params.playerDef / (params.playerDef + 260));
    const guardReduce = params.action === 'guard' && !params.isDangerousAttack ? 0.35 : 1.0;
    const daBonus = params.isDangerousAttack ? 1.35 : 1.0;
    const finalDamage = Math.max(8, Math.round(params.rawDamage * defMitigation * guardReduce * daBonus));
    return {
        outcome: 'hit',
        finalDamage,
        spGain: 0,
        interruptSkill: params.isDangerousAttack && (params.action === 's1' || params.action === 's2'),
    };
}
// ==================== SOUL BOARD & VILLAGE OPERATIONS ====================
export function canUnlockSoulNode(save, ninjaId, nodeId) {
    const owned = save.ownedNinjas[ninjaId];
    const node = SOUL_NODE_BY_ID[nodeId];
    if (!owned || !node)
        return { ok: false, reason: '無效節點' };
    if (owned.unlockedNodes.includes(nodeId))
        return { ok: false, reason: '已點亮' };
    const parentMet = node.parentIds.length === 0 || node.parentIds.some((pid) => owned.unlockedNodes.includes(pid));
    if (!parentMet)
        return { ok: false, reason: '請先點亮相鄰前置節點' };
    if (node.kind === 'awakening' && owned.affinity < 200) {
        return { ok: false, reason: `需要親密度 200（目前 ${owned.affinity}，可在忍村點擊或通關提升）` };
    }
    if (save.gold < node.goldCost)
        return { ok: false, reason: '忍幣不足' };
    for (const [color, cost] of Object.entries(node.runeCost)) {
        if ((save.runes[color] || 0) < (cost || 0)) {
            return { ok: false, reason: '忍玉不足' };
        }
    }
    return { ok: true };
}
export function unlockSoulNode(save, ninjaId, nodeId) {
    const check = canUnlockSoulNode(save, ninjaId, nodeId);
    if (!check.ok)
        return false;
    const owned = save.ownedNinjas[ninjaId];
    const node = SOUL_NODE_BY_ID[nodeId];
    save.gold -= node.goldCost;
    for (const [color, cost] of Object.entries(node.runeCost)) {
        save.runes[color] = Math.max(0, (save.runes[color] || 0) - (cost || 0));
    }
    owned.unlockedNodes.push(nodeId);
    if (node.kind === 'awakening')
        owned.awakened = true;
    return true;
}
export function getBuildingUpgradeCost(typeId, currentLevel) {
    const def = BUILDING_BY_ID[typeId];
    const nextLv = currentLevel + 1;
    return {
        gold: Math.round(def.baseGoldCost * Math.pow(1.45, nextLv - 1)),
        runeColor: def.runeColor,
        runeAmount: Math.round(def.baseRuneCost * Math.pow(1.35, nextLv - 1)),
    };
}
export function buildOrUpgradeVillageSlot(save, slotIndex, typeId) {
    const def = BUILDING_BY_ID[typeId];
    if (!def)
        return { ok: false, reason: '無效建築' };
    const existing = save.buildings.find((b) => b.slotIndex === slotIndex);
    if (existing && existing.typeId !== typeId) {
        return { ok: false, reason: '該空地已有建築' };
    }
    const currentLv = existing ? existing.level : 0;
    if (currentLv >= def.maxLevel)
        return { ok: false, reason: '已達最高等級' };
    const cost = getBuildingUpgradeCost(typeId, currentLv);
    if (save.gold < cost.gold)
        return { ok: false, reason: '忍幣不足' };
    if ((save.runes[cost.runeColor] || 0) < cost.runeAmount)
        return { ok: false, reason: '忍玉不足' };
    save.gold -= cost.gold;
    save.runes[cost.runeColor] -= cost.runeAmount;
    if (existing) {
        existing.level += 1;
    }
    else {
        save.buildings.push({ slotIndex, typeId, level: 1 });
    }
    return { ok: true };
}
export const CHAR_SINGLE_COST = 25;
export const CHAR_MULTI_COST = 250; // 10+1!
export const WEAPON_SINGLE_COST = 15;
export const WEAPON_MULTI_COST = 150; // 10+1!
export function performGachaSummon(save, banner, count, rng = Math.random) {
    const cost = banner === 'ninja'
        ? count === 11
            ? CHAR_MULTI_COST
            : CHAR_SINGLE_COST
        : count === 11
            ? WEAPON_MULTI_COST
            : WEAPON_SINGLE_COST;
    if (save.gems < cost)
        return { ok: false, reason: '忍鑽不足！通關或拿 3 皇冠即可獲得大量免費忍鑽', results: [] };
    save.gems -= cost;
    const pool4 = banner === 'ninja' ? NINJAS.filter((n) => n.rarity === 4) : WEAPONS.filter((w) => w.rarity === 4);
    const pool3 = banner === 'ninja' ? NINJAS.filter((n) => n.rarity === 3) : WEAPONS.filter((w) => w.rarity === 3);
    const results = [];
    let gotStar4 = false;
    for (let i = 0; i < count; i++) {
        save.pityCounter += 1;
        save.totalSummons += 1;
        // Snappy web rate: 16% ★4 base, guaranteed ★4 on last slot of 10+1 or pity >= 10!
        const forceStar4 = save.pityCounter >= 10 || (count === 11 && i === count - 1 && !gotStar4);
        const isStar4 = forceStar4 || rng() < 0.16;
        if (isStar4) {
            gotStar4 = true;
            save.pityCounter = 0;
        }
        const pool = isStar4 ? pool4 : pool3;
        const picked = pool[Math.floor(rng() * pool.length)];
        if (banner === 'ninja') {
            const existing = save.ownedNinjas[picked.id];
            if (!existing) {
                const defaultWep = WEAPONS.find((w) => w.classId === picked.classId && w.starter) ??
                    WEAPONS.find((w) => w.classId === picked.classId);
                save.ownedNinjas[picked.id] = {
                    ninjaId: picked.id,
                    unlockedNodes: ['n_start', 'n1_s2'],
                    limitBreak: 0,
                    affinity: 40,
                    awakened: false,
                    equippedWeaponId: defaultWep.id,
                };
                results.push({
                    kind: 'ninja',
                    id: picked.id,
                    nameZh: picked.nameZh,
                    rarity: picked.rarity,
                    isNew: true,
                    rainbowConverted: 0,
                });
            }
            else {
                const rainbow = picked.rarity === 4 ? 3 : 1;
                save.runes.rainbow = (save.runes.rainbow || 0) + rainbow;
                if (picked.rarity === 4 && existing.limitBreak < 4) {
                    existing.limitBreak += 1;
                }
                results.push({
                    kind: 'ninja',
                    id: picked.id,
                    nameZh: picked.nameZh,
                    rarity: picked.rarity,
                    isNew: false,
                    rainbowConverted: rainbow,
                });
            }
        }
        else {
            const isNew = !save.ownedWeaponIds.includes(picked.id);
            if (isNew) {
                save.ownedWeaponIds.push(picked.id);
            }
            else {
                save.runes.rainbow = (save.runes.rainbow || 0) + (picked.rarity === 4 ? 2 : 1);
            }
            results.push({
                kind: 'weapon',
                id: picked.id,
                nameZh: picked.nameZh,
                rarity: picked.rarity,
                isNew,
                rainbowConverted: isNew ? 0 : picked.rarity === 4 ? 2 : 1,
            });
        }
    }
    return { ok: true, results };
}
export function addRunes(bag, delta) {
    const base = emptyRuneBag();
    for (const k of Object.keys(base)) {
        bag[k] = (bag[k] || 0) + (delta[k] || 0);
    }
}
