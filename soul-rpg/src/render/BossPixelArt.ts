/**
 * Bespoke Animated 32-Bit Pixel-Art Boss & Dragon Sprite Renderer.
 * Every Hidden / Representative Boss & Dragon gets its own unmistakable,
 * multi-layered 32-bit pixel-art silhouette with live wing-flapping,
 * swaying tails, glowing elemental runes, and hit-flash silhouettes!
 */

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draws either the Fire Drake (紅蓮火龍) or Thunder Drake (蒼雷古龍) with animated flapping wings & claws! */
export function drawPixelDragonSprite(
  ctx: CanvasRenderingContext2D,
  variant: 'fire' | 'thunder' | 'king',
  time: number,
  scale = 1,
  hitFlash = 0,
  enraged = false
): void {
  const isKing = variant === 'king';
  const isFire = variant === 'fire';
  const flap = Math.sin(time * (enraged ? 13 : 8)) * (isKing ? 18 : 13);
  const tailSway = Math.sin(time * 6) * 8;

  const dark = hitFlash > 0 ? '#ffffff' : isKing ? '#1a111e' : isFire ? '#6a1216' : '#0f2752';
  const mid = hitFlash > 0 ? '#ffffff' : isKing ? '#3c1828' : isFire ? '#c62828' : '#1565c0';
  const hi = hitFlash > 0 ? '#ffffff' : isKing ? '#8e2438' : isFire ? '#ff5722' : '#42a5f5';
  const belly = hitFlash > 0 ? '#ffffff' : isKing ? '#ffab00' : isFire ? '#ffca28' : '#80d8ff';
  const membrane = hitFlash > 0 ? '#ffffff' : isKing ? '#7f1224' : isFire ? '#e64a19' : '#0288d1';
  const glow = isKing ? '#ff5722' : isFire ? '#ffea00' : '#00e5ff';

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Spiked swaying dragon tail behind body
  px(ctx, 18, 12 + tailSway * 0.4, 24, 10, dark);
  px(ctx, 36, 8 + tailSway * 0.7, 22, 8, mid);
  px(ctx, 54, 4 + tailSway, 14, 6, hi);
  px(ctx, 64, 2 + tailSway, 8, 8, glow); // elemental tail tip

  // 2. Massive Animated Left & Right Dragon Wings!
  // Back/Right Wing
  ctx.fillStyle = membrane;
  ctx.beginPath();
  ctx.moveTo(6, -16);
  ctx.lineTo(54, -58 + flap);
  ctx.lineTo(74, -22 + flap * 0.7);
  ctx.lineTo(48, 2 + flap * 0.4);
  ctx.lineTo(14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Front/Left Wing (sweeping dynamically!)
  ctx.fillStyle = membrane;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(-62, -56 - flap * 0.9);
  ctx.lineTo(-78, -16 - flap * 0.6);
  ctx.lineTo(-48, 10 - flap * 0.3);
  ctx.lineTo(-14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Elemental lightning/magma wing veins
  ctx.strokeStyle = glow;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.lineTo(-56, -42 - flap * 0.75);
  ctx.moveTo(-12, -8);
  ctx.lineTo(-64, -18 - flap * 0.5);
  ctx.moveTo(10, -14);
  ctx.lineTo(48, -44 + flap * 0.8);
  ctx.stroke();

  // 3. Armored Dragon Torso & Molten/Electric Chest Core
  px(ctx, -26, -24, 52, 46, dark);
  px(ctx, -22, -20, 44, 38, mid);
  px(ctx, -18, -16, 36, 14, hi);
  // Ribbed dragon belly scales
  for (let i = 0; i < 4; i++) {
    px(ctx, -12, -4 + i * 7, 24, 5, belly);
  }
  if (isKing) {
    // Glowing cracked dragon heart core + broken royal golden spears from the King's purge!
    px(ctx, -8, -10, 16, 14, enraged ? '#ffea00' : '#ff3d00');
    px(ctx, -4, -6, 8, 6, '#ffffff');
    // Royal spears lodged in shoulder (environmental storytelling!)
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -22);
    ctx.lineTo(34, -44);
    ctx.moveTo(-18, -20);
    ctx.lineTo(-34, -40);
    ctx.stroke();
  }

  // 4. Muscular Forelegs & Razor Dragon Claws
  px(ctx, -32, 10, 14, 24, dark);
  px(ctx, -30, 12, 10, 18, mid);
  px(ctx, -36, 30, 6, 8, '#fff8e1');
  px(ctx, -28, 32, 6, 8, '#fff8e1');

  px(ctx, 16, 10, 14, 24, dark);
  px(ctx, 18, 12, 10, 18, mid);
  px(ctx, 14, 32, 6, 8, '#fff8e1');
  px(ctx, 22, 30, 6, 8, '#fff8e1');

  // 5. Horned Dragon Neck & Snarling Head
  px(ctx, -16, -42, 26, 22, dark);
  px(ctx, -12, -40, 20, 18, mid);
  // Snout facing left-forward
  px(ctx, -34, -48, 38, 22, dark);
  px(ctx, -30, -45, 32, 15, mid);
  px(ctx, -28, -44, 24, 6, hi);
  // Glowing dragon nostrils & fangs
  px(ctx, -34, -32, 22, 6, '#26080a');
  px(ctx, -32, -32, 4, 6, '#ffffff');
  px(ctx, -22, -32, 4, 6, '#ffffff');
  px(ctx, -30, -30, 14, 3, glow);
  // Fierce glowing eyes
  px(ctx, -18, -42, 8, 5, glow);
  px(ctx, -16, -41, 4, 3, '#ffffff');

  // Curved Dragon Horns (and Dragon King's Shattered Golden Crown!)
  px(ctx, -6, -62, 7, 18, '#d7ccc8');
  px(ctx, 4, -66, 8, 22, '#fff8e1');
  px(ctx, 12, -58, 7, 14, '#d7ccc8');
  if (isKing) {
    // Cracked Golden Crown of the Dragon King!
    px(ctx, -16, -54, 28, 6, '#ffd54f');
    px(ctx, -16, -64, 5, 10, '#ffea00');
    px(ctx, -4, -68, 6, 14, '#ffea00');
    px(ctx, 8, -62, 5, 8, '#ffd54f');
  }

  ctx.restore();
}

/** Draws Stormhawk Griffin Boss (風暴古堡・雷羽獅鷲王) */
export function drawStormGriffinBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const flap = Math.sin(time * (enraged ? 15 : 9)) * 16;
  const dark = hitFlash > 0 ? '#ffffff' : '#1f2d3d';
  const slate = hitFlash > 0 ? '#ffffff' : '#455a64';
  const gold = hitFlash > 0 ? '#ffffff' : '#ffb300';
  const feather = hitFlash > 0 ? '#ffffff' : '#cfd8dc';

  ctx.save();
  // Thunder Wings
  ctx.fillStyle = slate;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-76, -52 - flap);
  ctx.lineTo(-64, 2 - flap * 0.6);
  ctx.lineTo(-14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffea00';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = slate;
  ctx.beginPath();
  ctx.moveTo(10, -14);
  ctx.lineTo(76, -52 + flap);
  ctx.lineTo(64, 2 + flap * 0.6);
  ctx.lineTo(14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lion Body & Bronze Armor
  px(ctx, -26, -16, 52, 40, dark);
  px(ctx, -22, -12, 44, 32, '#8d6e63');
  px(ctx, -20, -14, 40, 18, gold); // armored breastplate
  px(ctx, -12, -10, 24, 10, '#ffea00');
  // Eagle Head & Crest
  px(ctx, -18, -46, 36, 32, dark);
  px(ctx, -14, -42, 28, 26, feather);
  px(ctx, -30, -34, 18, 12, '#ffd54f'); // hooked golden beak!
  px(ctx, -10, -36, 8, 5, '#00e5ff'); // lightning eyes!
  // Talons
  px(ctx, -22, 20, 12, 16, gold);
  px(ctx, 10, 20, 12, 16, gold);
  ctx.restore();
}

/** Draws Crimson Nine-Tail Moon Fox Boss (紅月神社・九尾幻月狐) */
export function drawMoonFoxBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const white = hitFlash > 0 ? '#ffffff' : '#f8f5ff';
  const red = hitFlash > 0 ? '#ffffff' : '#e91e63';
  const dark = hitFlash > 0 ? '#ffffff' : '#311b3f';

  ctx.save();
  // 9 Independently Swaying Glowing Fox Tails!
  for (let i = 0; i < 9; i++) {
    const baseAng = -Math.PI * 0.85 + (i / 8) * Math.PI * 1.1;
    const sway = Math.sin(time * (enraged ? 9 : 5) + i * 0.7) * 0.16;
    const a = baseAng + sway;
    const len = 62 + (i % 2) * 14;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.ellipse(len * 0.52, 0, len * 0.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.ellipse(len * 0.86, 0, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sleek Mystic Fox Body & Shrine Collar
  px(ctx, -22, -16, 44, 42, dark);
  px(ctx, -18, -12, 36, 34, white);
  px(ctx, -16, -12, 32, 8, red); // shrine ribbon
  px(ctx, -5, -8, 10, 10, '#ffd54f'); // golden shrine bell
  // Fox Head & Tall Pointed Ears
  px(ctx, -18, -44, 36, 30, dark);
  px(ctx, -14, -40, 28, 24, white);
  px(ctx, -18, -62, 10, 20, white);
  px(ctx, -15, -58, 5, 14, red);
  px(ctx, 8, -62, 10, 20, white);
  px(ctx, 10, -58, 5, 14, red);
  // Crimson shrine eye markings & glowing fox eyes
  px(ctx, -12, -32, 9, 5, red);
  px(ctx, 3, -32, 9, 5, red);
  px(ctx, -9, -31, 4, 3, '#00e5ff');
  px(ctx, 5, -31, 4, 3, '#00e5ff');
  // Floating Foxfire Orbs
  for (let o = 0; o < 3; o++) {
    const oa = time * 3 + (o * Math.PI * 2) / 3;
    ctx.fillStyle = o % 2 === 0 ? '#00e5ff' : '#ff4081';
    ctx.beginPath();
    ctx.arc(Math.cos(oa) * 56, -16 + Math.sin(oa) * 24, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws Eternal Sun Pharaoh Boss (黃金金字塔・烈日法老王) */
export function drawSunPharaohBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const gold = hitFlash > 0 ? '#ffffff' : '#ffb300';
  const hiGold = hitFlash > 0 ? '#ffffff' : '#ffea00';
  const lapis = hitFlash > 0 ? '#ffffff' : '#1565c0';
  const dark = hitFlash > 0 ? '#ffffff' : '#26180a';

  ctx.save();
  // Floating Rotating Solar Halo Disk Behind Head!
  ctx.strokeStyle = enraged ? '#ff5722' : '#ffea00';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -48, 34, 0, Math.PI * 2);
  ctx.stroke();
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2 + time * 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 34, -48 + Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * 46, -48 + Math.sin(a) * 46);
    ctx.stroke();
  }

  // Towering Golden Pharaoh Torso & Royal Skirt
  px(ctx, -28, -22, 56, 62, dark);
  px(ctx, -24, -18, 48, 54, gold);
  px(ctx, -18, -14, 36, 14, lapis);
  px(ctx, -10, -2, 20, 34, '#fff8e1');
  px(ctx, -6, 2, 12, 26, lapis);
  // Nemes Striped Headdress & Golden Death Mask
  px(ctx, -26, -54, 52, 34, lapis);
  for (let s = 0; s < 4; s++) {
    px(ctx, -24, -50 + s * 8, 48, 4, hiGold);
  }
  px(ctx, -14, -48, 28, 26, gold);
  px(ctx, -10, -40, 7, 5, '#00e5ff');
  px(ctx, 3, -40, 7, 5, '#00e5ff');
  // Radiant Solar Crook-Staff
  px(ctx, 30, -64, 8, 96, gold);
  ctx.fillStyle = hiGold;
  ctx.beginPath();
  ctx.arc(34, -68, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draws Frostblade Knight Varg (霜刃騎士・瓦爾格) */
export function drawFrostKnightBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const steel = hitFlash > 0 ? '#ffffff' : '#263238';
  const frost = hitFlash > 0 ? '#ffffff' : '#40c4ff';
  const ice = hitFlash > 0 ? '#ffffff' : '#e1f5fe';

  ctx.save();
  // Flowing Frost Cape
  px(ctx, -30, -18, 60, 56, '#0d47a1');
  px(ctx, -24, -22, 48, 52, steel);
  px(ctx, -18, -16, 36, 38, '#37474f');
  px(ctx, -14, -10, 28, 10, frost); // frost breastplate sigil
  // Horned Frost Greathelm
  px(ctx, -18, -50, 36, 30, steel);
  px(ctx, -14, -46, 28, 22, '#546e7a');
  px(ctx, -26, -62, 8, 18, ice);
  px(ctx, 18, -62, 8, 18, ice);
  px(ctx, -10, -36, 20, 5, enraged ? '#ff5252' : '#00e5ff'); // glowing visor slit!
  // Giant Crystalline Frost Claymore!
  ctx.save();
  ctx.translate(-34, -6);
  ctx.rotate(Math.sin(time * 4) * 0.12 - 0.25);
  px(ctx, -6, -68, 12, 74, frost);
  px(ctx, -3, -64, 6, 64, ice);
  px(ctx, -16, 4, 32, 7, '#cfd8dc');
  px(ctx, -4, 11, 8, 16, steel);
  ctx.restore();
  ctx.restore();
}

/** Draws Black-Iron Crypt Warden (黑刃守墓王・冥鐵巨像) */
export function drawCryptWardenBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const iron = hitFlash > 0 ? '#ffffff' : '#1b1626';
  const trim = hitFlash > 0 ? '#ffffff' : '#5e4b73';
  const soul = enraged ? '#ff4081' : '#ce93d8';

  ctx.save();
  // Hulking Black-Iron Tomb Armor & Violet Ribcage Flame
  px(ctx, -34, -26, 68, 66, iron);
  px(ctx, -28, -20, 56, 54, trim);
  px(ctx, -18, -12, 36, 32, '#0c0814');
  // Glowing Spectral Ribcage
  for (let r = 0; r < 3; r++) {
    px(ctx, -14, -8 + r * 9, 28, 4, soul);
  }
  // Skeletal Crowned Helm
  px(ctx, -18, -56, 36, 32, iron);
  px(ctx, -14, -52, 28, 24, '#392e4a');
  px(ctx, -10, -42, 7, 6, soul);
  px(ctx, 3, -42, 7, 6, soul);
  // Jagged Executioner Death-Cleaver
  ctx.save();
  ctx.translate(38, -8);
  ctx.rotate(Math.sin(time * 3.5) * 0.1 + 0.18);
  px(ctx, -5, -72, 16, 78, '#261e36');
  px(ctx, 6, -68, 6, 68, soul);
  px(ctx, -12, 4, 24, 6, '#ffd54f');
  ctx.restore();
  ctx.restore();
}

/** Draws Blood Lord Moghr (鮮血君王・莫格爾) */
export function drawBloodLordBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  hitFlash = 0,
  enraged = false
): void {
  const crimson = hitFlash > 0 ? '#ffffff' : '#7f0019';
  const gold = hitFlash > 0 ? '#ffffff' : '#ffd54f';
  const dark = hitFlash > 0 ? '#ffffff' : '#1c0a12';

  ctx.save();
  // Flowing Crimson Royal Velvet Robes & Golden Shoulder Mantle
  px(ctx, -32, -24, 64, 68, dark);
  px(ctx, -28, -20, 56, 60, crimson);
  px(ctx, -24, -20, 48, 14, gold);
  px(ctx, -10, -6, 20, 46, '#b71c1c');
  // Horned Omen-Monarch Head & Golden Crown
  px(ctx, -18, -52, 36, 30, dark);
  px(ctx, -28, -68, 9, 22, '#e0d6c2'); // omen horns!
  px(ctx, 19, -68, 9, 22, '#e0d6c2');
  px(ctx, -14, -58, 28, 7, gold);
  px(ctx, -10, -40, 7, 5, '#ff1744');
  px(ctx, 3, -40, 7, 5, '#ff1744');
  // Towering Crimson Sacred Blood Trident!
  ctx.save();
  ctx.translate(38, -10);
  ctx.rotate(Math.sin(time * 4) * 0.08);
  px(ctx, -3, -64, 6, 98, gold);
  px(ctx, -14, -84, 5, 24, '#ff1744');
  px(ctx, -2, -92, 5, 32, enraged ? '#ffea00' : '#ff1744');
  px(ctx, 10, -84, 5, 24, '#ff1744');
  px(ctx, -16, -64, 32, 6, gold);
  ctx.restore();
  ctx.restore();
}
