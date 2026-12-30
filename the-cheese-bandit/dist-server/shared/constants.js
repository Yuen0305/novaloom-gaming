// ============================================================================
// The Cheese Bandit · 起司大盜 — Game Constants & Balance Table
// 標示 [LOCKED] 為企劃書與訪談鎖定規則；[TUNING] 為可依試玩數據調整的預設值
// ============================================================================
export const GAME_CONSTANTS = {
    // --- Match & Win Conditions [LOCKED] ---
    MATCH_DURATION_SEC: 600, // 10 minutes
    SCENT_TIPS_START_REMAINING_SEC: 180, // Last 3 minutes
    TARGET_CHEESES_TO_WIN: 10,
    MAX_ACTIVE_REAL_CHEESES: 3,
    CHEESE_REPLENISH_DELAY_SEC: 5, // [LOCKED via interview] 5s after deposit
    DISCONNECT_GRACE_SEC: 30, // [LOCKED via interview] 30s auto-pause reconnect window
    // --- Network & Simulation [TUNING] ---
    SERVER_TICK_HZ: 20,
    SERVER_TICK_DT: 1 / 20,
    LOBBY_COUNTDOWN_SEC: 3,
    // --- Mouse Core Stats ---
    MOUSE_MAX_HP: 5, // [LOCKED] 5 hearts
    MOUSE_HEAL_INTERVAL_SEC: 20, // [LOCKED] 1 heart per 20 seconds in main hole
    MOUSE_MAX_CARRY: 4, // [LOCKED] up to 4 cheeses stacked
    MOUSE_ESCAPE_BOOST_SEC: 2.0, // [LOCKED] 2-second escape speed boost
    MOUSE_ESCAPE_BOOST_MULT: 1.35, // [TUNING]
    MOUSE_HIT_INVULN_SEC: 2.0, // [LOCKED] prevent chain hits
    MOUSE_RADIUS: 0.24,
    MOUSE_HEIGHT: 0.28, // Fits under sofa (0.36m) & tables (0.40m)
    // --- Speeds (100 blueprint units = 5.0 m/s) [TUNING defaults matching LOCKED relative order] ---
    SPEED_SCALE: 0.05,
    CAT_BASE_SPEED_UNITS: 100, // 5.00 m/s
    MOUSE_UNLOADED_SPEED_UNITS: 110, // 5.50 m/s (> cat)
    MOUSE_CARRY_PENALTY_UNITS: 7, // 1=103 (>cat), 2=96 (<cat), 3=89, 4=82
    CAT_RADIUS: 0.42,
    CAT_HEIGHT: 0.68, // Blocked by sofa/table undersides
    // --- Cat Attacks & Cupping ---
    PAW_RANGE: 1.55, // [TUNING]
    PAW_CONE_COS: 0.25, // ~75 deg half-angle forward swipe
    PAW_COOLDOWN_SEC: 0.8, // [TUNING]
    POUNCE_COOLDOWN_SEC: 5.0, // [TUNING]
    POUNCE_DURATION_SEC: 0.36, // [TUNING]
    POUNCE_SPEED: 11.4, // [TUNING]
    POUNCE_HIT_RADIUS: 1.15, // [TUNING]
    POUNCE_PIN_DURATION_SEC: 1.6, // [UPDATED per playtest] Pounce pins mouse so Cat can immediately Hold Cup!
    POUNCE_MISS_RECOVERY_SEC: 1.0, // [LOCKED] stopped for 1 second on miss
    CUP_INTERACT_RANGE: 1.75, // [TUNING]
    CUP_HP_DRAIN_PER_SEC: 0.5, // [TUNING] 1 heart per 2 seconds
    STRUGGLE_MAX_PRESSES_PER_SEC: 6.5, // [LOCKED anti-autoclicker cap, aligned to 20Hz = 150ms]
    STRUGGLE_MIN_INTERVAL_SEC: 0.149,
    STRUGGLE_PROGRESS_PER_PRESS: 1 / 14, // ~2.1s at cap (~1.1 hearts), ~1.5-2 hearts at human mashing
    // --- Traps [LOCKED physical carry/reset rules; TUNING counts & channel] ---
    TRAP_INITIAL_STOCK: {
        fake_cheese: 3,
        glue: 3,
        floor_button: 3,
        ceiling_cage: 2,
    },
    TRAP_CHANNEL_SEC: 1.0, // [TUNING] standing still to place or retrieve
    TRAP_RETRIEVE_RANGE: 1.85,
    GLUE_TRIGGER_RADIUS: 0.85,
    GLUE_SLOW_DURATION_SEC: 5.0, // [LOCKED] slowed for 5 seconds
    GLUE_SLOW_MULT: 0.55, // [TUNING]
    BUTTON_TRIGGER_RADIUS: 0.8,
    BUTTON_ALARM_DURATION_SEC: 5.5,
    CAGE_RIG_CHEESE_RANGE: 2.3,
    CAGE_LOCK_DURATION_SEC: 3.0, // [LOCKED] locks mouse for 3 seconds
    // --- Tunnels [LOCKED via interview] ---
    MINI_HOLE_INTERACT_RANGE: 1.45,
    MAIN_HOLE_DEPOSIT_RADIUS: 1.75,
    MAIN_HOLE_HEAL_RADIUS: 1.9,
    TUNNEL_BASE_TRAVEL_SEC: 2.5,
    TUNNEL_EXTRA_PER_CHEESE_SEC: 0.4,
    TUNNEL_EXIT_CUE_BEFORE_SEC: 0.8,
    // --- Throwables [LOCKED via interview] ---
    THROWABLE_PICKUP_RANGE: 1.35,
    THROWABLE_RESPAWN_SEC: 45,
    THROWABLE_STUN_SEC: 1.8,
    THROWABLE_SLIP_SEC: 1.8,
    THROWABLE_SLIP_ZONE_DURATION_SEC: 6.5,
    THROWABLE_SLIP_ZONE_RADIUS: 1.15,
    THROWABLE_SPEED: 12.5,
    THROWABLE_GRAVITY: 18.0,
    // --- Pickups ---
    CHEESE_PICKUP_RANGE: 1.15,
};
export function getMouseSpeed(carriedCount, boostActive, glueActive) {
    const units = Math.max(60, GAME_CONSTANTS.MOUSE_UNLOADED_SPEED_UNITS -
        carriedCount * GAME_CONSTANTS.MOUSE_CARRY_PENALTY_UNITS);
    let speed = units * GAME_CONSTANTS.SPEED_SCALE;
    if (boostActive)
        speed *= GAME_CONSTANTS.MOUSE_ESCAPE_BOOST_MULT;
    if (glueActive)
        speed *= GAME_CONSTANTS.GLUE_SLOW_MULT;
    return speed;
}
export function getCatSpeed() {
    return GAME_CONSTANTS.CAT_BASE_SPEED_UNITS * GAME_CONSTANTS.SPEED_SCALE;
}
