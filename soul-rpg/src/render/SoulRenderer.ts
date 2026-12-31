import type { BossEntity, EnemyEntity, PropObject, Rarity } from '../shared/types';
import type { SoulEngine } from '../engine/SoulEngine';
import type { RemoteHeroRenderState } from '../net/SoulOnlineClient';
import {
  ASHWOOD_CAMP,
  ASHWOOD_COOP_RIFT,
  EARTH_GATE_GAP_Y1,
  EARTH_GATE_GAP_Y2,
  EARTH_GATE_X,
  getBossZoneLockReason,
  getGuidanceOfGraceTarget,
  getSideQuestGuidanceTarget,
} from '../shared/worldData';
import {
  getActiveStoryNodesForZone,
  getCurrentStoryStage,
  getObjectiveProgress,
  isCoopRaidUnlocked,
  STORY_TRIAL_LAYOUT,
} from '../shared/storyQuests';
import { getActiveGoldenSeedsForZone } from '../shared/eldenExpansion';
import { getMonumentsForZone } from '../shared/steamUpgrades';
import { getItemIconUrl, getMonsterGrade, GRADE_META, RARITY_TO_GRADE } from '../shared/items';
import { SoulVfx } from './SoulVfx';
import {
  getRegionMicroBiome,
  SoulTilemap,
  SUB_BIOME_MINIMAP_COLORS,
} from './SoulTilemap';
import { drawPixelProp } from './PixelProps';
import { HeroAnimator } from './HeroAnimator';
import {
  drawBloodLordBoss,
  drawCryptWardenBoss,
  drawFrostKnightBoss,
  drawMoonFoxBoss,
  drawPixelDragonSprite,
  drawStormGriffinBoss,
  drawSunPharaohBoss,
} from './BossPixelArt';

const RARITY_COLORS: Record<Rarity, string> = {
  common: '#e0e0e0',
  uncommon: '#69f0ae',
  rare: '#40c4ff',
  epic: '#ce93d8',
  legendary: '#ffd54f',
};

interface GroundDecal {
  x: number;
  y: number;
  radius: number;
  kind: 'scorch' | 'crack' | 'splash';
  age: number;
  maxAge: number;
}

export class SoulRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pixelCanvas: HTMLCanvasElement;
  private pixelCtx: CanvasRenderingContext2D;
  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;
  private sprites: Record<string, HTMLImageElement> = {};
  private maps: Record<string, HTMLImageElement> = {};
  private featheredCampCanvas: HTMLCanvasElement | null = null;
  private vignetteCanvas: HTMLCanvasElement | null = null;
  private glowSpriteCache = new Map<string, HTMLCanvasElement>();
  private openFaceCache = new Map<string, HTMLCanvasElement>();
  private tieredSpriteCache = new Map<string, HTMLCanvasElement>();
  private tilePatterns: Record<string, CanvasPattern | null> = {};
  private tilemap = new SoulTilemap();
  private heroAnimator = new HeroAnimator();
  private vfx = new SoulVfx();
  private lastZoneId = '';
  private camX = 0;
  private camY = 0;
  private footstepAccum = 0;
  private ghostAccum = 0;
  private lootBeamCache = new Map<string, HTMLCanvasElement>();
  private tagWidthCache = new Map<string, number>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = (canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d'))!;
    this.pixelCanvas = document.createElement('canvas');
    this.pixelCtx = (this.pixelCanvas.getContext('2d', { alpha: false }) || this.pixelCanvas.getContext('2d'))!;
    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 256;
    this.tintCanvas.height = 256;
    this.tintCtx = this.tintCanvas.getContext('2d')!;
    this.loadAssets();
    this.buildBiomePatterns();
  }

  private loadAssets(): void {
    const spriteManifest: Record<string, string> = {
      chicken_king: './sprites/boss-chicken.png',
      tree_king: './sprites/boss-treant.png',
      beetle_king: './sprites/boss-beetle.png',
      sea_serpent: './sprites/boss-serpent.png',
      cerberus: './sprites/boss-cerberus.png',
      dragon_king: './sprites/boss-dragon-king.png?v=3heads',
      dragon_fire: './sprites/dragon-fire.png?v=2',
      dragon_thunder: './sprites/dragon-thunder.png?v=2',
      storm_griffin: './sprites/boss-storm-griffin.png',
      frost_knight: './sprites/boss-frost-knight.png',
      crypt_warden: './sprites/boss-crypt-warden.png?v=flagship',
      moon_fox: './sprites/boss-moon-fox.png?v=ahri',
      sun_pharaoh: './sprites/boss-sun-pharaoh.png',
      blood_lord: './sprites/boss-blood-lord.png',
      necro_knight: './sprites/boss-necro-knight.png?v=1',
      mist_jackal: './sprites/enemy-mist-jackal.png?v=1',
      mist_scorpion: './sprites/enemy-mist-scorpion.png?v=1',
      mist_reaper: './sprites/enemy-mist-reaper.png?v=1',
      ash_mist_scorpion: './sprites/enemy-mist-scorpion.png?v=1',
      ash_mist_anubis: './sprites/enemy-mist-reaper.png?v=1',
      ash_necro_knight: './sprites/boss-necro-knight.png?v=1',
      ash_original_dragon: './sprites/ash-original-dragon.png?v=1head',
      ash_wolves: './sprites/ash-wolves.png?v=2',
      ash_bear: './sprites/ash-bear.png?v=2',
      ash_hawk: './sprites/ash-hawk.png?v=2',
      ash_knight: './sprites/ash-knight.png?v=2',
      ash_lion: './sprites/ash-lion.png?v=2',
      ash_jellyfish: './sprites/ash-jellyfish.png?v=2',
      ash_militia: './sprites/ash-militia.png?v=2',
      ash_storm_eagle: './sprites/ash-storm-eagle.png?v=2',
      ash_archer_maiden: './sprites/ash-archer-maiden.png?v=2',
      ash_fox_spirit: './sprites/ash-fox-spirit.png?v=2',
      ash_healer_maiden: './sprites/ash-healer-maiden.png?v=2',
      ash_sun_golem: './sprites/ash-sun-golem.png?v=2',
      ash_black_knife: './sprites/ash-black-knife.png?v=2',
      class_knight_t1: './sprites/class-knight-t1.png',
      class_mage_t1: './sprites/class-mage-t1.png',
      class_archer_t1: './sprites/class-archer-t1.png',
      class_berserker_t1: './sprites/class-berserker-t1.png',
      class_priest_t1: './sprites/class-priest-t1.png?v=2',
      class_assassin_t1: './sprites/class-assassin-t1.png?v=2',
      class_knight: './sprites/class-knight.png',
      class_mage: './sprites/class-mage.png',
      class_archer: './sprites/class-archer.png',
      class_berserker: './sprites/class-berserker.png',
      class_priest: './sprites/class-priest.png?v=2',
      class_assassin: './sprites/class-assassin.png?v=2',
      hero_1: './sprites/class-knight-t1.png',
      hero_2: './sprites/class-knight.png',
      hero_3: './sprites/class-berserker.png',
      weapon_sword_t1: './sprites/weapon-sword-t1.png',
      weapon_sword: './sprites/weapon-sword.png',
      weapon_sword_cerberus: './sprites/weapon-sword-cerberus.png?v=1',
      weapon_sword_dragon: './sprites/weapon-sword-dragon.png?v=1',
      weapon_sword_saintess: './sprites/weapon-sword-saintess.png?v=1',
      weapon_sword_blood: './sprites/weapon-sword-blood.png?v=1',
      weapon_shield: './sprites/weapon-shield.png',
      weapon_axe_t1: './sprites/weapon-axe-t1.png',
      weapon_axe: './sprites/weapon-axe.png',
      weapon_axe_goliath: './sprites/weapon-axe-goliath.png?v=1',
      weapon_axe_dragon: './sprites/weapon-axe-dragon.png?v=1',
      weapon_axe_saintess: './sprites/weapon-axe-saintess.png?v=1',
      weapon_axe_blood: './sprites/weapon-axe-blood.png?v=1',
      weapon_staff_t1: './icons/icon-staff-t1.png',
      weapon_staff: './icons/icon-staff.png',
      weapon_staff_hellfire: './icons/icon-staff-hellfire.png?v=1',
      weapon_staff_dragon: './icons/icon-staff-dragon.png?v=1',
      weapon_staff_saintess: './icons/icon-staff-saintess.png?v=1',
      weapon_staff_blood: './icons/icon-staff-blood.png?v=1',
      weapon_bow_t1: './icons/icon-bow-t1.png',
      weapon_bow: './icons/icon-bow.png',
      weapon_bow_sea: './icons/icon-bow-sea.png?v=1',
      weapon_bow_dragon: './icons/icon-bow-dragon.png?v=1',
      weapon_bow_saintess: './icons/icon-bow-saintess.png?v=1',
      weapon_bow_blood: './icons/icon-bow-blood.png?v=1',
      weapon_scepter_t1: './icons/icon-scepter-t1.png',
      weapon_scepter: './icons/icon-scepter.png',
      weapon_scepter_dawn: './icons/icon-scepter-dawn.png?v=1',
      weapon_scepter_saintess: './icons/icon-scepter-saintess.png?v=1',
      weapon_scepter_blood: './icons/icon-scepter-blood.png?v=1',
      weapon_scepter_dragon: './icons/icon-scepter-dragon.png?v=1',
      weapon_daggers_t1: './icons/dagger-iron.png?v=1',
      weapon_daggers: './icons/dagger-abyss.png?v=1',
      weapon_dagger_iron: './icons/dagger-iron.png?v=1',
      weapon_dagger_nightfang: './icons/dagger-nightfang.png?v=1',
      weapon_dagger_gale: './icons/dagger-gale.png?v=1',
      weapon_dagger_frost: './icons/dagger-frost.png?v=1',
      weapon_dagger_abyss: './icons/dagger-abyss.png?v=1',
      weapon_dagger_blood: './icons/dagger-blood.png?v=1',
      weapon_dagger_dragon: './icons/dagger-dragon.png?v=1',
      weapon_dagger_saintess: './icons/dagger-saintess.png?v=1',
      weapon_egg: './icons/icon-egg.png',
      wear_boar_helm: './icons/wear-boar-helm.png?v=1',
      wear_fox_ears: './icons/wear-fox-ears.png?v=1',
      wear_dragon_wings: './icons/wear-dragon-wings.png?v=1',
      wear_dragon_crown: './icons/wear-dragon-crown.png?v=1',
      wear_crown_sea: './icons/wear-crown-sea.png?v=1',
      wear_crown_cerberus: './icons/wear-crown-cerberus.png?v=1',
      wear_crown_blood: './icons/wear-crown-blood.png?v=1',
      wear_crown_saintess: './icons/wear-crown-saintess.png?v=1',
      wear_crown_seraph: './icons/wear-crown-seraph.png?v=1',
      wear_crown_astral: './icons/wear-crown-astral.png?v=1',
      wear_crown_eclipse: './icons/wear-crown-eclipse.png?v=1',
      wear_crown_phantom: './icons/wear-crown-phantom.png?v=1',
      wear_knight_helm: './icons/icon-helmet.png?v=1',
      chicken_minion: './sprites/enemy-chicken.png',
      green_guardian: './sprites/enemy-treant.png',
      fire_imp: './sprites/enemy-imp.png',
      npc_bramble: './sprites/npc-bramble.png',
      npc_vane: './sprites/npc-vane.png?v=2',
      whirlwind_elite: './sprites/enemy-marauder.png',
      earth_golem_elite: './sprites/enemy-golem.png',
      leprechaun_sheamus: './sprites/enemy-leprechaun.png',
      leprechaun_finn: './sprites/enemy-leprechaun.png',
      leprechaun_decoy: './sprites/enemy-leprechaun.png',
    };
    for (const [k, url] of Object.entries(spriteManifest)) {
      const img = new Image();
      img.src = url;
      this.sprites[k] = img;
    }

    const mapManifest: Record<string, string> = {
      ashwood: './maps/map-ashwood.jpg',
      great_nest: './maps/map-nest.jpg',
      elder_forest: './maps/map-elder.jpg',
      temple_earth: './maps/map-earth.jpg',
      temple_water: './maps/map-water.jpg',
      temple_fire: './maps/map-fire.jpg',
    };
    for (const [k, url] of Object.entries(mapManifest)) {
      const img = new Image();
      img.src = url;
      this.maps[k] = img;
    }
  }

  private buildBiomePatterns(): void {
    // Rich 256x256 organic 32-bit meadow grass & clover tile matching Ashwood Campsite's exact palette!
    this.tilePatterns.meadow = this.makeTilePattern(256, (g) => {
      g.fillStyle = '#44682b';
      g.fillRect(0, 0, 256, 256);
      // Soft mossy patches so there are NO repetitive stripes
      const patches = [
        [28, 36, 46, '#3b5c24'], [134, 22, 54, '#4e7631'], [208, 86, 48, '#395823'],
        [64, 148, 60, '#4f7832'], [172, 184, 52, '#3c5e25'], [30, 218, 42, '#4a712e'],
        [118, 108, 44, '#3a5923'], [216, 216, 46, '#4d7430'],
      ] as const;
      for (const [px, py, r, col] of patches) {
        g.fillStyle = col;
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
      }
      // Varied organic grass blade clusters (deterministic pseudo-random)
      let seed = 1337;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 420; i++) {
        const x = Math.floor(rnd() * 252);
        const y = Math.floor(rnd() * 250);
        const pick = i % 5;
        g.fillStyle =
          pick === 0 ? '#5c8a38' : pick === 1 ? '#32511e' : pick === 2 ? '#68963e' : pick === 3 ? '#294418' : '#4d762f';
        g.fillRect(x, y, 2, 5);
        g.fillRect(x + 2, y + 1, 2, 4);
      }
      // Subtle wildflowers & tiny stones
      const flowers = [
        { x: 24, y: 28, c: '#ffd54f' }, { x: 112, y: 42, c: '#80d8ff' },
        { x: 196, y: 30, c: '#fff59d' }, { x: 64, y: 122, c: '#ff8a65' },
        { x: 168, y: 146, c: '#ffd54f' }, { x: 224, y: 172, c: '#ce93d8' },
        { x: 42, y: 204, c: '#fff59d' }, { x: 140, y: 226, c: '#80d8ff' },
      ];
      for (const f of flowers) {
        g.fillStyle = '#253f16';
        g.fillRect(f.x - 1, f.y + 3, 6, 3);
        g.fillStyle = f.c;
        g.fillRect(f.x, f.y, 4, 4);
        g.fillRect(f.x + 3, f.y - 1, 3, 3);
      }
    });

    this.tilePatterns.earth = this.makeTilePattern(64, (g) => {
      g.fillStyle = '#6c4427';
      g.fillRect(0, 0, 64, 64);
      for (let by = 0; by < 64; by += 32) {
        for (let bx = 0; bx < 64; bx += 32) {
          g.fillStyle = (bx + by) % 64 === 0 ? '#845633' : '#774c2c';
          g.fillRect(bx + 2, by + 2, 28, 28);
          g.fillStyle = '#9e6b40';
          g.fillRect(bx + 3, by + 3, 26, 4);
          g.fillStyle = '#472a15';
          g.fillRect(bx + 2, by + 28, 28, 3);
          g.strokeStyle = '#381f0e';
          g.lineWidth = 2;
          g.strokeRect(bx + 1, by + 1, 30, 30);
        }
      }
      g.fillStyle = '#4c7c2c';
      g.fillRect(28, 28, 7, 5);
      g.fillRect(30, 26, 4, 3);
    });

    this.tilePatterns.water = this.makeTilePattern(64, (g) => {
      g.fillStyle = '#c4e0de';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#539fa0';
      g.beginPath();
      g.moveTo(32, 3);
      g.lineTo(61, 32);
      g.lineTo(32, 61);
      g.lineTo(3, 32);
      g.closePath();
      g.fill();
      g.fillStyle = '#7ac2c0';
      g.fillRect(26, 26, 12, 12);
      g.strokeStyle = '#255c66';
      g.lineWidth = 2;
      g.strokeRect(1, 1, 62, 62);
    });

    this.tilePatterns.fire = this.makeTilePattern(64, (g) => {
      g.fillStyle = '#241e2c';
      g.fillRect(0, 0, 64, 64);
      for (let by = 0; by < 64; by += 32) {
        for (let bx = 0; bx < 64; bx += 32) {
          g.fillStyle = (bx + by) % 64 === 0 ? '#32293d' : '#2a2234';
          g.fillRect(bx + 2, by + 2, 28, 28);
          g.fillStyle = '#433852';
          g.fillRect(bx + 3, by + 3, 26, 3);
          g.strokeStyle = '#15101c';
          g.lineWidth = 2;
          g.strokeRect(bx + 1, by + 1, 30, 30);
        }
      }
      // Subtle ember crack
      g.fillStyle = 'rgba(255, 87, 34, 0.45)';
      g.fillRect(30, 12, 2, 14);
    });
  }

  private makeTilePattern(
    size: number,
    drawFn: (g: CanvasRenderingContext2D) => void
  ): CanvasPattern | null {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d')!;
    drawFn(g);
    return this.ctx.createPattern(c, 'repeat');
  }

  public resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Cap DPR smartly on mobile (1.5x) while keeping crisp pixel-art stretching so 60–120 FPS stays locked!
    const dpr = Math.min(window.devicePixelRatio || 1, w < 960 ? 1.5 : 2);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    // Unified crisp HD-2D pixel buffer (every world tile, boss, hero & explosion shares ONE pixel grid!)
    const pixelScale = w < 900 ? 1.85 : 2.0;
    this.pixelCanvas.width = Math.max(160, Math.floor(w / pixelScale));
    this.pixelCanvas.height = Math.max(90, Math.floor(h / pixelScale));
    this.pixelCtx.imageSmoothingEnabled = false;

    // Pre-bake screen vignette ONCE per resize (eliminates full-Retina radial gradient allocation 60x/sec!)
    const vc = document.createElement('canvas');
    vc.width = Math.max(1, Math.floor(w * 0.5));
    vc.height = Math.max(1, Math.floor(h * 0.5));
    const vctx = vc.getContext('2d')!;
    const vig = vctx.createRadialGradient(vc.width / 2, vc.height / 2, vc.width * 0.3, vc.width / 2, vc.height / 2, vc.width * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,4,12,0.4)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, vc.width, vc.height);
    if (this.vignetteCanvas) {
      this.vignetteCanvas.width = 0;
      this.vignetteCanvas.height = 0;
    }
    this.vignetteCanvas = vc;
  }

  private releaseCanvasMap(map: Map<string, HTMLCanvasElement>): void {
    for (const c of map.values()) {
      c.width = 0;
      c.height = 0;
    }
    map.clear();
  }

  /** Fast pre-baked 64x64 radial glow sprite (ZERO per-frame createRadialGradient allocations on iOS Safari!) */
  private getGlowSprite(color: string): HTMLCanvasElement {
    const cached = this.glowSpriteCache.get(color);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    if (this.glowSpriteCache.size > 64) this.releaseCanvasMap(this.glowSpriteCache);
    this.glowSpriteCache.set(color, c);
    return c;
  }

  /** Pre-baked 16x130 vertical loot pillar (ZERO per-frame createLinearGradient allocations on Boss drops!) */
  private getLootBeamSprite(color: string): HTMLCanvasElement {
    const cached = this.lootBeamCache.get(color);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 130;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 130);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 130);
    if (this.lootBeamCache.size > 24) this.releaseCanvasMap(this.lootBeamCache);
    this.lootBeamCache.set(color, c);
    return c;
  }

  /** Draws any pixel sprite with true solid-white arcade silhouette flash when hit! */
  private drawSpriteWithHitFlash(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    hitFlash: number
  ): void {
    if (hitFlash <= 0) {
      ctx.drawImage(img, dx, dy, dw, dh);
      return;
    }
    const tw = Math.min(256, Math.max(16, Math.round(dw)));
    const th = Math.min(256, Math.max(16, Math.round(dh)));
    const tc = this.tintCtx;
    tc.clearRect(0, 0, tw, th);
    tc.globalCompositeOperation = 'source-over';
    tc.imageSmoothingEnabled = false;
    tc.drawImage(img, 0, 0, tw, th);
    tc.globalCompositeOperation = 'source-atop';
    tc.fillStyle = 'rgba(255, 255, 255, 0.88)';
    tc.fillRect(0, 0, tw, th);
    tc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.tintCanvas, 0, 0, tw, th, dx, dy, dw, dh);
  }

  public render(
    engine: SoulEngine,
    isTitleBackdrop = false,
    remoteHeroes?: Iterable<RemoteHeroRenderState>,
    dt = 0.016,
    localPlayerName?: string
  ): void {
    const step = Math.min(0.05, Math.max(0.001, dt));
    const ctx = this.ctx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (engine.zoneDef.id !== this.lastZoneId) {
      this.lastZoneId = engine.zoneDef.id;
      this.vfx.clear();
      // Explicitly zero & evict previous zones' feathered landmark canvases so iOS Safari WebKit frees GPU VRAM immediately!
      this.releaseCanvasMap(this.featheredLandmarks);
      this.camX = isTitleBackdrop ? ASHWOOD_CAMP.x : engine.px;
      this.camY = isTitleBackdrop ? ASHWOOD_CAMP.y : engine.py;
    }

    // Drain engine VFX queue into SoulVfx!
    while (engine.vfxQueue.length > 0) {
      const ev = engine.vfxQueue.shift()!;
      if (ev.type === 'slash') {
        this.vfx.addSlash(ev.x, ev.y, ev.angle ?? 0, ev.radius ?? 86, ev.isWhirlwind, ev.flipDir);
      } else if (ev.type === 'explosion') {
        this.vfx.addExplosion(ev.x, ev.y, ev.radius ?? 96, ev.kind ?? 'fire', ev.spawnHealOrb);
      } else if (ev.type === 'clink') {
        this.vfx.addClink(ev.x, ev.y);
      } else if (ev.type === 'dash') {
        this.vfx.addDashGhost(ev.x, ev.y, ev.z ?? 0, Boolean(ev.facingLeft), ev.tier ?? 1);
      }
    }

    // Spawn projectile smoke/spark trails every frame!
    for (const p of engine.projectiles) {
      if (p.kind === 'egg_rocket' || p.kind === 'fireball' || p.kind === 'hell_fireball' || p.kind === 'arrow') {
        this.vfx.addProjectileTrail(p.x, p.y, p.kind);
      }
    }

    // Hero footstep dust & airborne dodge afterimages (frame-rate independent for 60Hz/120Hz/144Hz!)
    if (!isTitleBackdrop) {
      const speed = Math.hypot(engine.pvx, engine.pvy);
      if (engine.pz === 0 && speed > 65) {
        this.footstepAccum += step;
        if (this.footstepAccum > 0.14) {
          this.footstepAccum = 0;
          this.vfx.addFootstepDust(engine.px, engine.py);
        }
      }
      if (engine.pz > 8) {
        this.ghostAccum += step;
        if (this.ghostAccum > 0.065) {
          this.ghostAccum = 0;
          this.vfx.addDashGhost(
            engine.px,
            engine.py,
            engine.pz,
            Math.cos(engine.pFacing) < 0,
            engine.stats.appearanceTier
          );
        }
      }
    }
    this.vfx.update(step, engine.px, engine.py);

    const targetCamX = isTitleBackdrop ? ASHWOOD_CAMP.x : engine.px;
    const targetCamY = isTitleBackdrop ? ASHWOOD_CAMP.y : engine.py;
    const camAlpha = 1 - Math.exp(-9.2 * step);
    this.camX += (targetCamX - this.camX) * camAlpha;
    this.camY += (targetCamY - this.camY) * camAlpha;

    // Responsive zoom: crisp wide-screen framing on both Desktop and Mobile Landscape!
    const zoom = vw < 920 ? Math.max(0.76, vw / 1020) : 1.0;
    const viewW = vw / zoom;
    const viewH = vh / zoom;
    const halfW = viewW / 2;
    const halfH = viewH / 2;

    const clampedCamX = Math.round(
      engine.zoneDef.width > viewW
        ? Math.max(halfW, Math.min(engine.zoneDef.width - halfW, this.camX))
        : engine.zoneDef.width / 2
    );
    const clampedCamY = Math.round(
      engine.zoneDef.height > viewH
        ? Math.max(halfH, Math.min(engine.zoneDef.height - halfH, this.camY))
        : engine.zoneDef.height / 2
    );

    const sx =
      (engine.shakeAmount > 0 ? (Math.random() - 0.5) * engine.shakeAmount * 2 : 0) +
      engine.camKickX;
    const sy =
      (engine.shakeAmount > 0 ? (Math.random() - 0.5) * engine.shakeAmount * 2 : 0) +
      engine.camKickY;

    // Render ENTIRE gameplay world + sprites + VFX into the unified crisp pixel buffer!
    const pctx = this.pixelCtx;
    const pw = this.pixelCanvas.width;
    const ph = this.pixelCanvas.height;
    const scaleX = pw / vw;
    const scaleY = ph / vh;

    pctx.save();
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = '#0c0913';
    pctx.fillRect(0, 0, pw, ph);

    // On Title Screen, ALWAYS showcase the lush 32-bit Ashwood Meadow Campsite full-bleed with flickering campfire!
    if (isTitleBackdrop && this.isImgReady(this.maps.ashwood)) {
      const img = this.maps.ashwood;
      const scale = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      pctx.drawImage(img, (pw - dw) / 2, (ph - dh) / 2, dw, dh);

      pctx.save();
      pctx.globalCompositeOperation = 'lighter';
      const flick = 1 + Math.sin(engine.time * 13) * 0.1;
      const g = pctx.createRadialGradient(pw / 2, ph * 0.52, 4, pw / 2, ph * 0.52, pw * 0.28 * flick);
      g.addColorStop(0, 'rgba(255, 160, 0, 0.34)');
      g.addColorStop(1, 'rgba(255, 120, 0, 0)');
      pctx.fillStyle = g;
      pctx.fillRect(0, 0, pw, ph);
      for (let i = 0; i < 24; i++) {
        const fx = Math.round(((i * 173 + engine.time * 16) % pw));
        const fy = Math.round(((i * 97 + Math.sin(engine.time * 1.6 + i) * 18 + ph) % ph));
        pctx.fillStyle = `rgba(255, 241, 118, ${0.4 + Math.sin(engine.time * 4 + i) * 0.35})`;
        pctx.fillRect(fx, fy, 2, 2);
      }
      pctx.restore();
      pctx.restore();

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.pixelCanvas, 0, 0, pw, ph, 0, 0, vw, vh);
      ctx.restore();
      return;
    }

    pctx.scale(scaleX, scaleY);
    pctx.translate(vw / 2 + sx, vh / 2 + sy);
    pctx.scale(zoom, zoom);
    pctx.translate(-clampedCamX, -clampedCamY);

    // 1. Unified 2.5D 32-bit Pixel Tilemap Engine (0 chunk seams, Camp-Grade Hand-Painted textures across all 4 maps!)
    this.tilemap.render(
      pctx,
      engine.zoneDef,
      clampedCamX,
      clampedCamY,
      viewW,
      viewH,
      engine.time,
      engine.save.earthPuzzleSolved,
      engine.save.waterPuzzleSolved,
      this.maps
    );

    // 1.5 Feathered 32-bit illustrated landmark centerpieces on Ashwood Camp & Boss Sanctums!
    this.drawFeatheredLandmarkOverlay(pctx, engine);

    // 2. Ground battle craters, scorches & ripples
    this.vfx.drawCraters(pctx);

    // 3. Puzzle Plates, Water Switches, Flame Traps, Portals & Elden Ring Guidance of Grace Golden Rays!
    this.drawPuzzleElements(pctx, engine);
    this.drawPortals(pctx, engine);
    if (!isTitleBackdrop) this.drawGuidanceOfGrace(pctx, engine);

    // 4. Boss Telegraphs on ground
    const cullPadX = halfW + 220;
    const cullPadY = halfH + 220;
    const inView = (wx: number, wy: number, extra = 0) =>
      Math.abs(wx - clampedCamX) <= cullPadX + extra && Math.abs(wy - clampedCamY) <= cullPadY + extra;

    this.drawTelegraphs(pctx, engine, inView);

    // 5. Loot Drops, Active Main Story Gathering Nodes, Golden Seeds & Interactive Story Trials!
    this.drawLootDrops(pctx, engine, inView);
    this.drawStoryNodes(pctx, engine);
    this.drawGoldenSeeds(pctx, engine, inView);
    this.drawLoreMonuments(pctx, engine, inView);
    if (!isTitleBackdrop) this.drawStoryTrialsWorld(pctx, engine);

    // 6. Depth-sorted 2.5D Entities (strictly viewport-culled so 5600x4200 maps stay locked at 60FPS!)
    const drawables: Array<{ y: number; draw: () => void }> = [];

    for (const p of engine.props) {
      if (!inView(p.x, p.y, 120)) continue;
      if (this.shouldSkipBakedProp(engine.zoneDef.id, p)) continue;
      drawables.push({
        y: p.y,
        draw: () =>
          drawPixelProp(
            pctx,
            p,
            engine.time,
            this.sprites.npc_bramble,
            p.id === 'princess_suli_altar'
              ? engine.save.defeatedBosses.includes('blood_lord')
              : engine.save.defeatedBosses.includes('cerberus'),
            this.sprites.npc_vane
          ),
      });
    }
    for (const b of engine.pushBlocks) {
      if (!inView(b.x, b.y, 80)) continue;
      drawables.push({ y: b.y, draw: () => this.drawPushBlock(pctx, b) });
    }
    const activeMainKillKinds = (() => {
      const st = getCurrentStoryStage(engine.save);
      if (!st) return null;
      const set = new Set<EnemyEntity['kind']>();
      for (const o of st.objectives) {
        if (
          o.kind === 'kill' &&
          o.zone === engine.zoneDef.id &&
          o.targetEnemyKinds &&
          getObjectiveProgress(engine.save, o) < o.required
        ) {
          for (const k of o.targetEnemyKinds) set.add(k);
        }
      }
      return set.size > 0 ? set : null;
    })();
    const bossPhase2Active = Boolean(engine.boss && !engine.boss.defeated && engine.boss.enraged);
    for (const e of engine.enemies) {
      if (isTitleBackdrop || !inView(e.x, e.y, 100)) continue;
      const isStoryTarget = Boolean(activeMainKillKinds?.has(e.kind));
      const minionEnraged = bossPhase2Active && (e.kind === 'chicken_minion' || e.kind === 'green_guardian');
      drawables.push({
        y: e.y,
        draw: () => this.drawEnemy(pctx, e, engine.time, engine.save.level, isStoryTarget, minionEnraged),
      });
    }
    if (engine.boss && !engine.boss.defeated && inView(engine.boss.x, engine.boss.y, 260)) {
      const boss = engine.boss;
      drawables.push({ y: boss.y, draw: () => this.drawBoss(pctx, boss, engine.time) });
    }
    if (engine.activeWorldEvent && !isTitleBackdrop && inView(engine.activeWorldEvent.x, engine.activeWorldEvent.y, 120)) {
      const we = engine.activeWorldEvent;
      drawables.push({ y: we.y, draw: () => this.drawWorldEvent(pctx, we, engine.time) });
    }
    if (!isTitleBackdrop) {
      drawables.push({ y: engine.py, draw: () => this.drawPlayer(pctx, engine) });
      for (const al of engine.allies) {
        if (!inView(al.x, al.y, 80)) continue;
        drawables.push({ y: al.y, draw: () => this.drawSpiritAlly(pctx, al, engine.time) });
      }
      if (remoteHeroes) {
        for (const rh of remoteHeroes) {
          if (!inView(rh.renderX, rh.renderY, 80)) continue;
          drawables.push({ y: rh.renderY, draw: () => this.drawRemoteHero(pctx, rh, engine.time) });
        }
      }
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // 9. Thalassyr Water Tentacles, Projectiles, Chunky Pixel SoulVfx, Particles & Atmosphere
    if (engine.boss?.tentacles?.length) {
      this.drawTentacles(pctx, engine.boss);
    }
    this.vfx.drawForegroundEffects(pctx, this.sprites);
    this.drawSpectacularSkillVfx(pctx, engine);
    this.drawProjectiles(pctx, engine, inView);
    this.drawParticles(pctx, engine);
    this.drawAmbientAtmosphere(pctx, engine);

    // 10. Dynamic Additive Lighting Layer
    this.drawDynamicLighting(pctx, engine, inView);

    // 11. Rainbow Arch if event active in Ashwood
    if (engine.rainbowEventActive && engine.zoneDef.id === 'ashwood') {
      this.drawRainbowArch(pctx, engine.rainbowPos.x, engine.rainbowPos.y, engine.time);
    }
    pctx.restore();

    // 12. Blit crisp nearest-neighbor pixel buffer onto screen!
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.pixelCanvas, 0, 0, pw, ph, 0, 0, vw, vh);

    // 12.5 HEAVY BLINDING DESERT MIST FOG VEIL on map_mist_dunes (+ moody graveyard mist on sanctum_necro!)
    if (!isTitleBackdrop && (engine.zoneDef.id === 'map_mist_dunes' || engine.zoneDef.id === 'sanctum_necro')) {
      this.drawMistFogVeil(ctx, vw, vh, engine.time, engine.zoneDef.id === 'sanctum_necro');
    }

    // 13. Crisp FULL-RESOLUTION Retina Floating Damage Numbers, Character Dialogues, NPC Names & Labels!
    ctx.save();
    ctx.translate(vw / 2 + sx, vh / 2 + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-clampedCamX, -clampedCamY);
    this.drawCrispWorldOverlays(ctx, engine, isTitleBackdrop, inView);
    this.drawFloatingTextsAndSpeeches(ctx, engine);
    if (!isTitleBackdrop && localPlayerName) {
      this.drawLocalHeroNameplate(ctx, engine, localPlayerName);
    }
    if (!isTitleBackdrop && remoteHeroes) {
      this.drawRemoteHeroOverlays(ctx, remoteHeroes);
    }
    if (!isTitleBackdrop && engine.zoneDef.id === 'ashwood' && inView(ASHWOOD_COOP_RIFT.x, ASHWOOD_COOP_RIFT.y, 120)) {
      this.drawCoopRiftLabel(ctx, engine);
    }
    ctx.restore();

    // 13.5 Tasteful Screen-Edge Quest Compass Pip when active Main Story objective is off-screen
    if (!isTitleBackdrop) {
      this.drawOffscreenQuestPip(ctx, engine, clampedCamX, clampedCamY, zoom, vw, vh);
    }

    // 14. Pre-baked atmospheric edge vignette + brief impact flash (zero per-frame gradient!)
    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, 0, 0, vw, vh);
    }

    if (this.vfx.screenFlashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.vfx.screenFlashAlpha;
      ctx.fillStyle = this.vfx.screenFlashColor;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
    ctx.restore();
  }

  private shouldSkipBakedProp(zoneId: string, p: PropObject): boolean {
    // When full 32-bit pixel maps are loaded, avoid drawing redundant crude shapes on top of painted pillars/trees!
    if (zoneId === 'elder_forest' && this.isImgReady(this.maps.elder_forest)) {
      return p.kind === 'tree_cherry' || p.kind === 'mushroom';
    }
    if (zoneId === 'temple_earth' && this.isImgReady(this.maps.temple_earth)) {
      return p.kind === 'pillar_earth';
    }
    if (zoneId === 'temple_earth' && this.isImgReady(this.maps.temple_earth)) {
      return p.kind === 'pillar_earth' && p.x > EARTH_GATE_X;
    }
    if (zoneId === 'temple_water' && this.isImgReady(this.maps.temple_water)) {
      return p.kind === 'pillar_water' && p.x > 1350;
    }
    if (zoneId === 'temple_fire' && this.isImgReady(this.maps.temple_fire)) {
      return p.kind === 'brazier' && p.x > 2140;
    }
    if (zoneId === 'ashwood' && this.isImgReady(this.maps.ashwood)) {
      if (p.kind === 'tent' || p.kind === 'campfire' || p.kind === 'bounty_board') return true;
      if (
        (p.kind === 'tree_pine' || p.kind === 'tree_autumn' || p.kind === 'bush') &&
        Math.abs(p.x - ASHWOOD_CAMP.x) < 620 &&
        Math.abs(p.y - ASHWOOD_CAMP.y) < 360
      ) {
        return true;
      }
    }
    return false;
  }

  private featheredLandmarks = new Map<string, HTMLCanvasElement>();
  private minimapBiomeCache = new Map<string, HTMLCanvasElement>();

  private getMinimapBiomeCanvas(zoneId: string, zw: number, zh: number): HTMLCanvasElement {
    const cached = this.minimapBiomeCache.get(zoneId);
    if (cached) return cached;
    const cols = 56;
    const rows = 42;
    const c = document.createElement('canvas');
    c.width = cols;
    c.height = rows;
    const g = c.getContext('2d')!;
    for (let r = 0; r < rows; r++) {
      const wy = ((r + 0.5) / rows) * zh;
      for (let col = 0; col < cols; col++) {
        const wx = ((col + 0.5) / cols) * zw;
        const sub = getRegionMicroBiome(zoneId, wx, wy);
        g.fillStyle = SUB_BIOME_MINIMAP_COLORS[sub] || '#365d24';
        g.fillRect(col, r, 1, 1);
      }
    }
    this.minimapBiomeCache.set(zoneId, c);
    return c;
  }

  private getFeatheredMap(key: string, img: HTMLImageElement, w: number, h: number): HTMLCanvasElement {
    const cached = this.featheredLandmarks.get(key);
    if (cached) return cached;
    // Half-res buffer (75% less GPU memory & 4x faster blit on iPhone Safari — matches pixelCanvas 0.5x grid!)
    const sw = Math.max(64, Math.round(w * 0.5));
    const sh = Math.max(64, Math.round(h * 0.5));
    const fc = document.createElement('canvas');
    fc.width = sw;
    fc.height = sh;
    const fg = fc.getContext('2d')!;
    fg.drawImage(img, 0, 0, sw, sh);
    fg.globalCompositeOperation = 'destination-in';
    fg.save();
    fg.translate(sw / 2, sh / 2);
    fg.scale(1, sh / sw);
    const mask = fg.createRadialGradient(0, 0, sw * 0.24, 0, 0, sw * 0.495);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.56, 'rgba(0,0,0,0.98)');
    mask.addColorStop(0.78, 'rgba(0,0,0,0.68)');
    mask.addColorStop(0.92, 'rgba(0,0,0,0.22)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    fg.fillStyle = mask;
    fg.beginPath();
    fg.arc(0, 0, sw * 0.5, 0, Math.PI * 2);
    fg.fill();
    fg.restore();
    this.featheredLandmarks.set(key, fc);
    return fc;
  }

  private drawFeatheredLandmarkOverlay(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const id = engine.zoneDef.id;
    const img = this.maps[id];
    if (!this.isImgReady(img)) return;
    if (id === 'ashwood') {
      const fc = this.getFeatheredMap('ashwood', img, 1480, 840);
      ctx.drawImage(fc, ASHWOOD_CAMP.x - 740, ASHWOOD_CAMP.y - 420, 1480, 840);
    } else if (id === 'great_nest') {
      const fc = this.getFeatheredMap('great_nest', img, 1520, 1240);
      ctx.drawImage(fc, 1100 - 760, 660 - 620, 1520, 1240);
    } else if (id === 'elder_forest') {
      const fc = this.getFeatheredMap('elder_forest', img, 1680, 1220);
      ctx.drawImage(fc, 1200 - 840, 610 - 610, 1680, 1220);
    } else if (id === 'temple_earth') {
      const fc = this.getFeatheredMap('temple_earth', img, 1320, 1420);
      ctx.drawImage(fc, EARTH_GATE_X + 68, 40, 1320, 1420);
    } else if (id === 'temple_water') {
      const fc = this.getFeatheredMap('temple_water', img, 1180, 1180);
      ctx.drawImage(fc, 1320, 40, 1180, 1180);
    } else if (id === 'temple_fire') {
      const fc = this.getFeatheredMap('temple_fire', img, 1420, 1420);
      ctx.drawImage(fc, 2160, 40, 1420, 1420);
    }
  }

  private isImgReady(img?: HTMLImageElement): img is HTMLImageElement {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  private drawZoneFloor(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const { width, height, theme, id } = engine.zoneDef;

    // 1. Base seamless pixel tile across entire zone
    const pat = this.tilePatterns[theme];
    ctx.fillStyle = pat || '#2b4a20';
    ctx.fillRect(0, 0, width, height);

    const mapImg = this.maps[id];

    if (id === 'ashwood') {
      // === 6 DISTINCT BIOME OVERLAYS ACROSS THE 4800x3600 OPEN WORLD ===
      ctx.save();

      // 1. NW Sunscar Sandstone Ruins Biome
      if (this.tilePatterns.earth) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = this.tilePatterns.earth;
        ctx.beginPath();
        ctx.roundRect(0, 0, 1740, 1460, 180);
        ctx.fill();
        ctx.restore();
      }

      // 2. East Blossom Trail (Sakura Twilight Tint + Scattered Pink Petals)
      const eastGrad = ctx.createRadialGradient(3920, 1780, 260, 3920, 1780, 1080);
      eastGrad.addColorStop(0, 'rgba(66, 36, 72, 0.52)');
      eastGrad.addColorStop(0.65, 'rgba(92, 46, 86, 0.28)');
      eastGrad.addColorStop(1, 'rgba(92, 46, 86, 0)');
      ctx.fillStyle = eastGrad;
      ctx.fillRect(2840, 680, 1960, 2100);
      ctx.fillStyle = '#f48fb1';
      for (let i = 0; i < 110; i++) {
        const px = 3080 + ((i * 197) % 1620);
        const py = 920 + ((i * 251) % 1380);
        ctx.fillRect(px, py, 5, 4);
      }

      // 3. SW Emerald Lake Meadow (Lush Teal Tint + Walkable Wooden River Bridge!)
      const swGrad = ctx.createRadialGradient(1040, 2820, 240, 1040, 2820, 980);
      swGrad.addColorStop(0, 'rgba(18, 96, 88, 0.44)');
      swGrad.addColorStop(1, 'rgba(18, 96, 88, 0)');
      ctx.fillStyle = swGrad;
      ctx.fillRect(0, 1980, 1960, 1620);

      // 4. SE Ashen Caldera (Dark Volcanic Obsidian + Magma Cracks)
      if (this.tilePatterns.fire) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = this.tilePatterns.fire;
        ctx.beginPath();
        ctx.roundRect(3060, 2220, 1740, 1380, 180);
        ctx.fill();
        ctx.restore();
      }

      // 5. Winding Dirt Roads linking Central Ashwood Camp to all 4 Boss Portals & Emerald Bridge!
      ctx.strokeStyle = '#5c3c27';
      ctx.lineWidth = 86;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // North road -> Boss 1 Great Nest
      ctx.moveTo(2400, 280);
      ctx.lineTo(2400, 1800);
      // East road -> Boss 2 Elder Cherry Forest
      ctx.moveTo(2400, 1800);
      ctx.lineTo(4460, 1800);
      // NW road -> Boss 3 Earth Temple
      ctx.moveTo(2400, 1800);
      ctx.lineTo(1540, 1260);
      ctx.lineTo(440, 420);
      // SW road -> Emerald Lake Wooden Bridge & Clearing
      ctx.moveTo(2400, 1800);
      ctx.lineTo(1680, 2680);
      ctx.lineTo(1030, 2770);
      ctx.lineTo(460, 2770);
      // SE road -> Boss 4 Fire Temple
      ctx.moveTo(2400, 1800);
      ctx.lineTo(3240, 2480);
      ctx.lineTo(4340, 3180);
      ctx.stroke();

      ctx.strokeStyle = '#7d563b';
      ctx.lineWidth = 54;
      ctx.stroke();

      ctx.strokeStyle = '#926748';
      ctx.setLineDash([14, 20]);
      ctx.lineWidth = 24;
      ctx.stroke();
      ctx.setLineDash([]);

      // Walkable Wooden Plank Bridge over SW Emerald River (x=940..1120, y=2680..2860)
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(940, 2680, 180, 180);
      for (let bx = 948; bx < 1116; bx += 18) {
        ctx.fillStyle = bx % 36 === 0 ? '#8d6e63' : '#795548';
        ctx.fillRect(bx, 2688, 14, 164);
      }
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(940, 2674, 180, 10);
      ctx.fillRect(940, 2856, 180, 10);

      // Draw ultra-detailed 32-bit Ashwood Meadow Campsite artwork with TRUE 4-edge alpha feathering (zero seam!)
      if (this.isImgReady(mapImg)) {
        const mw = 1520;
        const mh = 860;
        if (!this.featheredCampCanvas) {
          const fc = document.createElement('canvas');
          fc.width = mw;
          fc.height = mh;
          const fg = fc.getContext('2d')!;
          fg.drawImage(mapImg, 0, 0, mw, mh);
          // Smooth elliptical/4-edge alpha fade via destination-in so campsite melts seamlessly into the 4800x3600 meadow!
          fg.globalCompositeOperation = 'destination-in';
          fg.save();
          fg.translate(mw / 2, mh / 2);
          fg.scale(1, mh / mw);
          const mask = fg.createRadialGradient(0, 0, mw * 0.28, 0, 0, mw * 0.49);
          mask.addColorStop(0, 'rgba(0,0,0,1)');
          mask.addColorStop(0.72, 'rgba(0,0,0,0.96)');
          mask.addColorStop(1, 'rgba(0,0,0,0)');
          fg.fillStyle = mask;
          fg.beginPath();
          fg.arc(0, 0, mw * 0.5, 0, Math.PI * 2);
          fg.fill();
          fg.restore();
          this.featheredCampCanvas = fc;
        }
        const mx = ASHWOOD_CAMP.x - mw / 2;
        const my = ASHWOOD_CAMP.y - mh / 2;
        ctx.drawImage(this.featheredCampCanvas, mx, my, mw, mh);
      }
      ctx.restore();
      return;
    }

    if (id === 'great_nest') {
      // Southern Approach Pine Ridge + Massive 32-bit Giant Nest Circular Arena!
      if (this.tilePatterns.meadow) {
        ctx.fillStyle = this.tilePatterns.meadow;
        ctx.fillRect(0, 1220, width, height - 1220);
      }
      ctx.fillStyle = '#7d563b';
      ctx.fillRect(960, 1180, 280, 620);
      if (this.isImgReady(mapImg)) {
        ctx.drawImage(mapImg, 320, 0, 1560, 1320);
      } else {
        ctx.fillStyle = '#75532f';
        ctx.fillRect(0, 0, width, 1280);
      }
      return;
    }

    if (id === 'elder_forest') {
      // Moonlit Blossom Approach + Grandfather Gnarl's 32-bit Clearing!
      ctx.fillStyle = '#18242e';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#32293d';
      ctx.fillRect(1020, 1160, 360, 640);
      if (this.isImgReady(mapImg)) {
        ctx.drawImage(mapImg, 320, 0, 1760, 1300);
      }
      return;
    }

    if (id === 'temple_earth') {
      if (this.isImgReady(mapImg)) {
        ctx.drawImage(mapImg, EARTH_GATE_X, 0, width - EARTH_GATE_X, height);
        this.drawSeamBlend(ctx, EARTH_GATE_X, height, '#472a15');
      }
      return;
    }

    if (id === 'temple_water') {
      if (this.isImgReady(mapImg)) {
        ctx.drawImage(mapImg, 1315, 0, width - 1315, height);
        this.drawSeamBlend(ctx, 1315, height, '#0a3d62');
      }
      return;
    }

    if (id === 'temple_fire') {
      if (this.isImgReady(mapImg)) {
        ctx.drawImage(mapImg, 2140, 0, width - 2140, height);
        this.drawSeamBlend(ctx, 2140, height, '#191220');
      }
      return;
    }
  }

  private drawSeamBlend(ctx: CanvasRenderingContext2D, seamX: number, height: number, tint: string): void {
    const g = ctx.createLinearGradient(seamX - 65, 0, seamX + 65, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = g;
    ctx.fillRect(seamX - 65, 0, 130, height);
    ctx.restore();
  }

  private drawPitsAndBridge(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const hasWaterMap =
      engine.zoneDef.id === 'temple_water' && this.isImgReady(this.maps.temple_water);
    const hasFireMap =
      engine.zoneDef.id === 'temple_fire' && this.isImgReady(this.maps.temple_fire);

    for (const pit of engine.zoneDef.pits) {
      // For water/fire boss sanctum pits already painted into the 32-bit map, render subtle animated shimmer instead of opaque solid boxes!
      if (hasWaterMap && pit.x > 1350) {
        ctx.save();
        ctx.strokeStyle = 'rgba(128, 222, 234, 0.42)';
        ctx.lineWidth = 2;
        ctx.strokeRect(pit.x, pit.y, pit.w, pit.h);
        ctx.restore();
        continue;
      }
      if (hasFireMap && pit.x >= 2100) {
        continue;
      }

      ctx.save();
      if (pit.kind === 'chasm') {
        const g = ctx.createLinearGradient(pit.x, pit.y, pit.x + pit.w, pit.y);
        g.addColorStop(0, '#140c08');
        g.addColorStop(0.5, '#070505');
        g.addColorStop(1, '#1c110b');
        ctx.fillStyle = g;
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);
        ctx.strokeStyle = '#6d4c41';
        ctx.lineWidth = 4;
        ctx.strokeRect(pit.x, pit.y, pit.w, pit.h);
      } else if (pit.kind === 'water') {
        const g = ctx.createLinearGradient(pit.x, pit.y, pit.x, pit.y + pit.h);
        g.addColorStop(0, '#0a3d62');
        g.addColorStop(0.5, '#135c8a');
        g.addColorStop(1, '#0a3d62');
        ctx.fillStyle = g;
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);
        ctx.fillStyle = 'rgba(128, 222, 234, 0.28)';
        const waveOff = (engine.time * 28) % 32;
        for (let y = pit.y + 8; y < pit.y + pit.h - 10; y += 32) {
          ctx.fillRect(pit.x + 10, y + waveOff * 0.45, pit.w - 20, 4);
        }
        ctx.strokeStyle = '#80deea';
        ctx.lineWidth = 3;
        ctx.strokeRect(pit.x, pit.y, pit.w, pit.h);
      } else if (pit.kind === 'lava') {
        const g = ctx.createLinearGradient(pit.x, pit.y, pit.x + pit.w, pit.y);
        g.addColorStop(0, '#bf360c');
        g.addColorStop(0.5, '#ff6d00');
        g.addColorStop(1, '#bf360c');
        ctx.fillStyle = g;
        ctx.fillRect(pit.x, pit.y, pit.w, pit.h);
        const pulse = 0.65 + Math.sin(engine.time * 5) * 0.25;
        ctx.fillStyle = `rgba(255, 238, 88, ${pulse})`;
        for (let y = pit.y + 14; y < pit.y + pit.h - 18; y += 44) {
          ctx.fillRect(pit.x + 16, y + Math.sin(engine.time * 3 + y) * 6, pit.w - 32, 12);
        }
        ctx.strokeStyle = '#ff9100';
        ctx.lineWidth = 4;
        ctx.strokeRect(pit.x, pit.y, pit.w, pit.h);
      }
      ctx.restore();
    }

    if (engine.zoneDef.id === 'temple_water' && engine.save.waterPuzzleSolved) {
      ctx.save();
      ctx.fillStyle = '#c8ece8';
      ctx.fillRect(1170, 520, 155, 220);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 4;
      ctx.strokeRect(1170, 520, 155, 220);
      ctx.restore();
    }
  }

  private drawPuzzleElements(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    for (const plate of engine.pressurePlates) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(plate.x, plate.y, plate.radius, 0, Math.PI * 2);
      ctx.fillStyle = plate.activated ? '#ffd54f' : '#4e342e';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = plate.activated ? '#fff8e1' : '#ffb300';
      ctx.stroke();
      ctx.restore();
    }

    for (const sw of engine.waterSwitches) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.fillStyle = sw.activated ? '#00e5ff' : '#1b6d7c';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffd54f';
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + (sw.activated ? engine.time * 1.4 : 0);
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(sw.x + Math.cos(a) * (sw.radius - 4), sw.y + Math.sin(a) * (sw.radius - 4));
        ctx.strokeStyle = '#fff59d';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const ft of engine.flameTraps) {
      ctx.save();
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(ft.x, ft.y - 8, ft.width, 16);
      if (ft.active) {
        for (let x = ft.x + 12; x < ft.x + ft.width - 12; x += 24) {
          const h = 26 + Math.sin(engine.time * 20 + x) * 10;
          ctx.fillStyle = '#ff6d00';
          ctx.beginPath();
          ctx.moveTo(x - 12, ft.y + 10);
          ctx.lineTo(x, ft.y - h);
          ctx.lineTo(x + 12, ft.y + 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffee58';
          ctx.beginPath();
          ctx.moveTo(x - 6, ft.y + 8);
          ctx.lineTo(x, ft.y - h * 0.58);
          ctx.lineTo(x + 6, ft.y + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawWalls(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const earthGateClosed =
      engine.zoneDef.id === 'temple_earth' && !engine.save.earthPuzzleSolved;
    for (const w of engine.zoneDef.walls) {
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 3;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    if (earthGateClosed) {
      ctx.save();
      ctx.fillStyle = '#5d3b22';
      ctx.fillRect(EARTH_GATE_X, EARTH_GATE_GAP_Y1, 64, EARTH_GATE_GAP_Y2 - EARTH_GATE_GAP_Y1);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 4;
      ctx.strokeRect(
        EARTH_GATE_X + 2,
        EARTH_GATE_GAP_Y1 + 2,
        60,
        EARTH_GATE_GAP_Y2 - EARTH_GATE_GAP_Y1 - 4
      );
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SEALED', EARTH_GATE_X + 32, (EARTH_GATE_GAP_Y1 + EARTH_GATE_GAP_Y2) / 2 + 4);
      ctx.restore();
    }
  }

  private drawPortals(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const zh = engine.save.settings.language === 'zh';
    if (engine.zoneDef.id === 'ashwood') {
      // Glowing Cyan-Violet Co-op Raid Rift Portal right beside Ashwood Camp!
      const rx = ASHWOOD_COOP_RIFT.x;
      const ry = ASHWOOD_COOP_RIFT.y;
      const pulse = 0.85 + Math.sin(engine.time * 5.2) * 0.15;
      ctx.save();
      const rg = ctx.createRadialGradient(rx, ry, 6, rx, ry, 54 * pulse);
      rg.addColorStop(0, 'rgba(224, 247, 250, 0.95)');
      rg.addColorStop(0.45, 'rgba(124, 77, 255, 0.62)');
      rg.addColorStop(0.8, 'rgba(0, 229, 255, 0.28)');
      rg.addColorStop(1, 'rgba(0, 229, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(rx, ry, 54 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 34, engine.time * 2.5, engine.time * 2.5 + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#e040fb';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 24, -engine.time * 3.4, -engine.time * 3.4 + Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of engine.zoneDef.portals) {
      const needsClear = Boolean(
        p.requiresClearEnemies && !engine.save.editorFreeRoam && engine.enemies.length > 0
      );
      const isAnonymous = Boolean(
        p.hiddenUntilBoss &&
          !engine.save.editorFreeRoam &&
          !engine.save.defeatedBosses.includes(p.hiddenUntilBoss)
      );
      const lockReason = needsClear
        ? 'CLEAR'
        : engine.coopMode || engine.save.editorFreeRoam
          ? null
          : getBossZoneLockReason(
              p.targetZone,
              engine.save.defeatedBosses,
              zh ? 'zh' : 'en',
              engine.save.storyProgress
            );
      ctx.save();
      const pulse = 0.85 + Math.sin(engine.time * 4.5) * 0.15;
      const g = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, p.radius);
      if (isAnonymous) {
        // Subtle mysterious dim stone ring — does NOT give away Dragon King until Blood Lord is defeated!
        g.addColorStop(0, 'rgba(144, 164, 174, 0.45)');
        g.addColorStop(0.55, 'rgba(69, 90, 100, 0.28)');
        g.addColorStop(1, 'rgba(38, 50, 56, 0)');
      } else if (lockReason) {
        g.addColorStop(0, 'rgba(229, 57, 53, 0.72)');
        g.addColorStop(0.55, 'rgba(136, 14, 79, 0.42)');
        g.addColorStop(1, 'rgba(136, 14, 79, 0)');
      } else if (p.targetZone === 'dragon_sanctum') {
        g.addColorStop(0, 'rgba(255, 213, 79, 0.96)');
        g.addColorStop(0.5, 'rgba(255, 87, 34, 0.62)');
        g.addColorStop(1, 'rgba(64, 196, 255, 0)');
      } else {
        g.addColorStop(0, 'rgba(128, 216, 255, 0.92)');
        g.addColorStop(0.55, 'rgba(64, 196, 255, 0.42)');
        g.addColorStop(1, 'rgba(64, 196, 255, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = lockReason ? '#ff5252' : '#ffd54f';
      ctx.lineWidth = 2.5;
      if (lockReason) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.58, engine.time * (lockReason ? -0.6 : 1.6), engine.time * (lockReason ? -0.6 : 1.6) + Math.PI * 1.6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  /** Elden Ring-style Guidance of Grace: golden light stream drifting from Campfire & Player toward current Main Story target! */
  private drawGuidanceOfGrace(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const target = getGuidanceOfGraceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save, engine.enemies);
    if (!target) return;
    const drawRay = (ox: number, oy: number, maxLen: number, alphaBase: number) => {
      const dx = target.x - ox;
      const dy = target.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist < 110) return;
      const ang = Math.atan2(dy, dx);
      const len = Math.min(maxLen, dist - 50);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(28, 0, len, 0);
      grad.addColorStop(0, `rgba(255, 224, 130, 0)`);
      grad.addColorStop(0.25, `rgba(255, 213, 79, ${alphaBase})`);
      grad.addColorStop(0.75, `rgba(255, 238, 88, ${alphaBase * 0.65})`);
      grad.addColorStop(1, `rgba(255, 224, 130, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 28; x <= len; x += 18) {
        const wave = Math.sin(x * 0.045 - engine.time * 4.5) * 6;
        if (x === 28) ctx.moveTo(x, wave);
        else ctx.lineTo(x, wave);
      }
      ctx.stroke();

      // Drifting golden grace motes along the stream!
      for (let i = 0; i < 4; i++) {
        const p = ((engine.time * 0.42 + i * 0.25) % 1);
        const mx = 34 + p * (len - 40);
        const my = Math.sin(mx * 0.045 - engine.time * 4.5) * 6;
        ctx.fillStyle = `rgba(255, 249, 196, ${Math.sin(p * Math.PI) * 0.85})`;
        ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
      }
      ctx.restore();
    };

    // 1. Long luminous Grace Ray + subtle Sanctuary Perimeter Ring around the Camp Safe Zone (280px)!
    if (engine.zoneDef.safeCamp) {
      const sc = engine.zoneDef.safeCamp;
      drawRay(sc.x, sc.y, 380, 0.52);
      if (engine.zoneDef.isRegionOverworld && Math.hypot(engine.px - sc.x, engine.py - sc.y) < 520) {
        const inside = engine.isPlayerInCampSafeZone();
        ctx.save();
        ctx.strokeStyle = inside ? 'rgba(105, 240, 174, 0.42)' : 'rgba(255, 213, 79, 0.24)';
        ctx.lineWidth = inside ? 2.5 : 1.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 280, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
    // 2. Subtle trailing Grace wisp ahead of the hero so you always sense the path across 5600x4200!
    drawRay(engine.px, engine.py, 175, 0.36);

    // 3. Distinct Violet-Cyan Guidance Wisp ONLY when the player has manually accepted & tracked a Side Quest!
    const sideTarget = getSideQuestGuidanceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save);
    if (sideTarget) {
      const sdx = sideTarget.x - engine.px;
      const sdy = sideTarget.y - engine.py;
      const sdist = Math.hypot(sdx, sdy);
      if (sdist >= 100) {
        const ang = Math.atan2(sdy, sdx);
        const len = Math.min(165, sdist - 44);
        ctx.save();
        ctx.translate(engine.px, engine.py);
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(26, 0, len, 0);
        grad.addColorStop(0, 'rgba(128, 216, 255, 0)');
        grad.addColorStop(0.3, 'rgba(179, 136, 255, 0.44)');
        grad.addColorStop(0.75, 'rgba(0, 229, 255, 0.38)');
        grad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        // Small cyan-violet arrowhead at the tip of the side-quest stream
        ctx.fillStyle = 'rgba(128, 216, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(len + 6, 0);
        ctx.lineTo(len - 4, -5);
        ctx.lineTo(len - 4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawTelegraphs(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    for (const t of engine.telegraphs) {
      if (t.elapsed < 0) continue; // Staggered Phase 2 delayed wave — not visible yet!
      if (inView && !inView(t.x, t.y, t.maxRadius ?? t.radius + 60)) continue;
      const ratio = Math.min(1, t.elapsed / t.duration);
      ctx.save();
      if (t.kind === 'ring') {
        const curR = t.radius + ((t.maxRadius ?? 420) - t.radius) * ratio;
        this.vfx.drawSerratedShockwaveRing(ctx, t.x, t.y, curR, t.color, t.label);
      } else if (t.kind === 'circle' || t.kind === 'fist') {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(229, 57, 53, 0.28)';
        ctx.fill();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * ratio, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 82, 82, 0.42)';
        ctx.fill();
        if (t.kind === 'fist') {
          ctx.fillStyle = '#ff8a80';
          ctx.font = 'bold 18px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('v  v  v', t.x, t.y + 6);
        }
      } else if (t.kind === 'oval') {
        const rx = t.radius;
        const ry = t.radiusY ?? t.radius * 0.7;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 82, 82, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#ff8a80';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, rx * ratio, ry * ratio, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 82, 82, 0.44)';
        ctx.fill();
      } else if (t.kind === 'cone') {
        const baseA = t.angle ?? 0;
        const spread = t.arcSpread ?? 1;
        const startA = baseA - spread / 2;
        const endA = baseA + spread / 2;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, t.radius, startA, endA);
        ctx.closePath();
        ctx.fillStyle = 'rgba(210, 18, 42, 0.38)';
        ctx.fill();
        ctx.strokeStyle = '#ff8a80';
        ctx.lineWidth = 4;
        ctx.stroke();
        // Expanding inner danger fill
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, t.radius * ratio, startA, endA);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 23, 68, 0.42)';
        ctx.fill();
        // Scrolling crisp white-red chevron arrows (`> > >`) inside Cerberus's cone (exact SOUL signature!)
        ctx.fillStyle = '#fff5f5';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        for (const frac of [-0.26, 0, 0.26]) {
          const a = baseA + frac * spread;
          const dist = 95 + ((engine.time * 180) % (t.radius - 130));
          ctx.save();
          ctx.translate(t.x + Math.cos(a) * dist, t.y + Math.sin(a) * dist);
          ctx.rotate(a);
          ctx.fillText('>', 0, 6);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  private drawLootDrops(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    for (const l of engine.loot) {
      if (inView && !inView(l.x, l.y, 80)) continue;
      const bob = Math.sin(engine.time * 5 + l.bobPhase) * 4;
      const col = RARITY_COLORS[l.rarity];
      ctx.save();
      if (l.kind === 'gear') {
        // Pre-baked vertical RPG loot pillar (zero per-frame gradient allocation!)
        ctx.globalAlpha = 0.62;
        ctx.drawImage(this.getLootBeamSprite(col), l.x - 8, l.y - 130, 16, 130);
        ctx.globalAlpha = 1;

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(l.x, l.y + bob, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw crisp 32-bit pixel-art icon of the dropped item floating right inside its loot beam!
        if (l.item) {
          const url = getItemIconUrl(l.item);
          let img = this.sprites[url];
          if (!img) {
            img = new Image();
            img.src = url;
            this.sprites[url] = img;
          }
          if (this.isImgReady(img)) {
            ctx.drawImage(img, l.x - 18, l.y - 18 + bob, 36, 36);
          }
        }
      } else if (l.kind === 'ash') {
        // Pre-baked spectral cyan-violet Spirit Ash pillar + crisp crystal soul gem (no slow per-frame emoji text!)
        const ashCol = l.rarity === 'legendary' ? '#ffd54f' : l.rarity === 'epic' ? '#e040fb' : '#40c4ff';
        ctx.globalAlpha = 0.65;
        ctx.drawImage(this.getLootBeamSprite(ashCol), l.x - 9, l.y - 125, 18, 125);
        ctx.globalAlpha = 1;

        ctx.drawImage(this.getGlowSprite('rgba(128, 216, 255, 0.55)'), l.x - 24, l.y - 24 + bob, 48, 48);
        ctx.fillStyle = 'rgba(22, 34, 62, 0.92)';
        ctx.beginPath();
        ctx.arc(l.x, l.y + bob, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ashCol;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Crisp glowing spectral spirit-ash diamond flame (fast Canvas path instead of slow iOS emoji font!)
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.moveTo(l.x, l.y + bob - 8);
        ctx.lineTo(l.x + 6, l.y + bob);
        ctx.lineTo(l.x, l.y + bob + 7);
        ctx.lineTo(l.x - 6, l.y + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = ashCol;
        ctx.fillRect(l.x - 2, l.y + bob - 2, 4, 4);
      } else if (l.kind === 'gold') {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(l.x, l.y + bob, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff8f00';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (l.kind === 'potion') {
        ctx.fillStyle = '#ef5350';
        ctx.fillRect(l.x - 5, l.y - 6 + bob, 10, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(l.x - 3, l.y - 10 + bob, 6, 4);
      } else if (l.kind === 'chicken_leg') {
        ctx.fillStyle = '#d87a30';
        ctx.beginPath();
        ctx.ellipse(l.x, l.y + bob, 9, 6, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff8e1';
        ctx.fillRect(l.x + 6, l.y + 1 + bob, 7, 4);
      }
      ctx.restore();
    }
  }

  private drawStoryNodes(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const nodes = getActiveStoryNodesForZone(engine.save, engine.zoneDef.id);
    if (nodes.length === 0) return;
    const zh = engine.save.settings.language === 'zh';
    for (const n of nodes) {
      const bob = Math.sin(engine.time * 4.5 + n.x * 0.01) * 5;
      ctx.save();
      // Sky-high quest light beam so players spot story materials easily across the 5600x4200 map!
      const beam = ctx.createLinearGradient(n.x, n.y - 165, n.x, n.y);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(1, n.color);
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = beam;
      ctx.fillRect(n.x - 10, n.y - 165, 20, 165);
      ctx.globalAlpha = 1;

      // Ground magic circle
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y + 8, 22 + Math.sin(engine.time * 5) * 3, 10, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Floating pixel crystal / herb relic
      ctx.translate(n.x, n.y - 10 + bob);
      ctx.fillStyle = n.color;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Renders live interactive Main Story set-pieces in the world (Rune Obelisks, Hold-the-Altar Circle, Sacred Braziers!) */
  private drawStoryTrialsWorld(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const tr = engine.activeTrial;
    if (!tr) return;
    if (tr.id === 'ch2_runes') {
      const lit = tr.litPillars ?? [];
      const pillars = STORY_TRIAL_LAYOUT.ch2_runes.pillars;
      // Glowing harmonic beam connecting already-lit obelisks!
      if (lit.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i < lit.length; i++) {
          const pl = pillars[lit[i]];
          if (i === 0) ctx.moveTo(pl.x, pl.y - 24);
          else ctx.lineTo(pl.x, pl.y - 24);
        }
        ctx.stroke();
        ctx.restore();
      }
      for (const p of pillars) {
        const isLit = lit.includes(p.idx);
        const pulse = 0.7 + Math.sin(engine.time * 5 + p.idx) * 0.25;
        ctx.save();
        ctx.translate(p.x, p.y);
        // Base circle
        ctx.strokeStyle = isLit ? p.color : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = isLit ? 4 : 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 8, 36, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Tall carved granite obelisk
        ctx.fillStyle = isLit ? '#37474f' : '#263238';
        ctx.fillRect(-16, -62, 32, 70);
        ctx.fillStyle = isLit ? p.color : '#607d8b';
        ctx.fillRect(-12, -56, 24, 14);
        if (isLit) {
          ctx.fillStyle = `rgba(255, 245, 157, ${pulse})`;
          ctx.fillRect(-4, -36, 8, 36);
        }
        ctx.restore();
      }
    } else if (tr.id === 'ch3_altar') {
      const cfg = STORY_TRIAL_LAYOUT.ch3_altar;
      const pct = Math.min(1, (tr.holdProgress ?? 0) / cfg.durationSec);
      const inside = Math.hypot(engine.px - cfg.x, engine.py - cfg.y) <= cfg.radius;
      ctx.save();
      // Giant Golden Ritual Ring!
      ctx.fillStyle = inside ? 'rgba(255, 213, 79, 0.14)' : 'rgba(255, 138, 101, 0.1)';
      ctx.beginPath();
      ctx.arc(cfg.x, cfg.y, cfg.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = inside ? '#ffd54f' : '#ff8a65';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(cfg.x, cfg.y, cfg.radius, engine.time * 0.6, engine.time * 0.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Live progress arc!
      if (pct > 0.01) {
        ctx.strokeStyle = '#69f0ae';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cfg.x, cfg.y, cfg.radius - 10, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }
      // Central War Drum Brazier
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(cfg.x - 22, cfg.y - 18, 44, 28);
      ctx.fillStyle = tr.holdActive ? '#ff9100' : '#ffd54f';
      ctx.fillRect(cfg.x - 14, cfg.y - 30 - pct * 22, 28, 18 + pct * 22);
      ctx.restore();
    } else if (tr.id === 'ch4_braziers') {
      const lit = tr.litBraziers ?? [];
      for (const br of STORY_TRIAL_LAYOUT.ch4_braziers.braziers) {
        const isLit = lit.includes(br.idx);
        ctx.save();
        ctx.translate(br.x, br.y);
        ctx.strokeStyle = isLit ? '#ffea00' : '#ff6d00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 10, 42, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#262030';
        ctx.fillRect(-18, -22, 36, 30);
        ctx.fillStyle = '#4a3d5c';
        ctx.fillRect(-24, -30, 48, 12);
        if (isLit) {
          const fl = Math.sin(engine.time * 16 + br.idx) * 8;
          ctx.fillStyle = '#ff6d00';
          ctx.fillRect(-16, -72 - fl, 32, 44 + fl);
          ctx.fillStyle = '#ffea00';
          ctx.fillRect(-8, -58 - fl * 0.5, 16, 30 + fl * 0.5);
        }
        ctx.restore();
      }
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, p: PropObject, time: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, p.radius * 0.9, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.kind === 'tent') {
      ctx.fillStyle = '#d7c3a1';
      ctx.beginPath();
      ctx.moveTo(p.x - 48, p.y + 18);
      ctx.lineTo(p.x - 6, p.y - 52);
      ctx.lineTo(p.x + 48, p.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#3e2723';
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y + 18);
      ctx.lineTo(p.x - 4, p.y - 16);
      ctx.lineTo(p.x + 12, p.y + 18);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'campfire') {
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(p.x - 16, p.y - 2, 32, 8);
      const flick = Math.sin(time * 16) * 5;
      ctx.fillStyle = '#ff6d00';
      ctx.beginPath();
      ctx.moveTo(p.x - 13, p.y + 2);
      ctx.lineTo(p.x, p.y - 30 - flick);
      ctx.lineTo(p.x + 13, p.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffee58';
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y + 2);
      ctx.lineTo(p.x, p.y - 18 - flick * 0.6);
      ctx.lineTo(p.x + 7, p.y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'bounty_board') {
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(p.x - 28, p.y - 44, 56, 40);
      ctx.fillRect(p.x - 22, p.y - 4, 8, 22);
      ctx.fillRect(p.x + 14, p.y - 4, 8, 22);
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 3;
      ctx.strokeRect(p.x - 28, p.y - 44, 56, 40);
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(p.x - 11, p.y - 36, 22, 24);
      ctx.fillStyle = '#d32f2f';
      ctx.fillRect(p.x - 3, p.y - 33, 6, 4);
      ctx.fillStyle = '#263238';
      ctx.fillRect(p.x - 5, p.y - 28, 10, 10);
    } else if (p.kind === 'npc_bramble') {
      const brImg = this.sprites.npc_bramble;
      if (this.isImgReady(brImg)) {
        const h = 70;
        const w = h * (brImg.naturalWidth / brImg.naturalHeight);
        ctx.drawImage(brImg, p.x - w / 2, p.y - h + 14, w, h);
      }
      ctx.fillStyle = '#0e0b14';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Bramble', p.x + 1, p.y - 57);
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('Bramble', p.x, p.y - 58);
    } else if (p.kind === 'forge_anvil') {
      ctx.fillStyle = '#37474f';
      ctx.fillRect(p.x - 20, p.y - 12, 40, 14);
      ctx.fillStyle = '#78909c';
      ctx.fillRect(p.x - 18, p.y - 12, 36, 4);
      ctx.fillStyle = '#263238';
      ctx.fillRect(p.x - 10, p.y + 2, 20, 10);
      ctx.fillStyle = '#ffab00';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FORGE', p.x, p.y - 18);
    } else if (p.kind === 'tree_pine' || p.kind === 'tree_autumn' || p.kind === 'tree_cherry') {
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(p.x - 9, p.y - 16, 18, 28);
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(p.x - 5, p.y - 16, 6, 26);

      const dark =
        p.kind === 'tree_pine'
          ? '#183d20'
          : p.kind === 'tree_autumn'
            ? '#8c2208'
            : '#9c144e';
      const mid =
        p.kind === 'tree_pine'
          ? '#2c6832'
          : p.kind === 'tree_autumn'
            ? '#df4c00'
            : '#e9417a';
      const hi =
        p.kind === 'tree_pine'
          ? '#5cb85c'
          : p.kind === 'tree_autumn'
            ? '#ffb300'
            : '#f8bbd0';

      const r = p.radius;
      const puffs = [
        { dx: -r * 0.55, dy: -26, rad: r * 0.62, c: dark },
        { dx: r * 0.55, dy: -24, rad: r * 0.6, c: dark },
        { dx: 0, dy: -42, rad: r * 0.78, c: dark },
        { dx: -r * 0.42, dy: -32, rad: r * 0.54, c: mid },
        { dx: r * 0.42, dy: -30, rad: r * 0.52, c: mid },
        { dx: 0, dy: -46, rad: r * 0.68, c: mid },
        { dx: -r * 0.24, dy: -50, rad: r * 0.4, c: hi },
        { dx: r * 0.2, dy: -42, rad: r * 0.32, c: hi },
      ];
      for (const pf of puffs) {
        ctx.fillStyle = pf.c;
        ctx.beginPath();
        ctx.arc(p.x + pf.dx, p.y + pf.dy, pf.rad, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'pillar_earth' || p.kind === 'pillar_water' || p.kind === 'scarab_statue') {
      ctx.fillStyle = p.kind === 'pillar_water' ? '#dcedc8' : '#b89b6a';
      ctx.fillRect(p.x - 18, p.y - 54, 36, 62);
      ctx.strokeStyle = p.kind === 'pillar_water' ? '#26a69a' : '#5d4037';
      ctx.lineWidth = 3;
      ctx.strokeRect(p.x - 18, p.y - 54, 36, 62);
      if (p.kind === 'scarab_statue') {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 34, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'brazier') {
      ctx.fillStyle = '#37474f';
      ctx.fillRect(p.x - 14, p.y - 18, 28, 24);
      ctx.fillStyle = '#ff6d00';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 24, 12 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'pot_of_gold') {
      ctx.fillStyle = '#263238';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6, 14, Math.PI, 0);
      ctx.fill();
    } else if (p.kind === 'bush') {
      ctx.fillStyle = '#2b6c2e';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#66bb6a';
      ctx.beginPath();
      ctx.arc(p.x - 6, p.y - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7043';
      ctx.fillRect(p.x + 4, p.y - 8, 4, 4);
      ctx.fillRect(p.x - 8, p.y - 4, 4, 4);
    }
    ctx.restore();
  }

  private drawPushBlock(
    ctx: CanvasRenderingContext2D,
    b: { x: number; y: number; size: number; locked: boolean }
  ): void {
    const half = b.size / 2;
    ctx.save();
    ctx.fillStyle = b.locked ? '#d4a657' : '#9c7c5c';
    ctx.fillRect(b.x - half, b.y - half, b.size, b.size);
    ctx.strokeStyle = b.locked ? '#fff59d' : '#4e342e';
    ctx.lineWidth = 4;
    ctx.strokeRect(b.x - half, b.y - half, b.size, b.size);
    ctx.strokeStyle = b.locked ? '#ff6f00' : '#3e2723';
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x - 12, b.y - 12, 24, 24);
    ctx.restore();
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    time: number,
    playerLevel = 1,
    isStoryTarget = false,
    minionEnraged = false
  ): void {
    ctx.save();
    if (minionEnraged) {
      // Glowing crimson Phase 2 Bloodlust ring under enraged Boss minions (小雞 & 小樹人)!
      ctx.strokeStyle = 'rgba(255, 23, 68, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.65, e.radius * 1.15, e.radius * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Elden Ring Field Sentinel Danger Perimeter & Menacing Aura!
    if (e.isSentinel) {
      const under = playerLevel < (e.sentinelLevel ?? 20) - 3;
      const sightR = e.sentinelSize === 'major' ? 295 : 270;
      if (under && !e.alerted) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 23, 68, 0.24)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, sightR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      const auraR = e.radius * (e.sentinelSize === 'major' ? 1.8 : 1.55);
      const aura = ctx.createRadialGradient(e.x, e.y, e.radius * 0.2, e.x, e.y, auraR);
      aura.addColorStop(0, under ? 'rgba(255, 23, 68, 0.45)' : 'rgba(255, 193, 7, 0.36)');
      aura.addColorStop(0.6, 'rgba(156, 39, 176, 0.22)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.radius * 0.72, e.radius * 0.9, e.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(time * (e.isDragon ? 5.5 : e.isSentinel ? 6 : 9) + e.x * 0.1) * (e.isDragon ? 6.5 : e.isSentinel ? 4.2 : 3.2);
    ctx.translate(e.x, e.y + bob);

    // Surviving Wild Dragons & Pre-Boss Fire/Thunder Dragons — rendered with crisp 32-bit Nano-Banana PNG sprites!
    if (e.isDragon) {
      ctx.save();
      const isThunder = e.dragonElement === 'thunder';
      const auraCol = isThunder ? 'rgba(64, 196, 255, 0.48)' : 'rgba(255, 87, 34, 0.48)';
      ctx.drawImage(this.getGlowSprite(auraCol), -e.radius * 2.3, -e.radius * 2.3, e.radius * 4.6, e.radius * 4.6);
      const dImg = isThunder ? this.sprites.dragon_thunder : this.sprites.dragon_fire;
      if (this.isImgReady(dImg)) {
        const breath = 1 + Math.sin(time * 5.2 + e.x * 0.03) * 0.035;
        ctx.scale(breath, 2 - breath);
        const size = e.radius >= 50 ? 220 : 196;
        const aspect = dImg.naturalWidth / dImg.naturalHeight;
        const w = aspect >= 1 ? size : size * aspect;
        const h = aspect >= 1 ? size / aspect : size;
        this.drawSpriteWithHitFlash(ctx, dImg, -w / 2, -h / 2 - 12, w, h, e.hitFlash);
      } else {
        if (Math.cos(e.facing) > 0.15) ctx.scale(-1, 1);
        const isGuard = e.kind === 'dragon_fire_guard' || e.kind === 'dragon_thunder_guard';
        drawPixelDragonSprite(ctx, e.dragonElement || 'fire', time, isGuard ? 1.18 : 1.08, e.hitFlash, Boolean(e.alerted));
      }
      ctx.restore();
    } else {
    // Map Field Sentinels to iconic imposing pixel sprites (Major = hulking Guardian, Minor = Spirit Warden)!
    const spriteLookup =
      e.kind === 'sentinel_major_1'
        ? 'green_guardian'
        : e.kind === 'sentinel_major_2'
          ? 'whirlwind_elite'
          : e.kind === 'sentinel_major_3'
            ? 'earth_golem_elite'
            : e.kind === 'sentinel_major_4'
              ? 'fire_imp'
              : e.kind.startsWith('sentinel_minor_')
                ? e.kind.endsWith('_4')
                  ? 'fire_imp'
                  : 'whirlwind_elite'
                : e.kind;
    const spr = this.sprites[spriteLookup];
    if (this.isImgReady(spr)) {
      ctx.save();
      if (Math.cos(e.facing) < -0.1) ctx.scale(-1, 1);
      const size = e.isSentinel
        ? e.sentinelSize === 'major'
          ? 126
          : 88
        : e.kind === 'mist_reaper'
          ? 112
          : e.kind === 'mist_scorpion'
            ? 104
            : e.kind === 'mist_jackal'
              ? 88
              : e.kind === 'earth_golem_elite'
          ? 96
          : e.kind === 'whirlwind_elite'
            ? 84
            : e.kind === 'green_guardian'
              ? 78
              : e.kind === 'fire_imp'
                ? 70
                : e.kind.startsWith('leprechaun')
                  ? 64
                  : 50;
      const aspect = spr.naturalWidth / spr.naturalHeight;
      const w = aspect >= 1 ? size : size * aspect;
      const h = aspect >= 1 ? size / aspect : size;
      this.drawSpriteWithHitFlash(ctx, spr, -w / 2, -h / 2 - 8, w, h, e.hitFlash);
      // Floating Spirit Guardian Halo Crown for Field Sentinels!
      if (e.isSentinel) {
        ctx.strokeStyle = e.sentinelSize === 'major' ? '#ff1744' : '#e040fb';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.52, e.sentinelSize === 'major' ? 24 : 16, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.kind === 'slime') {
      // Layered pixel-art bouncy jelly slime with specular shine & eyes!
      const sq = 1 + Math.sin(time * 8) * 0.08;
      ctx.scale(sq, 1 / sq);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#2e7d32';
      ctx.fillRect(-16, -10, 32, 20);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#66bb6a';
      ctx.fillRect(-13, -14, 26, 20);
      ctx.fillStyle = '#c8e6c9';
      ctx.fillRect(-9, -11, 7, 5);
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(-7, -3, 4, 5);
      ctx.fillRect(4, -3, 4, 5);
    } else if (e.kind === 'boar') {
      // Pixel-art tusked wild boar
      if (Math.cos(e.facing) < 0) ctx.scale(-1, 1);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#5d4037';
      ctx.fillRect(-18, -12, 36, 22);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-14, -14, 26, 12);
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(15, 0, 7, 4); // ivory tusk
      ctx.fillStyle = '#ff5252';
      ctx.fillRect(9, -6, 4, 4);
    } else if (e.kind === 'whirlwind_elite') {
      // Armored horned marauder with spinning twin axes!
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#4a148c';
      ctx.fillRect(-16, -16, 32, 32);
      ctx.fillStyle = '#78909c';
      ctx.fillRect(-12, -24, 24, 14);
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(-18, -28, 7, 6);
      ctx.fillRect(11, -28, 7, 6);
      ctx.fillStyle = '#ffeb3b';
      ctx.fillRect(-7, -18, 4, 4);
      ctx.fillRect(3, -18, 4, 4);
      if (e.whirlwindTimer && e.whirlwindTimer > 0) {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 22, time * 16, time * 16 + Math.PI * 1.5);
        ctx.stroke();
      }
    } else if (e.kind === 'earth_golem_elite') {
      // Hulking Scarab Sentinel sandstone golem
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#8d6338';
      ctx.fillRect(-26, -28, 52, 52);
      ctx.fillStyle = '#c49654';
      ctx.fillRect(-20, -24, 40, 26);
      ctx.fillStyle = '#558b2f';
      ctx.fillRect(-24, -28, 16, 9);
      ctx.fillStyle = '#ffab00';
      ctx.fillRect(-10, -14, 7, 6);
      ctx.fillRect(4, -14, 7, 6);
    } else if (e.kind === 'water_spirit') {
      // Glowing crystalline water wisp
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      g.addColorStop(0, '#e0f7fa');
      g.addColorStop(0.55, '#00bcd4');
      g.addColorStop(1, 'rgba(0,188,212,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -4, 4, 5);
      ctx.fillRect(3, -4, 4, 5);
    } else {
      // Rainbow Leprechauns!
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#2e7d32';
      ctx.fillRect(-12, -12, 24, 24);
      ctx.fillStyle = '#ff9800';
      ctx.fillRect(-9, -4, 18, 8);
      ctx.fillStyle = '#1b5e20';
      ctx.fillRect(-14, -24, 28, 12);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-5, -18, 10, 5);
    }
    }

    // Crisp mini HP bar above enemy (wider & crimson-bordered for Dragons & Field Sentinels!)
    const bw = e.isDragon ? 84 : e.isSentinel ? Math.max(66, e.radius * 2.0) : Math.max(34, e.radius * 1.7);
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    const barY = e.isDragon ? -e.radius - 42 : e.isSentinel ? -e.radius - 30 : -e.radius - 22;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(-bw / 2, barY, bw, e.isDragon || e.isSentinel ? 8 : 6);
    ctx.fillStyle = e.isDragon
      ? e.dragonElement === 'thunder'
        ? '#40c4ff'
        : '#ff5722'
      : e.isSentinel
        ? '#d500f9'
        : e.isElite
          ? '#ffab00'
          : '#ef5350';
    ctx.fillRect(-bw / 2 + 1, barY + 1, (bw - 2) * hpRatio, e.isDragon || e.isSentinel ? 6 : 4);
    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
    ctx.save();
    const altZ = b.z ?? 0;
    const isAirborne = Boolean(b.airborneTimer && b.airborneTimer > 0);

    // ===== DRAGON KING 3-SECOND SKY ASCENT & PULSING RED METEOR WARNING ZONE =====
    if (isAirborne) {
      const tx = b.airborneTargetX ?? b.x;
      const ty = b.airborneTargetY ?? b.y;
      const totalDur = b.airborneMaxDuration ?? 3.0;
      const progress = Math.max(0, Math.min(1, 1 - (b.airborneTimer ?? 0) / totalDur));
      const zoneR = b.enraged ? 260 : 225;
      const locked = (b.airborneTimer ?? 0) <= 1.45;
      const pulse = 0.72 + Math.sin(time * (locked ? 18 : 9)) * 0.28;

      ctx.save();
      // Massive Crimson Red Danger Circle on the floor so player can dodge!
      ctx.beginPath();
      ctx.arc(tx, ty, zoneR, 0, Math.PI * 2);
      ctx.fillStyle = locked ? `rgba(255, 18, 42, ${0.28 + pulse * 0.14})` : 'rgba(229, 32, 48, 0.22)';
      ctx.fill();
      ctx.strokeStyle = locked ? '#ff1744' : '#ff5252';
      ctx.lineWidth = locked ? 6 : 4;
      ctx.stroke();

      // Expanding inner red countdown fill ring (reaches edge right at 0.0s impact!)
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(12, zoneR * progress), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 23, 68, 0.36)';
      ctx.fill();
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Rotating dashed danger reticle + crosshairs
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(tx, ty, zoneR * 0.72, time * 2.4, time * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(tx - zoneR * 0.88, ty);
      ctx.lineTo(tx + zoneR * 0.88, ty);
      ctx.moveTo(tx, ty - zoneR * 0.88);
      ctx.lineTo(tx, ty + zoneR * 0.88);
      ctx.stroke();

      // Aerial dragon shadow shrinking when high, expanding fast on dive!
      const shadowScale = Math.max(0.35, 1.1 - altZ / 560);
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 16, b.radius * 1.15 * shadowScale, b.radius * 0.52 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Blazing comet dive beam during the final 0.4s meteor slam!
      if ((b.airborneTimer ?? 0) < 0.42) {
        const beamGrad = ctx.createLinearGradient(tx, ty - altZ - 180, tx, ty);
        beamGrad.addColorStop(0, 'rgba(255, 234, 0, 0)');
        beamGrad.addColorStop(0.55, 'rgba(255, 87, 34, 0.65)');
        beamGrad.addColorStop(1, 'rgba(255, 23, 68, 0.92)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(tx - 62, ty - altZ - 180, 124, altZ + 180);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.72, b.radius * 1.08, b.radius * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ===== DRAGON KING FLOATING LIGHTNING SPEARS (3-4 SPEARS BESIDE FLANKS + VERTICAL FORWARD WARNING RAILS!) =====
    if (b.id === 'dragon_king' && b.lightningSpears && b.lightningSpears.length > 0) {
      for (let idx = 0; idx < b.lightningSpears.length; idx++) {
        const sp = b.lightningSpears[idx];
        if (sp.launched) continue;
        const sx = b.x + sp.offsetX;
        const sy = b.y + sp.offsetY - altZ;
        const chargeRatio = Math.max(0, Math.min(1, 1 - sp.chargeTimer / Math.max(0.1, sp.maxCharge)));
        const hover = Math.sin(time * 12 + idx * 1.4) * 5;

        ctx.save();
        // 1. Bright glowing straight VERTICAL FORWARD warning rail (`垂直向前`)!
        const railGrad = ctx.createLinearGradient(sx, sy, sx, sy + 920);
        railGrad.addColorStop(0, `rgba(64, 196, 255, ${0.28 + chargeRatio * 0.55})`);
        railGrad.addColorStop(0.65, `rgba(255, 234, 0, ${0.18 + chargeRatio * 0.35})`);
        railGrad.addColorStop(1, 'rgba(64, 196, 255, 0)');
        ctx.fillStyle = railGrad;
        ctx.fillRect(sx - (8 + chargeRatio * 8), sy, (8 + chargeRatio * 8) * 2, 920);
        ctx.strokeStyle = chargeRatio > 0.7 ? '#ffea00' : 'rgba(128, 216, 255, 0.85)';
        ctx.lineWidth = chargeRatio > 0.7 ? 3 : 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 920);
        ctx.stroke();
        ctx.setLineDash([]);

        // 2. Floating crackling Lightning Spear (`雷電矛`) pointing straight vertically downward!
        ctx.translate(sx, sy + hover);
        ctx.drawImage(this.getGlowSprite('rgba(64, 196, 255, 0.72)'), -42, -42, 84, 84);
        // Spear shaft (golden-azure lightning core)
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(-5, -36, 10, 62);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -32, 4, 54);
        // Golden lightning cross-guard + barbed downward spearhead
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(-13, 14, 26, 6);
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.moveTo(-11, 20);
        ctx.lineTo(0, 44);
        ctx.lineTo(11, 20);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Crackling electric zig-zag sparks around the charging spear!
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let z = 0; z < 4; z++) {
          const zx = (Math.sin(time * 28 + idx * 5 + z * 2.1) > 0 ? 1 : -1) * (10 + (z % 2) * 8);
          const zy = -28 + z * 18;
          if (z === 0) ctx.moveTo(zx, zy);
          else ctx.lineTo(zx, zy);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // ===== BLOOD LORD MOGHR: BUBBLING CRIMSON BLOOD POOLS & NIHIL RITUAL BLOOD VORTEX VFX! =====
    if (b.bloodPools && b.bloodPools.length > 0) {
      ctx.save();
      for (let i = 0; i < b.bloodPools.length; i++) {
        const pool = b.bloodPools[i];
        const fade = Math.min(1, pool.ttl / 1.2);
        const pulse = 1 + Math.sin(time * 7 + i * 1.9) * 0.05;
        ctx.globalAlpha = fade * 0.82;
        ctx.fillStyle = 'rgba(130, 8, 22, 0.72)';
        ctx.beginPath();
        ctx.ellipse(pool.x, pool.y, pool.radius * pulse, pool.radius * 0.76 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Bubbling bright crimson blood-boil rings & rising blood sparks!
        for (let bb = 0; bb < 3; bb++) {
          const bph = (time * 1.9 + i * 0.37 + bb * 0.33) % 1;
          const bx = pool.x + Math.cos(i * 2.1 + bb * 2.4) * (pool.radius * 0.48);
          const by = pool.y + Math.sin(i * 1.7 + bb * 2.1) * (pool.radius * 0.34);
          ctx.strokeStyle = 'rgba(255, 82, 82, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 4 + bph * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ff1744';
          ctx.fillRect(Math.round(bx) - 2, Math.round(by - bph * 28), 4, 5);
        }
      }
      ctx.restore();
    }
    if (b.bloodRitualTimer && b.bloodRitualTimer > 0) {
      ctx.save();
      ctx.drawImage(this.getGlowSprite('rgba(213, 0, 0, 0.68)'), b.x - 190, b.y - 190, 380, 380);
      for (let r = 0; r < 3; r++) {
        const ang = time * (3.2 + r) * (r % 2 === 0 ? 1 : -1);
        ctx.strokeStyle = r === 0 ? '#ff1744' : '#ffab40';
        ctx.lineWidth = 4 - r * 0.8;
        ctx.setLineDash([18, 12]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, 95 + r * 38, ang, ang + Math.PI * 1.65);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // ===== NINE-TAIL MOON FOX: SHIMMERING MIRAGE ILLUSION CLONES (九尾幻術・分身幻影!) =====
    if (b.mirageClones && b.mirageClones.length > 0) {
      const foxImg = this.sprites.moon_fox;
      for (let ci = 0; ci < b.mirageClones.length; ci++) {
        const cl = b.mirageClones[ci];
        const fade = Math.min(1, cl.ttl / 0.8);
        const bobCl = Math.sin(time * 6 + ci * 2.1) * 5;
        ctx.save();
        ctx.globalAlpha = fade * (0.62 + Math.sin(time * 10 + ci) * 0.14);
        // Rotating crimson-violet Moon Illusion Sigil under each clone!
        ctx.drawImage(this.getGlowSprite('rgba(245, 0, 87, 0.45)'), cl.x - 95, cl.y - 95, 190, 190);
        ctx.strokeStyle = '#ff80ab';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y + 42, 66, 28, 0, time * 2.2, time * 2.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(cl.x, cl.y + bobCl);
        if (Math.cos(cl.facing) > 0.15) ctx.scale(-1, 1);
        if (this.isImgReady(foxImg)) {
          const aspect = foxImg.naturalWidth / foxImg.naturalHeight;
          const sz = 205;
          const w = aspect >= 1 ? sz : sz * aspect;
          const h = aspect >= 1 ? sz / aspect : sz;
          ctx.drawImage(foxImg, -w / 2, -h / 2 - 12, w, h);
        } else {
          drawMoonFoxBoss(ctx, time, 0, false);
        }
        ctx.restore();
      }
    }

    // ===== ORIGINAL SIGNATURE BOSS VFX: FROST PILLARS, CRYPT SOUL-CHAIN, GRIFFIN TORNADOES, PHARAOH ROTATING SOLAR BEAM, AHRI FOXFIRE! =====
    if (b.frostPillars && b.frostPillars.length > 0) {
      ctx.save();
      for (const fp of b.frostPillars) {
        const pulse = 0.85 + Math.sin(time * 20) * 0.15;
        ctx.drawImage(this.getGlowSprite('rgba(0, 229, 255, 0.58)'), fp.x - 44, fp.y - 44, 88, 88);
        ctx.fillStyle = '#80d8ff';
        ctx.beginPath();
        ctx.moveTo(fp.x, fp.y - 34 * pulse);
        ctx.lineTo(fp.x + 15, fp.y + 8);
        ctx.lineTo(fp.x - 15, fp.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fp.x - 3, fp.y - 22, 6, 22);
      }
      ctx.restore();
    }
    if (b.cryptChain) {
      const cc = b.cryptChain;
      const tipX = b.x + (cc.targetX - b.x) * cc.progress;
      const tipY = b.y + (cc.targetY - b.y) * cc.progress;
      ctx.save();
      ctx.strokeStyle = cc.hooked ? '#ff1744' : '#d50000';
      ctx.lineWidth = 7;
      ctx.setLineDash([14, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // BLACK BLADE CRYPT WARDEN ULTIMATE: 💀 命定之死・萬刃劍獄 (Destined Death Crimson-Black Blade-Storm Sphere!)
    if (b.deathDome) {
      const dd = b.deathDome;
      ctx.save();
      ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.56)'), dd.x - dd.radius * 1.25, dd.y - dd.radius * 1.25, dd.radius * 2.5, dd.radius * 2.5);
      // Dark obsidian-crimson dome fill
      ctx.fillStyle = 'rgba(20, 4, 10, 0.52)';
      ctx.beginPath();
      ctx.arc(dd.x, dd.y, dd.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(dd.x, dd.y, dd.radius * 0.84, time * 4, time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // 14 rapid crisscrossing Destined Death crimson-black blade slashes inside the dome!
      for (let s = 0; s < 14; s++) {
        const a1 = time * 5.2 + s * 1.37;
        const a2 = a1 + 2.1 + Math.sin(time * 9 + s) * 0.6;
        const r1 = dd.radius * (0.25 + ((s * 37) % 70) / 100);
        ctx.strokeStyle = s % 3 === 0 ? '#0d0306' : s % 3 === 1 ? '#ff1744' : '#ffab40';
        ctx.lineWidth = s % 3 === 0 ? 7 : 3.5;
        ctx.beginPath();
        ctx.moveTo(dd.x + Math.cos(a1) * r1, dd.y + Math.sin(a1) * r1);
        ctx.lineTo(dd.x + Math.cos(a2) * dd.radius * 0.94, dd.y + Math.sin(a2) * dd.radius * 0.94);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (b.tornadoes && b.tornadoes.length > 0) {
      ctx.save();
      for (let ti = 0; ti < b.tornadoes.length; ti++) {
        const tor = b.tornadoes[ti];
        ctx.drawImage(this.getGlowSprite('rgba(128, 216, 255, 0.45)'), tor.x - tor.radius * 1.4, tor.y - tor.radius * 1.4, tor.radius * 2.8, tor.radius * 2.8);
        for (let ring = 0; ring < 4; ring++) {
          const r = 16 + ring * 13;
          const ang = time * (9 + ring * 2) + ti;
          ctx.strokeStyle = ring % 2 === 0 ? '#e0f7fa' : '#ffd54f';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(tor.x, tor.y - ring * 14, r, r * 0.45, 0, ang, ang + Math.PI * 1.4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (b.solarBeam) {
      const sb = b.solarBeam;
      const angles = sb.twin ? [sb.angle, sb.angle + Math.PI] : [sb.angle];
      ctx.save();
      ctx.lineCap = 'round';
      for (const ang of angles) {
        const ex = b.x + Math.cos(ang) * sb.length;
        const ey = b.y + Math.sin(ang) * sb.length;
        ctx.strokeStyle = 'rgba(255, 171, 0, 0.42)';
        ctx.lineWidth = 38;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (b.necroSkulls && b.necroSkulls.length > 0) {
      ctx.save();
      for (const sk of b.necroSkulls) {
        ctx.drawImage(this.getGlowSprite('rgba(0, 230, 118, 0.72)'), sk.x - 28, sk.y - 28, 56, 56);
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.arc(sk.x, sk.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8f5e9';
        ctx.fillRect(sk.x - 6, sk.y - 5, 12, 9);
        ctx.fillStyle = '#071a10';
        ctx.fillRect(sk.x - 4, sk.y - 3, 3, 3);
        ctx.fillRect(sk.x + 1, sk.y - 3, 3, 3);
      }
      ctx.restore();
    }
    if (b.foxfireOrbs && b.foxfireOrbs.length > 0) {
      ctx.save();
      for (const fo of b.foxfireOrbs) {
        const fx = b.x + Math.cos(fo.angle) * 74;
        const fy = b.y + Math.sin(fo.angle) * 74;
        ctx.drawImage(this.getGlowSprite('rgba(128, 216, 255, 0.72)'), fx - 26, fy - 26, 52, 52);
        ctx.fillStyle = '#ff80ab';
        ctx.beginPath();
        ctx.arc(fx, fy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ===== NINE-TAIL FOX-TIER PERSONAL ORBITAL CONSTRUCTS FOR ALL BOSSES! =====
    if (b.orbitals && b.orbitals.length > 0) {
      ctx.save();
      for (const ob of b.orbitals) {
        const ox = b.x + Math.cos(ob.angle) * (b.radius + 32);
        const oy = b.y + Math.sin(ob.angle) * (b.radius + 32);
        if (ob.kind === 'ice_sword') {
          ctx.drawImage(this.getGlowSprite('rgba(0, 229, 255, 0.65)'), ox - 24, oy - 24, 48, 48);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ob.angle + Math.PI / 2);
          ctx.fillStyle = '#e1f5fe';
          ctx.fillRect(-3, -18, 6, 30);
          ctx.fillStyle = '#00e5ff';
          ctx.fillRect(-8, 6, 16, 4);
          ctx.restore();
        } else if (ob.kind === 'boulder') {
          ctx.drawImage(this.getGlowSprite('rgba(206, 147, 216, 0.65)'), ox - 26, oy - 26, 52, 52);
          ctx.fillStyle = '#5d4037';
          ctx.beginPath();
          ctx.arc(ox, oy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ce93d8';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (ob.kind === 'blood_star') {
          ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.72)'), ox - 26, oy - 26, 52, 52);
          ctx.fillStyle = '#ff1744';
          ctx.beginPath();
          ctx.arc(ox, oy, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffea00';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (ob.kind === 'scarab') {
          ctx.drawImage(this.getGlowSprite('rgba(255, 234, 0, 0.68)'), ox - 24, oy - 24, 48, 48);
          ctx.fillStyle = '#ffd54f';
          ctx.beginPath();
          ctx.ellipse(ox, oy, 10, 7, ob.angle, 0, Math.PI * 2);
          ctx.fill();
        } else if (ob.kind === 'skull') {
          ctx.drawImage(this.getGlowSprite('rgba(0, 230, 118, 0.72)'), ox - 26, oy - 26, 52, 52);
          ctx.fillStyle = '#e8f5e9';
          ctx.fillRect(ox - 6, oy - 6, 12, 10);
          ctx.fillStyle = '#00e676';
          ctx.fillRect(ox - 4, oy - 3, 3, 3);
          ctx.fillRect(ox + 1, oy - 3, 3, 3);
        } else if (ob.kind === 'feather') {
          ctx.drawImage(this.getGlowSprite('rgba(255, 213, 79, 0.65)'), ox - 22, oy - 22, 44, 44);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ob.angle + 0.7);
          ctx.fillStyle = '#ffea00';
          ctx.fillRect(-3, -14, 6, 26);
          ctx.restore();
        } else if (ob.kind === 'petal') {
          ctx.drawImage(this.getGlowSprite('rgba(255, 128, 171, 0.65)'), ox - 22, oy - 22, 44, 44);
          ctx.fillStyle = '#ff80ab';
          ctx.beginPath();
          ctx.ellipse(ox, oy, 9, 5, ob.angle, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.drawImage(this.getGlowSprite('rgba(77, 208, 225, 0.65)'), ox - 24, oy - 24, 48, 48);
          ctx.strokeStyle = '#e0f7fa';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(ox, oy, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ===== NINE-TAIL FOX-TIER PERSONAL BOSS AURAS FOR EVERY SINGLE BOSS! =====
    if (b.id === 'frost_knight') {
      // Swirling Arctic Blizzard Snowflakes + Frost Rune Ring!
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.55, b.radius * 1.25, b.radius * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let sf = 0; sf < 10; sf++) {
        const sx = b.x + Math.cos(time * 2.1 + sf * 0.63) * (b.radius * 1.35);
        const sy = b.y - b.radius + ((time * 52 + sf * 37) % (b.radius * 2.2));
        ctx.fillStyle = sf % 2 === 0 ? '#ffffff' : '#80d8ff';
        ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
      }
      ctx.restore();
    } else if (b.id === 'beetle_king' && !(b.stunTimer && b.stunTimer > 0)) {
      // Glowing Golden Frontal Carapace Armor Shield Arc (visually teaches Clink mechanic!)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.88)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 14, b.facing - 0.85, b.facing + 0.85);
      ctx.stroke();
      ctx.restore();
    } else if (b.id === 'blood_lord') {
      // Spinning Crimson Blood-Dynasty Floor Pentagram + Rising Blood Droplets!
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 23, 68, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.55, b.radius * 1.38, b.radius * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let bd = 0; bd < 7; bd++) {
        const ph = (time * 1.5 + bd * 0.14) % 1;
        const bx = b.x + Math.cos(time * 1.8 + bd * 0.9) * (b.radius * 0.95);
        const by = b.y + 25 - ph * 130;
        ctx.fillStyle = '#ff1744';
        ctx.globalAlpha = 1 - ph;
        ctx.fillRect(Math.round(bx), Math.round(by), 5, 7);
      }
      ctx.restore();
    } else if (b.id === 'sun_pharaoh') {
      // Rotating Golden Egyptian Sun-Dial Halo Rays!
      ctx.save();
      ctx.translate(b.x, b.y - 12);
      ctx.strokeStyle = 'rgba(255, 234, 0, 0.58)';
      ctx.lineWidth = 3;
      for (let r = 0; r < 8; r++) {
        const a = time * 0.8 + (r / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (b.radius * 0.9), Math.sin(a) * (b.radius * 0.9));
        ctx.lineTo(Math.cos(a) * (b.radius * 1.48), Math.sin(a) * (b.radius * 1.48));
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.id === 'sea_serpent') {
      // Bioluminescent Cyan Abyssal Whirlpool Vortex!
      ctx.save();
      for (let w = 0; w < 3; w++) {
        const a = time * (2.2 + w * 0.7) + w * 2;
        ctx.strokeStyle = w % 2 === 0 ? 'rgba(77, 208, 225, 0.7)' : 'rgba(224, 247, 250, 0.6)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 24, b.radius * (1.1 + w * 0.28), b.radius * (0.48 + w * 0.12), 0, a, a + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.id === 'storm_griffin') {
      // Crackling Twin Golden Wing-Lightning Arcs!
      ctx.save();
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 2.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        let lx = b.x + side * 42;
        let ly = b.y - 38;
        ctx.moveTo(lx, ly);
        for (let s = 0; s < 3; s++) {
          lx += side * 22;
          ly += Math.sin(time * 28 + s * 3 + side) * 14;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.id === 'cerberus') {
      // 3 Distinct Glowing Elemental Head-Core Orbs (🔥 Fire / ⚡ Storm / 🟣 Soul) — Active Head Blazes 2x Brighter!
      const heads: Array<{ key: 'fire' | 'storm' | 'soul'; ox: number; oy: number; col: string; glow: string }> = [
        { key: 'fire', ox: -54, oy: -b.radius - 16, col: '#ff5722', glow: 'rgba(255, 61, 0, 0.8)' },
        { key: 'storm', ox: 0, oy: -b.radius - 28, col: '#ffea00', glow: 'rgba(255, 234, 0, 0.8)' },
        { key: 'soul', ox: 54, oy: -b.radius - 16, col: '#e040fb', glow: 'rgba(224, 64, 251, 0.8)' },
      ];
      ctx.save();
      for (const hd of heads) {
        const active = b.activeHead === hd.key;
        const r = active ? 13 : 7;
        const gr = active ? 46 : 24;
        ctx.drawImage(this.getGlowSprite(hd.glow), b.x + hd.ox - gr, b.y + hd.oy - gr, gr * 2, gr * 2);
        ctx.fillStyle = hd.col;
        ctx.beginPath();
        ctx.arc(b.x + hd.ox, b.y + hd.oy, r, 0, Math.PI * 2);
        ctx.fill();
        if (active) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x + hd.ox, b.y + hd.oy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (b.id === 'necro_knight') {
      // 3 Distinct Mode Visual Silhouettes: Mode 1 Emerald Duelist -> Mode 2 Commander Rune-Ring -> Mode 3 Violet-Emerald Soul-Reaper Vortex!
      ctx.save();
      const ph = b.phase ?? 1;
      const col = ph === 3 ? 'rgba(224, 64, 251, 0.85)' : ph === 2 ? 'rgba(0, 230, 118, 0.85)' : 'rgba(105, 240, 174, 0.72)';
      ctx.strokeStyle = col;
      ctx.lineWidth = ph === 3 ? 4.5 : 3;
      ctx.setLineDash(ph === 2 ? [12, 8] : []);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.56, b.radius * (1.2 + ph * 0.14), b.radius * (0.5 + ph * 0.06), 0, time * 1.4, time * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ph === 3) {
        ctx.drawImage(this.getGlowSprite('rgba(224, 64, 251, 0.52)'), b.x - b.radius * 2, b.y - b.radius * 2, b.radius * 4, b.radius * 4);
      }
      ctx.restore();
    }

    // ===== DRAGON KING EXCLUSIVE COOL ELEMENTAL AURA (LEFT FIRE / RIGHT THUNDER / SOVEREIGN RUNES!) =====
    if (b.id === 'dragon_king' && !isAirborne) {
      ctx.save();
      // Left Crimson-Fire Wing Glow + Right Electric-Azure Wing Glow!
      ctx.drawImage(this.getGlowSprite('rgba(255, 61, 0, 0.55)'), b.x - 195, b.y - 125, 220, 220);
      ctx.drawImage(this.getGlowSprite('rgba(0, 176, 255, 0.55)'), b.x - 25, b.y - 125, 220, 220);
      // Rotating Sovereign Dragon Floor Seal (split Crimson Fire & Azure Thunder!)
      ctx.strokeStyle = 'rgba(255, 87, 34, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.58, b.radius * 1.48, b.radius * 0.64, 0, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(64, 196, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.58, b.radius * 1.48, b.radius * 0.64, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Rising fiery sparks off Left Grafted Fire Head/Wings
      for (let f = 0; f < 6; f++) {
        const ph = (time * 1.8 + f * 0.17) % 1;
        const fx = b.x - 45 - ((f * 23) % 95) + Math.sin(time * 7 + f) * 10;
        const fy = b.y + 20 - ph * 165;
        ctx.fillStyle = f % 2 === 0 ? '#ffea00' : '#ff3d00';
        ctx.globalAlpha = 1 - ph;
        ctx.fillRect(Math.round(fx), Math.round(fy), 6, 6);
      }
      // Crackling zigzag lightning arcs off Right Grafted Thunder Head/Wings
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#80d8ff';
      ctx.lineWidth = 2.5;
      for (let bolt = 0; bolt < 2; bolt++) {
        if (Math.sin(time * 19 + bolt * 3.7) < -0.15) continue;
        ctx.beginPath();
        let lx = b.x + 52 + bolt * 44;
        let ly = b.y - 75 + bolt * 28;
        ctx.moveTo(lx, ly);
        for (let seg = 0; seg < 4; seg++) {
          lx += (Math.sin(time * 37 + seg * 4 + bolt) > 0 ? 14 : -12);
          ly += 22;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cerberus Soul Head Gravity Vortex Pull rings!
    if (b.pullActiveTimer && b.pullActiveTimer > 0) {
      for (let k = 0; k < 3; k++) {
        const prog = ((time * 1.4 + k / 3) % 1);
        const r = b.radius * 3.1 * (1 - prog) + 28;
        ctx.strokeStyle = `rgba(224, 64, 251, ${(1 - prog) * 0.72})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, time * 3 + k, time * 3 + k + Math.PI * 1.45);
        ctx.stroke();
      }
    }

    // Cerberus active 3-head elemental aura tint (Fire / Storm / Soul) — uses cached glow sprite (zero per-frame gradient!)
    if (b.id === 'cerberus' && b.activeHead) {
      const headCol =
        b.activeHead === 'fire'
          ? 'rgba(255, 61, 0, 0.5)'
          : b.activeHead === 'storm'
            ? 'rgba(255, 234, 0, 0.46)'
            : 'rgba(224, 64, 251, 0.52)';
      const r = b.radius * (b.enraged ? 2.05 : 1.65);
      ctx.drawImage(this.getGlowSprite(headCol), b.x - r, b.y - r, r * 2, r * 2);
    } else if (b.enraged) {
      const r = b.radius * 1.95;
      ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.56)'), b.x - r, b.y - r, r * 2, r * 2);
    }

    // Blazing Phase 2 / Phase 3 Enraged Ground Double-Ring & Rising Embers!
    if (b.enraged) {
      const isP3 = b.phase === 3;
      const pulse = 1 + Math.sin(time * (isP3 ? 13 : 9)) * 0.09;
      ctx.save();
      ctx.strokeStyle = isP3 ? 'rgba(224, 64, 251, 0.92)' : 'rgba(255, 61, 0, 0.82)';
      ctx.lineWidth = isP3 ? 5 : 4;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.55, b.radius * 1.18 * pulse, b.radius * 0.52 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = isP3 ? 'rgba(255, 234, 0, 0.9)' : 'rgba(255, 234, 0, 0.72)';
      ctx.lineWidth = isP3 ? 3 : 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.radius * 0.55, b.radius * 1.38, b.radius * 0.62, 0, time * (isP3 ? 3.5 : 2), time * (isP3 ? 3.5 : 2) + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < (isP3 ? 10 : 6); k++) {
        const ph = ((time * (isP3 ? 2.1 : 1.6) + k * 0.13) % 1);
        const ex = b.x + Math.cos(time * 2.4 + k * 1.05) * (b.radius * 0.9);
        const ey = b.y + b.radius * 0.35 - ph * (b.radius * 1.75);
        ctx.fillStyle = isP3 ? (k % 2 === 0 ? '#e040fb' : '#ffea00') : k % 2 === 0 ? '#ffea00' : '#ff3d00';
        ctx.globalAlpha = 1 - ph;
        ctx.fillRect(Math.round(ex) - 3, Math.round(ey) - 3, 6, 6);
      }
      ctx.restore();
    }

    const isStunned = Boolean(b.stunTimer && b.stunTimer > 0);
    const bob = isStunned ? Math.sin(time * 22) * 2.5 : Math.sin(time * (b.enraged ? 10.5 : 4.5)) * 5.5;
    const breath = isStunned ? 1.0 : 1 + Math.sin(time * (b.enraged ? 9.5 : 3.6)) * 0.036;
    const enragedScale = b.enraged ? 1.09 : 1.0;
    const recoilX = b.hitFlash > 0 ? (Math.random() - 0.5) * 10 : 0;
    const windupTremor = !isStunned && b.aiTimer < 0.35 ? (Math.random() - 0.5) * 6 : 0;
    // Every Boss now uses its OWN unique Nano-Banana 32-bit PNG sprite or bespoke animated pixel-art renderer (ZERO reused old mobs!)
    const mimicKey =
      b.id === 'mimic_boss'
        ? `class_${b.mimicClass ?? 'knight'}`
        : b.id;
    const img = this.sprites[mimicKey];
    const drawSize =
      (b.id === 'mimic_boss'
        ? 112
        : b.id === 'dragon_king'
        ? 345
        : b.id === 'tree_king'
          ? 315
          : b.id === 'cerberus'
            ? 260
            : b.id === 'beetle_king' || b.id === 'sun_pharaoh'
              ? 235
              : b.id === 'sea_serpent'
                ? 230
                : b.id === 'blood_lord'
                  ? 228
                  : b.id === 'crypt_warden' || b.id === 'necro_knight'
                    ? 248
                    : b.id === 'storm_griffin' || b.id === 'moon_fox'
                      ? 220
                      : b.id === 'frost_knight'
                        ? 210
                        : 205) * enragedScale;

    const renderX = isAirborne ? (b.airborneTargetX ?? b.x) : b.x;
    const renderY = (isAirborne ? (b.airborneTargetY ?? b.y) : b.y) - altZ;
    ctx.translate(renderX + recoilX + windupTremor, renderY + bob);
    if (isAirborne) {
      const skyScale = 1 + Math.min(0.24, altZ / 1600);
      ctx.scale(skyScale, skyScale);
    } else {
      ctx.scale(breath, 2 - breath);
    }
    if (
      b.id === 'beetle_king' ||
      b.id === 'cerberus' ||
      b.id === 'chicken_king' ||
      b.id === 'frost_knight' ||
      b.id === 'crypt_warden' ||
      b.id === 'blood_lord' ||
      b.id === 'storm_griffin' ||
      b.id === 'moon_fox' ||
      b.id === 'sun_pharaoh' ||
      b.id === 'necro_knight' ||
      b.id === 'mimic_boss'
    ) {
      if (Math.cos(b.facing) > 0.15) ctx.scale(-1, 1);
    }

    if (b.id === 'mimic_boss') {
      // Shimmering Liquid-Silver & Violet Mirror Aura behind your Mirror Twin!
      ctx.drawImage(this.getGlowSprite('rgba(206, 147, 216, 0.72)'), -72, -78, 144, 144);
      ctx.drawImage(this.getGlowSprite('rgba(128, 248, 255, 0.55)'), -54, -62, 108, 108);
      for (let i = 0; i < 4; i++) {
        const a = time * 3.4 + (i * Math.PI) / 2;
        const ox = Math.cos(a) * 44;
        const oy = Math.sin(a) * 20 - 12;
        ctx.fillStyle = i % 2 === 0 ? '#e0f7fa' : '#ea80fc';
        ctx.beginPath();
        ctx.arc(ox, oy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.isImgReady(img)) {
        const mirrorSpr = this.getTieredSprite(
          `mimic_boss_${b.mimicClass ?? 'knight'}`,
          img,
          'legendary',
          'rgba(180, 216, 255, 0.42)'
        );
        const aspect = img.naturalWidth / img.naturalHeight;
        const w = aspect >= 1 ? drawSize : drawSize * aspect;
        const h = aspect >= 1 ? drawSize / aspect : drawSize;
        ctx.save();
        ctx.globalAlpha = 0.92;
        if (b.hitFlash > 0) {
          this.drawSpriteWithHitFlash(ctx, img, -w / 2, -h / 2 - 12, w, h, b.hitFlash);
        } else {
          ctx.drawImage(mirrorSpr, -w / 2, -h / 2 - 12, w, h);
        }
        ctx.restore();
      }
    } else if (this.isImgReady(img)) {
      const aspect = img.naturalWidth / img.naturalHeight;
      const w = aspect >= 1 ? drawSize : drawSize * aspect;
      const h = aspect >= 1 ? drawSize / aspect : drawSize;
      this.drawSpriteWithHitFlash(ctx, img, -w / 2, -h / 2 - 12, w, h, b.hitFlash);
    } else if (b.id === 'crypt_warden') {
      drawCryptWardenBoss(ctx, time, b.hitFlash, b.enraged);
    } else if (b.id === 'dragon_king') {
      drawPixelDragonSprite(ctx, 'king', time, 1.85, b.hitFlash, b.enraged);
    } else if (b.id === 'storm_griffin') {
      drawStormGriffinBoss(ctx, time, b.hitFlash, b.enraged);
    } else if (b.id === 'moon_fox') {
      drawMoonFoxBoss(ctx, time, b.hitFlash, b.enraged);
    } else if (b.id === 'sun_pharaoh') {
      drawSunPharaohBoss(ctx, time, b.hitFlash, b.enraged);
    } else if (b.id === 'frost_knight') {
      drawFrostKnightBoss(ctx, time, b.hitFlash, b.enraged);
    } else if (b.id === 'blood_lord') {
      drawBloodLordBoss(ctx, time, b.hitFlash, b.enraged);
    }

    // Iconic elemental crown/sigil distinguishing all Hidden & Representative Bosses!
    if (
      b.id === 'frost_knight' ||
      b.id === 'crypt_warden' ||
      b.id === 'blood_lord' ||
      b.id === 'storm_griffin' ||
      b.id === 'moon_fox' ||
      b.id === 'sun_pharaoh' ||
      b.id === 'dragon_king' ||
      b.id === 'necro_knight'
    ) {
      const sigilCol =
        b.id === 'frost_knight'
          ? '#80d8ff'
          : b.id === 'crypt_warden'
            ? '#ce93d8'
            : b.id === 'necro_knight'
              ? '#00e676'
              : b.id === 'storm_griffin'
              ? '#ffd54f'
              : b.id === 'moon_fox'
                ? '#ff4081'
                : b.id === 'sun_pharaoh'
                  ? '#ffea00'
                  : b.id === 'dragon_king'
                    ? '#ff6d00'
                    : '#ff1744';
      ctx.strokeStyle = sigilCol;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -b.radius - 14, 34, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (b.shieldCount > 0) {
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Goliathorn Pillar-Crash Stagger Stun Visual (orbiting golden stars + broken shell ring!)
    if (isStunned) {
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let s = 0; s < 3; s++) {
        const a = time * 5.2 + (s / 3) * Math.PI * 2;
        const sx = Math.cos(a) * 38;
        const sy = -b.radius * 0.82 + Math.sin(a) * 11;
        ctx.fillStyle = '#ffea00';
        ctx.fillRect(sx - 5, sy - 5, 10, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    }

    ctx.restore();
  }

  private drawTentacles(ctx: CanvasRenderingContext2D, boss: BossEntity): void {
    if (!boss.tentacles) return;
    for (const t of boss.tentacles) {
      const p = Math.min(1, t.progress);
      const curX = t.x + (t.targetX - t.x) * p;
      const curY = t.y + (t.targetY - t.y) * p;
      ctx.save();
      ctx.strokeStyle = '#00838f';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.quadraticCurveTo((t.x + curX) / 2, (t.y + curY) / 2 - 52, curX, curY);
      ctx.stroke();
      ctx.strokeStyle = '#4dd0e1';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = '#e0f7fa';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawWorldEvent(
    ctx: CanvasRenderingContext2D,
    ev: NonNullable<SoulEngine['activeWorldEvent']>,
    time: number
  ): void {
    ctx.save();
    const pulse = 0.85 + Math.sin(time * 6) * 0.15;
    // Glowing golden rescue beacon ring on the ground
    const glow = ctx.createRadialGradient(ev.x, ev.y, 6, ev.x, ev.y, 74 * pulse);
    glow.addColorStop(
      0,
      ev.state === 'rescued' ? 'rgba(105, 240, 174, 0.45)' : 'rgba(255, 213, 79, 0.42)'
    );
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ev.x, ev.y, 74 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(ev.x, ev.y + 16, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const hop = ev.state === 'active' ? Math.abs(Math.sin(time * 9)) * 5 : Math.abs(Math.sin(time * 5)) * 3;
    ctx.translate(ev.x, ev.y - hop);

    if (ev.kind === 'merchant_ambush') {
      // Pixel-art Traveling Merchant with big treasure backpack & red-gold hood!
      // Merchant supply pack on back
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(-20, -24, 16, 24);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-18, -22, 12, 4);
      ctx.fillStyle = '#ef5350';
      ctx.fillRect(-17, -14, 5, 6); // hanging potion
      // Robe & tunic
      ctx.fillStyle = '#283593';
      ctx.fillRect(-10, -18, 22, 24);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-10, -4, 22, 4);
      // Head & merchant cap
      ctx.fillStyle = '#ffcc80';
      ctx.fillRect(-8, -32, 18, 14);
      ctx.fillStyle = '#c62828';
      ctx.fillRect(-11, -38, 24, 9);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-9, -32, 20, 3);
      // Eyes
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(-3, -26, 3, 4);
      ctx.fillRect(4, -26, 3, 4);
      // Waving arms!
      const waveY = ev.state === 'active' ? Math.sin(time * 18) * 6 : -6;
      ctx.fillStyle = '#ffcc80';
      ctx.fillRect(12, -20 + waveY, 6, 8);
    } else {
      // Glowing Sealed Treasure Chest!
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(-20, -16, 40, 26);
      ctx.fillStyle = ev.state === 'rescued' ? '#ffd54f' : '#8d6e63';
      ctx.fillRect(-20, -22, 40, 10);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.strokeRect(-20, -20, 40, 30);
      ctx.fillStyle = ev.state === 'rescued' ? '#69f0ae' : '#ffea00';
      ctx.fillRect(-4, -10, 8, 8);
    }

    // Overhead golden "!" icon while active or "✓" while rescued!
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = ev.state === 'rescued' ? '#69f0ae' : '#ffea00';
    ctx.fillText(ev.state === 'rescued' ? '★' : '!', 0, -48);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const tier = engine.stats.appearanceTier;
    const x = engine.px;
    const y = engine.py;
    const z = engine.pz;

    ctx.save();
    const shadowScale = Math.max(0.45, 1 - z / 160);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 18 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle Directional Skill-Aim Chevron around boots (glows electric cyan during Perfect Dodge Counter!)
    const aimA = engine.aimAngle ?? engine.pFacing;
    ctx.save();
    ctx.translate(x, y + 6);
    ctx.rotate(aimA);
    ctx.beginPath();
    ctx.moveTo(31, 0);
    ctx.lineTo(22, -6);
    ctx.lineTo(25, 0);
    ctx.lineTo(22, 6);
    ctx.closePath();
    ctx.fillStyle =
      engine.counterBuffTimer > 0
        ? '#00e5ff'
        : engine.isCharging
          ? '#ffd54f'
          : 'rgba(255, 245, 157, 0.72)';
    ctx.fill();
    ctx.restore();

    // Opaline Bubbletear protective golden-cyan bubble dome around hero!
    if (engine.bubbleShieldActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(128, 216, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y - z - 10, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Frost Knight Freeze Ice-Crystal Cage / Frostbite Slow aura around hero!
    if (engine.freezeTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 229, 255, 0.36)';
      ctx.strokeStyle = '#e1f5fe';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - z - 44);
      ctx.lineTo(x + 26, y - z - 18);
      ctx.lineTo(x + 20, y - z + 18);
      ctx.lineTo(x - 20, y - z + 18);
      ctx.lineTo(x - 26, y - z - 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (engine.frostSlowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y - z, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (engine.counterBuffTimer > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65 + Math.sin(engine.time * 14) * 0.25;
      ctx.stroke();
      ctx.restore();
    }

    // Charge golden aura ring when holding attack for Weapon Skill!
    if (engine.chargeRatio > 0.05) {
      ctx.beginPath();
      ctx.arc(x, y, 26 + engine.chargeRatio * 18, 0, Math.PI * 2);
      ctx.strokeStyle = engine.chargeRatio >= 0.9 ? '#ffea00' : '#ffd54f';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    if (engine.invulnTimer > 0 && Math.floor(engine.time * 24) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }

    const speed = Math.hypot(engine.pvx, engine.pvy);
    const lunge = engine.attackSwingTimer > 0 ? 8.5 * (engine.attackSwingTimer / 0.22) : 0;

    ctx.translate(x + Math.cos(engine.pFacing) * lunge, y - z);

    // 360° Whirlwind golden/crimson blade ring!
    if (engine.whirlwindTimer > 0) {
      const isAxe = engine.save.activeWeapon === 'axe';
      ctx.strokeStyle = isAxe ? '#ff5252' : '#ffea00';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, 0, isAxe ? 108 : 96, engine.time * 24, engine.time * 24 + Math.PI * 1.65);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Tapered multi-layer crescent Slash smear (Crimson-Steel for Berserker Axe, Gold-White for Knight Sword!)
    if (engine.attackSwingTimer > 0) {
      const isAxe = engine.save.activeWeapon === 'axe';
      const swingP = 1 - engine.attackSwingTimer / (isAxe ? 0.25 : 0.22);
      const alpha = Math.max(0, 1 - swingP * 0.85);
      const r = isAxe ? 78 : 68;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = isAxe ? 'rgba(255, 72, 66, 0.82)' : 'rgba(255, 213, 79, 0.78)';
      ctx.lineWidth = isAxe ? 18 : 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, engine.attackSwingAngle - 1.05, engine.attackSwingAngle + 1.05);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isAxe ? 6 : 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, engine.attackSwingAngle - 0.88, engine.attackSwingAngle + 0.88);
      ctx.stroke();
      ctx.restore();
    }

    // STRICT TIERED VFX HIERARCHY (CLEAN FLOATING MOTES ONLY — ZERO RED/COLORED FLOOR RINGS OR CARPETS UNDER BOOTS!):
    // - D / C / B Rank: ZERO aura / ZERO particles (pure color & metallic detail changes only!)
    // - A Rank (epic): 2 subtle drifting fine violet sparkle motes!
    // - S Rank (legendary): 5 prominent orbiting prestige starlight/dragon/seraphim/blood-gold motes!
    const visGear = [
      engine.save.equipped.weapon,
      engine.save.equipped.armor,
      engine.save.equipped.helmet,
      engine.save.equipped.belt,
    ];
    const hasSRank = visGear.some((it) => it?.rarity === 'legendary');
    const hasARank = !hasSRank && visGear.some((it) => it?.rarity === 'epic');
    if (hasSRank || engine.save.endingChosen) {
      ctx.save();
      const isSaintess = visGear.some((it) => it?.id.includes('saintess'));
      const isBloodCult = visGear.some((it) => it?.id.includes('blood_cult'));
      const isDragon = visGear.some((it) => it?.id.includes('dragon'));
      const isStars = engine.save.endingChosen === 'age_of_stars';
      const primaryCol = isSaintess
        ? '#fff59d'
        : isBloodCult
          ? '#ff1744'
          : isDragon
            ? '#ffab40'
            : isStars
              ? '#40c4ff'
              : '#ffd54f';
      const secondaryCol = isSaintess
        ? '#ffffff'
        : isBloodCult
          ? '#ff80ab'
          : isDragon
            ? '#40c4ff'
            : '#ffea00';
      // 5 prominent orbiting S-Rank starlight/dragon/seraphim/blood motes around hero (ZERO floor ring!)
      ctx.globalAlpha = 0.92;
      for (let k = 0; k < 5; k++) {
        const a = engine.time * 3.1 + (k / 5) * Math.PI * 2;
        const ox = Math.cos(a) * 28;
        const oy = -18 + Math.sin(a * 1.4) * 14;
        ctx.fillStyle = k % 2 === 0 ? primaryCol : secondaryCol;
        ctx.fillRect(ox - 2.5, oy - 2.5, 5, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 1, oy - 1, 2, 2);
      }
      ctx.restore();
    } else if (hasARank) {
      // Subtle refined A-Rank sparkles (first tier to unlock visual effects — ZERO floor ring!)
      ctx.save();
      ctx.globalAlpha = 0.72;
      for (let k = 0; k < 2; k++) {
        const a = engine.time * 2.0 + k * Math.PI;
        const ox = Math.cos(a) * 22;
        const oy = -16 + Math.sin(a) * 9;
        ctx.fillStyle = '#ea80fc';
        ctx.fillRect(ox - 1.5, oy - 1.5, 3, 3);
      }
      ctx.restore();
    }

    // Multi-Frame Segmented Pixel Hero Animation (real alternating stride, breathing, cape flutter, attack twist!)
    const facingLeft = Math.cos(engine.pFacing) < -0.15;
    // Behind-Hero 32-bit PNG Gear Layer (Dragon Wings, Archer Quiver!)
    this.drawEquippedGearBehind(ctx, engine, facingLeft);

    const spriteKey = tier <= 1 ? `class_${engine.save.heroClass}_t1` : `class_${engine.save.heroClass}`;
    const heroImg = this.sprites[spriteKey] || this.sprites[`class_${engine.save.heroClass}`] || this.sprites.class_knight;
    const armorGrade: Rarity = engine.save.equipped.armor?.rarity ?? (tier >= 3 ? 'legendary' : tier === 2 ? 'rare' : 'common');
    const beltGrade: Rarity = engine.save.equipped.belt?.rarity ?? 'common';
    const setTheme: 'blood_cult' | 'saintess' | 'dragon' | null = visGear.some((it) => it?.id.includes('blood_cult'))
      ? 'blood_cult'
      : visGear.some((it) => it?.id.includes('saintess'))
        ? 'saintess'
        : visGear.some((it) => it?.id.includes('dragon'))
          ? 'dragon'
          : null;
    if (this.isImgReady(heroImg)) {
      this.heroAnimator.drawAnimatedHero(ctx, {
        img: heroImg,
        heroClass: engine.save.heroClass,
        tier,
        armorGrade,
        beltGrade,
        setTheme,
        time: engine.time,
        speed,
        vx: engine.pvx,
        vy: engine.pvy,
        z,
        facing: engine.pFacing,
        attackSwingTimer: engine.attackSwingTimer,
        swingDir: engine.swingDir,
        weaponRecoilTimer: engine.weaponRecoilTimer,
        isCharging: engine.isCharging,
        whirlwindTimer: engine.whirlwindTimer,
        downed: engine.coopDowned,
      });
    }

    // Front-of-Hero 4-Slot Visible Gear Layer (Open-Face Helmet + Graded Knight Shield; Relics HIDDEN in gameplay!)
    this.drawEquippedGearFront(ctx, engine, facingLeft);

    // Draw ONLY the currently equipped weapon dynamically in the hero's hands (5-Grade D -> S Visuals!)
    this.drawEquippedWeapon(ctx, engine, facingLeft, false);

    ctx.restore();
  }

  /** Renders a crisp live 156x156 showcase preview of the player's Hero wearing the 4 visible gear slots (Helmet, Armor, Greaves, Weapon + Shield)! */
  public renderHeroPreview(previewCanvas: HTMLCanvasElement, engine: SoulEngine): void {
    const drawNow = () => {
      const g = previewCanvas.getContext('2d');
      if (!g) return;
      const w = previewCanvas.width;
      const h = previewCanvas.height;
      g.clearRect(0, 0, w, h);
      g.imageSmoothingEnabled = false;
      const bg = g.createRadialGradient(w / 2, h * 0.56, 8, w / 2, h * 0.56, w * 0.54);
      bg.addColorStop(0, 'rgba(255, 213, 79, 0.24)');
      bg.addColorStop(0.65, 'rgba(34, 24, 58, 0.72)');
      bg.addColorStop(1, 'rgba(10, 8, 20, 0.98)');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      g.save();
      g.translate(w / 2, h * 0.67);
      g.scale(1.36, 1.36);
      g.fillStyle = 'rgba(0,0,0,0.48)';
      g.beginPath();
      g.ellipse(0, 16, 22, 9, 0, 0, Math.PI * 2);
      g.fill();

      this.drawEquippedGearBehind(g, engine, false);
      const tier = engine.stats.appearanceTier;
      const spriteKey = tier <= 1 ? `class_${engine.save.heroClass}_t1` : `class_${engine.save.heroClass}`;
      const heroImg = this.sprites[spriteKey] || this.sprites[`class_${engine.save.heroClass}`] || this.sprites.class_knight;
      const armorGrade: Rarity = engine.save.equipped.armor?.rarity ?? (tier >= 3 ? 'legendary' : tier === 2 ? 'rare' : 'common');
      const beltGrade: Rarity = engine.save.equipped.belt?.rarity ?? 'common';
      const prevVis = [
        engine.save.equipped.weapon,
        engine.save.equipped.armor,
        engine.save.equipped.helmet,
        engine.save.equipped.belt,
      ];
      const setTheme: 'blood_cult' | 'saintess' | 'dragon' | null = prevVis.some((it) => it?.id.includes('blood_cult'))
        ? 'blood_cult'
        : prevVis.some((it) => it?.id.includes('saintess'))
          ? 'saintess'
          : prevVis.some((it) => it?.id.includes('dragon'))
            ? 'dragon'
            : null;
      if (this.isImgReady(heroImg)) {
        this.heroAnimator.drawAnimatedHero(g, {
          img: heroImg,
          heroClass: engine.save.heroClass,
          tier,
          armorGrade,
          beltGrade,
          setTheme,
          time: engine.time,
          speed: 0,
          vx: 0,
          vy: 0,
          z: 0,
          facing: 0.2,
          attackSwingTimer: 0,
          swingDir: 1,
          weaponRecoilTimer: 0,
          isCharging: false,
          whirlwindTimer: 0,
        });
      }
      this.drawEquippedGearFront(g, engine, false);
      // Showcase Pose: Weapon held unmistakably in right hand so player clearly sees their graded Sword/Axe/Staff/Bow!
      this.drawEquippedWeapon(g, engine, false, true);
      g.restore();
    };

    // Ensure lazy-loaded shield/helmet/weapon icons trigger an instant redraw once ready!
    const preloadUrls = [
      './icons/item-grade_d_knight_emblem.png?v=1',
      './icons/item-grade_b_knight_lancecrest.png?v=1',
      './icons/item-grade_a_knight_obsidian_seal.png?v=1',
      './icons/wear-crown-sea.png?v=1',
      './icons/wear-crown-cerberus.png?v=1',
      './icons/wear-crown-blood.png?v=1',
      './icons/wear-crown-saintess.png?v=1',
      './icons/wear-crown-seraph.png?v=1',
      './icons/wear-crown-astral.png?v=1',
      './icons/wear-crown-eclipse.png?v=1',
      './icons/wear-crown-phantom.png?v=1',
      './icons/icon-scepter-dawn.png?v=1',
      './icons/icon-scepter-saintess.png?v=1',
      './icons/icon-scepter-blood.png?v=1',
      './icons/icon-scepter-dragon.png?v=1',
      './icons/dagger-iron.png?v=1',
      './icons/dagger-nightfang.png?v=1',
      './icons/dagger-gale.png?v=1',
      './icons/dagger-frost.png?v=1',
      './icons/dagger-abyss.png?v=1',
      './icons/dagger-blood.png?v=1',
      './icons/dagger-dragon.png?v=1',
      './icons/dagger-saintess.png?v=1',
    ];
    for (const url of preloadUrls) {
      if (!this.sprites[url]) {
        const img = new Image();
        img.onload = () => drawNow();
        img.src = url;
        this.sprites[url] = img;
      }
    }
    // Also attach onload redraw to core manifest crown/scepter images if still decoding!
    const manifestKeys = [
      'wear_crown_sea',
      'wear_crown_cerberus',
      'wear_crown_blood',
      'wear_crown_saintess',
      'wear_crown_seraph',
      'wear_crown_astral',
      'wear_crown_eclipse',
      'wear_crown_phantom',
      'weapon_scepter_dawn',
      'weapon_scepter_saintess',
      'weapon_scepter_blood',
      'weapon_scepter_dragon',
      'weapon_dagger_iron',
      'weapon_dagger_nightfang',
      'weapon_dagger_gale',
      'weapon_dagger_frost',
      'weapon_dagger_abyss',
      'weapon_dagger_blood',
      'weapon_dagger_dragon',
      'weapon_dagger_saintess',
      'weapon_sword_cerberus',
      'weapon_sword_dragon',
      'weapon_sword_saintess',
      'weapon_sword_blood',
      'weapon_axe_goliath',
      'weapon_axe_dragon',
      'weapon_axe_saintess',
      'weapon_axe_blood',
      'weapon_staff_hellfire',
      'weapon_staff_dragon',
      'weapon_staff_saintess',
      'weapon_staff_blood',
      'weapon_bow_sea',
      'weapon_bow_dragon',
      'weapon_bow_saintess',
      'weapon_bow_blood',
    ];
    for (const mk of manifestKeys) {
      const mImg = this.sprites[mk];
      if (mImg && !mImg.complete) {
        mImg.addEventListener('load', () => drawNow(), { once: true });
      }
    }
    drawNow();
  }

  private getOrLoadIconSprite(url: string): HTMLImageElement {
    let img = this.sprites[url];
    if (!img) {
      img = new Image();
      img.src = url;
      this.sprites[url] = img;
    }
    return img;
  }

  /**
   * Produces a cached 32-bit pixel-art grade-finished sprite (D / C / B / A / S)
   * using clean metallic/elemental recoloring — ZERO crude fillRect blocks!
   */
  private getTieredSprite(
    cacheKey: string,
    img: HTMLImageElement,
    grade: Rarity,
    customTint?: string
  ): HTMLCanvasElement | HTMLImageElement {
    if (grade === 'common' && !customTint) return img;
    const key = `${cacheKey}_${grade}_${customTint ?? ''}`;
    const hit = this.tieredSpriteCache.get(key);
    if (hit) return hit;

    const c = document.createElement('canvas');
    c.width = img.naturalWidth || 64;
    c.height = img.naturalHeight || 64;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const tint =
      customTint ??
      (grade === 'legendary'
        ? 'rgba(255, 208, 64, 0.42)'
        : grade === 'epic'
          ? 'rgba(206, 92, 255, 0.34)'
          : grade === 'rare'
            ? 'rgba(64, 196, 255, 0.30)'
            : 'rgba(105, 240, 174, 0.24)');
    g.fillStyle = tint;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    this.tieredSpriteCache.set(key, c);
    return c;
  }

  /**
   * Carves the opaque dark interior face shadow out of a helmet PNG so the hero's
   * REAL eyes & face shine clearly through the helmet visor ("真正戴落去個頭度，見得到個樣")!
   */
  private getOpenFaceHelmetSprite(
    cacheKey: string,
    img: HTMLImageElement,
    grade: Rarity
  ): HTMLCanvasElement {
    const key = `openface_${cacheKey}_${grade}`;
    const hit = this.openFaceCache.get(key);
    if (hit) return hit;

    const w = img.naturalWidth || 128;
    const h = img.naturalHeight || 128;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.getTieredSprite(cacheKey, img, grade), 0, 0);

    // Punch a crisp arched face-window cutout right over the visor/chin dark shadow!
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.72, w * 0.25, h * 0.27, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(w * 0.29, h * 0.58, w * 0.42, h * 0.42);
    g.globalCompositeOperation = 'source-over';

    this.openFaceCache.set(key, c);
    return c;
  }

  /** Draws REAL 32-bit PNG back-mounted ARMOR wings BEHIND the hero (Relics stay hidden in gameplay!) */
  private drawEquippedGearBehind(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    _facingLeft: boolean
  ): void {
    const eq = engine.save.equipped;
    const t = engine.time;
    const bob = Math.sin(t * 4.2) * 1.4;

    ctx.save();
    // 1. ARMOR & GREAVES/BELT BACK-SIGIL LAMPS (護具／護腿專屬背後發光印記與燈環！)
    // Strictly unlocked by Armor & Belt/Greaves (D-B = zero back lamps; A = subtle runic lamp; S / Faction = prominent iconic back sigil!)
    const armorBeltPieces = [eq.armor, eq.belt].filter((x): x is NonNullable<typeof x> => Boolean(x));
    const abIds = armorBeltPieces.map((x) => x.id.toLowerCase()).join(' ');
    const hasHighArmorBelt = armorBeltPieces.some((x) => x.rarity === 'epic' || x.rarity === 'legendary');
    const isLegendArmorBelt = armorBeltPieces.some((x) => x.rarity === 'legendary');

    // Blood Cult Armor/Greaves: Iconic Rotating Crimson Blood-Moon Lamp & Scarlet Cult Seal behind the back!
    const hasBloodArmorBelt = abIds.includes('blood_cult') || abIds.includes('blood_') || abIds.includes('crimson');
    // Saintess Armor/Greaves: Pure Ivory-White & Royal-Gold Cathedral Sunburst Back-Halo!
    const hasSaintessArmorBelt = abIds.includes('saintess') || abIds.includes('seraph');
    // Dragon King Armor/Greaves: Imperial Dragon-Ember Back-Ring + Fire/Thunder Twin Silhouette!
    const dragonPieceCount = [eq.weapon, eq.armor, eq.helmet, eq.belt].filter((x) =>
      Boolean(x?.id.includes('dragon'))
    ).length;

    if (dragonPieceCount >= 2 || abIds.includes('dragon')) {
      // Static cached glow keys + ctx.globalAlpha pulse (ZERO per-frame glowSpriteCache thrashing!)
      const p1 = 0.68 + Math.sin(t * 6.2) * 0.28;
      ctx.save();
      ctx.globalAlpha = p1;
      ctx.drawImage(this.getGlowSprite('rgba(255, 112, 67, 0.62)'), -40, -44 + bob, 60, 60);
      ctx.globalAlpha = p1 * 0.9;
      ctx.drawImage(this.getGlowSprite('rgba(64, 196, 255, 0.62)'), -20, -44 + bob, 60, 60);
      ctx.restore();
      // Imperial Rotating Golden Dragon Sigil Ring behind shoulders
      ctx.save();
      ctx.translate(0, -21 + bob);
      ctx.rotate(t * 0.85);
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (hasBloodArmorBelt) {
      // BLOOD CULT BACK-LAMP SIGIL (血教護具／護腿專屬：背後猩紅血月印記＋4盞浮動血燈！)
      ctx.save();
      const pulse = 0.78 + Math.sin(t * 5.0) * 0.22;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.drawImage(this.getGlowSprite('rgba(229, 20, 48, 0.66)'), -38, -52 + bob, 76, 76);
      ctx.restore();
      // Rotating dark-scarlet ritual circle behind the hero's back
      ctx.save();
      ctx.translate(0, -21 + bob);
      ctx.rotate(-t * 0.9);
      ctx.strokeStyle = 'rgba(255, 23, 68, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      // Inner Crimson Blood-Moon Crescent Sigil
      ctx.strokeStyle = 'rgba(255, 82, 82, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 15, -Math.PI * 0.75, Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
      // 4 Glowing Crimson Back-Lamps orbiting behind the armor
      for (let i = 0; i < 4; i++) {
        const ra = t * 2.1 + (i * Math.PI) / 2;
        const rx = Math.cos(ra) * 26;
        const ry = -21 + bob + Math.sin(ra) * 18;
        ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.78)'), rx - 8, ry - 8, 16, 16);
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 3.6);
        ctx.lineTo(rx + 2.8, ry);
        ctx.lineTo(rx, ry + 3.6);
        ctx.lineTo(rx - 2.8, ry);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (hasSaintessArmorBelt) {
      // SAINTESS BACK-LAMP SIGIL (聖女護具／護腿專屬：背後純白聖金光輪＋6盞天使聖燈！)
      ctx.save();
      ctx.drawImage(this.getGlowSprite('rgba(255, 250, 210, 0.62)'), -40, -54 + bob, 80, 80);
      ctx.save();
      ctx.translate(0, -21 + bob);
      ctx.rotate(t * 0.65);
      ctx.strokeStyle = 'rgba(255, 234, 130, 0.86)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const lx = Math.cos(a) * 23;
        const ly = Math.sin(a) * 23;
        ctx.fillStyle = '#fffde7';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    } else if (hasHighArmorBelt && !abIds.includes('dragon')) {
      // THEMATIC A-RANK (subtle) / S-RANK (prominent) ARMOR & GREAVES BACK-SIGIL LAMP!
      let sigilGlow = isLegendArmorBelt ? 'rgba(255, 213, 79, 0.44)' : 'rgba(206, 147, 216, 0.26)';
      let sigilStroke = isLegendArmorBelt ? 'rgba(255, 224, 130, 0.82)' : 'rgba(224, 176, 255, 0.52)';
      let lampCore = isLegendArmorBelt ? '#fff59d' : '#ea80fc';
      if (abIds.includes('crypt') || abIds.includes('shadow') || abIds.includes('night') || abIds.includes('eclipse') || abIds.includes('void')) {
        sigilGlow = isLegendArmorBelt ? 'rgba(170, 0, 255, 0.48)' : 'rgba(170, 0, 255, 0.28)';
        sigilStroke = 'rgba(213, 0, 249, 0.82)';
        lampCore = '#ea80fc';
      } else if (abIds.includes('frost') || abIds.includes('rime') || abIds.includes('sea') || abIds.includes('moon') || abIds.includes('blossom') || abIds.includes('wind') || abIds.includes('grace')) {
        sigilGlow = isLegendArmorBelt ? 'rgba(0, 229, 255, 0.44)' : 'rgba(128, 216, 255, 0.26)';
        sigilStroke = 'rgba(128, 216, 255, 0.8)';
        lampCore = '#80d8ff';
      } else if (abIds.includes('hell') || abIds.includes('cerberus') || abIds.includes('titan') || abIds.includes('scarab') || abIds.includes('sun') || abIds.includes('wolf') || abIds.includes('dune')) {
        sigilGlow = isLegendArmorBelt ? 'rgba(255, 112, 67, 0.46)' : 'rgba(255, 167, 38, 0.28)';
        sigilStroke = 'rgba(255, 171, 64, 0.84)';
        lampCore = '#ffd180';
      }
      ctx.save();
      ctx.drawImage(this.getGlowSprite(sigilGlow), -34, -48 + bob, 68, 68);
      ctx.save();
      ctx.translate(0, -20 + bob);
      ctx.rotate(t * (isLegendArmorBelt ? 0.95 : 0.55));
      ctx.strokeStyle = sigilStroke;
      ctx.lineWidth = isLegendArmorBelt ? 1.8 : 1.2;
      const rad = isLegendArmorBelt ? 22 : 18;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      const lamps = isLegendArmorBelt ? 4 : 2;
      for (let i = 0; i < lamps; i++) {
        const a = (i * Math.PI * 2) / lamps;
        const lx = Math.cos(a) * rad;
        const ly = Math.sin(a) * rad;
        ctx.fillStyle = lampCore;
        ctx.beginPath();
        ctx.arc(lx, ly, isLegendArmorBelt ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    }
    // Priest Sanctuary Prayer active Holy Barrier Aura
    if (engine.holyBarrierTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 245, 157, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -16 + bob, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const hasDragonWings = Boolean(eq.armor?.id.includes('dragon'));
    if (hasDragonWings && this.isImgReady(this.sprites.wear_dragon_wings)) {
      const flapScale = 1 + Math.sin(t * 5.2) * 0.05;
      ctx.save();
      ctx.translate(0, -14 + bob);
      ctx.scale(flapScale, 1);
      ctx.drawImage(this.sprites.wear_dragon_wings, -38, -22, 76, 46);
      ctx.restore();
    } else if (eq.armor?.id.includes('saintess') && this.isImgReady(this.sprites.wear_dragon_wings)) {
      // Pure Luminous Ivory-Gold Seraphim Wings for the S-Rank Saintess Armor!
      const flapScale = 1 + Math.sin(t * 4.4) * 0.04;
      const holyWings = this.getTieredSprite(
        'saintess_wings',
        this.sprites.wear_dragon_wings,
        'legendary',
        'rgba(255, 252, 232, 0.86)'
      );
      ctx.save();
      ctx.translate(0, -15 + bob);
      ctx.scale(flapScale, 1);
      ctx.drawImage(this.getGlowSprite('rgba(255, 245, 157, 0.55)'), -42, -26, 84, 54);
      ctx.drawImage(holyWings, -38, -22, 76, 46);
      ctx.restore();
    } else if (eq.armor?.id.includes('blood_cult') && this.isImgReady(this.sprites.wear_dragon_wings)) {
      // Dark Crimson-Black Blood Demon Wings for the S-Rank Blood Cult Usurper Armor!
      const flapScale = 1 + Math.sin(t * 5.6) * 0.06;
      const bloodWings = this.getTieredSprite(
        'blood_cult_wings',
        this.sprites.wear_dragon_wings,
        'legendary',
        'rgba(183, 28, 28, 0.84)'
      );
      ctx.save();
      ctx.translate(0, -15 + bob);
      ctx.scale(flapScale, 1);
      ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.52)'), -42, -26, 84, 54);
      ctx.drawImage(bloodWings, -38, -22, 76, 46);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 4-VISIBLE-SLOT PAPER-DOLL LAYER (Relics are HIDDEN during gameplay per user spec!):
   * Only renders:
   *  1) Open-Face Fitted HELMET perched cleanly over the brow/hairline (hero's eyes & face stay 100% visible!)
   *  2) 5-Grade Evolving 32-bit KNIGHT SHIELD directly over the Knight's shield hand!
   */
  private drawEquippedGearFront(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    facingLeft: boolean
  ): void {
    const eq = engine.save.equipped;
    const t = engine.time;
    const bob = Math.sin(t * 4.2) * 1.4;
    const dir = facingLeft ? -1 : 1;

    ctx.save();

    // 1. CLASS-AUTHENTIC 32-BIT HEADGEAR (Adapts automatically to Knight / Berserker / Mage / Archer original silhouette!)
    // - Knight: Open-face winged battle helmet (face visible!) or Dragon Horned Crown
    // - Berserker: Full-face enclosed armored war-helm (covers face fiercely — distinct from Knight!)
    // - Mage: Mystic pointed Sorcerer Hood trim + glowing Archmage/Dragon Circlet (NEVER a Knight metal helmet!)
    // - Archer: Sleek Ranger Feather Crown / Circlet + Angelic Halo for Saintess (NEVER a heavy Knight helmet!)
    const helm = eq.helmet;
    const cls = engine.save.heroClass;
    if (helm) {
      // 1A. BESPOKE LEGENDARY & BOSS CROWNS — EVERY SINGLE CROWN HAS ITS OWN UNIQUE 32-BIT PIXEL ART!
      let drewBespokeCrown = false;
      if (helm.id === 'thalassyr_crown' && this.isImgReady(this.sprites.wear_crown_sea)) {
        // Sea Dragon King's Crown (海龍王者金冠): Aqua-sapphire coral trident crown + cyan pearl shimmer
        ctx.drawImage(this.getGlowSprite('rgba(0, 229, 255, 0.45)'), -19, -59 + bob, 38, 28);
        ctx.drawImage(this.sprites.wear_crown_sea, -16, -56 + bob, 32, 26);
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_knight_soulcrown_helm' && this.isImgReady(this.sprites.wear_crown_cerberus)) {
        // Cerberus / Hellhound Soulcrown (永恆魂冠・聖騎士王盔): Molten-obsidian triple-fang fiery hellhound crown!
        ctx.drawImage(this.getGlowSprite('rgba(255, 87, 34, 0.48)'), -20, -59 + bob, 40, 28);
        ctx.drawImage(this.sprites.wear_crown_cerberus, -16, -56 + bob, 32, 26);
        drewBespokeCrown = true;
      } else if (helm.id === 'blood_cult_crown' && this.isImgReady(this.sprites.wear_crown_blood)) {
        // Blood Cult Usurper Thorn-Crown (血教・赤月篡位荊棘冠): Crimson briar thorns + scarlet blood-moon!
        ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.52)'), -19, -59 + bob, 38, 28);
        ctx.drawImage(this.sprites.wear_crown_blood, -16, -56 + bob, 32, 26);
        drewBespokeCrown = true;
      } else if (helm.id === 'saintess_halo_crown') {
        // Saintess Seraphim Halo Crown (聖女・熾天使聖環冠): Pure pearl-white winged tiara + floating angelic halo!
        ctx.drawImage(this.getGlowSprite('rgba(255, 245, 157, 0.58)'), -21, -64 + bob, 42, 30);
        if (this.isImgReady(this.sprites.wear_crown_saintess)) {
          ctx.drawImage(this.sprites.wear_crown_saintess, -17, -58 + bob, 34, 27);
        } else {
          ctx.strokeStyle = '#ffea00';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(0, -51 + bob, 14, 4.2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_priest_halo_diadem' && this.isImgReady(this.sprites.wear_crown_seraph)) {
        // Priest Exclusive Sovereign Seraph Dome Diadem (穹頂熾天使冠): Cathedral dome arch + six golden wings + sky-blue star crystal!
        ctx.drawImage(this.getGlowSprite('rgba(128, 216, 255, 0.52)'), -21, -61 + bob, 42, 30);
        ctx.drawImage(this.sprites.wear_crown_seraph, -17, -58 + bob, 34, 28);
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_mage_astral_diadem' && this.isImgReady(this.sprites.wear_crown_astral)) {
        // Mage Eternal Soulcrown Astral Diadem (星界大法師冠): Silver-violet crescent moon & galaxy crystal!
        ctx.drawImage(this.getGlowSprite('rgba(213, 0, 249, 0.44)'), -19, -59 + bob, 38, 26);
        ctx.drawImage(this.sprites.wear_crown_astral, -16, -56 + bob, 32, 24);
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_archer_eclipse_hood' && this.isImgReady(this.sprites.wear_crown_eclipse)) {
        // Archer Eternal Soulcrown Eclipse Wing-Circlet (蝕月神射手冠帽): Emerald-gold eclipsed-sun wing circlet!
        ctx.drawImage(this.getGlowSprite('rgba(105, 240, 174, 0.44)'), -19, -58 + bob, 38, 26);
        ctx.drawImage(this.sprites.wear_crown_eclipse, -16, -55 + bob, 32, 23);
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_assassin_night_mask' && this.isImgReady(this.sprites.wear_crown_phantom)) {
        // Assassin Eclipse Phantom Visage (蝕月影王面甲): Obsidian-violet horned shadow crest + crescent sigil!
        ctx.drawImage(this.getGlowSprite('rgba(170, 0, 255, 0.48)'), -19, -58 + bob, 38, 28);
        ctx.drawImage(this.sprites.wear_crown_phantom, -16, -55 + bob, 32, 26);
        drewBespokeCrown = true;
      } else if (helm.id === 'leg_berserker_wolfking_helm' && this.isImgReady(this.sprites.wear_boar_helm)) {
        // Berserker Hellhound/Wolfking Horned Helm (煉獄狼王骨角盔): Fierce molten-crimson horned beast helm!
        const wHelm = this.getTieredSprite(
          'berz_wolfking_helm',
          this.sprites.wear_boar_helm,
          'legendary',
          'rgba(255, 87, 34, 0.48)'
        );
        ctx.drawImage(this.getGlowSprite('rgba(255, 87, 34, 0.46)'), -21, -54 + bob, 42, 34);
        ctx.drawImage(wHelm, -18, -48 + bob, 36, 32);
        drewBespokeCrown = true;
      } else if (helm.id === 'dragon_king_crown' && this.isImgReady(this.sprites.wear_dragon_crown)) {
        // Dragon King Horned Golden Crown (龍王逆鱗黃金戰冠): Imperial golden dragon-horn war crown!
        ctx.drawImage(this.getGlowSprite('rgba(255, 213, 79, 0.56)'), -20, -59 + bob, 40, 28);
        ctx.drawImage(this.sprites.wear_dragon_crown, -16, -55 + bob, 32, 24);
        drewBespokeCrown = true;
      }

      if (!drewBespokeCrown && cls === 'mage') {
        // MAGE HOOD & CIRCLET: Matches the Mage's hooded cloak silhouette (Dragon horns / Blood crown / Mystic hood trim!)
        if (
          (helm.id.includes('dragon') || helm.id.includes('blood_cult') || helm.rarity === 'legendary') &&
          this.isImgReady(this.sprites.wear_dragon_crown)
        ) {
          const hoodCrown = this.getTieredSprite(
            `mage_crown_${helm.id.includes('blood_cult') ? 'blood' : 'dragon'}`,
            this.sprites.wear_dragon_crown,
            helm.rarity,
            helm.id.includes('blood_cult') ? 'rgba(255, 23, 68, 0.52)' : undefined
          );
          ctx.drawImage(hoodCrown, -15, -55 + bob, 30, 21);
        } else {
          // Pointed mystic sorcerer hood crest + glowing forehead rune gem matching D/C/B/A grade!
          const hoodCol =
            helm.rarity === 'epic'
              ? '#6a1b9a'
              : helm.rarity === 'rare'
                ? '#1565c0'
                : helm.rarity === 'uncommon'
                  ? '#2e7d32'
                  : '#455a64';
          const gemCol =
            helm.rarity === 'epic'
              ? '#ea80fc'
              : helm.rarity === 'rare'
                ? '#80d8ff'
                : '#69f0ae';
          ctx.fillStyle = hoodCol;
          ctx.beginPath();
          ctx.moveTo(-14, -36 + bob);
          ctx.lineTo(0, -54 + bob);
          ctx.lineTo(14, -36 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = gemCol;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = gemCol;
          ctx.fillRect(-2.5, -42 + bob, 5, 5);
        }
      } else if (!drewBespokeCrown && cls === 'archer') {
        // ARCHER LIGHT RANGER CIRCLET / PLUME: Agile crown or falcon feather crest (NEVER bulky knight plate!)
        if (
          (helm.id.includes('dragon') || helm.id.includes('blood_cult') || helm.rarity === 'legendary') &&
          this.isImgReady(this.sprites.wear_dragon_crown)
        ) {
          const rCrown = this.getTieredSprite(
            `archer_crown_${helm.id.includes('blood_cult') ? 'blood' : 'dragon'}`,
            this.sprites.wear_dragon_crown,
            helm.rarity,
            helm.id.includes('blood_cult') ? 'rgba(255, 23, 68, 0.52)' : undefined
          );
          ctx.drawImage(rCrown, -14, -54 + bob, 28, 20);
        } else {
          // Agile emerald/sapphire/amethyst ranger feather plume + headband!
          const bandCol =
            helm.rarity === 'epic'
              ? '#ab47bc'
              : helm.rarity === 'rare'
                ? '#29b6f6'
                : '#66bb6a';
          ctx.strokeStyle = bandCol;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-13, -36 + bob);
          ctx.quadraticCurveTo(0, -40 + bob, 13, -36 + bob);
          ctx.stroke();
          const fImg = this.getOrLoadIconSprite('./icons/item-grade_c_archer_feather.png?v=1');
          if (this.isImgReady(fImg)) {
            ctx.drawImage(fImg, -dir * 12 - 9, -54 + bob, 20, 20);
          }
        }
      } else if (!drewBespokeCrown && cls === 'berserker') {
        // BERSERKER FULL-FACE ENCLOSED WAR-HELM (Covers face with fierce horned visor — distinct from Knight's open-face helm!)
        if (
          (helm.id.includes('dragon') || helm.id.includes('blood_cult') || helm.rarity === 'legendary') &&
          this.isImgReady(this.sprites.wear_boar_helm)
        ) {
          const bHelm = this.getTieredSprite(
            `berz_helm_${helm.id.includes('blood_cult') ? 'blood' : 'dragon'}`,
            this.sprites.wear_boar_helm,
            helm.rarity,
            helm.id.includes('blood_cult') ? 'rgba(213, 0, 0, 0.55)' : 'rgba(255, 196, 42, 0.48)'
          );
          ctx.drawImage(bHelm, -18, -48 + bob, 36, 32);
        } else if (this.isImgReady(this.sprites.wear_knight_helm)) {
          // Full closed iron/crimson battle visor (intentionally covers the face for Berserker intimidation!)
          const closedHelm = this.getTieredSprite(
            'berz_closed_helm',
            this.sprites.wear_knight_helm,
            helm.rarity,
            helm.rarity === 'epic' ? 'rgba(183, 28, 28, 0.42)' : undefined
          );
          ctx.drawImage(closedHelm, -16, -46 + bob, 32, 30);
        }
      } else if (!drewBespokeCrown) {
        // KNIGHT OPEN-FACE WINGED HELMET / DRAGON CROWN (Hero's eyes & face stay 100% visible!)
        const isCrown =
          helm.id.includes('dragon') ||
          helm.id.includes('blood_cult') ||
          helm.id.includes('crown') ||
          helm.id.includes('diadem') ||
          helm.rarity === 'legendary';
        if (isCrown && this.isImgReady(this.sprites.wear_dragon_crown)) {
          const crownSpr = this.getTieredSprite(
            `knight_crown_${helm.id.includes('blood_cult') ? 'blood' : 'dragon'}`,
            this.sprites.wear_dragon_crown,
            helm.rarity,
            helm.id.includes('blood_cult') ? 'rgba(255, 23, 68, 0.52)' : undefined
          );
          ctx.drawImage(crownSpr, -16, -54 + bob, 32, 23);
        } else if (this.isImgReady(this.sprites.wear_knight_helm)) {
          const openHelm = this.getOpenFaceHelmetSprite(
            'wear_knight_helm',
            this.sprites.wear_knight_helm,
            helm.rarity
          );
          ctx.drawImage(openHelm, -17, -48 + bob, 34, 27);
        }
      }
    }

    // 2. KNIGHT 5-GRADE EVOLVING 32-BIT SHIELD (Positioned RIGHT OVER the Knight's front shield hand!)
    if (engine.save.heroClass === 'knight') {
      const rankScore: Record<Rarity, number> = {
        common: 0,
        uncommon: 1,
        rare: 2,
        epic: 3,
        legendary: 4,
      };
      const scoreToRarity: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
      // Shield tier scales cleanly with the Knight's Weapon/Armor progression across D -> C -> B -> A -> S!
      const shieldScore = Math.max(
        rankScore[eq.armor?.rarity ?? 'common'],
        rankScore[eq.weapon?.rarity ?? 'common']
      );
      const shieldGrade = scoreToRarity[shieldScore];
      // Front shield hand on class-knight.png is at x = +dir * 14, y = +2!
      const sx = dir * 14;
      const sy = 2 + bob;

      if (shieldGrade === 'common') {
        // D-Rank: Hammered Iron Squire Buckler
        const dImg = this.getOrLoadIconSprite('./icons/item-grade_d_knight_emblem.png?v=1');
        if (this.isImgReady(dImg)) {
          ctx.drawImage(dImg, sx - 11, sy - 11, 22, 22);
        }
      } else if (shieldGrade === 'uncommon') {
        // C-Rank: Emerald-Forged Kite Shield
        const baseSh = this.sprites.weapon_shield;
        if (this.isImgReady(baseSh)) {
          const cSh = this.getTieredSprite('shield_c', baseSh, 'uncommon', 'rgba(105, 240, 174, 0.34)');
          ctx.drawImage(cSh, sx - 12, sy - 13, 24, 26);
        }
      } else if (shieldGrade === 'rare') {
        // B-Rank: Sapphire Star-Wing Shield (Color & detail upgrade ONLY — ZERO glow effects below A-Rank!)
        const bImg = this.getOrLoadIconSprite('./icons/item-grade_b_knight_lancecrest.png?v=1');
        if (this.isImgReady(bImg)) {
          ctx.drawImage(bImg, sx - 13, sy - 13, 26, 26);
        }
      } else if (shieldGrade === 'epic') {
        // A-Rank: Dark Obsidian-Violet Paladin Tower Shield with subtle violet shimmer!
        const aImg = this.getOrLoadIconSprite('./icons/item-grade_a_knight_obsidian_seal.png?v=1');
        if (this.isImgReady(aImg)) {
          ctx.drawImage(this.getGlowSprite('rgba(224, 64, 251, 0.28)'), sx - 17, sy - 17, 34, 34);
          ctx.drawImage(aImg, sx - 14, sy - 14, 28, 28);
        }
      } else {
        // S-Rank: Prominent Blazing Sovereign Dragon-Gold Greatshield with golden crest radiance!
        const baseSh = this.sprites.weapon_shield;
        if (this.isImgReady(baseSh)) {
          ctx.drawImage(this.getGlowSprite('rgba(255, 213, 79, 0.70)'), sx - 24, sy - 24, 48, 48);
          const sSh = this.getTieredSprite('shield_s', baseSh, 'legendary', 'rgba(255, 196, 42, 0.56)');
          ctx.drawImage(sSh, sx - 15, sy - 16, 30, 32);
        }
      }
    }

    ctx.restore();
  }

  /**
   * Renders bespoke animated elemental/thematic weapon VFX along the weapon blade or tip
   * strictly matching the weapon's NAME & TIER (D-B = zero particles; A = subtle; S = dramatic signature VFX!).
   */
  private drawNamedWeaponVfx(
    ctx: CanvasRenderingContext2D,
    tipX: number,
    tipY: number,
    spread: number,
    time: number,
    wepId: string,
    grade: Rarity
  ): void {
    if (grade !== 'epic' && grade !== 'legendary') return;
    const id = wepId.toLowerCase();
    const isS = grade === 'legendary';
    const count = isS ? 4 : 2;
    ctx.save();

    if (id.includes('blood') || id.includes('crimson') || id.includes('scarlet') || id.includes('nihil')) {
      // Swirling crimson blood-diamond sparks & scarlet energy arcs!
      for (let i = 0; i < count; i++) {
        const a = time * 4.4 + (i * Math.PI * 2) / count;
        const px = tipX + Math.cos(a) * spread * 0.72;
        const py = tipY + Math.sin(a) * spread * 0.72;
        ctx.fillStyle = i % 2 === 0 ? '#ff1744' : '#ff8a80';
        ctx.beginPath();
        ctx.moveTo(px, py - 3.2);
        ctx.lineTo(px + 2.2, py);
        ctx.lineTo(px, py + 3.2);
        ctx.lineTo(px - 2.2, py);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id.includes('saintess') || id.includes('seraph') || id.includes('dawn') || id.includes('holy')) {
      // Floating pure white-gold holy cross-sparkles!
      for (let i = 0; i < count; i++) {
        const a = time * 3.1 + (i * Math.PI * 2) / count;
        const px = tipX + Math.cos(a) * spread * 0.78;
        const py = tipY + Math.sin(a) * spread * 0.65;
        const s = isS ? 3.4 : 2.3;
        ctx.strokeStyle = i % 2 === 0 ? '#fffde7' : '#ffd54f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - s, py);
        ctx.lineTo(px + s, py);
        ctx.moveTo(px, py - s);
        ctx.lineTo(px, py + s);
        ctx.stroke();
      }
    } else if (id.includes('frost') || id.includes('rime') || id.includes('glacier') || id.includes('ice')) {
      // Orbiting icy glacier crystal shards & frost twinkles!
      for (let i = 0; i < count; i++) {
        const a = -time * 3.6 + (i * Math.PI * 2) / count;
        const px = tipX + Math.cos(a) * spread * 0.7;
        const py = tipY + Math.sin(a) * spread * 0.7;
        ctx.fillStyle = i % 2 === 0 ? '#80d8ff' : '#e1f5fe';
        ctx.fillRect(px - 1.8, py - 1.8, 3.6, 3.6);
      }
    } else if (id.includes('storm') || id.includes('thunder') || id.includes('gale') || id.includes('lightning') || id.includes('wind')) {
      // Crackling electric cyan-gold lightning arcs!
      ctx.strokeStyle = isS ? '#40c4ff' : '#80d8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const j = Math.sin(time * 24) * 3.5;
      ctx.moveTo(tipX - spread * 0.55, tipY - spread * 0.35);
      ctx.lineTo(tipX + j, tipY);
      ctx.lineTo(tipX + spread * 0.55, tipY + spread * 0.35);
      ctx.stroke();
    } else if (id.includes('abyss') || id.includes('eclipse') || id.includes('astral') || id.includes('shadow') || id.includes('void') || id.includes('moon') || id.includes('fox')) {
      // Swirling mystic violet eclipse starlight wisps!
      for (let i = 0; i < count; i++) {
        const a = time * 3.8 + (i * Math.PI * 2) / count;
        const px = tipX + Math.cos(a) * spread * 0.75;
        const py = tipY + Math.sin(a) * spread * 0.65;
        ctx.fillStyle = i % 2 === 0 ? '#ea80fc' : '#b388ff';
        ctx.beginPath();
        ctx.arc(px, py, isS ? 2.2 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id.includes('dragon')) {
      // Imperial dragon-gold & azure-thunder twin-sparks!
      for (let i = 0; i < count; i++) {
        const a = time * 5.0 + (i * Math.PI * 2) / count;
        const px = tipX + Math.cos(a) * spread * 0.8;
        const py = tipY + Math.sin(a) * spread * 0.7;
        ctx.fillStyle = i % 2 === 0 ? '#ffd54f' : '#40c4ff';
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id.includes('fire') || id.includes('flame') || id.includes('hell') || id.includes('sun') || id.includes('pyre') || id.includes('ember') || id.includes('cerberus') || id.includes('lava') || isS) {
      // Blazing rising ember flame sparks!
      for (let i = 0; i < count; i++) {
        const phase = (time * 2.8 + i / count) % 1;
        const px = tipX + Math.sin(time * 7 + i * 2.1) * spread * 0.5;
        const py = tipY - phase * spread * 1.1;
        ctx.fillStyle = phase < 0.5 ? '#ffab00' : '#ff5722';
        ctx.beginPath();
        ctx.arc(px, py, (1 - phase) * (isS ? 2.8 : 2.0) + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawEquippedWeapon(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    facingLeft: boolean,
    previewMode = false
  ): void {
    const wep = engine.save.activeWeapon;
    const eqWep = engine.save.equipped.weapon;
    const eqWepId = eqWep?.id ?? '';
    const idLow = eqWepId.toLowerCase();
    const grade: Rarity = eqWep?.rarity ?? (engine.stats.weaponTier <= 1 ? 'common' : 'rare');
    const isFrost = Boolean(idLow.includes('frost') || idLow.includes('rime') || idLow.includes('glacier') || idLow.includes('ice'));
    const isBlood = Boolean(idLow.includes('blood') || idLow.includes('crimson') || idLow.includes('scarlet') || idLow.includes('nihil'));
    const isDragon = Boolean(idLow.includes('dragon'));
    const isSaintess = Boolean(idLow.includes('saintess') || idLow.includes('seraph') || idLow.includes('dawn'));
    const isAbyss = Boolean(idLow.includes('abyss') || idLow.includes('eclipse') || idLow.includes('astral') || idLow.includes('shadow') || idLow.includes('moon') || idLow.includes('fox') || idLow.includes('void'));
    const isStorm = Boolean(idLow.includes('storm') || idLow.includes('thunder') || idLow.includes('gale') || idLow.includes('wind') || idLow.includes('feather'));
    const isFlame = Boolean(idLow.includes('fire') || idLow.includes('flame') || idLow.includes('hell') || idLow.includes('sun') || idLow.includes('ember') || idLow.includes('pyre') || idLow.includes('cerberus') || idLow.includes('rooster'));
    const isBlossom = Boolean(idLow.includes('blossom') || idLow.includes('venom') || idLow.includes('emerald') || idLow.includes('oak'));

    const customTint = isSaintess
      ? 'rgba(255, 248, 200, 0.46)'
      : isFrost
        ? 'rgba(0, 229, 255, 0.44)'
        : isBlood
          ? 'rgba(255, 36, 72, 0.48)'
          : isDragon
            ? 'rgba(255, 180, 36, 0.48)'
            : isAbyss
              ? 'rgba(170, 0, 255, 0.42)'
              : isStorm
                ? 'rgba(64, 224, 208, 0.38)'
                : isFlame
                  ? 'rgba(255, 112, 32, 0.44)'
                  : isBlossom
                    ? 'rgba(105, 240, 174, 0.38)'
                    : undefined;
    const gradeScale: Record<Rarity, number> = {
      common: 0.88,
      uncommon: 0.96,
      rare: 1.04,
      epic: 1.12,
      legendary: 1.2,
    };
    const gs = gradeScale[grade];
    const recoil = previewMode ? 0 : engine.weaponRecoilTimer > 0 ? engine.weaponRecoilTimer / 0.2 : 0;
    // STRICT VFX TIER RULE:
    // - D / C / B Rank: ZERO weapon glow/particles (pure color & size/detail differences only!)
    // - A Rank (epic): Subtle refined glow!
    // - S Rank (legendary): Prominent radiant prestige glow + crisp star glints!
    const auraColor =
      grade === 'legendary'
        ? customTint ?? 'rgba(255, 213, 79, 0.68)'
        : grade === 'epic'
          ? customTint ?? 'rgba(224, 64, 251, 0.28)'
          : null;

    if (wep === 'sword') {
      let bespokeSwordKey: string | null = null;
      if (eqWepId === 'cerberus_soulblade') bespokeSwordKey = 'weapon_sword_cerberus';
      else if (eqWepId === 'dragon_knight_greatsword') bespokeSwordKey = 'weapon_sword_dragon';
      else if (eqWepId === 'saintess_knight_sword') bespokeSwordKey = 'weapon_sword_saintess';
      else if (eqWepId === 'blood_cult_knight_sword' || eqWepId === 'leg_knight_blood_greatsword') {
        bespokeSwordKey = 'weapon_sword_blood';
      }
      const bespokeImg = bespokeSwordKey ? this.sprites[bespokeSwordKey] : undefined;
      const useBespoke = Boolean(bespokeImg && this.isImgReady(bespokeImg));
      const baseImg = useBespoke
        ? bespokeImg!
        : grade === 'common'
          ? this.sprites.weapon_sword_t1
          : this.sprites.weapon_sword;
      if (this.isImgReady(baseImg)) {
        const swordSpr = useBespoke ? baseImg : this.getTieredSprite('wep_sword', baseImg, grade, customTint);
        ctx.save();
        if (previewMode) {
          // Held heroically in the Knight's right hand (left side of showcase pose, angled cleanly up-left!)
          ctx.translate(-15, 0);
          ctx.rotate(-0.56);
        } else {
          let bladeAngle = engine.pFacing + (facingLeft ? -0.55 : 0.55);
          if (engine.whirlwindTimer > 0) {
            bladeAngle = engine.time * 26;
          } else if (engine.attackSwingTimer > 0) {
            const swingP = 1 - engine.attackSwingTimer / 0.22;
            const eased = 1 - Math.pow(1 - swingP, 3);
            bladeAngle = engine.attackSwingAngle + engine.swingDir * (-1.35 + eased * 2.7);
          }
          ctx.translate(facingLeft ? 10 : -10, -4);
          ctx.rotate(bladeAngle + Math.PI / 2);
        }
        const sw = Math.round((useBespoke ? 26 : 20) * gs);
        const sh = Math.round((useBespoke ? 52 : 47) * gs);
        if (auraColor) {
          ctx.drawImage(this.getGlowSprite(auraColor), -sw * 0.95, -sh - 4, sw * 1.9, sh * 0.95);
        }
        ctx.drawImage(swordSpr, -sw / 2, -sh + 6, sw, sh);
        if (isDragon) {
          // Crackling Fire & Thunder Dragon Energy Arc along the Dragon Greatsword!
          ctx.strokeStyle = '#ff6d00';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4, -8);
          ctx.lineTo(5, -sh * 0.45);
          ctx.lineTo(-4, -sh * 0.78);
          ctx.lineTo(2, -sh + 6);
          ctx.stroke();
          ctx.strokeStyle = '#80d8ff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(4, -10);
          ctx.lineTo(-5, -sh * 0.52);
          ctx.lineTo(4, -sh * 0.85);
          ctx.stroke();
        }
        this.drawNamedWeaponVfx(ctx, 0, -sh * 0.62, 13, engine.time, eqWepId, grade);
        ctx.restore();
      }
      return;
    }

    if (wep === 'axe') {
      let bespokeAxeKey: string | null = null;
      if (eqWepId === 'goliath_titan_axe') bespokeAxeKey = 'weapon_axe_goliath';
      else if (eqWepId === 'dragon_berserker_axe') bespokeAxeKey = 'weapon_axe_dragon';
      else if (eqWepId === 'saintess_berserker_axe') bespokeAxeKey = 'weapon_axe_saintess';
      else if (eqWepId === 'blood_cult_berserker_axe' || eqWepId === 'leg_berserker_nihil_axe') {
        bespokeAxeKey = 'weapon_axe_blood';
      }
      const bespokeImg = bespokeAxeKey ? this.sprites[bespokeAxeKey] : undefined;
      const useBespoke = Boolean(bespokeImg && this.isImgReady(bespokeImg));
      const baseImg = useBespoke
        ? bespokeImg!
        : grade === 'common'
          ? this.sprites.weapon_axe_t1
          : this.sprites.weapon_axe;
      if (this.isImgReady(baseImg)) {
        const axeSpr = useBespoke ? baseImg : this.getTieredSprite('wep_axe', baseImg, grade, customTint);
        ctx.save();
        if (previewMode) {
          ctx.translate(-16, 0);
          ctx.rotate(-0.52);
        } else {
          let axeAngle = engine.pFacing + (facingLeft ? -0.6 : 0.6);
          if (engine.whirlwindTimer > 0) {
            axeAngle = engine.time * 24;
          } else if (engine.attackSwingTimer > 0) {
            const swingP = 1 - engine.attackSwingTimer / 0.25;
            const eased = 1 - Math.pow(1 - swingP, 3);
            axeAngle = engine.attackSwingAngle + engine.swingDir * (-1.45 + eased * 2.9);
          }
          ctx.translate(facingLeft ? 10 : -10, -4);
          ctx.rotate(axeAngle + Math.PI / 2);
        }
        const aw = Math.round((useBespoke ? 36 : 30) * gs);
        const ah = Math.round((useBespoke ? 54 : 52) * gs);
        if (auraColor) {
          ctx.drawImage(this.getGlowSprite(auraColor), -aw * 0.85, -ah - 2, aw * 1.7, ah * 0.85);
        }
        ctx.drawImage(axeSpr, -aw / 2, -ah + 6, aw, ah);
        if (isDragon) {
          ctx.strokeStyle = '#ff6d00';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-9, -ah * 0.45);
          ctx.lineTo(0, -ah * 0.85);
          ctx.lineTo(9, -ah * 0.45);
          ctx.stroke();
          ctx.strokeStyle = '#80d8ff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-6, -ah * 0.65);
          ctx.lineTo(6, -ah * 0.35);
          ctx.stroke();
        }
        this.drawNamedWeaponVfx(ctx, 0, -ah * 0.62, 15, engine.time, eqWepId, grade);
        ctx.restore();
      }
      return;
    }

    if (wep === 'fire_staff') {
      let bespokeStaffKey: string | null = null;
      if (eqWepId === 'leg_mage_hellfire_scepter') bespokeStaffKey = 'weapon_staff_hellfire';
      else if (eqWepId === 'dragon_mage_staff') bespokeStaffKey = 'weapon_staff_dragon';
      else if (eqWepId === 'saintess_mage_staff') bespokeStaffKey = 'weapon_staff_saintess';
      else if (eqWepId === 'blood_cult_mage_staff' || eqWepId === 'leg_mage_crimson_staff') {
        bespokeStaffKey = 'weapon_staff_blood';
      }
      const bespokeImg = bespokeStaffKey ? this.sprites[bespokeStaffKey] : undefined;
      const useBespoke = Boolean(bespokeImg && this.isImgReady(bespokeImg));
      const baseImg = useBespoke
        ? bespokeImg!
        : grade === 'common'
          ? this.sprites.weapon_staff_t1
          : this.sprites.weapon_staff;
      if (this.isImgReady(baseImg)) {
        const staffSpr = useBespoke ? baseImg : this.getTieredSprite('wep_staff', baseImg, grade, customTint);
        ctx.save();
        const sz = Math.round(48 * gs);
        const dir = facingLeft ? -1 : 1;
        // Exact pixel coordinates of the Mage's ACTUAL drawn fist in HeroAnimator (dh=64, topY=-40, fist at ~73% height => y=+6, x=±13)!
        const isCasting =
          !previewMode &&
          (engine.weaponRecoilTimer > 0 || engine.isCharging || engine.autoAttackHeld);
        const castBlend = isCasting
          ? Math.min(1, engine.isCharging || engine.autoAttackHeld ? 1 : engine.weaponRecoilTimer / 0.14)
          : 0;
        const thrust = isCasting ? recoil * 8 : 0;
        const handX = (previewMode ? 13 : dir * 13) + (isCasting ? Math.cos(engine.pFacing) * (4 + thrust) : 0);
        const handY = (previewMode ? 6 : 6) + (isCasting ? Math.sin(engine.pFacing) * (4 + thrust) : 0);

        // Staff PNG naturally points diagonally up-right (-45° = -PI/4):
        // - Idle / Walking / Inventory Preview: rotate by -PI/4 => DEAD VERTICAL UPRIGHT (-90°, 打直攞喺手)!
        // - Basic Attack / Casting: rotate by (pFacing + PI/4) => STAFF TIP POINTS STRAIGHT AT ENEMY (向前指向敵人)!
        const uprightRot = -Math.PI / 4 + Math.sin(engine.time * 3.2) * 0.03;
        const castRot = engine.pFacing + Math.PI / 4;
        // Shortest angular interpolation from upright (-PI/4) -> forward enemy aim (castRot)
        let deltaRot = ((castRot - uprightRot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const finalRot = previewMode ? -Math.PI / 4 : uprightRot + deltaRot * castBlend;

        ctx.translate(handX, handY);
        ctx.rotate(finalRot);

        // Staff grip lies at (0.38*sz, 0.62*sz) inside the square sprite; tip lies at (0.84*sz, 0.16*sz)!
        const gripX = sz * 0.38;
        const gripY = sz * 0.62;
        if (auraColor) {
          ctx.drawImage(this.getGlowSprite(auraColor), sz * 0.84 - gripX - 18, sz * 0.16 - gripY - 18, 36, 36);
        }
        ctx.drawImage(staffSpr, -gripX, -gripY, sz, sz);
        if (isDragon) {
          ctx.drawImage(this.getGlowSprite('rgba(64, 196, 255, 0.68)'), sz * 0.84 - gripX - 14, sz * 0.16 - gripY - 14, 28, 28);
        }
        this.drawNamedWeaponVfx(ctx, sz * 0.84 - gripX, sz * 0.16 - gripY, 13, engine.time, eqWepId, grade);
        // Bright fiery spell-charge muzzle flare right on the STAFF TIP when attacking!
        if (isCasting) {
          const tipLocalX = sz * 0.84 - gripX;
          const tipLocalY = sz * 0.16 - gripY;
          const flareR = 14 + recoil * 10;
          ctx.drawImage(
            this.getGlowSprite('rgba(255, 160, 0, 0.85)'),
            tipLocalX - flareR,
            tipLocalY - flareR,
            flareR * 2,
            flareR * 2
          );
          ctx.fillStyle = '#fff9c4';
          ctx.beginPath();
          ctx.arc(tipLocalX, tipLocalY, 3.8 + recoil * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Draw Mage's real fingers gripping RIGHT OVER the wooden shaft at (handX, handY) so the hand unmistakably holds the staff!
        ctx.save();
        ctx.translate(handX, handY);
        ctx.fillStyle = '#f5c095';
        ctx.fillRect(-3.5, -2.5, 7, 5);
        ctx.fillStyle = '#ffe0b2';
        ctx.fillRect(-2.5, -2, 5, 3);
        ctx.strokeStyle = '#3e2723';
        ctx.lineWidth = 1;
        ctx.strokeRect(-3.5, -2.5, 7, 5);
        ctx.restore();
      }
      return;
    }

    if (wep === 'bow') {
      let bespokeBowKey: string | null = null;
      if (eqWepId === 'thalassyr_tempest_bow') bespokeBowKey = 'weapon_bow_sea';
      else if (eqWepId === 'dragon_archer_bow') bespokeBowKey = 'weapon_bow_dragon';
      else if (eqWepId === 'saintess_archer_bow') bespokeBowKey = 'weapon_bow_saintess';
      else if (eqWepId === 'blood_cult_archer_bow' || eqWepId === 'leg_archer_bloodmoon_bow') {
        bespokeBowKey = 'weapon_bow_blood';
      }
      const bespokeImg = bespokeBowKey ? this.sprites[bespokeBowKey] : undefined;
      const useBespoke = Boolean(bespokeImg && this.isImgReady(bespokeImg));
      const baseImg = useBespoke
        ? bespokeImg!
        : grade === 'common'
          ? this.sprites.weapon_bow_t1
          : this.sprites.weapon_bow;
      if (this.isImgReady(baseImg)) {
        const bowSpr = useBespoke ? baseImg : this.getTieredSprite('wep_bow', baseImg, grade, customTint);
        ctx.save();
        const sz = Math.round(35 * gs);
        if (previewMode) {
          ctx.translate(15, -3);
          ctx.rotate(0.32);
          if (auraColor) {
            ctx.drawImage(this.getGlowSprite(auraColor), -10, -sz * 0.7, sz + 14, sz + 14);
          }
          ctx.drawImage(bowSpr, -sz * 0.35, -sz * 0.55, sz, sz);
          if (isDragon) {
            ctx.strokeStyle = '#ff6d00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -sz * 0.45);
            ctx.lineTo(14, -sz * 0.15);
            ctx.stroke();
            ctx.strokeStyle = '#80d8ff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(2, -sz * 0.2);
            ctx.lineTo(16, -sz * 0.45);
            ctx.stroke();
          }
          this.drawNamedWeaponVfx(ctx, sz * 0.25, -sz * 0.15, 13, engine.time, eqWepId, grade);
        } else {
          ctx.translate(0, -6);
          ctx.rotate(engine.pFacing + Math.PI / 4);
          const kick = -recoil * 6;
          if (auraColor) {
            ctx.drawImage(this.getGlowSprite(auraColor), -14 + kick, -sz - 2, sz + 12, sz + 12);
          }
          ctx.drawImage(bowSpr, -10 + kick, -sz + 4, sz, sz);
          this.drawNamedWeaponVfx(ctx, sz * 0.35 + kick, -sz * 0.55, 12, engine.time, eqWepId, grade);
          if (recoil > 0.1 || engine.isCharging) {
            ctx.strokeStyle = engine.isCharging ? '#80d8ff' : '#fff59d';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(2 + kick, -14);
            ctx.lineTo(22 + kick, -34);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      return;
    }

    if (wep === 'holy_scepter') {
      // Bespoke Priest Scepters: Dawn Scepter, Saintess Seraphim Scepter, Blood Cult Scepter, Dragon King Scepter each use UNIQUE 32-bit sprites!
      const wepId = eqWep?.id ?? '';
      let bespokeScepKey: string | null = null;
      if (wepId === 'leg_priest_dawn_scepter') bespokeScepKey = 'weapon_scepter_dawn';
      else if (wepId === 'saintess_priest_scepter') bespokeScepKey = 'weapon_scepter_saintess';
      else if (wepId === 'blood_cult_priest_scepter' || wepId === 'leg_priest_blood_scepter') {
        bespokeScepKey = 'weapon_scepter_blood';
      } else if (wepId === 'dragon_priest_scepter') bespokeScepKey = 'weapon_scepter_dragon';

      const bespokeImg = bespokeScepKey ? this.sprites[bespokeScepKey] : undefined;
      const useBespoke = Boolean(bespokeImg && this.isImgReady(bespokeImg));
      const baseImg = useBespoke
        ? bespokeImg!
        : grade === 'common'
          ? this.sprites.weapon_scepter_t1
          : this.sprites.weapon_scepter;
      if (this.isImgReady(baseImg)) {
        // Keep bespoke scepters in their pure signature artwork colors (don't muddy Saintess white-gold or Dawn azure with tint!)
        const scepSpr = useBespoke
          ? baseImg
          : this.getTieredSprite('wep_scepter', baseImg, grade, customTint);
        const scepAura =
          wepId === 'leg_priest_dawn_scepter'
            ? 'rgba(100, 220, 255, 0.72)'
            : wepId === 'saintess_priest_scepter'
              ? 'rgba(255, 248, 196, 0.78)'
              : wepId === 'blood_cult_priest_scepter' || wepId === 'leg_priest_blood_scepter'
                ? 'rgba(255, 23, 68, 0.68)'
                : wepId === 'dragon_priest_scepter'
                  ? 'rgba(255, 196, 42, 0.74)'
                  : auraColor;
        ctx.save();
        const sz = Math.round(46 * gs);
        const dir = facingLeft ? -1 : 1;
        const isCasting = !previewMode && (engine.weaponRecoilTimer > 0 || engine.isCharging || engine.autoAttackHeld);
        const castBlend = isCasting ? Math.min(1, engine.isCharging || engine.autoAttackHeld ? 1 : engine.weaponRecoilTimer / 0.14) : 0;
        const handX = (previewMode ? 14 : dir * 14) + (isCasting ? Math.cos(engine.pFacing) * 4 : 0);
        const handY = 5 + (isCasting ? Math.sin(engine.pFacing) * 4 : 0);
        const uprightRot = -Math.PI / 4 + Math.sin(engine.time * 3.0) * 0.03;
        const castRot = engine.pFacing + Math.PI / 4;
        const deltaRot = ((castRot - uprightRot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const finalRot = previewMode ? -Math.PI / 4 : uprightRot + deltaRot * castBlend;
        ctx.translate(handX, handY);
        ctx.rotate(finalRot);
        const gripX = sz * 0.36;
        const gripY = sz * 0.64;
        if (scepAura) {
          ctx.drawImage(this.getGlowSprite(scepAura), sz * 0.82 - gripX - 18, sz * 0.18 - gripY - 18, 36, 36);
        }
        ctx.drawImage(scepSpr, -gripX, -gripY, sz, sz);
        this.drawNamedWeaponVfx(ctx, sz * 0.82 - gripX, sz * 0.18 - gripY, 13, engine.time, eqWepId, grade);
        ctx.restore();
      }
      return;
    }

    if (wep === 'daggers') {
      // TRUE DUAL-WIELDING: ONE bespoke single dagger in LEFT hand + ONE bespoke single dagger in RIGHT hand!
      const wepId = eqWep?.id ?? '';
      let daggerKey = 'weapon_dagger_iron';
      let daggerAura: string | null = null;
      if (wepId === 'starter_iron_daggers') {
        daggerKey = 'weapon_dagger_iron';
      } else if (wepId === 'meadow_shadow_daggers') {
        daggerKey = 'weapon_dagger_nightfang';
      } else if (wepId === 'rare_assassin_feather_daggers') {
        daggerKey = 'weapon_dagger_gale';
      } else if (wepId === 'epic_assassin_frost_daggers') {
        daggerKey = 'weapon_dagger_frost';
        daggerAura = 'rgba(128, 216, 255, 0.36)';
      } else if (wepId === 'leg_assassin_abyss_daggers') {
        daggerKey = 'weapon_dagger_abyss';
        daggerAura = 'rgba(170, 0, 255, 0.66)';
      } else if (wepId === 'blood_cult_assassin_daggers' || wepId === 'leg_assassin_blood_daggers') {
        daggerKey = 'weapon_dagger_blood';
        daggerAura = 'rgba(255, 23, 68, 0.72)';
      } else if (wepId === 'dragon_assassin_daggers') {
        daggerKey = 'weapon_dagger_dragon';
        daggerAura = 'rgba(255, 196, 42, 0.74)';
      } else if (wepId === 'saintess_assassin_daggers') {
        daggerKey = 'weapon_dagger_saintess';
        daggerAura = 'rgba(255, 248, 196, 0.76)';
      } else {
        daggerKey = grade === 'common' ? 'weapon_dagger_iron' : 'weapon_dagger_abyss';
        daggerAura = auraColor;
      }

      const dagSpr = this.sprites[daggerKey] ?? this.sprites.weapon_daggers;
      if (this.isImgReady(dagSpr)) {
        const sz = Math.round(31 * gs);
        const gripX = sz * 0.27;
        const gripY = sz * 0.73;
        const tipLocalX = sz * 0.80 - gripX;
        const tipLocalY = sz * 0.20 - gripY;
        const sway = previewMode ? 0 : Math.sin(engine.time * 4.4) * 0.06;

        const drawSingleHandDagger = (
          hx: number,
          hy: number,
          rot: number,
          mirrorX: boolean
        ) => {
          ctx.save();
          ctx.translate(hx, hy);
          if (mirrorX) ctx.scale(-1, 1);
          ctx.rotate(rot);
          if (daggerAura) {
            ctx.drawImage(
              this.getGlowSprite(daggerAura),
              tipLocalX - 15,
              tipLocalY - 15,
              30,
              30
            );
          }
          ctx.drawImage(dagSpr, -gripX, -gripY, sz, sz);
          this.drawNamedWeaponVfx(ctx, tipLocalX, tipLocalY, 10, engine.time, eqWepId, grade);
          ctx.restore();
          // Real gripping fingers over the dagger hilt so each hand unmistakably holds its own blade!
          ctx.save();
          ctx.translate(hx, hy);
          ctx.fillStyle = '#f2c29b';
          ctx.fillRect(-2.8, -2.2, 5.6, 4.4);
          ctx.strokeStyle = '#2d1e17';
          ctx.lineWidth = 1;
          ctx.strokeRect(-2.8, -2.2, 5.6, 4.4);
          ctx.restore();
        };

        if (previewMode) {
          // Showcase Pose: LEFT hand (-15, +6) holds Left Blade angled up-left, RIGHT hand (+15, +6) holds Right Blade angled up-right!
          drawSingleHandDagger(-15, 6, 0.14, true);
          drawSingleHandDagger(15, 6, 0.14, false);
        } else if (engine.whirlwindTimer > 0) {
          // Phantom Thousand Cuts: Dual opposing whirling blades on both sides!
          const spin = engine.time * 28;
          drawSingleHandDagger(-13, 4, spin, true);
          drawSingleHandDagger(13, 4, spin + Math.PI, false);
        } else if (engine.attackSwingTimer > 0) {
          // Alternating lightning-fast twin-hand slashes!
          const p = 1 - engine.attackSwingTimer / 0.18;
          const activeSlash = engine.attackSwingAngle + engine.swingDir * (-1.35 + p * 2.7) + Math.PI / 4;
          const rightLead = engine.swingDir >= 0;
          if (rightLead) {
            // Left hand poised in ready guard; right hand whips forward slashing!
            drawSingleHandDagger(-15, 6, 0.25 + sway, true);
            drawSingleHandDagger(14 + Math.cos(engine.attackSwingAngle) * 5, 5 + Math.sin(engine.attackSwingAngle) * 4, activeSlash, false);
          } else {
            // Right hand poised in ready guard; left hand whips forward slashing!
            drawSingleHandDagger(-14 + Math.cos(engine.attackSwingAngle) * 5, 5 + Math.sin(engine.attackSwingAngle) * 4, activeSlash, false);
            drawSingleHandDagger(15, 6, 0.25 - sway, false);
          }
        } else {
          // Idle / Running: Both hands clearly separated at (-15, +6) and (+15, +6), each gripping its own distinct dagger!
          const tilt = facingLeft ? -0.08 : 0.08;
          drawSingleHandDagger(-15, 6, 0.16 + sway - tilt, true);
          drawSingleHandDagger(15, 6, 0.16 - sway + tilt, false);
        }
      }
      return;
    }

    if (wep === 'egg_bazooka') {
      const eggImg = this.sprites.weapon_egg;
      if (this.isImgReady(eggImg)) {
        ctx.save();
        if (previewMode) {
          ctx.translate(13, -4);
          ctx.rotate(0.15);
          ctx.drawImage(this.getGlowSprite('rgba(255, 234, 0, 0.55)'), -16, -34, 52, 52);
          ctx.drawImage(eggImg, -10, -28, 42, 42);
        } else {
          ctx.translate(0, -6);
          ctx.rotate(engine.pFacing + Math.PI / 4);
          const kick = -recoil * 9;
          ctx.drawImage(eggImg, -12 + kick, -34, 42, 42);
          if (recoil > 0.45) {
            ctx.fillStyle = '#fff59d';
            ctx.fillRect(18 + kick, -36, 12, 12);
            ctx.fillStyle = '#ff6d00';
            ctx.fillRect(22 + kick, -40, 10, 10);
          }
        }
        ctx.restore();
      }
    }
  }

  /** Multi-layered anime-RPG skill spectacle for all 6 classes (zero shadowBlur -> buttery 60+ FPS on mobile!). */
  private drawSpectacularSkillVfx(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    for (const fx of engine.skillBursts) {
      const p = Math.max(0, Math.min(1, fx.age / fx.maxAge));
      const fade = 1 - p;
      ctx.save();
      if (fx.kind === 'knight_whirl') {
        // Triple expanding golden rings + 8 orbiting radiant sword-afterimage blades!
        ctx.translate(fx.x, fx.y);
        for (let r = 0; r < 3; r++) {
          const rad = fx.radius * (0.45 + p * 0.65 - r * 0.14);
          if (rad <= 4) continue;
          ctx.globalAlpha = fade * (0.9 - r * 0.22);
          ctx.strokeStyle = r === 0 ? '#ffea00' : r === 1 ? '#ffffff' : '#ffab40';
          ctx.lineWidth = 7 - r * 2;
          ctx.beginPath();
          ctx.arc(0, 0, rad, p * 12 + r * 1.1, p * 12 + r * 1.1 + Math.PI * 1.55);
          ctx.stroke();
        }
        ctx.globalAlpha = fade * 0.92;
        for (let i = 0; i < 8; i++) {
          const a = p * 14 + (i * Math.PI) / 4;
          const bx = Math.cos(a) * (fx.radius * (0.52 + p * 0.35));
          const by = Math.sin(a) * (fx.radius * (0.52 + p * 0.35));
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = '#fff59d';
          ctx.fillRect(-3, -18, 6, 30);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1.5, -18, 3, 28);
          ctx.restore();
        }
      } else if (fx.kind === 'mage_nova') {
        // Rotating crimson-gold arcane hexagram magic circle + expanding flame nova!
        ctx.translate(fx.x, fx.y);
        const rad = fx.radius * (0.35 + p * 0.72);
        ctx.globalAlpha = fade * 0.88;
        ctx.drawImage(this.getGlowSprite('rgba(255, 109, 0, 0.75)'), -rad, -rad, rad * 2, rad * 2);
        ctx.strokeStyle = '#ffab40';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(p * 4.5);
        for (let tri = 0; tri < 2; tri++) {
          ctx.strokeStyle = tri === 0 ? '#ffea00' : '#ff3d00';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let k = 0; k <= 3; k++) {
            const a = (k * Math.PI * 2) / 3 + tri * Math.PI;
            const px = Math.cos(a) * rad * 0.82;
            const py = Math.sin(a) * rad * 0.82;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      } else if (fx.kind === 'archer_barrage') {
        // Luminous cyan gale wind-circle + sweeping wind ribbons along firing cone!
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.globalAlpha = fade * 0.9;
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(14, 0, 34 + p * 95, -0.52, 0.52);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.13;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
          ctx.lineTo(Math.cos(a) * (48 + p * 125), Math.sin(a) * (48 + p * 125));
          ctx.stroke();
        }
      } else if (fx.kind === 'berserker_quake') {
        // Crimson-molten seismic star fissures + triple shockwave rings!
        ctx.translate(fx.x, fx.y);
        const rad = fx.radius * (0.3 + p * 0.78);
        ctx.globalAlpha = fade * 0.9;
        ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.72)'), -rad, -rad, rad * 2, rad * 2);
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4 + 0.15;
          ctx.strokeStyle = k % 2 === 0 ? '#ff1744' : '#ffab00';
          ctx.lineWidth = 5 - p * 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * rad * 0.55 + Math.cos(a + 0.2) * 12, Math.sin(a) * rad * 0.55 + Math.sin(a + 0.2) * 12);
          ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ff6d00';
        ctx.lineWidth = 6 * fade;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'priest_heal') {
        // Heavenly Golden Sanctuary Circle + 3 Descending Sky Beams + Rising Emerald-Gold Light Feathers!
        ctx.translate(fx.x, fx.y);
        const rad = fx.radius * (0.55 + p * 0.48);
        ctx.globalAlpha = fade * 0.92;
        ctx.drawImage(this.getGlowSprite('rgba(255, 245, 157, 0.75)'), -rad, -rad, rad * 2, rad * 2);
        // Descending sky beams
        for (const ox of [-34, 0, 34]) {
          const bw = ox === 0 ? 28 : 16;
          const grad = ctx.createLinearGradient(ox, -260, ox, 24);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(0.5, 'rgba(255, 245, 157, 0.75)');
          grad.addColorStop(1, 'rgba(105, 240, 174, 0.35)');
          ctx.fillStyle = grad;
          ctx.fillRect(ox - bw / 2, -260, bw, 284);
        }
        ctx.strokeStyle = '#69f0ae';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fff59d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.74, 0, Math.PI * 2);
        ctx.stroke();
        // Rising golden cross-sparks
        for (let i = 0; i < 8; i++) {
          const a = p * 3 + (i * Math.PI) / 4;
          const sx = Math.cos(a) * rad * 0.65;
          const sy = Math.sin(a) * rad * 0.45 - p * 85;
          ctx.fillStyle = i % 2 === 0 ? '#69f0ae' : '#ffffff';
          ctx.fillRect(sx - 5, sy - 1.5, 10, 3);
          ctx.fillRect(sx - 1.5, sy - 5, 3, 10);
        }
      } else if (fx.kind === 'priest_smite') {
        // 5 Blazing Golden-Azure Sky Judgment Pillars + Celestial Judgment Seal!
        ctx.translate(fx.x, fx.y);
        const rad = fx.radius * (0.45 + p * 0.6);
        ctx.globalAlpha = fade * 0.94;
        ctx.drawImage(this.getGlowSprite('rgba(255, 213, 79, 0.8)'), -rad, -rad, rad * 2, rad * 2);
        for (let i = 0; i < 5; i++) {
          const a = fx.angle + (i * Math.PI * 2) / 5;
          const px = Math.cos(a) * (rad * 0.62);
          const py = Math.sin(a) * (rad * 0.62);
          ctx.fillStyle = 'rgba(255, 234, 0, 0.78)';
          ctx.fillRect(px - 11, py - 240, 22, 244);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - 4, py - 240, 8, 244);
          ctx.strokeStyle = '#40c4ff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 20 + p * 28, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'assassin_cuts') {
        // 4 Shadow Afterimages along Dash Trail + Crisscrossing Neon Amethyst-Cyan X-Slash Lasers!
        const sx = fx.fromX ?? fx.x;
        const sy = fx.fromY ?? fx.y;
        ctx.globalAlpha = fade * 0.85;
        for (let i = 0; i < 4; i++) {
          const t = i / 4;
          const ax = sx + (fx.x - sx) * t;
          const ay = sy + (fx.y - sy) * t;
          ctx.drawImage(this.getGlowSprite('rgba(224, 64, 251, 0.55)'), ax - 24, ay - 36, 48, 56);
        }
        ctx.translate(fx.x, fx.y);
        const rad = fx.radius * (0.65 + p * 0.42);
        // 6 dazzling crisscrossed neon slash cuts!
        for (let k = 0; k < 6; k++) {
          const a = fx.angle + k * 0.54;
          ctx.strokeStyle = k % 2 === 0 ? '#e040fb' : '#80d8ff';
          ctx.lineWidth = 6 * fade + 1.5;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(a) * rad, -Math.sin(a) * rad);
          ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2 * fade;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    // ZERO ctx.shadowBlur (major iOS Safari frame-drop killer!) — uses crisp fast translucent halo instead!
    for (const p of engine.projectiles) {
      if (inView && !inView(p.x, p.y, 60)) continue;
      ctx.save();
      if (p.kind === 'holy_orb') {
        ctx.drawImage(this.getGlowSprite('rgba(255, 245, 157, 0.78)'), p.x - p.radius * 2.2, p.y - p.radius * 2.2, p.radius * 4.4, p.radius * 4.4);
        ctx.fillStyle = '#fffde7';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (p.kind === 'arrow') {
        const a = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        if (p.homing) {
          ctx.drawImage(this.getGlowSprite('rgba(255, 234, 0, 0.55)'), -16, -16, 32, 32);
        }
        ctx.strokeStyle = p.homing ? '#ffea00' : '#ffffff';
        ctx.lineWidth = p.homing ? 4.2 : 3.5;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = p.glowColor ?? '#80d8ff';
        ctx.fillRect(8, -3, 6, 6);
      } else if (p.kind === 'sword_wave' || p.kind === 'axe_wave') {
        // S-Rank Melee 3rd-Hit Signature Mid-Range Crescent Sword-Qi / Crimson Axe Cleave Shockwave!
        const a = Math.atan2(p.vy, p.vx);
        const isAxeW = p.kind === 'axe_wave';
        const r = isAxeW ? 32 : 26;
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.drawImage(
          this.getGlowSprite(isAxeW ? 'rgba(255, 82, 82, 0.65)' : 'rgba(64, 196, 255, 0.62)'),
          -r * 1.4,
          -r * 1.4,
          r * 2.8,
          r * 2.8
        );
        ctx.strokeStyle = p.color;
        ctx.lineWidth = isAxeW ? 10 : 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-8, 0, r, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isAxeW ? 4 : 3.2;
        ctx.beginPath();
        ctx.arc(-5, 0, r - 2, -0.88, 0.88);
        ctx.stroke();
      } else if (p.kind === 'ahri_orb') {
        // Ahri Q Boomerang Spirit Orb: luminous cyan-to-sakura-pink glowing crystal sphere with petal trail!
        ctx.drawImage(
          this.getGlowSprite(p.returning ? 'rgba(255, 128, 171, 0.85)' : 'rgba(128, 216, 255, 0.82)'),
          p.x - 36,
          p.y - 36,
          72,
          72
        );
        ctx.fillStyle = p.returning ? '#ff80ab' : '#40c4ff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.returning ? '#ffffff' : '#f8bbd0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 5, engine.time * 8, engine.time * 8 + Math.PI * 1.4);
        ctx.stroke();
      } else if (p.kind === 'death_wave') {
        // Black Blade Crypt Warden Signature: Razor-Sharp Crimson-Black Destined Death Crescent Wave!
        const a = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.drawImage(this.getGlowSprite('rgba(255, 23, 68, 0.78)'), -42, -42, 84, 84);
        // Outer blazing crimson edge
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-10, 0, 28, -1.08, 1.08);
        ctx.stroke();
        // Pitch-black Destined Death inner core blade
        ctx.strokeStyle = '#0d0206';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(-10, 0, 28, -0.96, 0.96);
        ctx.stroke();
        // Antique-gold rune highlight edge
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-6, 0, 28, -0.82, 0.82);
        ctx.stroke();
      } else if (p.kind === 'ahri_charm') {
        // Ahri E Glowing Pink Heart Kiss Charm Projectile!
        ctx.translate(p.x, p.y);
        ctx.drawImage(this.getGlowSprite('rgba(255, 64, 129, 0.82)'), -32, -32, 64, 64);
        ctx.fillStyle = '#ff4081';
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.bezierCurveTo(-18, -2, -16, -16, 0, -6);
        ctx.bezierCurveTo(16, -16, 18, -2, 0, 12);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.kind === 'lightning_spear') {
        // Blazing Vertical Golden-Cyan Dragon Lightning Spear (`雷電矛`) with crackling electric tail!
        const a = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        // Trailing jagged lightning bolt streak behind the spear!
        ctx.strokeStyle = 'rgba(64, 196, 255, 0.78)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-78, 0);
        ctx.lineTo(-56, -7);
        ctx.lineTo(-36, 7);
        ctx.lineTo(-18, -5);
        ctx.lineTo(0, 0);
        ctx.stroke();
        // Outer golden-cyan glow aura
        ctx.fillStyle = 'rgba(64, 196, 255, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Spear shaft + golden crossguard + bright white-hot barbed spearhead
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(-30, -5, 48, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-26, -2.5, 44, 5);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(10, -12, 6, 24);
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.moveTo(16, -11);
        ctx.lineTo(40, 0);
        ctx.lineTo(16, 11);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.kind === 'egg_rocket') {
        const a = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        // Fast glow halo
        ctx.fillStyle = 'rgba(255, 234, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        // Rocket flame exhaust
        ctx.fillStyle = '#ff6d00';
        ctx.beginPath();
        ctx.moveTo(-11, -5);
        ctx.lineTo(-24 - Math.random() * 8, 0);
        ctx.lineTo(-11, 5);
        ctx.closePath();
        ctx.fill();
        // Mega Egg body
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffab00';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        if (p.glowColor) {
          ctx.globalAlpha = 0.32;
          ctx.fillStyle = p.glowColor;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    if (engine.particles.length === 0) return;
    ctx.save();
    for (const p of engine.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  private drawAmbientAtmosphere(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const { width, height, theme, id } = engine.zoneDef;
    ctx.save();
    const count = 26;
    for (let i = 0; i < count; i++) {
      const seed = i * 197.3;
      const x = ((seed * 13 + engine.time * (theme === 'fire' ? 18 : 26)) % (width - 80)) + 40;
      const y =
        ((seed * 7 +
          (theme === 'fire' ? -engine.time * 34 : Math.sin(engine.time * 1.4 + i) * 32) +
          height * 4) %
          (height - 80)) +
        40;
      if (id === 'evergaol_frost') {
        // Drifting icy snowflakes & frost sparkles!
        ctx.fillStyle = i % 2 === 0 ? 'rgba(225, 245, 254, 0.85)' : 'rgba(128, 216, 255, 0.72)';
        ctx.fillRect(x, y, 5, 5);
      } else if (id === 'catacomb_crypt') {
        // Floating violet & cyan spectral tomb wisps!
        ctx.fillStyle = i % 2 === 0 ? 'rgba(206, 147, 216, 0.78)' : 'rgba(77, 208, 225, 0.68)';
        ctx.fillRect(x, y, 5, 5);
      } else if (id === 'shrine_fox') {
        // Dreamy floating pink sakura petals & cyan-white kitsune spirit fireflies!
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(128, 216, 255, 0.85)'
            : i % 3 === 1
              ? 'rgba(255, 128, 171, 0.88)'
              : 'rgba(255, 240, 248, 0.88)';
        ctx.fillRect(x, y, i % 3 === 0 ? 5 : 7, 4);
      } else if (id === 'dragon_sanctum' || id === 'dragon_throne') {
        // Split West Crimson Dragon-Embers & East Azure Thunder-Sparks drifting across Dragonbone Peak!
        ctx.fillStyle =
          x < width * 0.5
            ? i % 2 === 0
              ? 'rgba(255, 87, 34, 0.88)'
              : 'rgba(255, 213, 79, 0.8)'
            : i % 2 === 0
              ? 'rgba(64, 196, 255, 0.88)'
              : 'rgba(224, 247, 250, 0.82)';
        ctx.fillRect(x, y, 5, 5);
      } else if (id === 'evergaol_blood') {
        // Rising crimson blood-sparks & gold flecks!
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 213, 79, 0.78)' : 'rgba(255, 23, 68, 0.85)';
        ctx.fillRect(x, y, 5, 5);
      } else if (theme === 'meadow') {
        // Golden fireflies / pollen
        ctx.fillStyle = `rgba(255, 241, 118, ${0.4 + Math.sin(engine.time * 4 + i) * 0.35})`;
        ctx.fillRect(x, y, 4, 4);
      } else if (theme === 'cherry') {
        // Drifting pink cherry-blossom petals
        ctx.fillStyle = 'rgba(248, 187, 208, 0.82)';
        ctx.fillRect(x, y, 6, 4);
      } else if (theme === 'nest') {
        // Drifting white feathers
        ctx.fillStyle = 'rgba(255, 248, 225, 0.65)';
        ctx.fillRect(x, y, 7, 3);
      } else if (theme === 'water') {
        ctx.fillStyle = 'rgba(178, 235, 242, 0.55)';
        ctx.fillRect(x, y, 4, 4);
      } else if (theme === 'fire') {
        // Rising glowing embers!
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 145, 0, 0.85)' : 'rgba(255, 234, 0, 0.75)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
    ctx.restore();
  }

  private drawDynamicLighting(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Uses cached 64x64 radial glow sprites (ZERO per-frame createRadialGradient allocations!)
    const addGlow = (x: number, y: number, r: number, color: string) => {
      if (inView && !inView(x, y, r)) return;
      const spr = this.getGlowSprite(color);
      ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    };

    const flick = 1 + Math.sin(engine.time * 14) * 0.08;
    if (engine.zoneDef.safeCamp) {
      addGlow(engine.zoneDef.safeCamp.x, engine.zoneDef.safeCamp.y, 240 * flick, 'rgba(255, 145, 0, 0.24)');
    } else if (engine.zoneDef.id === 'temple_fire') {
      addGlow(2000, 630, 340 * flick, 'rgba(255, 61, 0, 0.16)');
      if (engine.boss && !engine.boss.defeated) {
        addGlow(engine.boss.x, engine.boss.y, 220 * flick, 'rgba(255, 109, 0, 0.30)');
      }
    } else if (engine.zoneDef.id === 'elder_forest') {
      addGlow(700, 520, 320, 'rgba(0, 229, 255, 0.11)');
    } else if (engine.zoneDef.id === 'temple_earth') {
      addGlow(1920, 600, 290, 'rgba(255, 193, 7, 0.14)');
    } else if (engine.zoneDef.id === 'temple_water') {
      addGlow(1937, 630, 300, 'rgba(0, 229, 255, 0.14)');
    } else if (engine.zoneDef.id === 'evergaol_frost') {
      addGlow(800, 800, 420, 'rgba(128, 216, 255, 0.18)');
    } else if (engine.zoneDef.id === 'catacomb_crypt') {
      addGlow(2440, 750, 360, 'rgba(186, 104, 200, 0.20)');
    } else if (engine.zoneDef.id === 'evergaol_blood') {
      addGlow(900, 900, 440 * flick, 'rgba(255, 23, 68, 0.22)');
    }

    // Projectiles light glow (capped at 6 glows per frame for locked 60FPS on iOS Safari!)
    let glowCount = 0;
    for (const p of engine.projectiles) {
      if (glowCount >= 6) break;
      if (p.kind === 'fireball' || p.kind === 'egg_rocket' || p.kind === 'hell_fireball') {
        addGlow(p.x, p.y, 44, 'rgba(255, 145, 0, 0.28)');
        glowCount += 1;
      }
    }

    ctx.restore();
  }

  private drawRainbowArch(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const colors = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#2979ff', '#d500f9'];
    ctx.save();
    ctx.globalAlpha = 0.4 + Math.sin(time * 3) * 0.1;
    for (let i = 0; i < colors.length; i++) {
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x - 160, y + 10, 180 - i * 7, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Renders Elden Ring Ancient Battlefield Sword Monuments (environmental storytelling slabs!) */
  private drawLoreMonuments(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    const mons = getMonumentsForZone(engine.zoneDef.id);
    for (const m of mons) {
      if (inView && !inView(m.x, m.y, 100)) continue;
      const seen = Boolean(engine.save.discoveredMonuments?.includes(m.id));
      ctx.save();
      ctx.translate(m.x, m.y);
      if (!seen) {
        ctx.drawImage(this.getGlowSprite('rgba(255, 224, 130, 0.36)'), -38, -50, 76, 76);
      }
      // Carved stone plinth + planted ancient memorial broadsword!
      ctx.fillStyle = '#37474f';
      ctx.fillRect(-18, -8, 36, 14);
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(-14, -42, 28, 36);
      ctx.fillStyle = seen ? '#90a4ae' : '#ffd54f';
      ctx.fillRect(-8, -36, 16, 4);
      ctx.fillRect(-10, -28, 20, 3);
      ctx.fillRect(-7, -21, 14, 3);
      // Planted iron sword beside monument
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(14, -36, 4, 34);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(9, -28, 14, 3);
      ctx.restore();
    }
  }

  /** Renders glowing Elden Ring Golden Seed illusory saplings on Maps 1-4! */
  private drawGoldenSeeds(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    const seeds = getActiveGoldenSeedsForZone(engine.save, engine.zoneDef.id);
    for (const s of seeds) {
      if (inView && !inView(s.x, s.y, 100)) continue;
      const pulse = 0.8 + Math.sin(engine.time * 4.2 + s.x) * 0.2;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.drawImage(this.getGlowSprite('rgba(255, 213, 79, 0.45)'), -42, -52, 84, 84);
      // Golden illusory Erdtree sapling trunk + luminous canopy
      ctx.fillStyle = '#ffb300';
      ctx.fillRect(-4, -26, 8, 30);
      ctx.fillStyle = '#ffea00';
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(0, -30, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffde7';
      ctx.beginPath();
      ctx.arc(-4, -34, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** Renders ANY 32-bit Spirit Ash sprite with an authentic Elden Ring semi-transparent spectral ghost tint (透明色靈體)! */
  private drawSpectralSpiritSprite(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    tintCss: string,
    alpha: number
  ): void {
    const tc = this.tintCanvas;
    const tg = this.tintCtx;
    const cw = Math.min(256, Math.max(64, Math.ceil(dw)));
    const ch = Math.min(256, Math.max(64, Math.ceil(dh)));
    tg.save();
    tg.clearRect(0, 0, tc.width, tc.height);
    tg.globalCompositeOperation = 'source-over';
    tg.drawImage(img, 0, 0, cw, ch);
    // Ethereal translucent spectral-blue/themed glaze preserving full 32-bit line art & silhouette!
    tg.globalCompositeOperation = 'source-atop';
    tg.fillStyle = tintCss;
    tg.fillRect(0, 0, cw, ch);
    tg.restore();

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(tc, 0, 0, cw, ch, dx, dy, dw, dh);
    ctx.restore();
  }

  /** Renders all 15 autonomous spectral Spirit Bell Summons with bespoke 32-bit sprites & translucent Elden Ring spirit-ghost shader! */
  private drawSpiritAlly(
    ctx: CanvasRenderingContext2D,
    a: SoulEngine['allies'][number],
    time: number
  ): void {
    const isFlyer =
      a.ashId === 'ash_hawk' ||
      a.ashId === 'ash_storm_eagle' ||
      a.ashId === 'ash_jellyfish' ||
      a.ashId === 'ash_void_drake';
    const bob = Math.sin(time * (isFlyer ? 11 : 7) + a.x * 0.08) * (isFlyer ? 6.5 : 3.2);
    const colorMap: Record<string, { main: string; light: string; tint: string; glow: string; size: number; facesLeft?: boolean }> = {
      ash_wolves: { main: '#40c4ff', light: '#e1f5fe', tint: 'rgba(130, 225, 255, 0.42)', glow: 'rgba(64, 196, 255, 0.46)', size: 84 },
      ash_jellyfish: { main: '#80deea', light: '#e0f7fa', tint: 'rgba(130, 240, 255, 0.44)', glow: 'rgba(128, 222, 234, 0.52)', size: 86 },
      ash_militia: { main: '#90caf9', light: '#e3f2fd', tint: 'rgba(145, 210, 255, 0.44)', glow: 'rgba(144, 202, 249, 0.44)', size: 84 },
      ash_bear: { main: '#ffab40', light: '#fff3e0', tint: 'rgba(160, 220, 255, 0.36)', glow: 'rgba(128, 216, 255, 0.48)', size: 106, facesLeft: true },
      ash_storm_eagle: { main: '#ffd54f', light: '#fff8e1', tint: 'rgba(140, 225, 255, 0.38)', glow: 'rgba(128, 216, 255, 0.48)', size: 92, facesLeft: true },
      ash_archer_maiden: { main: '#b388ff', light: '#ede7f6', tint: 'rgba(155, 215, 255, 0.42)', glow: 'rgba(179, 136, 255, 0.48)', size: 86 },
      ash_hawk: { main: '#69f0ae', light: '#e8f5e9', tint: 'rgba(130, 235, 225, 0.42)', glow: 'rgba(105, 240, 174, 0.46)', size: 86 },
      ash_knight: { main: '#29b6f6', light: '#e1f5fe', tint: 'rgba(125, 220, 255, 0.42)', glow: 'rgba(64, 196, 255, 0.48)', size: 92 },
      ash_fox_spirit: { main: '#ff80ab', light: '#fce4ec', tint: 'rgba(175, 225, 255, 0.36)', glow: 'rgba(128, 216, 255, 0.5)', size: 102, facesLeft: true },
      ash_healer_maiden: { main: '#69f0ae', light: '#ffffff', tint: 'rgba(145, 245, 225, 0.4)', glow: 'rgba(105, 240, 174, 0.5)', size: 86 },
      ash_lion: { main: '#ffd54f', light: '#ff8a65', tint: 'rgba(165, 225, 255, 0.38)', glow: 'rgba(128, 216, 255, 0.46)', size: 94, facesLeft: true },
      ash_sun_golem: { main: '#ffca28', light: '#fff8e1', tint: 'rgba(165, 225, 255, 0.38)', glow: 'rgba(128, 216, 255, 0.48)', size: 104 },
      ash_black_knife: { main: '#ff5252', light: '#ff8a80', tint: 'rgba(155, 205, 255, 0.4)', glow: 'rgba(255, 82, 82, 0.44)', size: 86 },
      ash_mist_scorpion: { main: '#4dd0e1', light: '#e0f7fa', tint: 'rgba(110, 235, 225, 0.44)', glow: 'rgba(0, 229, 255, 0.48)', size: 96, facesLeft: true },
      ash_mist_anubis: { main: '#00e676', light: '#b9f6ca', tint: 'rgba(115, 240, 185, 0.42)', glow: 'rgba(0, 230, 118, 0.5)', size: 102 },
      ash_necro_knight: { main: '#00e676', light: '#e8f5e9', tint: 'rgba(105, 245, 195, 0.44)', glow: 'rgba(0, 230, 118, 0.54)', size: 112, facesLeft: true },
      ash_mimic: { main: '#e040fb', light: '#f3e5f5', tint: 'rgba(185, 195, 255, 0.46)', glow: 'rgba(224, 64, 251, 0.48)', size: 76 },
      ash_void_drake: { main: '#80d8ff', light: '#ffea00', tint: 'rgba(130, 225, 255, 0.44)', glow: 'rgba(64, 196, 255, 0.54)', size: 124, facesLeft: true },
    };
    const cfg = colorMap[a.ashId] || colorMap.ash_wolves;
    const lifeFade = Math.min(1, Math.max(0.25, a.lifeTimer / 2.5));
    // Authentic translucent Spirit Ash ghost shimmer (~56-64% opacity so EVERY ash is clearly semi-transparent!)
    const spiritAlpha = lifeFade * (0.58 + Math.sin(time * 5 + a.x * 0.05) * 0.06);

    ctx.save();
    ctx.translate(a.x, a.y + bob);

    // Ethereal translucent spectral mist halo + ground summoning ring
    const haloR = cfg.size * 0.62;
    ctx.save();
    ctx.globalAlpha = lifeFade * 0.55;
    ctx.drawImage(this.getGlowSprite(cfg.glow), -haloR, -haloR - 8, haloR * 2, haloR * 2);
    ctx.strokeStyle = cfg.main;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 14, a.radius + 6, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 3 gentle rising translucent spirit wisps!
    for (let w = 0; w < 3; w++) {
      const ph = (time * 0.9 + w * 0.33 + a.x * 0.01) % 1;
      const wx = Math.cos(time * 2.5 + w * 2.1) * (a.radius + 8);
      const wy = 10 - ph * (cfg.size * 0.85);
      ctx.fillStyle = cfg.light;
      ctx.globalAlpha = lifeFade * (1 - ph) * 0.65;
      ctx.fillRect(wx - 2.5, wy - 2.5, 5, 5);
    }
    ctx.restore();

    // Resolve bespoke 32-bit sprite for ALL 15 Spirit Ashes!
    const spr =
      a.ashId === 'ash_mimic'
        ? this.sprites[`class_${a.heroClass || 'knight'}`] || this.sprites.class_knight
        : a.ashId === 'ash_void_drake'
          ? this.sprites.ash_original_dragon
          : this.sprites[a.ashId];

    if (this.isImgReady(spr)) {
      ctx.save();
      const shouldFlip = cfg.facesLeft ? Math.cos(a.facing) > 0.15 : Math.cos(a.facing) < -0.15;
      if (shouldFlip) ctx.scale(-1, 1);
      const aspect = spr.naturalWidth / spr.naturalHeight;
      const w = aspect >= 1 ? cfg.size : cfg.size * aspect;
      const h = aspect >= 1 ? cfg.size / aspect : cfg.size;
      this.drawSpectralSpiritSprite(ctx, spr, -w / 2, -h / 2 - 12, w, h, cfg.tint, spiritAlpha);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = spiritAlpha;
      ctx.fillStyle = cfg.main;
      ctx.beginPath();
      ctx.arc(0, -10, a.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp combat swing VFX (Black Knife Assassin uses rapid crimson SHORT DAGGER X-slashes!)
    if (a.swingTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.88, spiritAlpha + 0.25);
      if (a.ashId === 'ash_black_knife') {
        const fx = Math.cos(a.facing) * 26;
        const fy = Math.sin(a.facing) * 26 - 8;
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fx - 14, fy - 12);
        ctx.lineTo(fx + 14, fy + 12);
        ctx.moveTo(fx + 14, fy - 12);
        ctx.lineTo(fx - 14, fy + 12);
        ctx.stroke();
        ctx.strokeStyle = '#0f0307';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.strokeStyle = cfg.light;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, -6, 36, a.facing - 0.85, a.facing + 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFloatingTextsAndSpeeches(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    for (const t of engine.texts) {
      const p = t.age / t.maxAge;
      const alpha = Math.max(0, 1 - Math.max(0, (p - 0.55) / 0.45));
      const popScale = p < 0.14 ? 0.75 + (p / 0.14) * 0.55 : p < 0.28 ? 1.3 - ((p - 0.14) / 0.14) * 0.3 : 1.0;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(t.x, t.y);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${t.size}px monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090610';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
    for (const s of engine.speeches) {
      this.drawSpeechPill(ctx, s.x, s.y, s.text);
    }
  }

  /**
   * Renders ALL NPC names, Portal labels, Story Nodes, Sentinel warnings, and Character/Boss Speech Bubbles
   * directly on the FULL-DPI Retina canvas (never pixelated/blurry through the low-res pixel buffer!).
   */
  private drawCrispWorldOverlays(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    isTitleBackdrop: boolean,
    inView?: (x: number, y: number, extra?: number) => boolean
  ): void {
    if (isTitleBackdrop) return;
    const zh = engine.save.settings.language === 'zh';
    const drawTagPill = (x: number, y: number, text: string, fg: string, bg = 'rgba(12, 10, 22, 0.84)', border?: string) => {
      if (inView && !inView(x, y, 80)) return;
      ctx.save();
      ctx.font = 'bold 12.5px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let tw = this.tagWidthCache.get(text);
      if (tw === undefined) {
        tw = ctx.measureText(text).width + 14;
        if (this.tagWidthCache.size > 256) this.tagWidthCache.clear();
        this.tagWidthCache.set(text, tw);
      }
      const th = 21;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y - th / 2, tw, th, 6);
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.fillStyle = fg;
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    };

    // 1. Crisp NPC & Forge Name Tags (viewport-culled!)
    const cerbDead = engine.save.defeatedBosses.includes('cerberus');
    for (const p of engine.props) {
      if (inView && !inView(p.x, p.y, 120)) continue;
      if (p.kind === 'npc_bramble') drawTagPill(p.x, p.y - 56, zh ? '🧙 布蘭布爾（任務委託）' : '🧙 Bramble (Quests)', '#ffd54f', 'rgba(14,11,24,0.85)', '#c9a14e');
      else if (p.kind === 'npc_king') drawTagPill(p.x, p.y - 62, zh ? '👑 阿爾德里克王' : '👑 King Aldric', '#ffd54f', 'rgba(26,16,12,0.88)', '#ffd54f');
      else if (p.kind === 'npc_princess') {
        const captive = p.id === 'princess_captive' && !cerbDead;
        drawTagPill(
          p.x,
          captive ? p.y - 172 : p.y - 60,
          captive ? '⛓️ 艾莉婭公主（懸吊半空牢籠・擊敗 Boss 解救）' : '👸 艾莉婭公主',
          captive ? '#80d8ff' : '#f8bbd0',
          'rgba(20,14,34,0.9)',
          captive ? '#40c4ff' : '#f48fb1'
        );
      } else if (p.kind === 'npc_vane') drawTagPill(p.x, p.y - 76, '🪶 斷羽騎士・維恩', '#90caf9', 'rgba(12,18,32,0.88)', '#64b5f6');
      else if (p.kind === 'npc_luna') drawTagPill(p.x, p.y - 58, '🌙 盲眼星見女・露娜', '#e1bee7', 'rgba(22,14,38,0.86)', '#b388ff');
      else if (p.kind === 'npc_bal') drawTagPill(p.x, p.y - 58, '⚒️ 鑄鐵老兵・巴爾', '#ffcc80', 'rgba(28,18,12,0.86)', '#ffab40');
      else if (p.kind === 'forge_anvil') drawTagPill(p.x, p.y - 34, zh ? '⚒ 營地鍛造' : '⚒ FORGE', '#ffd54f');
    }

    // 2. Crisp Portal Labels (Respecting Anonymous Hidden Secret Portals until revealed!)
    for (const p of engine.zoneDef.portals) {
      const isAnonymous = Boolean(
        p.hiddenUntilBoss &&
          !engine.save.editorFreeRoam &&
          !engine.save.defeatedBosses.includes(p.hiddenUntilBoss)
      );
      if (isAnonymous) {
        const anonTxt = zh ? (p.anonymousLabelZh ?? '？？？') : (p.anonymousLabel ?? '???');
        drawTagPill(p.x, p.y - p.radius * 0.78, anonTxt, '#cfd8dc', 'rgba(14, 16, 24, 0.86)', '#607d8b');
        continue;
      }
      const needsClear = Boolean(
        p.requiresClearEnemies && !engine.save.editorFreeRoam && engine.enemies.length > 0
      );
      const lockReason = needsClear
        ? zh
          ? `先擊敗雙龍（剩餘 ${engine.enemies.length} 條）`
          : `Slay ${engine.enemies.length} Dragons first`
        : engine.coopMode || engine.save.editorFreeRoam
          ? null
          : getBossZoneLockReason(
              p.targetZone,
              engine.save.defeatedBosses,
              zh ? 'zh' : 'en',
              engine.save.storyProgress
            );
      const baseTxt = zh ? p.labelZh : p.label;
      const txt = lockReason ? `🔒 ${baseTxt}` : baseTxt;
      drawTagPill(p.x, p.y - p.radius * 0.78, txt, lockReason ? '#ff8a80' : '#fff8e1', 'rgba(10, 8, 18, 0.88)', lockReason ? '#ff5252' : '#40c4ff');
    }

    // 3. Crisp Story Gathering Node Labels
    for (const n of getActiveStoryNodesForZone(engine.save, engine.zoneDef.id)) {
      const bob = Math.sin(engine.time * 4.5 + n.x * 0.01) * 5;
      const lbl = n.isSideQuest
        ? zh
          ? `◈ 委託材料：${n.labelZh}`
          : `◈ ${n.label}`
        : zh
          ? `✨ 主線材料：${n.labelZh}`
          : `✨ ${n.label}`;
      drawTagPill(n.x, n.y - 42 + bob, lbl, '#fff8e1', 'rgba(12, 10, 24, 0.88)', n.color);
    }

    // 3.5 Crisp Golden Seed Sapling & Ancient Sword Monument Labels
    for (const seed of getActiveGoldenSeedsForZone(engine.save, engine.zoneDef.id)) {
      const bob = Math.sin(engine.time * 4 + seed.x * 0.02) * 4;
      drawTagPill(seed.x, seed.y - 52 + bob, `🌱 ${seed.labelZh}`, '#ffea00', 'rgba(34, 24, 8, 0.9)', '#ffd54f');
    }
    for (const mon of getMonumentsForZone(engine.zoneDef.id)) {
      const seen = Boolean(engine.save.discoveredMonuments?.includes(mon.id));
      drawTagPill(
        mon.x,
        mon.y - 58,
        seen ? `📜 ${mon.titleZh}` : `🗿 ${mon.titleZh}（閱讀銘文）`,
        seen ? '#cfd8dc' : '#ffe082',
        'rgba(16, 14, 26, 0.9)',
        seen ? '#78909c' : '#ffd54f'
      );
    }

    // 4. Crisp Gear Loot Drop Labels (with S/A/B/C/D Grade prefix!)
    for (const l of engine.loot) {
      if (l.kind === 'gear' && l.item) {
        const bob = Math.sin(engine.time * 5 + l.bobPhase) * 4;
        const gMeta = GRADE_META[RARITY_TO_GRADE[l.rarity]];
        const label = `[${zh ? gMeta.labelZh : gMeta.labelEn}] ${zh ? l.item.nameZh : l.item.name}`;
        drawTagPill(l.x, l.y - 26 + bob, label, RARITY_COLORS[l.rarity], gMeta.bg, gMeta.color);
      }
    }

    // 5. Crisp Enemy Main-Story Markers, Sentinel Tags & Enemy Speech Bubbles!
    const activeMainKillKinds = (() => {
      const st = getCurrentStoryStage(engine.save);
      if (!st) return null;
      const set = new Set<EnemyEntity['kind']>();
      for (const o of st.objectives) {
        if (o.kind === 'kill' && o.zone === engine.zoneDef.id && o.targetEnemyKinds && getObjectiveProgress(engine.save, o) < o.required) {
          for (const k of o.targetEnemyKinds) set.add(k);
        }
      }
      return set.size > 0 ? set : null;
    })();
    for (const e of engine.enemies) {
      if (inView && !inView(e.x, e.y, 120)) continue;
      const barY = e.isDragon ? e.y - e.radius - 42 : e.isSentinel ? e.y - e.radius - 30 : e.y - e.radius - 22;
      const mGrade = getMonsterGrade(e);
      const gm = GRADE_META[mGrade];
      const gradeBadge = zh ? gm.labelZh : gm.labelEn;
      if (e.isDragon) {
        const isThunder = e.dragonElement === 'thunder';
        const dTag = `[${gradeBadge}] Lv.${e.sentinelLevel ?? 20} ${zh ? e.nameZh : e.name}`;
        drawTagPill(
          e.x,
          barY - 14,
          dTag,
          isThunder ? '#80d8ff' : '#ffcc80',
          isThunder ? 'rgba(12, 34, 66, 0.92)' : 'rgba(72, 18, 12, 0.92)',
          gm.color
        );
      } else if (e.isSentinel) {
        const under = engine.save.level < (e.sentinelLevel ?? 20) - 3;
        const tag = under
          ? `[${gradeBadge}] ☠️ Lv.${e.sentinelLevel} ${e.sentinelSize === 'major' ? '大守衛' : '小守衛'}・避戰`
          : `[${gradeBadge}] ⚔️ Lv.${e.sentinelLevel} ${e.sentinelSize === 'major' ? '大守衛' : '小守衛'}`;
        drawTagPill(e.x, barY - 14, tag, under ? '#ff8a80' : gm.color, under ? 'rgba(110, 10, 22, 0.92)' : gm.bg, gm.color);
      } else {
        // Show clean S/A/B/C/D rank pill on EVERY wild monster & elite (with gold star if Main Story target!)
        const isStory = Boolean(activeMainKillKinds?.has(e.kind));
        const tag = isStory
          ? `✦ [${gradeBadge}] ${zh ? e.nameZh : e.name}`
          : `[${gradeBadge}] ${e.isElite ? (zh ? e.nameZh : e.name) : ''}`.trim();
        drawTagPill(e.x, barY - 12, tag, isStory ? '#ffd54f' : gm.color, gm.bg, isStory ? '#ffd54f' : gm.color);
      }
      if (e.speech && e.speechTimer && e.speechTimer > 0) {
        this.drawSpeechPill(ctx, e.x, barY - (e.isSentinel ? 32 : 16), e.speech);
      }
    }

    // 6. Crisp Boss Speech Bubbles, Sky-Meteor Countdown & Stun Banner!
    if (engine.charmTimer > 0) {
      drawTagPill(engine.px, engine.py - 68, zh ? `💖 魅惑中 (${engine.charmTimer.toFixed(1)}s)` : '💖 CHARMED!', '#fff', 'rgba(194, 24, 91, 0.92)', '#ff80ab');
    }
    if (engine.boss && !engine.boss.defeated) {
      const b = engine.boss;
      if (b.airborneTimer && b.airborneTimer > 0) {
        const tx = b.airborneTargetX ?? b.x;
        const ty = b.airborneTargetY ?? b.y;
        const locked = b.airborneTimer <= 1.45;
        const label = zh
          ? locked
            ? `☄️ 紅圈鎖定！${b.airborneTimer.toFixed(1)}s 滅世墜擊！`
            : `☄️ 龍王飛空！預計 ${b.airborneTimer.toFixed(1)}s 落地 — 快閃避紅圈！`
          : `☄️ METEOR CRASH IN ${b.airborneTimer.toFixed(1)}s — DODGE!`;
        drawTagPill(
          tx,
          ty - 24,
          label,
          locked ? '#ffea00' : '#ff8a80',
          'rgba(120, 8, 22, 0.94)',
          locked ? '#ffea00' : '#ff1744'
        );
      }
      if (b.stunTimer && b.stunTimer > 0) {
        this.drawSpeechPill(ctx, b.x, b.y - b.radius - 66, `💫 暈眩破防 2× (${b.stunTimer.toFixed(1)}s)`);
      }
      if (b.speech && b.speechTimer > 0 && !(b.airborneTimer && b.airborneTimer > 0)) {
        this.drawSpeechPill(ctx, b.x, b.y - b.radius - 30, b.speech);
      }
    }

    // 7. Crisp Merchant Ambush / World Event Speech Bubbles!
    if (engine.activeWorldEvent && engine.activeWorldEvent.speech) {
      this.drawSpeechPill(ctx, engine.activeWorldEvent.x, engine.activeWorldEvent.y - 72, engine.activeWorldEvent.speech);
    }

    // 8. Crisp Full-DPI Labels & Live Progress for Interactive Main Story Trials!
    const tr = engine.activeTrial;
    if (tr?.id === 'ch1_ambush') {
      const alive = engine.enemies.filter((e) => e.eventId === 'trial_ch1_ambush').length;
      drawTagPill(
        STORY_TRIAL_LAYOUT.ch1_ambush.x,
        STORY_TRIAL_LAYOUT.ch1_ambush.y - 90,
        `⚔ 哨所解圍戰 · 第 ${tr.wave ?? 1}/2 波（剩餘 ${alive} 敵）`,
        '#ffeb3b',
        'rgba(78, 16, 20, 0.92)',
        '#ff5252'
      );
    } else if (tr?.id === 'ch2_runes') {
      const lit = tr.litPillars ?? [];
      for (const p of STORY_TRIAL_LAYOUT.ch2_runes.pillars) {
        const isLit = lit.includes(p.idx);
        drawTagPill(
          p.x,
          p.y - 76,
          isLit ? `✅ ${p.symbol} ${p.nameZh}` : `${p.symbol} ${p.nameZh}（走近啟動）`,
          isLit ? '#69f0ae' : p.color,
          'rgba(16, 12, 32, 0.9)',
          isLit ? '#69f0ae' : p.color
        );
      }
    } else if (tr?.id === 'ch3_altar') {
      const cfg = STORY_TRIAL_LAYOUT.ch3_altar;
      const pct = Math.round(((tr.holdProgress ?? 0) / cfg.durationSec) * 100);
      const label = tr.holdActive
        ? `🛡️ 守衛沙暴祭壇：${pct}%（保持喺黃金法陣內！）`
        : '🛡️ 沙暴古祭壇（走入黃金法陣開啟試煉！）';
      drawTagPill(cfg.x, cfg.y - 68, label, '#ffd54f', 'rgba(38, 22, 10, 0.92)', '#ffd54f');
    } else if (tr?.id === 'ch4_braziers') {
      const lit = tr.litBraziers ?? [];
      const tStr = lit.length > 0 ? ` · 剩餘 ${Math.ceil(tr.timeLeft ?? 0)} 秒` : '';
      for (const br of STORY_TRIAL_LAYOUT.ch4_braziers.braziers) {
        const isLit = lit.includes(br.idx);
        drawTagPill(
          br.x,
          br.y - 82,
          isLit ? `🔥 已點燃（${lit.length}/3）${tStr}` : `🔥 ${br.nameZh}（走近點燃！）`,
          isLit ? '#69f0ae' : '#ffab40',
          'rgba(32, 14, 14, 0.92)',
          isLit ? '#69f0ae' : '#ff6d00'
        );
      }
    }
  }

  private drawSpeechPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
    ctx.save();
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    // Clean automatic line wrap for long Chinese dialogue bubbles so every character is razor-sharp!
    const maxLineChars = 16;
    const lines: string[] = [];
    if (text.length <= maxLineChars) {
      lines.push(text);
    } else {
      for (let i = 0; i < text.length; i += maxLineChars) {
        lines.push(text.slice(i, i + maxLineChars));
      }
    }
    const lineH = 20;
    const maxW = Math.max(...lines.map((ln) => ctx.measureText(ln).width));
    const w = maxW + 24;
    const h = lines.length * lineH + 14;
    const top = y - h;

    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = '#241810';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, top, w, h, 10);
    ctx.fill();
    ctx.stroke();

    // Small speech bubble pointer tail
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 1);
    ctx.lineTo(x + 6, y - 1);
    ctx.lineTo(x, y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#241810';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x + 6, y);
    ctx.stroke();

    ctx.fillStyle = '#18100a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, top + 7 + i * lineH + lineH / 2);
    }
    ctx.restore();
  }

  private drawRemoteHero(
    ctx: CanvasRenderingContext2D,
    rh: RemoteHeroRenderState,
    time: number
  ): void {
    const x = rh.renderX;
    const y = rh.renderY;
    const z = rh.renderZ;
    const facingLeft = Math.cos(rh.facing) < -0.15;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cyan-gold online teammate ring under boots
    ctx.beginPath();
    ctx.ellipse(x, y + 15, 22, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = rh.downed ? '#ff5252' : '#40c4ff';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72;
    ctx.stroke();
    ctx.globalAlpha = 1;

    const movingRemote = Math.hypot(rh.x - rh.renderX, rh.y - rh.renderY) > 2;
    ctx.translate(x, y - z);

    const spriteKey = rh.appearanceTier <= 1 ? `class_${rh.heroClass}_t1` : `class_${rh.heroClass}`;
    const heroImg = this.sprites[spriteKey] || this.sprites[`class_${rh.heroClass}`] || this.sprites.class_knight;
    if (this.isImgReady(heroImg)) {
      this.heroAnimator.drawAnimatedHero(ctx, {
        img: heroImg,
        heroClass: rh.heroClass,
        tier: rh.appearanceTier,
        time,
        speed: movingRemote ? 160 : 0,
        vx: rh.x - rh.renderX,
        vy: rh.y - rh.renderY,
        z,
        facing: rh.facing,
        attackSwingTimer: rh.swing ? 0.18 : 0,
        swingDir: 1,
        weaponRecoilTimer: 0,
        isCharging: false,
        whirlwindTimer: 0,
        downed: rh.downed,
      });
    }

    // Remote equipped weapon + swing arc!
    if (!rh.downed) {
      const suffix = rh.weaponTier <= 1 ? '_t1' : '';
      const wepMap: Record<string, string> = {
        sword: `weapon_sword${suffix}`,
        axe: `weapon_axe${suffix}`,
        fire_staff: `weapon_staff${suffix}`,
        bow: `weapon_bow${suffix}`,
        egg_bazooka: 'weapon_egg',
      };
      const wImg = this.sprites[wepMap[rh.activeWeapon] || 'weapon_sword'];
      if (this.isImgReady(wImg)) {
        ctx.save();
        ctx.translate(0, -6);
        const swingOff = rh.swing ? Math.sin(time * 34) * 1.15 : 0;
        ctx.rotate(rh.facing + Math.PI / 2 + swingOff);
        ctx.drawImage(wImg, -12, -44, 24, 44);
        ctx.restore();
      }
      if (rh.swing) {
        ctx.save();
        ctx.strokeStyle = 'rgba(128, 216, 255, 0.72)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, 56, rh.facing - 0.85, rh.facing + 0.85);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawLocalHeroNameplate(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    playerName: string
  ): void {
    const x = engine.px;
    const y = engine.py - engine.pz;
    const label = `⭐ ${playerName} · Lv.${engine.save.level}`;
    ctx.save();
    ctx.font = 'bold 12.5px sans-serif';
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(14, 12, 28, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 62, tw, 19, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.88)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 48.5);
    ctx.restore();
  }

  private drawRemoteHeroOverlays(
    ctx: CanvasRenderingContext2D,
    remoteHeroes: Iterable<RemoteHeroRenderState>
  ): void {
    for (const rh of remoteHeroes) {
      const x = rh.renderX;
      const y = rh.renderY - rh.renderZ;
      ctx.save();
      // Live Quest / Activity Tag right above the online player's name (so you see what everyone is doing!)
      if (rh.activityZh) {
        ctx.font = 'bold 10.5px sans-serif';
        const aw = ctx.measureText(rh.activityZh).width + 12;
        ctx.fillStyle = 'rgba(26, 18, 46, 0.84)';
        ctx.beginPath();
        ctx.roundRect(x - aw / 2, y - 82, aw, 15, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 213, 79, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ffe082';
        ctx.textAlign = 'center';
        ctx.fillText(rh.activityZh, x, y - 71);
      }

      // Prominent, unmistakable Player Nameplate Pill so friends recognize each other instantly!
      const label = `🟢 ${rh.name} · Lv.${rh.level}`;
      ctx.font = 'bold 13.5px sans-serif';
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(10, 22, 34, 0.88)';
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y - 62, tw, 21, 6);
      ctx.fill();
      ctx.strokeStyle = rh.downed ? '#ff5252' : '#00e5ff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = rh.downed ? '#ff8a80' : '#80f8ff';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - 47.5);

      // Mini HP bar
      const bw = 42;
      const pct = Math.max(0, Math.min(1, rh.hp / Math.max(1, rh.maxHp)));
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(x - bw / 2, y - 37, bw, 5);
      ctx.fillStyle = rh.downed ? '#ff5252' : '#69f0ae';
      ctx.fillRect(x - bw / 2 + 1, y - 36, (bw - 2) * pct, 3);

      // Downed Revive Ring if teammate is downed!
      if (rh.downed) {
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.stroke();
        if (rh.reviveHoldSec > 0.05) {
          ctx.strokeStyle = '#69f0ae';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + (rh.reviveHoldSec / 2.2) * Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd54f';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(rh.reviveHoldSec > 0.05 ? '救援中…' : '靠近救援!', x, y + 36);
      }

      if (rh.emote) {
        this.drawSpeechPill(ctx, x, y - 64, rh.emote);
      }
      ctx.restore();
    }
  }

  private drawCoopRiftLabel(ctx: CanvasRenderingContext2D, engine: SoulEngine): void {
    const rx = ASHWOOD_COOP_RIFT.x;
    const ry = ASHWOOD_COOP_RIFT.y + Math.sin(engine.time * 3) * 3;
    const unlocked = Boolean(engine.save.editorFreeRoam) || isCoopRaidUnlocked(engine.save);
    ctx.save();
    ctx.font = 'bold 12px sans-serif';
    const text = unlocked
      ? '⚡ 高階組隊副本傳送門 (2-4人)'
      : '🔒 高階組隊副本（需通關 2 張主線）';
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = unlocked ? 'rgba(18, 12, 38, 0.84)' : 'rgba(42, 10, 18, 0.88)';
    ctx.beginPath();
    ctx.roundRect(rx - w / 2, ry - 62, w, 22, 6);
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#00e5ff' : '#ff5252';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = unlocked ? '#80d8ff' : '#ff8a80';
    ctx.textAlign = 'center';
    ctx.fillText(text, rx, ry - 47);
    ctx.restore();
  }

  private drawOffscreenQuestPip(
    ctx: CanvasRenderingContext2D,
    engine: SoulEngine,
    clampedCamX: number,
    clampedCamY: number,
    zoom: number,
    vw: number,
    vh: number
  ): void {
    const zh = engine.save.settings.language === 'zh';
    const drawSinglePip = (
      txWorld: number,
      tyWorld: number,
      symbol: string,
      strokeRgb: string,
      textColor: string,
      offsetY: number
    ) => {
      const scrX = vw / 2 + (txWorld - clampedCamX) * zoom;
      const scrY = vh / 2 + (tyWorld - clampedCamY) * zoom;
      if (scrX >= 56 && scrX <= vw - 56 && scrY >= 64 && scrY <= vh - 72) return;

      const cx = vw / 2;
      const cy = vh / 2;
      const ang = Math.atan2(scrY - cy, scrX - cx);

      const padLeft = 46;
      const padRight = vw < 920 ? 46 : 54;
      const padTop = vh < 440 ? 22 : 88;
      const padBottom = vh < 440 ? 64 : vh < 560 ? 94 : 112;
      const maxRx = Math.max(40, (vw - padLeft - padRight) / 2);
      const maxRy = Math.max(40, (vh - padTop - padBottom) / 2);
      const centerBoxX = padLeft + maxRx;
      const centerBoxY = padTop + maxRy;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const t = Math.min(
        Math.abs(cos) > 0.001 ? maxRx / Math.abs(cos) : 99999,
        Math.abs(sin) > 0.001 ? maxRy / Math.abs(sin) : 99999
      );
      const px = centerBoxX + cos * t;
      const py = Math.max(padTop, Math.min(vh - padBottom, centerBoxY + sin * t + offsetY));

      const steps = Math.max(1, Math.round(Math.hypot(txWorld - engine.px, tyWorld - engine.py) / 14));
      const label = zh ? `${symbol} ${steps}步` : `${symbol} ${steps}m`;
      const pulse = 0.78 + Math.sin(engine.time * 4.5) * 0.22;

      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.font = 'bold 11.5px sans-serif';
      const tw = ctx.measureText(label).width + 16;
      const ph = 22;
      ctx.fillStyle = 'rgba(18, 14, 28, 0.84)';
      ctx.beginPath();
      ctx.roundRect(px - tw / 2, py - ph / 2, tw, ph, 11);
      ctx.fill();
      ctx.strokeStyle = `rgba(${strokeRgb}, ${pulse})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.save();
      ctx.translate(px + cos * (tw / 2 + 5), py + sin * (ph / 2 + 5));
      ctx.rotate(ang);
      ctx.fillStyle = textColor;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px, py + 0.5);
      ctx.restore();
    };

    // 1. Main Story Golden Edge Compass Pip (always active, shows short action tag!)
    const target = getGuidanceOfGraceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save, engine.enemies);
    if (target) {
      const sym = zh ? `✦ ${target.shortZh}` : `✦ ${target.shortEn}`;
      drawSinglePip(target.x, target.y, sym, '255, 213, 79', '#ffe082', 0);
    }
    // 2. Accepted Side Quest Violet-Cyan Edge Compass Pip (ONLY appears after accepting a side quest!)
    const sideTarget = getSideQuestGuidanceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save);
    if (sideTarget) {
      drawSinglePip(sideTarget.x, sideTarget.y, '◈', '128, 216, 255', '#80d8ff', 28);
    }
  }

  public renderMinimap(
    miniCanvas: HTMLCanvasElement,
    engine: SoulEngine,
    remoteHeroes?: Iterable<RemoteHeroRenderState>,
    isLargeMap = false
  ): void {
    const g = miniCanvas.getContext('2d');
    if (!g) return;
    const w = miniCanvas.width;
    const h = miniCanvas.height;
    const zw = engine.zoneDef.width;
    const zh = engine.zoneDef.height;
    const zhLang = engine.save.settings.language === 'zh';
    const scale = Math.max(1, w / 260);

    // SHROUDED MIST EXTENSION ZONE: 100% FOG-BLIND MINIMAP (小地圖完全係濃霧，睇唔到路、怪同 Boss！)
    if (engine.zoneDef.id === 'map_mist_dunes') {
      g.fillStyle = '#2d2924';
      g.fillRect(0, 0, w, h);
      const t = engine.time;
      for (let i = 0; i < 16; i++) {
        const fx = ((i * 53 + t * (12 + (i % 4) * 5)) % (w + 90)) - 45;
        const fy = ((i * 37 + Math.sin(t * 0.7 + i) * 14) % h + h) % h;
        const rad = (24 + (i % 5) * 11) * scale;
        const gr = g.createRadialGradient(fx, fy, 2, fx, fy, rad);
        gr.addColorStop(0, i % 3 === 0 ? 'rgba(140, 210, 185, 0.24)' : 'rgba(218, 206, 178, 0.34)');
        gr.addColorStop(1, 'rgba(45, 41, 36, 0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(fx, fy, rad, 0, Math.PI * 2);
        g.fill();
      }
      // Subtle hazy player pulse ONLY — NO roads, NO portals, NO monsters, NO boss!
      const plx = (engine.px / zw) * w;
      const ply = (engine.py / zh) * h;
      g.fillStyle = 'rgba(255, 241, 118, 0.42)';
      g.beginPath();
      g.arc(plx, ply, 5.5 * scale, 0, Math.PI * 2);
      g.fill();
      g.font = `900 ${isLargeMap ? 15 : 10}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(245, 238, 215, 0.9)';
      g.fillText(zhLang ? '🌫️ 迷霧籠罩' : '🌫️ SHROUDED', w / 2, h * 0.44);
      g.font = `700 ${isLargeMap ? 12 : 8.5}px sans-serif`;
      g.fillStyle = 'rgba(165, 230, 205, 0.85)';
      g.fillText(zhLang ? '無法辨識道路' : 'MAP BLIND', w / 2, h * 0.6);
      return;
    }

    const bgMap: Record<string, string> = {
      meadow: '#365d24',
      nest: '#7b5a34',
      cherry: '#1a2f3a',
      earth: '#7c5331',
      water: '#125374',
      fire: '#241d2e',
    };
    if (engine.zoneDef.isRegionOverworld) {
      g.save();
      g.imageSmoothingEnabled = false;
      g.drawImage(this.getMinimapBiomeCanvas(engine.zoneDef.id, zw, zh), 0, 0, w, h);
      g.restore();
    } else {
      g.fillStyle = bgMap[engine.zoneDef.theme] || '#2c3e50';
      g.fillRect(0, 0, w, h);
    }

    // Subtle map grid lines so compass quadrants (N/S/E/W) are intuitive
    g.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(w / 2, 0);
    g.lineTo(w / 2, h);
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();

    // Pits / Rivers / Lava fissures
    for (const pit of engine.zoneDef.pits) {
      g.fillStyle = pit.kind === 'lava' ? '#ff5722' : pit.kind === 'water' ? '#0288d1' : '#090707';
      g.fillRect((pit.x / zw) * w, (pit.y / zh) * h, (pit.w / zw) * w, (pit.h / zh) * h);
    }

    // Highlight walkable bridges on Map 1 (Emerald Timber Bridge) & Map 2 (Moonriver Bridge)
    if (engine.zoneDef.id === 'ashwood') {
      g.fillStyle = '#bcaaa4';
      g.fillRect((1460 / zw) * w, (2900 / zh) * h, (190 / zw) * w, (220 / zh) * h);
    } else if (engine.zoneDef.id === 'map_blossom') {
      g.fillStyle = '#bcaaa4';
      g.fillRect((3660 / zw) * w, (1990 / zh) * h, (190 / zw) * w, (220 / zh) * h);
    }

    // Safe camp & Co-op rift
    if (engine.zoneDef.safeCamp) {
      const cx = (engine.zoneDef.safeCamp.x / zw) * w;
      const cy = (engine.zoneDef.safeCamp.y / zh) * h;
      g.fillStyle = '#ff9800';
      g.fillRect(cx - 3.5 * scale, cy - 3.5 * scale, 7 * scale, 7 * scale);
    }
    if (engine.zoneDef.id === 'ashwood') {
      const rx = (ASHWOOD_COOP_RIFT.x / zw) * w;
      const ry = (ASHWOOD_COOP_RIFT.y / zh) * h;
      g.fillStyle = '#e040fb';
      g.fillRect(rx - 2.5 * scale, ry - 2.5 * scale, 5 * scale, 5 * scale);
    }

    // Portals (Anonymous hidden portals stay OFF minimap until Blood Lord is defeated!)
    for (const p of engine.zoneDef.portals) {
      if (
        p.hiddenUntilBoss &&
        !engine.save.editorFreeRoam &&
        !engine.save.defeatedBosses.includes(p.hiddenUntilBoss)
      ) {
        continue;
      }
      const locked = Boolean(
        !engine.coopMode &&
          !engine.save.editorFreeRoam &&
          getBossZoneLockReason(p.targetZone, engine.save.defeatedBosses, 'en', engine.save.storyProgress)
      );
      g.fillStyle = locked ? '#ff5252' : p.targetZone === 'dragon_sanctum' ? '#ffab40' : '#40c4ff';
      const px = (p.x / zw) * w;
      const py = (p.y / zh) * h;
      g.fillRect(px - 3.5 * scale, py - 3.5 * scale, 7 * scale, 7 * scale);
    }

    // Quest NPCs on Minimap (warm-gold dots)
    for (const pr of engine.props) {
      if (
        pr.kind === 'npc_king' ||
        pr.kind === 'npc_vane' ||
        pr.kind === 'npc_luna' ||
        pr.kind === 'npc_bal' ||
        pr.kind === 'npc_princess'
      ) {
        g.fillStyle = '#ffe082';
        g.beginPath();
        g.arc((pr.x / zw) * w, (pr.y / zh) * h, 3.5 * scale, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#5d4037';
        g.lineWidth = 1.1;
        g.stroke();
      }
    }

    // Active Main Story Gathering Nodes on Minimap (pulsing cyan-gold dots)
    const storyNodes = getActiveStoryNodesForZone(engine.save, engine.zoneDef.id);
    for (const sn of storyNodes) {
      const sx = (sn.x / zw) * w;
      const sy = (sn.y / zh) * h;
      g.fillStyle = '#00e5ff';
      g.beginPath();
      g.arc(sx, sy, 4.2 * scale, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff59d';
      g.lineWidth = 1.4;
      g.stroke();
    }

    // Enemies: HIDE High-Tier Field Sentinels from the Minimap so players encounter them unpredictably in the wild!
    for (const e of engine.enemies) {
      if (e.isSentinel) continue;
      if (e.isElite) {
        g.fillStyle = '#ff9800';
        const s = 2.6 * scale;
        g.fillRect((e.x / zw) * w - s, (e.y / zh) * h - s, s * 2, s * 2);
      } else {
        g.fillStyle = '#ef5350';
        const s = 1.8 * scale;
        g.fillRect((e.x / zw) * w - s, (e.y / zh) * h - s, s * 2, s * 2);
      }
    }

    if (engine.boss && !engine.boss.defeated) {
      g.fillStyle = '#ff1744';
      g.beginPath();
      g.arc((engine.boss.x / zw) * w, (engine.boss.y / zh) * h, 5.5 * scale, 0, Math.PI * 2);
      g.fill();
    }

    if (remoteHeroes) {
      for (const rh of remoteHeroes) {
        const rx = (rh.renderX / zw) * w;
        const ry = (rh.renderY / zh) * h;
        const r = 4.2 * scale;
        g.fillStyle = '#00e5ff';
        g.beginPath();
        g.arc(rx, ry, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.4;
        g.stroke();
        g.font = `bold ${isLargeMap ? 12 : Math.max(9.5, Math.round(9.5 * scale))}px sans-serif`;
        g.textAlign = 'center';
        g.fillStyle = '#80f8ff';
        g.fillText(rh.name, rx, ry - r - 3);
      }
    }

    if (engine.activeWorldEvent && engine.activeWorldEvent.state === 'active') {
      const ev = engine.activeWorldEvent;
      const ex = (ev.x / zw) * w;
      const ey = (ev.y / zh) * h;
      const r = (5.2 + Math.sin(engine.time * 8) * 1.6) * scale;
      g.fillStyle = '#ffea00';
      g.beginPath();
      g.arc(ex, ey, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ff6d00';
      g.lineWidth = 1.6;
      g.stroke();
    }

    // Named Sub-Regions / Landmarks right on the Minimap (shortZh on compact HUD, full nameZh on Large Region Map!)
    const landmarks = engine.zoneDef.landmarks;
    if (landmarks && landmarks.length > 0) {
      g.save();
      const fontSize = isLargeMap ? 13 : Math.max(10, Math.round(10.5 * scale));
      g.font = `bold ${fontSize}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const lm of landmarks) {
        const lx = Math.max(28 * scale, Math.min(w - 28 * scale, (lm.x / zw) * w));
        const ly = Math.max(15 * scale, Math.min(h - 14 * scale, (lm.y / zh) * h));
        const txt = isLargeMap
          ? zhLang
            ? lm.nameZh
            : lm.name
          : zhLang
            ? lm.shortZh
            : lm.name.split(' ')[0];
        const tw = g.measureText(txt).width + (isLargeMap ? 10 : 6);
        const th = fontSize + (isLargeMap ? 6 : 4);
        g.fillStyle =
          lm.kind === 'boss'
            ? 'rgba(72, 14, 24, 0.82)'
            : lm.kind === 'camp' || lm.kind === 'throne'
              ? 'rgba(46, 30, 12, 0.82)'
              : 'rgba(12, 10, 22, 0.72)';
        g.beginPath();
        g.roundRect(lx - tw / 2, ly - th / 2, tw, th, 4);
        g.fill();
        g.fillStyle =
          lm.kind === 'boss'
            ? '#ff8a80'
            : lm.kind === 'camp' || lm.kind === 'throne'
              ? '#ffe082'
              : lm.kind === 'bridge' || lm.kind === 'gate'
                ? '#80d8ff'
                : '#f5f5f5';
        g.fillText(txt, lx, ly + 0.5);
      }
      g.restore();
    }

    // Pulsing Golden Main Story Beacon on top of labels so active Main Story target is always unmistakable!
    const graceTarget = getGuidanceOfGraceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save, engine.enemies);
    if (graceTarget) {
      const gx = (graceTarget.x / zw) * w;
      const gy = (graceTarget.y / zh) * h;
      const pulseR = (6.5 + Math.sin(engine.time * 5.2) * 2.2) * scale;
      g.save();
      g.strokeStyle = 'rgba(255, 224, 130, 0.92)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(gx, gy, pulseR, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffd54f';
      const d = 5 * scale;
      g.beginPath();
      g.moveTo(gx, gy - d);
      g.lineTo(gx + d * 0.85, gy);
      g.lineTo(gx, gy + d);
      g.lineTo(gx - d * 0.85, gy);
      g.closePath();
      g.fill();
      g.restore();
    }

    // Pulsing Violet-Cyan Accepted Side Quest Beacon on Minimap (ONLY when player accepted & tracked a side quest!)
    const sideTarget = getSideQuestGuidanceTarget(engine.zoneDef.id, engine.px, engine.py, engine.save);
    if (sideTarget) {
      const sx = (sideTarget.x / zw) * w;
      const sy = (sideTarget.y / zh) * h;
      const pulseR = (6 + Math.sin(engine.time * 5.8 + 1.2) * 2) * scale;
      g.save();
      g.strokeStyle = 'rgba(128, 216, 255, 0.92)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, pulseR, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#b388ff';
      const d = 4.6 * scale;
      g.beginPath();
      g.moveTo(sx, sy - d);
      g.lineTo(sx + d * 0.85, sy);
      g.lineTo(sx, sy + d);
      g.lineTo(sx - d * 0.85, sy);
      g.closePath();
      g.fill();
      g.restore();
    }

    // Subtle N / S / E / W edge compass markers so players instantly know North/South/East/West!
    g.save();
    const cf = isLargeMap ? 13 : 10;
    g.font = `900 ${cf}px sans-serif`;
    g.fillStyle = 'rgba(255, 236, 179, 0.88)';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(zhLang ? '北' : 'N', w / 2, 2);
    g.textBaseline = 'bottom';
    g.fillText(zhLang ? '南' : 'S', w / 2, h - 2);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(zhLang ? '西' : 'W', 3, h / 2);
    g.textAlign = 'right';
    g.fillText(zhLang ? '東' : 'E', w - 3, h / 2);
    g.restore();

    // Player marker (bright yellow dot with crisp dark outline)
    const plx = (engine.px / zw) * w;
    const ply = (engine.py / zh) * h;
    g.fillStyle = '#ffeb3b';
    g.beginPath();
    g.arc(plx, ply, 4.4 * scale, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#140f1e';
    g.lineWidth = 1.6;
    g.stroke();
  }

  /** HEAVY BLINDING DESERT MIST FOG VEIL on map_mist_dunes (+ moody emerald graveyard mist on sanctum_necro)! */
  private drawMistFogVeil(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    time: number,
    isBossSanctum = false
  ): void {
    ctx.save();
    const cx = vw / 2;
    const cy = vh / 2;

    if (isBossSanctum) {
      // Haunting emerald-grey graveyard perimeter mist in Necromancer Knight Sanctum (keeps Boss arena readable!)
      const rIn = Math.min(vw, vh) * 0.28;
      const rOut = Math.max(vw, vh) * 0.68;
      const g = ctx.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
      g.addColorStop(0, 'rgba(18, 34, 30, 0.04)');
      g.addColorStop(0.58, 'rgba(26, 46, 40, 0.34)');
      g.addColorStop(1, 'rgba(10, 20, 18, 0.76)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, vw, vh);
      for (let i = 0; i < 8; i++) {
        const rx = ((i * 270 + time * (22 + (i % 3) * 10)) % (vw + 420)) - 210;
        const ry = ((i * 125 + Math.sin(time * 0.6 + i) * 28) % vh + vh) % vh;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 230, 118, 0.08)' : 'rgba(180, 210, 200, 0.1)';
        ctx.beginPath();
        ctx.ellipse(rx, ry, 250, 82, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // TRUE HEAVY BLINDING FOG on map_mist_dunes: tight hazy sight circle + thick milky soup + 18 rolling fog banks!
    const clearR = Math.min(vw, vh) * 0.14;
    const outerR = Math.max(vw, vh) * 0.43;

    // 1. Thick opaque outer sand-grey fog wall (even the center around the hero stays milky misty!)
    const fogGrad = ctx.createRadialGradient(cx, cy, clearR * 0.4, cx, cy, outerR);
    fogGrad.addColorStop(0, 'rgba(218, 212, 198, 0.24)');
    fogGrad.addColorStop(0.32, 'rgba(186, 184, 174, 0.68)');
    fogGrad.addColorStop(0.62, 'rgba(128, 134, 130, 0.92)');
    fogGrad.addColorStop(1, 'rgba(54, 62, 62, 0.98)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, vw, vh);

    // 2. 18 dense multi-layered drifting fog banks rolling right across the screen!
    for (let i = 0; i < 18; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = 26 + (i % 5) * 14;
      const rawX = (i * 195 + time * speed * dir) % (vw + 520);
      const rx = (rawX < 0 ? rawX + vw + 520 : rawX) - 260;
      const ry = ((i * 93 + Math.sin(time * 0.55 + i * 1.1) * 42) % vh + vh) % vh;
      const rw = 240 + (i % 4) * 95;
      const rh = 95 + (i % 3) * 55;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(148, 216, 192, 0.19)'
          : i % 2 === 0
            ? 'rgba(228, 222, 206, 0.3)'
            : 'rgba(196, 194, 184, 0.26)';
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
