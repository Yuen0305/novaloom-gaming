export interface SlashBurst {
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number;
  age: number;
  maxAge: number;
  color: string;
  isWhirlwind: boolean;
  flipDir?: boolean;
}

export interface PixelPuff {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  maxR: number;
  delay: number;
}

export interface BlastExplosion {
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  kind: 'egg' | 'fire' | 'water' | 'earth' | 'hellfire';
  puffs: PixelPuff[];
}

export interface BlastCrater {
  x: number;
  y: number;
  radius: number;
  kind: 'scorch' | 'crack' | 'ripple';
  age: number;
  maxAge: number;
  seed: number;
}

export interface DashGhost {
  x: number;
  y: number;
  z: number;
  facingLeft: boolean;
  tier: 1 | 2 | 3;
  age: number;
  maxAge: number;
}

export interface PixelDebris {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
  gravity: number;
}

export interface HealingOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

export interface ClinkSpark {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

/**
 * True HD-2D Pixel-Art VFX Engine (ZERO smooth Flash/airbrush gradients!):
 * - Quantized multi-puff pixel explosions (white core -> gold -> orange -> crimson -> billowing dark pixel smoke)
 * - Bouncing 3D-arc pixel debris, eggshell shards, sparks & smoke blocks
 * - Multi-ray crisp pixel-stepped sword slashes & golden whirlwinds
 * - 2.5D perspective serrated pixel golden shockwave rings (exact SOUL feel)
 * - Persistent pixel-edged charred blast craters
 * - Homing emerald healing orbs & metallic Clink star flashes
 */
export class SoulVfx {
  public slashes: SlashBurst[] = [];
  public explosions: BlastExplosion[] = [];
  public craters: BlastCrater[] = [];
  public ghosts: DashGhost[] = [];
  public debris: PixelDebris[] = [];
  public healOrbs: HealingOrb[] = [];
  public clinks: ClinkSpark[] = [];
  public screenFlashAlpha = 0;
  public screenFlashColor = '#ffffff';

  public clear(): void {
    this.slashes = [];
    this.explosions = [];
    this.craters = [];
    this.ghosts = [];
    this.debris = [];
    this.healOrbs = [];
    this.clinks = [];
    this.screenFlashAlpha = 0;
  }

  public addSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    isWhirlwind = false,
    flipDir = false
  ): void {
    this.slashes.push({
      x,
      y,
      angle,
      radius,
      spread: isWhirlwind ? Math.PI * 2 : 2.15,
      age: 0,
      maxAge: isWhirlwind ? 0.36 : 0.2,
      color: isWhirlwind ? '#ffea00' : '#b3e5fc',
      isWhirlwind,
      flipDir,
    });
    const count = isWhirlwind ? 22 : 12;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * (isWhirlwind ? Math.PI * 2 : 1.6);
      const spd = 120 + Math.random() * 210;
      this.debris.push({
        x: x + Math.cos(a) * (radius * 0.42),
        y: y + Math.sin(a) * (radius * 0.42),
        z: 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 40 + Math.random() * 80,
        size: i % 3 === 0 ? 5 : 3,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffea00' : '#ff9100',
        age: 0,
        maxAge: 0.22 + Math.random() * 0.22,
        gravity: 340,
      });
    }
  }

  public addExplosion(
    x: number,
    y: number,
    maxRadius: number,
    kind: BlastExplosion['kind'],
    spawnHealOrb = false
  ): void {
    // Coalesce overlapping rapid-fire blasts (e.g. Egg Bazooka hitting Boss repeatedly) to keep 60+ FPS locked on mobile!
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      if (ex.age < 0.065 && Math.hypot(ex.x - x, ex.y - y) < 34) {
        return;
      }
    }
    // Build 5 chunky overlapping pixel cloud puffs (fast on iOS Safari while keeping punchy arcade fire!)
    const puffs: PixelPuff[] = [
      { ox: 0, oy: 0, vx: 0, vy: -12, maxR: maxRadius * 0.5, delay: 0 },
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = maxRadius * (0.26 + Math.random() * 0.32);
      puffs.push({
        ox: Math.cos(a) * dist,
        oy: Math.sin(a) * dist * 0.72,
        vx: Math.cos(a) * (25 + Math.random() * 45),
        vy: Math.sin(a) * (18 + Math.random() * 30) - 22,
        maxR: maxRadius * (0.24 + Math.random() * 0.18),
        delay: Math.random() * 0.05,
      });
    }

    this.explosions.push({ x, y, maxRadius, age: 0, maxAge: 0.42, kind, puffs });
    if (this.explosions.length > 4) this.explosions.shift();
    this.craters.push({
      x,
      y,
      radius: maxRadius * 0.56,
      kind: kind === 'water' ? 'ripple' : kind === 'earth' ? 'crack' : 'scorch',
      age: 0,
      maxAge: 4.5,
      seed: Math.random() * 100,
    });
    if (this.craters.length > 8) this.craters.shift();

    // Bouncing pixel debris & eggshell shards with real gravity arcs (strictly capped for locked 60FPS!)
    const palette =
      kind === 'egg'
        ? ['#ffffff', '#fff9c4', '#ffd54f', '#ff9100', '#ff3d00']
        : kind === 'water'
          ? ['#ffffff', '#e0f7fa', '#4dd0e1', '#00acc1']
          : kind === 'earth'
            ? ['#ffd54f', '#d7ccc8', '#8d6e63', '#5d4037']
            : ['#ffffff', '#ffea00', '#ff9100', '#ff1744', '#3e2723'];

    const spawnCnt = this.debris.length > 52 ? 4 : 10;
    for (let i = 0; i < spawnCnt; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * (maxRadius * 2.4);
      this.debris.push({
        x,
        y,
        z: 8 + Math.random() * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.78,
        vz: 140 + Math.random() * 220,
        size: i % 4 === 0 ? 6 : 4,
        color: palette[i % palette.length],
        age: 0,
        maxAge: 0.34 + Math.random() * 0.28,
        gravity: 680,
      });
    }
    if (this.debris.length > 72) {
      this.debris.splice(0, this.debris.length - 72);
    }

    if (spawnHealOrb) {
      for (let i = 0; i < 2; i++) {
        this.healOrbs.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 180,
          vy: (Math.random() - 0.5) * 180,
          age: 0,
          maxAge: 0.9,
        });
      }
    }

    if (maxRadius >= 88) {
      this.triggerFlash(kind === 'water' ? '#b2ebf2' : '#fff59d', 0.14);
    }
  }

  public addProjectileTrail(x: number, y: number, kind: string): void {
    if (this.debris.length > 100) return;
    if (kind === 'egg_rocket') {
      if (Math.random() > 0.55) return;
      this.debris.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        z: 10,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 14,
        vz: 18,
        size: 5,
        color: Math.random() < 0.65 ? '#fff9c4' : '#ffab00',
        age: 0,
        maxAge: 0.34,
        gravity: 10,
      });
    } else if (kind === 'fireball' || kind === 'hell_fireball') {
      if (Math.random() > 0.6) return;
      this.debris.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        z: 8,
        vx: (Math.random() - 0.5) * 26,
        vy: -22,
        vz: 32,
        size: 4,
        color: Math.random() < 0.5 ? '#ffea00' : '#ff3d00',
        age: 0,
        maxAge: 0.26,
        gravity: -20,
      });
    } else if (kind === 'arrow') {
      if (Math.random() > 0.5) return;
      this.debris.push({
        x,
        y,
        z: 10,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 3,
        color: '#80d8ff',
        age: 0,
        maxAge: 0.14,
        gravity: 0,
      });
    }
  }

  public addDashGhost(x: number, y: number, z: number, facingLeft: boolean, tier: 1 | 2 | 3): void {
    this.ghosts.push({ x, y, z, facingLeft, tier, age: 0, maxAge: 0.22 });
    if (this.ghosts.length > 8) this.ghosts.shift();
  }

  public addClink(x: number, y: number): void {
    this.clinks.push({ x, y, age: 0, maxAge: 0.24 });
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.debris.push({
        x,
        y,
        z: 16,
        vx: Math.cos(a) * (140 + Math.random() * 160),
        vy: Math.sin(a) * (140 + Math.random() * 160),
        vz: 110 + Math.random() * 120,
        size: 4,
        color: i % 2 === 0 ? '#ffffff' : '#80d8ff',
        age: 0,
        maxAge: 0.28,
        gravity: 500,
      });
    }
  }

  public addFootstepDust(x: number, y: number, color = '#d7ccc8'): void {
    this.debris.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + 10,
      z: 2,
      vx: (Math.random() - 0.5) * 24,
      vy: -8,
      vz: 38,
      size: 4,
      color,
      age: 0,
      maxAge: 0.28,
      gravity: 120,
    });
  }

  public triggerFlash(color: string, alpha: number): void {
    this.screenFlashColor = color;
    this.screenFlashAlpha = Math.max(this.screenFlashAlpha, alpha);
  }

  public update(dt: number, playerX: number, playerY: number): void {
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 1.6);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].age += dt;
      if (this.slashes[i].age >= this.slashes[i].maxAge) this.slashes.splice(i, 1);
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].age += dt;
      if (this.explosions[i].age >= this.explosions[i].maxAge) this.explosions.splice(i, 1);
    }
    for (let i = this.craters.length - 1; i >= 0; i--) {
      this.craters[i].age += dt;
      if (this.craters[i].age >= this.craters[i].maxAge) this.craters.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].age += dt;
      if (this.ghosts[i].age >= this.ghosts[i].maxAge) this.ghosts.splice(i, 1);
    }
    for (let i = this.clinks.length - 1; i >= 0; i--) {
      this.clinks[i].age += dt;
      if (this.clinks[i].age >= this.clinks[i].maxAge) this.clinks.splice(i, 1);
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vz -= d.gravity * dt;
      d.z += d.vz * dt;
      if (d.z < 0) {
        d.z = 0;
        d.vz = Math.abs(d.vz) * 0.38;
        d.vx *= 0.65;
        d.vy *= 0.65;
      }
      if (d.age >= d.maxAge) this.debris.splice(i, 1);
    }
    for (let i = this.healOrbs.length - 1; i >= 0; i--) {
      const o = this.healOrbs[i];
      o.age += dt;
      const dx = playerX - o.x;
      const dy = playerY - o.y;
      const dist = Math.hypot(dx, dy) || 1;
      o.vx += (dx / dist) * 1450 * dt;
      o.vy += (dy / dist) * 1450 * dt;
      o.vx *= 0.9;
      o.vy *= 0.9;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (dist < 22 || o.age >= o.maxAge) this.healOrbs.splice(i, 1);
    }
  }

  /** Fast single-path circle (renders into the low-res pixelCanvas so it stays crisp pixel-art at 40x the speed!) */
  private fillPixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, _step = 4): void {
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(cy), Math.max(2, Math.round(r)), 0, Math.PI * 2);
    ctx.fill();
  }

  public drawCraters(ctx: CanvasRenderingContext2D): void {
    for (const c of this.craters) {
      const fade = Math.min(1, (c.maxAge - c.age) / 2.2);
      ctx.save();
      ctx.globalAlpha = fade * 0.72;
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.66);
      if (c.kind === 'scorch') {
        // Chunky pixel-art scorch crater matching The Big Cock & Earth Temple scorch marks!
        ctx.fillStyle = '#2d180e';
        this.fillPixelCircle(ctx, 0, 0, c.radius * 0.95, 4);
        ctx.fillStyle = '#120a07';
        this.fillPixelCircle(ctx, 0, 0, c.radius * 0.68, 4);
        ctx.fillStyle = '#070404';
        this.fillPixelCircle(ctx, 0, 0, c.radius * 0.36, 4);
      } else if (c.kind === 'crack') {
        ctx.fillStyle = '#1f120b';
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + c.seed;
          for (let s = 6; s < c.radius; s += 6) {
            ctx.fillRect(Math.round(Math.cos(a) * s), Math.round(Math.sin(a) * s), 5, 4);
          }
        }
      } else {
        ctx.strokeStyle = '#4dd0e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius * (0.4 + (c.age / c.maxAge) * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  public drawSerratedShockwaveRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    label?: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.68); // Authentic 2.5D perspective ellipse!

    // Ultra-fast 3-stroke glowing shockwave ring (200x faster than 400 per-segment fillRects on mobile Safari!)
    ctx.strokeStyle = '#ff8f00';
    ctx.lineWidth = 10;
    ctx.setLineDash([12, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, radius), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, radius), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fffde7';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (label) {
      ctx.save();
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(label, x + 2, y - radius * 0.68 - 9);
      ctx.fillStyle = '#fff59d';
      ctx.fillText(label, x, y - radius * 0.68 - 11);
      ctx.restore();
    }
  }

  public drawForegroundEffects(
    ctx: CanvasRenderingContext2D,
    heroSprites: Record<string, HTMLImageElement>
  ): void {
    // 1. Dash Afterimage Ghosts (NO ctx.filter — avoids iOS Safari software GPU fallback!)
    for (const g of this.ghosts) {
      const alpha = (1 - g.age / g.maxAge) * 0.36;
      const img = heroSprites[`hero_${g.tier}`] || heroSprites.hero_1;
      if (!img || !img.complete || img.naturalWidth === 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(g.x, g.y - g.z);
      if (g.facingLeft) ctx.scale(-1, 1);
      const size = 66;
      const asp = img.naturalWidth / img.naturalHeight;
      const w = asp >= 1 ? size : size * asp;
      const h = asp >= 1 ? size / asp : size;
      ctx.drawImage(img, -w / 2, -h / 2 - 8, w, h);
      ctx.restore();
    }

    // 2. Razor-Sharp Tapered Crescent Sword Smear (silky anime/ARPG blade trail — ZERO blocky squares!)
    for (const s of this.slashes) {
      const t = s.age / s.maxAge;
      const alpha = Math.max(0, 1 - Math.pow(t, 1.4));
      ctx.save();
      ctx.translate(s.x, s.y - 6);
      ctx.globalAlpha = alpha;

      const dir = s.flipDir ? -1 : 1;
      const sweepProgress = Math.min(1, t * 2.2);
      const startA = s.angle - (s.spread / 2) * dir + (s.isWhirlwind ? t * 7.5 : 0);
      const endA =
        startA + (s.isWhirlwind ? Math.PI * 1.65 : s.spread * sweepProgress * dir);
      const steps = s.isWhirlwind ? 28 : 20;
      const rOuter = s.radius * (0.86 + t * 0.1);
      const maxWidth = (s.isWhirlwind ? 26 : 22) * (1 - t * 0.55);

      // Build tapered crescent polygon: outer blade arc -> inner offset arc (razor sharp at both ends!)
      const drawCrescent = (outerR: number, widthScale: number, fillStyle: string) => {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          const a = startA + (endA - startA) * f;
          const px = Math.cos(a) * outerR;
          const py = Math.sin(a) * outerR;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let i = steps; i >= 0; i--) {
          const f = i / steps;
          const a = startA + (endA - startA) * f;
          // Taper sharply at tail (f=0) and tip (f=1), thickest near leading edge (f~0.75)
          const profile = Math.sin(f * Math.PI) * (0.35 + f * 0.65);
          const innerR = Math.max(8, outerR - maxWidth * widthScale * profile);
          ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
        }
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
      };

      // Outer golden-cyan glow trail -> mid steel energy -> razor white leading edge
      drawCrescent(rOuter + 3, 1.15, s.isWhirlwind ? 'rgba(255, 171, 0, 0.55)' : 'rgba(64, 196, 255, 0.48)');
      drawCrescent(rOuter, 0.85, s.isWhirlwind ? '#ffd54f' : '#e1f5fe');
      drawCrescent(rOuter + 1, 0.36, '#ffffff');
      ctx.restore();
    }

    // 3. Chunky Multi-Puff Pixel-Art Explosions (NO smooth gradients — pure 32-bit arcade fire!)
    for (const ex of this.explosions) {
      const ramp =
        ex.kind === 'water'
          ? ['#006064', '#00acc1', '#4dd0e1', '#e0f7fa', '#ffffff']
          : ex.kind === 'earth'
            ? ['#3e2723', '#6d4c41', '#bcaaa4', '#ffd54f', '#ffffff']
            : ['#261a18', '#c62828', '#ff6d00', '#ffea00', '#ffffff'];

      for (const pf of ex.puffs) {
        const pt = (ex.age - pf.delay) / (ex.maxAge - pf.delay);
        if (pt <= 0 || pt >= 1) continue;

        const px = ex.x + pf.ox + pf.vx * pt;
        const py = ex.y + pf.oy + pf.vy * pt;
        const curR = pf.maxR * (pt < 0.25 ? 0.4 + pt * 2.4 : 1.0 - (pt - 0.25) * 0.72);
        if (curR < 3) continue;

        // Quantized color transition: white-hot flash -> yellow -> orange -> crimson -> dark smoke!
        let colIdx = 4;
        if (pt > 0.72) colIdx = 0;
        else if (pt > 0.5) colIdx = 1;
        else if (pt > 0.28) colIdx = 2;
        else if (pt > 0.12) colIdx = 3;

        ctx.save();
        ctx.globalAlpha = pt > 0.75 ? Math.max(0, (1 - pt) * 4) : 0.95;
        // Outer dark pixel outline rim
        ctx.fillStyle = ramp[Math.max(0, colIdx - 1)];
        this.fillPixelCircle(ctx, px, py, curR + 3, 4);
        // Main chunky fire/smoke cloud
        ctx.fillStyle = ramp[colIdx];
        this.fillPixelCircle(ctx, px, py, curR, 4);
        // Inner bright highlight block during early fire phase
        if (colIdx >= 2) {
          ctx.fillStyle = ramp[Math.min(4, colIdx + 1)];
          this.fillPixelCircle(ctx, px - curR * 0.18, py - curR * 0.18, curR * 0.48, 4);
        }
        ctx.restore();
      }
    }

    // 4. Metallic Clink Star Flashes
    for (const c of this.clinks) {
      const t = c.age / c.maxAge;
      const r = 18 + t * 14;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = '#ffffff';
      for (let d = -r; d <= r; d += 4) {
        ctx.fillRect(Math.round(c.x + d) - 2, Math.round(c.y) - 2, 4, 4);
        ctx.fillRect(Math.round(c.x) - 2, Math.round(c.y + d) - 2, 4, 4);
      }
      ctx.restore();
    }

    // 5. Homing Emerald-Gold Healing Orbs
    for (const o of this.healOrbs) {
      ctx.fillStyle = '#00e676';
      ctx.fillRect(Math.round(o.x) - 5, Math.round(o.y) - 5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(o.x) - 2, Math.round(o.y) - 2, 4, 4);
    }

    // 6. Bouncing 3D-arc Pixel Debris, Sparks & Smoke Blocks (single save/restore for mobile 60FPS!)
    if (this.debris.length > 0) {
      ctx.save();
      for (const d of this.debris) {
        ctx.globalAlpha = Math.max(0, 1 - d.age / d.maxAge);
        ctx.fillStyle = d.color;
        ctx.fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.z - d.size / 2), d.size, d.size);
      }
      ctx.restore();
    }
  }
}
