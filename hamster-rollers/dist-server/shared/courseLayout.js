// ============================================================================
// COURSE 1: PARK GAUNTLET (7 Long Segments, Curbless Turns, Stepping Stones, 1 CP)
// ============================================================================
const PARK_GAUNTLET = {
    id: 'park_gauntlet',
    startZ: 0,
    finishZ: -214,
    finishY: 3.4,
    finishX: 0,
    maxAltitude: 4.5,
    decks: [
        // Seg 1: Warm-up cone slalom (only start area has safety curbs!)
        { id: 'c1_start', minX: -4.6, maxX: 4.6, zStart: 5, zEnd: -28, yStart: 0, yEnd: 0, style: 'blue_track', leftCurb: true, rightCurb: true },
        // Seg 2: Steep Wooden Ramp -> 7.2m Canyon (requires Sync Hop or Charged Jump!)
        { id: 'c1_ramp', minX: -3.2, maxX: 3.2, zStart: -28, zEnd: -37, yStart: 0, yEnd: 2.3, style: 'wood_ramp', leftCurb: false, rightCurb: false, speedBoost: 3.5 },
        // GAP: -37 to -44.2 (7.2m canyon!)
        // Seg 3: Three Tiny Curbless Stepping-Stone Islands (must brake & aim!)
        { id: 'c1_pad1', minX: -2.4, maxX: 2.4, zStart: -44.2, zEnd: -51.0, yStart: 1.0, yEnd: 1.0, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Gap -51 to -55.2 (4.2m)
        { id: 'c1_pad2', minX: 1.0, maxX: 5.4, zStart: -55.2, zEnd: -61.8, yStart: 1.2, yEnd: 1.2, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // Gap -61.8 to -66.0 (4.2m)
        { id: 'c1_pad3', minX: -4.8, maxX: -0.4, zStart: -66.0, zEnd: -73.0, yStart: 1.4, yEnd: 1.4, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 4: Curbless 90-degree Z-Hairpin Turn (heavy inertia punishes overspeed!)
        { id: 'c1_z1', minX: -4.8, maxX: 6.2, zStart: -73.0, zEnd: -77.6, yStart: 1.4, yEnd: 1.4, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c1_z2', minX: 2.4, maxX: 6.2, zStart: -77.6, zEnd: -92.0, yStart: 1.4, yEnd: 1.6, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        { id: 'c1_z3', minX: -6.0, maxX: 6.2, zStart: -92.0, zEnd: -96.6, yStart: 1.6, yEnd: 1.6, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c1_z4', minX: -6.0, maxX: -2.2, zStart: -96.6, zEnd: -108.0, yStart: 1.6, yEnd: 1.8, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // ONLY MID-COURSE CHECKPOINT (CP1)
        { id: 'c1_cp1', minX: -5.5, maxX: 5.5, zStart: -108.0, zEnd: -116.0, yStart: 1.8, yEnd: 1.8, style: 'blue_track', leftCurb: true, rightCurb: true },
        // Seg 5: Narrow Curbless Twin Wrecking-Ball Pendulums!
        { id: 'c1_pend', minX: -4.2, maxX: 4.2, zStart: -116.0, zEnd: -144.0, yStart: 1.8, yEnd: 1.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 6: Split Comedy Fork (Ultra-narrow beam vs Double Sweeper!)
        { id: 'c1_fork_in', minX: -8.0, maxX: 8.2, zStart: -144.0, zEnd: -150.0, yStart: 1.8, yEnd: 1.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c1_left_beam', minX: -7.1, maxX: -4.6, zStart: -150.0, zEnd: -180.0, yStart: 2.0, yEnd: 2.2, style: 'wood_bridge', leftCurb: false, rightCurb: false, speedBoost: 2.8 },
        { id: 'c1_right_sweep', minX: 2.2, maxX: 8.2, zStart: -150.0, zEnd: -180.0, yStart: 1.8, yEnd: 1.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c1_rejoin', minX: -7.5, maxX: 8.2, zStart: -180.0, zEnd: -186.0, yStart: 1.8, yEnd: 1.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 7: Curbless Uphill Triple-Pusher Sprint -> Finish Plaza
        { id: 'c1_uphill', minX: -4.0, maxX: 4.0, zStart: -186.0, zEnd: -209.0, yStart: 1.8, yEnd: 3.4, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c1_finish', minX: -6.0, maxX: 6.0, zStart: -209.0, zEnd: -222.0, yStart: 3.4, yEnd: 3.4, style: 'finish_plaza', leftCurb: true, rightCurb: true },
    ],
    checkpoints: [
        { index: 0, triggerZ: 5, triggerMinY: -2, spawn: { x: 0, y: 0, z: 0 }, xMin: -4.6, xMax: 4.6 },
        { index: 1, triggerZ: -110.5, triggerMinY: 0.5, spawn: { x: 0, y: 1.8, z: -112.0 }, xMin: -5.5, xMax: 5.5 },
    ],
    pendulums: [
        { id: 0, cx: 0, z: -124, deckY: 1.8, pivotY: 8.0, armLength: 4.9, bobRadius: 1.25, maxAngle: 0.88, omega: 2.15, phase: 0 },
        { id: 1, cx: 0, z: -136, deckY: 1.8, pivotY: 8.0, armLength: 4.9, bobRadius: 1.25, maxAngle: 0.88, omega: 2.35, phase: Math.PI },
    ],
    sweepers: [
        { id: 0, cx: 5.2, cz: -160, baseY: 1.8, barYOffset: 0.68, armRadius: 3.1, barRadius: 0.34, omega: 1.85 },
        { id: 1, cx: 5.2, cz: -172, baseY: 1.8, barYOffset: 0.68, armRadius: 3.1, barRadius: 0.34, omega: -2.05 },
    ],
    pushers: [
        { id: 0, z: -192, yBase: 2.2, side: -1, width: 3.2, height: 1.4, depth: 1.7, minCenterX: -4.8, maxCenterX: 0.4, omega: 2.25, phase: 0 },
        { id: 1, z: -199, yBase: 2.7, side: 1, width: 3.2, height: 1.4, depth: 1.7, minCenterX: -0.4, maxCenterX: 4.8, omega: 2.4, phase: Math.PI },
        { id: 2, z: -205, yBase: 3.1, side: -1, width: 3.2, height: 1.4, depth: 1.7, minCenterX: -4.8, maxCenterX: 0.4, omega: 2.55, phase: 1.1 },
    ],
    ferries: [],
    seesaws: [],
    windZones: [],
    crumbles: [],
    coneCoords: [
        [-2.1, 0, -7], [0.4, 0, -9], [2.4, 0, -13], [-1.8, 0, -17],
        [1.6, 0, -21], [-2.0, 0, -25],
    ],
    signposts: [
        { x: 0, y: 0, z: -26, label: '按住蓄力 同時放開！', accentHex: 0xfacc15 },
        { x: -3.2, y: 1.4, z: -72, label: '急彎！提早煞車 →', accentHex: 0xf43f5e },
        { x: -5.8, y: 1.8, z: -148, label: '← 極窄捷徑', accentHex: 0xf59e0b },
        { x: 5.2, y: 1.8, z: -148, label: '雙旋轉棒 →', accentHex: 0x3b82f6 },
    ],
};
// ============================================================================
// COURSE 2: CANOPY TOWER (2-Tier Vertical Climb — Fall from 2F onto 1F Catch Deck!)
// ============================================================================
const CANOPY_TOWER = {
    id: 'canopy_tower',
    startZ: 0,
    finishZ: -210,
    finishY: 9.2,
    finishX: 0,
    maxAltitude: 10.5,
    decks: [
        // 1F Start + Curbless bend
        { id: 'c2_start', minX: -4.4, maxX: 4.4, zStart: 5, zEnd: -20, yStart: 0, yEnd: 0, style: 'blue_track', leftCurb: true, rightCurb: true },
        { id: 'c2_bend1', minX: -4.4, maxX: 6.4, zStart: -20, zEnd: -24.5, yStart: 0, yEnd: 0, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c2_ferry_dock1', minX: 1.8, maxX: 6.4, zStart: -24.5, zEnd: -34, yStart: 0, yEnd: 0, style: 'blue_track', leftCurb: false, rightCurb: false },
        // FERRY #1 bridges z = -34 to -52 (at x = 4.1 -> -1.5, y = 0 -> 1.6)!
        { id: 'c2_ferry_land1', minX: -4.5, maxX: 1.5, zStart: -52, zEnd: -61, yStart: 1.6, yEnd: 1.6, style: 'blue_track', leftCurb: false, rightCurb: false },
        // SEESAW #1 (left-right lateral tilt bridge!) spans z = -61 to -77 at x = -1.5, y = 1.6
        { id: 'c2_mid_climb_dock', minX: -4.8, maxX: 4.8, zStart: -77, zEnd: -85, yStart: 1.6, yEnd: 1.6, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Steep Climb Ramp to 2F (y = 1.6 -> 7.2!)
        { id: 'c2_ramp_2f', minX: -3.2, maxX: 3.2, zStart: -85, zEnd: -108, yStart: 1.6, yEnd: 7.2, style: 'wood_ramp', leftCurb: false, rightCurb: false, speedBoost: 3.8 },
        // 2F ONLY CHECKPOINT (CP1)
        { id: 'c2_cp1_2f', minX: -5.2, maxX: 5.2, zStart: -108, zEnd: -116, yStart: 7.2, yEnd: 7.2, style: 'blue_track', leftCurb: true, rightCurb: true },
        // 2F High-Altitude Narrow Pendulum Gauntlet (DIRECTLY ABOVE 1F CATCH DECK!)
        { id: 'c2_2f_pend', minX: -3.4, maxX: 3.4, zStart: -116, zEnd: -144, yStart: 7.2, yEnd: 7.2, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // 1F PENALTY CATCH DECK directly beneath 2F Pendulums & Ferry #2 (y = 1.2)!
        // If you fall off 2F here, you smash down onto 1F and have to roll back up the side recovery ramp!
        { id: 'c2_1f_catch', minX: -11.5, maxX: 11.5, zStart: -112, zEnd: -168, yStart: 1.2, yEnd: 1.2, style: 'penalty_deck', leftCurb: false, rightCurb: false },
        { id: 'c2_1f_recover_ramp', minX: -11.5, maxX: -7.5, zStart: -132, zEnd: -108, yStart: 1.2, yEnd: 7.2, style: 'wood_ramp', leftCurb: false, rightCurb: false },
        { id: 'c2_1f_recover_bridge', minX: -11.5, maxX: -5.2, zStart: -108, zEnd: -115, yStart: 7.2, yEnd: 7.2, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // 2F Dock -> FERRY #2 (z = -144 to -164, climbing y = 7.2 -> 8.8!)
        { id: 'c2_2f_land2', minX: -4.2, maxX: 4.2, zStart: -164, zEnd: -172, yStart: 8.8, yEnd: 8.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        // 2F SEESAW #2 (forward-back teeter-totter!) z = -172 to -186 at x = 0, y = 8.8
        // Final High Sweeper & Charged Launch to Finish Plaza
        { id: 'c2_2f_sweeper', minX: -4.6, maxX: 4.6, zStart: -186, zEnd: -201, yStart: 8.8, yEnd: 9.2, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Gap -201 to -205.5 (4.5m final hop!)
        { id: 'c2_finish', minX: -6.0, maxX: 6.0, zStart: -205.5, zEnd: -218, yStart: 9.2, yEnd: 9.2, style: 'finish_plaza', leftCurb: true, rightCurb: true },
    ],
    checkpoints: [
        { index: 0, triggerZ: 5, triggerMinY: -2, spawn: { x: 0, y: 0, z: 0 }, xMin: -4.4, xMax: 4.4 },
        { index: 1, triggerZ: -110.5, triggerMinY: 5.5, spawn: { x: 0, y: 7.2, z: -112.0 }, xMin: -5.2, xMax: 5.2 },
    ],
    pendulums: [
        { id: 0, cx: 0, z: -124, deckY: 7.2, pivotY: 13.4, armLength: 4.9, bobRadius: 1.25, maxAngle: 0.9, omega: 2.25, phase: 0 },
        { id: 1, cx: 0, z: -136, deckY: 7.2, pivotY: 13.4, armLength: 4.9, bobRadius: 1.25, maxAngle: 0.9, omega: 2.4, phase: Math.PI },
    ],
    sweepers: [
        { id: 0, cx: 0, cz: -194, baseY: 9.0, barYOffset: 0.68, armRadius: 3.4, barRadius: 0.34, omega: 2.0 },
    ],
    pushers: [],
    ferries: [
        { id: 0, width: 4.4, length: 4.8, ax: 4.0, ay: 0.0, az: -36.5, bx: -1.5, by: 1.6, bz: -49.5, omega: 0.72, phase: 0 },
        { id: 1, width: 4.2, length: 4.8, ax: 0.0, ay: 7.2, az: -146.5, bx: 0.0, by: 8.8, bz: -161.5, omega: 0.78, phase: 1.2 },
    ],
    seesaws: [
        { id: 0, cx: -1.5, cy: 1.6, cz: -69, width: 4.6, length: 16.0, tiltAxis: 'z', maxAngle: 0.36 },
        { id: 1, cx: 0.0, cy: 8.8, cz: -179, width: 4.4, length: 14.0, tiltAxis: 'x', maxAngle: 0.32 },
    ],
    windZones: [],
    crumbles: [],
    coneCoords: [
        [-1.8, 0, -8], [1.9, 0, -13], [0, 0, -17],
    ],
    signposts: [
        { x: 4.1, y: 0, z: -32, label: '渡輪：全隊煞停不動！', accentHex: 0x38bdf8 },
        { x: -1.5, y: 1.6, z: -59, label: '翹翹板：穩住重心！', accentHex: 0x10b981 },
        { x: 0, y: 7.2, z: -115, label: '2F 小心摔回 1 樓！', accentHex: 0xf43f5e },
        { x: -9.5, y: 1.2, z: -135, label: '↑ 摔回 1F！沿左坡重爬', accentHex: 0xf59e0b },
    ],
};
// ============================================================================
// COURSE 3: SKY SUMMIT HELL (3-Tier Cloud Summit — Wind + Crumbles + Seesaw + Ferry!)
// ============================================================================
const SKY_HELL = {
    id: 'sky_hell',
    startZ: 0,
    finishZ: -236,
    finishY: 16.2,
    finishX: 0,
    maxAltitude: 17.5,
    decks: [
        // 1F Sky Start + Tiny Stepping Stone
        { id: 'c3_start', minX: -4.2, maxX: 4.2, zStart: 5, zEnd: -16, yStart: 0, yEnd: 0, style: 'blue_track', leftCurb: true, rightCurb: true },
        // Gap -16 to -20.5
        { id: 'c3_pad1', minX: -2.4, maxX: 2.4, zStart: -20.5, zEnd: -27.0, yStart: 0.4, yEnd: 0.4, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // Seg 2: Crosswind Narrow Bridge (MUST angle 45 deg into side wind!)
        { id: 'c3_wind1', minX: -2.4, maxX: 2.4, zStart: -27.0, zEnd: -58.0, yStart: 0.4, yEnd: 0.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        { id: 'c3_pre_crumble', minX: -4.2, maxX: 4.2, zStart: -58.0, zEnd: -64.0, yStart: 0.8, yEnd: 0.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 3: 6-Tile Crumbling Red Corridor (z = -64 to -88 — don't stop arguing!)
        { id: 'c3_post_crumble', minX: -4.4, maxX: 4.4, zStart: -88.0, zEnd: -95.0, yStart: 0.8, yEnd: 0.8, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 4: Seesaw + Steep Ramp up to 2F (y = 0.8 -> 7.8)
        // Seesaw at z = -95 to -109 (lateral tilt!)
        { id: 'c3_ramp_2f', minX: -3.0, maxX: 3.0, zStart: -109.0, zEnd: -129.0, yStart: 0.8, yEnd: 7.8, style: 'wood_ramp', leftCurb: false, rightCurb: false, speedBoost: 4.0 },
        // ONLY MID-TOWER CHECKPOINT (CP1 at 2F Entry!)
        { id: 'c3_cp1_2f', minX: -5.2, maxX: 5.2, zStart: -129.0, zEnd: -136.5, yStart: 7.8, yEnd: 7.8, style: 'blue_track', leftCurb: true, rightCurb: true },
        // Seg 5: Windy Sky Ferry (z = -136.5 to -156.5, climbing y = 7.8 -> 9.6 in a crosswind!)
        { id: 'c3_2f_land', minX: -4.2, maxX: 4.2, zStart: -156.5, zEnd: -163.0, yStart: 9.6, yEnd: 9.6, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 6: 2F Crumbling Bridge + Fast Twin Pendulums (above 1F catch deck!)
        // 4 crumble tiles z = -163 to -179 at y = 9.6
        { id: 'c3_2f_pend', minX: -3.4, maxX: 3.4, zStart: -179.0, zEnd: -195.0, yStart: 9.6, yEnd: 10.6, style: 'wood_bridge', leftCurb: false, rightCurb: false },
        // 2F -> 3F Cloud Summit Ramp (y = 10.6 -> 15.6)
        { id: 'c3_ramp_3f', minX: -2.9, maxX: 2.9, zStart: -195.0, zEnd: -210.0, yStart: 10.6, yEnd: 15.6, style: 'wood_ramp', leftCurb: false, rightCurb: false, speedBoost: 4.2 },
        // Seg 7: 3F Cloud Hairpin + Pushers
        { id: 'c3_3f_deck', minX: -4.0, maxX: 4.0, zStart: -210.0, zEnd: -224.0, yStart: 15.6, yEnd: 16.2, style: 'blue_track', leftCurb: false, rightCurb: false },
        // Seg 8: Final Charged Super-Canyon Leap (-224 to -231.5 = 7.5m canyon at 16m altitude!)
        { id: 'c3_finish', minX: -6.0, maxX: 6.0, zStart: -231.5, zEnd: -244.0, yStart: 16.2, yEnd: 16.2, style: 'finish_plaza', leftCurb: true, rightCurb: true },
        // Lower-tier 2F Catch Safety Deck below 3F so falling off 3F drops you down onto 2F!
        { id: 'c3_2f_catch', minX: -10.5, maxX: 10.5, zStart: -206.0, zEnd: -230.0, yStart: 8.6, yEnd: 8.6, style: 'penalty_deck', leftCurb: false, rightCurb: false },
        { id: 'c3_2f_recover', minX: 6.5, maxX: 10.5, zStart: -210.0, zEnd: -194.0, yStart: 8.6, yEnd: 10.6, style: 'wood_ramp', leftCurb: false, rightCurb: false },
    ],
    checkpoints: [
        { index: 0, triggerZ: 5, triggerMinY: -2, spawn: { x: 0, y: 0, z: 0 }, xMin: -4.2, xMax: 4.2 },
        { index: 1, triggerZ: -131.5, triggerMinY: 6.2, spawn: { x: 0, y: 7.8, z: -133.0 }, xMin: -5.2, xMax: 5.2 },
    ],
    pendulums: [
        { id: 0, cx: 0, z: -187, deckY: 10.1, pivotY: 16.2, armLength: 4.8, bobRadius: 1.25, maxAngle: 0.92, omega: 2.55, phase: 0 },
    ],
    sweepers: [],
    pushers: [
        { id: 0, z: -215, yBase: 15.8, side: -1, width: 3.1, height: 1.4, depth: 1.6, minCenterX: -4.6, maxCenterX: 0.5, omega: 2.45, phase: 0 },
        { id: 1, z: -221, yBase: 16.0, side: 1, width: 3.1, height: 1.4, depth: 1.6, minCenterX: -0.5, maxCenterX: 4.6, omega: 2.6, phase: Math.PI },
    ],
    ferries: [
        { id: 0, width: 4.2, length: 4.8, ax: 0, ay: 7.8, az: -139.0, bx: 0, by: 9.6, bz: -154.0, omega: 0.82, phase: 0 },
    ],
    seesaws: [
        { id: 0, cx: 0, cy: 0.8, cz: -102, width: 4.4, length: 14.0, tiltAxis: 'z', maxAngle: 0.38 },
    ],
    windZones: [
        { id: 0, minX: -6, maxX: 6, minY: -1, maxY: 6, zStart: -28, zEnd: -43, forceX: 10.8, fanX: -5.8, fanY: 2.2, fanZ: -35.5 },
        { id: 1, minX: -6, maxX: 6, minY: -1, maxY: 6, zStart: -43, zEnd: -58, forceX: -10.8, fanX: 5.8, fanY: 2.2, fanZ: -50.5 },
        { id: 2, minX: -6, maxX: 6, minY: 6.5, maxY: 14, zStart: -139, zEnd: -155, forceX: 8.2, fanX: -5.8, fanY: 10.2, fanZ: -147 },
    ],
    crumbles: [
        { id: 0, cx: 0, cy: 0.8, cz: -66.0, width: 4.0, length: 3.8 },
        { id: 1, cx: -1.1, cy: 0.8, cz: -70.0, width: 3.8, length: 3.8 },
        { id: 2, cx: 1.1, cy: 0.8, cz: -74.0, width: 3.8, length: 3.8 },
        { id: 3, cx: 0, cy: 0.8, cz: -78.0, width: 3.8, length: 3.8 },
        { id: 4, cx: -1.2, cy: 0.8, cz: -82.0, width: 3.8, length: 3.8 },
        { id: 5, cx: 0, cy: 0.8, cz: -86.0, width: 4.0, length: 3.8 },
        // 2F crumbling corridor
        { id: 6, cx: 0, cy: 9.6, cz: -165.0, width: 3.8, length: 3.8 },
        { id: 7, cx: 1.0, cy: 9.6, cz: -169.0, width: 3.8, length: 3.8 },
        { id: 8, cx: -1.0, cy: 9.6, cz: -173.0, width: 3.8, length: 3.8 },
        { id: 9, cx: 0, cy: 9.6, cz: -177.0, width: 3.8, length: 3.8 },
    ],
    coneCoords: [
        [-1.6, 0, -7], [1.6, 0, -11],
    ],
    signposts: [
        { x: 0, y: 0.4, z: -26, label: '強風！斜向 45° 頂風跑', accentHex: 0x38bdf8 },
        { x: 0, y: 0.8, z: -62, label: '塌陷紅磚！別停快衝！', accentHex: 0xf43f5e },
        { x: 0, y: 7.8, z: -135, label: '2F 逆風渡輪！穩住！', accentHex: 0xfacc15 },
        { x: 0, y: 16.0, z: -222, label: '終極蓄力大飛躍！', accentHex: 0x10b981 },
    ],
};
export const COURSES = {
    park_gauntlet: PARK_GAUNTLET,
    canopy_tower: CANOPY_TOWER,
    sky_hell: SKY_HELL,
};
export function getCourse(courseId) {
    return COURSES[courseId] ?? PARK_GAUNTLET;
}
export function createInitialCones(course) {
    return course.coneCoords.map(([x, y, z], idx) => ({
        id: idx,
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        knocked: false,
    }));
}
export function createInitialSeesaws(course) {
    return course.seesaws.map((s) => ({ id: s.id, angle: 0, angVel: 0 }));
}
export function createInitialCrumbles(course) {
    return course.crumbles.map((c) => ({ id: c.id, status: 'solid', timer: 0 }));
}
export function getFerryPos(f, elapsedSec) {
    const wave = 0.5 - 0.5 * Math.cos(elapsedSec * f.omega + f.phase);
    return {
        id: f.id,
        x: f.ax + (f.bx - f.ax) * wave,
        y: f.ay + (f.by - f.ay) * wave,
        z: f.az + (f.bz - f.az) * wave,
    };
}
export function getPendulumBobPos(p, elapsedSec) {
    const angle = Math.sin(elapsedSec * p.omega + p.phase) * p.maxAngle;
    return {
        x: p.cx + Math.sin(angle) * p.armLength,
        y: p.pivotY - Math.cos(angle) * p.armLength,
        z: p.z,
        angle,
    };
}
export function getPusherCenterX(p, elapsedSec) {
    const wave = 0.5 - 0.5 * Math.cos(elapsedSec * p.omega + p.phase);
    return p.minCenterX + (p.maxCenterX - p.minCenterX) * wave;
}
/**
 * 3D Altitude-Aware surface sampler! Supports multi-tier overlapping floors (1F / 2F / 3F),
 * moving sky ferries, tilting seesaws, and solid/shaking crumbling tiles.
 */
export function sampleCourseSurface(course, x, ballBottomY, z, ferries, seesaws, crumbles) {
    let best = {
        supported: false,
        deck: null,
        ferryId: null,
        seesawId: null,
        crumbleId: null,
        y: -999,
        slopeX: 0,
        slopeZ: 0,
    };
    // Only consider surfaces that are NOT far above the ball's bottom (enables true 2F -> 1F fall-back!)
    const maxReachableY = ballBottomY + 0.95;
    const edgePad = 0.2;
    // 1. Static Decks
    for (const d of course.decks) {
        const zMin = Math.min(d.zStart, d.zEnd);
        const zMax = Math.max(d.zStart, d.zEnd);
        if (z <= zMax + edgePad && z >= zMin - edgePad && x >= d.minX - edgePad && x <= d.maxX + edgePad) {
            const spanZ = d.zEnd - d.zStart;
            const t = Math.abs(spanZ) > 1e-4 ? Math.max(0, Math.min(1, (z - d.zStart) / spanZ)) : 0;
            const y = d.yStart + (d.yEnd - d.yStart) * t;
            const slopeZ = Math.abs(spanZ) > 1e-4 ? (d.yEnd - d.yStart) / spanZ : 0;
            if (y <= maxReachableY && y > best.y) {
                best = { supported: true, deck: d, ferryId: null, seesawId: null, crumbleId: null, y, slopeX: 0, slopeZ };
            }
        }
    }
    // 2. Moving Sky Ferries
    for (let i = 0; i < course.ferries.length; i++) {
        const fDef = course.ferries[i];
        const fState = ferries[i];
        if (!fState)
            continue;
        const hw = fDef.width * 0.5 + edgePad;
        const hl = fDef.length * 0.5 + edgePad;
        if (Math.abs(x - fState.x) <= hw && Math.abs(z - fState.z) <= hl) {
            if (fState.y <= maxReachableY && fState.y > best.y) {
                best = {
                    supported: true,
                    deck: null,
                    ferryId: fDef.id,
                    seesawId: null,
                    crumbleId: null,
                    y: fState.y,
                    slopeX: 0,
                    slopeZ: 0,
                };
            }
        }
    }
    // 3. Physics Tilting Seesaws
    for (let i = 0; i < course.seesaws.length; i++) {
        const sDef = course.seesaws[i];
        const sState = seesaws[i];
        if (!sState)
            continue;
        const hw = sDef.width * 0.5 + edgePad;
        const hl = sDef.length * 0.5 + edgePad;
        if (Math.abs(x - sDef.cx) <= hw && Math.abs(z - sDef.cz) <= hl) {
            let y = sDef.cy;
            let slopeX = 0;
            let slopeZ = 0;
            if (sDef.tiltAxis === 'z') {
                // Right side (+x) goes UP when angle > 0, DOWN when angle < 0
                slopeX = Math.tan(sState.angle);
                y = sDef.cy + (x - sDef.cx) * slopeX;
            }
            else {
                // Front side (-z) goes UP when angle > 0
                slopeZ = -Math.tan(sState.angle);
                y = sDef.cy + (z - sDef.cz) * slopeZ;
            }
            if (y <= maxReachableY && y > best.y) {
                best = {
                    supported: true,
                    deck: null,
                    ferryId: null,
                    seesawId: sDef.id,
                    crumbleId: null,
                    y,
                    slopeX,
                    slopeZ,
                };
            }
        }
    }
    // 4. Crumbling Red Tiles (only solid or shaking provide support!)
    for (let i = 0; i < course.crumbles.length; i++) {
        const cDef = course.crumbles[i];
        const cState = crumbles[i];
        if (!cState || cState.status === 'fallen')
            continue;
        const hw = cDef.width * 0.5 + edgePad;
        const hl = cDef.length * 0.5 + edgePad;
        if (Math.abs(x - cDef.cx) <= hw && Math.abs(z - cDef.cz) <= hl) {
            if (cDef.cy <= maxReachableY && cDef.cy > best.y) {
                best = {
                    supported: true,
                    deck: null,
                    ferryId: null,
                    seesawId: null,
                    crumbleId: cDef.id,
                    y: cDef.cy,
                    slopeX: 0,
                    slopeZ: 0,
                };
            }
        }
    }
    return best;
}
export function computeProgress(course, z) {
    const p = (course.startZ - z) / (course.startZ - course.finishZ);
    return Math.max(0, Math.min(1, p));
}
