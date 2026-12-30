import { AIR_CONTROL_MULT, AIR_DRAG, BALL_RADIUS, BASE_ACCEL, CHARGED_FORWARD_BOOST, CHARGED_JUMP_VEL, CONFLICT_THRESHOLD, COUNTDOWN_SECONDS, CRUMBLE_RESPAWN_SEC, CRUMBLE_SHAKE_SEC, FALL_KILL_Y, GRAVITY, GROUND_DRAG, JUMP_CHARGE_FULL_SEC, JUMP_COOLDOWN_SEC, JUMP_WINDOW_SEC, MAX_SPEED, RESPAWN_DURATION_SEC, SIM_DT, SOLO_WOBBLE_SIDE_IMPULSE, SOLO_WOBBLE_VEL, SYNC_ANGLE_COS_THRESHOLD, SYNC_BOOST_MULT, SYNC_GROUND_DRAG, SYNC_HOLD_SEC, TAP_JUMP_VEL, } from './constants.js';
import { computeProgress, createInitialCones, createInitialCrumbles, createInitialSeesaws, getCourse, getFerryPos, getPendulumBobPos, getPusherCenterX, sampleCourseSurface, } from './courseLayout.js';
function multiplyQuat(a, b) {
    return {
        x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
}
function normalizeQuat(q) {
    const len = Math.hypot(q.x, q.y, q.z, q.w) || 1;
    return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}
function axisAngleQuat(ax, ay, az, angle) {
    const len = Math.hypot(ax, ay, az);
    if (len < 1e-6 || Math.abs(angle) < 1e-7)
        return { x: 0, y: 0, z: 0, w: 1 };
    const half = angle * 0.5;
    const s = Math.sin(half) / len;
    return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(half) };
}
function clampInput(ix, iz) {
    if (!Number.isFinite(ix) || !Number.isFinite(iz))
        return { ix: 0, iz: 0 };
    const len = Math.hypot(ix, iz);
    if (len < 0.08)
        return { ix: 0, iz: 0 };
    if (len > 1)
        return { ix: ix / len, iz: iz / len };
    return { ix, iz };
}
export class HamsterRaceEngine {
    roomCode;
    mode = 'obstacle_race';
    courseId = 'park_gauntlet';
    phase = 'lobby';
    hostPlayerId = '';
    countdownSec = 0;
    elapsedSec = 0;
    players = [];
    balls = [];
    cones = [];
    ferries = [];
    prevFerries = [];
    seesaws = [];
    crumbles = [];
    finishSummary = null;
    jumpCooldownByBall = new Map();
    rngState = 1337;
    constructor(roomCode, initialCourse = 'park_gauntlet') {
        this.roomCode = roomCode;
        this.courseId = initialCourse;
        this.resetWorld();
    }
    getCourseDef() {
        return getCourse(this.courseId);
    }
    nextRand() {
        this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
        return this.rngState / 0xffffffff;
    }
    selectCourse(courseId) {
        if (this.phase !== 'lobby' && this.phase !== 'finished')
            return false;
        if (!['park_gauntlet', 'canopy_tower', 'sky_hell'].includes(courseId))
            return false;
        this.courseId = courseId;
        this.resetWorld();
        return true;
    }
    resetWorld() {
        const course = this.getCourseDef();
        this.elapsedSec = 0;
        this.countdownSec = 0;
        this.finishSummary = null;
        this.cones = createInitialCones(course);
        this.ferries = course.ferries.map((f) => getFerryPos(f, 0));
        this.prevFerries = this.ferries.map((f) => ({ ...f }));
        this.seesaws = createInitialSeesaws(course);
        this.crumbles = createInitialCrumbles(course);
        this.jumpCooldownByBall.clear();
        this.balls = [this.createFreshBall(0)];
        for (const p of this.players) {
            p.ballId = 0;
            p.input = { ix: 0, iz: 0 };
            p.jumpHeld = false;
            p.jumpCharge = 0;
            p.jumpPulse = 0;
            p.ping = null;
            p.pingTimer = 0;
            p.syncSamples = 0;
            p.syncAlignedSum = 0;
            p.rebelScore = 0;
        }
    }
    createFreshBall(id) {
        const start = this.getCourseDef().checkpoints[0].spawn;
        return {
            id,
            pos: { x: start.x, y: start.y + BALL_RADIUS, z: start.z },
            vel: { x: 0, y: 0, z: 0 },
            quat: { x: 0, y: 0, z: 0, w: 1 },
            grounded: true,
            syncLevel: 0,
            syncCharge: 0,
            syncBoostActive: false,
            conflictLevel: 0,
            teamJumpCharge: 0,
            chargingCount: 0,
            respawnTimer: 0,
            checkpointIndex: 0,
            jumpWindowTimer: 0,
            jumpVoters: [],
            jumpVoteChargeSum: 0,
            lastHopType: 'none',
            lastHopSeq: 0,
            lastBonkSeq: 0,
            lastCheckpointSeq: 0,
            progress: 0,
            altitude: 0,
            falls: 0,
        };
    }
    addPlayer(playerId, name) {
        const usedSlots = new Set(this.players.map((p) => p.slot));
        let chosenSlot = null;
        for (const s of [0, 1, 2, 3]) {
            if (!usedSlots.has(s)) {
                chosenSlot = s;
                break;
            }
        }
        if (chosenSlot === null)
            return null;
        const cleanName = (name || `倉鼠 ${chosenSlot + 1}`).trim().slice(0, 16) || `倉鼠 ${chosenSlot + 1}`;
        const p = {
            playerId,
            name: cleanName,
            slot: chosenSlot,
            ballId: 0,
            ready: false,
            connected: true,
            input: { ix: 0, iz: 0 },
            jumpHeld: false,
            jumpCharge: 0,
            jumpPulse: 0,
            ping: null,
            pingTimer: 0,
            syncSamples: 0,
            syncAlignedSum: 0,
            rebelScore: 0,
        };
        this.players.push(p);
        if (!this.hostPlayerId)
            this.hostPlayerId = playerId;
        return p;
    }
    removePlayer(playerId) {
        this.players = this.players.filter((p) => p.playerId !== playerId);
        if (this.hostPlayerId === playerId) {
            this.hostPlayerId = this.players.find((p) => p.connected)?.playerId ?? this.players[0]?.playerId ?? '';
        }
    }
    setPlayerConnected(playerId, connected) {
        const p = this.players.find((x) => x.playerId === playerId);
        if (!p)
            return;
        p.connected = connected;
        if (!connected) {
            p.input = { ix: 0, iz: 0 };
            p.jumpHeld = false;
            p.jumpCharge = 0;
        }
        if (!connected && this.hostPlayerId === playerId) {
            const nextHost = this.players.find((x) => x.connected);
            if (nextHost)
                this.hostPlayerId = nextHost.playerId;
        }
    }
    setReady(playerId, ready) {
        const p = this.players.find((x) => x.playerId === playerId);
        if (p && this.phase === 'lobby') {
            p.ready = ready;
        }
    }
    startCountdown() {
        const activeCount = this.players.filter((p) => p.connected).length;
        if (activeCount < 2)
            return false;
        this.resetWorld();
        this.phase = 'countdown';
        this.countdownSec = COUNTDOWN_SECONDS;
        return true;
    }
    setInput(playerId, ix, iz) {
        const p = this.players.find((x) => x.playerId === playerId);
        if (!p)
            return;
        p.input = clampInput(ix, iz);
    }
    triggerPing(playerId, ping) {
        const p = this.players.find((x) => x.playerId === playerId);
        if (!p)
            return;
        p.ping = ping;
        p.pingTimer = 2.1;
    }
    /**
     * Hold-to-charge & Release-together Sync Hop!
     * Pressing starts charging (0 -> 1 over 0.75s); releasing casts the jump vote with that charge!
     */
    setJumpHold(playerId, holding) {
        const p = this.players.find((x) => x.playerId === playerId && x.connected);
        if (!p)
            return;
        if (this.phase !== 'racing') {
            p.jumpHeld = false;
            p.jumpCharge = 0;
            return;
        }
        if (holding) {
            if (!p.jumpHeld) {
                p.jumpHeld = true;
                p.jumpCharge = 0.05;
            }
        }
        else if (p.jumpHeld) {
            const releasedCharge = p.jumpCharge;
            p.jumpHeld = false;
            p.jumpCharge = 0;
            this.castJumpVote(p, releasedCharge);
        }
    }
    /** Instant tap fallback (treated as low-charge tap hop) */
    triggerJump(playerId) {
        if (this.phase !== 'racing')
            return;
        const p = this.players.find((x) => x.playerId === playerId && x.connected);
        if (!p)
            return;
        p.jumpHeld = false;
        p.jumpCharge = 0;
        this.castJumpVote(p, 0.15);
    }
    castJumpVote(p, charge) {
        const ball = this.balls.find((b) => b.id === p.ballId);
        if (!ball || ball.respawnTimer > 0)
            return;
        p.jumpPulse = 0.45;
        const cd = this.jumpCooldownByBall.get(ball.id) ?? 0;
        if (cd > 0 || !ball.grounded)
            return;
        if (!ball.jumpVoters.includes(p.playerId)) {
            ball.jumpVoters.push(p.playerId);
            ball.jumpVoteChargeSum += Math.max(0, Math.min(1, charge));
        }
        if (ball.jumpWindowTimer <= 0) {
            ball.jumpWindowTimer = JUMP_WINDOW_SEC;
        }
        const crew = this.players.filter((x) => x.connected && x.ballId === ball.id);
        if (crew.length >= 1 && ball.jumpVoters.length >= crew.length) {
            this.resolveBallJump(ball, crew);
        }
    }
    resolveBallJump(ball, crew) {
        const votes = ball.jumpVoters.length;
        const avgCharge = votes > 0 ? ball.jumpVoteChargeSum / votes : 0;
        ball.jumpVoters = [];
        ball.jumpVoteChargeSum = 0;
        ball.jumpWindowTimer = 0;
        if (votes <= 0 || !ball.grounded)
            return;
        const crewCount = Math.max(1, crew.length);
        let syncFactor = 0;
        let hopType = 'solo_wobble';
        const isFullSync = (crewCount <= 2 && votes >= crewCount) ||
            (crewCount === 3 && votes >= 3) ||
            (crewCount >= 4 && votes >= 4);
        const isPartialSync = (crewCount === 3 && votes === 2) || (crewCount >= 4 && votes === 3);
        if (isFullSync) {
            syncFactor = 1.0;
            hopType = avgCharge >= 0.52 ? 'super_charge_hop' : 'full_sync_hop';
        }
        else if (isPartialSync) {
            syncFactor = 0.8;
            hopType = 'partial_hop';
        }
        else {
            syncFactor = 0;
            hopType = 'solo_wobble';
        }
        if (hopType === 'solo_wobble') {
            // Hilarious & genuinely dangerous lopsided wobble kick on curbless beams!
            ball.vel.y = Math.max(ball.vel.y, SOLO_WOBBLE_VEL + avgCharge * 1.4);
            const sideSign = this.nextRand() < 0.5 ? -1 : 1;
            ball.vel.x += sideSign * (SOLO_WOBBLE_SIDE_IMPULSE + avgCharge * 1.8);
        }
        else {
            const targetVy = (TAP_JUMP_VEL + (CHARGED_JUMP_VEL - TAP_JUMP_VEL) * avgCharge) * syncFactor;
            ball.vel.y = Math.max(ball.vel.y, targetVy);
            // Compute average team aim direction for charged forward leap!
            let sumX = 0;
            let sumZ = 0;
            for (const m of crew) {
                sumX += m.input.ix;
                sumZ += m.input.iz;
            }
            const aimLen = Math.hypot(sumX, sumZ);
            const boostMag = (1.2 + CHARGED_FORWARD_BOOST * avgCharge) * syncFactor;
            if (aimLen > 0.15) {
                ball.vel.x += (sumX / aimLen) * boostMag;
                ball.vel.z += (sumZ / aimLen) * boostMag;
            }
            else {
                // Default gentle forward leap if releasing while stationary
                ball.vel.z -= boostMag * 0.55;
            }
        }
        ball.grounded = false;
        ball.lastHopType = hopType;
        ball.lastHopSeq += 1;
        this.jumpCooldownByBall.set(ball.id, JUMP_COOLDOWN_SEC);
    }
    step(dt = SIM_DT) {
        for (const p of this.players) {
            if (p.pingTimer > 0) {
                p.pingTimer = Math.max(0, p.pingTimer - dt);
                if (p.pingTimer === 0)
                    p.ping = null;
            }
            if (p.jumpPulse > 0) {
                p.jumpPulse = Math.max(0, p.jumpPulse - dt);
            }
            if (this.phase === 'racing' && p.jumpHeld && p.connected) {
                p.jumpCharge = Math.min(1, p.jumpCharge + dt / JUMP_CHARGE_FULL_SEC);
            }
            else if (this.phase !== 'racing') {
                p.jumpHeld = false;
                p.jumpCharge = 0;
            }
        }
        if (this.phase === 'countdown') {
            this.countdownSec -= dt;
            if (this.countdownSec <= 0) {
                this.countdownSec = 0;
                this.phase = 'racing';
            }
            return;
        }
        if (this.phase !== 'racing')
            return;
        const course = this.getCourseDef();
        this.elapsedSec += dt;
        // 1. Advance Moving Sky Ferries (record previous positions for friction riding!)
        this.prevFerries = this.ferries.map((f) => ({ ...f }));
        this.ferries = course.ferries.map((f) => getFerryPos(f, this.elapsedSec));
        // 2. Advance Crumbling Tiles timers
        for (const tile of this.crumbles) {
            if (tile.status === 'shaking') {
                tile.timer -= dt;
                if (tile.timer <= 0) {
                    tile.status = 'fallen';
                    tile.timer = CRUMBLE_RESPAWN_SEC;
                }
            }
            else if (tile.status === 'fallen') {
                tile.timer -= dt;
                if (tile.timer <= 0) {
                    tile.status = 'solid';
                    tile.timer = 0;
                }
            }
        }
        // 3. Step Balls & Seesaws
        for (const ball of this.balls) {
            this.stepBall(ball, course, dt);
        }
        this.stepSeesaws(course, dt);
        this.stepCones(dt);
    }
    stepSeesaws(course, dt) {
        for (let i = 0; i < course.seesaws.length; i++) {
            const def = course.seesaws[i];
            const st = this.seesaws[i];
            if (!st)
                continue;
            // Spring restoration + damping
            let torque = -st.angle * 3.8 - st.angVel * 2.4;
            // Apply ball weight torque if any grounded ball stands on this seesaw
            for (const ball of this.balls) {
                if (ball.respawnTimer > 0)
                    continue;
                const onX = Math.abs(ball.pos.x - def.cx) <= def.width * 0.5 + 0.3;
                const onZ = Math.abs(ball.pos.z - def.cz) <= def.length * 0.5 + 0.3;
                const nearY = Math.abs(ball.pos.y - BALL_RADIUS - def.cy) < 2.2;
                if (onX && onZ && nearY && ball.grounded) {
                    if (def.tiltAxis === 'z') {
                        // Standing on +X pushes right edge DOWN (angle becomes negative!)
                        const normOff = (ball.pos.x - def.cx) / (def.width * 0.5);
                        torque += -normOff * 4.4;
                    }
                    else {
                        // Standing on -Z (front) pushes front edge DOWN (angle becomes negative!)
                        const normOff = -(ball.pos.z - def.cz) / (def.length * 0.5);
                        torque += -normOff * 3.8;
                    }
                }
            }
            st.angVel += torque * dt;
            st.angle += st.angVel * dt;
            if (st.angle > def.maxAngle) {
                st.angle = def.maxAngle;
                if (st.angVel > 0)
                    st.angVel = 0;
            }
            else if (st.angle < -def.maxAngle) {
                st.angle = -def.maxAngle;
                if (st.angVel < 0)
                    st.angVel = 0;
            }
        }
    }
    stepBall(ball, course, dt) {
        const cd = this.jumpCooldownByBall.get(ball.id) ?? 0;
        if (cd > 0) {
            this.jumpCooldownByBall.set(ball.id, Math.max(0, cd - dt));
        }
        if (ball.respawnTimer > 0) {
            ball.respawnTimer = Math.max(0, ball.respawnTimer - dt);
            ball.vel.x = 0;
            ball.vel.y = 0;
            ball.vel.z = 0;
            ball.syncCharge = 0;
            ball.syncBoostActive = false;
            ball.conflictLevel = 0;
            ball.teamJumpCharge = 0;
            ball.chargingCount = 0;
            if (ball.respawnTimer === 0) {
                const cp = course.checkpoints[ball.checkpointIndex] ?? course.checkpoints[0];
                ball.pos = { x: cp.spawn.x, y: cp.spawn.y + BALL_RADIUS + 0.45, z: cp.spawn.z };
                ball.grounded = false;
            }
            return;
        }
        const crew = this.players.filter((p) => p.connected && p.ballId === ball.id);
        const crewCount = Math.max(1, crew.length);
        // Track live team charge HUD readout
        let chargingCount = 0;
        let chargeSum = 0;
        for (const p of crew) {
            if (p.jumpHeld) {
                chargingCount += 1;
                chargeSum += p.jumpCharge;
            }
        }
        ball.chargingCount = chargingCount;
        ball.teamJumpCharge = chargingCount > 0 ? chargeSum / crewCount : 0;
        // Resolve expired jump release sync window
        if (ball.jumpWindowTimer > 0) {
            ball.jumpWindowTimer -= dt;
            if (ball.jumpWindowTimer <= 0) {
                this.resolveBallJump(ball, crew);
            }
        }
        // 1. Combine player inputs: normalized vector average + alignment + conflict
        let sumX = 0;
        let sumZ = 0;
        let sumMag = 0;
        const movers = [];
        for (const p of crew) {
            const mag = Math.hypot(p.input.ix, p.input.iz);
            sumX += p.input.ix;
            sumZ += p.input.iz;
            sumMag += mag;
            if (mag > 0.15)
                movers.push(p);
        }
        const avgX = sumX / crewCount;
        const avgZ = sumZ / crewCount;
        const avgVecMag = Math.hypot(avgX, avgZ);
        const avgIndividualMag = sumMag / crewCount;
        const conflict = Math.max(0, Math.min(1, avgIndividualMag - avgVecMag));
        ball.conflictLevel = conflict;
        let allAligned = false;
        let syncRatio = 0;
        if (movers.length >= 2 && avgVecMag > 0.35) {
            const dirX = avgX / avgVecMag;
            const dirZ = avgZ / avgVecMag;
            let dotSum = 0;
            let minDot = 1;
            for (const m of movers) {
                const mLen = Math.hypot(m.input.ix, m.input.iz) || 1;
                const dot = (m.input.ix / mLen) * dirX + (m.input.iz / mLen) * dirZ;
                dotSum += dot;
                if (dot < minDot)
                    minDot = dot;
            }
            syncRatio = Math.max(0, Math.min(1, dotSum / movers.length));
            if (movers.length === crew.length && minDot >= SYNC_ANGLE_COS_THRESHOLD) {
                allAligned = true;
            }
            for (const m of movers) {
                const mLen = Math.hypot(m.input.ix, m.input.iz) || 1;
                const dot = (m.input.ix / mLen) * dirX + (m.input.iz / mLen) * dirZ;
                m.syncSamples += 1;
                m.syncAlignedSum += Math.max(0, (dot + 1) * 0.5);
                if (dot < 0.25)
                    m.rebelScore += (0.5 - dot) * dt;
                if (m.input.iz > 0.35 && avgZ < -0.1)
                    m.rebelScore += 0.9 * dt;
            }
        }
        else if (movers.length >= 2 && conflict > CONFLICT_THRESHOLD) {
            const someoneForward = movers.some((m) => m.input.iz < -0.25);
            for (const m of movers) {
                m.syncSamples += 1;
                if (someoneForward && m.input.iz > 0.25) {
                    m.rebelScore += 1.25 * dt;
                }
            }
        }
        else if (movers.length === 1 && crew.length >= 2) {
            syncRatio = 0.25;
        }
        ball.syncLevel = syncRatio;
        if (allAligned && ball.grounded) {
            ball.syncCharge = Math.min(1, ball.syncCharge + dt / SYNC_HOLD_SEC);
            if (ball.syncCharge >= 1)
                ball.syncBoostActive = true;
        }
        else {
            ball.syncCharge = Math.max(0, ball.syncCharge - dt * 1.45);
            if (ball.syncCharge < 0.15)
                ball.syncBoostActive = false;
        }
        // 2. Apply propulsion forces + funny conflict jitter
        const controlScale = ball.grounded ? 1 : AIR_CONTROL_MULT;
        const boostMult = ball.syncBoostActive ? SYNC_BOOST_MULT : 1.0;
        ball.vel.x += avgX * BASE_ACCEL * boostMult * controlScale * dt;
        ball.vel.z += avgZ * BASE_ACCEL * boostMult * controlScale * dt;
        if (conflict > CONFLICT_THRESHOLD && ball.grounded) {
            const jitterIntensity = (conflict - CONFLICT_THRESHOLD) / (1 - CONFLICT_THRESHOLD);
            const wobbleWave = Math.sin(this.elapsedSec * 23 + ball.id) * 8.4 + (this.nextRand() - 0.5) * 5.2;
            ball.vel.x += wobbleWave * jitterIntensity * dt;
            ball.vel.z += Math.cos(this.elapsedSec * 19) * 2.8 * jitterIntensity * dt;
        }
        // 3. Crosswind Fan Zones!
        for (const wz of course.windZones) {
            if (ball.pos.x >= wz.minX &&
                ball.pos.x <= wz.maxX &&
                ball.pos.y >= wz.minY &&
                ball.pos.y <= wz.maxY &&
                ball.pos.z <= wz.zStart &&
                ball.pos.z >= wz.zEnd) {
                ball.vel.x += wz.forceX * dt;
            }
        }
        // 4. Current surface slopes, ferry carry, & speed pads
        const surface = sampleCourseSurface(course, ball.pos.x, ball.pos.y - BALL_RADIUS, ball.pos.z, this.ferries, this.seesaws, this.crumbles);
        if (ball.grounded && surface.supported) {
            // Slope gravity along both X (seesaw lateral tilt!) and Z (ramps & teeter-totters!)
            ball.vel.x += -surface.slopeX * GRAVITY * 0.72 * dt;
            ball.vel.z += -surface.slopeZ * GRAVITY * 0.52 * dt;
            if (surface.deck?.speedBoost && avgZ < -0.1) {
                ball.vel.z -= surface.deck.speedBoost * dt;
            }
            // Carry ball seamlessly along Moving Sky Ferry!
            if (surface.ferryId !== null) {
                const curF = this.ferries.find((f) => f.id === surface.ferryId);
                const prevF = this.prevFerries.find((f) => f.id === surface.ferryId);
                if (curF && prevF) {
                    ball.pos.x += curF.x - prevF.x;
                    ball.pos.y += curF.y - prevF.y;
                    ball.pos.z += curF.z - prevF.z;
                }
            }
        }
        // Heavier rolling inertia drag & speed cap
        const drag = ball.grounded ? (ball.syncBoostActive ? SYNC_GROUND_DRAG : GROUND_DRAG) : AIR_DRAG;
        const damp = Math.max(0, 1 - drag * dt);
        ball.vel.x *= damp;
        ball.vel.z *= damp;
        const maxSpd = MAX_SPEED * boostMult;
        const horizSpd = Math.hypot(ball.vel.x, ball.vel.z);
        if (horizSpd > maxSpd) {
            const k = maxSpd / horizSpd;
            ball.vel.x *= k;
            ball.vel.z *= k;
        }
        ball.vel.y -= GRAVITY * dt;
        // 5. Integrate position
        ball.pos.x += ball.vel.x * dt;
        ball.pos.y += ball.vel.y * dt;
        ball.pos.z += ball.vel.z * dt;
        // 6. Re-sample 3D Multi-Tier Surface Support!
        const nextSurf = sampleCourseSurface(course, ball.pos.x, ball.pos.y - BALL_RADIUS, ball.pos.z, this.ferries, this.seesaws, this.crumbles);
        if (nextSurf.supported) {
            const floorY = nextSurf.y + BALL_RADIUS;
            if (ball.pos.y <= floorY && ball.vel.y <= 1.6 && ball.pos.y >= floorY - 1.75) {
                // Trigger bounce sound if falling from a high tier (2F -> 1F smash!)
                if (ball.vel.y < -9.5) {
                    ball.lastBonkSeq += 1;
                }
                ball.pos.y = floorY;
                if (nextSurf.slopeZ !== 0 && ball.vel.z < -2.0) {
                    const slopeUpVel = -ball.vel.z * (-nextSurf.slopeZ);
                    ball.vel.y = Math.max(0, slopeUpVel * 0.9);
                }
                else {
                    ball.vel.y = 0;
                }
                ball.grounded = true;
                // Trigger Crumbling Red Tile on contact!
                if (nextSurf.crumbleId !== null) {
                    const tile = this.crumbles.find((t) => t.id === nextSurf.crumbleId);
                    if (tile && tile.status === 'solid') {
                        tile.status = 'shaking';
                        tile.timer = CRUMBLE_SHAKE_SEC;
                    }
                }
            }
            else if (ball.pos.y > floorY + 0.14) {
                ball.grounded = false;
            }
            // Bumper curb collisions (only on decks that have curbs — mostly start, CP & finish!)
            if (nextSurf.deck) {
                const curbMargin = BALL_RADIUS * 0.85;
                if (nextSurf.deck.leftCurb && ball.pos.x < nextSurf.deck.minX + curbMargin && ball.pos.y < nextSurf.y + 2.2) {
                    ball.pos.x = nextSurf.deck.minX + curbMargin;
                    if (ball.vel.x < 0)
                        ball.vel.x = -ball.vel.x * 0.55;
                }
                if (nextSurf.deck.rightCurb && ball.pos.x > nextSurf.deck.maxX - curbMargin && ball.pos.y < nextSurf.y + 2.2) {
                    ball.pos.x = nextSurf.deck.maxX - curbMargin;
                    if (ball.vel.x > 0)
                        ball.vel.x = -ball.vel.x * 0.55;
                }
            }
            if (ball.pos.z > 4.2) {
                ball.pos.z = 4.2;
                if (ball.vel.z > 0)
                    ball.vel.z = -ball.vel.z * 0.4;
            }
            if (ball.pos.z < course.finishZ - 7.5) {
                ball.pos.z = course.finishZ - 7.5;
                if (ball.vel.z < 0)
                    ball.vel.z = -ball.vel.z * 0.4;
            }
        }
        else {
            ball.grounded = false;
        }
        // 7. Dynamic Obstacle Collisions
        this.collidePendulums(ball, course);
        this.collideSweepers(ball, course);
        this.collidePushers(ball, course);
        this.collideCones(ball);
        // 8. Rolling Quaternion Update
        const dx = ball.vel.x * dt;
        const dz = ball.vel.z * dt;
        const dist = Math.hypot(dx, dz);
        if (dist > 1e-5) {
            const angle = dist / BALL_RADIUS;
            const dq = axisAngleQuat(dz, 0, -dx, angle);
            ball.quat = normalizeQuat(multiplyQuat(dq, ball.quat));
        }
        if (conflict > CONFLICT_THRESHOLD && ball.grounded) {
            const spinAngle = (conflict - CONFLICT_THRESHOLD) * 15 * dt;
            const sq = axisAngleQuat(0.3, 1, 0.2, spinAngle);
            ball.quat = normalizeQuat(multiplyQuat(sq, ball.quat));
        }
        // 9. Checkpoints (altitude-aware so falling on 1F below 2F CP never triggers 2F CP!)
        for (const cp of course.checkpoints) {
            if (cp.index > ball.checkpointIndex &&
                ball.pos.z <= cp.triggerZ &&
                ball.pos.x >= cp.xMin &&
                ball.pos.x <= cp.xMax &&
                ball.pos.y - BALL_RADIUS >= cp.triggerMinY) {
                ball.checkpointIndex = cp.index;
                ball.lastCheckpointSeq += 1;
            }
        }
        ball.progress = Math.max(0, computeProgress(course, ball.pos.z));
        ball.altitude = Number(Math.max(0, ball.pos.y - BALL_RADIUS).toFixed(1));
        if (ball.pos.y < FALL_KILL_Y) {
            ball.falls += 1;
            ball.respawnTimer = RESPAWN_DURATION_SEC;
            ball.lastBonkSeq += 1;
            return;
        }
        if (ball.pos.z <= course.finishZ &&
            Math.abs(ball.pos.x - course.finishX) <= 6.2 &&
            ball.pos.y >= course.finishY - 1.2) {
            this.completeRace(ball);
        }
    }
    collidePendulums(ball, course) {
        for (const p of course.pendulums) {
            const bob = getPendulumBobPos(p, this.elapsedSec);
            const dx = ball.pos.x - bob.x;
            const dy = ball.pos.y - bob.y;
            const dz = ball.pos.z - bob.z;
            const dist = Math.hypot(dx, dy, dz);
            const minDist = BALL_RADIUS + p.bobRadius;
            if (dist < minDist && dist > 1e-4) {
                const nx = dx / dist;
                const ny = dy / dist;
                const nz = dz / dist;
                const overlap = minDist - dist;
                ball.pos.x += nx * overlap;
                ball.pos.y += ny * overlap * 0.4;
                ball.pos.z += nz * overlap;
                const swingVelX = Math.cos(this.elapsedSec * p.omega + p.phase) * p.maxAngle * p.omega * p.armLength;
                ball.vel.x = nx * 11.2 + swingVelX * 0.6;
                ball.vel.z = nz * 7.8;
                ball.vel.y = Math.max(ball.vel.y, 4.4);
                ball.grounded = false;
                ball.lastBonkSeq += 1;
            }
        }
    }
    collideSweepers(ball, course) {
        for (const sw of course.sweepers) {
            if (Math.abs(ball.pos.x - sw.cx) > sw.armRadius + 2 || Math.abs(ball.pos.z - sw.cz) > sw.armRadius + 2) {
                continue;
            }
            const barY = sw.baseY + sw.barYOffset;
            const ballBottomY = ball.pos.y - BALL_RADIUS;
            if (ballBottomY > barY + sw.barRadius - 0.05 || ball.pos.y + BALL_RADIUS < sw.baseY - 0.5)
                continue;
            const ang = this.elapsedSec * sw.omega;
            const ux = Math.cos(ang);
            const uz = Math.sin(ang);
            const relX = ball.pos.x - sw.cx;
            const relZ = ball.pos.z - sw.cz;
            const proj = Math.max(-sw.armRadius, Math.min(sw.armRadius, relX * ux + relZ * uz));
            const closestX = sw.cx + ux * proj;
            const closestZ = sw.cz + uz * proj;
            const dx = ball.pos.x - closestX;
            const dz = ball.pos.z - closestZ;
            const dist = Math.hypot(dx, dz);
            const minDist = BALL_RADIUS * 0.88 + sw.barRadius;
            if (dist < minDist && dist > 1e-4) {
                const nx = dx / dist;
                const nz = dz / dist;
                const overlap = minDist - dist;
                ball.pos.x += nx * overlap;
                ball.pos.z += nz * overlap;
                const tanX = -uz * sw.omega * proj;
                const tanZ = ux * sw.omega * proj;
                ball.vel.x = nx * 8.2 + tanX * 0.85;
                ball.vel.z = nz * 8.2 + tanZ * 0.85;
                ball.vel.y = Math.max(ball.vel.y, 3.4);
                ball.grounded = false;
                ball.lastBonkSeq += 1;
            }
        }
    }
    collidePushers(ball, course) {
        for (const p of course.pushers) {
            const cx = getPusherCenterX(p, this.elapsedSec);
            const halfW = p.width * 0.5;
            const halfD = p.depth * 0.5;
            const closestX = Math.max(cx - halfW, Math.min(cx + halfW, ball.pos.x));
            const closestZ = Math.max(p.z - halfD, Math.min(p.z + halfD, ball.pos.z));
            const dx = ball.pos.x - closestX;
            const dz = ball.pos.z - closestZ;
            const dist = Math.hypot(dx, dz);
            if (dist < BALL_RADIUS &&
                ball.pos.y - BALL_RADIUS < p.yBase + p.height &&
                ball.pos.y + BALL_RADIUS > p.yBase - 0.3) {
                const nx = dist > 1e-4 ? dx / dist : -p.side;
                const nz = dist > 1e-4 ? dz / dist : 0;
                const overlap = BALL_RADIUS - dist;
                ball.pos.x += nx * overlap;
                ball.pos.z += nz * overlap;
                const pushSpeed = Math.sin(this.elapsedSec * p.omega + p.phase) * p.omega * (p.maxCenterX - p.minCenterX) * 0.5;
                ball.vel.x = nx * 7.8 + pushSpeed * 0.72;
                ball.vel.z = nz * 5.8;
                ball.lastBonkSeq += 1;
            }
        }
    }
    collideCones(ball) {
        for (const c of this.cones) {
            if (c.knocked)
                continue;
            const dx = c.x - ball.pos.x;
            const dz = c.z - ball.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < BALL_RADIUS + 0.35 && Math.abs(ball.pos.y - BALL_RADIUS - c.y) < 1.2) {
                c.knocked = true;
                const inv = dist > 1e-4 ? 1 / dist : 1;
                c.vx = dx * inv * 7.5 + ball.vel.x * 0.6;
                c.vz = dz * inv * 7.5 + ball.vel.z * 0.6;
                c.vy = 5.4;
            }
        }
    }
    stepCones(dt) {
        for (const c of this.cones) {
            if (!c.knocked)
                continue;
            if (c.y < -12)
                continue;
            c.vy -= GRAVITY * 0.75 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            c.rotX += 7.5 * dt;
            c.rotZ += 5.2 * dt;
            if (c.y < 0 && Math.abs(c.x) < 14) {
                c.y = 0;
                c.vy = -c.vy * 0.35;
                c.vx *= 0.82;
                c.vz *= 0.82;
            }
        }
    }
    completeRace(ball) {
        this.phase = 'finished';
        ball.progress = 1;
        let totalSamples = 0;
        let totalSync = 0;
        let rebel = null;
        let mvp = null;
        let bestMvpRatio = -1;
        for (const p of this.players) {
            totalSamples += p.syncSamples;
            totalSync += p.syncAlignedSum;
            if (!rebel || p.rebelScore > rebel.rebelScore)
                rebel = p;
            const ratio = p.syncSamples > 0 ? p.syncAlignedSum / p.syncSamples : 0.5;
            if (ratio > bestMvpRatio) {
                bestMvpRatio = ratio;
                mvp = p;
            }
        }
        const teamSyncPct = totalSamples > 0 ? Math.round((totalSync / totalSamples) * 100) : 75;
        const courseBonus = this.courseId === 'sky_hell' ? 4000 : this.courseId === 'canopy_tower' ? 2000 : 0;
        const score = Math.max(100, Math.round(10000 + courseBonus - this.elapsedSec * 24 + teamSyncPct * 18 - ball.falls * 160));
        this.finishSummary = {
            courseId: this.courseId,
            elapsedSec: Number(this.elapsedSec.toFixed(2)),
            falls: ball.falls,
            teamSyncPct,
            rebelPlayerId: rebel && rebel.rebelScore > 0.1 ? rebel.playerId : null,
            rebelPlayerName: rebel && rebel.rebelScore > 0.1 ? rebel.name : null,
            rebelSlot: rebel && rebel.rebelScore > 0.1 ? rebel.slot : null,
            mvpPlayerId: mvp ? mvp.playerId : null,
            mvpPlayerName: mvp ? mvp.name : null,
            mvpSlot: mvp ? mvp.slot : null,
            score,
        };
    }
    getSnapshot() {
        const course = this.getCourseDef();
        return {
            roomCode: this.roomCode,
            mode: this.mode,
            courseId: this.courseId,
            phase: this.phase,
            hostPlayerId: this.hostPlayerId,
            countdownSec: Number(this.countdownSec.toFixed(2)),
            elapsedSec: Number(this.elapsedSec.toFixed(2)),
            serverTime: Date.now(),
            players: this.players.map((p) => ({
                ...p,
                input: { ...p.input },
            })),
            balls: this.balls.map((b) => ({
                ...b,
                pos: { ...b.pos },
                vel: { ...b.vel },
                quat: { ...b.quat },
                jumpVoters: [...b.jumpVoters],
            })),
            obstacles: {
                pendulumAngles: course.pendulums.map((p) => getPendulumBobPos(p, this.elapsedSec).angle),
                sweeperAngles: course.sweepers.map((s) => this.elapsedSec * s.omega),
                pusherOffsets: course.pushers.map((p) => getPusherCenterX(p, this.elapsedSec)),
                cones: this.cones.map((c) => ({ ...c })),
                ferries: this.ferries.map((f) => ({ ...f })),
                seesaws: this.seesaws.map((s) => ({ ...s })),
                crumbles: this.crumbles.map((c) => ({ ...c })),
                windPhase: this.elapsedSec,
            },
            finishSummary: this.finishSummary ? { ...this.finishSummary } : null,
        };
    }
}
