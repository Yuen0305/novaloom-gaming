import type { ZoneDef } from '../shared/worldData';
import {
  ASHWOOD_CAMP,
  EARTH_GATE_GAP_Y1,
  EARTH_GATE_GAP_Y2,
  EARTH_GATE_X,
} from '../shared/worldData';

const TILE = 32;
const CHUNK_TILES = 16; // 16 * 32 = 512px per cached chunk
const CHUNK_PX = TILE * CHUNK_TILES;

export type SubBiome =
  | 'meadow'
  | 'camp_plaza'
  | 'autumn'
  | 'emerald'
  | 'withered'
  | 'wildflower_glade'
  | 'blossom'
  | 'bamboo_grove'
  | 'sacred_sakura'
  | 'mist_marsh'
  | 'dusk_blossom'
  | 'desert'
  | 'sun_temple_ruin'
  | 'oasis'
  | 'bone_desert'
  | 'scorched_sand'
  | 'volcanic'
  | 'pale_ash'
  | 'sulfur_flats'
  | 'soulflame_stone';

export const SUB_BIOME_MINIMAP_COLORS: Record<SubBiome, string> = {
  meadow: '#3a6226',
  camp_plaza: '#6e5c45',
  autumn: '#5c6e29',
  emerald: '#235e40',
  withered: '#6c6252',
  wildflower_glade: '#477432',
  blossom: '#24413a',
  bamboo_grove: '#1f4f38',
  sacred_sakura: '#4a5562',
  mist_marsh: '#1c2b48',
  dusk_blossom: '#5d3938',
  desert: '#9c7242',
  sun_temple_ruin: '#b88c4a',
  oasis: '#2b7a5b',
  bone_desert: '#b8a88c',
  scorched_sand: '#4d2b24',
  volcanic: '#261e2d',
  pale_ash: '#737680',
  sulfur_flats: '#526228',
  soulflame_stone: '#38224e',
};

function hash2d(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2d(xi, yi);
  const b = hash2d(xi + 1, yi);
  const c = hash2d(xi, yi + 1);
  const d = hash2d(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Distance from point (px,py) to line segment (ax,ay)-(bx,by) */
function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const ASHWOOD_ROADS: Array<[number, number, number, number]> = [
  [2800, 260, 2800, 2240], // North -> Boss 1 Great Nest
  [2800, 2240, 5420, 2240], // East -> Border Gate to Map 2
  [2800, 2240, 1880, 3010], // SW leg 1
  [1880, 3010, 920, 3010], // SW across timber bridge
];

const BLOSSOM_ROADS: Array<[number, number, number, number]> = [
  [140, 2100, 5420, 2100], // West Border -> Camp -> River Bridge -> East Border
  [2920, 2100, 2920, 260], // North -> Boss 2 Elder Tree Sanctum
];

const SUNSCAR_ROADS: Array<[number, number, number, number]> = [
  [140, 2100, 5420, 2100], // West Border -> Camp -> East Border
  [2920, 2100, 2920, 260], // North -> Boss 3 Earth Temple
];

const CALDERA_ROADS: Array<[number, number, number, number]> = [
  [140, 2100, 5360, 2100], // West Border -> Bastion Camp -> East Final Boss 4 Fire Temple
];

function isRoadOn(
  wx: number,
  wy: number,
  roads: Array<[number, number, number, number]>,
  camp?: { x: number; y: number }
): number {
  const jitter = (valueNoise(wx / 110, wy / 110) - 0.5) * 26;
  let minD = 9999;
  for (const [ax, ay, bx, by] of roads) {
    const d = distToSeg(wx, wy, ax, ay, bx, by);
    if (d < minD) minD = d;
  }
  if (camp) {
    const dCamp = Math.hypot(wx - camp.x, wy - camp.y);
    if (dCamp < 220 + jitter) return dCamp < 165 ? 2 : 1;
  }
  if (minD < 36 + jitter * 0.4) return 2;
  if (minD < 58 + jitter * 0.5) return 1;
  return 0;
}

function isAshwoodRoad(wx: number, wy: number): number {
  return isRoadOn(wx, wy, ASHWOOD_ROADS, ASHWOOD_CAMP);
}

export function getRegionMicroBiome(zoneId: string, wx: number, wy: number): SubBiome {
  const warpX = (valueNoise(wx / 320, wy / 320) - 0.5) * 240;
  const warpY = (valueNoise(wx / 320 + 19, wy / 320 + 7) - 0.5) * 240;
  const x = wx + warpX;
  const y = wy + warpY;

  if (zoneId === 'ashwood') {
    if (Math.hypot(wx - ASHWOOD_CAMP.x, wy - ASHWOOD_CAMP.y) < 330) return 'camp_plaza';
    // East is PARCHED & WITHERED because all water sources stay in the west!
    if (x > 3720) return 'withered';
    // West is LUSH EMERALD WATERSIDE around the river & timber bridge!
    if (x < 2080 && y > 1880) return 'emerald';
    // North is GOLDEN AUTUMN ROYAL RUIN HIGHLANDS!
    if (y < 1460) return 'autumn';
    // South is SUNLIT WILDFLOWER RUNESTONE GLADE!
    if (y > 3040) return 'wildflower_glade';
    return 'meadow';
  }

  if (zoneId === 'map_blossom') {
    // North: Sacred Moonlit Granite Shrine & Torii Road
    if (y < 1360) return 'sacred_sakura';
    // South: Bioluminescent Indigo Mist Marsh!
    if (y > 2820) return 'mist_marsh';
    // West: Dense Jade Bamboo Groves around Sakura Outpost
    if (x < 1760) return 'bamboo_grove';
    // East (across Moonriver Bridge): Dry Dusk-Stained Crimson Sakura Plateau!
    if (x > 3780) return 'dusk_blossom';
    return 'blossom';
  }

  if (zoneId === 'map_sunscar') {
    // Northeast: Unexpected Emerald Palm Oasis!
    if (Math.hypot(x - 4420, y - 1220) < 920) return 'oasis';
    // North: Sunken Golden Sandstone Palace Ruins
    if (y < 1380) return 'sun_temple_ruin';
    // South: Bleached Giant Leviathan Bone Graveyard!
    if (y > 2760) return 'bone_desert';
    // Southeast: Blackened Lightning-Scorched Crystal Dunes!
    if (x > 3560 && y > 2180) return 'scorched_sand';
    return 'desert';
  }

  if (zoneId === 'map_mist_dunes') {
    if (x > 2900) return 'bone_desert';
    if (Math.hypot(x - 2100, y - 1600) < 750) return 'scorched_sand';
    return 'desert';
  }

  if (zoneId === 'map_caldera') {
    // North: Silent Ghost-White Pale Ash Cliffs & Sword Graves!
    if (y < 1380) return 'pale_ash';
    // South: Steaming Acid-Green Sulfur Crystal Flats!
    if (y > 2820) return 'sulfur_flats';
    // East: Spectral Violet Soulflame Approach to Cerberus!
    if (x > 3980) return 'soulflame_stone';
    return 'volcanic';
  }

  return 'meadow';
}

/**
 * Unified 32-bit 2.5D Pixel Tilemap Engine with 512x512 Offscreen Chunk Caching.
 * Every square inch of the 4800x3600 open world and all 4 Boss Dungeons shares ONE cohesive
 * hand-crafted pixel-art tileset — zero pasted-photo seams, true 2.5D cliff/wall thickness,
 * auto-tiled grass/road borders, animated rivers, timber bridges, and carved temple stonework!
 */
export class SoulTilemap {
  private zoneId = '';
  private chunks = new Map<string, HTMLCanvasElement>();
  private seamlessTextures = new Map<string, HTMLCanvasElement>();
  private readyMask = '';

  private releaseAllChunks(): void {
    for (const c of this.chunks.values()) {
      // Explicitly free iOS Safari WebKit GPU canvas backing stores (prevents 384MB canvas pool exhaustion freeze!)
      c.width = 0;
      c.height = 0;
    }
    this.chunks.clear();
  }

  public clear(): void {
    this.releaseAllChunks();
    this.zoneId = '';
  }

  /**
   * Builds a 100% seamless 512x512 tileable painterly ground texture sampled at EXACT 1:1 world texel scale
   * directly from our 32-bit illustrated maps (map-ashwood, map-elder, map-earth, map-fire).
   * Matches Ashwood Camp's exact 1.10x grass-blade scale + blends a feathered center patch over the mirror axis!
   */
  private getSeamlessPaintedTexture(
    key: 'ashwood' | 'elder_forest' | 'temple_earth' | 'temple_fire',
    maps?: Record<string, HTMLImageElement>
  ): HTMLCanvasElement | null {
    const cached = this.seamlessTextures.get(key);
    if (cached) return cached;
    const img = maps?.[key];
    if (!img || !img.complete || img.naturalWidth <= 0) return null;

    // Hand-verified pure ground crops (ZERO tents/trees/pillars/lava) at true 1:1 aspect ratio matching Camp scale!
    const cropMap: Record<
      'ashwood' | 'elder_forest' | 'temple_earth' | 'temple_fire',
      { sx: number; sy: number; sw: number; sh: number }
    > = {
      // map-ashwood.jpg (1344x756) drawn at 1480x840 (1.101x): 232x232 -> 256x256 quadrant = 1.103x EXACT 1:1 match!
      ashwood: { sx: 760, sy: 468, sw: 232, sh: 232 },
      // map-elder.jpg (1344x756): pure moonlit moss & pink petals (lower-left meadow clear of trees/logs/runes)
      elder_forest: { sx: 296, sy: 500, sw: 224, sh: 212 },
      // map-earth.jpg (1344x756): pure warm golden sandstone flagstones (left of sun mosaic, clear of pillars)
      temple_earth: { sx: 326, sy: 256, sw: 192, sh: 192 },
      // map-fire.jpg (1344x756): pure dark basalt obsidian tiles (lower walkway clear of lava/skulls)
      temple_fire: { sx: 582, sy: 616, sw: 180, sh: 132 },
    };
    const r = cropMap[key];
    const sx = Math.min(img.naturalWidth - 64, Math.max(0, r.sx));
    const sy = Math.min(img.naturalHeight - 64, Math.max(0, r.sy));
    const sw = Math.min(img.naturalWidth - sx, r.sw);
    const sh = Math.min(img.naturalHeight - sy, r.sh);

    // 2x2 mirrored 256x256 quadrants on a 512x512 canvas -> mathematically 100% seamless across every chunk border!
    const c = document.createElement('canvas');
    c.width = CHUNK_PX;
    c.height = CHUNK_PX;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const q = CHUNK_PX / 2; // 256px exact 1:1 world-scale quadrant!
    // Top-left (normal)
    g.drawImage(img, sx, sy, sw, sh, 0, 0, q, q);
    // Top-right (flipped X)
    g.save();
    g.translate(CHUNK_PX, 0);
    g.scale(-1, 1);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, q, q);
    g.restore();
    // Bottom-left (flipped Y)
    g.save();
    g.translate(0, CHUNK_PX);
    g.scale(1, -1);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, q, q);
    g.restore();
    // Bottom-right (flipped XY)
    g.save();
    g.translate(CHUNK_PX, CHUNK_PX);
    g.scale(-1, -1);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, q, q);
    g.restore();

    // Soft feathered center patch over the internal mirror cross (x=256, y=256) to break any subtle mirror symmetry!
    const patch = document.createElement('canvas');
    patch.width = 220;
    patch.height = 220;
    const pg = patch.getContext('2d')!;
    pg.imageSmoothingEnabled = true;
    pg.drawImage(img, sx, sy, sw, sh, 0, 0, 220, 220);
    pg.globalCompositeOperation = 'destination-in';
    const rad = pg.createRadialGradient(110, 110, 24, 110, 110, 108);
    rad.addColorStop(0, 'rgba(0,0,0,0.92)');
    rad.addColorStop(0.65, 'rgba(0,0,0,0.5)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    pg.fillStyle = rad;
    pg.fillRect(0, 0, 220, 220);
    g.drawImage(patch, q - 110, q - 110);

    this.seamlessTextures.set(key, c);
    return c;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    zone: ZoneDef,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    time: number,
    earthPuzzleSolved: boolean,
    waterPuzzleSolved: boolean,
    maps?: Record<string, HTMLImageElement>
  ): void {
    // Re-bake chunks automatically the instant painted map assets finish loading!
    const mask = maps
      ? `${maps.ashwood?.complete && maps.ashwood?.naturalWidth > 0 ? 1 : 0}${maps.elder_forest?.complete && maps.elder_forest?.naturalWidth > 0 ? 1 : 0}${maps.temple_earth?.complete && maps.temple_earth?.naturalWidth > 0 ? 1 : 0}${maps.temple_fire?.complete && maps.temple_fire?.naturalWidth > 0 ? 1 : 0}`
      : '';
    if (this.zoneId !== zone.id || (mask && mask !== this.readyMask)) {
      this.releaseAllChunks();
      this.zoneId = zone.id;
      this.readyMask = mask;
    }

    const startCx = Math.max(0, Math.floor((camX - viewW / 2 - 64) / CHUNK_PX));
    const endCx = Math.min(Math.ceil(zone.width / CHUNK_PX) - 1, Math.floor((camX + viewW / 2 + 64) / CHUNK_PX));
    const startCy = Math.max(0, Math.floor((camY - viewH / 2 - 64) / CHUNK_PX));
    const endCy = Math.min(Math.ceil(zone.height / CHUNK_PX) - 1, Math.floor((camY + viewH / 2 + 64) / CHUNK_PX));
    const isMobile = typeof window !== 'undefined' && (window.innerWidth <= 960 || window.innerHeight <= 520);
    const maxCachedChunks = isMobile ? 12 : 20;

    for (let cy = startCy; cy <= endCy; cy++) {
      for (let cx = startCx; cx <= endCx; cx++) {
        const key = `${cx}_${cy}`;
        let chunk = this.chunks.get(key);
        if (!chunk) {
          chunk = this.bakeChunk(zone, cx, cy, maps);
          this.chunks.set(key, chunk);
          // LRU cap + explicit GPU backing-store release so iOS Safari NEVER runs out of canvas memory during long Boss sessions!
          if (this.chunks.size > maxCachedChunks) {
            const oldest = this.chunks.keys().next().value;
            if (oldest !== undefined) {
              const oldCanvas = this.chunks.get(oldest);
              if (oldCanvas) {
                oldCanvas.width = 0;
                oldCanvas.height = 0;
              }
              this.chunks.delete(oldest);
            }
          }
        } else {
          // Touch LRU recency
          this.chunks.delete(key);
          this.chunks.set(key, chunk);
        }
        // 1px overlap eliminates ALL subpixel hairline chunk seams at any zoom level!
        ctx.drawImage(chunk, cx * CHUNK_PX, cy * CHUNK_PX, CHUNK_PX + 1, CHUNK_PX + 1);
      }
    }

    // Dynamic animated layer on top of static chunks: 2.5D pits/rivers/lava, bridges, temple mosaics & borders
    this.drawDynamicTerrainOverlays(ctx, zone, time, earthPuzzleSolved, waterPuzzleSolved);
  }

  private bakeChunk(
    zone: ZoneDef,
    cx: number,
    cy: number,
    maps?: Record<string, HTMLImageElement>
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = CHUNK_PX;
    c.height = CHUNK_PX;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;

    // 1. Check if we can paint the Camp-Grade Seamless Hand-Painted Texture across the entire 512x512 chunk!
    const texKey: 'ashwood' | 'elder_forest' | 'temple_earth' | 'temple_fire' | null =
      zone.id === 'ashwood'
        ? 'ashwood'
        : zone.id === 'map_blossom' || zone.id === 'elder_forest' || zone.id === 'shrine_fox'
          ? 'elder_forest'
          : zone.id === 'map_sunscar' || zone.id === 'temple_earth' || zone.id === 'pyramid_pharaoh'
            ? 'temple_earth'
            : zone.id === 'map_caldera' ||
                zone.id === 'temple_fire' ||
                zone.id === 'catacomb_crypt' ||
                zone.id === 'evergaol_blood' ||
                zone.id === 'evergaol_frost' ||
                zone.id === 'ruins_griffin' ||
                zone.id === 'dragon_sanctum' ||
                zone.id === 'dragon_throne'
              ? 'temple_fire'
              : null;
    const paintedTex = texKey ? this.getSeamlessPaintedTexture(texKey, maps) : null;

    // For all 4 open-world maps: lay down the EXACT 1:1 Camp-Grade Hand-Painted Ground Texture first,
    // then organically blend micro-biomes & smooth curved dirt roads on top!
    if (paintedTex && zone.isRegionOverworld) {
      g.drawImage(paintedTex, 0, 0, CHUNK_PX, CHUNK_PX);
      this.applyPainterlyBiomeAndRoadPass(g, zone, cx, cy);
      if (cx === 0) {
        g.fillStyle = 'rgba(10, 8, 16, 0.45)';
        g.fillRect(0, 0, 28, CHUNK_PX);
      }
      if (cy === 0) {
        g.fillStyle = 'rgba(10, 8, 16, 0.45)';
        g.fillRect(0, 0, CHUNK_PX, 28);
      }
      this.bakeRegionalMicroDetails(g, zone.id, cx, cy);
      return c;
    }

    const baseTx = cx * CHUNK_TILES;
    const baseTy = cy * CHUNK_TILES;

    for (let ly = 0; ly < CHUNK_TILES; ly++) {
      const ty = baseTy + ly;
      const wy = ty * TILE;
      if (wy >= zone.height) continue;
      for (let lx = 0; lx < CHUNK_TILES; lx++) {
        const tx = baseTx + lx;
        const wx = tx * TILE;
        if (wx >= zone.width) continue;
        const px = lx * TILE;
        const py = ly * TILE;
        const h = hash2d(tx, ty);
        const h2 = hash2d(tx + 91, ty - 47);

        if (zone.id === 'ashwood') {
          this.drawAshwoodTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'map_blossom') {
          this.drawRegionBiomeTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2, 'map_blossom', BLOSSOM_ROADS, zone.safeCamp);
        } else if (zone.id === 'map_sunscar') {
          this.drawRegionBiomeTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2, 'map_sunscar', SUNSCAR_ROADS, zone.safeCamp);
        } else if (zone.id === 'map_caldera') {
          this.drawRegionBiomeTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2, 'map_caldera', CALDERA_ROADS, zone.safeCamp);
        } else if (zone.id === 'great_nest') {
          this.drawGreatNestTile(g, px, py, wx + 16, wy + 16, h, h2);
        } else if (zone.id === 'elder_forest') {
          this.drawElderForestTile(g, px, py, wx + 16, wy + 16, h, h2);
        } else if (zone.id === 'temple_earth') {
          this.drawEarthTempleTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'temple_water') {
          this.drawWaterTempleTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'temple_fire') {
          this.drawFireTempleTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'evergaol_frost') {
          this.drawFrostEvergaolTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'catacomb_crypt' || zone.id === 'sanctum_necro') {
          this.drawCatacombCryptTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'evergaol_blood') {
          this.drawBloodEvergaolTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'ruins_griffin') {
          this.drawStormCastleTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'shrine_fox') {
          this.drawFoxShrineTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'pyramid_pharaoh') {
          this.drawSunPyramidTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else if (zone.id === 'dragon_sanctum' || zone.id === 'dragon_throne') {
          this.drawDragonSanctumTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        } else {
          // Guaranteed fallback stone tile so NO zone can ever render blank black!
          this.drawEarthTempleTile(g, px, py, wx + 16, wy + 16, tx, ty, h, h2);
        }
      }
    }

    // Layer subtle painted stone grain over Evergaol, Catacomb & New Boss Arenas!
    if (
      paintedTex &&
      (zone.id === 'evergaol_frost' ||
        zone.id === 'catacomb_crypt' ||
        zone.id === 'sanctum_necro' ||
        zone.id === 'evergaol_blood' ||
        zone.id === 'ruins_griffin' ||
        zone.id === 'shrine_fox' ||
        zone.id === 'pyramid_pharaoh' ||
        zone.id === 'dragon_sanctum' ||
        zone.id === 'dragon_throne')
    ) {
      g.save();
      g.globalAlpha = 0.28;
      g.drawImage(paintedTex, 0, 0, CHUNK_PX, CHUNK_PX);
      g.restore();
    }

    // Subtle 2.5D world-edge forest/cliff shadow border
    if (cx === 0) {
      g.fillStyle = 'rgba(10, 8, 16, 0.45)';
      g.fillRect(0, 0, 28, CHUNK_PX);
    }
    if (cy === 0) {
      g.fillStyle = 'rgba(10, 8, 16, 0.45)';
      g.fillRect(0, 0, CHUNK_PX, 28);
    }

    // Bake dense handcrafted regional micro-details (wooden benches, fallen logs, flowerbeds, mossy ruins,
    // shrine lanterns, broken wagons, desert pottery, fossil bones, iron chains!) directly into cached chunks (0 FPS cost!)
    if (zone.isRegionOverworld) {
      this.bakeRegionalMicroDetails(g, zone.id, cx, cy);
    }
    return c;
  }

  /**
   * Softly color-grades the 1:1 Camp-Grade Seamless Hand-Painted Ground Texture per micro-biome using
   * feathered radial dabs (ZERO 32px square blocks!) and paints organic curved dirt/stone roads matching Ashwood Camp!
   */
  private applyPainterlyBiomeAndRoadPass(
    g: CanvasRenderingContext2D,
    zone: ZoneDef,
    cx: number,
    cy: number
  ): void {
    const baseWx = cx * CHUNK_PX;
    const baseWy = cy * CHUNK_PX;
    const baseTx = cx * CHUNK_TILES;
    const baseTy = cy * CHUNK_TILES;
    const roads =
      zone.id === 'ashwood'
        ? ASHWOOD_ROADS
        : zone.id === 'map_blossom'
          ? BLOSSOM_ROADS
          : zone.id === 'map_sunscar'
            ? SUNSCAR_ROADS
            : CALDERA_ROADS;

    const biomeWashRgb: Partial<Record<SubBiome, [number, number, number, number]>> = {
      // Map 1: meadow & camp_plaza stay 100% pure un-tinted 1:1 camp grass (ZERO visual difference!)
      autumn: [180, 118, 22, 0.24],
      emerald: [14, 98, 78, 0.22],
      withered: [138, 114, 78, 0.46],
      wildflower_glade: [116, 178, 48, 0.14],
      // Map 2
      bamboo_grove: [20, 96, 56, 0.28],
      sacred_sakura: [118, 134, 156, 0.26],
      mist_marsh: [22, 34, 96, 0.36],
      dusk_blossom: [136, 54, 44, 0.34],
      // Map 3
      sun_temple_ruin: [218, 156, 48, 0.2],
      oasis: [24, 132, 82, 0.44],
      bone_desert: [222, 206, 182, 0.3],
      scorched_sand: [66, 28, 24, 0.42],
      // Map 4
      pale_ash: [176, 184, 198, 0.4],
      sulfur_flats: [118, 148, 24, 0.36],
      soulflame_stone: [92, 36, 138, 0.32],
    };

    // 1. Feathered organic biome washes (64px soft radial watercolor dabs -> ZERO blocky 32px edges!)
    const step = 64;
    for (let ly = -step; ly <= CHUNK_PX + step; ly += step) {
      const wy = baseWy + ly;
      for (let lx = -step; lx <= CHUNK_PX + step; lx += step) {
        const wx = baseWx + lx;
        const sub = getRegionMicroBiome(zone.id, wx, wy);
        const rgba = biomeWashRgb[sub];
        if (!rgba) continue;
        const [r, gr, b, a] = rgba;
        const rad = g.createRadialGradient(lx, ly, 8, lx, ly, step * 1.15);
        rad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, ${a})`);
        rad.addColorStop(0.65, `rgba(${r}, ${gr}, ${b}, ${(a * 0.55).toFixed(3)})`);
        rad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
        g.fillStyle = rad;
        g.beginPath();
        g.arc(lx, ly, step * 1.15, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 2. Smooth organic hand-painted roads matching map-ashwood.jpg's warm sandy ochre trail (ZERO 32px squares!)
    const isVolc = zone.id === 'map_caldera';
    const isDes = zone.id === 'map_sunscar';
    const isBlos = zone.id === 'map_blossom';
    const outerCol = isVolc
      ? 'rgba(42, 32, 50, 0.45)'
      : isDes
        ? 'rgba(134, 96, 52, 0.40)'
        : isBlos
          ? 'rgba(56, 70, 82, 0.42)'
          : 'rgba(110, 78, 46, 0.44)';
    const midCol = isVolc
      ? 'rgba(68, 54, 78, 0.72)'
      : isDes
        ? 'rgba(176, 134, 82, 0.64)'
        : isBlos
          ? 'rgba(86, 102, 114, 0.66)'
          : 'rgba(164, 122, 78, 0.76)';
    const coreCol = isVolc
      ? 'rgba(92, 76, 106, 0.55)'
      : isDes
        ? 'rgba(202, 162, 108, 0.52)'
        : isBlos
          ? 'rgba(114, 130, 142, 0.48)'
          : 'rgba(184, 140, 92, 0.62)';

    g.save();
    g.translate(-baseWx, -baseWy);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const traceRoads = () => {
      g.beginPath();
      for (const [ax, ay, bx, by] of roads) {
        const segLen = Math.hypot(bx - ax, by - ay);
        const steps = Math.max(4, Math.ceil(segLen / 90));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t;
          const wigg = (i === 0 || i === steps) ? 0 : (valueNoise(x / 180, y / 180) - 0.5) * 34;
          const nx = -(by - ay) / (segLen || 1);
          const ny = (bx - ax) / (segLen || 1);
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x + nx * wigg, y + ny * wigg);
        }
      }
    };
    // 3-pass painterly feathered road stroke
    g.strokeStyle = outerCol;
    g.lineWidth = 104;
    traceRoads();
    g.stroke();

    g.strokeStyle = midCol;
    g.lineWidth = 74;
    traceRoads();
    g.stroke();

    g.strokeStyle = coreCol;
    g.lineWidth = 42;
    traceRoads();
    g.stroke();

    // Soft circular camp plaza clearing (for non-ashwood camps; ashwood already has map-ashwood.jpg!)
    if (zone.safeCamp && zone.id !== 'ashwood') {
      const cg = g.createRadialGradient(zone.safeCamp.x, zone.safeCamp.y, 40, zone.safeCamp.x, zone.safeCamp.y, 210);
      cg.addColorStop(0, midCol);
      cg.addColorStop(0.7, outerCol);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(zone.safeCamp.x, zone.safeCamp.y, 210, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // 3. Subtle biome & road accent flecks (tiny wildflowers, dry cracks, warm pebbles)
    for (let ly = 0; ly < CHUNK_TILES; ly++) {
      const ty = baseTy + ly;
      const wy = ty * TILE;
      if (wy >= zone.height) continue;
      for (let lx = 0; lx < CHUNK_TILES; lx++) {
        const tx = baseTx + lx;
        const wx = tx * TILE;
        if (wx >= zone.width) continue;
        const px = lx * TILE;
        const py = ly * TILE;
        const h = hash2d(tx, ty);
        const h2 = hash2d(tx + 91, ty - 47);
        const sub = getRegionMicroBiome(zone.id, wx + 16, wy + 16);

        if (sub === 'withered' && h > 0.68) {
          g.fillStyle = 'rgba(72, 60, 44, 0.55)';
          g.fillRect(px + 6, py + 12, 12, 2);
          g.fillRect(px + 12, py + 12, 2, 10);
        } else if (sub === 'wildflower_glade' && h > 0.64) {
          g.fillStyle = h2 > 0.5 ? '#ffd54f' : '#f48fb1';
          g.fillRect(px + Math.floor(h2 * 22), py + Math.floor(h * 22), 4, 4);
        } else if (sub === 'mist_marsh' && h > 0.74) {
          g.fillStyle = 'rgba(38, 198, 218, 0.42)';
          g.fillRect(px + 6, py + 10, 14, 6);
        } else if (sub === 'sulfur_flats' && h > 0.74) {
          g.fillStyle = 'rgba(205, 220, 57, 0.45)';
          g.fillRect(px + 8, py + 12, 10, 4);
        }

        const road = isRoadOn(wx + 16, wy + 16, roads, zone.safeCamp);
        if (road === 2 && h > 0.55) {
          g.fillStyle = isVolc ? 'rgba(116, 98, 128, 0.42)' : 'rgba(218, 182, 130, 0.46)';
          g.fillRect(px + Math.floor(h2 * 20), py + Math.floor(h * 20), 5, 3);
        }
      }
    }
  }

  /** Paints bespoke handcrafted pixel-art ground vignettes into each 512x512 chunk per micro-biome! */
  private bakeRegionalMicroDetails(
    g: CanvasRenderingContext2D,
    zoneId: string,
    cx: number,
    cy: number
  ): void {
    const baseWx = cx * CHUNK_PX;
    const baseWy = cy * CHUNK_PX;

    for (let s = 0; s < 14; s++) {
      const rx = hash2d(cx * 31 + s * 17, cy * 29 + s * 13);
      const ry = hash2d(cx * 47 + s * 23, cy * 53 + s * 11);
      const kindHash = hash2d(cx * 19 + s * 7, cy * 41 + s * 37);
      const lx = Math.floor(28 + rx * (CHUNK_PX - 56));
      const ly = Math.floor(28 + ry * (CHUNK_PX - 56));
      const wx = baseWx + lx;
      const wy = baseWy + ly;
      const sub = getRegionMicroBiome(zoneId, wx, wy);
      if (sub === 'camp_plaza') continue;

      g.save();
      g.translate(lx, ly);

      if (zoneId === 'ashwood') {
        if (sub === 'withered') {
          if (kindHash < 0.34) {
            // Broken weathered wagon wheel on the parched eastern steppe!
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.fillRect(-10, 4, 22, 6);
            g.strokeStyle = '#5d4037';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(0, 0, 10, 0, Math.PI * 2);
            g.stroke();
            g.fillStyle = '#8d6e63';
            g.fillRect(-9, -1, 18, 2);
            g.fillRect(-1, -9, 2, 18);
          } else if (kindHash < 0.68) {
            // Bleached dead driftwood log + dry pebbles
            g.fillStyle = '#4e4438';
            g.fillRect(-14, 2, 28, 6);
            g.fillStyle = '#9c8f7d';
            g.fillRect(-14, -2, 26, 6);
            g.fillStyle = '#bdb1a0';
            g.fillRect(-12, -1, 18, 2);
          } else {
            // Parched cracked stone cluster & dead grass tufts
            g.fillStyle = '#595045';
            g.fillRect(-8, -4, 14, 9);
            g.fillStyle = '#7d7263';
            g.fillRect(-7, -4, 12, 3);
            g.fillStyle = '#a89a82';
            g.fillRect(8, -2, 2, 6);
            g.fillRect(11, -4, 2, 8);
          }
        } else if (sub === 'autumn') {
          if (kindHash < 0.45) {
            // Fallen ancient royal marble column drum + autumn maple leaves!
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.fillRect(-13, 3, 28, 7);
            g.fillStyle = '#b0a596';
            g.fillRect(-12, -5, 24, 10);
            g.fillStyle = '#d7cec0';
            g.fillRect(-11, -5, 22, 4);
            g.fillStyle = '#ff8f00';
            g.fillRect(6, -7, 5, 4);
            g.fillStyle = '#ffab40';
            g.fillRect(-9, 3, 5, 3);
          } else {
            // Golden-red autumn leaf drift & moss stone
            g.fillStyle = '#c62828';
            g.fillRect(-10, -4, 6, 4);
            g.fillRect(4, 2, 7, 4);
            g.fillStyle = '#ff8f00';
            g.fillRect(-3, -2, 8, 5);
            g.fillStyle = '#ffd54f';
            g.fillRect(2, -6, 5, 3);
          }
        } else {
          // Lush Meadow / Emerald / Wildflower Glade: camp-level benches, fallen logs, flowerbeds, stepping stones!
          if (kindHash < 0.22) {
            // Handcrafted rustic wooden camp bench!
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(-14, 5, 28, 5);
            g.fillStyle = '#4e342e';
            g.fillRect(-11, 2, 4, 6);
            g.fillRect(7, 2, 4, 6);
            g.fillStyle = '#8d6e63';
            g.fillRect(-14, -4, 28, 7);
            g.fillStyle = '#bcaaa4';
            g.fillRect(-13, -4, 26, 2);
          } else if (kindHash < 0.48) {
            // Mossy fallen timber log with tiny red toadstool!
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.fillRect(-14, 3, 30, 5);
            g.fillStyle = '#5d4037';
            g.fillRect(-14, -3, 28, 8);
            g.fillStyle = '#795548';
            g.fillRect(-13, -3, 24, 3);
            g.fillStyle = '#4caf50';
            g.fillRect(-6, -4, 8, 3);
            g.fillStyle = '#ef5350';
            g.fillRect(7, -7, 6, 4);
            g.fillStyle = '#fff8e1';
            g.fillRect(9, -3, 2, 3);
          } else if (kindHash < 0.76) {
            // Dense lush flowerbed & fern cluster!
            g.fillStyle = '#1f4214';
            g.fillRect(-12, -5, 24, 12);
            g.fillStyle = '#43a047';
            g.fillRect(-10, -7, 20, 10);
            g.fillStyle = sub === 'emerald' ? '#80d8ff' : '#ffd54f';
            g.fillRect(-7, -5, 4, 4);
            g.fillRect(3, -3, 4, 4);
            g.fillStyle = '#f48fb1';
            g.fillRect(-1, -7, 4, 4);
          } else {
            // Mossy cobblestone stepping stones!
            g.fillStyle = '#4a544a';
            g.fillRect(-10, -4, 10, 7);
            g.fillRect(3, 1, 9, 6);
            g.fillStyle = '#7e8c7a';
            g.fillRect(-9, -4, 8, 3);
            g.fillRect(4, 1, 7, 2);
          }
        }
      } else if (zoneId === 'map_blossom') {
        if (sub === 'mist_marsh') {
          // Glowing bioluminescent lily-pad & spore rings
          g.fillStyle = '#124e5c';
          g.beginPath();
          g.arc(0, 0, 11, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#26a69a';
          g.fillRect(-6, -4, 10, 8);
          g.fillStyle = '#e040fb';
          g.fillRect(-2, -2, 4, 4);
        } else if (kindHash < 0.35) {
          // Zen garden wooden rest bench & fallen cherry petals!
          g.fillStyle = 'rgba(0,0,0,0.32)';
          g.fillRect(-14, 5, 28, 5);
          g.fillStyle = '#5d2b2c';
          g.fillRect(-14, -4, 28, 7);
          g.fillStyle = '#c62828';
          g.fillRect(-13, -4, 26, 2);
          g.fillStyle = '#f8bbd0';
          g.fillRect(-8, -3, 4, 3);
          g.fillRect(6, 4, 4, 3);
        } else if (kindHash < 0.7) {
          // Carved stepping-stone zen garden slabs + pink blossom drift
          g.fillStyle = '#37474f';
          g.fillRect(-12, -5, 11, 8);
          g.fillRect(2, 0, 11, 8);
          g.fillStyle = '#78909c';
          g.fillRect(-11, -5, 9, 3);
          g.fillRect(3, 0, 9, 3);
          g.fillStyle = '#f48fb1';
          g.fillRect(-3, -7, 5, 3);
        } else {
          // Fallen bamboo segments & moss tuft
          g.fillStyle = '#1b5e20';
          g.fillRect(-12, -2, 24, 5);
          g.fillStyle = '#66bb6a';
          g.fillRect(-11, -2, 9, 3);
          g.fillRect(1, -2, 9, 3);
        }
      } else if (zoneId === 'map_sunscar') {
        if (sub === 'bone_desert') {
          // Half-buried fossil skull & desert rib bones
          g.fillStyle = '#d7ccc8';
          g.fillRect(-10, -4, 18, 6);
          g.fillRect(-12, -6, 5, 10);
          g.fillRect(6, -6, 5, 10);
          g.fillStyle = '#fff8e1';
          g.fillRect(-9, -4, 16, 2);
        } else if (sub === 'oasis') {
          // Lush oasis fern & wooden traveler stool
          g.fillStyle = '#1b5e20';
          g.fillRect(-10, -6, 20, 12);
          g.fillStyle = '#4caf50';
          g.fillRect(-8, -8, 16, 10);
          g.fillStyle = '#4dd0e1';
          g.fillRect(-3, -2, 6, 4);
        } else if (kindHash < 0.4) {
          // Shattered sandstone temple amphorae & golden tile shard
          g.fillStyle = '#795548';
          g.fillRect(-7, -5, 12, 10);
          g.fillStyle = '#bcaaa4';
          g.fillRect(-5, -5, 8, 3);
          g.fillStyle = '#ffd54f';
          g.fillRect(6, 1, 6, 4);
        } else {
          // Weathered sandstone mosaic block & scrub tuft
          g.fillStyle = '#7a522a';
          g.fillRect(-10, -6, 20, 12);
          g.fillStyle = '#c49654';
          g.fillRect(-9, -6, 18, 4);
          g.fillStyle = '#558b2f';
          g.fillRect(8, -4, 5, 6);
        }
      } else if (zoneId === 'map_caldera') {
        if (sub === 'pale_ash') {
          // Fallen knight's weathered shield & ash drift
          g.fillStyle = '#455a64';
          g.fillRect(-8, -6, 16, 13);
          g.fillStyle = '#90a4ae';
          g.fillRect(-6, -4, 12, 9);
          g.fillStyle = '#ffd54f';
          g.fillRect(-1, -4, 2, 9);
        } else if (sub === 'sulfur_flats') {
          // Steaming acid-yellow sulfur vent & jagged green crystal!
          g.fillStyle = '#33691e';
          g.fillRect(-9, -5, 18, 10);
          g.fillStyle = '#cddc39';
          g.fillRect(-5, -3, 10, 6);
          g.fillStyle = '#eeff41';
          g.fillRect(-2, -1, 4, 2);
        } else {
          // Forged obsidian iron chain links & glowing ember crack
          g.fillStyle = '#1c1624';
          g.fillRect(-14, -2, 28, 6);
          g.fillStyle = '#546e7a';
          g.fillRect(-12, -1, 6, 4);
          g.fillRect(-3, -1, 6, 4);
          g.fillRect(6, -1, 6, 4);
          if (kindHash > 0.55) {
            g.fillStyle = '#ff6d00';
            g.fillRect(-4, 5, 10, 2);
          }
        }
      }

      g.restore();
    }
  }

  private drawRegionBiomeTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number,
    zoneId: 'map_blossom' | 'map_sunscar' | 'map_caldera',
    roads: Array<[number, number, number, number]>,
    camp?: { x: number; y: number }
  ): void {
    const sub = getRegionMicroBiome(zoneId, wx, wy);
    const road = isRoadOn(wx, wy, roads, camp);
    if (road > 0) {
      const isVolcanic = zoneId === 'map_caldera';
      const isDesert = zoneId === 'map_sunscar';
      g.fillStyle =
        road === 2
          ? isVolcanic
            ? sub === 'soulflame_stone'
              ? '#422c56'
              : '#3c303e'
            : isDesert
              ? '#b48a58'
              : sub === 'sacred_sakura'
                ? '#60707c'
                : '#4a5a64'
          : isVolcanic
            ? '#2e2432'
            : isDesert
              ? '#9a7144'
              : '#374850';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = isVolcanic ? '#584468' : isDesert ? '#cca26e' : '#738996';
      if (h > 0.35) g.fillRect(px + Math.floor(h2 * 20), py + Math.floor(h * 20), 6, 4);
      if (zoneId === 'map_blossom' && h2 > 0.62) {
        g.fillStyle = '#f48fb1';
        g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 22), 4, 3);
      }
      return;
    }

    // ---- MAP 2 MICRO-BIOMES ----
    if (sub === 'sacred_sakura') {
      // Pale moonlit shrine granite + dense snow-white & pink petals
      g.fillStyle = (tx + ty) % 2 === 0 ? '#4e5d6b' : '#455461';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#637585';
      g.fillRect(px + 2, py + 2, 28, 3);
      g.fillStyle = '#2d3740';
      g.fillRect(px + 1, py + 29, 30, 2);
      if (h > 0.45) {
        g.fillStyle = '#fce4ec';
        g.fillRect(px + Math.floor(h2 * 20), py + Math.floor(h * 20), 5, 3);
        g.fillStyle = '#f48fb1';
        g.fillRect(px + Math.floor(h * 20) + 4, py + Math.floor(h2 * 20) + 5, 4, 3);
      }
      return;
    }
    if (sub === 'mist_marsh') {
      // Deep indigo-teal bioluminescent spore bog with glowing teal water puddles
      g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#1c2c4a' : '#17253e';
      g.fillRect(px, py, TILE, TILE);
      if (h > 0.68) {
        g.fillStyle = '#114e60';
        g.fillRect(px + 3, py + 6, 22, 16);
        g.fillStyle = '#26c6da';
        g.fillRect(px + 8, py + 11, 10, 4);
      } else if (h2 > 0.72) {
        g.fillStyle = '#b388ff';
        g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 22), 3, 3);
      }
      return;
    }
    if (sub === 'bamboo_grove') {
      // Rich jade-green mossy forest floor with fallen bamboo leaves
      g.fillStyle = h > 0.5 ? '#204f38' : '#1a4530';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#2f6f4f';
      g.fillRect(px + Math.floor(h * 18), py + Math.floor(h2 * 18), 9, 4);
      if (h2 > 0.65) {
        g.fillStyle = '#81c784';
        g.fillRect(px + 6, py + Math.floor(h * 22), 10, 2);
      }
      return;
    }
    if (sub === 'dusk_blossom') {
      // Dry crimson-ochre wind-swept plateau transitioning toward Map 3's desert!
      g.fillStyle = h > 0.5 ? '#613c3a' : '#553332';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#7c4d45';
      if (h > 0.35) g.fillRect(px + 4, py + Math.floor(h2 * 22), 14, 3);
      if (h2 > 0.55) {
        g.fillStyle = '#ef5350';
        g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 22), 4, 3);
      }
      return;
    }

    // ---- MAP 3 MICRO-BIOMES ----
    if (sub === 'oasis') {
      // Lush hidden desert oasis: emerald grass + shimmering turquoise spring pools!
      g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.45 ? '#2e7d52' : '#266b46';
      g.fillRect(px, py, TILE, TILE);
      if (h > 0.72) {
        g.fillStyle = '#00acc1';
        g.fillRect(px + 4, py + 6, 20, 14);
        g.fillStyle = '#80deea';
        g.fillRect(px + 8, py + 9, 10, 3);
      } else if (h2 > 0.4) {
        g.fillStyle = '#66bb6a';
        g.fillRect(px + Math.floor(h * 20), py + Math.floor(h2 * 20), 6, 4);
      }
      return;
    }
    if (sub === 'sun_temple_ruin') {
      // Sunlit golden carved sandstone temple slabs
      g.fillStyle = (tx + ty) % 2 === 0 ? '#be924e' : '#b28746';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#d9b16a';
      g.fillRect(px + 2, py + 2, 28, 3);
      g.fillStyle = '#7a5928';
      g.fillRect(px + 1, py + 29, 30, 2);
      if (h > 0.8) {
        g.fillStyle = '#ffd54f';
        g.fillRect(px + 12, py + 12, 6, 6);
      }
      return;
    }
    if (sub === 'bone_desert') {
      // Bleached ivory bone-dust sand with scattered bone fragments!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#c2b399' : '#b7a88e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#d9ccb4';
      if (h > 0.35) g.fillRect(px + 3, py + Math.floor(h2 * 22), 14, 3);
      if (h > 0.82) {
        g.fillStyle = '#fff8e1';
        g.fillRect(px + 10, py + 12, 10, 3);
        g.fillRect(px + 8, py + 11, 3, 5);
      }
      return;
    }
    if (sub === 'scorched_sand') {
      // Lightning-scorched dark crimson-black fulgerite sand!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#4d2b24' : '#42241e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#693b2f';
      if (h > 0.4) g.fillRect(px + 4, py + Math.floor(h2 * 22), 14, 3);
      if (h2 > 0.82) {
        g.fillStyle = '#ffab00';
        g.fillRect(px + 12, py + 12, 5, 4);
      }
      return;
    }
    if (sub === 'desert') {
      g.fillStyle = (tx + ty) % 2 === 0 ? '#a97d4b' : '#9f7545';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#bd925d';
      if (h > 0.3) g.fillRect(px + 2, py + Math.floor(h2 * 24), 16, 3);
      g.fillStyle = '#835b32';
      if (h2 > 0.45) g.fillRect(px + 10, py + Math.floor(h * 24) + 3, 12, 2);
      if (h > 0.78) {
        g.fillStyle = '#8d6438';
        g.fillRect(px + 2, py + 2, 28, 28);
        g.fillStyle = '#b48752';
        g.fillRect(px + 4, py + 4, 24, 3);
        g.fillStyle = '#5a3a1e';
        g.fillRect(px + 2, py + 28, 28, 2);
      }
      return;
    }

    // ---- MAP 4 MICRO-BIOMES ----
    if (sub === 'pale_ash') {
      // Silent ghost-white ash-drifts where fire has died out!
      g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#7c808a' : '#6f737d';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#9aa0ab';
      if (h > 0.35) g.fillRect(px + 3, py + Math.floor(h2 * 22), 16, 4);
      g.fillStyle = '#51545c';
      if (h2 > 0.65) g.fillRect(px + 10, py + Math.floor(h * 20), 6, 3);
      return;
    }
    if (sub === 'sulfur_flats') {
      // Acidic yellow-green steaming sulfur crust!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#55662a' : '#4a5a24';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#738534';
      if (h > 0.35) g.fillRect(px + 4, py + Math.floor(h2 * 22), 14, 4);
      if (h2 > 0.78) {
        g.fillStyle = '#c6ff00';
        g.fillRect(px + 10, py + 12, 8, 4);
      }
      return;
    }
    if (sub === 'soulflame_stone') {
      // Spectral violet obsidian approach to Cerberus!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#3a2252' : '#311c45';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#4e316e';
      g.fillRect(px + 2, py + 2, 28, 3);
      if (h > 0.78) {
        g.fillStyle = '#e040fb';
        g.fillRect(px + 8, py + 12, 14, 3);
        g.fillStyle = '#ea80fc';
        g.fillRect(px + 12, py + 13, 6, 2);
      }
      return;
    }
    if (sub === 'volcanic') {
      g.fillStyle = (tx + ty) % 2 === 0 ? '#27202e' : '#221c29';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#332a3d';
      g.fillRect(px + 1, py + 1, 30, 3);
      g.fillStyle = '#17121d';
      g.fillRect(px, py + 30, 32, 2);
      if (h > 0.8) {
        g.fillStyle = '#bf360c';
        g.fillRect(px + 8, py + 10, 16, 4);
        g.fillStyle = '#ff9100';
        g.fillRect(px + 10, py + 11, 12, 2);
      }
      return;
    }

    // Default Blossom Highlands twilight meadow
    g.fillStyle = h > 0.5 ? '#26453e' : '#213d37';
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = '#30574d';
    g.fillRect(px + Math.floor(h * 18), py + Math.floor(h2 * 18), 8, 5);
    if (h2 > 0.56) {
      g.fillStyle = '#f48fb1';
      g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 22), 4, 3);
      g.fillStyle = '#fce4ec';
      g.fillRect(px + Math.floor(h * 22) + 5, py + Math.floor(h2 * 22) + 4, 3, 2);
    }
  }

  private drawAshwoodTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const biome = getRegionMicroBiome('ashwood', wx, wy);
    const road = isAshwoodRoad(wx, wy);

    if (road > 0) {
      // Rich cobbled / packed-earth road with pixel pebbles & grassy fringe!
      const isWithered = biome === 'withered';
      const base =
        road === 2
          ? isWithered
            ? '#7c7060'
            : '#916847'
          : isWithered
            ? '#645a4c'
            : '#755136';
      g.fillStyle = base;
      g.fillRect(px, py, TILE, TILE);

      // Cobble / dirt grain pixels
      g.fillStyle = isWithered ? '#968977' : '#a87d58';
      if (h > 0.35) g.fillRect(px + Math.floor(h2 * 22), py + Math.floor(h * 20), 6, 4);
      g.fillStyle = isWithered ? '#4a4238' : '#5e3d26';
      if (h2 > 0.4) g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 22), 5, 3);

      // Camp center flagstone cobbles around the campfire!
      if (biome === 'camp_plaza' && road === 2 && h > 0.28) {
        g.fillStyle = '#8b7e6d';
        g.fillRect(px + 3, py + 3, 12, 10);
        g.fillStyle = '#a69884';
        g.fillRect(px + 4, py + 4, 10, 2);
        g.fillStyle = '#5c5247';
        g.fillRect(px + 3, py + 12, 12, 2);
      }

      // Grass overhanging tufts on road edges (auto-tile organic look!)
      if (road === 1 && h > 0.3) {
        g.fillStyle = isWithered ? '#6c6252' : biome === 'autumn' ? '#64762c' : '#3f6a27';
        g.fillRect(px + Math.floor(h * 18), py + Math.floor(h2 * 18), 10, 6);
        g.fillStyle = isWithered ? '#9e9079' : '#689c3b';
        g.fillRect(px + Math.floor(h * 18) + 2, py + Math.floor(h2 * 18), 4, 2);
      }
      return;
    }

    // EAST ASHWOOD: PARCHED FROST-WITHERED STEPPE (all water is in the west -> cracked dry earth & dead grass!)
    if (biome === 'withered') {
      g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#726858' : '#665c4d';
      g.fillRect(px, py, TILE, TILE);
      // Cracked parched clay fissures!
      if (h > 0.62) {
        g.fillStyle = '#474035';
        g.fillRect(px + 6, py + 10, 14, 2);
        g.fillRect(px + 12, py + 10, 2, 12);
        g.fillStyle = '#8a7e6b';
        g.fillRect(px + 6, py + 9, 12, 1);
      }
      // Pale dead dry stalks & frost-ash dust
      if (h2 > 0.66) {
        g.fillStyle = '#9e927c';
        g.fillRect(px + Math.floor(h * 22), py + Math.floor(h2 * 20), 2, 6);
        g.fillRect(px + Math.floor(h * 22) + 4, py + Math.floor(h2 * 20) + 2, 2, 4);
      }
      if (h < 0.14) {
        g.fillStyle = '#a89f91';
        g.fillRect(px + 10, py + 14, 8, 4);
      }
      return;
    }

    // Meadow / Autumn / Emerald / Wildflower Glade / Camp Plaza grass palettes
    const pal =
      biome === 'autumn'
        ? { a: '#596e28', b: '#4e6223', hi: '#7c9638', lo: '#384c19', fl: '#ffab40' }
        : biome === 'emerald'
          ? { a: '#266343', b: '#1f5538', hi: '#3c8c5e', lo: '#17402a', fl: '#80d8ff' }
          : biome === 'wildflower_glade'
            ? { a: '#4c7a31', b: '#426e2a', hi: '#6ba344', lo: '#2f521d', fl: '#f48fb1' }
            : { a: '#426b2a', b: '#395f24', hi: '#588936', lo: '#2b4a1a', fl: '#ffd54f' };

    g.fillStyle = valueNoise(tx / 4, ty / 4) > 0.5 ? pal.a : pal.b;
    g.fillRect(px, py, TILE, TILE);

    // Organic pixel grass tufts
    if (h > 0.25) {
      const gx = px + Math.floor(h * 22);
      const gy = py + Math.floor(h2 * 20);
      g.fillStyle = pal.lo;
      g.fillRect(gx, gy + 4, 8, 3);
      g.fillStyle = pal.hi;
      g.fillRect(gx + 1, gy, 2, 5);
      g.fillRect(gx + 4, gy + 1, 2, 4);
      g.fillRect(gx + 6, gy - 1, 2, 5);
    }

    // Richer wildflower blossoms in South Wildflower Glade & glowing water lilies in West Emerald!
    const flowerThreshold = biome === 'wildflower_glade' ? 0.58 : 0.84;
    if (h > flowerThreshold) {
      const fx = px + Math.floor(h2 * 20) + 2;
      const fy = py + Math.floor(h * 18) + 2;
      g.fillStyle = pal.lo;
      g.fillRect(fx - 1, fy + 3, 6, 3);
      g.fillStyle = h2 > 0.5 ? pal.fl : '#fff59d';
      g.fillRect(fx, fy, 4, 4);
      g.fillStyle = '#ffffff';
      g.fillRect(fx + 1, fy + 1, 2, 2);
    } else if (h < 0.08) {
      g.fillStyle = '#5e6b58';
      g.fillRect(px + 12, py + 14, 6, 4);
      g.fillStyle = '#7e8c77';
      g.fillRect(px + 13, py + 14, 4, 2);
    }
  }

  private drawGreatNestTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    h: number,
    h2: number
  ): void {
    const dNest = Math.hypot(wx - 1100, wy - 660);
    if (dNest < 560) {
      // Woven golden straw & dirt boss nest arena!
      const isRim = dNest > 465;
      g.fillStyle = isRim ? '#6b4723' : h > 0.5 ? '#8f6939' : '#835e32';
      g.fillRect(px, py, TILE, TILE);
      // Woven golden twig & straw strokes!
      g.fillStyle = isRim ? '#4a2f15' : '#b88f4c';
      g.fillRect(px + Math.floor(h * 14), py + Math.floor(h2 * 22), 14, 3);
      g.fillStyle = isRim ? '#8d6233' : '#d6b165';
      g.fillRect(px + Math.floor(h2 * 16), py + Math.floor(h * 20) + 4, 10, 2);
      if (!isRim && h > 0.86) {
        // Fallen white chicken feather!
        g.fillStyle = '#fff8e1';
        g.fillRect(px + 10, py + 12, 8, 3);
        g.fillStyle = '#ffe082';
        g.fillRect(px + 17, py + 13, 3, 2);
      }
    } else if (Math.abs(wx - 1100) < 130 && wy >= 1120) {
      // Approach dirt trail
      g.fillStyle = h > 0.5 ? '#8a6343' : '#7c573a';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#a37855';
      if (h2 > 0.4) g.fillRect(px + 6, py + 12, 8, 4);
    } else {
      // Outer Featherwood highlands grass
      g.fillStyle = h > 0.5 ? '#426b2a' : '#385d23';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#598a38';
      if (h2 > 0.35) {
        g.fillRect(px + 8, py + 10, 2, 6);
        g.fillRect(px + 12, py + 12, 2, 4);
      }
    }
  }

  private drawElderForestTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    h: number,
    h2: number
  ): void {
    const dArena = Math.hypot(wx - 1200, wy - 620);
    const onPath = Math.abs(wx - 1200) < 135 && wy >= 1060;
    if (dArena < 520 || onPath) {
      // Sacred moonlit stone clearing & shrine path
      const ring = Math.abs(dArena - 460) < 36;
      g.fillStyle = ring ? '#4c5f6b' : h > 0.5 ? '#263a45' : '#21333d';
      g.fillRect(px, py, TILE, TILE);
      if (ring || onPath) {
        g.fillStyle = '#394f5c';
        g.fillRect(px + 2, py + 2, 28, 26);
        g.fillStyle = '#536c7a';
        g.fillRect(px + 3, py + 3, 26, 3);
      }
      if (h2 > 0.55) {
        // Drifting pink cherry petals on the moonlit stone!
        g.fillStyle = '#f48fb1';
        g.fillRect(px + Math.floor(h * 20), py + Math.floor(h2 * 20), 5, 3);
        g.fillStyle = '#fce4ec';
        g.fillRect(px + Math.floor(h * 20) + 4, py + Math.floor(h2 * 20) + 3, 3, 2);
      }
    } else {
      g.fillStyle = h > 0.5 ? '#1b2e35' : '#17272e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#29464f';
      if (h2 > 0.4) g.fillRect(px + 10, py + 12, 6, 4);
    }
  }

  private drawEarthTempleTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    // Rich beveled ancient sandstone temple brickwork!
    const inSanctum = wx > EARTH_GATE_X + 64;
    const dBoss = Math.hypot(wx - 2800, wy - 750);
    const isGoldRing = inSanctum && Math.abs(dBoss - 340) < 34;

    g.fillStyle = isGoldRing ? '#9e7535' : (tx + ty) % 2 === 0 ? '#7b502d' : '#704828';
    g.fillRect(px, py, TILE, TILE);

    // 2.5D beveled brick top highlight + bottom shadow + mortar
    g.fillStyle = isGoldRing ? '#cca052' : '#96663c';
    g.fillRect(px + 2, py + 2, 28, 4);
    g.fillStyle = isGoldRing ? '#6e4e1c' : '#4a2d17';
    g.fillRect(px + 1, py + 28, 30, 3);
    g.fillRect(px + 29, py + 1, 2, 30);

    // Carved ancient glyphs & moss in cracks!
    if (h > 0.78) {
      g.fillStyle = '#4e7e2f';
      g.fillRect(px + 2, py + 24, 7, 5);
      g.fillStyle = '#6ca142';
      g.fillRect(px + 4, py + 23, 4, 2);
    } else if (h2 > 0.85) {
      g.fillStyle = '#59361c';
      g.fillRect(px + 10, py + 12, 12, 2);
      g.fillRect(px + 15, py + 10, 2, 10);
    }
  }

  private drawWaterTempleTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const inArena = wx > 1320;
    g.fillStyle = (tx + ty) % 2 === 0 ? '#a8d5d3' : '#98c7c7';
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = inArena ? '#3b8c94' : '#4b989d';
    g.fillRect(px + 3, py + 3, 26, 26);
    g.fillStyle = '#c5e8e6';
    g.fillRect(px + 4, py + 4, 24, 3);
    if (h > 0.7 || h2 > 0.75) {
      g.fillStyle = '#d4a64a';
      g.fillRect(px + 13, py + 13, 6, 6);
    }
  }

  private drawFireTempleTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const dCerb = Math.hypot(wx - 2880, wy - 750);
    const ritualRing = Math.abs(dCerb - 360) < 34 || Math.abs(dCerb - 190) < 20;

    g.fillStyle = ritualRing ? '#4d222a' : (tx + ty) % 2 === 0 ? '#2b2236' : '#241c2e';
    g.fillRect(px, py, TILE, TILE);

    // Forged obsidian tile bevel
    g.fillStyle = ritualRing ? '#8c312b' : '#3d324c';
    g.fillRect(px + 2, py + 2, 28, 3);
    g.fillStyle = '#15101d';
    g.fillRect(px + 1, py + 29, 30, 3);
    g.fillRect(px + 29, py + 1, 3, 30);

    // Glowing hellfire rune fissures
    if (ritualRing) {
      g.fillStyle = '#ff6d00';
      g.fillRect(px + 10, py + 14, 12, 3);
      g.fillStyle = '#ffea00';
      g.fillRect(px + 14, py + 14, 4, 2);
    } else if (h > 0.86 || h2 > 0.92) {
      g.fillStyle = 'rgba(255, 87, 34, 0.55)';
      g.fillRect(px + 14, py + 8, 2, 14);
      g.fillRect(px + 10, py + 14, 8, 2);
    }
  }

  /** Bespoke Arena 6: Frostblade Evergaol — Moonlit Glacial Stone Ring & Snowbound Rim! */
  private drawFrostEvergaolTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const d = Math.hypot(wx - 800, wy - 800);
    const onRing = Math.abs(d - 520) < 34 || Math.abs(d - 220) < 22;
    const inside = d < 545;

    if (onRing) {
      // Glowing carved glacial silver-cyan Evergaol border ring!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#5c8ea8' : '#4f7f99';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#9be7ff';
      g.fillRect(px + 3, py + 3, 26, 4);
      g.fillStyle = '#244557';
      g.fillRect(px + 2, py + 28, 28, 3);
      if (h > 0.45) {
        g.fillStyle = '#e1f5fe';
        g.fillRect(px + 11, py + 13, 10, 4);
      }
      return;
    }

    if (inside) {
      // Polished moonlit ice-marble arena flagstones
      g.fillStyle = (tx + ty) % 2 === 0 ? '#324d63' : '#2b4357';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#486b87';
      g.fillRect(px + 2, py + 2, 28, 3);
      g.fillStyle = '#1b2d3d';
      g.fillRect(px + 1, py + 29, 30, 2);
      g.fillRect(px + 29, py + 1, 2, 30);
      // Crystalline frost veins & snow-dust corners
      if (h > 0.72) {
        g.fillStyle = '#80d8ff';
        g.fillRect(px + 8, py + 14, 12, 2);
        g.fillRect(px + 14, py + 10, 2, 10);
      } else if (h2 > 0.76) {
        g.fillStyle = '#cfe8f5';
        g.fillRect(px + 5, py + 21, 9, 4);
      }
      return;
    }

    // Outer snowbound cobalt-slate cliffs surrounding the Evergaol ring
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#203245' : '#1a2a3b';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.42) {
      g.fillStyle = '#b3e5fc';
      g.fillRect(px + Math.floor(h * 14), py + Math.floor(h2 * 18), 12, 5);
      g.fillStyle = '#e1f5fe';
      g.fillRect(px + Math.floor(h * 14) + 2, py + Math.floor(h2 * 18), 6, 2);
    }
  }

  /** Bespoke Flagship Arena 7: Hero's Catacomb — Obsidian & Antique-Gold Destined Death Sanctum! */
  private drawCatacombCryptTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const inVault = wx > 1920;
    const dBoss = Math.hypot(wx - 2440, wy - 750);
    const onVaultRing = inVault && (Math.abs(dBoss - 365) < 30 || Math.abs(dBoss - 185) < 20);
    const onCarpet = !inVault && Math.abs(wy - 750) < 110;

    if (onVaultRing) {
      // Glowing Destined Death Crimson-Black & Antique-Gold Runic Sanctuary Seal Ring!
      g.fillStyle = '#33121c';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#c99738';
      g.fillRect(px + 2, py + 2, 28, 3);
      g.fillRect(px + 2, py + 27, 28, 2);
      if (h > 0.36) {
        g.fillStyle = '#ff1744';
        g.fillRect(px + 9, py + 12, 14, 5);
        g.fillStyle = '#ffab40';
        g.fillRect(px + 13, py + 13, 6, 3);
      }
      return;
    }

    if (onCarpet) {
      // Royal obsidian-crimson funeral carpet with antique gold embroidery down the Catacomb hall!
      const isTrim = Math.abs(wy - 750) > 88;
      g.fillStyle = isTrim ? '#c99738' : (tx + ty) % 2 === 0 ? '#4d1424' : '#3d0e1c';
      g.fillRect(px, py, TILE, TILE);
      if (!isTrim && h > 0.68) {
        g.fillStyle = '#752035';
        g.fillRect(px + 6, py + 10, 14, 4);
      }
      return;
    }

    // Polished obsidian-black gothic tomb flagstones inlaid with fine gold & crimson Destined Death veins
    g.fillStyle = inVault
      ? (tx + ty) % 2 === 0
        ? '#23202b'
        : '#1b1822'
      : (tx + ty) % 2 === 0
        ? '#2b2836'
        : '#24212e';
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = '#3d364d';
    g.fillRect(px + 2, py + 2, 28, 2);
    g.fillStyle = '#121018';
    g.fillRect(px + 1, py + 29, 30, 3);
    g.fillRect(px + 29, py + 1, 3, 30);

    if (inVault && h > 0.82) {
      // Smoldering Destined Death crimson rune ember crack in obsidian floor!
      g.fillStyle = '#b71c1c';
      g.fillRect(px + 6, py + 14, 16, 4);
      g.fillStyle = '#ff5252';
      g.fillRect(px + 10, py + 15, 7, 2);
    } else if (h2 > 0.88) {
      // Gilded gothic floor inlay stud
      g.fillStyle = '#b08b3e';
      g.fillRect(px + 13, py + 13, 5, 5);
    }
  }

  /** Bespoke Arena 8: Blood Lord Evergaol — Crimson Mohgwyn Marble Palace & Gold Dynasty Rings! */
  private drawBloodEvergaolTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const d = Math.hypot(wx - 900, wy - 900);
    const onGoldRing = Math.abs(d - 575) < 34 || Math.abs(d - 295) < 22;
    const inside = d < 610;

    if (onGoldRing) {
      // Ornate gilded crimson-gold Dynasty floor inlay!
      g.fillStyle = '#7a1c28';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#d9a441';
      g.fillRect(px + 2, py + 2, 28, 4);
      g.fillRect(px + 2, py + 26, 28, 3);
      if (h > 0.45) {
        g.fillStyle = '#ff5252';
        g.fillRect(px + 11, py + 12, 10, 6);
      }
      return;
    }

    if (inside) {
      // Polished deep burgundy-crimson palace marble with subtle blood-mirror sheen!
      g.fillStyle = (tx + ty) % 2 === 0 ? '#471824' : '#3d131e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#632232';
      g.fillRect(px + 2, py + 2, 28, 3);
      g.fillStyle = '#240a11';
      g.fillRect(px + 1, py + 29, 30, 3);
      g.fillRect(px + 29, py + 1, 3, 30);
      if (h > 0.78) {
        // Shimmering crimson blood-pool vein
        g.fillStyle = '#b71c1c';
        g.fillRect(px + 6, py + 14, 16, 4);
        g.fillStyle = '#ff5252';
        g.fillRect(px + 10, py + 15, 6, 2);
      } else if (h2 > 0.88) {
        g.fillStyle = '#c99738';
        g.fillRect(px + 13, py + 13, 5, 5);
      }
      return;
    }

    // Outer scorched crimson-ash cliff terrace
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#2c141c' : '#241017';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.65) {
      g.fillStyle = '#5c232f';
      g.fillRect(px + 6, py + Math.floor(h2 * 20), 14, 4);
    }
  }

  /** Storm Castle Ruins (風暴古堡廢墟): stormy wet blue-slate castle battlements & lightning-scorched flagstones! */
  private drawStormCastleTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const d = Math.hypot(wx - 850, wy - 800);
    if (d < 560) {
      const checker = (tx + ty) % 2 === 0;
      g.fillStyle = d < 240 ? (checker ? '#3b4a5e' : '#313f52') : checker ? '#2d3948' : '#26313e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#1b242f';
      g.fillRect(px, py, TILE, 2);
      g.fillRect(px, py, 2, TILE);
      if (h > 0.84) {
        // Crackling storm-gold lightning fissure in ancient rampart stone
        g.fillStyle = '#ffd54f';
        g.fillRect(px + 8, py + 12, 12, 2);
        g.fillStyle = '#80d8ff';
        g.fillRect(px + 16, py + 14, 8, 2);
      } else if (h < 0.18) {
        // Rain puddle reflection
        g.fillStyle = 'rgba(128, 216, 255, 0.25)';
        g.fillRect(px + 6, py + 18, 16, 8);
      }
      return;
    }
    // Outer windswept cliff battlements
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#1f2833' : '#19212b';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.72) {
      g.fillStyle = '#37474f';
      g.fillRect(px + 4, py + Math.floor(h2 * 18), 16, 6);
    }
  }

  /** Dreamy Ethereal Japanese Nine-Tail Fox Shrine (夢幻櫻月鏡湖神社): blush moonstone plaza, celestial mirror lake & glowing sakura petals! */
  private drawFoxShrineTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const d = Math.hypot(wx - 850, wy - 800);
    // Central moonlit pearl-and-sakura sacred shrine bridge walkway
    if (Math.abs(wx - 850) < 115) {
      g.fillStyle = (tx + ty) % 2 === 0 ? '#5c3c62' : '#4d3054';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#f48fb1';
      g.fillRect(px, py, TILE, 2);
      if (Math.abs(wx - 850) > 85) {
        g.fillStyle = '#ffd54f';
        g.fillRect(px + 10, py + 10, 12, 12);
      }
      return;
    }
    if (d < 520) {
      // Luminous pastel violet-rose lacquered shrine courtyard with moonlit gold-trim tiles!
      const checker = (tx + ty) % 2 === 0;
      g.fillStyle = d < 245 ? (checker ? '#4b2a56' : '#3e2148') : checker ? '#3a1d44' : '#2f1638';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#6f3878';
      g.fillRect(px, py, TILE, 2);
      if (Math.abs(d - 250) < 20 || Math.abs(d - 505) < 20) {
        g.fillStyle = '#f8bbd0';
        g.fillRect(px + 8, py + 8, TILE - 16, TILE - 16);
      } else if (h > 0.78) {
        g.fillStyle = h2 > 0.5 ? '#ff80ab' : '#80d8ff';
        g.fillRect(px + Math.floor(h2 * 22), py + Math.floor(h * 20), 4, 4);
      }
      return;
    }
    // Outer Dreamy Celestial Spirit-Mirror Lake reflecting pink moonlight & glowing lotus ripples!
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#1b1d45' : '#141536';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.8) {
      g.fillStyle = 'rgba(248, 187, 208, 0.45)';
      g.fillRect(px + 4, py + Math.floor(h2 * 22), 18, 3);
    } else if (h < 0.14) {
      g.fillStyle = 'rgba(128, 216, 255, 0.42)';
      g.fillRect(px + 10, py + 12, 8, 8);
    }
  }

  /** Golden Sun Pyramid (黃金太陽金字塔): inlaid golden sandstone mosaic, lapis-lazuli trim & solar chambers! */
  private drawSunPyramidTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const d = Math.hypot(wx - 900, wy - 850);
    if (d < 580) {
      const checker = (tx + ty) % 2 === 0;
      g.fillStyle = d < 280 ? (checker ? '#b8862b' : '#9e6f1e') : checker ? '#8a6227' : '#76511f';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#523410';
      g.fillRect(px, py, TILE, 2);
      g.fillRect(px, py, 2, TILE);
      // Lapis-lazuli & gold hieroglyphic border ring
      if (Math.abs(d - 300) < 28 || Math.abs(d - 540) < 26) {
        g.fillStyle = (tx + ty) % 2 === 0 ? '#1565c0' : '#ffea00';
        g.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
      } else if (h > 0.85) {
        g.fillStyle = '#ffe082';
        g.fillRect(px + 10, py + 12, 10, 4);
      }
      return;
    }
    // Outer drifted desert gold-sand burial chamber edges
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#5c411c' : '#4a3314';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.72) {
      g.fillStyle = '#c49654';
      g.fillRect(px + 4, py + Math.floor(h2 * 18), 16, 4);
    }
  }

  /**
   * SPECIAL REGION: Dragonbone Sanctum Peak (龍族遺骸聖峰 · 2200x1900):
   * Dark volcanic obsidian peak split between West Molten Fire Veins (Fire Dragon) & East Azure Thunder Runes (Thunder Dragon),
   * ringed by bleached dragon-fossil bones and a central Dragon King Obsidian Dais!
   */
  private drawDragonSanctumTile(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    wx: number,
    wy: number,
    tx: number,
    ty: number,
    h: number,
    h2: number
  ): void {
    const cx = 1100;
    const cy = 840;
    const d = Math.hypot(wx - cx, wy - cy);
    const isFireSide = wx < cx;

    // Lower Pre-Boss Dragonbone Causeway & Twin-Drake Courtyard (y > 1460)
    if (wy > 1460) {
      const inCauseway = Math.abs(wx - cx) < 620 && wy < 2720;
      const inCenterRoad = Math.abs(wx - cx) < 170;
      if (inCenterRoad) {
        // Grand stone pilgrimage stairs leading up to the Solo Dragon King Gate!
        g.fillStyle = ty % 2 === 0 ? '#342638' : '#291e2d';
        g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#4e3952';
        g.fillRect(px, py, TILE, 3);
        if (Math.abs(wx - cx) > 135) {
          g.fillStyle = isFireSide ? '#ff6d00' : '#00b0ff';
          g.fillRect(px + 8, py + 8, 14, 14);
        }
        return;
      }
      if (inCauseway) {
        const checker = (tx + ty) % 2 === 0;
        g.fillStyle = checker ? '#251d29' : '#1d1621';
        g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#120d15';
        g.fillRect(px, py, TILE, 2);
        g.fillRect(px, py, 2, TILE);
        if (h > 0.86) {
          g.fillStyle = isFireSide ? '#ff5722' : '#40c4ff';
          g.fillRect(px + 8, py + 14, 14, 3);
        }
        return;
      }
    }

    if (d < 640) {
      const checker = (tx + ty) % 2 === 0;
      g.fillStyle = d < 280 ? (checker ? '#2e2230' : '#241a26') : checker ? '#231b26' : '#1b141e';
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = '#120c14';
      g.fillRect(px, py, TILE, 2);
      g.fillRect(px, py, 2, TILE);

      // Glowing Fire-Gold veins on West half (Fire Dragon side) vs Azure Thunder cracks on East half (Thunder Dragon side)!
      if (Math.abs(d - 310) < 22 || Math.abs(d - 610) < 22) {
        g.fillStyle = isFireSide ? '#ff6d00' : '#00b0ff';
        g.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
        g.fillStyle = isFireSide ? '#ffd54f' : '#e0f7fa';
        g.fillRect(px + 11, py + 11, TILE - 22, TILE - 22);
      } else if (h > 0.84) {
        g.fillStyle = isFireSide ? '#ff5722' : '#40c4ff';
        g.fillRect(px + 6, py + 14, 16, 3);
        g.fillStyle = isFireSide ? '#ffea00' : '#b3e5fc';
        g.fillRect(px + 10, py + 15, 8, 2);
      }
      return;
    }

    // Outer scorched dragonbone caldera cliff with scattered bleached dragon-scale & bone fossils!
    g.fillStyle = valueNoise(tx / 3, ty / 3) > 0.5 ? '#1b141d' : '#140f17';
    g.fillRect(px, py, TILE, TILE);
    if (h > 0.8) {
      // Bleached dragonbone rib fragment embedded in caldera ash
      g.fillStyle = '#d7ccc8';
      g.fillRect(px + 6, py + Math.floor(h2 * 18), 18, 5);
      g.fillStyle = '#a1887f';
      g.fillRect(px + 6, py + Math.floor(h2 * 18) + 4, 18, 2);
    } else if (h < 0.14) {
      g.fillStyle = isFireSide ? 'rgba(255, 87, 34, 0.45)' : 'rgba(64, 196, 255, 0.42)';
      g.fillRect(px + 8, py + 12, 12, 4);
    }
  }

  /**
   * Renders true 2.5D architectural depth for Chasms, Rivers, Lava Trenches,
   * Timber Bridges, and 3D-facade Stone Walls!
   */
  private drawDynamicTerrainOverlays(
    ctx: CanvasRenderingContext2D,
    zone: ZoneDef,
    time: number,
    earthPuzzleSolved: boolean,
    waterPuzzleSolved: boolean
  ): void {
    // 1. True 2.5D Recessed Pits / Rivers / Lava Trenches (with north cliff face depth!)
    for (const pit of zone.pits) {
      ctx.save();
      const cliffH = Math.min(26, pit.h * 0.25);

      if (pit.kind === 'chasm') {
        // Deep abyss
        const g = ctx.createLinearGradient(pit.x, pit.y, pit.x, pit.y + pit.h);
        g.addColorStop(0, '#130c08');
        g.addColorStop(0.25, '#070506');
        g.addColorStop(1, '#0c0809');
        ctx.fillStyle = g;
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);

        // 2.5D recessed north stone cliff facade dropping into the chasm!
        ctx.fillStyle = '#4e311d';
        ctx.fillRect(pit.x, pit.y, pit.w, cliffH);
        ctx.fillStyle = '#362012';
        for (let bx = pit.x; bx < pit.x + pit.w; bx += 28) {
          ctx.fillRect(bx, pit.y + 4, 2, cliffH - 4);
          ctx.fillRect(bx + 12, pit.y + cliffH - 6, 12, 4);
        }
        // Bright sandstone lip rim
        ctx.strokeStyle = '#a87b4a';
        ctx.lineWidth = 3;
        ctx.strokeRect(pit.x + 1, pit.y + 1, pit.w - 2, pit.h - 2);
      } else if (pit.kind === 'water') {
        // Deep animated emerald/azure river water
        const g = ctx.createLinearGradient(pit.x, pit.y, pit.x + pit.w, pit.y);
        g.addColorStop(0, '#0f5e70');
        g.addColorStop(0.5, '#1b899e');
        g.addColorStop(1, '#0f5e70');
        ctx.fillStyle = g;
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);

        // 2.5D earthen bank lip along north edge
        ctx.fillStyle = '#3a5738';
        ctx.fillRect(pit.x, pit.y, pit.w, 12);
        ctx.fillStyle = '#243c2a';
        ctx.fillRect(pit.x, pit.y + 10, pit.w, 4);

        // Animated pixel water shimmer & white shore foam!
        const wave = Math.floor(time * 24) % 36;
        ctx.fillStyle = 'rgba(178, 235, 242, 0.42)';
        for (let y = pit.y + 18; y < pit.y + pit.h - 14; y += 36) {
          const wy = y + ((wave + (y % 18)) % 18);
          ctx.fillRect(pit.x + 14, wy, pit.w - 28, 3);
          ctx.fillRect(pit.x + 26, wy + 12, pit.w - 52, 2);
        }
        ctx.strokeStyle = '#7bdce8';
        ctx.lineWidth = 2;
        ctx.strokeRect(pit.x + 2, pit.y + 13, pit.w - 4, pit.h - 15);
      } else if (pit.kind === 'lava') {
        // Authentic pixelated molten magma trench with dark basalt crust slabs & jagged scorched bank!
        ctx.fillStyle = '#a82307';
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);
        ctx.fillStyle = '#e65100';
        ctx.fillRect(pit.x + 8, pit.y + 14, pit.w - 16, pit.h - 20);

        // 2.5D charred obsidian cliff facade along north edge
        ctx.fillStyle = '#261c2f';
        ctx.fillRect(pit.x, pit.y, pit.w, 16);
        ctx.fillStyle = '#150f1c';
        ctx.fillRect(pit.x, pit.y + 14, pit.w, 4);

        // Jagged scorched rock edges left/right
        ctx.fillStyle = '#2d2136';
        for (let y = pit.y + 16; y < pit.y + pit.h; y += 20) {
          const jag = ((y * 13) % 7) + 3;
          ctx.fillRect(pit.x, y, jag, 16);
          ctx.fillRect(pit.x + pit.w - jag, y + 6, jag, 14);
        }

        // Drifting dark volcanic crust chunks + glowing pixel magma veins & bubbles!
        const drift = (time * 18) % 64;
        for (let y = pit.y + 22; y < pit.y + pit.h - 24; y += 48) {
          const cy = y + ((drift + (y % 24)) % 24);
          // Bright glowing lava vein
          ctx.fillStyle = '#ff9800';
          ctx.fillRect(pit.x + 16, cy, pit.w - 32, 10);
          ctx.fillStyle = '#ffd54f';
          ctx.fillRect(pit.x + 24, cy + 3, pit.w - 48, 4);
          // Floating charred basalt crust island
          const cx = pit.x + 18 + ((y * 19) % Math.max(16, pit.w - 58));
          ctx.fillStyle = '#381e1c';
          ctx.fillRect(cx, cy + 14, 24, 10);
          ctx.fillStyle = '#211317';
          ctx.fillRect(cx + 3, cy + 16, 18, 6);
          // Popping pixel magma bubble
          const pop = Math.sin(time * 4.5 + y * 0.2) > 0.35;
          if (pop) {
            ctx.fillStyle = '#fff59d';
            ctx.fillRect(pit.x + pit.w - 32, cy + 2, 6, 6);
          }
        }
      }
      ctx.restore();
    }

    // 2. Walkable 2.5D Wooden Plank Bridges in Map 1 (2 bridges!) & Map 2 (2 bridges!) for balanced melee crossing!
    const bridges: Array<{ x: number; y: number; w: number; h: number }> = [];
    if (zone.id === 'ashwood') {
      bridges.push({ x: 1464, y: 2480, w: 182, h: 160 });
      bridges.push({ x: 1464, y: 2900, w: 182, h: 220 });
    }
    if (zone.id === 'map_blossom') {
      bridges.push({ x: 3664, y: 1120, w: 182, h: 160 });
      bridges.push({ x: 3664, y: 1990, w: 182, h: 220 });
    }
    for (const br of bridges) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(br.x, br.y + br.h, br.w, 14);
      ctx.fillStyle = '#5a3b28';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      for (let bx = br.x + 6; bx < br.x + br.w - 8; bx += 16) {
        ctx.fillStyle = bx % 32 === 0 ? '#8c6142' : '#7a5236';
        ctx.fillRect(bx, br.y + 8, 13, br.h - 16);
        ctx.fillStyle = '#a47754';
        ctx.fillRect(bx + 1, br.y + 10, 11, 3);
      }
      ctx.fillStyle = '#3f2719';
      ctx.fillRect(br.x, br.y - 8, br.w, 12);
      ctx.fillRect(br.x, br.y + br.h - 4, br.w, 12);
      ctx.fillStyle = '#9c6e4b';
      ctx.fillRect(br.x + 2, br.y - 6, br.w - 4, 4);
      ctx.fillRect(br.x + 2, br.y + br.h - 2, br.w - 4, 4);
      ctx.restore();
    }

    // 3. Water Temple magic crystal bridge when puzzle solved
    if (zone.id === 'temple_water' && waterPuzzleSolved) {
      ctx.save();
      ctx.fillStyle = '#4dd0e1';
      ctx.fillRect(1170, 520, 155, 220);
      ctx.strokeStyle = '#e0f7fa';
      ctx.lineWidth = 4;
      ctx.strokeRect(1174, 524, 147, 212);
      ctx.restore();
    }

    // 3.5 Bespoke Animated Boss Arena Floor Sigils for Evergaols & Hero's Catacomb!
    if (zone.id === 'evergaol_frost') {
      ctx.save();
      ctx.translate(800, 800);
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.42)';
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 520, time * 0.14, time * 0.14 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225, 245, 254, 0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 215, 0, Math.PI * 2);
      ctx.stroke();
      // 6-point frost snowflake rune etched into the center stone!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.05;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 45, Math.sin(a) * 45);
        ctx.lineTo(Math.cos(a) * 210, Math.sin(a) * 210);
        ctx.stroke();
      }
      ctx.restore();
    } else if (zone.id === 'catacomb_crypt') {
      ctx.save();
      ctx.translate(2440, 750);
      ctx.strokeStyle = 'rgba(206, 147, 216, 0.42)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 360, -time * 0.16, -time * 0.16 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.36)';
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 175, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (zone.id === 'evergaol_blood') {
      ctx.save();
      ctx.translate(900, 900);
      ctx.strokeStyle = 'rgba(255, 23, 68, 0.48)';
      ctx.lineWidth = 5;
      ctx.setLineDash([20, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 575, time * 0.18, time * 0.18 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.44)';
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 295, 0, Math.PI * 2);
      ctx.stroke();
      // Blood Dynasty Trident Emblem etched into the palace marble!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - time * 0.06;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 65, Math.sin(a) * 65);
        ctx.lineTo(Math.cos(a) * 290, Math.sin(a) * 290);
        ctx.stroke();
      }
      ctx.restore();
    } else if (zone.id === 'ruins_griffin') {
      ctx.save();
      ctx.translate(850, 800);
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.45)';
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 490, time * 0.22, time * 0.22 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.42)';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 230, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (zone.id === 'sanctum_necro') {
      // Haunting Emerald-Violet Necromancer Graveyard Ritual Mandala!
      ctx.save();
      ctx.translate(900, 750);
      const mistG = ctx.createRadialGradient(0, 0, 20, 0, 0, 460);
      mistG.addColorStop(0, 'rgba(0, 230, 118, 0.22)');
      mistG.addColorStop(0.6, 'rgba(105, 240, 174, 0.1)');
      mistG.addColorStop(1, 'rgba(18, 30, 28, 0)');
      ctx.fillStyle = mistG;
      ctx.beginPath();
      ctx.arc(0, 0, 460, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 230, 118, 0.52)';
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 420, time * 0.16, time * 0.16 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 64, 251, 0.38)';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 220, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - time * 0.12;
        ctx.strokeStyle = 'rgba(0, 230, 118, 0.34)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
        ctx.lineTo(Math.cos(a) * 420, Math.sin(a) * 420);
        ctx.stroke();
      }
      ctx.restore();
    } else if (zone.id === 'shrine_fox') {
      // Dreamy Japanese Spirit-Blossom Nine-Tail Moon Reflection + Floating Water Lanterns!
      ctx.save();
      ctx.translate(850, 800);
      // Giant luminous pastel sakura-moon reflected in the shrine mirror courtyard!
      const moonG = ctx.createRadialGradient(0, -100, 15, 0, -100, 260);
      moonG.addColorStop(0, 'rgba(255, 224, 240, 0.35)');
      moonG.addColorStop(0.55, 'rgba(244, 143, 177, 0.22)');
      moonG.addColorStop(1, 'rgba(128, 216, 255, 0)');
      ctx.fillStyle = moonG;
      ctx.beginPath();
      ctx.arc(0, -100, 260, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 128, 171, 0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 505, -time * 0.14, -time * 0.14 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.5)';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 250, 0, Math.PI * 2);
      ctx.stroke();
      // 9 luminous Kitsune Tail petals radiating in mandala + 8 floating glowing Japanese water lanterns!
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + time * 0.08;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 128, 171, 0.48)' : 'rgba(128, 216, 255, 0.44)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 55, Math.sin(a) * 55);
        ctx.lineTo(Math.cos(a) * 245, Math.sin(a) * 245);
        ctx.stroke();
      }
      for (let l = 0; l < 8; l++) {
        const la = (l / 8) * Math.PI * 2 + time * 0.05;
        const lx = Math.cos(la) * 575;
        const ly = Math.sin(la) * 545 + Math.sin(time * 2.2 + l) * 6;
        ctx.fillStyle = 'rgba(255, 224, 130, 0.35)';
        ctx.beginPath();
        ctx.arc(lx, ly, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3e0';
        ctx.fillRect(lx - 6, ly - 7, 12, 14);
        ctx.fillStyle = '#ff80ab';
        ctx.fillRect(lx - 4, ly - 4, 8, 8);
      }
      ctx.restore();
    } else if (zone.id === 'pyramid_pharaoh') {
      ctx.save();
      ctx.translate(900, 850);
      ctx.strokeStyle = 'rgba(255, 234, 0, 0.52)';
      ctx.lineWidth = 5;
      ctx.setLineDash([20, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 540, time * 0.12, time * 0.12 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 270, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
        ctx.lineTo(Math.cos(a) * 265, Math.sin(a) * 265);
        ctx.stroke();
      }
      ctx.restore();
    } else if (zone.id === 'dragon_sanctum' || zone.id === 'dragon_throne') {
      ctx.save();
      ctx.translate(1000, zone.id === 'dragon_throne' ? 840 : 800);
      ctx.strokeStyle = 'rgba(255, 109, 0, 0.56)';
      ctx.lineWidth = 5;
      ctx.setLineDash([20, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 610, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(64, 196, 255, 0.56)';
      ctx.beginPath();
      ctx.arc(0, 0, 610, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.48)';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 310, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.05;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 87, 34, 0.45)' : 'rgba(64, 196, 255, 0.45)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 75, Math.sin(a) * 75);
        ctx.lineTo(Math.cos(a) * 305, Math.sin(a) * 305);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. True 2.5D Carved Stone Walls (Top Cap + 3D Front Brick Face + Ground Shadow!)
    const earthGateClosed = zone.id === 'temple_earth' && !earthPuzzleSolved;
    const allWalls: Array<{ x: number; y: number; w: number; h: number; isGate: boolean }> =
      earthGateClosed
        ? [
            ...zone.walls.map((w) => ({ ...w, isGate: false })),
            {
              x: EARTH_GATE_X,
              y: EARTH_GATE_GAP_Y1,
              w: 64,
              h: EARTH_GATE_GAP_Y2 - EARTH_GATE_GAP_Y1,
              isGate: true,
            },
          ]
        : zone.walls.map((w) => ({ ...w, isGate: false }));

    for (const w of allWalls) {
      ctx.save();
      // Floor shadow beneath 2.5D wall
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(w.x + 4, w.y + w.h, w.w, 12);

      const faceH = Math.min(28, w.h * 0.35);
      const topH = w.h - faceH;

      // Wall top cap
      ctx.fillStyle = w.isGate ? '#6b4322' : zone.theme === 'nest' ? '#4a5a2c' : '#7c583a';
      ctx.fillRect(w.x, w.y, w.w, topH);
      // Top bevel rim
      ctx.fillStyle = w.isGate ? '#ffd54f' : zone.theme === 'nest' ? '#667c3b' : '#a87d56';
      ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 4);

      // 3D front stone brick facade
      ctx.fillStyle = w.isGate ? '#472a13' : zone.theme === 'nest' ? '#3d2c1e' : '#4f3522';
      ctx.fillRect(w.x, w.y + topH, w.w, faceH);
      ctx.fillStyle = '#2d1c11';
      for (let bx = w.x + 16; bx < w.x + w.w - 6; bx += 24) {
        ctx.fillRect(bx, w.y + topH, 2, faceH);
      }

      ctx.strokeStyle = w.isGate ? '#ffd54f' : '#2a1a10';
      ctx.lineWidth = w.isGate ? 3 : 2;
      ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);

      if (w.isGate) {
        ctx.fillStyle = '#ffd54f';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SEALED', w.x + w.w / 2, w.y + w.h / 2 + 4);
      }
      ctx.restore();
    }
  }
}
