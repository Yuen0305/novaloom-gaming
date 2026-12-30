import crypto from 'node:crypto';
import { LOBBY_DISCONNECT_GRACE_MS, MAX_PLAYERS_PER_ROOM, MIN_PLAYERS_TO_START, SIM_DT, SIM_HZ, SNAPSHOT_EVERY_TICKS, } from '../shared/constants.js';
import { HamsterRaceEngine } from '../shared/HamsterRaceEngine.js';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(existing) {
    for (let attempt = 0; attempt < 30; attempt++) {
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
        }
        if (!existing.has(code))
            return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
}
export class HamsterRoomManager {
    rooms = new Map();
    bindings = new WeakMap();
    tickHandle;
    constructor() {
        this.tickHandle = setInterval(() => this.tickAll(), Math.round(1000 / SIM_HZ));
    }
    dispose() {
        clearInterval(this.tickHandle);
        this.rooms.clear();
    }
    getRoomCount() {
        return this.rooms.size;
    }
    send(ws, msg) {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify(msg));
        }
    }
    broadcastSnapshot(room) {
        const payload = JSON.stringify({
            type: 'snapshot',
            snapshot: room.engine.getSnapshot(),
        });
        for (const ws of room.sockets.values()) {
            if (ws.readyState === 1) {
                ws.send(payload);
            }
        }
    }
    handleMessage(ws, raw) {
        let msg;
        try {
            msg = JSON.parse(raw);
        }
        catch {
            this.send(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message payload.' });
            return;
        }
        switch (msg.type) {
            case 'create_room':
                this.onCreateRoom(ws, msg.playerName);
                break;
            case 'join_room':
                this.onJoinRoom(ws, msg.roomCode, msg.playerName, msg.reconnectId);
                break;
            case 'select_course':
                this.onSelectCourse(ws, msg.courseId);
                break;
            case 'set_ready':
                this.onSetReady(ws, Boolean(msg.ready));
                break;
            case 'start_race':
                this.onStartRace(ws);
                break;
            case 'restart_race':
                this.onRestartRace(ws);
                break;
            case 'input':
                this.onInput(ws, msg.ix, msg.iz);
                break;
            case 'jump':
                this.onJump(ws);
                break;
            case 'jump_hold':
                this.onJumpHold(ws, Boolean(msg.holding));
                break;
            case 'ping':
                this.onPing(ws, msg.ping);
                break;
            case 'leave_room':
                this.handleDisconnect(ws, true);
                this.send(ws, { type: 'left' });
                break;
            default:
                break;
        }
    }
    onCreateRoom(ws, playerName) {
        this.handleDisconnect(ws, true);
        const code = generateRoomCode(new Set(this.rooms.keys()));
        const engine = new HamsterRaceEngine(code, 'park_gauntlet');
        const playerId = crypto.randomUUID();
        const slot = engine.addPlayer(playerId, playerName);
        if (!slot) {
            this.send(ws, { type: 'error', code: 'ROOM_CREATE_FAILED', message: 'Could not create room.' });
            return;
        }
        const room = {
            code,
            engine,
            sockets: new Map([[playerId, ws]]),
            lastActiveAt: Date.now(),
            tickCount: 0,
        };
        this.rooms.set(code, room);
        this.bindings.set(ws, { roomCode: code, playerId });
        this.send(ws, {
            type: 'joined',
            roomCode: code,
            playerId,
            slot: slot.slot,
            snapshot: engine.getSnapshot(),
        });
    }
    onJoinRoom(ws, rawCode, playerName, reconnectId) {
        const code = (rawCode || '').trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
            this.send(ws, {
                type: 'error',
                code: 'ROOM_NOT_FOUND',
                message: '找不到此房間代碼，請確認房號是否正確或房間已關閉。',
            });
            return;
        }
        if (reconnectId) {
            const existing = room.engine.players.find((p) => p.playerId === reconnectId);
            if (existing) {
                const oldWs = room.sockets.get(reconnectId);
                if (oldWs && oldWs !== ws) {
                    this.bindings.delete(oldWs);
                }
                room.sockets.set(reconnectId, ws);
                room.engine.setPlayerConnected(reconnectId, true);
                room.lastActiveAt = Date.now();
                this.bindings.set(ws, { roomCode: code, playerId: reconnectId });
                this.send(ws, {
                    type: 'joined',
                    roomCode: code,
                    playerId: reconnectId,
                    slot: existing.slot,
                    snapshot: room.engine.getSnapshot(),
                });
                this.broadcastSnapshot(room);
                return;
            }
        }
        this.handleDisconnect(ws, true);
        if (room.engine.players.length >= MAX_PLAYERS_PER_ROOM) {
            this.send(ws, {
                type: 'error',
                code: 'ROOM_FULL',
                message: '此房間已滿（最多 4 隻倉鼠）。',
            });
            return;
        }
        if (room.engine.phase !== 'lobby') {
            this.send(ws, {
                type: 'error',
                code: 'ALREADY_RACING',
                message: '比賽已開始，請等本局結束後再加入。',
            });
            return;
        }
        const playerId = crypto.randomUUID();
        const slot = room.engine.addPlayer(playerId, playerName);
        if (!slot) {
            this.send(ws, { type: 'error', code: 'ROOM_FULL', message: '房間已滿。' });
            return;
        }
        room.sockets.set(playerId, ws);
        room.lastActiveAt = Date.now();
        this.bindings.set(ws, { roomCode: code, playerId });
        this.send(ws, {
            type: 'joined',
            roomCode: code,
            playerId,
            slot: slot.slot,
            snapshot: room.engine.getSnapshot(),
        });
        this.broadcastSnapshot(room);
    }
    getBoundRoom(ws) {
        const binding = this.bindings.get(ws);
        if (!binding)
            return null;
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            return null;
        return { room, playerId: binding.playerId };
    }
    onSelectCourse(ws, courseId) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        const { room, playerId } = ctx;
        if (room.engine.hostPlayerId !== playerId) {
            this.send(ws, { type: 'error', code: 'NOT_HOST', message: '只有房主可以切換關卡地圖。' });
            return;
        }
        if (room.engine.selectCourse(courseId)) {
            room.lastActiveAt = Date.now();
            // Reset ready flags cleanly when switching courses in lobby
            if (room.engine.phase === 'lobby') {
                for (const p of room.engine.players)
                    p.ready = false;
            }
            else if (room.engine.phase === 'finished') {
                room.engine.phase = 'lobby';
                for (const p of room.engine.players)
                    p.ready = false;
            }
            this.broadcastSnapshot(room);
        }
    }
    onSetReady(ws, ready) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        const { room, playerId } = ctx;
        room.lastActiveAt = Date.now();
        room.engine.setReady(playerId, ready);
        const connected = room.engine.players.filter((p) => p.connected);
        if (room.engine.phase === 'lobby' &&
            connected.length >= MIN_PLAYERS_TO_START &&
            connected.every((p) => p.ready)) {
            room.engine.startCountdown();
        }
        this.broadcastSnapshot(room);
    }
    onStartRace(ws) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        const { room, playerId } = ctx;
        room.lastActiveAt = Date.now();
        if (room.engine.hostPlayerId !== playerId) {
            this.send(ws, { type: 'error', code: 'NOT_HOST', message: '只有房主可以手動開始。' });
            return;
        }
        const connectedCount = room.engine.players.filter((p) => p.connected).length;
        if (connectedCount < MIN_PLAYERS_TO_START) {
            this.send(ws, {
                type: 'error',
                code: 'NEED_MORE_PLAYERS',
                message: '至少需要 2 台裝置加入房間才能開始障礙賽！',
            });
            return;
        }
        if (room.engine.phase === 'lobby' || room.engine.phase === 'finished') {
            room.engine.startCountdown();
            this.broadcastSnapshot(room);
        }
    }
    onRestartRace(ws) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        const { room } = ctx;
        room.lastActiveAt = Date.now();
        const connectedCount = room.engine.players.filter((p) => p.connected).length;
        if (connectedCount >= MIN_PLAYERS_TO_START) {
            room.engine.startCountdown();
        }
        else {
            room.engine.phase = 'lobby';
            room.engine.resetWorld();
        }
        this.broadcastSnapshot(room);
    }
    onInput(ws, ix, iz) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        ctx.room.lastActiveAt = Date.now();
        ctx.room.engine.setInput(ctx.playerId, ix, iz);
    }
    onJump(ws) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        ctx.room.lastActiveAt = Date.now();
        ctx.room.engine.triggerJump(ctx.playerId);
        this.broadcastSnapshot(ctx.room);
    }
    onJumpHold(ws, holding) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        ctx.room.lastActiveAt = Date.now();
        ctx.room.engine.setJumpHold(ctx.playerId, holding);
        if (!holding) {
            this.broadcastSnapshot(ctx.room);
        }
    }
    onPing(ws, ping) {
        const ctx = this.getBoundRoom(ws);
        if (!ctx)
            return;
        if (!['left', 'right', 'jump', 'stop'].includes(ping))
            return;
        ctx.room.lastActiveAt = Date.now();
        ctx.room.engine.triggerPing(ctx.playerId, ping);
        this.broadcastSnapshot(ctx.room);
    }
    handleDisconnect(ws, voluntary = false) {
        const binding = this.bindings.get(ws);
        if (!binding)
            return;
        this.bindings.delete(ws);
        const room = this.rooms.get(binding.roomCode);
        if (!room)
            return;
        const currentWs = room.sockets.get(binding.playerId);
        if (currentWs === ws) {
            room.sockets.delete(binding.playerId);
        }
        if (voluntary) {
            room.engine.removePlayer(binding.playerId);
            if (room.engine.players.length === 0) {
                this.rooms.delete(room.code);
                return;
            }
        }
        else {
            room.engine.setPlayerConnected(binding.playerId, false);
        }
        this.broadcastSnapshot(room);
    }
    tickAll() {
        const now = Date.now();
        for (const [code, room] of this.rooms.entries()) {
            const anyConnected = room.engine.players.some((p) => p.connected);
            if (!anyConnected && now - room.lastActiveAt > LOBBY_DISCONNECT_GRACE_MS) {
                this.rooms.delete(code);
                continue;
            }
            if (room.engine.phase === 'countdown' || room.engine.phase === 'racing') {
                const prevPhase = room.engine.phase;
                room.engine.step(SIM_DT);
                room.tickCount += 1;
                if (room.engine.phase !== prevPhase || room.tickCount % SNAPSHOT_EVERY_TICKS === 0) {
                    this.broadcastSnapshot(room);
                }
            }
            else {
                const hadPing = room.engine.players.some((p) => p.pingTimer > 0);
                if (hadPing) {
                    room.engine.step(SIM_DT);
                    room.tickCount += 1;
                    if (room.tickCount % SNAPSHOT_EVERY_TICKS === 0) {
                        this.broadcastSnapshot(room);
                    }
                }
            }
        }
    }
}
