import { COOP_DUNGEONS, } from '../shared/onlineTypes.js';
const VALID_CLASSES = new Set(['knight', 'mage', 'archer', 'berserker', 'priest', 'assassin']);
const VALID_WEAPONS = new Set(['sword', 'fire_staff', 'bow', 'axe', 'holy_scepter', 'daggers', 'egg_bazooka']);
const VALID_ZONES = new Set([
    'ashwood',
    'map_blossom',
    'map_sunscar',
    'map_mist_dunes',
    'map_caldera',
    'great_nest',
    'elder_forest',
    'temple_earth',
    'temple_water',
    'temple_fire',
    'evergaol_frost',
    'catacomb_crypt',
    'evergaol_blood',
    'ruins_griffin',
    'shrine_fox',
    'pyramid_pharaoh',
    'sanctum_necro',
    'sanctum_mimic',
    'dragon_sanctum',
    'dragon_throne',
]);
function clampNum(v, fallback, min, max) {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.max(min, Math.min(max, n));
}
function sanitizeName(raw, fallback) {
    const s = String(raw ?? '')
        .replace(/[<>&"']/g, '')
        .trim()
        .slice(0, 14);
    return s || fallback;
}
export class SoulOnlineManager {
    byWs = new Map();
    byId = new Map();
    rooms = new Map();
    zoneMobs = new Map();
    zoneDeadMobs = new Map();
    httpSessions = new Map();
    tickTimer;
    seq = 1;
    tickCount = 0;
    constructor() {
        // 15 Hz shared-world & co-op sync loop
        this.tickTimer = setInterval(() => this.broadcastTick(), 66);
    }
    dispose() {
        clearInterval(this.tickTimer);
        this.byWs.clear();
        this.byId.clear();
        this.rooms.clear();
        this.zoneMobs.clear();
        this.zoneDeadMobs.clear();
        this.httpSessions.clear();
    }
    /**
     * Transparent HTTPS polling bridge for clients behind tunnels that do not proxy WebSockets
     * (e.g., Tunnelmole free tier). Shares the EXACT same live world & Co-op rooms as WS players!
     */
    handleHttpPoll(rawSessionId, messages) {
        const now = Date.now();
        let sid = typeof rawSessionId === 'string' && rawSessionId.trim() ? rawSessionId.trim().slice(0, 40) : '';
        let sess = sid ? this.httpSessions.get(sid) : undefined;
        if (!sess) {
            sid = `hs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
            const queue = [];
            const ws = {
                readyState: 1,
                send(data) {
                    if (queue.length < 40)
                        queue.push(data);
                },
            };
            sess = { ws, queue, lastPoll: now };
            this.httpSessions.set(sid, sess);
        }
        sess.lastPoll = now;
        if (Array.isArray(messages)) {
            for (const m of messages) {
                if (m && typeof m === 'object') {
                    this.handleMessage(sess.ws, JSON.stringify(m));
                }
            }
        }
        const events = sess.queue.splice(0, sess.queue.length);
        return { sessionId: sid, events };
    }
    send(ws, payload) {
        if (ws.readyState !== 1)
            return;
        try {
            ws.send(JSON.stringify(payload));
        }
        catch {
            // ignore closed socket
        }
    }
    generateRoomCode() {
        for (let i = 0; i < 40; i++) {
            const code = String(1000 + Math.floor(Math.random() * 9000));
            if (!this.rooms.has(code))
                return code;
        }
        return String(Date.now()).slice(-4);
    }
    getRoomListings() {
        const out = [];
        for (const r of this.rooms.values()) {
            const host = this.byId.get(r.hostId);
            out.push({
                code: r.code,
                hostName: host?.name ?? '勇者',
                dungeonId: r.dungeonId,
                state: r.state,
                memberCount: r.memberIds.length,
                maxMembers: r.maxMembers,
            });
        }
        return out;
    }
    buildRoomState(r) {
        const host = this.byId.get(r.hostId);
        return {
            code: r.code,
            hostId: r.hostId,
            hostName: host?.name ?? '勇者',
            dungeonId: r.dungeonId,
            state: r.state,
            maxMembers: r.maxMembers,
            members: r.memberIds
                .map((id) => this.byId.get(id))
                .filter((p) => Boolean(p))
                .map((p) => ({
                id: p.id,
                name: p.name,
                heroClass: p.heroClass,
                level: p.level,
                appearanceTier: p.appearanceTier,
                hp: p.hp,
                maxHp: p.maxHp,
                downed: p.downed,
                damageDealt: p.damageDealt,
            })),
            boss: r.boss ? { ...r.boss } : undefined,
        };
    }
    getOnlineRoster() {
        const out = [];
        for (const p of this.byWs.values()) {
            out.push({
                id: p.id,
                name: p.name,
                heroClass: p.heroClass,
                level: p.level,
                zone: p.zone,
                activityZh: p.activityZh || '📖 探索世界中',
                inCoop: p.inDungeonInstance,
            });
        }
        return out;
    }
    broadcastRoomList() {
        const rooms = this.getRoomListings();
        const roster = this.getOnlineRoster();
        const onlineCount = this.byWs.size;
        for (const p of this.byWs.values()) {
            this.send(p.ws, { type: 'lobby_info', onlineCount, rooms, roster });
        }
    }
    broadcastRoomState(r) {
        const state = this.buildRoomState(r);
        for (const mid of r.memberIds) {
            const m = this.byId.get(mid);
            if (m)
                this.send(m.ws, { type: 'room_state', room: state });
        }
    }
    getOrCreatePlayer(ws) {
        let p = this.byWs.get(ws);
        if (!p) {
            const id = `soul_${this.seq++}_${Math.random().toString(36).slice(2, 6)}`;
            p = {
                ws,
                id,
                name: `勇者#${id.slice(-3).toUpperCase()}`,
                heroClass: 'knight',
                level: 1,
                appearanceTier: 1,
                weaponTier: 1,
                activeWeapon: 'sword',
                zone: 'ashwood',
                roomCode: null,
                inDungeonInstance: false,
                x: 1120,
                y: 960,
                z: 0,
                facing: Math.PI / 2,
                hp: 120,
                maxHp: 120,
                swing: false,
                downed: false,
                damageDealt: 0,
                activityZh: '📖 主線第 1 章',
                emoteSeq: 0,
                emoteUntil: 0,
                lastSeen: Date.now(),
            };
            this.byWs.set(ws, p);
            this.byId.set(id, p);
        }
        p.lastSeen = Date.now();
        return p;
    }
    handleMessage(ws, raw) {
        let msg;
        try {
            msg = JSON.parse(raw);
        }
        catch {
            return;
        }
        if (msg.type === 'ping') {
            const existing = this.byWs.get(ws);
            if (existing)
                existing.lastSeen = Date.now();
            this.send(ws, { type: 'pong', ts: Date.now() });
            return;
        }
        const p = this.getOrCreatePlayer(ws);
        const type = String(msg.type || '');
        if (type === 'hello') {
            p.name = sanitizeName(msg.name, p.name);
            if (VALID_CLASSES.has(msg.heroClass))
                p.heroClass = msg.heroClass;
            if (VALID_WEAPONS.has(msg.activeWeapon))
                p.activeWeapon = msg.activeWeapon;
            if (VALID_ZONES.has(msg.zone))
                p.zone = msg.zone;
            p.level = clampNum(msg.level, p.level, 1, 99);
            p.appearanceTier = clampNum(msg.appearanceTier, 1, 1, 3);
            p.weaponTier = clampNum(msg.weaponTier, 1, 1, 3);
            p.x = clampNum(msg.x, p.x, 0, 5800);
            p.y = clampNum(msg.y, p.y, 0, 4400);
            p.hp = clampNum(msg.hp, p.hp, 0, 99999);
            p.maxHp = clampNum(msg.maxHp, p.maxHp, 1, 99999);
            if (typeof msg.activityZh === 'string')
                p.activityZh = sanitizeName(msg.activityZh, p.activityZh).slice(0, 18);
            this.send(ws, {
                type: 'welcome',
                playerId: p.id,
                onlineCount: this.byWs.size,
                rooms: this.getRoomListings(),
                roster: this.getOnlineRoster(),
            });
            this.broadcastRoomList();
            return;
        }
        if (type === 'state') {
            if (typeof msg.name === 'string')
                p.name = sanitizeName(msg.name, p.name);
            if (VALID_CLASSES.has(msg.heroClass))
                p.heroClass = msg.heroClass;
            if (VALID_WEAPONS.has(msg.activeWeapon))
                p.activeWeapon = msg.activeWeapon;
            if (VALID_ZONES.has(msg.zone))
                p.zone = msg.zone;
            p.level = clampNum(msg.level, p.level, 1, 99);
            p.appearanceTier = clampNum(msg.appearanceTier, p.appearanceTier, 1, 3);
            p.weaponTier = clampNum(msg.weaponTier, p.weaponTier, 1, 3);
            p.x = clampNum(msg.x, p.x, 0, 5800);
            p.y = clampNum(msg.y, p.y, 0, 4400);
            p.z = clampNum(msg.z, 0, 0, 300);
            p.facing = clampNum(msg.facing, p.facing, -10, 10);
            p.hp = clampNum(msg.hp, p.hp, 0, 99999);
            p.maxHp = clampNum(msg.maxHp, p.maxHp, 1, 99999);
            p.swing = Boolean(msg.swing);
            p.downed = Boolean(msg.downed);
            if (typeof msg.activityZh === 'string')
                p.activityZh = sanitizeName(msg.activityZh, p.activityZh).slice(0, 18);
            return;
        }
        if (type === 'emote') {
            const text = sanitizeName(msg.text, '').slice(0, 24);
            if (!text)
                return;
            p.emote = text;
            p.emoteSeq += 1;
            p.emoteUntil = Date.now() + 3600;
            return;
        }
        if (type === 'create_room') {
            this.leaveCurrentRoom(p);
            const dungeonId = (typeof msg.dungeonId === 'string' && msg.dungeonId in COOP_DUNGEONS
                ? msg.dungeonId
                : 'coop_nest');
            const code = this.generateRoomCode();
            const room = {
                code,
                hostId: p.id,
                dungeonId,
                state: 'lobby',
                maxMembers: 4,
                memberIds: [p.id],
            };
            this.rooms.set(code, room);
            p.roomCode = code;
            p.inDungeonInstance = false;
            p.damageDealt = 0;
            p.downed = false;
            this.broadcastRoomState(room);
            this.broadcastRoomList();
            return;
        }
        if (type === 'join_room') {
            const code = String(msg.code || '').trim();
            const room = this.rooms.get(code);
            if (!room) {
                this.send(ws, { type: 'room_error', message: '找不到該組隊房號！' });
                return;
            }
            if (room.memberIds.length >= room.maxMembers) {
                this.send(ws, { type: 'room_error', message: '隊伍人數已滿（最多 4 人）！' });
                return;
            }
            if (p.roomCode !== code) {
                this.leaveCurrentRoom(p);
                room.memberIds.push(p.id);
                p.roomCode = code;
                p.damageDealt = 0;
                p.downed = false;
                p.inDungeonInstance = room.state === 'running';
            }
            this.broadcastRoomState(room);
            this.broadcastRoomList();
            if (room.state === 'running' && room.boss) {
                const def = COOP_DUNGEONS[room.dungeonId];
                this.send(ws, {
                    type: 'coop_start',
                    code: room.code,
                    dungeonId: room.dungeonId,
                    zone: def.zone,
                    bossId: def.bossId,
                    bossHp: room.boss.hp,
                    bossMaxHp: room.boss.maxHp,
                    spawnX: def.spawnX,
                    spawnY: def.spawnY,
                    isHost: room.hostId === p.id,
                });
            }
            return;
        }
        if (type === 'set_dungeon') {
            if (!p.roomCode)
                return;
            const room = this.rooms.get(p.roomCode);
            if (!room || room.hostId !== p.id || room.state === 'running')
                return;
            if (msg.dungeonId && String(msg.dungeonId) in COOP_DUNGEONS) {
                room.dungeonId = msg.dungeonId;
                this.broadcastRoomState(room);
                this.broadcastRoomList();
            }
            return;
        }
        if (type === 'leave_room') {
            this.leaveCurrentRoom(p);
            this.send(ws, { type: 'room_state', room: null });
            this.broadcastRoomList();
            return;
        }
        if (type === 'start_coop') {
            if (!p.roomCode)
                return;
            const room = this.rooms.get(p.roomCode);
            if (!room || room.hostId !== p.id)
                return;
            const def = COOP_DUNGEONS[room.dungeonId];
            const count = Math.max(1, room.memberIds.length);
            const scaledHp = Math.round(def.baseBossHp * (1 + 0.85 * (count - 1)));
            room.state = 'running';
            const bossSpawnPos = def.zone === 'great_nest'
                ? { x: 1100, y: 660 }
                : def.zone === 'temple_earth'
                    ? { x: 2880, y: 750 }
                    : def.zone === 'temple_water'
                        ? { x: 1937, y: 630 }
                        : def.zone === 'evergaol_blood'
                            ? { x: 900, y: 620 }
                            : def.zone === 'dragon_throne'
                                ? { x: 1000, y: 620 }
                                : def.zone === 'dragon_sanctum'
                                    ? { x: 1000, y: 620 }
                                    : def.zone === 'pyramid_pharaoh'
                                        ? { x: 900, y: 580 }
                                        : { x: 2940, y: 750 };
            room.boss = {
                bossId: def.bossId,
                hp: scaledHp,
                maxHp: scaledHp,
                enraged: false,
                defeated: false,
                x: bossSpawnPos.x,
                y: bossSpawnPos.y,
                facing: Math.PI / 2,
            };
            for (const mid of room.memberIds) {
                const m = this.byId.get(mid);
                if (!m)
                    continue;
                m.inDungeonInstance = true;
                m.zone = def.zone;
                m.damageDealt = 0;
                m.downed = false;
                this.send(m.ws, {
                    type: 'coop_start',
                    code: room.code,
                    dungeonId: room.dungeonId,
                    zone: def.zone,
                    bossId: def.bossId,
                    bossHp: scaledHp,
                    bossMaxHp: scaledHp,
                    spawnX: def.spawnX + (Math.random() - 0.5) * 80,
                    spawnY: def.spawnY + (Math.random() - 0.5) * 40,
                    isHost: room.hostId === m.id,
                });
            }
            this.broadcastRoomState(room);
            this.broadcastRoomList();
            return;
        }
        if (type === 'coop_boss_hit') {
            if (!p.roomCode)
                return;
            const room = this.rooms.get(p.roomCode);
            if (!room || room.state !== 'running' || !room.boss || room.boss.defeated)
                return;
            const dmg = clampNum(msg.dmg, 0, 0, 25000);
            if (dmg <= 0)
                return;
            p.damageDealt += dmg;
            room.boss.hp = Math.max(0, room.boss.hp - dmg);
            if (!room.boss.enraged && room.boss.hp <= room.boss.maxHp * 0.5) {
                room.boss.enraged = true;
            }
            if (room.boss.hp <= 0) {
                room.boss.defeated = true;
                room.state = 'victory';
                const state = this.buildRoomState(room);
                for (const mid of room.memberIds) {
                    const m = this.byId.get(mid);
                    if (!m)
                        continue;
                    m.inDungeonInstance = false;
                    this.send(m.ws, {
                        type: 'coop_victory',
                        dungeonId: room.dungeonId,
                        room: state,
                    });
                }
                this.broadcastRoomList();
            }
            else {
                this.broadcastRoomState(room);
            }
            return;
        }
        if (type === 'coop_boss_pos') {
            if (!p.roomCode)
                return;
            const room = this.rooms.get(p.roomCode);
            if (!room || room.hostId !== p.id || !room.boss)
                return;
            room.boss.x = clampNum(msg.x, room.boss.x, 0, 5200);
            room.boss.y = clampNum(msg.y, room.boss.y, 0, 4000);
            room.boss.facing = clampNum(msg.facing, room.boss.facing, -10, 10);
            return;
        }
        if (type === 'coop_revive') {
            if (!p.roomCode || p.downed)
                return;
            const room = this.rooms.get(p.roomCode);
            if (!room || room.state !== 'running')
                return;
            const targetId = String(msg.targetId || '');
            if (!room.memberIds.includes(targetId))
                return;
            const target = this.byId.get(targetId);
            if (!target || !target.downed)
                return;
            target.downed = false;
            for (const mid of room.memberIds) {
                const m = this.byId.get(mid);
                if (m) {
                    this.send(m.ws, { type: 'coop_revived', targetId, byName: p.name });
                }
            }
            this.broadcastRoomState(room);
            return;
        }
        // Shared Overworld Wild Monster State from Zone Authority Host!
        if (type === 'zone_mobs_state') {
            if (p.inDungeonInstance)
                return;
            const zone = VALID_ZONES.has(msg.zone) ? msg.zone : p.zone;
            // Only accept full state snapshots from the current Zone Host (oldest player in this zone)
            const zonePeers = Array.from(this.byWs.values()).filter((x) => !x.inDungeonInstance && x.zone === zone);
            if (zonePeers.length === 0 || zonePeers[0].id !== p.id)
                return;
            if (!Array.isArray(msg.mobs))
                return;
            const now = Date.now();
            let deadMap = this.zoneDeadMobs.get(zone);
            if (!deadMap) {
                deadMap = new Map();
                this.zoneDeadMobs.set(zone, deadMap);
            }
            // Clean expired tombstones (> 15s)
            for (const [sid, ts] of deadMap.entries()) {
                if (now - ts > 15_000)
                    deadMap.delete(sid);
            }
            const prevMap = this.zoneMobs.get(zone) ?? new Map();
            const nextMap = new Map();
            for (const rawMob of msg.mobs.slice(0, 80)) {
                if (!rawMob || typeof rawMob !== 'object')
                    continue;
                const m = rawMob;
                const syncId = String(m.syncId || '').slice(0, 48);
                const kind = String(m.kind || '').slice(0, 32);
                if (!syncId || !kind)
                    continue;
                if (deadMap.has(syncId))
                    continue;
                const prev = prevMap.get(syncId);
                const incomingHp = clampNum(m.hp, 1, 0, 500000);
                const maxHp = clampNum(m.maxHp, Math.max(1, incomingHp), 1, 500000);
                if (incomingHp <= 0)
                    continue;
                // Preserve lower authoritative HP right after any teammate hit (prevents HP rubber-banding!)
                const hp = prev && now - prev.lastHitAt < 1400 ? Math.min(prev.hp, incomingHp) : incomingHp;
                if (hp <= 0)
                    continue;
                nextMap.set(syncId, {
                    syncId,
                    kind,
                    x: Math.round(clampNum(m.x, 0, 0, 5800)),
                    y: Math.round(clampNum(m.y, 0, 0, 4400)),
                    hp: Math.round(hp),
                    maxHp: Math.round(maxHp),
                    facing: Number(clampNum(m.facing, 0, -10, 10).toFixed(2)),
                    isElite: Boolean(m.isElite),
                    isSentinel: Boolean(m.isSentinel),
                    isDragon: Boolean(m.isDragon),
                    engagedById: prev && now - prev.lastHitAt < 12_000 ? prev.engagedById : null,
                    engagedByName: prev && now - prev.lastHitAt < 12_000 ? prev.engagedByName : null,
                    lastHitAt: prev?.lastHitAt ?? 0,
                });
            }
            this.zoneMobs.set(zone, nextMap);
            return;
        }
        // Shared Overworld Wild Monster Hit (Co-op damage & Last-Hit Kill Attribution!)
        if (type === 'zone_mob_hit') {
            if (p.inDungeonInstance)
                return;
            const zone = VALID_ZONES.has(msg.zone) ? msg.zone : p.zone;
            const syncId = String(msg.syncId || '').slice(0, 48);
            const dmg = Math.round(clampNum(msg.dmg, 0, 0, 999999));
            const burnDps = Math.round(clampNum(msg.burnDps, 0, 0, 50000));
            if (!syncId || dmg <= 0)
                return;
            const now = Date.now();
            let deadMap = this.zoneDeadMobs.get(zone);
            if (!deadMap) {
                deadMap = new Map();
                this.zoneDeadMobs.set(zone, deadMap);
            }
            if (deadMap.has(syncId))
                return;
            let map = this.zoneMobs.get(zone);
            if (!map) {
                map = new Map();
                this.zoneMobs.set(zone, map);
            }
            const existing = map.get(syncId);
            const alreadyScaledAssist = Boolean(msg.alreadyScaledAssist);
            let engagedById = existing && now - existing.lastHitAt < 12_000 ? existing.engagedById : null;
            let engagedByName = existing && now - existing.lastHitAt < 12_000 ? existing.engagedByName : null;
            let assisted = alreadyScaledAssist;
            if (!engagedById) {
                engagedById = p.id;
                engagedByName = p.name;
            }
            else if (engagedById !== p.id) {
                assisted = true;
            }
            // Assisting friends deal strictly 20%–30% damage so two players can't trivially melt wild monsters!
            const effectiveDmg = assisted && !alreadyScaledAssist ? Math.max(1, Math.round(dmg * (0.2 + Math.random() * 0.1))) : dmg;
            const effectiveBurn = assisted && !alreadyScaledAssist ? Math.round(burnDps * 0.25) : burnDps;
            const maxHp = existing?.maxHp ?? clampNum(msg.maxHp, effectiveDmg, 1, 500000);
            const reportedHp = clampNum(msg.hpAfter, existing ? existing.hp - effectiveDmg : 0, 0, maxHp);
            const newHp = existing
                ? Math.max(0, assisted && !alreadyScaledAssist ? existing.hp - effectiveDmg : Math.min(existing.hp - effectiveDmg, reportedHp))
                : Math.max(0, reportedHp);
            const killed = newHp <= 0;
            if (existing) {
                existing.hp = newHp;
                existing.engagedById = engagedById;
                existing.engagedByName = engagedByName;
                existing.lastHitAt = now;
                if (killed) {
                    map.delete(syncId);
                    deadMap.set(syncId, now);
                }
            }
            else if (killed) {
                deadMap.set(syncId, now);
            }
            // Broadcast hit/kill to all OTHER players in the same overworld zone!
            for (const peer of this.byWs.values()) {
                if (peer.id === p.id || peer.inDungeonInstance || peer.zone !== zone)
                    continue;
                this.send(peer.ws, {
                    type: 'zone_mob_hit_evt',
                    zone,
                    syncId,
                    dmg: effectiveDmg,
                    burnDps: effectiveBurn,
                    newHp,
                    maxHp,
                    byId: p.id,
                    byName: p.name,
                    killed,
                    assisted,
                    engagedById,
                    engagedByName,
                });
            }
            return;
        }
    }
    leaveCurrentRoom(p) {
        if (!p.roomCode)
            return;
        const room = this.rooms.get(p.roomCode);
        p.roomCode = null;
        p.inDungeonInstance = false;
        p.downed = false;
        if (!room)
            return;
        room.memberIds = room.memberIds.filter((id) => id !== p.id);
        if (room.memberIds.length === 0) {
            this.rooms.delete(room.code);
            return;
        }
        if (room.hostId === p.id) {
            room.hostId = room.memberIds[0];
        }
        this.broadcastRoomState(room);
    }
    handleDisconnect(ws) {
        const p = this.byWs.get(ws);
        if (!p)
            return;
        this.leaveCurrentRoom(p);
        this.byWs.delete(ws);
        this.byId.delete(p.id);
        this.broadcastRoomList();
    }
    broadcastTick() {
        const now = Date.now();
        // Group players by instance key:
        // - Shared overworld: `world:${zone}` (everyone in same zone meets each other!)
        // - Active Co-op Dungeon: `coop:${roomCode}` (isolated party raid instance!)
        const buckets = new Map();
        for (const p of this.byWs.values()) {
            if (p.emote && now > p.emoteUntil) {
                p.emote = undefined;
            }
            const key = p.inDungeonInstance && p.roomCode ? `coop:${p.roomCode}` : `world:${p.zone}`;
            let arr = buckets.get(key);
            if (!arr) {
                arr = [];
                buckets.set(key, arr);
            }
            arr.push(p);
        }
        const totalOnline = this.byWs.size;
        for (const [key, list] of buckets.entries()) {
            const snapshots = list.map((p) => ({
                id: p.id,
                name: p.name,
                heroClass: p.heroClass,
                level: p.level,
                appearanceTier: p.appearanceTier,
                weaponTier: p.weaponTier,
                activeWeapon: p.activeWeapon,
                zone: p.zone,
                roomCode: p.inDungeonInstance ? p.roomCode : null,
                x: Math.round(p.x),
                y: Math.round(p.y),
                z: Math.round(p.z),
                facing: Number(p.facing.toFixed(2)),
                hp: Math.round(p.hp),
                maxHp: Math.round(p.maxHp),
                swing: p.swing,
                downed: p.downed,
                activityZh: p.activityZh,
                emote: p.emote,
                emoteSeq: p.emoteSeq,
            }));
            let bossPayload;
            let sharedMobs;
            const isWorldZone = key.startsWith('world:');
            const zoneHostId = isWorldZone && list.length > 0 ? list[0].id : null;
            if (key.startsWith('coop:')) {
                const room = this.rooms.get(key.slice(5));
                if (room?.boss)
                    bossPayload = room.boss;
            }
            else if (isWorldZone && list.length > 1 && this.tickCount % 2 === 0) {
                const zId = key.slice(6);
                const mobMap = this.zoneMobs.get(zId);
                if (mobMap && mobMap.size > 0) {
                    sharedMobs = Array.from(mobMap.values()).map((m) => ({
                        syncId: m.syncId,
                        kind: m.kind,
                        x: m.x,
                        y: m.y,
                        hp: m.hp,
                        maxHp: m.maxHp,
                        facing: m.facing,
                        isElite: m.isElite,
                        isSentinel: m.isSentinel,
                        isDragon: m.isDragon,
                        engagedById: m.engagedById,
                        engagedByName: m.engagedByName,
                    }));
                }
            }
            for (const p of list) {
                const peers = snapshots.filter((s) => s.id !== p.id);
                const isZoneHost = isWorldZone ? p.id === zoneHostId : false;
                this.send(p.ws, {
                    type: 'world_sync',
                    onlineCount: totalOnline,
                    zoneCount: list.length,
                    isZoneHost,
                    peers,
                    boss: bossPayload,
                    mobs: !isZoneHost ? sharedMobs : undefined,
                });
            }
        }
        // Clean up empty overworld zone mob caches so fresh visitors start clean
        if (this.tickCount % 40 === 0) {
            for (const zId of Array.from(this.zoneMobs.keys())) {
                if (!buckets.has(`world:${zId}`)) {
                    this.zoneMobs.delete(zId);
                    this.zoneDeadMobs.delete(zId);
                }
            }
        }
        // Periodically refresh online roster (every ~2.6s) and keep HTTP sessions alive for 90s across brief mobile network blips!
        this.tickCount += 1;
        if (this.tickCount % 40 === 0) {
            for (const [sid, s] of this.httpSessions.entries()) {
                if (now - s.lastPoll > 90_000) {
                    s.ws.readyState = 3;
                    this.handleDisconnect(s.ws);
                    this.httpSessions.delete(sid);
                }
            }
            if (this.byWs.size > 0) {
                this.broadcastRoomList();
            }
        }
    }
}
