import { CLASSES, ENEMIES, NINJA_BY_ID, QUEST_BY_ID } from '../shared/catalog.js';
import { calculateDamage, resolveIncomingEnemyHit } from '../shared/combatRules.js';
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(existing) {
    for (let tries = 0; tries < 50; tries++) {
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
        }
        if (!existing.has(code))
            return code;
    }
    return `SN${Date.now().toString(36).slice(-4).toUpperCase()}`;
}
export class ShinobiCoopManager {
    rooms = new Map();
    wsToPlayer = new Map();
    nextPlayerSeq = 1;
    handleMessage(ws, raw) {
        const socket = ws;
        let msg;
        try {
            msg = JSON.parse(raw);
        }
        catch {
            this.send(socket, { type: 'error', code: 'BAD_JSON', message: '無效訊息格式' });
            return;
        }
        switch (msg.type) {
            case 'list_rooms':
                this.send(socket, { type: 'room_list', rooms: this.getPublicRooms() });
                break;
            case 'create_room':
                this.createRoom(socket, msg.questId, msg.isPublic, msg.loadout);
                break;
            case 'join_room':
                this.joinRoom(socket, msg.roomCode, msg.loadout);
                break;
            case 'update_loadout':
                this.updateLoadout(socket, msg.loadout);
                break;
            case 'select_quest':
                this.selectQuest(socket, msg.questId);
                break;
            case 'set_ready':
                this.setReady(socket, msg.ready);
                break;
            case 'start_battle':
                this.startBattle(socket);
                break;
            case 'leave_room':
                this.handleDisconnect(socket);
                break;
            case 'battle_input':
                this.handleBattleInput(socket, msg);
                break;
            case 'send_stamp':
                this.handleStamp(socket, msg.stampId);
                break;
        }
    }
    handleDisconnect(ws) {
        const socket = ws;
        const ref = this.wsToPlayer.get(socket);
        if (!ref)
            return;
        this.wsToPlayer.delete(socket);
        const room = this.rooms.get(ref.roomCode);
        if (!room)
            return;
        const leaving = room.players.get(ref.playerId);
        room.players.delete(ref.playerId);
        if (room.players.size === 0) {
            if (room.tickHandle)
                clearInterval(room.tickHandle);
            this.rooms.delete(room.code);
            return;
        }
        if (leaving?.isHost) {
            const nextHost = room.players.values().next().value;
            if (nextHost) {
                nextHost.isHost = true;
                nextHost.ready = true;
            }
        }
        this.broadcastRoomState(room);
    }
    dispose() {
        for (const room of this.rooms.values()) {
            if (room.tickHandle)
                clearInterval(room.tickHandle);
        }
        this.rooms.clear();
        this.wsToPlayer.clear();
    }
    getPublicRooms() {
        const list = [];
        for (const room of this.rooms.values()) {
            if (!room.isPublic || room.phase !== 'lobby')
                continue;
            const host = Array.from(room.players.values()).find((p) => p.isHost) ?? room.players.values().next().value;
            const quest = QUEST_BY_ID[room.questId] ?? QUEST_BY_ID.coop_1;
            list.push({
                roomCode: room.code,
                hostName: host?.displayName || '忍者隊長',
                questId: quest.id,
                questNameZh: quest.nameZh,
                stars: quest.stars,
                playerCount: room.players.size,
                maxPlayers: 4,
                phase: room.phase,
                isPublic: room.isPublic,
            });
        }
        return list;
    }
    createRoom(socket, questId, isPublic, loadout) {
        this.handleDisconnect(socket);
        const quest = QUEST_BY_ID[questId] ?? QUEST_BY_ID.coop_1;
        const code = generateRoomCode(new Set(this.rooms.keys()));
        const playerId = `p_${this.nextPlayerSeq++}`;
        const simPlayer = this.makeSimPlayer(socket, playerId, loadout, true);
        const room = {
            code,
            questId: quest.id,
            isPublic,
            phase: 'lobby',
            players: new Map([[playerId, simPlayer]]),
            zoneIndex: 0,
            elapsedSec: 0,
            enemies: [],
            crates: [],
            switches: [],
            traps: [],
            events: [],
            nextVfxId: 1,
            tickHandle: null,
            lastTickMs: Date.now(),
        };
        this.rooms.set(code, room);
        this.wsToPlayer.set(socket, { roomCode: code, playerId });
        this.send(socket, {
            type: 'room_joined',
            roomCode: room.code,
            playerId,
            questId: room.questId,
            isPublic: room.isPublic,
            players: this.serializeSlots(room),
            phase: room.phase,
        });
    }
    joinRoom(socket, rawCode, loadout) {
        const code = rawCode.trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
            this.send(socket, { type: 'error', code: 'ROOM_NOT_FOUND', message: `找不到房間 ${code}` });
            return;
        }
        if (room.phase !== 'lobby') {
            this.send(socket, { type: 'error', code: 'ALREADY_STARTED', message: '該協力房間已出發戰鬥中' });
            return;
        }
        if (room.players.size >= 4) {
            this.send(socket, { type: 'error', code: 'ROOM_FULL', message: '房間已滿 4 人' });
            return;
        }
        this.handleDisconnect(socket);
        const playerId = `p_${this.nextPlayerSeq++}`;
        const simPlayer = this.makeSimPlayer(socket, playerId, loadout, false);
        room.players.set(playerId, simPlayer);
        this.wsToPlayer.set(socket, { roomCode: code, playerId });
        this.send(socket, {
            type: 'room_joined',
            roomCode: room.code,
            playerId,
            questId: room.questId,
            isPublic: room.isPublic,
            players: this.serializeSlots(room),
            phase: room.phase,
        });
        this.broadcastRoomState(room);
    }
    updateLoadout(socket, loadout) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx)
            return;
        ctx.player.loadout = loadout;
        ctx.player.displayName = loadout.displayName;
        ctx.player.ninjaId = loadout.ninjaId;
        ctx.player.weaponId = loadout.weaponId;
        ctx.player.maxHp = loadout.stats.maxHp;
        ctx.player.hp = loadout.stats.maxHp;
        ctx.player.maxSp = loadout.stats.maxSp;
        ctx.player.sp = loadout.stats.maxSp;
        ctx.player.hasMythicAura = loadout.stats.hasMythicAura;
        this.broadcastRoomState(ctx.room);
    }
    selectQuest(socket, questId) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx || !ctx.player.isHost || ctx.room.phase !== 'lobby')
            return;
        if (!QUEST_BY_ID[questId])
            return;
        ctx.room.questId = questId;
        this.broadcastRoomState(ctx.room);
    }
    setReady(socket, ready) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx || ctx.room.phase !== 'lobby')
            return;
        ctx.player.ready = ready;
        this.broadcastRoomState(ctx.room);
    }
    startBattle(socket) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx || !ctx.player.isHost || ctx.room.phase !== 'lobby')
            return;
        const room = ctx.room;
        const quest = QUEST_BY_ID[room.questId] ?? QUEST_BY_ID.coop_1;
        room.phase = 'playing';
        room.zoneIndex = 0;
        room.elapsedSec = 0;
        room.events = [];
        this.loadZone(room, quest, 0);
        this.broadcastRoomState(room);
        room.lastTickMs = Date.now();
        if (room.tickHandle)
            clearInterval(room.tickHandle);
        room.tickHandle = setInterval(() => this.tickRoom(room), 50); // 20Hz authoritative
        this.broadcastSnapshot(room, 'playing');
    }
    loadZone(room, quest, zoneIndex) {
        const zone = quest.zones[zoneIndex];
        room.zoneIndex = zoneIndex;
        const pList = Array.from(room.players.values());
        pList.forEach((p, idx) => {
            const offset = (idx - (pList.length - 1) / 2) * 2.2;
            p.x = zone.spawnX + offset;
            p.z = zone.spawnZ;
            p.yaw = Math.PI;
            if (zoneIndex === 0) {
                p.hp = p.maxHp;
                p.sp = p.maxSp;
                p.alive = true;
                p.downed = false;
                p.reviveProgress = 0;
                p.shieldHits = 0;
                p.atkBuffPct = 0;
                p.spdBuffPct = 0;
                p.buffTimer = 0;
                p.hotTimer = 0;
            }
            else if (p.downed) {
                // Auto-revive downed teammate at 40% HP on zone transition
                p.downed = false;
                p.alive = true;
                p.hp = Math.round(p.maxHp * 0.4);
                p.reviveProgress = 0;
            }
            p.action = 'idle';
            p.actionTimer = 0;
            p.activeSkill = null;
        });
        // Scale enemy HP slightly by player count so 1P..4P all feel great
        const playerHpScale = 1 + (pList.length - 1) * 0.55;
        room.enemies = zone.enemies.map((sp, i) => {
            const arch = ENEMIES[sp.archetype];
            const scale = sp.levelScale ?? 1.0;
            const maxHp = Math.round(arch.maxHp * scale * playerHpScale);
            return {
                id: `e_${zoneIndex}_${i}`,
                archetype: sp.archetype,
                x: sp.x,
                z: sp.z,
                yaw: 0,
                hp: maxHp,
                maxHp,
                alive: true,
                state: 'idle',
                telegraphRatio: 0,
                telegraphRadius: arch.attackRange,
                targetX: sp.x,
                targetZ: sp.z,
                attackCooldown: 1.0 + Math.random() * 0.8,
                windupDuration: 0.9,
                windupElapsed: 0,
                levelScale: scale,
            };
        });
        room.crates = zone.crates.map((c) => ({ ...c, broken: false }));
        room.switches = zone.switches.map((s) => ({ ...s, pressed: false }));
        room.traps = zone.traps.map((t) => ({ ...t, active: false, damageTickCooldown: 0 }));
    }
    handleBattleInput(socket, msg) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx || ctx.room.phase !== 'playing')
            return;
        const { room, player } = ctx;
        if (player.downed || !player.alive)
            return;
        player.inputMoveX = Math.max(-1, Math.min(1, msg.moveX || 0));
        player.inputMoveZ = Math.max(-1, Math.min(1, msg.moveZ || 0));
        const ninjaDef = NINJA_BY_ID[player.ninjaId];
        const classMeta = ninjaDef ? CLASSES[ninjaDef.classId] : CLASSES.katana;
        // Holding Guard (Lancer Just Guard) / Holding Revive (Healer)
        if (msg.holdingGuard && classMeta.canJustGuard && !player.activeSkill && player.action !== 'dodge') {
            if (!player.holdingGuard) {
                player.guardStartAt = room.elapsedSec;
            }
            player.holdingGuard = true;
            player.action = 'guard';
        }
        else {
            player.holdingGuard = false;
            if (player.action === 'guard')
                player.action = 'idle';
        }
        player.holdingRevive = Boolean(msg.holdingRevive && classMeta.canRevive);
        // Dodge Flick
        if (msg.dodge && player.dodgeCooldown <= 0) {
            player.action = 'dodge';
            player.actionTimer = 0.36;
            player.dodgeCooldown = 0.55;
            player.activeSkill = null;
            const dx = msg.dodgeDirX ?? (Math.abs(player.inputMoveX) > 0.1 ? player.inputMoveX : Math.sin(player.yaw));
            const dz = msg.dodgeDirZ ?? (Math.abs(player.inputMoveZ) > 0.1 ? player.inputMoveZ : Math.cos(player.yaw));
            const len = Math.hypot(dx, dz) || 1;
            player.dodgeDirX = dx / len;
            player.dodgeDirZ = dz / len;
            player.yaw = Math.atan2(player.dodgeDirX, player.dodgeDirZ);
            this.pushEvent(room, {
                kind: 'dodge',
                x: player.x,
                z: player.z,
                color: '#e2e8f0',
                playerId: player.playerId,
            });
            return;
        }
        // Skill 1 or Skill 2
        if (msg.skill && ninjaDef && !player.activeSkill && player.action !== 'dodge') {
            const skill = msg.skill === 1 ? ninjaDef.s1 : ninjaDef.s2;
            if (msg.skill === 2 && !player.loadout.stats.s2Unlocked)
                return;
            if (player.sp >= skill.spCost) {
                player.sp -= skill.spCost;
                player.action = msg.skill === 1 ? 's1' : 's2';
                player.actionTimer = skill.duration;
                player.activeSkill = skill;
                player.skillTickAccum = 0;
                player.skillTicksDone = 0;
                this.applySkillStartEffects(room, player, skill);
                this.pushEvent(room, {
                    kind: 'skill',
                    x: player.x,
                    z: player.z,
                    color: skill.color,
                    tag: skill.nameZh,
                    vfxType: skill.vfxType,
                    radius: skill.radius,
                    playerId: player.playerId,
                });
            }
            return;
        }
        // Normal Attack Tap
        if (msg.attack && ninjaDef && !player.activeSkill && player.action !== 'dodge' && player.attackCooldown <= 0) {
            player.attackCooldown = classMeta.attackCooldown / (1 + (player.spdBuffPct || 0) / 150);
            player.action = 'attack';
            player.actionTimer = 0.24;
            player.comboStep = (player.comboStep % classMeta.comboHits) + 1;
            this.executeNormalAttack(room, player);
        }
    }
    handleStamp(socket, stampId) {
        const ctx = this.getPlayerCtx(socket);
        if (!ctx)
            return;
        const msg = {
            type: 'stamp_broadcast',
            playerId: ctx.player.playerId,
            displayName: ctx.player.displayName,
            stampId,
        };
        for (const p of ctx.room.players.values()) {
            this.send(p.ws, msg);
        }
    }
    applySkillStartEffects(room, caster, skill) {
        if (skill.dashDistance) {
            const nx = caster.x + Math.sin(caster.yaw) * skill.dashDistance;
            const nz = caster.z + Math.cos(caster.yaw) * skill.dashDistance;
            const quest = QUEST_BY_ID[room.questId] ?? QUEST_BY_ID.coop_1;
            const zone = quest.zones[room.zoneIndex];
            caster.x = Math.max(-zone.width / 2 + 1.2, Math.min(zone.width / 2 - 1.2, nx));
            caster.z = Math.max(-zone.depth / 2 + 1.2, Math.min(zone.depth / 2 - 1.2, nz));
        }
        const healMult = 1 + (caster.loadout.stats.healBonusPct || 0) / 100;
        const applyPartySupport = Boolean(skill.healPct || skill.hotPctPerSec);
        if (applyPartySupport) {
            for (const ally of room.players.values()) {
                if (!ally.alive || ally.downed)
                    continue;
                const dist = Math.hypot(ally.x - caster.x, ally.z - caster.z);
                if (dist <= skill.radius + 3.5) {
                    if (skill.healPct) {
                        const healAmt = Math.round((ally.maxHp * skill.healPct) / 100 * healMult);
                        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                        this.pushEvent(room, {
                            kind: 'heal',
                            x: ally.x,
                            z: ally.z,
                            color: '#2dd4bf',
                            value: healAmt,
                            playerId: ally.playerId,
                        });
                    }
                    if (skill.hotPctPerSec && skill.hotDuration) {
                        ally.hotPctPerSec = Math.max(ally.hotPctPerSec, skill.hotPctPerSec * healMult);
                        ally.hotTimer = Math.max(ally.hotTimer, skill.hotDuration);
                    }
                    if (skill.shieldHits) {
                        ally.shieldHits = Math.max(ally.shieldHits, skill.shieldHits);
                    }
                    if (skill.atkBuffPct && skill.buffDuration) {
                        ally.atkBuffPct = Math.max(ally.atkBuffPct, skill.atkBuffPct);
                        ally.buffTimer = Math.max(ally.buffTimer, skill.buffDuration);
                    }
                }
            }
        }
        else {
            if (skill.shieldHits)
                caster.shieldHits = Math.max(caster.shieldHits, skill.shieldHits);
            if (skill.atkBuffPct && skill.buffDuration) {
                caster.atkBuffPct = Math.max(caster.atkBuffPct, skill.atkBuffPct);
                caster.buffTimer = Math.max(caster.buffTimer, skill.buffDuration);
            }
            if (skill.spdBuffPct && skill.buffDuration) {
                caster.spdBuffPct = Math.max(caster.spdBuffPct, skill.spdBuffPct);
                caster.buffTimer = Math.max(caster.buffTimer, skill.buffDuration);
            }
        }
    }
    executeNormalAttack(room, player) {
        const ninjaDef = NINJA_BY_ID[player.ninjaId];
        if (!ninjaDef)
            return;
        const classMeta = CLASSES[ninjaDef.classId];
        // Auto-target nearest alive enemy within range + 2.5m
        let nearest = null;
        let bestDist = classMeta.attackRange + 2.5;
        for (const e of room.enemies) {
            if (!e.alive)
                continue;
            const d = Math.hypot(e.x - player.x, e.z - player.z);
            if (d < bestDist) {
                bestDist = d;
                nearest = e;
            }
        }
        if (nearest) {
            player.yaw = Math.atan2(nearest.x - player.x, nearest.z - player.z);
        }
        // Break nearby crates
        for (const c of room.crates) {
            if (c.broken)
                continue;
            if (Math.hypot(c.x - player.x, c.z - player.z) <= classMeta.attackRange + 1.2) {
                c.broken = true;
                this.applyCrateDrop(room, player, c);
            }
        }
        // Hit enemies in attack range
        let hitAny = false;
        const comboMult = player.comboStep === classMeta.comboHits ? 1.45 : 0.92;
        for (const e of room.enemies) {
            if (!e.alive)
                continue;
            const arch = ENEMIES[e.archetype];
            const d = Math.hypot(e.x - player.x, e.z - player.z);
            if (d <= classMeta.attackRange + arch.radius) {
                hitAny = true;
                const res = calculateDamage({
                    atk: player.loadout.stats.atk,
                    crit: player.loadout.stats.crit,
                    powerMult: comboMult,
                    damageType: classMeta.damageType,
                    secondaryDamageType: classMeta.secondaryDamageType,
                    element: ninjaDef.element,
                    enemy: arch,
                    atkBuffPct: player.atkBuffPct,
                });
                e.hp = Math.max(0, e.hp - res.damage);
                if (e.hp <= 0)
                    e.alive = false;
                this.pushEvent(room, {
                    kind: 'hit',
                    x: e.x,
                    z: e.z,
                    color: res.isCrit ? '#facc15' : classMeta.color,
                    value: res.damage,
                    tag: res.matchup || (res.isCrit ? 'CRIT' : undefined),
                    playerId: player.playerId,
                });
                if (!classMeta.isRanged) {
                    // Melee cleave hits all nearby
                    continue;
                }
                else {
                    break;
                }
            }
        }
        if (hitAny) {
            player.sp = Math.min(player.maxSp, player.sp + player.loadout.stats.spPerHit);
        }
    }
    applyCrateDrop(room, breaker, crate) {
        this.pushEvent(room, {
            kind: 'crate_break',
            x: crate.x,
            z: crate.z,
            color: crate.drop === 'riceball' ? '#22c55e' : '#38bdf8',
            tag: crate.drop === 'riceball' ? '飯糰 +HP' : crate.drop === 'chakra' ? '查克拉 +SP' : '忍玉 GET',
        });
        if (crate.drop === 'riceball') {
            for (const p of room.players.values()) {
                if (p.alive && !p.downed) {
                    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.28));
                }
            }
        }
        else if (crate.drop === 'chakra') {
            breaker.sp = Math.min(breaker.maxSp, breaker.sp + Math.round(breaker.maxSp * 0.35));
        }
    }
    tickRoom(room) {
        if (room.phase !== 'playing')
            return;
        const now = Date.now();
        const dt = Math.min(0.1, (now - room.lastTickMs) / 1000);
        room.lastTickMs = now;
        room.elapsedSec += dt;
        room.events = [];
        const quest = QUEST_BY_ID[room.questId] ?? QUEST_BY_ID.coop_1;
        const zone = quest.zones[room.zoneIndex];
        const halfW = zone.width / 2 - 1.0;
        const halfD = zone.depth / 2 - 1.0;
        // 1. Update Players
        for (const p of room.players.values()) {
            p.justGuarded = false;
            if (p.attackCooldown > 0)
                p.attackCooldown = Math.max(0, p.attackCooldown - dt);
            if (p.dodgeCooldown > 0)
                p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
            if (p.buffTimer > 0) {
                p.buffTimer -= dt;
                if (p.buffTimer <= 0) {
                    p.atkBuffPct = 0;
                    p.spdBuffPct = 0;
                }
            }
            if (p.hotTimer > 0 && p.alive && !p.downed) {
                p.hotTimer -= dt;
                const healTick = (p.maxHp * p.hotPctPerSec) / 100 * dt;
                p.hp = Math.min(p.maxHp, p.hp + healTick);
            }
            if (p.downed || !p.alive)
                continue;
            const ninjaDef = NINJA_BY_ID[p.ninjaId];
            const classMeta = ninjaDef ? CLASSES[ninjaDef.classId] : CLASSES.katana;
            const moveSpeed = classMeta.moveSpeed * (1 + (p.spdBuffPct || 0) / 100);
            if (p.action === 'dodge') {
                p.x += p.dodgeDirX * 15.5 * dt;
                p.z += p.dodgeDirZ * 15.5 * dt;
                p.actionTimer -= dt;
                if (p.actionTimer <= 0)
                    p.action = 'idle';
            }
            else if (p.activeSkill) {
                const sk = p.activeSkill;
                // Controllable moving S2 skill!
                if (sk.controllable && (Math.abs(p.inputMoveX) > 0.05 || Math.abs(p.inputMoveZ) > 0.05)) {
                    const len = Math.hypot(p.inputMoveX, p.inputMoveZ) || 1;
                    p.x += (p.inputMoveX / len) * (moveSpeed * 1.1) * dt;
                    p.z += (p.inputMoveZ / len) * (moveSpeed * 1.1) * dt;
                    p.yaw = Math.atan2(p.inputMoveX, p.inputMoveZ);
                }
                const interval = sk.duration / Math.max(1, sk.hits);
                p.skillTickAccum += dt;
                while (p.skillTicksDone < sk.hits && p.skillTickAccum >= interval * 0.5) {
                    p.skillTickAccum -= interval;
                    p.skillTicksDone += 1;
                    this.deliverSkillPulse(room, p, sk);
                }
                p.actionTimer -= dt;
                if (p.actionTimer <= 0) {
                    p.activeSkill = null;
                    p.action = 'idle';
                }
            }
            else {
                if (p.actionTimer > 0) {
                    p.actionTimer -= dt;
                    if (p.actionTimer <= 0 && p.action !== 'guard')
                        p.action = 'idle';
                }
                if (p.action !== 'guard') {
                    const mag = Math.hypot(p.inputMoveX, p.inputMoveZ);
                    if (mag > 0.08) {
                        const nx = p.inputMoveX / Math.max(1, mag);
                        const nz = p.inputMoveZ / Math.max(1, mag);
                        p.x += nx * moveSpeed * dt;
                        p.z += nz * moveSpeed * dt;
                        p.yaw = Math.atan2(nx, nz);
                        if (p.action === 'idle')
                            p.action = 'run';
                    }
                    else if (p.action === 'run') {
                        p.action = 'idle';
                    }
                }
            }
            // Clamp to arena
            p.x = Math.max(-halfW, Math.min(halfW, p.x));
            p.z = Math.max(-halfD, Math.min(halfD, p.z));
            // Floor switch trigger
            for (const sw of room.switches) {
                if (!sw.pressed && Math.hypot(sw.x - p.x, sw.z - p.z) < 1.65) {
                    sw.pressed = true;
                }
            }
            // Healer Revive Aura for downed allies!
            if (classMeta.canRevive && (p.holdingRevive || p.action === 'idle')) {
                for (const ally of room.players.values()) {
                    if (!ally.downed)
                        continue;
                    if (Math.hypot(ally.x - p.x, ally.z - p.z) <= 3.8) {
                        p.action = 'reviving';
                        ally.reviveProgress = Math.min(1, ally.reviveProgress + dt / 2.2);
                        if (ally.reviveProgress >= 1) {
                            ally.downed = false;
                            ally.alive = true;
                            ally.hp = Math.round(ally.maxHp * 0.65);
                            ally.reviveProgress = 0;
                            this.pushEvent(room, {
                                kind: 'revive',
                                x: ally.x,
                                z: ally.z,
                                color: '#2dd4bf',
                                tag: '甦生復活！',
                                playerId: ally.playerId,
                            });
                        }
                    }
                }
            }
        }
        // 2. Update Traps
        for (const trap of room.traps) {
            const phase = room.elapsedSec % trap.period;
            trap.active = phase < trap.activeDuration;
            if (trap.damageTickCooldown > 0)
                trap.damageTickCooldown -= dt;
            if (trap.active && trap.damageTickCooldown <= 0) {
                for (const p of room.players.values()) {
                    if (!p.alive || p.downed)
                        continue;
                    if (Math.hypot(p.x - trap.x, p.z - trap.z) <= trap.radius) {
                        const hit = resolveIncomingEnemyHit({
                            action: p.action,
                            isDangerousAttack: false,
                            justGuardWindow: false,
                            shieldHits: p.shieldHits,
                            rawDamage: 48,
                            playerDef: p.loadout.stats.def,
                        });
                        if (hit.outcome === 'hit') {
                            p.hp = Math.max(0, p.hp - hit.finalDamage);
                            if (p.hp <= 0)
                                p.downed = true;
                            this.pushEvent(room, { kind: 'hit', x: p.x, z: p.z, color: '#f97316', value: hit.finalDamage });
                        }
                    }
                }
                trap.damageTickCooldown = 0.65;
            }
        }
        // 3. Update Enemies & Boss Red-Flash Dangerous Attack AI
        const activePlayers = Array.from(room.players.values()).filter((p) => p.alive && !p.downed);
        for (const e of room.enemies) {
            if (!e.alive)
                continue;
            const arch = ENEMIES[e.archetype];
            if (activePlayers.length === 0)
                break;
            // Nearest target
            let target = activePlayers[0];
            let bestDist = Infinity;
            for (const p of activePlayers) {
                const d = Math.hypot(p.x - e.x, p.z - e.z);
                if (d < bestDist) {
                    bestDist = d;
                    target = p;
                }
            }
            if (e.state === 'windup' || e.state === 'windup_da') {
                e.windupElapsed += dt;
                e.telegraphRatio = Math.min(1, e.windupElapsed / e.windupDuration);
                if (e.windupElapsed >= e.windupDuration) {
                    const isDA = e.state === 'windup_da';
                    const hitRadius = arch.isBoss ? arch.attackRange + 1.2 : arch.attackRange + 0.6;
                    for (const p of activePlayers) {
                        const d = Math.hypot(p.x - e.targetX, p.z - e.targetZ);
                        if (d <= hitRadius) {
                            const justGuardWindow = p.action === 'guard' && room.elapsedSec - p.guardStartAt <= 0.42;
                            const res = resolveIncomingEnemyHit({
                                action: p.action,
                                isDangerousAttack: isDA,
                                justGuardWindow,
                                shieldHits: p.shieldHits,
                                rawDamage: Math.round(arch.atk * e.levelScale),
                                playerDef: p.loadout.stats.def,
                            });
                            if (res.outcome === 'just_guard') {
                                p.sp = Math.min(p.maxSp, p.sp + res.spGain);
                                p.justGuarded = true;
                                this.pushEvent(room, {
                                    kind: 'just_guard',
                                    x: p.x,
                                    z: p.z,
                                    color: '#facc15',
                                    tag: 'JUST GUARD! +SP',
                                    playerId: p.playerId,
                                });
                            }
                            else if (res.outcome === 'shield_blocked') {
                                p.shieldHits = Math.max(0, p.shieldHits - 1);
                                this.pushEvent(room, { kind: 'hit', x: p.x, z: p.z, color: '#38bdf8', tag: '護盾格擋' });
                            }
                            else if (res.outcome === 'hit') {
                                p.hp = Math.max(0, p.hp - res.finalDamage);
                                if (res.interruptSkill) {
                                    p.activeSkill = null;
                                    p.action = 'idle';
                                }
                                if (p.hp <= 0)
                                    p.downed = true;
                                this.pushEvent(room, {
                                    kind: isDA ? 'da_hit' : 'hit',
                                    x: p.x,
                                    z: p.z,
                                    color: isDA ? '#ef4444' : '#f87171',
                                    value: res.finalDamage,
                                    tag: isDA ? '紅光破防!' : undefined,
                                    playerId: p.playerId,
                                });
                            }
                        }
                    }
                    e.state = 'idle';
                    e.telegraphRatio = 0;
                    e.attackCooldown = arch.attackInterval;
                }
                continue;
            }
            if (e.attackCooldown > 0)
                e.attackCooldown -= dt;
            if (bestDist <= arch.attackRange && e.attackCooldown <= 0) {
                const isDA = Math.random() < arch.daChance;
                e.state = isDA ? 'windup_da' : 'windup';
                e.windupDuration = isDA ? 1.15 : 0.78;
                e.windupElapsed = 0;
                e.telegraphRatio = 0;
                e.telegraphRadius = arch.isBoss ? arch.attackRange + 1.2 : arch.attackRange + 0.6;
                e.targetX = arch.isBoss ? e.x + (target.x - e.x) * 0.45 : target.x;
                e.targetZ = arch.isBoss ? e.z + (target.z - e.z) * 0.45 : target.z;
                e.yaw = Math.atan2(target.x - e.x, target.z - e.z);
            }
            else {
                e.state = 'chase';
                const dx = target.x - e.x;
                const dz = target.z - e.z;
                const len = Math.hypot(dx, dz) || 1;
                e.x += (dx / len) * arch.moveSpeed * dt;
                e.z += (dz / len) * arch.moveSpeed * dt;
                e.x = Math.max(-halfW, Math.min(halfW, e.x));
                e.z = Math.max(-halfD, Math.min(halfD, e.z));
                e.yaw = Math.atan2(dx, dz);
            }
        }
        // 4. Check Victory / Defeat / Portal
        const allDown = activePlayers.length === 0;
        const allEnemiesDead = room.enemies.every((e) => !e.alive);
        const allSwitchesPressed = room.switches.every((s) => s.pressed);
        const gateUnlocked = allEnemiesDead && allSwitchesPressed;
        if (allDown) {
            room.phase = 'finished';
            if (room.tickHandle)
                clearInterval(room.tickHandle);
            room.tickHandle = null;
            this.broadcastSnapshot(room, 'defeat');
            this.broadcastRoomState(room);
            return;
        }
        if (gateUnlocked) {
            if (room.zoneIndex >= quest.zones.length - 1) {
                room.phase = 'finished';
                if (room.tickHandle)
                    clearInterval(room.tickHandle);
                room.tickHandle = null;
                this.broadcastSnapshot(room, 'victory');
                this.broadcastRoomState(room);
                return;
            }
            // Step into portal to transition to next zone
            const anyoneAtPortal = activePlayers.some((p) => Math.hypot(p.x - zone.portalX, p.z - zone.portalZ) <= 2.8);
            if (anyoneAtPortal) {
                this.loadZone(room, quest, room.zoneIndex + 1);
            }
        }
        this.broadcastSnapshot(room, 'playing');
    }
    deliverSkillPulse(room, caster, skill) {
        const ninjaDef = NINJA_BY_ID[caster.ninjaId];
        if (!ninjaDef)
            return;
        const classMeta = CLASSES[ninjaDef.classId];
        const perHitPower = skill.powerMult / Math.max(1, skill.hits);
        for (const c of room.crates) {
            if (!c.broken && Math.hypot(c.x - caster.x, c.z - caster.z) <= skill.radius + 1.0) {
                c.broken = true;
                this.applyCrateDrop(room, caster, c);
            }
        }
        for (const e of room.enemies) {
            if (!e.alive)
                continue;
            const arch = ENEMIES[e.archetype];
            const d = Math.hypot(e.x - caster.x, e.z - caster.z);
            if (d <= skill.radius + arch.radius) {
                if (skill.pullsEnemies && !arch.isBoss && d > 1.4) {
                    e.x += (caster.x - e.x) * 0.25;
                    e.z += (caster.z - e.z) * 0.25;
                }
                const res = calculateDamage({
                    atk: caster.loadout.stats.atk,
                    crit: caster.loadout.stats.crit,
                    powerMult: perHitPower,
                    damageType: classMeta.damageType,
                    secondaryDamageType: classMeta.secondaryDamageType,
                    element: skill.element,
                    enemy: arch,
                    atkBuffPct: caster.atkBuffPct,
                });
                e.hp = Math.max(0, e.hp - res.damage);
                if (e.hp <= 0)
                    e.alive = false;
                this.pushEvent(room, {
                    kind: 'hit',
                    x: e.x,
                    z: e.z,
                    color: res.isCrit ? '#facc15' : skill.color,
                    value: res.damage,
                    tag: res.matchup || (res.isCrit ? 'CRIT' : undefined),
                    playerId: caster.playerId,
                });
            }
        }
    }
    pushEvent(room, partial) {
        room.events.push({ id: room.nextVfxId++, ...partial });
    }
    broadcastSnapshot(room, phase) {
        const quest = QUEST_BY_ID[room.questId] ?? QUEST_BY_ID.coop_1;
        const allDead = room.enemies.every((e) => !e.alive);
        const allSw = room.switches.every((s) => s.pressed);
        const gateUnlocked = allDead && allSw;
        const snapshot = {
            roomCode: room.code,
            questId: room.questId,
            zoneIndex: room.zoneIndex,
            totalZones: quest.zones.length,
            elapsedSec: Number(room.elapsedSec.toFixed(2)),
            gateUnlocked,
            portalActive: gateUnlocked && room.zoneIndex < quest.zones.length - 1,
            phase,
            players: Array.from(room.players.values()).map((p) => ({
                playerId: p.playerId,
                displayName: p.displayName,
                ninjaId: p.ninjaId,
                weaponId: p.weaponId,
                x: Number(p.x.toFixed(2)),
                z: Number(p.z.toFixed(2)),
                yaw: Number(p.yaw.toFixed(2)),
                hp: Math.round(p.hp),
                maxHp: p.maxHp,
                sp: Math.round(p.sp),
                maxSp: p.maxSp,
                alive: p.alive,
                downed: p.downed,
                reviveProgress: Number(p.reviveProgress.toFixed(2)),
                action: p.action,
                actionTimer: Number(p.actionTimer.toFixed(2)),
                comboStep: p.comboStep,
                shieldHits: p.shieldHits,
                hasMythicAura: p.hasMythicAura,
                justGuarded: p.justGuarded,
            })),
            enemies: room.enemies.map((e) => ({
                id: e.id,
                archetype: e.archetype,
                x: Number(e.x.toFixed(2)),
                z: Number(e.z.toFixed(2)),
                yaw: Number(e.yaw.toFixed(2)),
                hp: Math.round(e.hp),
                maxHp: e.maxHp,
                alive: e.alive,
                state: e.state,
                telegraphRatio: Number(e.telegraphRatio.toFixed(2)),
                telegraphRadius: e.telegraphRadius,
                targetX: Number(e.targetX.toFixed(2)),
                targetZ: Number(e.targetZ.toFixed(2)),
            })),
            crates: room.crates,
            switches: room.switches,
            traps: room.traps.map((t) => ({
                id: t.id,
                kind: t.kind,
                x: t.x,
                z: t.z,
                radius: t.radius,
                active: t.active,
            })),
            events: room.events,
        };
        const payload = { type: 'battle_snapshot', snapshot };
        for (const p of room.players.values()) {
            this.send(p.ws, payload);
        }
    }
    broadcastRoomState(room) {
        const payload = {
            type: 'room_state',
            roomCode: room.code,
            questId: room.questId,
            isPublic: room.isPublic,
            players: this.serializeSlots(room),
            phase: room.phase,
        };
        for (const p of room.players.values()) {
            this.send(p.ws, payload);
        }
    }
    serializeSlots(room) {
        return Array.from(room.players.values()).map((p) => ({
            playerId: p.playerId,
            displayName: p.displayName,
            ninjaId: p.ninjaId,
            weaponId: p.weaponId,
            level: p.loadout.stats.level,
            ready: p.ready,
            isHost: p.isHost,
            hasMythicAura: p.hasMythicAura,
        }));
    }
    makeSimPlayer(ws, playerId, loadout, isHost) {
        return {
            ws,
            loadout,
            playerId,
            displayName: loadout.displayName || '浮空忍者',
            ninjaId: loadout.ninjaId,
            weaponId: loadout.weaponId,
            isHost,
            ready: isHost,
            x: 0,
            z: 8,
            yaw: Math.PI,
            hp: loadout.stats.maxHp,
            maxHp: loadout.stats.maxHp,
            sp: loadout.stats.maxSp,
            maxSp: loadout.stats.maxSp,
            alive: true,
            downed: false,
            reviveProgress: 0,
            action: 'idle',
            actionTimer: 0,
            comboStep: 0,
            shieldHits: 0,
            hasMythicAura: loadout.stats.hasMythicAura,
            justGuarded: false,
            inputMoveX: 0,
            inputMoveZ: 0,
            holdingGuard: false,
            holdingRevive: false,
            guardStartAt: 0,
            attackCooldown: 0,
            dodgeCooldown: 0,
            dodgeDirX: 0,
            dodgeDirZ: -1,
            activeSkill: null,
            skillTickAccum: 0,
            skillTicksDone: 0,
            atkBuffPct: 0,
            spdBuffPct: 0,
            buffTimer: 0,
            hotPctPerSec: 0,
            hotTimer: 0,
        };
    }
    getPlayerCtx(socket) {
        const ref = this.wsToPlayer.get(socket);
        if (!ref)
            return null;
        const room = this.rooms.get(ref.roomCode);
        if (!room)
            return null;
        const player = room.players.get(ref.playerId);
        if (!player)
            return null;
        return { room, player };
    }
    send(ws, msg) {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify(msg));
        }
    }
}
