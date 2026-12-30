import crypto from 'node:crypto';
import { GAME_CONSTANTS } from '../shared/constants.js';
import { MatchEngine } from '../shared/MatchEngine.js';
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function createEmptyInput() {
    return {
        moveX: 0,
        moveZ: 0,
        cameraYaw: 0,
    };
}
export class RoomManager {
    rooms = new Map();
    socketToRoom = new Map();
    cleanupInterval;
    constructor() {
        this.cleanupInterval = setInterval(() => this.cleanupStaleRooms(), 60_000);
    }
    getActiveRoomCount() {
        return this.rooms.size;
    }
    dispose() {
        clearInterval(this.cleanupInterval);
        for (const room of this.rooms.values()) {
            this.stopRoomTimers(room);
        }
        this.rooms.clear();
    }
    generateCode() {
        for (let tries = 0; tries < 100; tries++) {
            let code = '';
            for (let i = 0; i < 6; i++) {
                code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
            }
            if (!this.rooms.has(code))
                return code;
        }
        return crypto.randomBytes(3).toString('hex').toUpperCase();
    }
    send(ws, msg) {
        if (!ws || ws.readyState !== 1)
            return;
        try {
            ws.send(JSON.stringify(msg));
        }
        catch {
            // Ignore broken socket
        }
    }
    getLobbyState(room) {
        return {
            code: room.code,
            phase: room.phase,
            countdown: room.countdown,
            players: room.players.map((p) => ({
                id: p.id,
                name: p.name,
                role: p.role,
                ready: p.ready,
                connected: p.connected,
            })),
        };
    }
    broadcastLobby(room) {
        const lobby = this.getLobbyState(room);
        for (const p of room.players) {
            this.send(p.ws, { type: 'lobby_update', lobby });
        }
    }
    stopRoomTimers(room) {
        if (room.tickTimer) {
            clearInterval(room.tickTimer);
            room.tickTimer = null;
        }
        if (room.countdownTimer) {
            clearInterval(room.countdownTimer);
            room.countdownTimer = null;
        }
    }
    handleMessage(ws, raw) {
        let msg;
        try {
            msg = JSON.parse(raw);
        }
        catch {
            this.send(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid JSON payload' });
            return;
        }
        if (msg.type === 'ping') {
            this.send(ws, { type: 'pong', t: msg.t });
            return;
        }
        if (msg.type === 'create_room') {
            this.detachSocket(ws);
            const code = this.generateCode();
            const player = this.createPlayer(msg.name || 'Player 1', ws, 'mouse');
            const room = {
                code,
                phase: 'lobby',
                countdown: 0,
                players: [player],
                engine: null,
                tickTimer: null,
                countdownTimer: null,
                lastActivityAt: Date.now(),
            };
            this.rooms.set(code, room);
            this.socketToRoom.set(ws, { code, playerId: player.id });
            console.log(`[Room] Created ${code} by ${player.name} (total rooms: ${this.rooms.size})`);
            this.send(ws, {
                type: 'room_joined',
                code,
                playerId: player.id,
                reconnectToken: player.reconnectToken,
                lobby: this.getLobbyState(room),
            });
            return;
        }
        if (msg.type === 'join_room') {
            const code = (msg.code || '').trim().toUpperCase();
            const room = this.rooms.get(code);
            if (!room) {
                this.send(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'Room not found' });
                return;
            }
            room.lastActivityAt = Date.now();
            // Check reconnection by token first
            if (msg.reconnectToken) {
                const existing = room.players.find((p) => p.reconnectToken === msg.reconnectToken);
                if (existing) {
                    this.detachSocket(ws);
                    existing.ws = ws;
                    existing.connected = true;
                    existing.disconnectedAt = null;
                    this.socketToRoom.set(ws, { code, playerId: existing.id });
                    this.send(ws, {
                        type: 'room_joined',
                        code,
                        playerId: existing.id,
                        reconnectToken: existing.reconnectToken,
                        lobby: this.getLobbyState(room),
                    });
                    if (room.phase === 'playing' && room.engine && existing.role) {
                        room.engine.setPlayerReconnected(existing.role);
                        this.send(ws, {
                            type: 'match_start',
                            role: existing.role,
                            snapshot: room.engine.getSnapshotForRole(existing.role),
                        });
                    }
                    this.broadcastLobby(room);
                    return;
                }
            }
            if (room.players.length >= 2) {
                this.send(ws, { type: 'error', code: 'ROOM_FULL', message: 'Room is full' });
                return;
            }
            if (room.phase !== 'lobby') {
                this.send(ws, {
                    type: 'error',
                    code: 'MATCH_IN_PROGRESS',
                    message: 'Match already started',
                });
                return;
            }
            this.detachSocket(ws);
            const takenRole = room.players[0]?.role;
            const defaultRole = takenRole === 'cat' ? 'mouse' : 'cat';
            const player = this.createPlayer(msg.name || 'Player 2', ws, defaultRole);
            room.players.push(player);
            this.socketToRoom.set(ws, { code, playerId: player.id });
            console.log(`[Room] ${player.name} joined ${code} (${room.players.length}/2)`);
            this.send(ws, {
                type: 'room_joined',
                code,
                playerId: player.id,
                reconnectToken: player.reconnectToken,
                lobby: this.getLobbyState(room),
            });
            this.broadcastLobby(room);
            return;
        }
        const binding = this.socketToRoom.get(ws);
        if (!binding)
            return;
        const room = this.rooms.get(binding.code);
        if (!room)
            return;
        const player = room.players.find((p) => p.id === binding.playerId);
        if (!player)
            return;
        room.lastActivityAt = Date.now();
        switch (msg.type) {
            case 'select_role': {
                if (room.phase !== 'lobby' && room.phase !== 'countdown')
                    return;
                const other = room.players.find((p) => p.id !== player.id);
                if (other && other.role === msg.role) {
                    // Swap roles if other isn't ready, otherwise reject
                    if (!other.ready) {
                        other.role = player.role;
                        player.role = msg.role;
                    }
                    else {
                        this.send(ws, {
                            type: 'error',
                            code: 'ROLE_TAKEN',
                            message: 'Role already selected by ready player',
                        });
                        return;
                    }
                }
                else {
                    player.role = msg.role;
                }
                player.ready = false;
                this.cancelCountdownIfNeeded(room);
                this.broadcastLobby(room);
                break;
            }
            case 'set_ready': {
                if (room.phase !== 'lobby' && room.phase !== 'countdown')
                    return;
                if (!player.role)
                    return;
                player.ready = msg.ready;
                this.checkStartCountdown(room);
                this.broadcastLobby(room);
                break;
            }
            case 'input': {
                if (room.phase !== 'playing')
                    return;
                const inp = msg.input;
                player.latestInput = {
                    moveX: Number.isFinite(inp.moveX) ? inp.moveX : 0,
                    moveZ: Number.isFinite(inp.moveZ) ? inp.moveZ : 0,
                    cameraYaw: Number.isFinite(inp.cameraYaw) ? inp.cameraYaw : 0,
                    cupHold: Boolean(inp.cupHold),
                };
                // Latch edge-triggered inputs so quick taps never get lost between 50ms ticks
                if (inp.pawSwipe)
                    player.latchedInput.pawSwipe = true;
                if (inp.pounce)
                    player.latchedInput.pounce = true;
                if (inp.placeTrap)
                    player.latchedInput.placeTrap = true;
                if (inp.retrieveTrap)
                    player.latchedInput.retrieveTrap = true;
                if (inp.selectTrapType)
                    player.latchedInput.selectTrapType = inp.selectTrapType;
                if (inp.interact)
                    player.latchedInput.interact = true;
                if (inp.throwItem)
                    player.latchedInput.throwItem = true;
                if (inp.strugglePress)
                    player.latchedInput.strugglePress = true;
                if (inp.tunnelExitRoom)
                    player.latchedInput.tunnelExitRoom = inp.tunnelExitRoom;
                if (inp.tunnelCancel)
                    player.latchedInput.tunnelCancel = true;
                break;
            }
            case 'rematch': {
                if (room.phase !== 'ended')
                    return;
                this.stopRoomTimers(room);
                room.phase = 'lobby';
                room.engine = null;
                for (const p of room.players) {
                    p.ready = false;
                    p.latestInput = createEmptyInput();
                    p.latchedInput = {};
                }
                this.broadcastLobby(room);
                break;
            }
            case 'leave_room': {
                this.handleDisconnect(ws, true);
                break;
            }
        }
    }
    createPlayer(name, ws, role) {
        return {
            id: `p_${crypto.randomBytes(4).toString('hex')}`,
            name: name.slice(0, 18).trim() || 'Player',
            reconnectToken: crypto.randomBytes(12).toString('hex'),
            role,
            ready: false,
            connected: true,
            disconnectedAt: null,
            ws,
            latestInput: createEmptyInput(),
            latchedInput: {},
        };
    }
    cancelCountdownIfNeeded(room) {
        if (room.phase === 'countdown') {
            if (room.countdownTimer) {
                clearInterval(room.countdownTimer);
                room.countdownTimer = null;
            }
            room.phase = 'lobby';
            room.countdown = 0;
        }
    }
    checkStartCountdown(room) {
        const canStart = room.players.length === 2 &&
            room.players.every((p) => p.connected && p.ready && p.role !== null) &&
            room.players[0].role !== room.players[1].role;
        if (!canStart) {
            this.cancelCountdownIfNeeded(room);
            return;
        }
        if (room.phase === 'countdown')
            return;
        room.phase = 'countdown';
        room.countdown = GAME_CONSTANTS.LOBBY_COUNTDOWN_SEC;
        room.countdownTimer = setInterval(() => {
            room.countdown--;
            if (room.countdown <= 0) {
                if (room.countdownTimer) {
                    clearInterval(room.countdownTimer);
                    room.countdownTimer = null;
                }
                this.startMatch(room);
            }
            else {
                this.broadcastLobby(room);
            }
        }, 1000);
    }
    startMatch(room) {
        this.stopRoomTimers(room);
        room.phase = 'playing';
        room.engine = new MatchEngine();
        for (const p of room.players) {
            p.latestInput = createEmptyInput();
            p.latchedInput = {};
            if (p.role) {
                this.send(p.ws, {
                    type: 'match_start',
                    role: p.role,
                    snapshot: room.engine.getSnapshotForRole(p.role),
                });
            }
        }
        const dt = GAME_CONSTANTS.SERVER_TICK_DT;
        room.tickTimer = setInterval(() => {
            if (!room.engine)
                return;
            const catPlayer = room.players.find((p) => p.role === 'cat');
            const mousePlayer = room.players.find((p) => p.role === 'mouse');
            const catInp = this.consumeInput(catPlayer);
            const mouseInp = this.consumeInput(mousePlayer);
            room.engine.step(dt, catInp, mouseInp);
            for (const p of room.players) {
                if (!p.role || !p.connected)
                    continue;
                this.send(p.ws, {
                    type: 'snapshot',
                    snapshot: room.engine.getSnapshotForRole(p.role),
                });
            }
            if (room.engine.getRawState().status === 'ended') {
                room.phase = 'ended';
                this.stopRoomTimers(room);
                this.broadcastLobby(room);
            }
        }, Math.round(dt * 1000));
    }
    consumeInput(player) {
        if (!player)
            return createEmptyInput();
        const merged = {
            ...player.latestInput,
            ...player.latchedInput,
        };
        player.latchedInput = {};
        return merged;
    }
    detachSocket(ws) {
        const existing = this.socketToRoom.get(ws);
        if (existing) {
            this.handleDisconnect(ws, true);
        }
    }
    handleDisconnect(ws, voluntary = false) {
        const binding = this.socketToRoom.get(ws);
        if (!binding)
            return;
        this.socketToRoom.delete(ws);
        const room = this.rooms.get(binding.code);
        if (!room)
            return;
        const idx = room.players.findIndex((p) => p.id === binding.playerId);
        if (idx < 0)
            return;
        const player = room.players[idx];
        player.ws = null;
        player.connected = false;
        player.disconnectedAt = Date.now();
        room.lastActivityAt = Date.now();
        if (room.phase === 'playing' && room.engine && player.role && !voluntary) {
            // 30-second auto-pause reconnect protection [LOCKED]
            room.engine.setPlayerDisconnected(player.role);
            this.broadcastLobby(room);
            return;
        }
        // Non-voluntary disconnect in lobby/countdown (e.g., mobile user switched to WhatsApp/LINE to share link!):
        // Keep the room & player slot alive for 5 minutes so their friend can join and host auto-reconnects!
        if (!voluntary && (room.phase === 'lobby' || room.phase === 'countdown')) {
            player.ready = false;
            this.cancelCountdownIfNeeded(room);
            this.broadcastLobby(room);
            return;
        }
        if (voluntary && room.phase === 'playing' && room.engine && player.role) {
            // Voluntary leave triggers immediate disconnect grace or opponent win
            room.engine.setPlayerDisconnected(player.role);
            for (let i = 0; i < 610; i++) {
                room.engine.step(0.05, createEmptyInput(), createEmptyInput());
                if (room.engine.getRawState().status === 'ended')
                    break;
            }
            for (const p of room.players) {
                if (p.connected && p.role) {
                    this.send(p.ws, {
                        type: 'snapshot',
                        snapshot: room.engine.getSnapshotForRole(p.role),
                    });
                }
            }
            room.phase = 'ended';
            this.stopRoomTimers(room);
        }
        if (voluntary) {
            room.players.splice(idx, 1);
            this.cancelCountdownIfNeeded(room);
        }
        if (room.players.length === 0) {
            this.stopRoomTimers(room);
            this.rooms.delete(room.code);
        }
        else {
            this.broadcastLobby(room);
        }
    }
    cleanupStaleRooms() {
        const now = Date.now();
        const LOBBY_DISCONNECT_TTL_MS = 5 * 60_000;
        for (const [code, room] of this.rooms.entries()) {
            if (room.phase === 'lobby' || room.phase === 'countdown') {
                // Evict players who have been disconnected in lobby for > 5 minutes
                const before = room.players.length;
                room.players = room.players.filter((p) => p.connected || !p.disconnectedAt || now - p.disconnectedAt < LOBBY_DISCONNECT_TTL_MS);
                if (room.players.length !== before && room.players.length > 0) {
                    this.broadcastLobby(room);
                }
            }
            const everyoneOffline = room.players.every((p) => !p.connected);
            if (room.players.length === 0 ||
                (everyoneOffline && now - room.lastActivityAt > 10 * 60_000)) {
                this.stopRoomTimers(room);
                this.rooms.delete(code);
            }
        }
    }
}
