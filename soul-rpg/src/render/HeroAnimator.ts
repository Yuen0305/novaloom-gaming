import type { HeroClassId, Rarity } from '../shared/types';

interface SlicedHeroRig {
  w: number;
  h: number;
  head: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  leftLeg: HTMLCanvasElement;
  rightLeg: HTMLCanvasElement;
  headH: number;
  torsoY: number;
  torsoH: number;
  legY: number;
  legH: number;
}

export interface HeroAnimParams {
  img: HTMLImageElement;
  heroClass: HeroClassId;
  tier: 1 | 2 | 3;
  armorGrade?: Rarity;
  beltGrade?: Rarity;
  /** Thematic full-set palette override: Blood Cult = Crimson Red, Saintess = Pure White-Gold, Dragon = Classic Dragon! */
  setTheme?: 'blood_cult' | 'saintess' | 'dragon' | null;
  time: number;
  speed: number;
  vx: number;
  vy: number;
  z: number;
  facing: number;
  attackSwingTimer: number;
  swingDir: number;
  weaponRecoilTimer: number;
  isCharging: boolean;
  whirlwindTimer: number;
  downed?: boolean;
}

/**
 * Multi-Frame Segmented Pixel Character Animator:
 * Slices each crisp 32-bit class sprite into exact pixel bands (Head, Torso, Left Boot, Right Boot)
 * so boots stay firmly planted during idle breathing, alternate in a real 6-frame run stride when moving,
 * torso twists into sword/axe swings, capes flutter behind movement, and dodges perform a crisp airborne tuck!
 */
export class HeroAnimator {
  private rigs = new Map<string, SlicedHeroRig>();
  private gradedPartCache = new Map<string, HTMLCanvasElement>();

  /** Produces a crisp 32-bit pixel-art grade-finished torso or greaves piece (cached once per sprite+grade)! */
  private getGradedPart(
    cacheKey: string,
    src: HTMLCanvasElement,
    grade: Rarity | undefined,
    setTheme?: 'blood_cult' | 'saintess' | 'dragon' | null
  ): HTMLCanvasElement {
    if (!setTheme && (!grade || grade === 'common')) return src;
    const key = `${cacheKey}_${grade ?? 'common'}_${setTheme ?? 'none'}`;
    const hit = this.gradedPartCache.get(key);
    if (hit) return hit;

    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const tint =
      setTheme === 'blood_cult'
        ? 'rgba(213, 0, 32, 0.44)'
        : setTheme === 'saintess'
          ? 'rgba(255, 250, 224, 0.36)'
          : grade === 'legendary'
            ? 'rgba(255, 206, 68, 0.30)'
            : grade === 'epic'
              ? 'rgba(186, 104, 255, 0.24)'
              : grade === 'rare'
                ? 'rgba(64, 196, 255, 0.22)'
                : 'rgba(105, 240, 174, 0.16)';
    g.fillStyle = tint;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    this.gradedPartCache.set(key, c);
    return c;
  }

  private getOrSliceRig(img: HTMLImageElement): SlicedHeroRig | null {
    if (!img.complete || img.naturalWidth === 0) return null;
    const key = img.src;
    const cached = this.rigs.get(key);
    if (cached) return cached;

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const headH = Math.round(h * 0.47);
    const torsoY = Math.round(h * 0.45);
    const legY = Math.round(h * 0.77);
    const torsoH = Math.max(1, legY - torsoY + 3);
    const legH = Math.max(1, h - legY);
    const halfW = Math.round(w / 2);

    const cut = (sx: number, sy: number, sw: number, sh: number) => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, sw);
      c.height = Math.max(1, sh);
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      return c;
    };

    const rig: SlicedHeroRig = {
      w,
      h,
      head: cut(0, 0, w, headH),
      torso: cut(0, torsoY, w, torsoH),
      leftLeg: cut(0, legY, halfW, legH),
      rightLeg: cut(halfW, legY, w - halfW, legH),
      headH,
      torsoY,
      torsoH,
      legY,
      legH,
    };
    this.rigs.set(key, rig);
    return rig;
  }

  public drawAnimatedHero(ctx: CanvasRenderingContext2D, p: HeroAnimParams): void {
    const rig = this.getOrSliceRig(p.img);
    if (!rig) return;

    const facingLeft = Math.cos(p.facing) < -0.15;
    const targetH = p.tier <= 1 ? 62 : 66;
    const scale = targetH / rig.h;
    const dw = rig.w * scale;
    const dh = targetH;

    const isMoving = p.speed > 18 && p.z <= 2 && !p.downed;
    const isJumping = p.z > 6;
    const runPhase = p.time * 15.5;
    // Quantize run stride to crisp 6-frame pixel feel!
    const runStep = isMoving ? Math.round(Math.sin(runPhase) * 2) / 2 : 0;
    const runLiftL = isMoving ? Math.max(0, Math.sin(runPhase)) * 4.5 : 0;
    const runLiftR = isMoving ? Math.max(0, -Math.sin(runPhase)) * 4.5 : 0;
    const idleBreath = !isMoving && !isJumping ? Math.round(Math.sin(p.time * 3.8) * 1.4) : 0;
    const attackTwist =
      p.whirlwindTimer > 0
        ? Math.sin(p.time * 32) * 0.22
        : p.attackSwingTimer > 0
          ? p.swingDir * 0.16 * (p.attackSwingTimer / 0.24)
          : p.weaponRecoilTimer > 0
            ? -0.09 * (p.weaponRecoilTimer / 0.18)
            : 0;

    ctx.save();
    if (p.downed) {
      ctx.globalAlpha = 0.7;
      ctx.rotate(facingLeft ? -1.15 : 1.15);
    } else if (isJumping) {
      // Crisp airborne dodge-roll tuck tilt!
      const spin = Math.sin(p.time * 22) * 0.26;
      ctx.rotate(facingLeft ? -0.22 + spin : 0.22 + spin);
    }

    if (facingLeft) ctx.scale(-1, 1);

    const leftX = -dw / 2;
    const topY = -dh / 2 - 8;
    const armorGrade: Rarity =
      p.armorGrade ?? (p.tier >= 3 ? 'legendary' : p.tier === 2 ? 'rare' : 'common');
    const beltGrade: Rarity = p.beltGrade ?? 'common';

    // 1. Dynamic Flowing Cape / Cloak Flutter — Blood Cult = Crimson Red, Saintess = Pure White-Gold!
    if (armorGrade !== 'common' || p.tier >= 2 || p.heroClass === 'mage' || p.heroClass === 'priest' || p.setTheme) {
      const capePalette: Record<Rarity, { body: string; hi: string; trim: string; len: number }> = {
        common: { body: '#4e4844', hi: '#615a55', trim: '#8d6e63', len: 0.72 },
        uncommon: { body: '#1f5e3b', hi: '#2e7d32', trim: '#69f0ae', len: 0.75 },
        rare: { body: '#124682', hi: '#1e88e5', trim: '#80d8ff', len: 0.77 },
        epic: { body: '#4a148c', hi: '#7b1fa2', trim: '#ea80fc', len: 0.79 },
        legendary: { body: '#2a1d3d', hi: '#452b63', trim: '#ffd54f', len: 0.81 },
      };
      const pal =
        p.setTheme === 'blood_cult'
          ? { body: '#7f0000', hi: '#c62828', trim: '#ff1744', len: 0.82 }
          : p.setTheme === 'saintess'
            ? { body: '#f5f2e6', hi: '#ffffff', trim: '#ffd54f', len: 0.82 }
            : capePalette[armorGrade];
      const flutter = (isMoving ? 5.5 : 2.0) * Math.sin(p.time * (isMoving ? 14 : 4));
      const trail = isMoving ? 7 : 2.5;
      ctx.save();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.moveTo(-dw * 0.22, topY + dh * 0.47);
      ctx.lineTo(dw * 0.2, topY + dh * 0.47);
      ctx.lineTo(dw * 0.2 + trail, topY + dh * pal.len + flutter * 0.25);
      ctx.lineTo(-dw * 0.3 - trail, topY + dh * pal.len - flutter * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.hi;
      ctx.fillRect(-dw * 0.2 - trail * 0.3, topY + dh * 0.54, dw * 0.24, dh * 0.2);
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = armorGrade === 'legendary' ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(-dw * 0.29 - trail, topY + dh * pal.len - flutter * 0.3);
      ctx.lineTo(dw * 0.19 + trail, topY + dh * pal.len + flutter * 0.25);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Animated Alternating Left & Right Boots / Greaves (Visibly graded across D -> C -> B -> A -> S!)
    const legTopY = topY + rig.legY * scale;
    const legDrawH = rig.legH * scale;
    const halfDrawW = (rig.w / 2) * scale;
    const strideX = runStep * 3.6;
    const jumpTuck = isJumping ? -4.5 : 0;
    const leftLegImg = this.getGradedPart(`${p.img.src}_legL`, rig.leftLeg, beltGrade, p.setTheme);
    const rightLegImg = this.getGradedPart(`${p.img.src}_legR`, rig.rightLeg, beltGrade, p.setTheme);

    // Left boot
    ctx.drawImage(
      leftLegImg,
      leftX - strideX,
      legTopY - runLiftL + jumpTuck,
      halfDrawW,
      legDrawH
    );
    // Right boot
    ctx.drawImage(
      rightLegImg,
      leftX + halfDrawW + strideX,
      legTopY - runLiftR + jumpTuck,
      dw - halfDrawW,
      legDrawH
    );

    // 3. Torso / Armor (Visibly graded across D -> C -> B -> A -> S + breathes & twists into attacks!)
    const bodyBob = isMoving ? -Math.abs(runStep) * 2.2 : idleBreath * 0.9;
    const torsoImg = this.getGradedPart(`${p.img.src}_torso`, rig.torso, armorGrade, p.setTheme);
    ctx.save();
    ctx.translate(0, topY + rig.torsoY * scale + (rig.torsoH * scale) / 2 + bodyBob);
    ctx.rotate(attackTwist);
    ctx.drawImage(
      torsoImg,
      -dw / 2,
      -(rig.torsoH * scale) / 2,
      dw,
      rig.torsoH * scale
    );
    ctx.restore();

    // 4. Head (subtle secondary follow-through bounce + charge focus lean!)
    const headBob = isMoving ? -Math.abs(runStep) * 2.6 : idleBreath * 1.15;
    const chargeLean = p.isCharging ? 1.8 : 0;
    ctx.save();
    ctx.translate(chargeLean, topY + (rig.headH * scale) / 2 + headBob);
    ctx.rotate(attackTwist * 0.45);
    ctx.drawImage(rig.head, -dw / 2, -(rig.headH * scale) / 2, dw, rig.headH * scale);
    ctx.restore();

    ctx.restore();
  }
}
