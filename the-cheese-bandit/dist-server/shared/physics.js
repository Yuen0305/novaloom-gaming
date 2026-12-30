import { HOUSE_BOUNDS, HOUSE_COLLIDERS, STAIR_DEF, getStairSurfaceY, isOnStairsFootprint, } from './houseLayout.js';
export function dist2D(a, b) {
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    return Math.hypot(dx, dz);
}
export function dist3D(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    return Math.hypot(dx, dy, dz);
}
/**
 * Resolves horizontal movement + vertical floor/stair elevation for an entity
 * with given collision radius and height.
 * Small entities (mouse, height 0.28m) smoothly glide under furniture with minY >= 0.36m!
 */
export function moveEntityWithCollisions(pos, dx, dz, radius, height) {
    // Substep large displacements (e.g., pounce) so nothing tunnels through walls
    const totalDist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(totalDist / (radius * 0.6)));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    let x = pos.x;
    let y = pos.y;
    let z = pos.z;
    for (let s = 0; s < steps; s++) {
        x += stepX;
        z += stepZ;
        // 1. Resolve floor / stairs elevation smoothly
        const onStairs = isOnStairsFootprint(x, z);
        if (onStairs) {
            const stairY = getStairSurfaceY(x);
            // Allow smooth transition onto stairs from either floor
            if (Math.abs(stairY - y) <= 1.35) {
                y = stairY;
            }
            else {
                // Prevent walking into stairwell void from wrong elevation
                if (y >= 3.0) {
                    // On 2F near stairwell edge: push back out of stair opening unless near topX
                    if (x > STAIR_DEF.topX + 0.4) {
                        z = Math.min(z, STAIR_DEF.minZ - radius - 0.1);
                    }
                }
            }
        }
        else {
            // Snap to nearest valid floor when stepping off stairs
            if (y > 2.2) {
                // Ensure entity can't float over the stairwell void on 2F
                y = HOUSE_BOUNDS.floor2Y;
            }
            else {
                y = HOUSE_BOUNDS.floor1Y;
            }
        }
        // 2. Outer house perimeter clamping
        x = Math.max(HOUSE_BOUNDS.minX + radius, Math.min(HOUSE_BOUNDS.maxX - radius, x));
        z = Math.max(HOUSE_BOUNDS.minZ + radius, Math.min(HOUSE_BOUNDS.maxZ - radius, z));
        // 3. Resolve AABB collisions (height-aware!)
        const entityMinY = y + 0.02;
        const entityMaxY = y + height;
        for (let i = 0; i < HOUSE_COLLIDERS.length; i++) {
            const box = HOUSE_COLLIDERS[i];
            // Skip if entity cleanly passes underneath or above this box!
            if (entityMaxY <= box.minY || entityMinY >= box.maxY) {
                continue;
            }
            const closestX = Math.max(box.minX, Math.min(x, box.maxX));
            const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
            const diffX = x - closestX;
            const diffZ = z - closestZ;
            const dSq = diffX * diffX + diffZ * diffZ;
            if (dSq < radius * radius) {
                if (dSq > 1e-8) {
                    const d = Math.sqrt(dSq);
                    const push = radius - d;
                    x += (diffX / d) * push;
                    z += (diffZ / d) * push;
                }
                else {
                    // Inside box center: push along shallowest axis
                    const penLeft = Math.abs(x - box.minX);
                    const penRight = Math.abs(box.maxX - x);
                    const penTop = Math.abs(z - box.minZ);
                    const penBottom = Math.abs(box.maxZ - z);
                    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
                    if (minPen === penLeft)
                        x = box.minX - radius;
                    else if (minPen === penRight)
                        x = box.maxX + radius;
                    else if (minPen === penTop)
                        z = box.minZ - radius;
                    else
                        z = box.maxZ + radius;
                }
            }
        }
        // Re-clamp outer bounds after push-out
        x = Math.max(HOUSE_BOUNDS.minX + radius, Math.min(HOUSE_BOUNDS.maxX - radius, x));
        z = Math.max(HOUSE_BOUNDS.minZ + radius, Math.min(HOUSE_BOUNDS.maxZ - radius, z));
    }
    return { x, y, z };
}
