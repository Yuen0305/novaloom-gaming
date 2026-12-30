// ============================================================================
// Two-Floor 6-Room House Spatial Layout
// Ground Floor: y = 0.0 (Open-plan Living + Dining + Kitchen, separate Storage)
// Upstairs:     y = 4.2 (Bedroom + Bathroom, connected by stairs)
// ============================================================================
export const HOUSE_BOUNDS = {
    minX: -12,
    maxX: 12,
    minZ: -9,
    maxZ: 9,
    floor1Y: 0,
    floor2Y: 4.2,
    ceilingY: 8.0,
};
// Stairs climb from bottom (X = 1.5, Y = 0) up to top (X = -4.5, Y = 4.2)
// along the south edge Z in [5.8, 8.8]
export const STAIR_DEF = {
    bottomX: 1.5,
    topX: -4.5,
    minZ: 5.8,
    maxZ: 8.8,
    bottomY: 0,
    topY: 4.2,
};
export const MAIN_MOUSE_HOLE = {
    room: 'storage',
    pos: { x: -11.35, y: 0, z: -7.5 },
    depositPos: { x: -10.5, y: 0, z: -7.2 },
    fakeThrowPos: { x: -8.8, y: 0, z: -5.8 },
    spawnPos: { x: -10.1, y: 0, z: -6.7 },
};
export const CAT_SPAWN_POS = { x: 1.6, y: 0, z: -0.4 };
export const MINI_HOLES = [
    {
        room: 'living',
        pos: { x: -2.0, y: 0, z: -8.85 },
        exitPos: { x: -2.0, y: 0, z: -7.9 },
        facingYaw: 0,
        floor: 0,
    },
    {
        room: 'dining',
        pos: { x: 5.0, y: 0, z: -8.85 },
        exitPos: { x: 5.0, y: 0, z: -7.9 },
        facingYaw: 0,
        floor: 0,
    },
    {
        room: 'kitchen',
        pos: { x: 10.1, y: 0, z: 8.85 },
        exitPos: { x: 10.1, y: 0, z: 7.9 },
        facingYaw: Math.PI,
        floor: 0,
    },
    {
        room: 'bedroom',
        pos: { x: -11.85, y: 4.2, z: -3.5 },
        exitPos: { x: -10.9, y: 4.2, z: -3.5 },
        facingYaw: Math.PI / 2,
        floor: 1,
    },
    {
        room: 'bathroom',
        pos: { x: 11.85, y: 4.2, z: 4.5 },
        exitPos: { x: 10.9, y: 4.2, z: 4.5 },
        facingYaw: -Math.PI / 2,
        floor: 1,
    },
];
export const CHEESE_SPAWN_SPOTS = [
    // Living room (3 spots)
    { id: 'liv_1', room: 'living', pos: { x: -1.6, y: 0, z: -5.6 } }, // near sofa/coffee table
    { id: 'liv_2', room: 'living', pos: { x: -4.2, y: 0, z: 2.2 } }, // near storage doorway
    { id: 'liv_3', room: 'living', pos: { x: 0.4, y: 0, z: 1.5 } }, // open floor lane
    // Dining room (3 spots)
    { id: 'din_1', room: 'dining', pos: { x: 4.6, y: 0, z: -4.4 } }, // under/by dining table
    { id: 'din_2', room: 'dining', pos: { x: 2.8, y: 0, z: -7.2 } }, // north window side
    { id: 'din_3', room: 'dining', pos: { x: 6.8, y: 0, z: -1.2 } }, // dining-kitchen border
    // Kitchen (4 spots)
    { id: 'kit_1', room: 'kitchen', pos: { x: 9.4, y: 0, z: -4.2 } }, // front of fridge
    { id: 'kit_2', room: 'kitchen', pos: { x: 9.2, y: 0, z: 2.5 } }, // kitchen counter lane
    { id: 'kit_3', room: 'kitchen', pos: { x: 5.5, y: 0, z: 7.2 } }, // south of island
    { id: 'kit_4', room: 'kitchen', pos: { x: 3.1, y: 0, z: 4.2 } }, // west of island
    // Bedroom (3 spots)
    { id: 'bed_1', room: 'bedroom', pos: { x: -8.6, y: 4.2, z: -5.5 } }, // beside bed
    { id: 'bed_2', room: 'bedroom', pos: { x: -3.2, y: 4.2, z: -6.8 } }, // under desk / north wall
    { id: 'bed_3', room: 'bedroom', pos: { x: -0.6, y: 4.2, z: 2.2 } }, // bedroom hall
    // Bathroom (3 spots)
    { id: 'bat_1', room: 'bathroom', pos: { x: 5.2, y: 4.2, z: -5.8 } }, // near bathtub
    { id: 'bat_2', room: 'bathroom', pos: { x: 9.6, y: 4.2, z: -1.8 } }, // vanity area
    { id: 'bat_3', room: 'bathroom', pos: { x: 6.4, y: 4.2, z: 6.0 } }, // south tile floor
];
export const THROWABLE_SPAWN_SPOTS = [
    { id: 'th_1', room: 'living', kind: 'marble', pos: { x: -3.4, y: 0, z: -2.0 } },
    { id: 'th_2', room: 'dining', kind: 'mug', pos: { x: 5.9, y: 0, z: -6.4 } },
    { id: 'th_3', room: 'kitchen', kind: 'can', pos: { x: 8.6, y: 0, z: 5.8 } },
    { id: 'th_4', room: 'storage', kind: 'marble', pos: { x: -7.5, y: 0, z: 3.8 } },
    { id: 'th_5', room: 'bedroom', kind: 'mug', pos: { x: -5.0, y: 4.2, z: -1.5 } },
    { id: 'th_6', room: 'bathroom', kind: 'soap', pos: { x: 8.0, y: 4.2, z: 1.5 } },
];
// All collidable structural walls & furniture boxes
export const HOUSE_COLLIDERS = [
    // ======================== 1F STRUCTURAL WALLS ========================
    // Storage Room dividing wall (X = -5.5), doorway open at Z in [-2.2, 2.2]
    { id: 'w_stor_n', minX: -5.75, maxX: -5.25, minY: 0, maxY: 4.2, minZ: -9.0, maxZ: -2.2 },
    { id: 'w_stor_s', minX: -5.75, maxX: -5.25, minY: 0, maxY: 4.2, minZ: 2.2, maxZ: 9.0 },
    // Stairwell north guard wall (blocks walking under stairs on 1F & acts as 2F railing!)
    { id: 'w_stair_guard', minX: -4.6, maxX: 1.6, minY: 0, maxY: 5.3, minZ: 5.45, maxZ: 5.8 },
    // Under-stairs west closure (1F only, below Y=4.0, so 2F landing at Y=4.2 is completely open!)
    { id: 'w_stair_under', minX: -5.25, maxX: -4.5, minY: 0, maxY: 3.9, minZ: 5.5, maxZ: 9.0 },
    // ======================== 1F STORAGE FURNITURE ========================
    // Cardboard boxes near main mouse hole (tribute to opening video!)
    { id: 'stor_box1', minX: -11.9, maxX: -10.5, minY: 0, maxY: 1.25, minZ: -5.6, maxZ: -4.2, room: 'storage' },
    { id: 'stor_box2', minX: -11.9, maxX: -10.6, minY: 0, maxY: 0.95, minZ: 3.5, maxZ: 5.5, room: 'storage' },
    // Storage shelving rack (solid)
    { id: 'stor_shelf', minX: -9.2, maxX: -6.8, minY: 0, maxY: 2.2, minZ: -8.8, maxZ: -7.6, room: 'storage' },
    { id: 'stor_crates', minX: -9.5, maxX: -7.2, minY: 0, maxY: 0.9, minZ: 5.2, maxZ: 7.4, room: 'storage' },
    // ======================== 1F LIVING ROOM FURNITURE ========================
    // Beige Sofa — mouse can dash underneath (minY: 0.36)!
    {
        id: 'liv_sofa',
        minX: -3.8,
        maxX: -0.4,
        minY: 0.36,
        maxY: 1.05,
        minZ: -4.8,
        maxZ: -3.2,
        room: 'living',
        underPassable: true,
        label: 'Sofa',
    },
    // Coffee Table — mouse can dash underneath (minY: 0.36)!
    {
        id: 'liv_coffee_table',
        minX: -3.1,
        maxX: -1.1,
        minY: 0.36,
        maxY: 0.58,
        minZ: -2.2,
        maxZ: -0.9,
        room: 'living',
        underPassable: true,
        label: 'Coffee Table',
    },
    // Side Armchair — under-passable
    {
        id: 'liv_chair',
        minX: -0.2,
        maxX: 1.1,
        minY: 0.36,
        maxY: 0.98,
        minZ: -1.8,
        maxZ: -0.5,
        room: 'living',
        underPassable: true,
    },
    // TV Console (solid sightline blocker)
    { id: 'liv_tv_stand', minX: -3.6, maxX: -0.6, minY: 0, maxY: 0.72, minZ: 3.2, maxZ: 4.1, room: 'living' },
    // ======================== 1F DINING ROOM FURNITURE ========================
    // Rustic Wood Dining Table — mouse can pass right under (minY: 0.42)!
    {
        id: 'din_table',
        minX: 3.1,
        maxX: 6.5,
        minY: 0.42,
        maxY: 0.88,
        minZ: -5.2,
        maxZ: -3.0,
        room: 'dining',
        underPassable: true,
        label: 'Dining Table',
    },
    // Dining Sideboard (solid)
    { id: 'din_sideboard', minX: 2.8, maxX: 6.2, minY: 0, maxY: 1.05, minZ: -8.9, maxZ: -7.9, room: 'dining' },
    // ======================== 1F KITCHEN FURNITURE ========================
    // Central Kitchen Island (solid — strong looping lane & sightline cover!)
    { id: 'kit_island', minX: 4.3, maxX: 7.4, minY: 0, maxY: 0.98, minZ: 2.8, maxZ: 4.7, room: 'kitchen' },
    // East Wall Kitchen Counters (solid)
    { id: 'kit_counter_e', minX: 10.6, maxX: 12.0, minY: 0, maxY: 0.98, minZ: -5.6, maxZ: 6.2, room: 'kitchen' },
    // Stainless Fridge (tall solid, matches reference photo!)
    { id: 'kit_fridge', minX: 10.2, maxX: 12.0, minY: 0, maxY: 2.4, minZ: -8.6, maxZ: -6.2, room: 'kitchen' },
    // Kitchen Breakfast Stools / Side Cart (under-passable)
    {
        id: 'kit_cart',
        minX: 8.0,
        maxX: 9.4,
        minY: 0.36,
        maxY: 0.85,
        minZ: -0.6,
        maxZ: 0.6,
        room: 'kitchen',
        underPassable: true,
    },
    // ======================== 2F STRUCTURAL WALLS ========================
    // Dividing wall between Bedroom (west) and Bathroom (east) at X = 2.0
    // Wide doorway at Z in [-2.6, 1.4]
    { id: 'w_2f_div_n', minX: 1.75, maxX: 2.25, minY: 4.2, maxY: 8.0, minZ: -9.0, maxZ: -2.6 },
    { id: 'w_2f_div_s', minX: 1.75, maxX: 2.25, minY: 4.2, maxY: 8.0, minZ: 1.4, maxZ: 9.0 },
    // ======================== 2F BEDROOM FURNITURE ========================
    // Double Bed — mouse can hide/run underneath (minY: 4.2 + 0.36 = 4.56)!
    {
        id: 'bed_double',
        minX: -10.8,
        maxX: -7.2,
        minY: 4.56,
        maxY: 5.2,
        minZ: -8.2,
        maxZ: -4.8,
        room: 'bedroom',
        underPassable: true,
        label: 'Bed',
    },
    // Wardrobe (tall solid)
    { id: 'bed_wardrobe', minX: -11.9, maxX: -10.4, minY: 4.2, maxY: 6.7, minZ: 0.2, maxZ: 3.4, room: 'bedroom' },
    // Study Desk — under-passable
    {
        id: 'bed_desk',
        minX: -4.6,
        maxX: -1.8,
        minY: 4.6,
        maxY: 5.05,
        minZ: -8.6,
        maxZ: -7.2,
        room: 'bedroom',
        underPassable: true,
    },
    // Bedroom Dresser (solid cover in middle-ish lane)
    { id: 'bed_dresser', minX: -5.4, maxX: -2.8, minY: 4.2, maxY: 5.2, minZ: -1.2, maxZ: 0.2, room: 'bedroom' },
    // ======================== 2F BATHROOM FURNITURE ========================
    // Bathtub (solid)
    { id: 'bat_tub', minX: 3.4, maxX: 7.4, minY: 4.2, maxY: 5.0, minZ: -8.7, maxZ: -6.8, room: 'bathroom' },
    // Sink Vanity — under-passable!
    {
        id: 'bat_vanity',
        minX: 10.2,
        maxX: 11.9,
        minY: 4.56,
        maxY: 5.15,
        minZ: -4.0,
        maxZ: -0.6,
        room: 'bathroom',
        underPassable: true,
    },
    // Toilet & Linen Closet (solid)
    { id: 'bat_linen', minX: 4.0, maxX: 5.8, minY: 4.2, maxY: 6.3, minZ: 7.0, maxZ: 8.8, room: 'bathroom' },
    { id: 'bat_bench', minX: 6.6, maxX: 8.6, minY: 4.56, maxY: 4.95, minZ: 1.6, maxZ: 3.0, room: 'bathroom', underPassable: true },
];
export function getRoomAtPosition(pos) {
    if (pos.y >= 2.6) {
        return pos.x < 2.0 ? 'bedroom' : 'bathroom';
    }
    if (pos.x < -5.5)
        return 'storage';
    if (pos.x < 2.0 && pos.z < 4.5)
        return 'living';
    if (pos.x < 7.5 && pos.z < 1.8)
        return 'dining';
    return 'kitchen';
}
export function isOnStairsFootprint(x, z) {
    return (x >= STAIR_DEF.topX - 0.5 &&
        x <= STAIR_DEF.bottomX + 0.5 &&
        z >= STAIR_DEF.minZ - 0.15 &&
        z <= STAIR_DEF.maxZ + 0.15);
}
export function getStairSurfaceY(x) {
    const t = (STAIR_DEF.bottomX - x) / (STAIR_DEF.bottomX - STAIR_DEF.topX);
    const clamped = Math.max(0, Math.min(1, t));
    return STAIR_DEF.bottomY + clamped * (STAIR_DEF.topY - STAIR_DEF.bottomY);
}
// Waypoints for AI navigation across both floors
export const NAV_WAYPOINTS = [
    // Storage
    { x: -8.5, y: 0, z: -5.5 },
    { x: -7.5, y: 0, z: 0.0 },
    { x: -8.2, y: 0, z: 3.0 },
    // Living
    { x: -4.2, y: 0, z: 0.0 },
    { x: -1.8, y: 0, z: -6.6 },
    { x: 0.5, y: 0, z: 2.2 },
    // Dining
    { x: 2.2, y: 0, z: -4.0 },
    { x: 5.0, y: 0, z: -6.8 },
    { x: 6.5, y: 0, z: -0.6 },
    // Kitchen
    { x: 8.8, y: 0, z: -4.5 },
    { x: 9.0, y: 0, z: 2.5 },
    { x: 6.0, y: 0, z: 6.8 },
    { x: 2.8, y: 0, z: 6.8 },
    // Stairs
    { x: 1.5, y: 0, z: 7.2 },
    { x: -1.5, y: 2.1, z: 7.2 },
    { x: -4.8, y: 4.2, z: 7.2 },
    // 2F Landing & Bedroom
    { x: -7.2, y: 4.2, z: 6.2 },
    { x: -7.0, y: 4.2, z: 2.5 },
    { x: -6.2, y: 4.2, z: -5.5 },
    { x: -1.2, y: 4.2, z: -3.5 },
    { x: -0.4, y: 4.2, z: 0.5 },
    // 2F Bathroom
    { x: 3.4, y: 4.2, z: -0.5 },
    { x: 6.2, y: 4.2, z: -4.5 },
    { x: 8.6, y: 4.2, z: -0.2 },
    { x: 8.2, y: 4.2, z: 5.5 },
];
