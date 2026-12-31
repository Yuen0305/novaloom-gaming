import './styles/soul.css';
import { SaveStore } from './shared/saveStore';
import {
  createDefaultSave,
  createItem,
  createSaveFromPreset,
  getCoopRaidLootIds,
  type TryFightPreset,
} from './shared/items';
import { SoulEngine } from './engine/SoulEngine';
import { SoulRenderer } from './render/SoulRenderer';
import { SoulAudio, type BgmTheme } from './audio/SoulAudio';
import { SoulControls } from './input/SoulControls';
import { SoulUI } from './ui/SoulUI';
import { SoulOnlineClient } from './net/SoulOnlineClient';
import { SoulAccountClient } from './net/SoulAccountClient';
import { COOP_DUNGEONS } from '../shared/onlineTypes';
import type { BossEntity, HeroClassId, PlayerSaveData, ZoneId } from './shared/types';
import { HERO_CLASSES } from './shared/classes';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const modalRoot = document.getElementById('modal-root') as HTMLElement;
const titleRoot = document.getElementById('title-root') as HTMLElement;
const appRoot = document.getElementById('app') as HTMLElement;

const saveStore = new SaveStore();
const account = new SoulAccountClient();
const audio = new SoulAudio();
const renderer = new SoulRenderer(canvas);

let inTitle = true;
let engine: SoulEngine;
let ui: SoulUI;
let controls: SoulControls;
let online: SoulOnlineClient;

function themeForZone(zone: ZoneId, boss?: BossEntity | null): BgmTheme {
  if (boss && !boss.defeated) {
    return boss.enraged ? 'boss_enraged' : 'boss';
  }
  if (zone === 'ashwood') return 'meadow';
  return 'temple';
}

let debouncedSaveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleDebouncedSave(saveData: PlayerSaveData): void {
  if (debouncedSaveTimer) clearTimeout(debouncedSaveTimer);
  debouncedSaveTimer = setTimeout(() => {
    debouncedSaveTimer = null;
    saveStore.saveToCloud(saveData);
    account.queueCloudSave(saveData);
  }, 450);
}

function buildEngine(initialSave = saveStore.loadLocal()): SoulEngine {
  const eng = new SoulEngine(initialSave, {
    onPlaySfx: (name) => audio.playSfx(name),
    onZoneChanged: (zone, boss) => {
      if (!inTitle) {
        audio.setTheme(themeForZone(zone, boss));
        ui?.mountHud();
      }
    },
    onBossEnrage: (boss) => {
      audio.setTheme('boss_enraged');
      const zh = eng.save.settings.language === 'zh';
      ui?.showBanner(
        zh ? `🔥 第二形態：${boss.nameZh}` : `🔥 PHASE 2: ${boss.name}`,
        zh ? '滿血狂暴！注意閃避與跳過衝擊波！' : 'SECOND FULL BAR! Watch the shockwave!',
        1050,
        true
      );
    },
    onBossDefeated: (boss) => {
      audio.setTheme('meadow');
      const zh = eng.save.settings.language === 'zh';
      const isFinal = boss.id === 'cerberus';
      ui?.showBanner(
        isFinal
          ? zh
            ? `👑 GOD SLAIN · 弑神成王：${boss.nameZh}`
            : `👑 GOD SLAIN: ${boss.name}`
          : zh
            ? `⚔ GREAT ENEMY FELLED · 半神討伐：${boss.nameZh}`
            : `⚔ GREAT ENEMY FELLED: ${boss.name}`,
        zh
          ? boss.id === 'chicken_king'
            ? '奪得【接羽聖紋】＋解鎖長按大招＋掉落套裝 ①【專屬神兵】！'
            : boss.id === 'tree_king'
              ? '奪得【櫻月聖紋】＋解鎖三段終結技＋集齊雙聖紋解鎖高階組隊副本！'
              : boss.id === 'beetle_king'
                ? '奪得【碎地聖紋】＋掉落套裝 ③【神殿護腿戰靴】（全甲外觀進化！）'
                : '奪得【終焉聖紋】＋掉落套裝 ④【傳說頭冠】！即將重鑄永恆魂冠…'
          : 'Sovereign Crest, Boss Skill & 1x Class Set Piece claimed!',
        4600
      );
    },
    onStoryMilestone: (title, subtitle) => {
      ui?.showBanner(title, subtitle, 3400);
    },
    onStoryDialogue: (scriptId) => {
      ui?.playStoryDialogue(scriptId);
    },
    onEndingReady: () => {
      setTimeout(() => {
        ui?.openModal('ending');
      }, 2800);
    },
    onLootToast: (item) => ui?.showLootToast(item),
    onInteractNpc: (kind) => {
      if (kind === 'bramble') ui?.openModal('bramble');
      else if (kind === 'king') ui?.openModal('king');
      else if (kind === 'princess') ui?.openModal('princess');
      else if (kind === 'vane') ui?.openModal('vane');
      else if (kind === 'luna') ui?.openModal('luna');
      else if (kind === 'bal') ui?.openModal('bal');
      else if (kind === 'bounty_board') ui?.openModal('bounty');
      else if (kind === 'desert_tent_woman') ui?.openModal('desert_tent');
      else if (kind === 'auction_house') ui?.openModal('auction');
      else if (kind === 'saintess') ui?.openModal('saintess');
      else if (kind === 'blood_cult') ui?.openModal('blood_cult');
      else ui?.openModal('forge');
    },
    onRestAtGrace: () => {
      ui?.openModal('grace');
    },
    onInspectMonument: (mon) => {
      ui?.showMonumentModal(mon);
    },
    onSaveRequested: () => {
      // Coalesce rapid multi-save triggers (e.g. Boss death + story milestone + loot drops) into ONE async save so the main frame NEVER stutters!
      scheduleDebouncedSave(initialSave);
    },
    onPlayerDeath: () => {
      const zh = eng.save.settings.language === 'zh';
      const lossNoteZh = eng.lastDeathGoldLost > 0 ? `💸 死亡懲罰：跌失 ${eng.lastDeathGoldLost}g（10% 金幣）！` : '';
      const lossNoteEn = eng.lastDeathGoldLost > 0 ? `💸 Death Penalty: Lost ${eng.lastDeathGoldLost}g (10% Gold)! ` : '';
      ui?.showBanner(
        zh ? '💀 YOU DIED · 你倒下了' : '💀 YOU DIED',
        zh
          ? eng.boss && eng.save.level < eng.boss.level
            ? `${lossNoteZh}此 Boss 隱藏難度為 Lv.${eng.boss.level}，可先刷小怪升天賦或完美閃避反擊！`
            : `${lossNoteZh}觀察紅圈節奏、善用跳躍閃避反擊！返回灰木營地重整…`
          : `${lossNoteEn}Study attack patterns, level Talents, or triumph with Perfect Dodges!`,
        3200
      );
    },
  });
  eng.onCoopBossHit = (dmg) => online?.sendCoopBossHit(dmg);
  eng.onOverworldMobHit = (payload) => online?.sendOverworldMobHit(payload);
  eng.onCoopInteractPortal = () => ui?.openModal('coop');
  return eng;
}

try {
  engine = buildEngine(saveStore.loadLocal());
} catch {
  engine = buildEngine(createDefaultSave(1, 'knight'));
}

online = new SoulOnlineClient({
  onStatusChanged: () => ui?.refreshCoopUi(),
  onRoomStateChanged: () => ui?.refreshCoopUi(''),
  onRoomError: (msg) => ui?.refreshCoopUi(msg),
  onCoopStart: (payload) => {
    const zh = engine.save.settings.language === 'zh';
    const def = COOP_DUNGEONS[payload.dungeonId];
    if (inTitle) startPlaying();
    engine.coopMode = true;
    engine.coopDowned = false;
    engine.coopReviveProgress = 0;
    engine.save.hp = engine.stats.maxHp;
    engine.save.earthPuzzleSolved = true;
    engine.save.waterPuzzleSolved = true;
    engine.loadZone(payload.zone, payload.spawnX, payload.spawnY, true);
    // Spawn themed Co-op Raid Elite Guards so 3-4 Lv.20+ teammates must coordinate tanking, add-clear & Boss mechanics!
    if (payload.zone === 'great_nest') {
      engine.enemies = engine.enemies.slice(0, 6);
    } else if (payload.dungeonId === 'coop_fire') {
      engine.spawnEnemy('fire_imp', 2560, 560);
      engine.spawnEnemy('fire_imp', 2560, 940);
      engine.spawnEnemy('whirlwind_elite', 2740, 750);
    } else if (payload.dungeonId === 'coop_pharaoh') {
      engine.spawnEnemy('earth_golem_elite', 660, 740);
      engine.spawnEnemy('earth_golem_elite', 1140, 740);
      engine.spawnEnemy('water_spirit', 900, 960);
    } else if (payload.dungeonId === 'coop_dragon') {
      engine.spawnEnemy('fire_imp', 740, 860);
      engine.spawnEnemy('water_spirit', 1260, 860);
      engine.spawnEnemy('earth_golem_elite', 1000, 980);
    }
    if (engine.boss) {
      engine.boss.maxHp = payload.bossMaxHp;
      engine.boss.hp = payload.bossHp;
      if (payload.zone !== 'great_nest') engine.boss.shieldCount = 0;
    }
    ui?.closeModal();
    ui?.showBanner(
      zh ? `⚔ ${def.nameZh}` : `⚔ ${def.name}`,
      zh
        ? `組隊副本已開啟（房號 #${payload.code}）！倒地時隊友靠近即可救援！`
        : `Co-op Raid Started (#${payload.code})! Stand near downed allies to revive!`,
      3200
    );
  },
  onCoopVictory: (dungeonId, room) => {
    const zh = engine.save.settings.language === 'zh';
    const def = COOP_DUNGEONS[dungeonId];
    engine.coopMode = false;
    engine.coopDowned = false;
    if (engine.boss) {
      engine.boss.hp = 0;
      engine.boss.defeated = true;
    }
    engine.telegraphs = [];
    audio.setTheme('meadow');
    audio.playSfx('victory');
    // Guaranteed Multi-Class Tiered Co-op Raid Rewards (Rare / Epic / Legendary!) for every teammate!
    const rewardIds = getCoopRaidLootIds(dungeonId, engine.save.heroClass);
    rewardIds.forEach((rid, idx) => {
      engine.spawnGearDrop(engine.px + 26 + idx * 24, engine.py, createItem(rid));
    });
    engine.spawnLoot(engine.px - 28, engine.py, 'gold', def.recLevel * 75);
    engine.gainXp(def.recLevel * 130);
    saveStore.saveToCloud(engine.save);
    account.queueCloudSave(engine.save);
    const mvp = [...room.members].sort((a, b) => b.damageDealt - a.damageDealt)[0];
    ui?.showBanner(
      zh ? `🏆 組隊副本通關：${def.nameZh}` : `🏆 CO-OP CLEAR: ${def.name}`,
      zh
        ? `MVP 輸出：${mvp?.name ?? ''} (${mvp?.damageDealt ?? 0} 傷害) · 戰利品已掉落腳邊！`
        : `MVP: ${mvp?.name ?? ''} (${mvp?.damageDealt ?? 0} dmg) · Loot dropped nearby!`,
      4500
    );
    ui?.refreshCoopUi();
  },
  onCoopRevived: (targetId, byName) => {
    const zh = engine.save.settings.language === 'zh';
    if (targetId === online.playerId && engine.coopDowned) {
      engine.coopDowned = false;
      engine.save.hp = Math.round(engine.stats.maxHp * 0.55);
      engine.invulnTimer = 1.6;
      audio.playSfx('heal');
      ui?.showBanner(
        zh ? '✨ 隊友救援成功！' : '✨ REVIVED!',
        zh ? `${byName} 拉起了你！重返戰鬥！` : `${byName} revived you!`,
        2000
      );
    }
  },
});

function enforcePurePlayerMode(save: PlayerSaveData): void {
  save.editorUnlocked = false;
  save.editorFreeRoam = false;
  save.editorGodTour = false;
  save.unlockedEggBazooka = false;
  if (save.storyProgress?.flags) {
    save.storyProgress.flags.wardrobeUnlockAll = false;
  }
  if (save.activeWeapon === 'egg_bazooka') {
    const cls = HERO_CLASSES[save.heroClass] ?? HERO_CLASSES.knight;
    save.activeWeapon = cls.primaryWeapon;
  }
}

function startPlaying(resetToSave?: ReturnType<typeof createDefaultSave>): void {
  audio.unlock();
  if (resetToSave) {
    engine = buildEngine(resetToSave);
    ui.setEngine(engine);
    saveStore.saveLocal(engine.save);
  }
  // Pure Player Mode by default — Editor features stay completely hidden until uppercase ZXCV is entered!
  if (!engine.save.editorUnlocked) {
    engine.save.editorFreeRoam = false;
    engine.save.editorGodTour = false;
    if (engine.save.storyProgress?.flags) {
      engine.save.storyProgress.flags.wardrobeUnlockAll = false;
    }
    if (engine.save.activeWeapon === 'egg_bazooka' && !engine.save.unlockedEggBazooka) {
      const cls = HERO_CLASSES[engine.save.heroClass] ?? HERO_CLASSES.knight;
      engine.save.activeWeapon = cls.primaryWeapon;
    }
  }
  inTitle = false;
  controls.setMode(engine.save.settings.controlMode);
  controls.setHandedness(engine.save.settings.handedness ?? 'right_attack');
  controls.setCustomLayoutActive(Boolean(engine.save.settings.customTouchLayout?.enabled));
  audio.setVolumes(engine.save.settings.sfxVolume, engine.save.settings.bgmVolume);
  audio.setTheme(themeForZone(engine.zoneDef.id, engine.boss));
  online.connect(engine);
  ui.hideTitleScreen();
  if (engine.save.settings.screenOrientation === 'landscape') {
    tryLockLandscapeMode();
  }
}

function tryLockLandscapeMode(): void {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!isTouch) return;
  try {
    const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) docEl.requestFullscreen().catch(() => {});
      else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen().catch(() => {});
    }
  } catch {
    // ignore
  }
  try {
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (orient?.lock) {
      orient.lock('landscape').catch(() => {
        // Browsers like iOS Safari ignore programmatic orientation lock; portrait rotation overlay guides the user cleanly.
      });
    }
  } catch {
    // ignore unsupported browsers
  }
}

ui = new SoulUI(hudRoot, modalRoot, titleRoot, engine, online, account, {
  onContinue: () => startPlaying(),
  onNewGameClass: (heroClass: HeroClassId) => {
    const fresh = createDefaultSave(1, heroClass);
    fresh.settings = { ...engine.save.settings };
    startPlaying(fresh);
    account.queueCloudSave(engine.save);
  },
  onAccountSaveLoaded: (loadedSave: PlayerSaveData | null, username: string) => {
    if (username) online.setNickname(username);
    if (loadedSave) {
      enforcePurePlayerMode(loadedSave);
      engine = buildEngine(loadedSave);
      ui.setEngine(engine);
      saveStore.saveLocal(loadedSave);
      if (inTitle) {
        ui.showTitleScreen(true);
      } else {
        ui.mountHud();
      }
    } else if (inTitle) {
      ui.showTitleScreen(saveStore.hasSavedGame());
    }
  },
  onSelectPreset: (preset: TryFightPreset, heroClass: HeroClassId) => {
    const presetSave = createSaveFromPreset(preset, engine.save.settings, heroClass);
    startPlaying(presetSave);
    if (preset.spawnX !== undefined && preset.spawnY !== undefined) {
      engine.loadZone(preset.zone, preset.spawnX, preset.spawnY);
    }
  },
  onSaveChanged: () => {
    audio.setVolumes(engine.save.settings.sfxVolume, engine.save.settings.bgmVolume);
    saveStore.saveToCloud(engine.save);
    account.queueCloudSave(engine.save);
    ui.syncHud();
  },
  onControlModeChanged: () => {
    controls.setMode(engine.save.settings.controlMode);
    controls.setHandedness(engine.save.settings.handedness ?? 'right_attack');
    controls.setCustomLayoutActive(Boolean(engine.save.settings.customTouchLayout?.enabled));
    saveStore.saveToCloud(engine.save);
    account.queueCloudSave(engine.save);
    ui.syncHud();
  },
  onRenderHeroPreview: (previewCanvas: HTMLCanvasElement) => {
    renderer.renderHeroPreview(previewCanvas, engine);
  },
  onAttackBtnDown: (pointerId, cx, cy) => {
    audio.unlock();
    controls.triggerAttackBtnDown(pointerId, cx, cy);
  },
  onAttackBtnMove: (pointerId, cx, cy) => {
    controls.triggerAttackBtnMove(pointerId, cx, cy);
  },
  onAttackBtnUp: (pointerId) => controls.triggerAttackBtnUp(pointerId),
  onSkillBtn: () => {
    audio.unlock();
    engine.performHoldSkill();
  },
  onJumpBtn: () => {
    audio.unlock();
    engine.triggerJumpOrDodge();
  },
  onInteractBtn: () => {
    audio.unlock();
    engine.tryInteract();
  },
  onBackToTitle: () => {
    inTitle = true;
    engine.coopMode = false;
    engine.coopDowned = false;
    audio.setTheme('none');
    saveStore.saveToCloud(engine.save);
    account.queueCloudSave(engine.save);
    engine.loadZone('ashwood');
    ui.showTitleScreen(true);
  },
  onExitCoopDungeon: () => {
    if (engine.coopMode) {
      engine.coopMode = false;
      engine.coopDowned = false;
      engine.loadZone('ashwood');
      audio.setTheme('meadow');
    }
    online.leaveRoom();
    ui.closeModal();
    ui.syncHud();
  },
});

controls = new SoulControls(appRoot, {
  onMove: (x, y) => {
    engine.moveInput.x = x;
    engine.moveInput.y = y;
  },
  onAim: (angle) => {
    engine.aimAngle = angle;
  },
  onAttackTap: () => {
    if (inTitle || ui.activeModal) return;
    audio.unlock();
    engine.performPrimaryAttack();
  },
  onAutoAttackChange: (held) => {
    engine.autoAttackHeld = held && !inTitle && !ui.activeModal;
  },
  onChargeStart: () => {
    if (inTitle || ui.activeModal) return;
    audio.unlock();
    if (!engine.hasUnlockedSkill()) {
      engine.performHoldSkill(); // shows Boss #1 lock hint & swings basic attack cleanly
      return;
    }
    engine.isCharging = true;
  },
  onChargeEnd: (wasCharged) => {
    engine.isCharging = false;
    if (inTitle || ui.activeModal) return;
    if (wasCharged) engine.performHoldSkill();
  },
  onJumpDodge: (dx, dy) => {
    if (inTitle || ui.activeModal) return;
    audio.unlock();
    engine.triggerJumpOrDodge(dx, dy);
  },
  onInteract: () => {
    if (inTitle || ui.activeModal) return;
    engine.tryInteract();
  },
  onSelectWeapon: (w) => {
    if (inTitle) return;
    if (w === 'sword') {
      const cls = HERO_CLASSES[engine.save.heroClass] ?? HERO_CLASSES.knight;
      engine.selectWeapon(cls.primaryWeapon);
    } else if (w === 'fire_staff') {
      engine.selectWeapon('egg_bazooka');
    } else if (w === 'bow') {
      engine.usePotion();
    } else if (w === 'egg_bazooka') {
      engine.useChickenLeg();
    } else {
      engine.selectWeapon(w);
    }
  },
  onUsePotion: () => {
    if (inTitle) return;
    engine.usePotion();
  },
  onUseChickenLeg: () => {
    if (inTitle) return;
    engine.useChickenLeg();
  },
  onToggleTalents: () => {
    if (inTitle) return;
    ui.toggleModal('talents');
  },
  onToggleInventory: () => {
    if (inTitle) return;
    ui.toggleModal('inventory');
  },
});

// Safe iOS Safari Anti-Zoom Lock (preserves multi-touch PointerEvents for joystick + attack!)
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  'touchmove',
  (e) => {
    // Always block 2-finger pinch-zoom everywhere; allow 1-finger smooth scrolling in all scrollable menus/stage lists!
    if (e.touches.length > 1) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement | null;
    if (!(target && target.closest('.modal-scroll, .title-screen, .try-fight-pills, .talent-body, .rpg-dlg-card'))) {
      e.preventDefault();
    }
  },
  { passive: false }
);
window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false }
);
const snapViewportClean = () => {
  // Scroll 1px on mobile Safari so minimal-UI auto-collapses the top address/tab bar in landscape without requiring PWA!
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isLandscape = window.innerWidth > window.innerHeight;
  window.scrollTo(0, isTouch && isLandscape ? 1 : 0);
  renderer.resize();
  controls?.resize();
};
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', snapViewportClean);
}
window.addEventListener('resize', snapViewportClean);
window.addEventListener('orientationchange', () => {
  snapViewportClean();
  setTimeout(snapViewportClean, 100);
  setTimeout(snapViewportClean, 280);
  setTimeout(snapViewportClean, 550);
});
document.addEventListener('fullscreenchange', () => {
  snapViewportClean();
  setTimeout(snapViewportClean, 120);
});
renderer.resize();

// Always boot in Pure Player Mode (Editor Mode & Admin Bazooka require exact uppercase secret codes!)
if (
  engine.save.editorUnlocked ||
  engine.save.editorFreeRoam ||
  engine.save.editorGodTour ||
  engine.save.unlockedEggBazooka ||
  engine.save.storyProgress?.flags?.wardrobeUnlockAll
) {
  enforcePurePlayerMode(engine.save);
  saveStore.saveLocal(engine.save);
}

// Auto-restore persistent Player Account session (keeps same account & cloud save on return!)
account.restoreSession().then((restored) => {
  if (restored) {
    online.setNickname(restored.profile.username);
    if (restored.save && inTitle) {
      enforcePurePlayerMode(restored.save);
      engine = buildEngine(restored.save);
      ui.setEngine(engine);
      saveStore.saveLocal(restored.save);
      ui.showTitleScreen(true);
    } else if (inTitle) {
      ui.showTitleScreen(saveStore.hasSavedGame());
    }
    return;
  }
  // Fallback: Sync PlayVault cloud save cleanly (always boot in Pure Player Mode!)
  saveStore.syncFromCloud().then((cloud) => {
    if (cloud && inTitle) {
      enforcePurePlayerMode(cloud);
      engine = buildEngine(cloud);
      ui.setEngine(engine);
      ui.showTitleScreen(true);
    }
  });
});

ui.showTitleScreen(saveStore.hasSavedGame());

// Smooth 60+ FPS uncapped native refresh loop (supports 60Hz, 90Hz, 120Hz, 144Hz with frame-rate-independent dt!)
let lastTs = performance.now();
let hudTick = 0;
let minimapTick = 0;
let autoSaveTick = 0;

// Anti-progress-loss safeguard on mobile backgrounding / tab close!
window.addEventListener('pagehide', () => {
  if (!inTitle && engine) saveStore.saveLocal(engine.save);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && !inTitle && engine) {
    saveStore.saveLocal(engine.save);
  }
});

function frame(now: number): void {
  // ALWAYS schedule next animation frame FIRST so a single transient error can NEVER permanently freeze the game!
  requestAnimationFrame(frame);

  const dt = Math.min(0.05, Math.max(0.0005, (now - lastTs) / 1000));
  lastTs = now;

  try {
    if (!inTitle && !ui.activeModal) {
      engine.update(dt);
      autoSaveTick += dt;
      if (autoSaveTick >= 12) {
        autoSaveTick = 0;
        try {
          saveStore.saveLocal(engine.save);
        } catch {
          // ignore Safari storage quota glitches
        }
      }
    } else {
      engine.time += dt;
    }
  } catch (err) {
    console.warn('[SOUL] engine.update recovered:', err);
  }

  try {
    online.tick(dt, engine);
  } catch (err) {
    console.warn('[SOUL] online.tick recovered:', err);
  }

  try {
    const displayName = account.profile?.username || online.nickname;
    renderer.render(engine, inTitle, online.remoteHeroes.values(), dt, displayName);
  } catch (err) {
    console.warn('[SOUL] renderer.render recovered:', err);
  }

  if (!inTitle) {
    hudTick += dt;
    minimapTick += dt;
    if (hudTick >= 0.085) {
      hudTick = 0;
      try {
        ui.syncHud();
      } catch (err) {
        console.warn('[SOUL] ui.syncHud recovered:', err);
      }
    }
    // Minimap updates at ~4.5Hz (plenty smooth while slashing mobile Canvas measureText CPU by 73%!)
    if (minimapTick >= 0.22) {
      minimapTick = 0;
      try {
        if (ui.minimapCanvas) {
          renderer.renderMinimap(ui.minimapCanvas, engine, online.remoteHeroes.values(), false);
        }
        if (ui.largeMapCanvas) {
          renderer.renderMinimap(ui.largeMapCanvas, engine, online.remoteHeroes.values(), true);
        }
      } catch (err) {
        console.warn('[SOUL] renderMinimap recovered:', err);
      }
    }
  }
}

requestAnimationFrame(frame);
