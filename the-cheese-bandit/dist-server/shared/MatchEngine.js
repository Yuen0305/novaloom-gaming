import { GAME_CONSTANTS, getCatSpeed, getMouseSpeed } from './constants.js';
import { CAT_SPAWN_POS, CHEESE_SPAWN_SPOTS, MAIN_MOUSE_HOLE, MINI_HOLES, THROWABLE_SPAWN_SPOTS, getRoomAtPosition, } from './houseLayout.js';
import { dist2D, dist3D, moveEntityWithCollisions } from './physics.js';
function cloneVec(v) {
    return { x: v.x, y: v.y, z: v.z };
}
function throwableEffectOf(kind) {
    return kind === 'marble' || kind === 'soap' ? 'slip' : 'stun';
}
export class MatchEngine {
    tick = 0;
    timeElapsed = 0;
    score = 0;
    status = 'playing';
    winner = null;
    winReason = null;
    disconnectedRole = null;
    disconnectCountdown = 0;
    scentNotified = false;
    cat;
    mouse;
    cheeses = [];
    traps = [];
    throwables = [];
    projectiles = [];
    slipZones = [];
    alarms = [];
    tunnelCues = [];
    pendingReplenishTimers = [];
    nextId = 1;
    nextEventId = 1;
    tickEvents = [];
    rng;
    constructor(rng = Math.random) {
        this.rng = rng;
        this.cat = this.createInitialCat();
        this.mouse = this.createInitialMouse();
        this.initEntities();
    }
    createInitialCat() {
        return {
            pos: cloneVec(CAT_SPAWN_POS),
            yaw: Math.PI,
            vel: { x: 0, y: 0, z: 0 },
            pawCooldown: 0,
            pawSwingTimer: 0,
            pounceCooldown: 0,
            pounceTimer: 0,
            pounceDirX: 0,
            pounceDirZ: 1,
            pounceHitSomething: false,
            missRecoveryTimer: 0,
            stunTimer: 0,
            slipTimer: 0,
            cupping: false,
            selectedTrapType: 'fake_cheese',
            channeling: null,
        };
    }
    createInitialMouse() {
        return {
            pos: cloneVec(MAIN_MOUSE_HOLE.spawnPos),
            yaw: 0,
            vel: { x: 0, y: 0, z: 0 },
            hp: GAME_CONSTANTS.MOUSE_MAX_HP,
            maxHp: GAME_CONSTANTS.MOUSE_MAX_HP,
            carriedCheeseIds: [],
            carriedThrowable: null,
            escapeBoostTimer: 0,
            invulnTimer: 0,
            cheesePickupCooldown: 0,
            glueSlowTimer: 0,
            cageLockTimer: 0,
            pouncePinTimer: 0,
            cuppedByCat: false,
            struggleProgress: 0,
            lastStruggleAcceptedAt: -10,
            inMainHole: false,
            healProgress: 0,
            tunnelState: { mode: 'none' },
            throwAnimTimer: 0,
        };
    }
    initEntities() {
        // 1. Spawn 3 initial real cheeses in distinct rooms
        for (let i = 0; i < GAME_CONSTANTS.MAX_ACTIVE_REAL_CHEESES; i++) {
            this.spawnRealCheese();
        }
        // 2. Initialize Cat's physical trap stock
        const stock = GAME_CONSTANTS.TRAP_INITIAL_STOCK;
        Object.keys(stock).forEach((type) => {
            for (let i = 0; i < stock[type]; i++) {
                this.traps.push({
                    id: `trap_${this.nextId++}`,
                    type,
                    state: 'carried',
                    pos: { x: 0, y: -10, z: 0 },
                    room: 'living',
                    triggeredGlowTimer: 0,
                });
            }
        });
        // 3. Initialize Throwables
        for (const spot of THROWABLE_SPAWN_SPOTS) {
            this.throwables.push({
                id: spot.id,
                kind: spot.kind,
                effect: throwableEffectOf(spot.kind),
                pos: cloneVec(spot.pos),
                room: spot.room,
                available: true,
                respawnTimer: 0,
            });
        }
    }
    emit(ev) {
        this.tickEvents.push({ id: this.nextEventId++, ...ev });
    }
    spawnRealCheese() {
        const activeRooms = new Set(this.cheeses
            .filter((c) => !c.isFake && c.holder === 'world')
            .map((c) => c.room));
        // Prefer rooms without an active real cheese
        let candidates = CHEESE_SPAWN_SPOTS.filter((s) => !activeRooms.has(s.room));
        if (candidates.length === 0)
            candidates = [...CHEESE_SPAWN_SPOTS];
        // Also avoid spawning directly on top of another cheese
        const unoccupied = candidates.filter((s) => !this.cheeses.some((c) => c.holder === 'world' && dist3D(c.pos, s.pos) < 1.2));
        const pool = unoccupied.length > 0 ? unoccupied : candidates;
        const picked = pool[Math.floor(this.rng() * pool.length)];
        this.cheeses.push({
            id: `cheese_${this.nextId++}`,
            pos: cloneVec(picked.pos),
            room: picked.room,
            isFake: false,
            holder: 'world',
        });
    }
    setLocalPaused(paused) {
        if (this.status === 'ended' || this.status === 'paused_disconnect')
            return;
        this.status = paused ? 'paused_local' : 'playing';
    }
    setPlayerDisconnected(role) {
        if (this.status === 'ended')
            return;
        this.status = 'paused_disconnect';
        this.disconnectedRole = role;
        this.disconnectCountdown = GAME_CONSTANTS.DISCONNECT_GRACE_SEC;
    }
    setPlayerReconnected(role) {
        if (this.status === 'paused_disconnect' && this.disconnectedRole === role) {
            this.status = 'playing';
            this.disconnectedRole = null;
            this.disconnectCountdown = 0;
        }
    }
    step(dt, catInput, mouseInput) {
        this.tick++;
        this.tickEvents = [];
        if (this.status === 'ended')
            return;
        if (this.status === 'paused_local') {
            return;
        }
        if (this.status === 'paused_disconnect') {
            this.disconnectCountdown = Math.max(0, this.disconnectCountdown - dt);
            if (this.disconnectCountdown <= 0 && this.disconnectedRole) {
                const winner = this.disconnectedRole === 'cat' ? 'mouse' : 'cat';
                this.endMatch(winner, 'disconnect');
            }
            return;
        }
        // --- 1. Advance Match Timer ---
        this.timeElapsed += dt;
        const remaining = Math.max(0, GAME_CONSTANTS.MATCH_DURATION_SEC - this.timeElapsed);
        if (!this.scentNotified && remaining <= GAME_CONSTANTS.SCENT_TIPS_START_REMAINING_SEC) {
            this.scentNotified = true;
            this.emit({ type: 'scent_phase_start' });
        }
        if (remaining <= 0) {
            this.endMatch('cat', 'time');
            return;
        }
        // --- 2. Update Cooldowns & Ambient Timers ---
        this.updateTimers(dt);
        // --- 3. Process Pending Real Cheese Replenishments (5s after deposit) ---
        for (let i = this.pendingReplenishTimers.length - 1; i >= 0; i--) {
            this.pendingReplenishTimers[i] -= dt;
            if (this.pendingReplenishTimers[i] <= 0) {
                this.pendingReplenishTimers.splice(i, 1);
                const undepositedRealCount = this.cheeses.filter((c) => !c.isFake).length;
                if (undepositedRealCount < GAME_CONSTANTS.MAX_ACTIVE_REAL_CHEESES) {
                    this.spawnRealCheese();
                }
            }
        }
        // --- 4. Update Cat & Mouse ---
        this.updateCat(dt, catInput);
        this.updateMouse(dt, mouseInput);
        // --- 5. Update Cupping Interaction & Struggle ---
        this.updateCupping(dt, catInput, mouseInput);
        // --- 6. Update Projectiles & Slip Zones ---
        this.updateProjectilesAndSlips(dt);
        // --- 7. Update World Interactions (Cheeses, Traps, Main Hole) ---
        this.updateWorldInteractions(dt);
        // --- 8. Check Win Conditions ---
        if (this.score >= GAME_CONSTANTS.TARGET_CHEESES_TO_WIN) {
            this.endMatch('mouse', 'cheeses');
        }
        else if (this.mouse.hp <= 0) {
            this.mouse.hp = 0;
            this.endMatch('cat', 'hp');
        }
    }
    endMatch(winner, reason) {
        this.status = 'ended';
        this.winner = winner;
        this.winReason = reason;
        this.emit({ type: 'match_end', winner, reason });
    }
    updateTimers(dt) {
        const c = this.cat;
        c.pawCooldown = Math.max(0, c.pawCooldown - dt);
        c.pawSwingTimer = Math.max(0, c.pawSwingTimer - dt);
        c.pounceCooldown = Math.max(0, c.pounceCooldown - dt);
        c.missRecoveryTimer = Math.max(0, c.missRecoveryTimer - dt);
        c.stunTimer = Math.max(0, c.stunTimer - dt);
        c.slipTimer = Math.max(0, c.slipTimer - dt);
        const m = this.mouse;
        m.escapeBoostTimer = Math.max(0, m.escapeBoostTimer - dt);
        m.invulnTimer = Math.max(0, m.invulnTimer - dt);
        m.cheesePickupCooldown = Math.max(0, m.cheesePickupCooldown - dt);
        m.glueSlowTimer = Math.max(0, m.glueSlowTimer - dt);
        m.cageLockTimer = Math.max(0, m.cageLockTimer - dt);
        const wasPinned = m.pouncePinTimer > 0;
        m.pouncePinTimer = Math.max(0, m.pouncePinTimer - dt);
        if (wasPinned && m.pouncePinTimer === 0 && !m.cuppedByCat && m.escapeBoostTimer <= 0) {
            m.escapeBoostTimer = 1.4;
            m.invulnTimer = 1.0;
        }
        m.throwAnimTimer = Math.max(0, m.throwAnimTimer - dt);
        for (const trap of this.traps) {
            trap.triggeredGlowTimer = Math.max(0, trap.triggeredGlowTimer - dt);
        }
        for (const th of this.throwables) {
            if (!th.available) {
                th.respawnTimer -= dt;
                if (th.respawnTimer <= 0) {
                    th.available = true;
                    th.respawnTimer = 0;
                }
            }
        }
        for (let i = this.alarms.length - 1; i >= 0; i--) {
            this.alarms[i].remaining -= dt;
            if (this.alarms[i].remaining <= 0)
                this.alarms.splice(i, 1);
        }
        for (let i = this.tunnelCues.length - 1; i >= 0; i--) {
            this.tunnelCues[i].remaining -= dt;
            if (this.tunnelCues[i].remaining <= 0)
                this.tunnelCues.splice(i, 1);
        }
    }
    inputToWorldDir(input) {
        const rawX = Math.max(-1, Math.min(1, input.moveX || 0));
        const rawZ = Math.max(-1, Math.min(1, input.moveZ || 0));
        const mag = Math.min(1, Math.hypot(rawX, rawZ));
        if (mag < 0.05)
            return { dx: 0, dz: 0, mag: 0 };
        const nx = rawX / Math.max(1, Math.hypot(rawX, rawZ));
        const nz = rawZ / Math.max(1, Math.hypot(rawX, rawZ));
        const yaw = input.cameraYaw || 0;
        // Forward direction for cameraYaw = (-sin(yaw), -cos(yaw)) or standard Three.js:
        // Let camera look along forward = (sin(yaw), cos(yaw)), right = (cos(yaw), -sin(yaw))
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const rightX = -Math.cos(yaw);
        const rightZ = Math.sin(yaw);
        const dx = fwdX * nz + rightX * nx;
        const dz = fwdZ * nz + rightZ * nx;
        return { dx, dz, mag };
    }
    updateCat(dt, input) {
        const c = this.cat;
        if (input.selectTrapType) {
            c.selectedTrapType = input.selectTrapType;
        }
        // Incapacitated states: stunned, slipped, miss recovery, or currently cupping
        if (c.stunTimer > 0 || c.slipTimer > 0 || c.missRecoveryTimer > 0) {
            c.channeling = null;
            c.pounceTimer = 0;
            c.vel = { x: 0, y: 0, z: 0 };
            return;
        }
        // Active Pounce lunge
        if (c.pounceTimer > 0) {
            c.pounceTimer = Math.max(0, c.pounceTimer - dt);
            const stepDist = GAME_CONSTANTS.POUNCE_SPEED * dt;
            const nextPos = moveEntityWithCollisions(c.pos, c.pounceDirX * stepDist, c.pounceDirZ * stepDist, GAME_CONSTANTS.CAT_RADIUS, GAME_CONSTANTS.CAT_HEIGHT);
            c.vel = {
                x: (nextPos.x - c.pos.x) / dt,
                y: (nextPos.y - c.pos.y) / dt,
                z: (nextPos.z - c.pos.z) / dt,
            };
            c.pos = nextPos;
            // Check pounce hit against mouse -> pins mouse so Cat can immediately follow up with Two-Hand Cup!
            if (!c.pounceHitSomething && this.canHitMouse(GAME_CONSTANTS.POUNCE_HIT_RADIUS, false)) {
                c.pounceHitSomething = true;
                c.pounceTimer = 0;
                this.applyPouncePinToMouse();
            }
            else if (c.pounceTimer <= 0 && !c.pounceHitSomething) {
                // Missed pounce -> stopped for 1 second [LOCKED]
                c.missRecoveryTimer = GAME_CONSTANTS.POUNCE_MISS_RECOVERY_SEC;
                this.emit({ type: 'pounce_miss', pos: cloneVec(c.pos) });
            }
            return;
        }
        // While cupping, cat stays locked in place
        if (c.cupping) {
            c.channeling = null;
            c.vel = { x: 0, y: 0, z: 0 };
            return;
        }
        const move = this.inputToWorldDir(input);
        // Handle active trap place/retrieve channel (must stand still!)
        if (c.channeling) {
            if (move.mag > 0.15 || input.pawSwipe || input.pounce) {
                c.channeling = null;
            }
            else {
                c.channeling.progress += dt;
                c.vel = { x: 0, y: 0, z: 0 };
                if (c.channeling.progress >= c.channeling.duration) {
                    this.completeTrapChannel();
                    c.channeling = null;
                }
                return;
            }
        }
        // Start trap retrieval (priority if pressing retrieve near armed/triggered trap)
        if (input.retrieveTrap) {
            const targetTrap = this.findNearestRetrievableTrap(c.pos);
            if (targetTrap) {
                c.channeling = {
                    action: 'retrieve',
                    trapId: targetTrap.id,
                    trapType: targetTrap.type,
                    progress: 0,
                    duration: GAME_CONSTANTS.TRAP_CHANNEL_SEC,
                };
                c.vel = { x: 0, y: 0, z: 0 };
                return;
            }
        }
        // Start trap placement
        if (input.placeTrap) {
            const canPlace = this.canStartPlaceTrap(c.selectedTrapType);
            if (canPlace) {
                c.channeling = {
                    action: 'place',
                    trapType: c.selectedTrapType,
                    progress: 0,
                    duration: GAME_CONSTANTS.TRAP_CHANNEL_SEC,
                };
                c.vel = { x: 0, y: 0, z: 0 };
                return;
            }
        }
        // Movement
        if (move.mag > 0) {
            const speed = getCatSpeed();
            const dx = move.dx * speed * dt;
            const dz = move.dz * speed * dt;
            const nextPos = moveEntityWithCollisions(c.pos, dx, dz, GAME_CONSTANTS.CAT_RADIUS, GAME_CONSTANTS.CAT_HEIGHT);
            c.vel = {
                x: (nextPos.x - c.pos.x) / dt,
                y: (nextPos.y - c.pos.y) / dt,
                z: (nextPos.z - c.pos.z) / dt,
            };
            c.pos = nextPos;
            c.yaw = Math.atan2(move.dx, move.dz);
        }
        else {
            c.vel = { x: 0, y: 0, z: 0 };
        }
        // Paw Swipe
        if (input.pawSwipe && c.pawCooldown <= 0) {
            c.pawCooldown = GAME_CONSTANTS.PAW_COOLDOWN_SEC;
            c.pawSwingTimer = 0.28;
            this.emit({ type: 'paw_swipe', pos: cloneVec(c.pos) });
            if (this.canHitMouse(GAME_CONSTANTS.PAW_RANGE, true)) {
                this.applyCatHitToMouse();
            }
        }
        // Pounce
        if (input.pounce && c.pounceCooldown <= 0) {
            c.pounceCooldown = GAME_CONSTANTS.POUNCE_COOLDOWN_SEC;
            c.pounceTimer = GAME_CONSTANTS.POUNCE_DURATION_SEC;
            c.pounceHitSomething = false;
            const pounceYaw = move.mag > 0.1 ? Math.atan2(move.dx, move.dz) : input.cameraYaw ?? c.yaw;
            c.yaw = pounceYaw;
            c.pounceDirX = Math.sin(pounceYaw);
            c.pounceDirZ = Math.cos(pounceYaw);
            this.emit({ type: 'pounce_start', pos: cloneVec(c.pos) });
        }
    }
    canHitMouse(range, requireForwardCone) {
        const m = this.mouse;
        if (m.tunnelState.mode !== 'none')
            return false;
        if (m.invulnTimer > 0)
            return false;
        if (m.cuppedByCat)
            return false;
        // Must be on roughly same elevation
        if (Math.abs(this.cat.pos.y - m.pos.y) > 1.2)
            return false;
        const d = dist2D(this.cat.pos, m.pos);
        if (d > range)
            return false;
        if (requireForwardCone && d > 0.35) {
            const toX = (m.pos.x - this.cat.pos.x) / d;
            const toZ = (m.pos.z - this.cat.pos.z) / d;
            const fwdX = Math.sin(this.cat.yaw);
            const fwdZ = Math.cos(this.cat.yaw);
            const dot = toX * fwdX + toZ * fwdZ;
            if (dot < GAME_CONSTANTS.PAW_CONE_COS)
                return false;
        }
        return true;
    }
    applyCatHitToMouse() {
        const m = this.mouse;
        m.hp = Math.max(0, m.hp - 1);
        m.escapeBoostTimer = GAME_CONSTANTS.MOUSE_ESCAPE_BOOST_SEC;
        m.invulnTimer = GAME_CONSTANTS.MOUSE_HIT_INVULN_SEC;
        m.cageLockTimer = 0; // Hit knocks mouse out of cage & gives escape boost
        m.pouncePinTimer = 0;
        m.healProgress = 0;
        this.dropAllMouseCheeses();
        this.emit({ type: 'paw_hit', pos: cloneVec(m.pos), value: m.hp });
    }
    applyPouncePinToMouse() {
        const m = this.mouse;
        m.pouncePinTimer = GAME_CONSTANTS.POUNCE_PIN_DURATION_SEC;
        m.healProgress = 0;
        this.dropAllMouseCheeses();
        this.emit({ type: 'pounce_pin', pos: cloneVec(m.pos) });
    }
    dropAllMouseCheeses() {
        const m = this.mouse;
        if (m.carriedCheeseIds.length === 0)
            return;
        const count = m.carriedCheeseIds.length;
        m.cheesePickupCooldown = 0.85; // Prevent mouse from instantly re-grabbing dropped cheeses!
        m.carriedCheeseIds.forEach((cid, idx) => {
            const ch = this.cheeses.find((item) => item.id === cid);
            if (!ch)
                return;
            const angle = (idx / Math.max(1, count)) * Math.PI * 2 + this.rng() * 0.6;
            const scatterR = 1.35 + idx * 0.18;
            const dropPos = moveEntityWithCollisions(m.pos, Math.cos(angle) * scatterR, Math.sin(angle) * scatterR, 0.25, 0.25);
            ch.holder = 'world';
            ch.pos = dropPos;
            ch.room = getRoomAtPosition(dropPos);
            // If it was a fake cheese, keep its linked trap armed at the drop location
            if (ch.isFake && ch.trapId) {
                const trap = this.traps.find((t) => t.id === ch.trapId);
                if (trap) {
                    trap.state = 'armed';
                    trap.pos = cloneVec(dropPos);
                    trap.room = ch.room;
                }
            }
        });
        m.carriedCheeseIds = [];
        this.emit({ type: 'cheese_dropped', pos: cloneVec(m.pos), value: count });
    }
    findNearestRetrievableTrap(pos) {
        let best = null;
        let bestDist = GAME_CONSTANTS.TRAP_RETRIEVE_RANGE;
        for (const trap of this.traps) {
            if (trap.state === 'carried')
                continue;
            if (Math.abs(trap.pos.y - pos.y) > 1.2)
                continue;
            const d = dist2D(pos, trap.pos);
            if (d < bestDist) {
                bestDist = d;
                best = trap;
            }
        }
        return best;
    }
    findNearestCheeseForCage(pos) {
        let best = null;
        let bestDist = GAME_CONSTANTS.CAGE_RIG_CHEESE_RANGE;
        for (const ch of this.cheeses) {
            if (ch.holder !== 'world')
                continue;
            if (ch.riggedCageTrapId)
                continue;
            if (Math.abs(ch.pos.y - pos.y) > 1.2)
                continue;
            const d = dist2D(pos, ch.pos);
            if (d < bestDist) {
                bestDist = d;
                best = ch;
            }
        }
        return best;
    }
    canStartPlaceTrap(type) {
        const carried = this.traps.find((t) => t.type === type && t.state === 'carried');
        if (!carried)
            return false;
        if (type === 'ceiling_cage') {
            return this.findNearestCheeseForCage(this.cat.pos) !== null;
        }
        return true;
    }
    completeTrapChannel() {
        const ch = this.cat.channeling;
        if (!ch)
            return;
        if (ch.action === 'retrieve' && ch.trapId) {
            const trap = this.traps.find((t) => t.id === ch.trapId);
            if (!trap || trap.state === 'carried')
                return;
            // Clean up linked cheese or cage rigging
            if (trap.type === 'fake_cheese' && trap.cheeseId) {
                const idx = this.cheeses.findIndex((c) => c.id === trap.cheeseId && c.holder === 'world');
                if (idx >= 0)
                    this.cheeses.splice(idx, 1);
                trap.cheeseId = undefined;
            }
            if (trap.type === 'ceiling_cage' && trap.targetCheeseId) {
                const linked = this.cheeses.find((c) => c.id === trap.targetCheeseId);
                if (linked && linked.riggedCageTrapId === trap.id) {
                    linked.riggedCageTrapId = undefined;
                }
                trap.targetCheeseId = undefined;
            }
            trap.state = 'carried';
            trap.pos = { x: 0, y: -10, z: 0 };
            this.emit({ type: 'trap_retrieved', pos: cloneVec(this.cat.pos) });
            return;
        }
        if (ch.action === 'place' && ch.trapType) {
            const trap = this.traps.find((t) => t.type === ch.trapType && t.state === 'carried');
            if (!trap)
                return;
            const placePos = moveEntityWithCollisions(this.cat.pos, Math.sin(this.cat.yaw) * 0.75, Math.cos(this.cat.yaw) * 0.75, 0.25, 0.25);
            const room = getRoomAtPosition(placePos);
            if (trap.type === 'ceiling_cage') {
                const targetCheese = this.findNearestCheeseForCage(this.cat.pos);
                if (!targetCheese)
                    return;
                trap.state = 'armed';
                trap.pos = cloneVec(targetCheese.pos);
                trap.room = targetCheese.room;
                trap.targetCheeseId = targetCheese.id;
                targetCheese.riggedCageTrapId = trap.id;
            }
            else if (trap.type === 'fake_cheese') {
                const fakeCheeseId = `cheese_${this.nextId++}`;
                trap.state = 'armed';
                trap.pos = cloneVec(placePos);
                trap.room = room;
                trap.cheeseId = fakeCheeseId;
                this.cheeses.push({
                    id: fakeCheeseId,
                    pos: cloneVec(placePos),
                    room,
                    isFake: true,
                    trapId: trap.id,
                    holder: 'world',
                });
            }
            else {
                // glue or floor_button
                trap.state = 'armed';
                trap.pos = cloneVec(placePos);
                trap.room = room;
            }
            this.emit({ type: 'trap_placed', pos: cloneVec(trap.pos), room: trap.room });
        }
    }
    updateMouse(dt, input) {
        const m = this.mouse;
        // 1. Tunnel Picking Mode
        if (m.tunnelState.mode === 'picking') {
            m.vel = { x: 0, y: 0, z: 0 };
            if (input.tunnelCancel) {
                m.tunnelState = { mode: 'none' };
                return;
            }
            if (input.tunnelExitRoom && input.tunnelExitRoom !== m.tunnelState.entryRoom) {
                const total = GAME_CONSTANTS.TUNNEL_BASE_TRAVEL_SEC +
                    m.carriedCheeseIds.length * GAME_CONSTANTS.TUNNEL_EXTRA_PER_CHEESE_SEC;
                m.tunnelState = {
                    mode: 'traveling',
                    entryRoom: m.tunnelState.entryRoom,
                    exitRoom: input.tunnelExitRoom,
                    remaining: total,
                    total,
                    cueSent: false,
                };
            }
            return;
        }
        // 2. Tunnel Traveling Mode
        if (m.tunnelState.mode === 'traveling') {
            const travel = m.tunnelState;
            m.vel = { x: 0, y: 0, z: 0 };
            travel.remaining -= dt;
            const exitHole = MINI_HOLES.find((h) => h.room === travel.exitRoom);
            if (!travel.cueSent &&
                travel.remaining <= GAME_CONSTANTS.TUNNEL_EXIT_CUE_BEFORE_SEC) {
                travel.cueSent = true;
                this.tunnelCues.push({
                    id: `cue_${this.nextId++}`,
                    room: exitHole.room,
                    pos: cloneVec(exitHole.pos),
                    remaining: GAME_CONSTANTS.TUNNEL_EXIT_CUE_BEFORE_SEC + 0.5,
                });
                this.alarms.push({
                    id: `alm_${this.nextId++}`,
                    room: exitHole.room,
                    pos: cloneVec(exitHole.pos),
                    kind: 'tunnel_cue',
                    remaining: 2.2,
                });
                this.emit({ type: 'tunnel_exit_cue', pos: cloneVec(exitHole.pos), room: exitHole.room });
            }
            if (m.tunnelState.remaining <= 0) {
                m.pos = cloneVec(exitHole.exitPos);
                m.yaw = exitHole.facingYaw;
                m.tunnelState = { mode: 'none' };
                this.emit({ type: 'tunnel_exit', pos: cloneVec(m.pos), room: exitHole.room });
            }
            return;
        }
        // 3. Locked in Ceiling Cage, Pounce-Pinned, or Cupped by Cat
        if (m.cuppedByCat || m.cageLockTimer > 0 || m.pouncePinTimer > 0) {
            m.vel = { x: 0, y: 0, z: 0 };
            return;
        }
        // 4. Interact with Mini Hole or Pickup Throwable
        if (input.interact) {
            // Check mini hole first
            const nearHole = MINI_HOLES.find((h) => Math.abs(h.pos.y - m.pos.y) < 1.0 &&
                dist2D(h.pos, m.pos) <= GAME_CONSTANTS.MINI_HOLE_INTERACT_RANGE);
            if (nearHole) {
                m.tunnelState = { mode: 'picking', entryRoom: nearHole.room };
                m.vel = { x: 0, y: 0, z: 0 };
                this.emit({ type: 'tunnel_enter', pos: cloneVec(nearHole.pos), room: nearHole.room });
                return;
            }
            // Check throwable pickup if slot is empty
            if (!m.carriedThrowable) {
                const nearThrowable = this.throwables.find((th) => th.available &&
                    Math.abs(th.pos.y - m.pos.y) < 1.0 &&
                    dist2D(th.pos, m.pos) <= GAME_CONSTANTS.THROWABLE_PICKUP_RANGE);
                if (nearThrowable) {
                    m.carriedThrowable = nearThrowable.kind;
                    nearThrowable.available = false;
                    nearThrowable.respawnTimer = GAME_CONSTANTS.THROWABLE_RESPAWN_SEC;
                }
            }
        }
        // 5. Auto-pickup throwable when walking right over it with empty hand
        if (!m.carriedThrowable) {
            const touchThrowable = this.throwables.find((th) => th.available &&
                Math.abs(th.pos.y - m.pos.y) < 1.0 &&
                dist2D(th.pos, m.pos) <= 0.72);
            if (touchThrowable) {
                m.carriedThrowable = touchThrowable.kind;
                touchThrowable.available = false;
                touchThrowable.respawnTimer = GAME_CONSTANTS.THROWABLE_RESPAWN_SEC;
            }
        }
        // 6. Throw held household item
        if (input.throwItem && m.carriedThrowable) {
            this.launchMouseThrowable(m.carriedThrowable, input.cameraYaw ?? m.yaw);
            m.carriedThrowable = null;
            m.throwAnimTimer = 0.35;
        }
        // 7. Movement
        const move = this.inputToWorldDir(input);
        if (move.mag > 0) {
            const speed = getMouseSpeed(m.carriedCheeseIds.length, m.escapeBoostTimer > 0, m.glueSlowTimer > 0);
            const dx = move.dx * speed * dt;
            const dz = move.dz * speed * dt;
            const nextPos = moveEntityWithCollisions(m.pos, dx, dz, GAME_CONSTANTS.MOUSE_RADIUS, GAME_CONSTANTS.MOUSE_HEIGHT);
            m.vel = {
                x: (nextPos.x - m.pos.x) / dt,
                y: (nextPos.y - m.pos.y) / dt,
                z: (nextPos.z - m.pos.z) / dt,
            };
            m.pos = nextPos;
            m.yaw = Math.atan2(move.dx, move.dz);
        }
        else {
            m.vel = { x: 0, y: 0, z: 0 };
        }
    }
    launchMouseThrowable(kind, aimYaw) {
        const m = this.mouse;
        let dirX = Math.sin(aimYaw);
        let dirZ = Math.cos(aimYaw);
        // Mild aim-assist toward cat if on similar elevation & within ~24 deg cone and 10m
        if (Math.abs(this.cat.pos.y - m.pos.y) < 1.5) {
            const toX = this.cat.pos.x - m.pos.x;
            const toZ = this.cat.pos.z - m.pos.z;
            const d = Math.hypot(toX, toZ);
            if (d > 0.3 && d < 10.5) {
                const nx = toX / d;
                const nz = toZ / d;
                const dot = nx * dirX + nz * dirZ;
                if (dot > 0.88) {
                    dirX = nx;
                    dirZ = nz;
                }
            }
        }
        const speed = GAME_CONSTANTS.THROWABLE_SPEED;
        this.projectiles.push({
            id: `proj_${this.nextId++}`,
            kind,
            effect: throwableEffectOf(kind),
            pos: { x: m.pos.x, y: m.pos.y + 0.35, z: m.pos.z },
            vel: { x: dirX * speed, y: 3.4, z: dirZ * speed },
            ttl: 2.0,
        });
        this.emit({ type: 'throw_launch', pos: cloneVec(m.pos) });
    }
    updateCupping(dt, catInput, mouseInput) {
        const c = this.cat;
        const m = this.mouse;
        // Can initiate cupping when mouse is trapped in ceiling cage OR pinned by a pounce!
        if (!c.cupping) {
            if (catInput.cupHold &&
                (m.cageLockTimer > 0 || m.pouncePinTimer > 0) &&
                c.stunTimer <= 0 &&
                c.slipTimer <= 0 &&
                c.missRecoveryTimer <= 0 &&
                Math.abs(c.pos.y - m.pos.y) < 1.0 &&
                dist2D(c.pos, m.pos) <= GAME_CONSTANTS.CUP_INTERACT_RANGE) {
                c.cupping = true;
                m.cuppedByCat = true;
                m.struggleProgress = 0;
                m.cageLockTimer = 0;
                m.pouncePinTimer = 0;
                c.yaw = Math.atan2(m.pos.x - c.pos.x, m.pos.z - c.pos.z);
                this.emit({ type: 'cup_start', pos: cloneVec(m.pos) });
            }
            return;
        }
        // Active Two-Hand Cup:
        // Ends if cat releases button, cat gets stunned/slipped, or mouse struggles free
        if (!catInput.cupHold || c.stunTimer > 0 || c.slipTimer > 0) {
            this.releaseCup(true);
            return;
        }
        // Continuous HP drain (~1 heart per 2 seconds)
        m.hp = Math.max(0, m.hp - GAME_CONSTANTS.CUP_HP_DRAIN_PER_SEC * dt);
        // Mouse struggle mash with strict server-side rate cap (max 6/sec)
        if (mouseInput.strugglePress) {
            if (this.timeElapsed - m.lastStruggleAcceptedAt >= GAME_CONSTANTS.STRUGGLE_MIN_INTERVAL_SEC) {
                m.lastStruggleAcceptedAt = this.timeElapsed;
                m.struggleProgress = Math.min(1, m.struggleProgress + GAME_CONSTANTS.STRUGGLE_PROGRESS_PER_PRESS);
            }
        }
        if (m.struggleProgress >= 1) {
            this.releaseCup(true);
        }
    }
    releaseCup(grantEscapeBoost) {
        const c = this.cat;
        const m = this.mouse;
        c.cupping = false;
        m.cuppedByCat = false;
        m.struggleProgress = 0;
        if (grantEscapeBoost) {
            m.escapeBoostTimer = GAME_CONSTANTS.MOUSE_ESCAPE_BOOST_SEC;
            m.invulnTimer = GAME_CONSTANTS.MOUSE_HIT_INVULN_SEC;
            this.emit({ type: 'cup_escape', pos: cloneVec(m.pos) });
        }
    }
    updateProjectilesAndSlips(dt) {
        const c = this.cat;
        // 1. Update airborne projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.ttl -= dt;
            p.vel.y -= GAME_CONSTANTS.THROWABLE_GRAVITY * dt;
            p.pos.x += p.vel.x * dt;
            p.pos.y += p.vel.y * dt;
            p.pos.z += p.vel.z * dt;
            // Direct hit check against cat
            const hitCat = Math.abs(p.pos.y - (c.pos.y + 0.45)) < 0.75 && dist2D(p.pos, c.pos) < 0.95;
            if (hitCat) {
                if (p.effect === 'slip') {
                    c.slipTimer = GAME_CONSTANTS.THROWABLE_SLIP_SEC;
                    this.emit({ type: 'cat_slipped', pos: cloneVec(c.pos) });
                }
                else {
                    c.stunTimer = GAME_CONSTANTS.THROWABLE_STUN_SEC;
                    this.emit({ type: 'cat_stunned', pos: cloneVec(c.pos) });
                }
                this.projectiles.splice(i, 1);
                continue;
            }
            // Ground impact check (floor 0 or floor 2)
            const floorY = p.pos.y >= 3.0 ? 4.2 : 0;
            if (p.pos.y <= floorY + 0.08 || p.ttl <= 0) {
                if (p.effect === 'slip') {
                    this.slipZones.push({
                        id: `slip_${this.nextId++}`,
                        kind: p.kind,
                        pos: { x: p.pos.x, y: floorY, z: p.pos.z },
                        remaining: GAME_CONSTANTS.THROWABLE_SLIP_ZONE_DURATION_SEC,
                    });
                }
                this.projectiles.splice(i, 1);
            }
        }
        // 2. Update ground slip zones (marbles / soap)
        for (let i = this.slipZones.length - 1; i >= 0; i--) {
            const z = this.slipZones[i];
            z.remaining -= dt;
            if (z.remaining <= 0) {
                this.slipZones.splice(i, 1);
                continue;
            }
            if (c.slipTimer <= 0 &&
                Math.abs(c.pos.y - z.pos.y) < 0.8 &&
                dist2D(c.pos, z.pos) <= GAME_CONSTANTS.THROWABLE_SLIP_ZONE_RADIUS) {
                c.slipTimer = GAME_CONSTANTS.THROWABLE_SLIP_SEC;
                this.emit({ type: 'cat_slipped', pos: cloneVec(c.pos) });
                this.slipZones.splice(i, 1);
            }
        }
    }
    updateWorldInteractions(dt) {
        const m = this.mouse;
        if (m.tunnelState.mode !== 'none')
            return;
        // 1. Cheese pickup (when under carry cap, not locked/pinned/cupped, and not in post-drop cooldown)
        if (!m.cuppedByCat &&
            m.cageLockTimer <= 0 &&
            m.pouncePinTimer <= 0 &&
            m.cheesePickupCooldown <= 0 &&
            m.carriedCheeseIds.length < GAME_CONSTANTS.MOUSE_MAX_CARRY) {
            let nearestCheese = null;
            let nearestDist = GAME_CONSTANTS.CHEESE_PICKUP_RANGE;
            for (const ch of this.cheeses) {
                if (ch.holder !== 'world')
                    continue;
                if (Math.abs(ch.pos.y - m.pos.y) > 0.8)
                    continue;
                const d = dist2D(ch.pos, m.pos);
                if (d <= nearestDist) {
                    nearestDist = d;
                    nearestCheese = ch;
                }
            }
            if (nearestCheese) {
                const ch = nearestCheese;
                ch.holder = 'mouse';
                m.carriedCheeseIds.push(ch.id);
                this.emit({ type: 'cheese_pickup', pos: cloneVec(ch.pos), room: ch.room });
                // Check if a Ceiling Cage was rigged above this cheese!
                if (ch.riggedCageTrapId) {
                    const cage = this.traps.find((t) => t.id === ch.riggedCageTrapId && t.state === 'armed');
                    ch.riggedCageTrapId = undefined;
                    if (cage) {
                        cage.state = 'triggered';
                        cage.targetCheeseId = undefined;
                        cage.pos = cloneVec(m.pos);
                        cage.room = getRoomAtPosition(m.pos);
                        cage.triggeredGlowTimer = 4.0;
                        m.cageLockTimer = GAME_CONSTANTS.CAGE_LOCK_DURATION_SEC;
                        this.alarms.push({
                            id: `alm_${this.nextId++}`,
                            room: cage.room,
                            pos: cloneVec(cage.pos),
                            kind: 'ceiling_cage',
                            remaining: 4.5,
                        });
                        this.emit({ type: 'cage_dropped', pos: cloneVec(m.pos), room: cage.room });
                    }
                }
            }
        }
        // 2. Armed Floor Traps (Invisible Glue & Floor Button)
        if (!m.cuppedByCat) {
            for (const trap of this.traps) {
                if (trap.state !== 'armed')
                    continue;
                if (Math.abs(trap.pos.y - m.pos.y) > 0.8)
                    continue;
                if (trap.type === 'glue' &&
                    dist2D(trap.pos, m.pos) <= GAME_CONSTANTS.GLUE_TRIGGER_RADIUS) {
                    trap.state = 'triggered';
                    trap.triggeredGlowTimer = 5.0;
                    m.glueSlowTimer = GAME_CONSTANTS.GLUE_SLOW_DURATION_SEC;
                    this.emit({ type: 'glue_triggered', pos: cloneVec(trap.pos), room: trap.room });
                }
                else if (trap.type === 'floor_button' &&
                    dist2D(trap.pos, m.pos) <= GAME_CONSTANTS.BUTTON_TRIGGER_RADIUS) {
                    trap.state = 'triggered';
                    trap.triggeredGlowTimer = GAME_CONSTANTS.BUTTON_ALARM_DURATION_SEC;
                    this.alarms.push({
                        id: `alm_${this.nextId++}`,
                        room: trap.room,
                        pos: cloneVec(trap.pos),
                        kind: 'floor_button',
                        remaining: GAME_CONSTANTS.BUTTON_ALARM_DURATION_SEC,
                    });
                    this.emit({ type: 'button_alarm', pos: cloneVec(trap.pos), room: trap.room });
                }
            }
        }
        // 3. Main Mouse Hole (Storage Room corner): Deposit & Healing
        const distToMainHole = m.pos.y < 1.0 ? dist2D(m.pos, MAIN_MOUSE_HOLE.depositPos) : 999;
        // Auto-deposit cheeses upon entering main hole zone
        if (distToMainHole <= GAME_CONSTANTS.MAIN_HOLE_DEPOSIT_RADIUS && m.carriedCheeseIds.length > 0) {
            const carried = [...m.carriedCheeseIds];
            m.carriedCheeseIds = [];
            let realScored = 0;
            let fakeFound = 0;
            for (const cid of carried) {
                const idx = this.cheeses.findIndex((c) => c.id === cid);
                if (idx < 0)
                    continue;
                const ch = this.cheeses[idx];
                if (!ch.isFake) {
                    // Real cheese! Score + queue 5s replenishment
                    this.cheeses.splice(idx, 1);
                    this.score++;
                    realScored++;
                    this.pendingReplenishTimers.push(GAME_CONSTANTS.CHEESE_REPLENISH_DELAY_SEC);
                }
                else {
                    // Fake cheese! Discovered at main hole -> throw back outside hole for cat to retrieve
                    this.cheeses.splice(idx, 1);
                    fakeFound++;
                    if (ch.trapId) {
                        const trap = this.traps.find((t) => t.id === ch.trapId);
                        if (trap) {
                            trap.state = 'triggered';
                            trap.cheeseId = undefined;
                            trap.pos = {
                                x: MAIN_MOUSE_HOLE.fakeThrowPos.x + (this.rng() - 0.5) * 1.2,
                                y: 0,
                                z: MAIN_MOUSE_HOLE.fakeThrowPos.z + (this.rng() - 0.5) * 1.2,
                            };
                            trap.room = 'storage';
                            trap.triggeredGlowTimer = 4.0;
                        }
                    }
                }
            }
            if (realScored > 0) {
                this.emit({
                    type: 'cheese_deposit',
                    pos: cloneVec(MAIN_MOUSE_HOLE.depositPos),
                    value: realScored,
                });
            }
            if (fakeFound > 0) {
                this.emit({
                    type: 'fake_cheese_discovered',
                    pos: cloneVec(MAIN_MOUSE_HOLE.fakeThrowPos),
                    value: fakeFound,
                });
            }
        }
        // Healing inside main hole alcove: 1 heart per 20 seconds [LOCKED]
        const inHealZone = m.pos.y < 1.0 && dist2D(m.pos, MAIN_MOUSE_HOLE.depositPos) <= GAME_CONSTANTS.MAIN_HOLE_HEAL_RADIUS;
        m.inMainHole = inHealZone;
        if (inHealZone && m.hp < m.maxHp) {
            m.healProgress += dt;
            if (m.healProgress >= GAME_CONSTANTS.MOUSE_HEAL_INTERVAL_SEC) {
                m.healProgress -= GAME_CONSTANTS.MOUSE_HEAL_INTERVAL_SEC;
                m.hp = Math.min(m.maxHp, Math.floor(m.hp) + 1);
                this.emit({ type: 'heal_complete', pos: cloneVec(m.pos), value: m.hp });
            }
        }
        else if (!inHealZone) {
            m.healProgress = Math.max(0, m.healProgress - dt * 2);
        }
        else {
            m.healProgress = 0;
        }
    }
    /**
     * Produces a role-filtered snapshot so clients never receive hidden information
     * (e.g., mouse never learns whether a world/carried cheese is fake or where invisible glue is!).
     */
    getSnapshotForRole(viewerRole) {
        const remaining = Math.max(0, GAME_CONSTANTS.MATCH_DURATION_SEC - this.timeElapsed);
        const scentActive = remaining <= GAME_CONSTANTS.SCENT_TIPS_START_REMAINING_SEC;
        // Scent tips: last 3 minutes, mouse only; includes BOTH real and armed fake cheeses!
        const scentTips = scentActive && viewerRole !== 'cat'
            ? this.cheeses
                .filter((c) => c.holder === 'world')
                .map((c) => ({
                id: c.id,
                pos: cloneVec(c.pos),
                room: c.room,
            }))
            : [];
        // Mask cheese isFake flag for mouse so fake cheese cannot be inspected in network packets
        const visibleCheeses = this.cheeses.map((c) => ({
            ...c,
            pos: cloneVec(c.pos),
            isFake: viewerRole === 'mouse' ? false : c.isFake,
            trapId: viewerRole === 'mouse' ? undefined : c.trapId,
            riggedCageTrapId: viewerRole === 'mouse' ? undefined : c.riggedCageTrapId,
        }));
        // Mask hidden traps for mouse:
        // - Armed invisible glue is 100% invisible to mouse (visible to cat; visible to both once triggered!)
        // - Armed fake_cheese is rendered solely as a normal CheeseEntity to mouse
        const visibleTraps = this.traps
            .filter((t) => {
            if (viewerRole !== 'mouse')
                return true;
            if (t.state === 'carried')
                return false;
            if (t.type === 'fake_cheese' && t.state === 'armed')
                return false;
            if (t.type === 'glue' && t.state === 'armed')
                return false;
            return true;
        })
            .map((t) => ({ ...t, pos: cloneVec(t.pos) }));
        return {
            tick: this.tick,
            timeElapsed: this.timeElapsed,
            timeRemaining: remaining,
            score: this.score,
            targetScore: GAME_CONSTANTS.TARGET_CHEESES_TO_WIN,
            status: this.status,
            winner: this.winner,
            winReason: this.winReason,
            disconnectedRole: this.disconnectedRole,
            disconnectCountdown: this.disconnectCountdown,
            scentActive,
            cat: {
                ...this.cat,
                pos: cloneVec(this.cat.pos),
                vel: cloneVec(this.cat.vel),
                channeling: this.cat.channeling ? { ...this.cat.channeling } : null,
            },
            mouse: {
                ...this.mouse,
                pos: cloneVec(this.mouse.pos),
                vel: cloneVec(this.mouse.vel),
                carriedCheeseIds: [...this.mouse.carriedCheeseIds],
                tunnelState: { ...this.mouse.tunnelState },
            },
            cheeses: visibleCheeses,
            traps: visibleTraps,
            throwables: this.throwables.map((th) => ({ ...th, pos: cloneVec(th.pos) })),
            projectiles: this.projectiles.map((p) => ({
                ...p,
                pos: cloneVec(p.pos),
                vel: cloneVec(p.vel),
            })),
            slipZones: this.slipZones.map((s) => ({ ...s, pos: cloneVec(s.pos) })),
            scentTips,
            alarms: viewerRole === 'mouse' ? [] : this.alarms.map((a) => ({ ...a, pos: cloneVec(a.pos) })),
            tunnelCues: this.tunnelCues.map((tc) => ({ ...tc, pos: cloneVec(tc.pos) })),
            events: this.tickEvents.map((e) => ({ ...e, pos: e.pos ? cloneVec(e.pos) : undefined })),
        };
    }
    // Test helper accessors (also useful for AI bot)
    getRawState() {
        return {
            cat: this.cat,
            mouse: this.mouse,
            cheeses: this.cheeses,
            traps: this.traps,
            throwables: this.throwables,
            score: this.score,
            timeElapsed: this.timeElapsed,
            status: this.status,
            winner: this.winner,
            winReason: this.winReason,
        };
    }
}
