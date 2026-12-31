import type {
  AnySideQuestId,
  AshOfWarId,
  CampSideQuestId,
  CrestId,
  EndingId,
  EquipSlot,
  GearItem,
  HeroClassId,
  PhysickTearId,
  PlayerSaveData,
  SpiritAshId,
  TalentNodeDef,
  TalentTabId,
  WeaponId,
  ZoneId,
} from '../shared/types';
import {
  ensureEldenExpansion,
  getMaxGraceFlasks,
  GOLDEN_SEED_NODES,
  PHYSICK_TEAR_LIST,
  PHYSICK_TEARS,
  SPIRIT_ASH_LIST,
  SPIRIT_ASHES,
} from '../shared/eldenExpansion';
import {
  ASH_OF_WAR_LIST,
  ASHES_OF_WAR,
  BOSS_REMEMBRANCES,
  ensureSteamUpgrades,
  getActiveBuildSynergy,
  LORE_MONUMENTS,
  type LoreMonumentDef,
} from '../shared/steamUpgrades';
import {
  getHeroSpriteUrl,
  getHeroWeaponIconUrl,
  HERO_CLASSES,
  HERO_CLASS_LIST,
} from '../shared/classes';
import { COOP_DUNGEON_LIST, COOP_DUNGEONS, type CoopDungeonId } from '../../shared/onlineTypes';
import type { SoulOnlineClient } from '../net/SoulOnlineClient';
import type { SoulAccountClient } from '../net/SoulAccountClient';
import { SoulAuctionClient } from '../net/SoulAuctionClient';
import {
  canLearnTalent,
  getNodesForTab,
  getTalentPointsSpentInTab,
  getTotalAvailableHeroPoints,
  getTotalAvailableWeaponPoints,
  TALENT_NODES,
} from '../shared/talents';
import {
  CLASS_GRADE_SHOP_CATALOG,
  CLASS_LABELS_ZH,
  getBloodCultSetIds,
  getBossGrade,
  getEffectiveItemStats,
  getItemIconUrl,
  getItemSellValue,
  getSaintessSetIds,
  GRADE_META,
  ITEM_TEMPLATES,
  RARITY_LABELS_EN,
  RARITY_LABELS_ZH,
  RARITY_TO_GRADE,
  TRY_FIGHT_PRESETS,
  type TryFightPreset,
} from '../shared/items';
import {
  ASHWOOD_COOP_RIFT,
  getBossZoneLockReason,
  getCompassObjective,
  getSideQuestGuidanceTarget,
  getSubRegionName,
  WORLD_SIX_DRAGONS,
  ZONES,
} from '../shared/worldData';
import {
  CAMP_SIDE_QUEST_LIST,
  CAMP_SIDE_QUESTS,
  getActiveCampStage,
  getCampStageProgress,
  getCompletedMainChaptersCount,
  getCoopLockReason,
  getCurrentStoryStage,
  getObjectiveProgress,
  getRoyalRank,
  getSideQuestProgress,
  getUnlockedCrests,
  isCampQuestUnlocked,
  isCoopRaidUnlocked,
  ROYAL_RANKS,
  SIDE_QUEST_LIST,
  SIDE_QUESTS,
  SOVEREIGN_CREST_LIST,
  SOVEREIGN_CRESTS,
  STORY_DIALOGUES,
  STORY_STAGES,
} from '../shared/storyQuests';
import type { SoulEngine } from '../engine/SoulEngine';
import { iconHtml } from './PixelIcons';

export interface UIActions {
  onContinue: () => void;
  onNewGameClass: (heroClass: HeroClassId) => void;
  onAccountSaveLoaded: (loadedSave: PlayerSaveData | null, username: string) => void;
  onSelectPreset: (preset: TryFightPreset, heroClass: HeroClassId) => void;
  onSaveChanged: () => void;
  onControlModeChanged: () => void;
  onAttackBtnDown: (pointerId?: number, clientX?: number, clientY?: number) => void;
  onAttackBtnMove: (pointerId: number, clientX: number, clientY: number) => void;
  onAttackBtnUp: (pointerId?: number) => void;
  onSkillBtn: () => void;
  onJumpBtn: () => void;
  onInteractBtn: () => void;
  onBackToTitle: () => void;
  onExitCoopDungeon: () => void;
  onRenderHeroPreview?: (canvas: HTMLCanvasElement) => void;
}

type ModalType =
  | null
  | 'dialogue'
  | 'class_select'
  | 'map'
  | 'story'
  | 'ending'
  | 'king'
  | 'princess'
  | 'vane'
  | 'luna'
  | 'bal'
  | 'coop'
  | 'talents'
  | 'inventory'
  | 'forge'
  | 'bramble'
  | 'bounty'
  | 'grace'
  | 'desert_tent'
  | 'saintess'
  | 'blood_cult'
  | 'monument'
  | 'settings'
  | 'layout_editor'
  | 'controls'
  | 'teleport'
  | 'inspector'
  | 'account'
  | 'auction';

export class SoulUI {
  private hudRoot: HTMLElement;
  private modalRoot: HTMLElement;
  private titleRoot: HTMLElement;
  private engine: SoulEngine;
  private online: SoulOnlineClient;
  private account: SoulAccountClient;
  private actions: UIActions;
  private coopErrorMsg = '';
  private selectedCoopDungeon: CoopDungeonId = 'coop_nest';
  private inventorySlotFilter: 'all' | EquipSlot = 'all';
  private inventoryGradeFilter: 'all' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common' = 'all';
  private shopViewClass: HeroClassId | null = null;
  private inspectedZones = new Set<ZoneId>();
  private accountTab: 'register' | 'login' = 'register';
  private accountFeedback = '';
  private auction = new SoulAuctionClient();
  private auctionTab: 'browse' | 'sell' | 'mine' = 'browse';
  private auctionClassFilter: 'all' | HeroClassId = 'all';
  private auctionFeedback = '';
  private accountFeedbackOk = false;
  private portraitDismissed = false;

  public minimapCanvas: HTMLCanvasElement | null = null;
  public largeMapCanvas: HTMLCanvasElement | null = null;
  public activeModal: ModalType = null;
  private activeDialogueId: string | null = null;
  private dialogueLineIdx = 0;
  private dialogueChoiceReply: string | null = null;
  private afterDialogueModal: Exclude<ModalType, null | 'dialogue'> | null = null;
  private activeTalentTab: TalentTabId = 'hero';
  private selectedTalentId: string = 'h_vitality';
  private lootToastItem: GearItem | null = null;
  private lootToastTimer: ReturnType<typeof setTimeout> | null = null;
  private bannerHtml: string | null = null;
  private bannerTimer: ReturnType<typeof setTimeout> | null = null;

  // Cached HUD refs for 60FPS lightweight DOM patching
  private hpFillEl: HTMLElement | null = null;
  private hpTrailEl: HTMLElement | null = null;
  private hpTextEl: HTMLElement | null = null;
  private stamFillEl: HTMLElement | null = null;
  private lvlBadgeEl: HTMLElement | null = null;
  private portraitImgEl: HTMLImageElement | null = null;
  private goldTextEl: HTMLElement | null = null;
  private talentAlertEl: HTMLElement | null = null;
  private buffBadgeEl: HTMLElement | null = null;
  private bossHudEl: HTMLElement | null = null;
  private bossNameEl: HTMLElement | null = null;
  private bossHpFillEl: HTMLElement | null = null;
  private bossHpTrailEl: HTMLElement | null = null;
  private bossSubEl: HTMLElement | null = null;
  private questTitleEl: HTMLElement | null = null;
  private questSubEl: HTMLElement | null = null;
  private interactBtnEl: HTMLElement | null = null;
  private atkOrbEl: HTMLElement | null = null;
  private atkOrbIconEl: HTMLImageElement | null = null;
  private atkChargeArcEl: SVGCircleElement | null = null;
  private skillOrbEl: HTMLElement | null = null;
  private mobileActionsEl: HTMLElement | null = null;
  private onlineBadgeEl: HTMLElement | null = null;
  private partyHudEl: HTMLElement | null = null;
  private hotbarEls: Record<string, HTMLElement> = {};

  constructor(
    hudRoot: HTMLElement,
    modalRoot: HTMLElement,
    titleRoot: HTMLElement,
    engine: SoulEngine,
    online: SoulOnlineClient,
    account: SoulAccountClient,
    actions: UIActions
  ) {
    this.hudRoot = hudRoot;
    this.modalRoot = modalRoot;
    this.titleRoot = titleRoot;
    this.engine = engine;
    this.online = online;
    this.account = account;
    this.actions = actions;
  }

  public refreshCoopUi(errorMsg?: string): void {
    if (errorMsg !== undefined) this.coopErrorMsg = errorMsg;
    if (this.activeModal === 'coop') {
      this.renderCoopModal();
    }
    this.syncHud();
  }

  public setEngine(engine: SoulEngine): void {
    this.engine = engine;
  }

  private isZh(): boolean {
    return this.engine.save.settings.language === 'zh';
  }

  /** Clean toggle between Pure Player Mode and Editor Mode (Editor Mode only accessible after uppercase ZXCV unlock!). */
  private setPlayMode(mode: 'playtest' | 'editor'): void {
    const save = this.engine.save;
    if (mode === 'editor') {
      save.editorUnlocked = true;
      save.editorFreeRoam = true;
      save.editorGodTour = true;
    } else {
      save.editorUnlocked = false;
      save.editorFreeRoam = false;
      save.editorGodTour = false;
      if (save.storyProgress?.flags) {
        save.storyProgress.flags.wardrobeUnlockAll = false;
      }
      if (save.activeWeapon === 'egg_bazooka' && !save.unlockedEggBazooka) {
        const cls = HERO_CLASSES[save.heroClass] ?? HERO_CLASSES.knight;
        save.activeWeapon = cls.primaryWeapon;
      }
    }
    this.actions.onSaveChanged();
    if (this.titleRoot.innerHTML) {
      this.showTitleScreen(true);
    } else {
      this.mountHud();
    }
  }

  public showTitleScreen(hasSave: boolean): void {
    this.hudRoot.innerHTML = '';
    this.modalRoot.innerHTML = '';
    this.activeModal = null;
    const zh = this.isZh();
    const lvl = this.engine.save.level;
    const cls = HERO_CLASSES[this.engine.save.heroClass] ?? HERO_CLASSES.knight;
    const editorUnlocked = Boolean(this.engine.save.editorUnlocked);
    const orient = this.engine.save.settings.screenOrientation ?? 'portrait';

    this.titleRoot.innerHTML = `
      <div class="title-screen" data-ui="true">
        <div class="title-logo-wrap">
          <img class="title-logo-img" src="./sprites/logo-soul.png" alt="SOUL" />
          <div class="title-sub">${zh ? '六大職業動作 RPG · 探索・刷寶・多人討伐' : '6-CLASS ACTION RPG · EXPLORE · LOOT · CO-OP'}</div>
        </div>

        <div class="title-menu-box">
          <div class="title-orient-box">
            <div style="font-size:11.5px;font-weight:900;color:#80d8ff;text-align:center;margin-bottom:5px">
              📱 ${zh ? '開始前請先選擇遊玩方向（打橫自動適配全螢幕）' : 'Choose Screen Orientation Before Playing'}
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn-soul" id="title-orient-portrait" style="flex:1;padding:9px 8px;font-size:13px;${orient === 'portrait' ? 'border-color:#ffd54f;background:rgba(66,46,108,0.95);color:#fff8e1' : 'opacity:0.75'}">
                📱 ${zh ? '打直玩（直屏）' : 'Portrait'}
              </button>
              <button class="btn-soul" id="title-orient-landscape" style="flex:1;padding:9px 8px;font-size:13px;${orient === 'landscape' ? 'border-color:#69f0ae;background:rgba(20,74,56,0.95);color:#b9f6ca' : 'opacity:0.75'}">
                🔄 ${zh ? '打橫玩（全螢幕）' : 'Landscape Full'}
              </button>
            </div>
          </div>
          <button class="btn-continue" id="btn-continue">
            ${
              hasSave
                ? zh
                  ? `▶ 繼續冒險 · ${cls.nameZh} Lv.${lvl}`
                  : `▶ Continue · ${cls.name} Lv.${lvl}`
                : zh
                  ? '▶ 選擇職業開始冒險（Lv.1 起步）'
                  : '▶ Choose Hero & Start (Lv.1)'
            }
          </button>
          <div class="title-sub-row">
            <button class="btn-soul" id="btn-new" style="padding:11px 8px;font-size:14px">⚔️ ${zh ? '新局／轉職' : 'New Game'}</button>
            <button class="btn-soul" id="btn-settings" style="padding:11px 8px;font-size:14px">⚙️ ${zh ? '設定' : 'Settings'}</button>
            <button class="btn-soul" id="btn-controls" style="padding:11px 8px;font-size:14px">🎮 ${zh ? '操控說明' : 'Controls'}</button>
          </div>
          <button class="btn-soul" id="btn-open-account" style="border-color:${this.account.profile ? '#69f0ae' : '#ffd54f'};background:linear-gradient(180deg,rgba(46,34,74,0.95),rgba(22,18,40,0.96));color:${this.account.profile ? '#b9f6ca' : '#ffe082'};font-size:13.5px;padding:10px 12px">
            ${
              this.account.profile
                ? `👤 ${zh ? `已登入：${this.account.profile.username} · ID: ${this.account.profile.friendId}（好友 ${this.account.profile.friends.length}）` : `${this.account.profile.username} · ID: ${this.account.profile.friendId}`}`
                : `👤 ${zh ? '玩家帳號登入／註冊 · 專屬好友 ID' : 'Player Account & Friend ID'}`
            }
          </button>
          <div style="display:flex;gap:8px;margin-top:2px">
            <button class="btn-soul" id="title-lang-zh" style="flex:1;padding:9px 8px;font-size:13px;${zh ? 'border-color:#ffd54f;background:rgba(76,54,22,0.92);color:#ffea00' : 'opacity:0.7'}">
              🌐 繁體中文
            </button>
            <button class="btn-soul" id="title-lang-en" style="flex:1;padding:9px 8px;font-size:13px;${!zh ? 'border-color:#ffd54f;background:rgba(76,54,22,0.92);color:#ffea00' : 'opacity:0.7'}">
              🌐 English
            </button>
          </div>
          ${
            editorUnlocked
              ? `<button class="btn-soul" id="btn-open-inspector" style="border-color:#40c4ff;background:linear-gradient(180deg,rgba(22,52,88,0.95),rgba(14,28,52,0.96));color:#b3e5fc;font-size:12.5px;padding:8px 10px">
                  🛠️ ${zh ? 'Editor 巡檢面板（全圖／全關卡）' : 'Editor Inspector'}
                </button>`
              : ''
          }
        </div>
      </div>
    `;

    this.titleRoot.querySelector('#title-orient-portrait')?.addEventListener('click', () => {
      this.engine.save.settings.screenOrientation = 'portrait';
      this.engine.save.settings.preferLandscape = false;
      this.portraitDismissed = false;
      void this.releaseFullscreenPortrait();
      this.actions.onSaveChanged();
      this.showTitleScreen(hasSave);
    });
    this.titleRoot.querySelector('#title-orient-landscape')?.addEventListener('click', () => {
      this.engine.save.settings.screenOrientation = 'landscape';
      this.engine.save.settings.preferLandscape = true;
      this.portraitDismissed = false;
      void this.requestFullscreenLandscape();
      this.actions.onSaveChanged();
      this.showTitleScreen(hasSave);
    });
    this.titleRoot.querySelector('#btn-continue')?.addEventListener('click', () => {
      if (this.engine.save.settings.screenOrientation === 'landscape') {
        void this.requestFullscreenLandscape();
      }
      if (hasSave) this.actions.onContinue();
      else this.openModal('class_select');
    });
    this.titleRoot.querySelector('#btn-new')?.addEventListener('click', () => this.openModal('class_select'));
    this.titleRoot.querySelector('#btn-settings')?.addEventListener('click', () => this.openModal('settings'));
    this.titleRoot.querySelector('#btn-controls')?.addEventListener('click', () => this.openModal('controls'));
    this.titleRoot.querySelector('#btn-open-account')?.addEventListener('click', () => {
      this.accountFeedback = '';
      this.openModal('account');
    });
    this.titleRoot.querySelector('#title-lang-zh')?.addEventListener('click', () => {
      this.engine.save.settings.language = 'zh';
      this.actions.onSaveChanged();
      this.showTitleScreen(hasSave);
    });
    this.titleRoot.querySelector('#title-lang-en')?.addEventListener('click', () => {
      this.engine.save.settings.language = 'en';
      this.actions.onSaveChanged();
      this.showTitleScreen(hasSave);
    });
    this.titleRoot.querySelector('#btn-open-inspector')?.addEventListener('click', () => this.openModal('inspector'));
  }

  public hideTitleScreen(): void {
    this.titleRoot.innerHTML = '';
    this.mountHud();
  }

  public mountHud(): void {
    const zh = this.isZh();
    const cls = HERO_CLASSES[this.engine.save.heroClass] ?? HERO_CLASSES.knight;
    const isLeftHanded = this.engine.save.settings.handedness === 'left_attack';
    this.hudRoot.classList.toggle('hud-left-handed', isLeftHanded);
    const initSprite = getHeroSpriteUrl(this.engine.save.heroClass, this.engine.stats.appearanceTier);
    const initWepIcon = getHeroWeaponIconUrl(cls.primaryWeapon, this.engine.stats.weaponTier);
    this.hudRoot.innerHTML = `
      <div class="hud-top-left">
        <div class="hero-frame">
          <div class="portrait-wrap" id="hud-portrait" data-ui="true" title="${zh ? '角色裝備' : 'Inventory'}">
            <img class="portrait-img" id="hud-portrait-img" src="${initSprite}" alt="Hero" />
            <span class="level-badge" id="hud-lvl">${this.engine.save.level}</span>
          </div>
          <div class="bars-col">
            <div class="hp-bar-outer">
              <div class="hp-bar-trail" id="hud-hp-trail" style="width:100%"></div>
              <div class="hp-bar-fill" id="hud-hp-fill" style="width:100%"></div>
              <div class="hp-bar-text" id="hud-hp-text">196 / 196</div>
            </div>
            <div class="stamina-bar-outer">
              <div class="stamina-bar-fill" id="hud-stam-fill" style="width:100%"></div>
            </div>
            <div class="meta-row">
              <span class="gold-pill" id="hud-gold">${iconHtml('coin', 15)}<span id="hud-gold-val">679</span></span>
              <span class="zone-tag" id="hud-zone-tag">${zh ? ZONES[this.engine.zoneDef.id].nameZh : ZONES[this.engine.zoneDef.id].name}</span>
            </div>
          </div>
        </div>
        <div class="top-objective-hud" id="hud-top-objective">
          <div class="top-obj-pill" id="hud-quest-box" data-ui="true" title="${zh ? '點擊查看完整主線與委託日誌' : 'Click for Story & Side Quests'}">
            <div class="top-obj-main" id="hud-quest-title"></div>
            <div class="top-obj-dir" id="hud-quest-sub"></div>
          </div>
          <div class="top-obj-side" id="hud-side-sub" data-ui="true" style="display:none"></div>
        </div>
        <button class="talent-alert" id="hud-talent-alert" data-ui="true" style="display:none"></button>
        <div class="buff-badge" id="hud-buff" style="display:none"></div>
        <div class="coop-party-hud" id="hud-party" data-ui="true" style="display:none"></div>
      </div>

      <div class="boss-hud" id="hud-boss" style="display:none">
        <div class="boss-name" id="hud-boss-name"></div>
        <div class="boss-hp-outer">
          <div class="boss-hp-trail" id="hud-boss-trail" style="width:100%"></div>
          <div class="boss-hp-fill" id="hud-boss-fill" style="width:100%"></div>
        </div>
        <div class="boss-poise-outer" title="${zh ? 'Boss 架勢條（集滿即跪地處決 2× 傷害！）' : 'Boss Poise / Stagger Bar'}">
          <div class="boss-poise-fill" id="hud-boss-poise-fill" style="width:0%"></div>
        </div>
        <div class="boss-subtext" id="hud-boss-sub"></div>
      </div>

      <div class="hud-top-right">
        <div class="minimap-frame" data-ui="true" id="nav-minimap" title="${zh ? '點擊放大區域地圖' : 'Tap to Enlarge Region Map'}">
          <canvas class="minimap-canvas" width="296" height="224"></canvas>
          <span class="minimap-expand-hint">${zh ? '放大地圖' : 'MAP'}</span>
        </div>
        <div class="icon-dock" data-ui="true">
          <button class="dock-medallion" id="nav-story" title="${zh ? '主線故事日誌' : 'Main Story Journal'}">
            <span style="font-size:13px;line-height:1">📖</span>
          </button>
          <button class="dock-medallion" id="nav-grace" title="${zh ? '賜福祭壇：骨灰召喚／靈藥調配／黃金種子' : 'Site of Grace: Spirit Ashes & Physick'}">
            <span style="font-size:13px;line-height:1">🔥</span>
          </button>
          <button class="dock-medallion" id="nav-account" title="${zh ? '帳號／好友 ID' : 'Account & Friends'}">
            <span style="font-size:13px;line-height:1">👤</span>
          </button>
          <button class="dock-medallion" id="nav-talents" title="${zh ? '天賦樹 (T)' : 'Talents (T)'}">
            ${iconHtml('heart', 15)}<span class="dock-key">T</span>
          </button>
          <button class="dock-medallion" id="nav-inv" title="${zh ? '裝備背包 (I)' : 'Inventory (I)'}">
            ${iconHtml('shield', 15)}<span class="dock-key">I</span>
          </button>
          <button class="dock-medallion" id="nav-tp" title="${zh ? '地圖傳送' : 'Region Warp'}">
            ${iconHtml('target', 15)}
          </button>
          <button class="dock-medallion" id="nav-cfg" title="${zh ? '設定' : 'Settings'}">
            <span style="font-size:13px;line-height:1">⚙</span>
          </button>
        </div>
        ${
          this.engine.save.editorUnlocked
            ? `<button class="inspector-hud-pill" id="nav-inspector" data-ui="true" title="${zh ? 'Editor 巡檢面板' : 'Editor Inspector'}">
                🛠️ ${zh ? '巡檢地圖／關卡' : 'Inspector'}
              </button>`
            : ''
        }
      </div>

      <div class="hotbar" id="hud-hotbar" data-ui="true">
        <button class="hotbar-slot" id="slot-primary" title="${zh ? cls.titleZh : cls.title}">
          <span class="slot-key">1</span><img class="slot-img" id="slot-primary-img" src="${initWepIcon}" alt="Primary" />
        </button>
        <button class="hotbar-slot" id="slot-egg_bazooka" style="display:${this.engine.save.unlockedEggBazooka ? 'flex' : 'none'};border-color:#ffea00" title="${zh ? '👑 管理員最強神武：雞蛋火箭炮' : '👑 Admin Egg Bazooka'}">
          <span class="slot-key">👑</span><img class="slot-img" src="./icons/icon-egg.png" alt="Egg Bazooka" />
        </button>
        <button class="hotbar-slot" id="slot-potion" title="${zh ? '紅水' : 'Health Potion'}">
          <span class="slot-key">2</span><img class="slot-img" src="./icons/icon-potion.png" alt="Potion" /><span class="slot-count" id="cnt-potion">3</span>
        </button>
        <button class="hotbar-slot" id="slot-leg" title="${zh ? '烤雞腿（回血＋狂暴加速）' : 'Chicken Leg (Heal + Buff)'}">
          <span class="slot-key">3</span><img class="slot-img" src="./icons/icon-leg.png" alt="Chicken Leg" /><span class="slot-count" id="cnt-leg">3</span>
        </button>
        <button class="hotbar-slot" id="slot-ash" style="border-color:#40c4ff" title="${zh ? '👻 召魂鈴：召喚靈體骨灰並肩作戰！' : '👻 Summon Spirit Ashes'}">
          <span class="slot-key">4</span><span id="ico-ash" style="font-size:21px;line-height:1">🐺</span><span class="slot-count" id="cnt-ash" style="color:#80d8ff">1</span>
        </button>
        <button class="hotbar-slot" id="slot-physick" style="border-color:#ce93d8" title="${zh ? '💧 靈藥聖杯瓶（雙露滴組合強化）' : '💧 Flask of Wondrous Physick'}">
          <span class="slot-key">5</span><span style="font-size:20px;line-height:1">💧</span><span class="slot-count" id="cnt-physick" style="color:#e1bee7">1</span>
        </button>
      </div>

      <div class="mobile-actions" id="mobile-actions">
        <button class="interact-pill" id="btn-interact" data-ui="true" style="display:none"></button>
        <div class="action-orbs" data-ui="true">
          <button class="medallion-btn medallion-jump" id="btn-jump">
            ${iconHtml('jump', 24)}
            <span class="medallion-lbl">${zh ? '跳躍' : 'JUMP'}</span>
          </button>
          <button class="medallion-btn medallion-stance" id="btn-priest-stance" style="display:${this.engine.save.heroClass === 'priest' ? 'flex' : 'none'}">
            <span class="skill-orb-ico" id="orb-stance-ico" style="font-size:16px">${this.engine.priestStance === 'heal' ? '🕊️' : '⚡'}</span>
            <span class="medallion-lbl" id="orb-stance-lbl">${this.engine.priestStance === 'heal' ? (zh ? '轉傷害' : 'TO DMG') : (zh ? '轉補血' : 'TO HEAL')}</span>
          </button>
          <button class="medallion-btn medallion-skill" id="btn-skill">
            <span class="skill-orb-ico" id="orb-skill-ico">${this.engine.hasUnlockedSkill() ? '⚡' : '🔒'}</span>
            <span class="medallion-lbl" id="orb-skill-lbl">${zh ? '戰技' : 'SKILL'}</span>
          </button>
          <div class="atk-orb-wrap" id="atk-orb-wrap">
            <button class="medallion-btn medallion-atk" id="btn-atk">
              <svg class="charge-svg" viewBox="0 0 100 100">
                <circle class="charge-track" cx="50" cy="50" r="45" />
                <circle class="charge-arc" id="orb-charge-arc" cx="50" cy="50" r="45" stroke-dasharray="283" stroke-dashoffset="283" />
              </svg>
              <img class="medallion-icon-img" id="orb-atk-icon" src="${initWepIcon}" alt="Attack" />
              <span class="medallion-lbl" id="orb-atk-lbl">${zh ? '普攻' : 'ATK'}</span>
            </button>
          </div>
        </div>
      </div>
      <div id="toast-anchor"></div>
      <div id="banner-anchor"></div>
      <div class="portrait-rotate-gate" id="portrait-rotate-gate" data-ui="true">
        <div class="portrait-rotate-card">
          <div class="portrait-phone-anim">📱</div>
          <div class="portrait-rotate-title">${zh ? '已選擇【打橫玩・全螢幕模式】' : 'Landscape Mode Selected'}</div>
          <div class="portrait-rotate-sub">${zh ? '直接將手機打橫即自動適配橫屏全螢幕，唔會走位或放大縮小！' : 'Simply rotate your phone to landscape to play seamlessly!'}</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
            <button class="btn-continue" id="btn-try-landscape" style="padding:8px 16px;font-size:13px">🔄 ${zh ? '鎖定橫屏全螢幕' : 'Lock Landscape'}</button>
            <button class="btn-soul" id="btn-dismiss-portrait" style="padding:8px 14px;font-size:12px">📱 ${zh ? '切回打直玩' : 'Switch to Portrait'}</button>
          </div>
        </div>
      </div>
    `;

    this.minimapCanvas = this.hudRoot.querySelector('.minimap-canvas');
    this.hpFillEl = this.hudRoot.querySelector('#hud-hp-fill');
    this.hpTrailEl = this.hudRoot.querySelector('#hud-hp-trail');
    this.hpTextEl = this.hudRoot.querySelector('#hud-hp-text');
    this.stamFillEl = this.hudRoot.querySelector('#hud-stam-fill');
    this.lvlBadgeEl = this.hudRoot.querySelector('#hud-lvl');
    this.portraitImgEl = this.hudRoot.querySelector('#hud-portrait-img');
    this.goldTextEl = this.hudRoot.querySelector('#hud-gold-val');
    this.talentAlertEl = this.hudRoot.querySelector('#hud-talent-alert');
    this.buffBadgeEl = this.hudRoot.querySelector('#hud-buff');
    this.bossHudEl = this.hudRoot.querySelector('#hud-boss');
    this.bossNameEl = this.hudRoot.querySelector('#hud-boss-name');
    this.bossHpFillEl = this.hudRoot.querySelector('#hud-boss-fill');
    this.bossHpTrailEl = this.hudRoot.querySelector('#hud-boss-trail');
    this.bossSubEl = this.hudRoot.querySelector('#hud-boss-sub');
    this.questTitleEl = this.hudRoot.querySelector('#hud-quest-title');
    this.questSubEl = this.hudRoot.querySelector('#hud-quest-sub');
    this.interactBtnEl = this.hudRoot.querySelector('#btn-interact');
    this.atkOrbEl = this.hudRoot.querySelector('#btn-atk');
    this.atkOrbIconEl = this.hudRoot.querySelector('#orb-atk-icon');
    this.atkChargeArcEl = this.hudRoot.querySelector('#orb-charge-arc');
    this.skillOrbEl = this.hudRoot.querySelector('#btn-skill');
    this.mobileActionsEl = this.hudRoot.querySelector('#mobile-actions');
    this.onlineBadgeEl = this.hudRoot.querySelector('#hud-online-cnt');
    this.partyHudEl = this.hudRoot.querySelector('#hud-party');

    this.hotbarEls = {
      primary: this.hudRoot.querySelector('#slot-primary')!,
      egg_bazooka: this.hudRoot.querySelector('#slot-egg_bazooka')!,
      potionBtn: this.hudRoot.querySelector('#slot-potion')!,
      legBtn: this.hudRoot.querySelector('#slot-leg')!,
      ashBtn: this.hudRoot.querySelector('#slot-ash')!,
      physickBtn: this.hudRoot.querySelector('#slot-physick')!,
      ashIco: this.hudRoot.querySelector('#ico-ash')!,
      ashCnt: this.hudRoot.querySelector('#cnt-ash')!,
      physickCnt: this.hudRoot.querySelector('#cnt-physick')!,
      potion: this.hudRoot.querySelector('#cnt-potion')!,
      leg: this.hudRoot.querySelector('#cnt-leg')!,
    };

    // Bind HUD interactions
    this.hudRoot.querySelector('#hud-portrait')?.addEventListener('click', () => this.openModal('inventory'));
    this.talentAlertEl?.addEventListener('click', () => this.openModal('talents'));
    this.hudRoot.querySelector('#nav-story')?.addEventListener('click', () => this.openModal('story'));
    this.hudRoot.querySelector('#nav-grace')?.addEventListener('click', () => this.openModal('grace'));
    this.hudRoot.querySelector('#hud-quest-box')?.addEventListener('click', () => this.openModal('story'));
    this.hudRoot.querySelector('#hud-side-sub')?.addEventListener('click', () => this.openModal('story'));
    this.hudRoot.querySelector('#nav-account')?.addEventListener('click', () => {
      this.accountFeedback = '';
      this.openModal('account');
    });
    this.hudRoot.querySelector('#nav-auction')?.addEventListener('click', () => {
      this.auctionFeedback = '';
      this.openModal('auction');
    });
    this.hudRoot.querySelector('#nav-coop')?.addEventListener('click', () => this.openModal('coop'));
    this.hudRoot.querySelector('#nav-talents')?.addEventListener('click', () => this.openModal('talents'));
    this.hudRoot.querySelector('#nav-inv')?.addEventListener('click', () => this.openModal('inventory'));
    this.hudRoot.querySelector('#nav-tp')?.addEventListener('click', () => this.openModal('teleport'));
    this.hudRoot.querySelector('#nav-minimap')?.addEventListener('click', () => this.openModal('map'));
    this.hudRoot.querySelector('#nav-cfg')?.addEventListener('click', () => this.openModal('settings'));
    this.hudRoot.querySelector('#nav-inspector')?.addEventListener('click', () => this.openModal('inspector'));

    // Multi-touch pointerdown bindings on combat hotbar & interact so player can heal/switch WHILE holding the joystick!
    const bindTouchAction = (el: HTMLElement | null | undefined, fn: () => void) => {
      el?.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        fn();
      });
    };
    bindTouchAction(this.hotbarEls.primary, () => this.engine.selectWeapon(cls.primaryWeapon));
    bindTouchAction(this.hotbarEls.egg_bazooka, () => this.engine.selectWeapon('egg_bazooka'));
    bindTouchAction(this.hotbarEls.potionBtn, () => this.engine.usePotion());
    bindTouchAction(this.hotbarEls.legBtn, () => this.engine.useChickenLeg());
    bindTouchAction(this.hotbarEls.ashBtn, () => this.engine.summonSpiritAsh());
    bindTouchAction(this.hotbarEls.physickBtn, () => this.engine.drinkWondrousPhysick());
    bindTouchAction(this.interactBtnEl, () => this.actions.onInteractBtn());

    const jumpBtn = this.hudRoot.querySelector('#btn-jump');
    jumpBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onJumpBtn();
    });

    this.skillOrbEl?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onSkillBtn();
    });

    this.hudRoot.querySelector('#btn-priest-stance')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.togglePriestStance();
      this.syncHud();
    });

    this.atkOrbEl?.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.actions.onAttackBtnDown(e.pointerId, e.clientX, e.clientY);
    });
    this.atkOrbEl?.addEventListener('pointermove', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onAttackBtnMove(e.pointerId, e.clientX, e.clientY);
    });
    const endAtk = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onAttackBtnUp(e.pointerId);
    };
    this.atkOrbEl?.addEventListener('pointerup', endAtk);
    this.atkOrbEl?.addEventListener('pointercancel', endAtk);
    this.atkOrbEl?.addEventListener('lostpointercapture', endAtk);

    this.hudRoot.querySelector('#btn-try-landscape')?.addEventListener('click', () => {
      void this.requestFullscreenLandscape();
    });
    this.hudRoot.querySelector('#btn-dismiss-portrait')?.addEventListener('click', () => {
      this.engine.save.settings.screenOrientation = 'portrait';
      this.engine.save.settings.preferLandscape = false;
      this.portraitDismissed = true;
      void this.releaseFullscreenPortrait();
      this.actions.onSaveChanged();
      this.syncHud();
    });

    this.syncHud();
  }

  private async releaseFullscreenPortrait(): Promise<void> {
    try {
      const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
      if (orient?.unlock) orient.unlock();
    } catch {
      // ignore
    }
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
    window.scrollTo(0, 0);
  }

  private async requestFullscreenLandscape(): Promise<void> {
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
      }
    } catch {
      // ignore if fullscreen denied
    }
    try {
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (orient?.lock) await orient.lock('landscape');
    } catch {
      // ignore if browser blocks orientation lock (e.g. iOS Safari)
    }
    window.scrollTo(0, 1);
  }

  private getDefaultTouchLayout(): {
    attack: { xPct: number; yPct: number; scale: number };
    skill: { xPct: number; yPct: number; scale: number };
    jump: { xPct: number; yPct: number; scale: number };
    interact: { xPct: number; yPct: number; scale: number };
    hotbar: { xPct: number; yPct: number; scale: number };
    opacity: number;
  } {
    const left = this.engine.save.settings.handedness === 'left_attack';
    return {
      attack: { xPct: left ? 10 : 90, yPct: 79, scale: 1 },
      jump: { xPct: left ? 22 : 78, yPct: 82, scale: 1 },
      skill: { xPct: left ? 32 : 68, yPct: 77, scale: 1 },
      interact: { xPct: left ? 14 : 86, yPct: 50, scale: 1 },
      hotbar: { xPct: 45, yPct: 88, scale: 1 },
      opacity: 0.95,
    };
  }

  private applyCustomTouchLayout(): void {
    const cfg = this.engine.save.settings.customTouchLayout;
    const atkWrap = this.hudRoot.querySelector<HTMLElement>('#atk-orb-wrap');
    const skillBtn = this.hudRoot.querySelector<HTMLElement>('#btn-skill');
    const stanceBtn = this.hudRoot.querySelector<HTMLElement>('#btn-priest-stance');
    const jumpBtn = this.hudRoot.querySelector<HTMLElement>('#btn-jump');
    const interactBtn = this.hudRoot.querySelector<HTMLElement>('#btn-interact');
    const hotbarEl = this.hudRoot.querySelector<HTMLElement>('#hud-hotbar');
    const els = [atkWrap, skillBtn, stanceBtn, jumpBtn, interactBtn, hotbarEl];

    const active = Boolean(cfg?.enabled);
    this.hudRoot.classList.toggle('hud-custom-layout', active);

    if (!active) {
      for (const el of els) {
        if (!el) continue;
        el.style.position = '';
        el.style.left = '';
        el.style.top = '';
        el.style.right = '';
        el.style.bottom = '';
        el.style.transform = '';
        el.style.opacity = '';
        el.style.zIndex = '';
      }
      return;
    }

    const def = this.getDefaultTouchLayout();
    const opacity = String(Math.max(0.45, Math.min(1, cfg?.opacity ?? def.opacity)));

    // Auto-fix legacy overlapping stacked layouts (e.g. jump & attack stacked on same right column on short landscape!)
    let atkPos = cfg?.attack ?? def.attack;
    let jumpPos = cfg?.jump ?? def.jump;
    let skillPos = cfg?.skill ?? def.skill;
    let interactPos = cfg?.interact ?? def.interact;
    const isShortLandscape = window.innerWidth > window.innerHeight && window.innerHeight <= 460;
    if (
      isShortLandscape &&
      Math.abs(jumpPos.xPct - atkPos.xPct) < 9 &&
      Math.abs(jumpPos.yPct - atkPos.yPct) < 26
    ) {
      atkPos = def.attack;
      jumpPos = def.jump;
      skillPos = def.skill;
      interactPos = def.interact;
    }

    const place = (
      el: HTMLElement | null,
      p: { xPct: number; yPct: number; scale: number } | undefined,
      fb: { xPct: number; yPct: number; scale: number },
      maxXPct = 94,
      minXPct = 6
    ) => {
      if (!el) return;
      const x = Math.max(minXPct, Math.min(maxXPct, p?.xPct ?? fb.xPct));
      const y = Math.max(10, Math.min(93, p?.yPct ?? fb.yPct));
      const sc = Math.max(0.7, Math.min(1.45, p?.scale ?? fb.scale));
      el.style.position = 'fixed';
      el.style.left = `${x}%`;
      el.style.top = `${y}%`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = `translate(-50%, -50%) scale(${sc})`;
      el.style.opacity = opacity;
      el.style.zIndex = '24';
    };

    place(atkWrap, atkPos, def.attack);
    place(skillBtn, skillPos, def.skill);
    if (stanceBtn) {
      place(stanceBtn, { xPct: Math.max(7, skillPos.xPct - 10), yPct: Math.max(12, skillPos.yPct - 8), scale: skillPos.scale }, def.skill);
    }
    place(jumpBtn, jumpPos, def.jump);
    // Keep interact pill safely inset from right/left edge and single-line max-content so Safari NEVER squishes it vertically!
    place(interactBtn, interactPos, def.interact, 82, 18);
    if (interactBtn) {
      interactBtn.style.width = 'max-content';
      interactBtn.style.whiteSpace = 'nowrap';
    }
    place(hotbarEl, cfg?.hotbar, def.hotbar);
  }

  public syncHud(): void {
    if (!this.hpFillEl) return;
    const e = this.engine;
    const zh = this.isZh();
    const isLandscapeMode = e.save.settings.screenOrientation === 'landscape';
    this.hudRoot.classList.toggle('hud-left-handed', e.save.settings.handedness === 'left_attack');
    document.body.classList.toggle('mode-landscape-locked', isLandscapeMode);
    this.hudRoot.classList.toggle('prefer-landscape', isLandscapeMode && !this.portraitDismissed);
    this.applyCustomTouchLayout();
    const hpPct = Math.max(0, Math.min(100, (e.save.hp / e.stats.maxHp) * 100));
    this.hpFillEl.style.width = `${hpPct}%`;
    if (this.hpTrailEl) this.hpTrailEl.style.width = `${hpPct}%`;
    if (this.hpTextEl) this.hpTextEl.textContent = `${Math.ceil(e.save.hp)} / ${e.stats.maxHp}`;
    if (this.stamFillEl) {
      this.stamFillEl.style.width = `${Math.max(0, Math.min(100, (e.stamina / e.stats.maxStamina) * 100))}%`;
    }
    const cls = HERO_CLASSES[e.save.heroClass] ?? HERO_CLASSES.knight;
    if (this.lvlBadgeEl) this.lvlBadgeEl.textContent = String(e.save.level);
    const liveSprite = getHeroSpriteUrl(e.save.heroClass, e.stats.appearanceTier);
    if (this.portraitImgEl && this.portraitImgEl.getAttribute('src') !== liveSprite) {
      this.portraitImgEl.src = liveSprite;
    }
    const primarySlotImg = this.hotbarEls.primary?.querySelector<HTMLImageElement>('#slot-primary-img');
    const livePrimaryWep = getHeroWeaponIconUrl(cls.primaryWeapon, e.stats.weaponTier);
    if (primarySlotImg && primarySlotImg.getAttribute('src') !== livePrimaryWep) {
      primarySlotImg.src = livePrimaryWep;
    }
    if (this.goldTextEl) this.goldTextEl.textContent = String(e.save.gold);
    const zoneTagEl = this.hudRoot.querySelector('#hud-zone-tag');
    if (zoneTagEl) {
      const wantZone = getSubRegionName(e.zoneDef.id, e.px, e.py, zh ? 'zh' : 'en');
      if (zoneTagEl.textContent !== wantZone) zoneTagEl.textContent = wantZone;
    }

    // Talent points alert (auto-hides during active Boss fights so Portrait Boss HP Bar never collides with it!)
    const bossActiveNow = Boolean(e.boss && !e.boss.defeated);
    const totalPts =
      getTotalAvailableHeroPoints(e.save.level, e.save.heroPointsSpent) +
      getTotalAvailableWeaponPoints(e.save.level, e.save.weaponPointsSpent);
    if (this.talentAlertEl) {
      if (totalPts > 0 && !bossActiveNow) {
        this.talentAlertEl.style.display = 'inline-flex';
        this.talentAlertEl.textContent = zh
          ? `[T] ${totalPts} 點天賦可分配`
          : `[T] ${totalPts} points to spend`;
      } else {
        this.talentAlertEl.style.display = 'none';
      }
    }

    if (this.buffBadgeEl) {
      if (e.counterBuffTimer > 0) {
        this.buffBadgeEl.style.display = 'inline-flex';
        this.buffBadgeEl.style.borderColor = '#00e5ff';
        this.buffBadgeEl.style.color = '#80d8ff';
        this.buffBadgeEl.textContent = zh
          ? `⚡ 反擊暴擊 ${e.counterBuffTimer.toFixed(1)}s`
          : `⚡ COUNTER ${e.counterBuffTimer.toFixed(1)}s`;
      } else if (e.buffTimer > 0) {
        this.buffBadgeEl.style.display = 'inline-flex';
        this.buffBadgeEl.style.borderColor = '#ce93d8';
        this.buffBadgeEl.style.color = '#f3e5f5';
        this.buffBadgeEl.textContent = `💎 0:${Math.ceil(e.buffTimer).toString().padStart(2, '0')}`;
      } else {
        const rage = e.getBerserkerRageBonuses();
        if (rage.tier > 0) {
          this.buffBadgeEl.style.display = 'inline-flex';
          this.buffBadgeEl.style.borderColor = rage.tier === 3 ? '#ff1744' : rage.tier === 2 ? '#ff9100' : '#ffab40';
          this.buffBadgeEl.style.color = rage.tier === 3 ? '#ff8a80' : '#ffe082';
          const defLabel = Number.isInteger(rage.bonusArmor) ? String(rage.bonusArmor) : rage.bonusArmor.toFixed(1);
          const bits = [`🛡️+${defLabel}`];
          if (rage.speedMult > 1.001) bits.push(`👟+${Math.round((rage.speedMult - 1) * 100)}%`);
          if (rage.atkMult > 1.001) bits.push(`⚔️+${Math.round((rage.atkMult - 1) * 100)}%`);
          const prefix = rage.atPeakCap ? '🔥 狂暴極限MAX' : `🩸 狂血${['', 'Ⅰ', 'Ⅱ', 'Ⅲ'][rage.tier]}`;
          this.buffBadgeEl.textContent = `${prefix} ${bits.join(' ')}`;
        } else if (e.isPlayerInCampSafeZone()) {
          this.buffBadgeEl.style.display = 'inline-flex';
          this.buffBadgeEl.style.borderColor = '#69f0ae';
          this.buffBadgeEl.style.color = '#b9f6ca';
          this.buffBadgeEl.textContent = zh ? '⛺ 營地安全區（免傷・出營先可全力輸出）' : '⛺ Camp Safe Zone (10% DMG)';
        } else {
          this.buffBadgeEl.style.display = 'none';
        }
      }
    }

    if (this.onlineBadgeEl) {
      this.onlineBadgeEl.textContent = this.online.connected ? String(this.online.onlineCount) : '–';
      this.onlineBadgeEl.classList.toggle('online', this.online.connected);
    }

    if (this.partyHudEl) {
      const room = this.online.currentRoom;
      if (room && room.members.length > 0) {
        this.partyHudEl.style.display = 'flex';
        const dDef = COOP_DUNGEONS[room.dungeonId];
        this.partyHudEl.innerHTML = `
          <div class="party-head">
            <span>👥 房號 #${room.code}${e.coopMode ? ` · ${zh ? '副本戰' : 'RAID'}` : ''}</span>
            <button class="party-mini-btn" id="btn-party-open">${zh ? '大廳' : 'Room'}</button>
          </div>
          ${room.members
            .map((m) => {
              const pct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
              const spr = getHeroSpriteUrl(m.heroClass, m.appearanceTier);
              return `
                <div class="party-row ${m.downed ? 'downed' : ''}">
                  <img class="party-ava" src="${spr}" alt="" />
                  <div class="party-info">
                    <div class="party-nm">${m.name} <span class="party-dps">${m.downed ? '💀倒地' : m.damageDealt > 0 ? `${m.damageDealt}傷` : `Lv.${m.level}`}</span></div>
                    <div class="party-hp-bar"><div class="party-hp-fill" style="width:${pct}%"></div></div>
                  </div>
                </div>
              `;
            })
            .join('')}
          ${
            e.coopMode
              ? `<button class="party-exit-btn" id="btn-party-exit">${zh ? `退出 ${dDef.nameZh.slice(0, 8)}` : 'Leave Raid'}</button>`
              : ''
          }
        `;
        this.partyHudEl.querySelector('#btn-party-open')?.addEventListener('click', () => this.openModal('coop'));
        this.partyHudEl.querySelector('#btn-party-exit')?.addEventListener('click', () => this.actions.onExitCoopDungeon());
      } else {
        this.partyHudEl.style.display = 'none';
      }
    }

    // Boss HUD (supports 2-Phase Early Bosses & 3-Phase / 3-Life Stage 6+ Bosses!)
    if (this.bossHudEl && this.bossNameEl && this.bossHpFillEl && this.bossSubEl) {
      if (e.boss && !e.boss.defeated) {
        this.bossHudEl.style.display = 'flex';
        const maxPh = e.boss.maxPhases ?? (e.boss.level >= 17 ? 3 : 2);
        const ph = e.boss.phase;
        const pips =
          maxPh === 3
            ? ph === 1
              ? '♦ ♦ ♦'
              : ph === 2
                ? '🔥 ♦ ♦ ◇'
                : '💀🔥 ♦ ◇ ◇'
            : ph === 1
              ? '♦ ♦'
              : '🔥 ♦ ◇';
        const modeLabelsZh: Partial<Record<string, [string, string, string]>> = {
          necro_knight: ['模式 1/3：⚔️ 幽冥劍聖', '模式 2/3：💀 亡靈領主（招兵＋棺陣）', '模式 3/3：🌑 噬魂死神（引力審判）'],
          moon_fox: ['模式 1/3：🌸 魅影妖姬', '模式 2/3：🌙 幻月分身舞', '模式 3/3：🌺 紅月九尾結界'],
          sea_serpent: ['模式 1/3：🌊 巡游海蛇', '模式 2/3：🫧 泡泡牢籠潮汐', '模式 3/3：🌀 深淵大漩渦'],
          beetle_king: ['模式 1/3：🛡️ 鐵甲衝鋒將軍', '模式 2/3：☄️ 碎星重力魔像', '模式 3/3：💥 大地崩裂霸主'],
          crypt_warden: ['模式 1/3：⛓️ 冥府鎖鏈守衛', '模式 2/3：🪽 躍空黑刃劍聖', '模式 3/3：💀 命定之死領域'],
          sun_pharaoh: ['模式 1/3：🪲 聖甲祭司', '模式 2/3：☀️ 日晷雷射審判', '模式 3/3：👑 永恆太陽神（雙極雷射）'],
          cerberus: ['模式 1/3：🔥 煉獄炎首主導', '模式 2/3：⚡ 蒼雷冥魂協奏', '模式 3/3：👑 三首合鳴・永恆魂冠'],
          blood_lord: ['模式 1/3：🔱 血戟近戰貴族', '模式 2/3：🩸 鮮血咒印 NIHIL', '模式 3/3：🦇 鮮血王朝真祖'],
          dragon_king: ['模式 1/3：🔥⚡ 炎雷雙首接駁', '模式 2/3：⚡ 審判雷電矛陣', '模式 3/3：👑 滅世六翼龍神'],
          mimic_boss: ['模式 1/2：🪞 銀汞倒影・同職業鏡像', '模式 2/2：✨ 仿身覺醒・極限戰技', '模式 2/2：✨ 仿身覺醒・極限戰技'],
        };
        const customModes = modeLabelsZh[e.boss.id];
        const phaseTag =
          customModes && zh
            ? customModes[Math.min(2, Math.max(0, ph - 1))]
            : ph === 1
              ? zh
                ? `第 1/${maxPh} 形態`
                : `Phase 1/${maxPh}`
              : ph === 2
                ? zh
                  ? `狂暴第 2/${maxPh} 形態`
                  : `PHASE 2/${maxPh}`
                : zh
                  ? `終極覺醒第 3/3 形態`
                  : `FINAL PHASE 3/3`;
        const bossGrade = getBossGrade(e.boss.id);
        const bossGradeMeta = GRADE_META[bossGrade];
        const bossGradeTag = zh ? `[${bossGradeMeta.labelZh}]` : `[${bossGrade}-Rank]`;
        this.bossNameEl.textContent = `${bossGradeTag} ${pips}  ${zh ? e.boss.nameZh : e.boss.name}  ·  ${phaseTag}`;
        this.bossNameEl.style.color = bossGradeMeta.color;
        const pct = Math.max(0, Math.min(100, (e.boss.hp / e.boss.maxHp) * 100));
        this.bossHpFillEl.style.width = `${pct}%`;
        if (this.bossHpTrailEl) this.bossHpTrailEl.style.width = `${pct}%`;
        this.bossHpFillEl.classList.toggle('shielded', e.boss.shieldCount > 0 && e.boss.id === 'tree_king');
        this.bossHpFillEl.classList.toggle('enraged', Boolean(e.boss.enraged));
        const poiseFill = this.hudRoot.querySelector<HTMLElement>('#hud-boss-poise-fill');
        if (poiseFill) {
          const maxP = e.boss.maxPoise || 260 + e.boss.level * 8;
          const pPct = e.boss.stunTimer && e.boss.stunTimer > 0 ? 100 : Math.min(100, ((e.boss.poise ?? 0) / maxP) * 100);
          poiseFill.style.width = `${pPct}%`;
          poiseFill.classList.toggle('broken', Boolean(e.boss.stunTimer && e.boss.stunTimer > 0));
        }
        this.bossSubEl.textContent = `${Math.ceil(e.boss.hp)} / ${e.boss.maxHp}`;
      } else {
        this.bossHudEl.style.display = 'none';
      }
    }

    // Top-Center Slim Objective Strip (auto-hides during Boss fights so Boss HP bar has full top-center stage!)
    const topObjEl = this.hudRoot.querySelector<HTMLElement>('#hud-top-objective');
    const bossActive = Boolean(e.boss && !e.boss.defeated);
    if (topObjEl) {
      topObjEl.style.display = bossActive ? 'none' : 'flex';
    }
    if (!bossActive) {
      const q = getCompassObjective(
        e.zoneDef.id,
        e.px,
        e.py,
        e.save.defeatedBosses,
        zh ? 'zh' : 'en',
        e.activeWorldEvent?.state === 'active' ? e.activeWorldEvent : null,
        e.save,
        e.enemies
      );
      if (this.questTitleEl) this.questTitleEl.textContent = q.title;
      if (this.questSubEl) this.questSubEl.textContent = q.subtitle;
      const sideSubEl = this.hudRoot.querySelector<HTMLElement>('#hud-side-sub');
      if (sideSubEl) {
        const sideGuide = getSideQuestGuidanceTarget(e.zoneDef.id, e.px, e.py, e.save);
        if (sideGuide) {
          const steps = Math.max(1, Math.round(Math.hypot(sideGuide.x - e.px, sideGuide.y - e.py) / 14));
          sideSubEl.style.display = 'block';
          sideSubEl.textContent = zh
            ? `◈ ${sideGuide.stepZh} · ${steps}步`
            : `◈ ${sideGuide.step} · ${steps}m`;
        } else {
          sideSubEl.style.display = 'none';
        }
      }
    }

    // Hotbar active states & counts
    if (this.hotbarEls.primary) {
      this.hotbarEls.primary.classList.toggle('active', e.save.activeWeapon === cls.primaryWeapon);
    }
    if (this.hotbarEls.egg_bazooka) {
      this.hotbarEls.egg_bazooka.style.display = e.save.unlockedEggBazooka ? 'flex' : 'none';
      this.hotbarEls.egg_bazooka.classList.toggle('active', e.save.activeWeapon === 'egg_bazooka');
      this.hotbarEls.egg_bazooka.classList.toggle('locked', !e.save.unlockedEggBazooka);
    }
    if (this.hotbarEls.potion) this.hotbarEls.potion.textContent = String(e.save.potions);
    if (this.hotbarEls.leg) this.hotbarEls.leg.textContent = String(e.save.chickenLegs);
    const attackingNow = e.isAttackingNow();
    if (this.hotbarEls.potionBtn) {
      const blocked = attackingNow || e.potionCooldown > 0 || e.save.potions <= 0;
      this.hotbarEls.potionBtn.style.opacity = blocked ? '0.45' : '1';
    }
    if (this.hotbarEls.legBtn) {
      const blocked = attackingNow || e.save.chickenLegs <= 0;
      this.hotbarEls.legBtn.style.opacity = blocked ? '0.45' : '1';
    }
    if (this.hotbarEls.ashBtn) {
      ensureEldenExpansion(e.save);
      const activeAsh = e.save.equippedAsh ?? (e.save.editorFreeRoam ? 'ash_wolves' : null);
      const ashDef = activeAsh ? SPIRIT_ASHES[activeAsh] : null;
      if (this.hotbarEls.ashIco) this.hotbarEls.ashIco.textContent = ashDef ? ashDef.icon : '🔔';
      if (this.hotbarEls.ashCnt) this.hotbarEls.ashCnt.textContent = !ashDef || e.ashUsedInZone ? '0' : '1';
      this.hotbarEls.ashBtn.style.opacity = !ashDef || e.ashUsedInZone ? '0.42' : '1';
    }
    if (this.hotbarEls.physickBtn) {
      if (this.hotbarEls.physickCnt) this.hotbarEls.physickCnt.textContent = e.physickReady ? '1' : '0';
      this.hotbarEls.physickBtn.style.opacity = !e.physickReady || attackingNow ? '0.42' : '1';
    }

    // Interact button
    if (this.interactBtnEl) {
      const lbl = e.getNearbyInteractLabel();
      if (lbl) {
        this.interactBtnEl.style.display = 'inline-block';
        this.interactBtnEl.textContent = lbl;
      } else {
        this.interactBtnEl.style.display = 'none';
      }
    }

    // Mobile action orbs visibility & charge glow
    if (this.mobileActionsEl) {
      const orbs = this.mobileActionsEl.querySelector<HTMLElement>('.action-orbs');
      if (orbs) {
        orbs.style.display = e.save.settings.controlMode === 'hybrid_dual' ? 'flex' : 'none';
      }
    }
    if (this.atkOrbEl) {
      this.atkOrbEl.classList.toggle('charging', e.isCharging || e.autoAttackHeld);
    }
    if (this.atkOrbIconEl) {
      const want = getHeroWeaponIconUrl(e.save.activeWeapon, e.stats.weaponTier);
      if (this.atkOrbIconEl.getAttribute('src') !== want) {
        this.atkOrbIconEl.src = want;
      }
    }
    const stanceBtn = this.hudRoot.querySelector<HTMLElement>('#btn-priest-stance');
    if (stanceBtn) {
      const isPriest = e.save.heroClass === 'priest';
      stanceBtn.style.display = isPriest ? 'flex' : 'none';
      if (isPriest) {
        const isHeal = e.priestStance === 'heal';
        stanceBtn.style.borderColor = isHeal ? '#69f0ae' : '#ffd54f';
        const sIco = stanceBtn.querySelector('#orb-stance-ico');
        const sLbl = stanceBtn.querySelector('#orb-stance-lbl');
        if (sIco) sIco.textContent = isHeal ? '🔄' : '🔄';
        if (sLbl) sLbl.textContent = isHeal ? (zh ? '切傷害' : 'SMITE') : (zh ? '切補血' : 'HEAL');
      }
    }
    if (this.skillOrbEl) {
      const hasSkill = e.hasUnlockedSkill();
      const onCd = hasSkill && e.skillCooldown > 0.05;
      this.skillOrbEl.classList.toggle('on-cooldown', onCd);
      if (!e.save.settings.customTouchLayout?.enabled) {
        this.skillOrbEl.style.opacity = !hasSkill ? '0.48' : onCd ? '0.68' : '1';
      }
      const ico = this.skillOrbEl.querySelector('#orb-skill-ico');
      const lbl = this.skillOrbEl.querySelector('#orb-skill-lbl');
      const isPriest = e.save.heroClass === 'priest';
      const wantIco = !hasSkill
        ? '🔒'
        : onCd
          ? '⏳'
          : isPriest
            ? e.priestStance === 'heal'
              ? '🕊️'
              : '⚡'
            : '⚡';
      const wantLbl = onCd
        ? `${e.skillCooldown.toFixed(1)}s`
        : isPriest
          ? e.priestStance === 'heal'
            ? zh
              ? '聖療'
              : 'HEAL'
            : zh
              ? '審判'
              : 'SMITE'
          : zh
            ? '戰技'
            : 'SKILL';
      if (ico && ico.textContent !== wantIco) ico.textContent = wantIco;
      if (lbl && lbl.textContent !== wantLbl) lbl.textContent = wantLbl;
    }
    if (this.atkChargeArcEl) {
      const dashOffset = e.autoAttackHeld ? 0 : Math.round(283 * (1 - e.chargeRatio));
      this.atkChargeArcEl.style.strokeDashoffset = String(dashOffset);
      const lbl = this.atkOrbEl?.querySelector('#orb-atk-lbl');
      if (lbl) {
        const wantLbl = zh ? '普攻' : 'ATK';
        if (lbl.textContent !== wantLbl) lbl.textContent = wantLbl;
      }
    }
  }

  public showLootToast(item: GearItem): void {
    this.lootToastItem = item;
    const anchor = this.hudRoot.querySelector('#toast-anchor');
    if (!anchor) return;
    const zh = this.isZh();
    anchor.innerHTML = `
      <div class="loot-toast" data-ui="true">
        <div style="font-size:11px;color:#b0bec5">${zh ? '獲得新裝備！（點擊開啟裝備欄）' : 'New Gear Looted! (Tap to equip)'}</div>
        <div class="rarity-${item.rarity}" style="font-weight:900;font-size:14px">${zh ? item.nameZh : item.name}</div>
      </div>
    `;
    anchor.querySelector('.loot-toast')?.addEventListener('click', () => this.openModal('inventory'));
    if (this.lootToastTimer) clearTimeout(this.lootToastTimer);
    this.lootToastTimer = setTimeout(() => {
      if (anchor) anchor.innerHTML = '';
      this.lootToastItem = null;
    }, 4500);
  }

  public showBanner(title: string, subtitle: string, durationMs = 2200, compact = false): void {
    const anchor = this.hudRoot.querySelector('#banner-anchor');
    if (!anchor) return;
    this.bannerHtml = `
      <div class="banner-overlay ${compact ? 'compact' : ''}">
        <div class="banner-card ${compact ? 'compact' : ''}">
          <div class="banner-title">${title}</div>
          <div class="banner-sub">${subtitle}</div>
        </div>
      </div>
    `;
    anchor.innerHTML = this.bannerHtml;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      if (anchor) anchor.innerHTML = '';
      this.bannerHtml = null;
    }, durationMs);
  }

  public toggleModal(type: Exclude<ModalType, null>): void {
    if (this.activeModal === type) this.closeModal();
    else this.openModal(type);
  }

  public playStoryDialogue(scriptId: string, followUpModal: Exclude<ModalType, null | 'dialogue'> | null = null): void {
    if (!STORY_DIALOGUES[scriptId]) return;
    this.activeDialogueId = scriptId;
    this.dialogueLineIdx = 0;
    this.dialogueChoiceReply = null;
    this.afterDialogueModal = followUpModal;
    this.activeModal = 'dialogue';
    this.largeMapCanvas = null;
    this.renderDialogueBox();
  }

  public closeModal(): void {
    const nextModal = this.activeModal === 'dialogue' ? this.afterDialogueModal : null;
    this.activeModal = null;
    this.activeDialogueId = null;
    this.dialogueChoiceReply = null;
    this.afterDialogueModal = null;
    this.largeMapCanvas = null;
    this.modalRoot.innerHTML = '';
    if (nextModal) {
      this.openModal(nextModal);
    }
  }

  public openModal(type: Exclude<ModalType, null>): void {
    if (this.activeModal === 'dialogue' && type !== 'dialogue') {
      // Queue NPC modal cleanly right after the interactive RPG dialogue finishes!
      if (type !== 'vane') this.afterDialogueModal = type;
      return;
    }
    this.activeModal = type;
    this.largeMapCanvas = null;
    if (type === 'dialogue') this.renderDialogueBox();
    else if (type === 'class_select') this.renderClassSelectModal();
    else if (type === 'map') this.renderLargeMapModal();
    else if (type === 'story') this.renderStoryModal();
    else if (type === 'ending') this.renderEndingModal();
    else if (type === 'king') this.renderKingModal();
    else if (type === 'princess') this.renderPrincessModal();
    else if (type === 'vane') this.renderSideNpcModal('vane');
    else if (type === 'luna') this.renderSideNpcModal('luna');
    else if (type === 'bal') this.renderSideNpcModal('bal');
    else if (type === 'coop') this.renderCoopModal();
    else if (type === 'talents') this.renderTalentModal();
    else if (type === 'inventory') this.renderInventoryModal();
    else if (type === 'forge') this.renderForgeModal();
    else if (type === 'bramble') this.renderBrambleModal();
    else if (type === 'bounty') this.renderBountyModal();
    else if (type === 'grace') this.renderGraceModal();
    else if (type === 'desert_tent') this.renderDesertTentModal();
    else if (type === 'saintess') this.renderSaintessModal();
    else if (type === 'blood_cult') this.renderBloodCultModal();
    else if (type === 'settings') this.renderSettingsModal();
    else if (type === 'layout_editor') this.renderLayoutEditorModal();
    else if (type === 'controls') this.renderControlsModal();
    else if (type === 'teleport') this.renderTeleportModal();
    else if (type === 'inspector') {
      if (!this.engine.save.editorUnlocked) {
        this.closeModal();
        return;
      }
      this.renderInspectorModal();
    }
    else if (type === 'account') this.renderAccountModal();
    else if (type === 'auction') {
      this.auction.syncSellerId(this.account.profile?.friendId);
      this.renderAuctionModal();
      void this.auction.refresh().then(() => {
        if (this.activeModal === 'auction') this.renderAuctionModal();
      });
    }
  }

  /** Crystal-clear, large-font bottom-anchored RPG Character Portrait Dialogue Box with interactive player choices! */
  private renderDialogueBox(): void {
    const script = this.activeDialogueId ? STORY_DIALOGUES[this.activeDialogueId] : null;
    if (!script) {
      this.closeModal();
      return;
    }
    const zh = this.isZh();
    const line = script.lines[this.dialogueLineIdx];
    if (!line) {
      this.closeModal();
      return;
    }
    const isLast = this.dialogueLineIdx >= script.lines.length - 1;
    const showingChoices = Boolean(line.choices && line.choices.length > 0 && !this.dialogueChoiceReply);
    const bodyText = this.dialogueChoiceReply ?? (zh ? line.textZh : line.textEn);

    this.modalRoot.innerHTML = `
      <div class="rpg-dlg-backdrop" data-ui="true">
        <div class="rpg-dlg-card" style="border-color:${line.color}">
          <div class="rpg-dlg-head">
            <div class="rpg-dlg-ava" style="border-color:${line.color}">${line.avatar}</div>
            <div class="rpg-dlg-speaker">
              <div class="rpg-dlg-name" style="color:${line.color}">${zh ? line.speakerZh : line.speakerEn}</div>
              <div class="rpg-dlg-role">${line.roleZh} · ${this.dialogueLineIdx + 1} / ${script.lines.length}</div>
            </div>
            <button class="btn-close" id="dlg-skip" title="${zh ? '跳過' : 'Skip'}">✕</button>
          </div>
          <div class="rpg-dlg-body">${bodyText}</div>
          ${
            showingChoices
              ? `<div class="rpg-dlg-choices">
                  ${line.choices!
                    .map(
                      (c, i) =>
                        `<button class="rpg-dlg-choice-btn" data-dlg-choice="${i}">💬 ${zh ? c.labelZh : c.labelEn}</button>`
                    )
                    .join('')}
                </div>`
              : `<div class="rpg-dlg-foot">
                  <button class="btn-continue" id="dlg-next" style="padding:9px 22px;font-size:15px">
                    ${isLast ? (zh ? '出發執行！ ▸' : 'Onward! ▸') : (zh ? '下一句 ▸' : 'Next ▸')}
                  </button>
                </div>`
          }
        </div>
      </div>
    `;

    this.modalRoot.querySelector('.rpg-dlg-backdrop')?.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) {
        if (showingChoices) return;
        if (isLast) this.closeModal();
        else {
          this.dialogueLineIdx += 1;
          this.dialogueChoiceReply = null;
          this.renderDialogueBox();
        }
      }
    });
    this.modalRoot.querySelector('#dlg-skip')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#dlg-next')?.addEventListener('click', () => {
      if (isLast) {
        this.closeModal();
      } else {
        this.dialogueLineIdx += 1;
        this.dialogueChoiceReply = null;
        this.renderDialogueBox();
      }
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-dlg-choice]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.dlgChoice);
        const choice = line.choices?.[idx];
        if (!choice) return;
        this.dialogueChoiceReply = zh ? choice.replyZh : choice.replyEn;
        this.renderDialogueBox();
      });
    });
  }

  private renderClassSelectModal(): void {
    const zh = this.isZh();
    const bars = (n: number) => '█'.repeat(n) + '░'.repeat(5 - n);

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:860px">
          <div class="modal-header">
            <div class="modal-title">${zh ? '選擇你的英雄職業（Lv.1 樸素開局・擊敗 4 大 Boss 獲技能與裝備）' : 'Choose Your Hero Class (Defeat 4 Bosses for Skills & Gear)'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div class="class-grid">
              ${HERO_CLASS_LIST.map(
                (c) => `
                <div class="class-card" data-pick-class="${c.id}">
                  <div class="class-art-row">
                    <div class="class-stage">
                      <img class="class-hero-img" src="${c.starterSpriteUrl}" alt="${c.name} Lv.1" />
                      <span class="class-stage-tag">${zh ? 'Lv.1 樸素' : 'Lv.1 Basic'}</span>
                    </div>
                    <span class="class-evo-arrow">➜</span>
                    <div class="class-stage evolved">
                      <img class="class-hero-evo" src="${c.spriteUrl}" alt="${c.name} Evolved" />
                      <span class="class-stage-tag gold">${zh ? '4/4 滿套終極外觀' : '4/4 Full Set'}</span>
                    </div>
                  </div>
                  <div class="class-wep-strip">
                    <img class="class-wep-img" src="${c.starterWeaponIconUrl}" alt="${c.primaryWeapon} T1" />
                    <span class="class-evo-arrow small">➜</span>
                    <img class="class-wep-img" src="${c.weaponIconUrl}" alt="${c.primaryWeapon} T2" />
                  </div>
                  <div class="class-name">${zh ? c.nameZh : c.name}</div>
                  <div class="class-sub">${zh ? c.titleZh : c.title}</div>
                  <div class="class-stats">
                    <span>${zh ? '血量' : 'HP'} ${bars(c.ratings.hp)}</span>
                    <span>${zh ? '攻擊' : 'ATK'} ${bars(c.ratings.atk)}</span>
                    <span>${zh ? '攻速' : 'ASPD'} ${bars(c.ratings.aspd)}</span>
                    <span>${zh ? '移速' : 'SPD'} ${bars(c.ratings.spd)}</span>
                    <span>${zh ? '防禦' : 'DEF'} ${bars(c.ratings.def)}</span>
                    <span>${zh ? '暴擊' : 'CRIT'} ${bars(c.ratings.crit)}</span>
                  </div>
                  <div class="class-skill">${zh ? c.skillNameZh : c.skillName}</div>
                  <div class="class-desc">${zh ? c.descZh : c.desc}</div>
                  <button class="btn-continue" style="margin-top:auto;padding:8px;font-size:13px" data-start-class="${c.id}">
                    ${zh ? `以【${c.nameZh}】出發 (Lv.1)` : `Start as ${c.name} (Lv.1)`}
                  </button>
                </div>
              `
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-start-class]').forEach((b) => {
      b.addEventListener('click', () => {
        const cid = b.dataset.startClass as HeroClassId;
        this.closeModal();
        this.actions.onNewGameClass(cid);
      });
    });
  }

  private renderStoryModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const curStage = getCurrentStoryStage(e.save);
    const doneCh = getCompletedMainChaptersCount(e.save);
    const unlockedCrests = getUnlockedCrests(e.save);
    const activeCrestDef = e.save.activeCrest ? SOVEREIGN_CRESTS[e.save.activeCrest] : null;
    const chapters: Array<{ ch: 1 | 2 | 3 | 4; nameZh: string; nameEn: string }> = [
      { ch: 1, nameZh: '第一章 · 灰木原野《接羽君王・巨雞王》', nameEn: 'Chapter 1 · Ashwood: Grafted Rooster Lord' },
      { ch: 2, nameZh: '第二章 · 落櫻古林《滿櫻古神・古樹王》（集 2 聖紋解鎖組隊副本！）', nameEn: 'Chapter 2 · Blossom: Moonlit Elder Tree (2 Crests Unlock Co-op!)' },
      { ch: 3, nameZh: '第三章 · 荒沙遺跡《碎地將軍・巨角甲蟲王》', nameEn: 'Chapter 3 · Sunscar: General Goliathorn' },
      { ch: 4, nameZh: '第四章 · 焦土煉獄《魂冠三首神獸・三頭地獄犬》', nameEn: 'Chapter 4 · Caldera: Cerberus, Beast of the Soulcrown' },
    ];

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:700px">
          <div class="modal-header">
            <div class="modal-title">📖 ${zh ? `永恆魂冠主線與王權聖紋（已奪 ${unlockedCrests.length}/4 枚聖紋）` : `Eternal Soulcrown Story & Crests (${unlockedCrests.length}/4)`}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div class="gear-card" style="border-color:#ffd54f;background:rgba(38,26,52,0.72)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <div style="font-weight:900;color:#ffd54f;font-size:14px">👑 ${zh ? '王權聖紋祝福（同時啟用 1 枚生效）' : 'Sovereign Crests (Equip 1 Active Blessing)'}</div>
                <span style="font-size:11.5px;color:#80d8ff">${activeCrestDef ? `${zh ? '目前啟用' : 'Active'}: ${activeCrestDef.icon} ${zh ? activeCrestDef.nameZh : activeCrestDef.name}` : zh ? '尚未啟用聖紋' : 'None active'}</span>
              </div>
              <div class="gear-grid" style="margin-top:6px">
                ${SOVEREIGN_CREST_LIST.map((c) => {
                  const owned = e.save.defeatedBosses.includes(c.bossId);
                  const active = e.save.activeCrest === c.id;
                  return `
                    <div class="gear-card" style="border-color:${active ? c.color : owned ? '#7b6b96' : '#3a3248'};opacity:${owned ? '1' : '0.58'}">
                      <div style="font-weight:900;color:${c.color};font-size:13.5px">${c.icon} ${zh ? c.nameZh : c.name}</div>
                      <div style="font-size:11px;color:#b0bec5">${zh ? `原持有者：${c.holderZh}` : `Holder: ${c.holderEn}`}</div>
                      <div style="font-size:11.5px;color:#ffe082;margin-top:2px">${zh ? c.summaryZh : c.summary}</div>
                      <button class="${active ? 'btn-continue' : 'btn-soul'}" style="margin-top:6px;padding:5px 8px;font-size:11.5px" data-equip-crest="${c.id}" ${owned ? '' : 'disabled style="opacity:0.45"'}>
                        ${!owned ? (zh ? '🔒 討伐該半神獲得' : '🔒 Slay Demigod') : active ? (zh ? '✅ 已啟用祝福' : '✅ Active') : (zh ? '✨ 啟用此聖紋' : '✨ Equip Crest')}
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="gear-card" style="border-color:#ff7043;background:rgba(46,20,16,0.74)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <div style="font-weight:900;color:#ffab40;font-size:14px">🐉 ${zh ? `滅龍之夜・世間六龍＋龍族末王圖鑑（已討伐 ${(e.save.slainDragons ?? []).length}/${WORLD_SIX_DRAGONS.length}）` : `6 Surviving Dragons + Dragon King (${(e.save.slainDragons ?? []).length}/${WORLD_SIX_DRAGONS.length})`}</div>
                <span style="font-size:11px;color:#80d8ff">${zh ? '隱藏入口：地圖 ② 西北秘境（擊敗鮮血君王後顯形）' : 'Secret Seal: Map 2 NW Hollow (Revealed after Blood Lord)'}</span>
              </div>
              <div style="font-size:11.5px;color:#f5e9c8;margin-top:4px;line-height:1.45">
                ${zh ? '傳說國王阿爾德里克屠龍後，全大陸只剩 6 條野外巨龍（隨機分佈於地圖 ②、③、④ 作地圖最強菁英，各 2 條）同埋 1 條【三頭六翼接肢古龍末王】藏身於第二地圖古樹王最隱蔽嘅西北無名秘境！打贏第五關鮮血君王後折返先會顯形真名！' : 'After King Aldric purged the Dragon Clan, only 6 wild apex dragons (2 each across Maps 2-4) and 1 Three-Headed Dragon King survive. Defeat Blood Lord to unveil the nameless secret seal in Map 2!'}
              </div>
              <div class="gear-grid" style="margin-top:6px">
                ${WORLD_SIX_DRAGONS.map((d) => {
                  const slain = Boolean(e.save.slainDragons?.includes(d.id));
                  const col = d.element === 'thunder' ? '#40c4ff' : d.element === 'dual' ? '#ffd54f' : '#ff7043';
                  return `
                    <div class="gear-card" style="border-color:${slain ? '#69f0ae' : col};opacity:${slain ? '0.78' : '1'}">
                      <div style="font-weight:900;color:${slain ? '#69f0ae' : col};font-size:12.5px">${slain ? '✅ ' : ''}${zh ? d.nameZh : d.name} · Lv.${d.level}</div>
                      <div style="font-size:11px;color:#cfd8dc">${zh ? d.zoneZh : d.zone}</div>
                      <div style="font-size:10.5px;color:#ffe082;margin-top:2px">${zh ? d.roleZh : d.element}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            ${(() => {
              // Exact 11-Stage Main Story Chronicle (Dragon King moved to Co-op Raid; Necromancer Knight moved to Saintess Finale; Nine-Tail Fox moved to #8!)
              const saga: Array<{
                no: number;
                id: string;
                icon: string;
                name: string;
                faction: string;
                fCol: string;
                plot: string;
              }> = [
                { no: 1, id: 'chicken_king', icon: '🐓', name: '巨雞王', faction: '👑 皇室加冕試煉 · C級', fCol: '#69f0ae', plot: '國王加冕後首戰，奪回邊境糧倉。' },
                { no: 2, id: 'tree_king', icon: '🌳', name: '古樹王', faction: '🩸 血教腐化 · C級', fCol: '#69f0ae', plot: '第 2 關！暗血侵蝕落櫻聖樹，封鎖拍賣園林。' },
                { no: 3, id: 'frost_knight', icon: '❄️', name: '霜刃騎士', faction: '👑 叛逃禁衛 · C級', fCol: '#69f0ae', plot: '叛投血教嘅前皇家禁衛長（C級）。' },
                { no: 4, id: 'storm_griffin', icon: '🦅', name: '雷羽獅鷲王', faction: '👑 皇室空軍 · B級', fCol: '#40c4ff', plot: '移至第 4 關！遭血教黑咒狂化嘅王室坐騎。' },
                { no: 5, id: 'sea_serpent', icon: '🐍', name: '海龍王', faction: '🩸 水路鎖鑰 · B級', fCol: '#40c4ff', plot: '守護水之神殿獻祭法器嘅海神巨獸。' },
                { no: 6, id: 'beetle_king', icon: '🪲', name: '巨角甲蟲王', faction: '🩸 荒沙聖獸 · B級', fCol: '#40c4ff', plot: '替血教看守荒沙黃金聖印。' },
                { no: 7, id: 'crypt_warden', icon: '⚔️', name: '黑刃守墓王', faction: '🗡️ 黑刀刺客首領 · A級', fCol: '#e040fb', plot: '盜走教堂命定之死聖刃嘅刺客之主！' },
                { no: 8, id: 'moon_fox', icon: '🦊', name: '九尾幻月狐', faction: '🦊 S級第6強 · 紅月幻術', fCol: '#ffd54f', plot: '第 8 關正式升格 S 級！黑刀刺客最強幻霧盟友。' },
                { no: 9, id: 'sun_pharaoh', icon: '☀️', name: '烈日法老王', faction: '☀️ S級第7強 · 古王朝盟主', fCol: '#ffd54f', plot: '第 9 關升格 S 級！以太陽日晷為血祭壇輸送永恆魂力。' },
                { no: 10, id: 'cerberus', icon: '🐕', name: '煉獄三頭犬', faction: '🐕 S級第5強 · 魂冠魔獸', fCol: '#ffd54f', plot: '第 10 關升格 S 級！焦土神殿守門魔獸，突破直搗血教本壇！' },
                { no: 11, id: 'blood_lord', icon: '🩸', name: '鮮血君王・莫格爾', faction: '🩸 S級第2強 · 主線最終Boss', fCol: '#ff5252', plot: '綁架【👸 雪莉公主】獻祭！全服僅次於古龍皇嘅 S 級霸主！' },
              ];
              const slainCount = saga.filter((s) => e.save.defeatedBosses.includes(s.id as never)).length;
              return `
                <div class="gear-card" style="border-color:#ff5252;background:rgba(36,12,24,0.86)">
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
                    <div style="font-weight:900;color:#ffd54f;font-size:13.5px">📜 11 關主線編年史（古龍皇歸多人團本 · 死靈騎士歸聖女線終章！）</div>
                    <span class="stat-pill">${slainCount}/11</span>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;margin-top:6px">
                    ${saga
                      .map((item) => {
                        const done = e.save.defeatedBosses.includes(item.id as never);
                        return `
                          <div style="padding:7px 9px;border-radius:8px;border:1px solid ${done ? '#69f0ae' : item.fCol};background:rgba(14,10,24,0.78)">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                              <span style="font-weight:900;font-size:12px;color:${done ? '#69f0ae' : '#fff'}">${done ? '✅' : `#${item.no}`} ${item.icon} ${item.name}</span>
                              <span style="font-size:9.5px;font-weight:800;color:${item.fCol};background:rgba(0,0,0,0.45);padding:1px 5px;border-radius:4px">${item.faction}</span>
                            </div>
                            <div style="font-size:10.5px;color:#cfd8dc;margin-top:3px;line-height:1.35">${item.plot}</div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                </div>
              `;
            })()}

            ${
              e.save.endingChosen
                ? `
                  <div class="gear-card" style="border-color:${e.save.endingChosen === 'age_of_stars' ? '#40c4ff' : '#ffd54f'};flex-direction:row;justify-content:space-between;align-items:center">
                    <div style="font-weight:900;color:${e.save.endingChosen === 'age_of_stars' ? '#80d8ff' : '#ffd54f'}">
                      ${e.save.endingChosen === 'age_of_stars' ? '🌌 達成結局：群星時代・破曉之主' : '👑 達成結局：律法時代・靈魂之王'}
                    </div>
                    <button class="btn-soul" id="btn-review-ending" style="padding:5px 10px;font-size:12px">${zh ? '重選結局' : 'Change Ending'}</button>
                  </div>
                `
                : ''
            }

            ${
              curStage
                ? `
                  <div class="gear-card" style="border-color:#ffd54f;background:rgba(46,34,18,0.72)">
                    <div style="font-size:11px;color:#80d8ff;font-weight:800">${zh ? '▶ 賜福指引・當前主線階段' : '▶ GUIDANCE OF GRACE · ACTIVE STAGE'}</div>
                    <div style="font-size:16px;font-weight:900;color:#ffd54f;margin-top:2px">${zh ? curStage.titleZh : curStage.title}</div>
                    <div style="font-size:13px;color:#f5e9c8;line-height:1.55;margin-top:4px">${zh ? curStage.storyTextZh : curStage.storyText}</div>
                    <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px">
                      ${curStage.objectives
                        .map((o) => {
                          const cur = getObjectiveProgress(e.save, o);
                          const done = cur >= o.required;
                          const mapName = zh ? ZONES[o.zone].nameZh : ZONES[o.zone].name;
                          return `<div style="font-size:12.5px;color:${done ? '#69f0ae' : '#ffe082'}">${done ? '✅' : '⬜'} ${zh ? o.labelZh : o.label} (${cur}/${o.required}) · <span style="color:#80d8ff">[${mapName}]</span></div>`;
                        })
                        .join('')}
                    </div>
                  </div>
                `
                : `<div class="gear-card" style="border-color:#69f0ae"><div style="font-weight:900;color:#69f0ae">👑 ${zh ? `四章主線全數通關（${doneCh}/4 章）！` : `All ${doneCh}/4 Story Chapters Complete!`}</div></div>`
            }

            <div class="gear-card" style="border-color:#b388ff;background:rgba(30,20,48,0.72)">
              <div style="font-weight:900;color:#d1c4e9;font-size:14px">📜 ${zh ? '已接取的旅途委託（點擊可切換青紫色箭嘴指引）' : 'Accepted Side Quests (Tap to Toggle Guidance Arrow)'}</div>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
                ${(() => {
                  const sp = e.save.storyProgress;
                  const tracked = sp?.trackedSideQuestId ?? null;
                  const campKnown = CAMP_SIDE_QUEST_LIST.filter(
                    (cq) =>
                      Boolean(sp?.activeCampQuests?.includes(cq.id)) ||
                      Boolean(sp?.completedCampQuests?.includes(cq.id))
                  );
                  const npcKnown = SIDE_QUEST_LIST.filter(
                    (sq) =>
                      Boolean(sp?.activeSideQuests?.includes(sq.id)) ||
                      Boolean(sp?.completedSideQuests?.includes(sq.id))
                  );
                  if (campKnown.length === 0 && npcKnown.length === 0) {
                    return `<div style="font-size:12px;color:#90a4ae">${zh ? '尚未接取非主線委託。前往【灰木營地】找布蘭布爾，或與各地旅人交談即可自由接取委託！' : 'No side quests accepted yet. Visit Bramble at Ashwood Camp or travelers to pick up optional quests!'}</div>`;
                  }
                  const campHtml = campKnown
                    .map((cq) => {
                      const done = Boolean(sp?.completedCampQuests?.includes(cq.id));
                      const stInfo = getActiveCampStage(e.save, cq.id);
                      const prog = getCampStageProgress(e.save, cq.id);
                      const isTracked = tracked === cq.id && !done;
                      return `
                        <div style="padding:7px 9px;border-radius:7px;background:rgba(12,8,24,0.65);border:1px solid ${done ? '#69f0ae' : isTracked ? '#80d8ff' : '#b388ff'}">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                            <div style="font-weight:800;font-size:12.5px;color:${done ? '#69f0ae' : '#e1bee7'}">
                              ${done ? '✅ ' : '◈ '}${zh ? cq.titleZh : cq.title}
                              ${!done && stInfo ? ` (${zh ? `階段 ${stInfo.index + 1}/${stInfo.total}` : `Stage ${stInfo.index + 1}/${stInfo.total}`})` : ''}
                            </div>
                            ${
                              !done
                                ? `<button class="${isTracked ? 'btn-continue' : 'btn-soul'}" data-track-sq="${isTracked ? '' : cq.id}" style="padding:3px 8px;font-size:11px">${isTracked ? (zh ? '🎯 箭嘴指引中' : '🎯 Guided') : (zh ? '🎯 開啟箭嘴指引' : '🎯 Track Arrow')}</button>`
                                : ''
                            }
                          </div>
                          <div style="font-size:11.5px;color:#cfd8dc;margin-top:3px">
                            ${done ? (zh ? '委託已完成！' : 'Completed!') : stInfo ? `${stInfo.stage.titleZh} (${prog.current}/${prog.required})` : ''}
                          </div>
                        </div>
                      `;
                    })
                    .join('');
                  const npcHtml = npcKnown
                    .map((sq) => {
                      const done = Boolean(sp?.completedSideQuests?.includes(sq.id));
                      const prog = getSideQuestProgress(e.save, sq);
                      const isTracked = tracked === sq.id && !done;
                      return `
                        <div style="padding:7px 9px;border-radius:7px;background:rgba(12,8,24,0.65);border:1px solid ${done ? '#69f0ae' : isTracked ? '#80d8ff' : '#b388ff'}">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                            <div style="font-weight:800;font-size:12.5px;color:${done ? '#69f0ae' : '#e1bee7'}">
                              ${done ? '✅ ' : '◈ '}${zh ? sq.titleZh : sq.title}
                              ${!done ? ` (${prog.current}/${prog.required}${prog.readyToTurnIn ? ' · 可回報!' : ''})` : ''}
                            </div>
                            ${
                              !done
                                ? `<button class="${isTracked ? 'btn-continue' : 'btn-soul'}" data-track-sq="${isTracked ? '' : sq.id}" style="padding:3px 8px;font-size:11px">${isTracked ? (zh ? '🎯 箭嘴指引中' : '🎯 Guided') : (zh ? '🎯 開啟箭嘴指引' : '🎯 Track Arrow')}</button>`
                                : ''
                            }
                          </div>
                          <div style="font-size:11.5px;color:#cfd8dc;margin-top:2px">${sq.summaryZh}</div>
                        </div>
                      `;
                    })
                    .join('');
                  return campHtml + npcHtml;
                })()}
              </div>
            </div>
            ${chapters
              .map((c) => {
                const stages = STORY_STAGES.filter((s) => s.chapter === c.ch);
                return `
                  <div class="gear-card">
                    <div style="font-weight:900;color:#ffd54f;font-size:14px">${zh ? c.nameZh : c.nameEn}</div>
                    <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">
                      ${stages
                        .map((st) => {
                          const isDone = e.save.storyProgress?.completedStages.includes(st.id);
                          const isCur = curStage?.id === st.id;
                          return `<div style="font-size:12px;color:${isDone ? '#69f0ae' : isCur ? '#ffd54f' : '#90a4ae'}">${isDone ? '✅' : isCur ? '▶' : '🔒'} ${zh ? st.titleZh : st.title}</div>`;
                        })
                        .join('')}
                    </div>
                  </div>
                `;
              })
              .join('')}

            <div class="gear-card" style="border-color:#ffd54f;background:rgba(28,22,40,0.82)">
              <div style="font-weight:900;color:#ffd54f;font-size:14px">✨ ${zh ? `半神追憶錄（已解鎖 ${e.save.defeatedBosses.length}/8）` : `Demigod Remembrances (${e.save.defeatedBosses.length}/8)`}</div>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
                ${BOSS_REMEMBRANCES.map((rem) => {
                  const unlocked = Boolean(e.save.editorFreeRoam) || e.save.defeatedBosses.includes(rem.bossId);
                  return `
                    <div style="padding:7px 9px;border-radius:6px;background:rgba(12,9,20,0.7);border:1px solid ${unlocked ? '#c9a14e' : '#322b42'};opacity:${unlocked ? '1' : '0.52'}">
                      <div style="font-weight:800;font-size:12.5px;color:${unlocked ? '#ffe082' : '#90a4ae'}">${rem.icon} ${unlocked ? rem.titleZh : '🔒 未知半神追憶（擊敗對應強敵解鎖）'}</div>
                      ${unlocked ? `<div style="font-size:12px;color:#e0d6c2;line-height:1.5;margin-top:3px">${rem.loreZh}</div>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="gear-card" style="border-color:#80d8ff;background:rgba(14,22,36,0.82)">
              <div style="font-weight:900;color:#80d8ff;font-size:14px">🗿 ${zh ? `古戰場劍碑銘文圖鑑（已發現 ${e.save.discoveredMonuments?.length ?? 0}/${LORE_MONUMENTS.length}）` : `Ancient Sword Monuments (${e.save.discoveredMonuments?.length ?? 0}/${LORE_MONUMENTS.length})`}</div>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
                ${LORE_MONUMENTS.map((m) => {
                  const found = Boolean(e.save.editorFreeRoam) || Boolean(e.save.discoveredMonuments?.includes(m.id));
                  return `
                    <div style="padding:7px 9px;border-radius:6px;background:rgba(10,14,24,0.72);border:1px solid ${found ? '#40c4ff' : '#2a3346'};opacity:${found ? '1' : '0.52'}">
                      <div style="font-weight:800;font-size:12.5px;color:${found ? '#80d8ff' : '#90a4ae'}">${found ? m.titleZh : '🗿 未發現的古劍碑（探索四大原野尋找）'}</div>
                      ${found ? `<div style="font-size:12px;color:#cfd8dc;line-height:1.5;margin-top:3px;white-space:pre-line">${m.epitaphZh}</div>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-review-ending')?.addEventListener('click', () => this.openModal('ending'));
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip-crest]').forEach((b) => {
      b.addEventListener('click', () => {
        const cid = b.dataset.equipCrest as CrestId;
        if (this.engine.equipCrest(cid)) {
          this.renderStoryModal();
        }
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-track-sq]').forEach((b) => {
      b.addEventListener('click', () => {
        const val = b.dataset.trackSq;
        this.engine.setTrackedSideQuest(val ? (val as AnySideQuestId) : null);
        this.renderStoryModal();
      });
    });
  }

  private renderLargeMapModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const curSub = getSubRegionName(e.zoneDef.id, e.px, e.py, zh ? 'zh' : 'en');
    const curStage = getCurrentStoryStage(e.save);
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:680px;border-color:#e0b65c">
          <div class="modal-header">
            <div class="modal-title">🗺️ ${zh ? `${e.zoneDef.nameZh} · 區域地圖` : `${e.zoneDef.name} · Region Map`}</div>
            <div class="modal-pills">
              <button class="btn-soul" id="btn-map-to-tp" style="padding:4px 10px;font-size:12px">${zh ? '傳送 / 試打' : 'Warp'}</button>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
          </div>
          <div class="modal-scroll" style="align-items:center">
            <div style="font-size:12.5px;color:#ffe082;font-weight:800;width:100%;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
              <span>📍 ${zh ? '目前位置' : 'Here'}：${curSub}</span>
              ${curStage ? `<span style="color:#80d8ff">📖 ${zh ? curStage.titleZh : curStage.title}</span>` : ''}
            </div>
            <canvas id="large-map-canvas" width="560" height="420" style="width:100%;max-width:560px;height:auto;border:2px solid #e0b65c;border-radius:8px;background:#151020"></canvas>
            <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;font-size:11.5px;color:#cfd8dc;margin-top:4px">
              <span>🟡 ${zh ? '你的位置' : 'You'}</span>
              <span>🔶 ${zh ? '主線目標 (金)' : 'Main Story'}</span>
              <span>💠 ${zh ? '已接委託 (青紫)' : 'Tracked Side Quest'}</span>
              <span>🔵 ${zh ? '傳送門' : 'Portal'}</span>
              <span>🟠 ${zh ? '中階菁英' : 'Mid Elite'}</span>
              <span>🟣 ${zh ? '高階守衛（2隻・不復活）' : 'High Sentinel'}</span>
            </div>
          </div>
        </div>
      </div>
    `;
    this.largeMapCanvas = this.modalRoot.querySelector('#large-map-canvas');
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-map-to-tp')?.addEventListener('click', () => this.openModal('teleport'));
  }

  private renderEndingModal(): void {
    const zh = this.isZh();
    const flags = this.engine.save.storyProgress?.flags ?? {};
    const savedPrincess = Boolean(flags.princessSavedByNeedle);
    const kingRedeemed = Boolean(flags.kingRedeemed);
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:650px;border-color:#ffd54f">
          <div class="modal-header">
            <div class="modal-title">👑 ${zh ? '重鑄永恆魂冠 · 命運抉擇' : 'Reforge the Eternal Soulcrown'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div style="font-size:13.5px;color:#f5e9c8;line-height:1.65">
              ${
                savedPrincess
                  ? zh
                    ? '<b>艾莉婭公主平安活下來了</b>，與你一同站在破碎嘅《永恆魂冠》王座前。此刻，由你決定交界四界嘅時代——'
                    : '<b>Princess Elia survived</b> and stands beside you before the shattered Eternal Soulcrown. Claim the age to come:'
                  : zh
                    ? '魂冠三首神獸倒下，艾莉婭公主已於拒絕之刺前化為薪柴……獨自站在灰燼王座前，由你決定交界四界嘅時代——'
                    : 'Cerberus has fallen, and Princess Elia gave herself to the flame at the Thorns. Stand before the Ashen Throne:'
              }
            </div>
            <div class="gear-grid" style="margin-top:8px">
              <div class="gear-card" style="border-color:#b0bec5;background:rgba(36,30,42,0.78)">
                <div style="font-size:15px;font-weight:900;color:#cfd8dc">🌑 ${zh ? '結局 A：灰燼孤王時代' : 'Ending A: Age of Ash'}</div>
                <div style="font-size:12px;color:#b0bec5;line-height:1.5;margin-top:4px">${zh ? '獨自背負破碎魂冠與犧牲的代價，成為孤獨的灰燼之王。' : 'Bear the fractured Soulcrown alone as the solitary Lord of Ash.'}</div>
                <button class="btn-soul" data-choose-ending="age_of_ash" style="margin-top:8px;padding:8px;font-size:12.5px">${zh ? '登上灰燼王座' : 'Claim Ashen Throne'}</button>
              </div>
              <div class="gear-card" style="border-color:${kingRedeemed ? '#ffd54f' : '#4a4258'};background:rgba(56,42,16,0.72);opacity:${kingRedeemed ? '1' : '0.52'}">
                <div style="font-size:15px;font-weight:900;color:#ffd54f">${kingRedeemed ? (zh ? '👑 真結局 B：黃金復興・先王加冕' : '👑 True Ending B: Golden Restoration') : (zh ? '🔒 未知的命運分歧' : '🔒 Unrevealed Fate')}</div>
                <div style="font-size:12px;color:#ffe082;line-height:1.5;margin-top:4px">${kingRedeemed ? (zh ? '獲救贖嘅老國王親自為你加冕，重鑄黃金永恆魂冠！獲永久【黃金王者光環】。' : 'Crowned by redeemed King Aldric! Grants Golden Sovereign Aura.') : (zh ? '旅途中似乎仍有未解的羈絆……' : 'Some bond along the journey remains unresolved...')}</div>
                <button class="btn-continue" data-choose-ending="age_of_order" style="margin-top:8px;padding:8px;font-size:12.5px" ${kingRedeemed ? '' : 'disabled style="opacity:0.45"'}>${kingRedeemed ? (zh ? '接受先王加冕' : 'Accept Royal Crown') : (zh ? '🔒 未達成' : '🔒 Locked')}</button>
              </div>
              <div class="gear-card" style="border-color:${savedPrincess ? '#40c4ff' : '#4a4258'};background:rgba(16,32,56,0.72);opacity:${savedPrincess ? '1' : '0.52'}">
                <div style="font-size:15px;font-weight:900;color:#80d8ff">${savedPrincess ? (zh ? '🌌 隱藏真結局 C：群星與公主破曉' : '🌌 Secret Ending C: Age of Stars') : (zh ? '🔒 未知的命運分歧' : '🔒 Unrevealed Fate')}</div>
                <div style="font-size:12px;color:#b3e5fc;line-height:1.5;margin-top:4px">${savedPrincess ? (zh ? '牽起艾莉婭公主嘅手，遠走月櫻群星之海！獲永久【蒼藍星辰光環】。' : 'Journey with Princess Elia beneath the stars!') : (zh ? '旅途中似乎仍有未觸及的秘密……' : 'A hidden path along the journey remains unseen...')}</div>
                <button class="btn-soul" data-choose-ending="age_of_stars" style="margin-top:8px;padding:8px;font-size:12.5px;border-color:#40c4ff;color:#80d8ff" ${savedPrincess ? '' : 'disabled style="opacity:0.45"'}>${savedPrincess ? (zh ? '與艾莉婭共赴群星' : 'Journey with Elia') : (zh ? '🔒 未達成' : '🔒 Locked')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-choose-ending]').forEach((b) => {
      b.addEventListener('click', () => {
        const end = b.dataset.chooseEnding as EndingId;
        this.engine.chooseEnding(end);
        this.closeModal();
        this.showBanner(
          end === 'age_of_stars'
            ? zh
              ? '🌌 隱藏真結局：群星與公主的破曉時代'
              : '🌌 SECRET ENDING: AGE OF STARS'
            : end === 'age_of_order'
              ? zh
                ? '👑 真結局：黃金復興・靈魂之王加冕'
                : '👑 TRUE ENDING: GOLDEN RESTORATION'
              : zh
                ? '🌑 結局：灰燼孤王時代'
                : '🌑 ENDING: AGE OF ASH',
          zh
            ? '結局已記錄！你仍可繼續自由探索 4 張大地圖或挑戰高階組隊副本！'
            : 'Ending recorded! Keep exploring the 4 regions or challenge Co-op Raids!',
          5200
        );
      });
    });
  }

  /** Reusable crystal-clear "Next Main Story Step" guide box shown inside King / Bramble / Vane / Luna / Bal / Princess modals! */
  private buildMainStoryGuideHtml(): string {
    const e = this.engine;
    const zh = this.isZh();
    const stage = getCurrentStoryStage(e.save);
    if (!stage) return '';
    const compass = getCompassObjective(
      e.zoneDef.id,
      e.px,
      e.py,
      e.save.defeatedBosses,
      zh ? 'zh' : 'en',
      null,
      e.save,
      e.enemies
    );
    const itemsHtml = stage.objectives
      .map((o) => {
        const cur = getObjectiveProgress(e.save, o);
        const done = cur >= o.required;
        const mapName = zh ? ZONES[o.zone]?.nameZh : ZONES[o.zone]?.name;
        return `<div style="font-size:12px;color:${done ? '#69f0ae' : '#ffe082'};font-weight:${done ? '700' : '800'}">${done ? '✅' : '👉'} ${zh ? o.labelZh : o.label} (${cur}/${o.required}) · <span style="color:#80d8ff">[${mapName}]</span></div>`;
      })
      .join('');
    return `
      <div class="gear-card" style="border-color:#ffd54f;background:rgba(48,34,14,0.82)">
        <div style="font-size:11.5px;color:#ffd54f;font-weight:900">✦ ${zh ? `目前主線指引（第 ${stage.chapter} 章・步驟 ${stage.stepIndex}/4）` : `MAIN STORY NEXT STEP (${stage.chapter}-${stage.stepIndex})`}</div>
        <div style="margin-top:5px;display:flex;flex-direction:column;gap:3px">${itemsHtml}</div>
        <div style="margin-top:6px;padding-top:5px;border-top:1px solid rgba(255,213,79,0.25);font-size:12px;color:#fff8e1;font-weight:800">${compass.subtitle}</div>
        ${compass.hint ? `<div style="font-size:11.5px;color:#80d8ff;margin-top:2px">${compass.hint}</div>` : ''}
      </div>
    `;
  }

  private renderKingModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const rank = getRoyalRank(e.save);
    const claimed = e.save.claimedRoyalTiers ?? [];
    const sp = e.save.storyProgress;
    const flags = sp?.flags ?? {};
    const balSq = SIDE_QUESTS.sq_bal_sword;
    const balActive = Boolean(sp?.activeSideQuests?.includes('sq_bal_sword'));
    const balDone = Boolean(sp?.completedSideQuests?.includes('sq_bal_sword'));
    const balProg = getSideQuestProgress(e.save, balSq);

    const dynamicQuote = flags.kingRedeemed
      ? '「你竟然幫老夫奪回咗染血誓劍……老夫多年嚟對破碎戰爭嘅悔恨終於釋懷！收下【先王最終祝福（生命+150・攻擊+25）】，老夫以灰木先王之名全心信賴你！」'
      : flags.vaneAlly
        ? `「老夫聽聞你連斷羽騎士維恩嘅心結都解開咗，重拾咗佢嘅騎士榮耀！你果然唔係普通嘅褪魂者……」\n${rank.kingQuoteZh}`
        : rank.kingQuoteZh;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:620px;border-color:#ffd54f">
          <div class="modal-header">
            <div class="modal-title">👑 ${zh ? '殘破王座・衰王阿爾德里克' : 'Ruined Throne · Fallen King Aldric'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div class="gear-card" style="border-color:#ffd54f;background:rgba(52,32,20,0.72)">
              <div style="font-size:12px;color:#80d8ff;font-weight:800">${zh ? `王室封號：【${rank.titleZh}】（已奪回 ${rank.tier}/4 枚王權聖紋）` : `Royal Rank: ${rank.titleEn}`}</div>
              <div style="font-size:13.5px;color:#fff8e1;line-height:1.6;margin-top:6px;white-space:pre-line">${dynamicQuote}</div>
            </div>
            ${this.buildMainStoryGuideHtml()}
            ${
              balActive && !balDone && balProg.readyToTurnIn
                ? `<button class="btn-continue" id="btn-turnin-bal-king" style="padding:10px;font-size:13.5px">⚔ 將【染血誓劍】交還阿爾德里克王</button>`
                : ''
            }
            <div style="font-size:13px;font-weight:900;color:#ffd54f;margin-top:4px">${zh ? '🎁 王室軍資賞賜' : '🎁 Royal Rank Supplies'}</div>
            ${ROYAL_RANKS.map((r) => {
              const unlocked = r.tier <= rank.tier;
              const isClaimed = claimed.includes(r.tier);
              return `
                <div class="gear-card" style="flex-direction:row;justify-content:space-between;align-items:center;gap:8px;opacity:${unlocked ? '1' : '0.55'}">
                  <div>
                    <div style="font-weight:900;color:${isClaimed ? '#69f0ae' : '#ffd54f'}">${r.tier === 0 ? '🛡️' : '👑'} ${zh ? r.titleZh : r.titleEn} (${r.tier} 枚聖紋)</div>
                    <div style="font-size:11.5px;color:#cfd8dc">💰 ${r.rewardGold}g · 🧪 紅水×${r.rewardPotions} · 🍗 烤雞腿×${r.rewardLegs}</div>
                  </div>
                  <button class="${unlocked && !isClaimed ? 'btn-continue' : 'btn-soul'}" style="padding:6px 10px;font-size:12px" data-claim-royal="${r.tier}" ${unlocked && !isClaimed ? '' : 'disabled style="opacity:0.45"'}>
                    ${isClaimed ? (zh ? '✅ 已領取' : '✅ Claimed') : unlocked ? (zh ? '領取賞賜' : 'Claim') : (zh ? '🔒 未達封號' : '🔒 Locked')}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-turnin-bal-king')?.addEventListener('click', () => {
      if (this.engine.turnInSideQuest('sq_bal_sword')) this.renderKingModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-claim-royal]').forEach((b) => {
      b.addEventListener('click', () => {
        const tier = Number(b.dataset.claimRoyal);
        if (this.engine.claimRoyalSupply(tier)) this.renderKingModal();
      });
    });
  }

  private renderSideNpcModal(npc: 'vane' | 'luna' | 'bal'): void {
    const e = this.engine;
    const sp = e.save.storyProgress;
    const sqId = npc === 'vane' ? 'sq_vane_oath' : npc === 'luna' ? 'sq_luna_needle' : 'sq_bal_sword';
    const sq = SIDE_QUESTS[sqId];
    const active = Boolean(sp?.activeSideQuests?.includes(sqId));
    const done = Boolean(sp?.completedSideQuests?.includes(sqId));
    const prog = getSideQuestProgress(e.save, sq);

    const npcMeta = {
      vane: {
        header: '🪶 斷羽騎士・維恩（落櫻・櫻岸哨所）',
        mainTalk: '「原來係衰王派你嚟嘅？接羽君王・巨雞王之所以咁難纏，係因為佢用護衛小雞幫自己擋招＋撐高防禦！我將右半破印符節藏喺【櫻岸哨所】東側落櫻林，拎齊 3 塊返灰木營地合拼就可以破門！」',
        sidePitch: '「另外……如果你願意順路幫個忙：當年擊碎我佩劍嘅【地圖 ① 翡翠大樹守衛 (Lv.22)】仲喺灰木遊蕩。等你夠強返去斬殺佢，我維恩定銘記呢份恩情。」',
        doneTalk: '「哈哈！大仇得報，我維恩嘅騎士魂終於返嚟啦！他日喺戰場相見，我定唔會袖手旁觀！」',
      },
      luna: {
        header: '🌙 盲眼星見女・露娜（落櫻・月影占星台）',
        mainTalk: '「滿櫻古神已失去理智，打開正北【古櫻聖殿門】嘅『古櫻輝石鑰匙』遺落喺地圖 ① 灰木【翠溪木橋】同營地東側……之後再穿過東方【月河天橋】去荒沙邊境取星月印記，返【櫻岸哨所】鍛造砧即可解封。」',
        sidePitch: '「……還有件私人相求：星象陰晴不定，我需要散落三界嘅 3 滴紫色【無火星淚】（分別喺灰木【翡翠湖畔】、落櫻【月河天橋】北岸同荒沙東北方）來鍊製一枚古傳金針。你願意幫我尋回嗎？」',
        doneTalk: '「【星淚無垢金針】已經交到你手了。收好佢，願星光喺最黑暗嘅一刻庇佑你身邊珍重嘅人……」',
      },
      bal: {
        header: '⚒️ 鑄鐵老兵・鐵砧巴爾（荒沙・斷鐵營地）',
        mainTalk: '「碎地將軍以前係我哋最敬重嘅統帥，而家卻被王權聖紋腐化發狂……收集齊落櫻【月影占星台】古櫻聖脂、灰木【翡翠湖畔】冷泉同焦土【黑曜堡壘】東側嘅黑曜石，返來【斷鐵營地】敲響『甲蟲祭典』戰鼓，俾將軍一場堂堂正正嘅戰死吧！」',
        sidePitch: '「仲有一件舊事：灰木老國王阿爾德里克遺失嘅『染血誓劍』被【地圖 ③ 黃金聖甲大守衛 (Lv.34)】奪走咗。如果你搶得返，請親手帶返地圖 ①【北境殘破王座】交俾老國王。」',
        doneTalk: '「老國王已經收返把誓劍啦？太好了……願先王嘅祝福守護你嘅旅途。」',
      },
    }[npc];

    const canTurnInHere = active && !done && prog.readyToTurnIn && sq.turnInNpc === npc;
    const turnInElsewhere = active && !done && prog.readyToTurnIn && sq.turnInNpc !== npc;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:580px;border-color:#b388ff">
          <div class="modal-header">
            <div class="modal-title">${npcMeta.header}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="font-size:13.5px;line-height:1.6">
            ${this.buildMainStoryGuideHtml()}
            <div class="gear-card" style="border-color:#ffd54f">
              <div style="font-size:11px;color:#ffd54f;font-weight:800">📖 主線情報</div>
              <div style="margin-top:4px;color:#fff8e1">${npcMeta.mainTalk}</div>
            </div>
            <div class="gear-card" style="border-color:#b388ff;background:rgba(36,22,56,0.75)">
              <div style="font-size:11px;color:#d1c4e9;font-weight:800">📜 ${sq.titleZh}</div>
              <div style="margin-top:4px;color:#f3e5f5">${done ? npcMeta.doneTalk : npcMeta.sidePitch}</div>
              ${
                done
                  ? `<div style="margin-top:8px;color:#69f0ae;font-weight:900">✅ 委託已完成</div>`
                  : canTurnInHere
                    ? `<button class="btn-continue" id="btn-sq-turnin" style="margin-top:8px;padding:9px;font-size:13px">✨ 交付委託</button>`
                    : turnInElsewhere
                      ? `<div style="margin-top:8px;color:#ffd54f;font-weight:800">✨ 已尋回遺物！請親手帶返地圖 ①【北境殘破王座】交給阿爾德里克王。</div>`
                      : active
                        ? `<div style="margin-top:8px;color:#80d8ff;font-weight:800">▶ 進行中：${prog.current} / ${prog.required}</div>`
                        : `<button class="btn-continue" id="btn-sq-accept" style="margin-top:8px;padding:9px;font-size:13px">📜 接下這份委託</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-sq-accept')?.addEventListener('click', () => {
      if (this.engine.acceptSideQuest(sqId)) this.renderSideNpcModal(npc);
    });
    this.modalRoot.querySelector('#btn-sq-turnin')?.addEventListener('click', () => {
      if (this.engine.turnInSideQuest(sqId)) this.renderSideNpcModal(npc);
    });
  }

  private renderPrincessModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    // Blood Evergaol Sacrifice Altar — Dual Branch: Rescue Princess Suli (Saintess Route) OR Usurp Blood Throne & Sacrifice Her (Blood Cult Betrayal Route)!
    if (e.zoneDef.id === 'evergaol_blood') {
      const bloodDead = e.save.defeatedBosses.includes('blood_lord');
      const isBloodBetrayer = e.save.storyProgress?.flags?.factionAllegiance === 'blood_cult';
      const usurped = Boolean(e.save.storyProgress?.flags?.bloodUsurperClaimed);
      this.modalRoot.innerHTML = `
        <div class="modal-backdrop" data-ui="true">
          <div class="soul-modal" style="max-width:540px;border-color:${isBloodBetrayer ? '#ff1744' : bloodDead ? '#ffd54f' : '#ff5252'}">
            <div class="modal-header">
              <div class="modal-title">${isBloodBetrayer ? '🩸 鮮血王座篡位祭壇 · 雪莉公主' : '👸 公主・雪莉（鮮血獻祭祭壇）'}</div>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
            <div class="modal-scroll" style="font-size:14px;line-height:1.65">
              ${
                bloodDead
                  ? isBloodBetrayer
                    ? `
                      <div class="gear-card" style="border-color:#ff1744;background:rgba(48,8,18,0.9);text-align:center;gap:8px">
                        <div style="font-size:38px">🩸👑⛓️</div>
                        <div style="font-weight:900;color:#ff5252;font-size:16px">【血教叛變終局】鮮血君王已亡——王座歸你所有！</div>
                        <div style="font-size:12.5px;color:#ffcdd2">你背棄聖女、親手斬殺原鮮血君王並取代其位，喺祭壇獻祭雪莉公主，成為大陸最強暗黑霸主！</div>
                        ${
                          usurped
                            ? `<button class="btn-soul" disabled style="opacity:0.7">✅ 已登基為新任鮮血君王並領取全套 S級血教套裝</button>`
                            : `<button class="btn-continue" id="btn-blood-usurp" style="background:linear-gradient(180deg,#d50000,#7f0000)">🩸 篡位成為新任鮮血君王（獻祭公主 ➜ 全套 5 件 S級血教裝！）</button>`
                        }
                      </div>
                    `
                    : `
                      <div class="gear-card" style="border-color:#ffd54f;background:rgba(48,30,18,0.82);text-align:center;gap:8px">
                        <div style="font-size:38px">👸✨</div>
                        <div style="font-weight:900;color:#ffd54f;font-size:16px">「多謝你擊敗鮮血君王、喺獻祭台救出我！」</div>
                        <div style="font-size:12.5px;color:#fce4ec">雪莉公主已擺脫血咒束縛，並賜予你王室聖光祝福！</div>
                        <div style="display:flex;gap:8px;margin-top:6px">
                          <button class="btn-continue" id="btn-suli-rescue" style="flex:1">👸 解救雪莉公主（全滿回復＋聖光祝福）</button>
                          <button class="btn-soul" id="btn-princess-ending" style="flex:1">👑 真結局</button>
                        </div>
                      </div>
                    `
                  : `<div class="gear-card" style="border-color:#ff5252;text-align:center"><div style="font-size:32px">🩸⛓️👸</div><div style="color:#ff8a80;font-weight:800">${isBloodBetrayer ? '先斬殺原任鮮血君王・莫格爾，方可篡位奪權！' : '鮮血君王正準備獻祭雪莉公主！先擊敗鮮血君王打破血陣！'}</div></div>`
              }
            </div>
          </div>
        </div>
      `;
      this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
      this.modalRoot.querySelector('#btn-suli-rescue')?.addEventListener('click', () => {
        this.engine.rescuePrincessSuli();
        this.syncHud();
        this.closeModal();
      });
      this.modalRoot.querySelector('#btn-blood-usurp')?.addEventListener('click', () => {
        const res = this.engine.claimBloodUsurperEnding();
        if (res.ok) {
          this.syncHud();
          this.openModal('inventory');
        }
      });
      this.modalRoot.querySelector('#btn-princess-ending')?.addEventListener('click', () => this.openModal('ending'));
      return;
    }

    const hasNeedle = Boolean(e.save.storyProgress?.flags?.princessSavedByNeedle);
    const cerbDead = e.save.defeatedBosses.includes('cerberus');
    const savedHome = cerbDead && hasNeedle;
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:560px;border-color:${savedHome ? '#f48fb1' : hasNeedle ? '#80d8ff' : '#ff8a65'}">
          <div class="modal-header">
            <div class="modal-title">👸 ${zh ? '薪火公主・艾莉婭' : 'Kindling Princess Elia'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="font-size:14px;line-height:1.65">
            ${this.buildMainStoryGuideHtml()}
            ${
              savedHome
                ? `
                  <p style="margin:0;color:#fce4ec">
                    「多虧你搵到星見女露娜、鍊成【星淚無垢金針】代替我承受神炎，我先可以活住見到父王同你凱旋歸來！出征前，請收下我嘅星月祝福吧！」
                  </p>
                  <div style="display:flex;gap:8px;margin-top:8px">
                    <button class="btn-continue" id="btn-princess-bless" style="flex:1">✨ 接受公主祝福（全滿回血＋18s 狂勇）</button>
                    <button class="btn-soul" id="btn-princess-ending" style="flex:1">👑 選擇真結局</button>
                  </div>
                `
                : hasNeedle
                  ? `
                    <p style="margin:0;color:#80d8ff">
                      「咦……你身上發出好柔和嘅星淚光芒？係露娜師姐嘅【星淚無垢金針】！咁樣點燃三界神炎燒毀拒絕之刺嗰陣，我就唔需要自焚犧牲啦……我會喺焦土堡壘等你斬殺三頭地獄犬凱旋！」
                    </p>
                  `
                  : `
                    <p style="margin:0;color:#ffccbc">
                      「你終於來到【黑曜堡壘】了，褪魂者。東方【火焰神殿門】外嘅『拒絕之刺』只有燃燒王室薪火先燒得開……請幫我集齊三界引火聖物吧，到時我會以自身化為薪柴，為你照亮最後嘅王座之路。」
                    </p>
                  `
            }
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-princess-bless')?.addEventListener('click', () => {
      this.engine.receivePrincessBlessing();
      this.closeModal();
    });
    this.modalRoot.querySelector('#btn-princess-ending')?.addEventListener('click', () => this.openModal('ending'));
  }

  /** Map 1 (灰木新手原野) White-Marble Church — Saintess Seraphina 8-Stage Round-Trip Triangle Crusade (Finale = Necromancer Knight!) */
  private renderSaintessModal(): void {
    const e = this.engine;
    const st = e.getSaintessQuestStatus();
    const allegiance = e.save.storyProgress?.flags?.factionAllegiance ?? 'saintess';
    const betrayed = allegiance === 'blood_cult';
    const rewardIds = getSaintessSetIds(e.save.heroClass);
    const pct = Math.round((st.reportStep / 8) * 100);

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:580px;border-color:${betrayed ? '#ff5252' : '#ffd54f'}">
          <div class="modal-header">
            <div class="modal-title">⛪ 灰木聖光教堂 · 聖女塞蕾絲（8 關長篇）</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="gap:9px">
            ${
              betrayed
                ? `<div class="gear-card" style="border-color:#ff5252;background:rgba(56,12,20,0.86);flex-direction:row;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
                    <div style="font-size:12.5px;color:#ff8a80;font-weight:900">🩸 你現正效忠【血教】！聖女任務已暫停</div>
                    <button class="btn-soul" id="btn-saintess-repent" style="padding:5px 10px;font-size:11.5px">🕊️ 悔改回歸聖女</button>
                  </div>`
                : ''
            }
            <div class="gear-card" style="border-color:#ce93d8;background:rgba(24,14,40,0.88);padding:10px">
              <div style="font-size:11.5px;font-weight:900;color:#ffd54f;text-align:center;margin-bottom:4px">🔺 聖光・王室・血教 三角因果圖</div>
              <svg viewBox="0 0 360 132" style="width:100%;height:112px;display:block">
                <defs>
                  <linearGradient id="triL" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffd54f"/><stop offset="100%" stop-color="#40c4ff"/></linearGradient>
                  <linearGradient id="triR" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffd54f"/><stop offset="100%" stop-color="#ff5252"/></linearGradient>
                </defs>
                <line x1="180" y1="30" x2="68" y2="104" stroke="url(#triL)" stroke-width="2.2" stroke-dasharray="5 3"/>
                <line x1="180" y1="30" x2="292" y2="104" stroke="url(#triR)" stroke-width="2.2" stroke-dasharray="5 3"/>
                <line x1="88" y1="108" x2="272" y2="108" stroke="#ff5252" stroke-width="2.4"/>
                <text x="104" y="64" fill="#80d8ff" font-size="9.5" text-anchor="middle" font-weight="bold">舊誓守護</text>
                <text x="256" y="64" fill="#ea80fc" font-size="9.5" text-anchor="middle" font-weight="bold">分裂・亡靈死騎</text>
                <text x="180" y="102" fill="#ff8a80" font-size="9.5" text-anchor="middle" font-weight="bold">血祭綁架雪莉公主</text>
                <rect x="116" y="6" width="128" height="28" rx="8" fill="#2e2444" stroke="#ffd54f" stroke-width="1.6"/>
                <text x="180" y="24" fill="#fff59d" font-size="11.5" text-anchor="middle" font-weight="bold">🕊️ 聖女・塞蕾絲</text>
                <rect x="8" y="94" width="122" height="28" rx="8" fill="#182a44" stroke="#40c4ff" stroke-width="1.6"/>
                <text x="69" y="112" fill="#e1f5fe" font-size="11" text-anchor="middle" font-weight="bold">👑 國王＆👸雪莉</text>
                <rect x="230" y="94" width="122" height="28" rx="8" fill="#3a1220" stroke="#ff5252" stroke-width="1.6"/>
                <text x="291" y="112" fill="#ffcdd2" font-size="11" text-anchor="middle" font-weight="bold">🩸血教＆💀死靈騎</text>
              </svg>
            </div>

            <div class="gear-card" style="border-color:#fff59d;background:rgba(36,30,52,0.86);gap:7px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div style="font-weight:900;color:#fff59d;font-size:13px">🕊️ 8 關來回彙報進度（終章：💀 死靈騎士王）</div>
                <span class="stat-pill">已回報 ${st.reportStep}/8</span>
              </div>
              <div style="height:8px;border-radius:99px;background:rgba(255,255,255,0.12);overflow:hidden">
                <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#ff5252,#ce93d8,#ffd54f)"></div>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:5px">
                ${st.stages
                  .map((s) => {
                    const isCurrent = s.no === st.reportStep + 1;
                    return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:8px;border:1px solid ${s.reported ? '#69f0ae' : isCurrent ? '#ffd54f' : s.no === 8 ? '#e040fb' : '#455a64'};background:rgba(12,10,24,0.75);font-size:11.5px;opacity:${s.no > st.reportStep + 1 && !s.done ? '0.68' : '1'}">
                    <div style="min-width:0">
                      <div style="color:${s.reported ? '#69f0ae' : s.no === 8 ? '#ea80fc' : '#eceff1'};font-weight:900">${s.reported ? '✅' : s.icon} ${s.titleZh}</div>
                      <div style="font-size:10px;color:#b0bec5">${s.linkZh}</div>
                    </div>
                    <span style="font-size:9.5px;font-weight:800;color:${s.reported ? '#69f0ae' : s.done ? '#ffd54f' : '#90a4ae'};flex-shrink:0">${s.reported ? '已回報' : s.done ? '可回報!' : s.no === 8 ? '最終戰' : '待討伐'}</span>
                  </div>`;
                  })
                  .join('')}
              </div>
              ${
                st.canReportNext
                  ? `<button class="btn-continue" id="btn-saintess-report" style="margin-top:4px;background:linear-gradient(180deg,#ffca28,#ff8f00);color:#1a1004;font-weight:900">🕊️ 向聖女回報第 ${st.reportStep + 1}/8 關（+${150 + (st.reportStep + 1) * 75}g）</button>`
                  : ''
              }
            </div>

            <div class="gear-card" style="border-color:#ffd54f;background:rgba(46,34,14,0.78);gap:6px">
              <div style="font-size:12px;font-weight:900;color:#ffd54f">🎁 第 8 關完結獎勵：【S級聖女套裝】（高攻低防・遠攻爆發 vs 🐉龍裝高防近戰）</div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px">
                ${rewardIds
                  .map((id) => {
                    const tpl = ITEM_TEMPLATES[id];
                    if (!tpl) return '';
                    return `
                      <div style="display:flex;align-items:center;gap:8px;padding:6px;border-radius:8px;border:1px solid #ffd54f88;background:rgba(14,10,22,0.8)">
                        <img src="${getItemIconUrl(tpl)}" alt="" style="width:36px;height:36px;object-fit:contain;image-rendering:pixelated" />
                        <div style="min-width:0">
                          <div class="rarity-legendary" style="font-size:11.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${tpl.nameZh}</div>
                          <div style="font-size:10px;color:#ffe082">S級 · ⚔️+${tpl.stats.attack ?? 0} 🛡️+${tpl.stats.armor ?? 0}</div>
                        </div>
                      </div>`;
                  })
                  .join('')}
              </div>
              <div style="display:flex;gap:8px;margin-top:4px">
                ${
                  st.claimed
                    ? `<button class="btn-soul" disabled style="flex:1;opacity:0.65">✅ 已領取全套 S級聖女套裝</button>`
                    : st.reportStep >= 8 || e.save.editorFreeRoam
                      ? `<button class="btn-continue" id="btn-saintess-claim" style="flex:1">🕊️ 領取全套 S級聖女套裝！</button>`
                      : !st.accepted
                        ? `<button class="btn-continue" id="btn-saintess-accept" style="flex:1">📜 接取聖女 8 關長篇任務</button>`
                        : `<button class="btn-soul" disabled style="flex:1;opacity:0.75">⚔️ 進行中（已回報 ${st.reportStep}/8 關）</button>`
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-saintess-repent')?.addEventListener('click', () => {
      e.setFactionAllegiance('saintess');
      this.renderSaintessModal();
    });
    this.modalRoot.querySelector('#btn-saintess-accept')?.addEventListener('click', () => {
      e.acceptSaintessQuest();
      this.renderSaintessModal();
    });
    this.modalRoot.querySelector('#btn-saintess-report')?.addEventListener('click', () => {
      const res = e.reportSaintessStage();
      if (res.ok) {
        this.syncHud();
        if (res.rewardedSet.length > 0) this.openModal('inventory');
        else this.renderSaintessModal();
      }
    });
    this.modalRoot.querySelector('#btn-saintess-claim')?.addEventListener('click', () => {
      const res = e.claimSaintessSetReward();
      if (res.ok) {
        this.syncHud();
        this.openModal('inventory');
      }
    });
  }

  /** Map 4 (焦土煉獄原野) Blood Cult Stronghold — Faction Choice (Stay Loyal to Saintess OR Betray & Join Blood Cult!) */
  private renderBloodCultModal(): void {
    const e = this.engine;
    const allegiance = e.save.storyProgress?.flags?.factionAllegiance ?? 'saintess';
    const isBlood = allegiance === 'blood_cult';
    const st = e.getSaintessQuestStatus();

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:560px;border-color:#ff1744">
          <div class="modal-header">
            <div class="modal-title">🩸 血教赤月聖殿 · 陣營叛變抉擇</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="gap:10px">
            <div class="gear-card" style="border-color:#ff5252;background:rgba(46,10,20,0.88);gap:8px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                <div style="display:flex;align-items:center;gap:10px">
                  <div style="font-size:36px">🩸</div>
                  <div>
                    <div style="font-weight:900;color:#ff8a80;font-size:15px">赤月大祭司 · 血教據點</div>
                    <div style="font-size:11.5px;color:#ffd54f">目前陣營：${isBlood ? '🩸 血教使徒（已叛變）' : `🕊️ 聖女教廷（聖女線 ${st.reportStep}/8）`}</div>
                  </div>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:4px">
                <div style="padding:10px;border-radius:10px;border:2px solid ${!isBlood ? '#ffd54f' : '#455a64'};background:rgba(24,26,46,0.82);display:flex;flex-direction:column;gap:6px">
                  <div style="font-size:24px;text-align:center">🕊️⛪</div>
                  <div style="font-weight:900;color:#fff59d;text-align:center;font-size:13px">堅守聖女教廷</div>
                  <div style="font-size:10.5px;color:#cfd8dc;text-align:center">繼續 8 關遠征 ➜ 討伐死靈騎士 ➜ S級聖女套裝</div>
                  <button class="${!isBlood ? 'btn-soul' : 'btn-continue'}" id="btn-choose-saintess" style="padding:6px;font-size:11.5px" ${!isBlood ? 'disabled style="opacity:0.65"' : ''}>
                    ${!isBlood ? '✅ 效忠中' : '🕊️ 忠於聖女'}
                  </button>
                </div>
                <div style="padding:10px;border-radius:10px;border:2px solid ${isBlood ? '#ff1744' : '#7f1d1d'};background:rgba(48,10,18,0.86);display:flex;flex-direction:column;gap:6px">
                  <div style="font-size:24px;text-align:center">🩸🌙</div>
                  <div style="font-weight:900;color:#ff8a80;text-align:center;font-size:13px">叛變投靠血教</div>
                  <div style="font-size:10.5px;color:#ffcdd2;text-align:center">殺鮮血君王篡位 ➜ 獻祭雪莉公主 ➜ 全套 5 件 S級血教裝＋血教遺物！</div>
                  <button class="${isBlood ? 'btn-soul' : 'btn-continue'}" id="btn-choose-blood" style="padding:6px;font-size:11.5px;${!isBlood ? 'background:linear-gradient(180deg,#d50000,#880e4f)' : ''}" ${isBlood ? 'disabled style="opacity:0.65"' : ''}>
                    ${isBlood ? '✅ 已入血教' : '🩸 叛變加入血教'}
                  </button>
                </div>
              </div>
              <div style="font-size:11.5px;font-weight:900;color:#ff8a80;margin-top:6px">🎁 血教篡位終極套裝（全職業 5 件 S級＋血教遺物）</div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px">
                ${getBloodCultSetIds(e.save.heroClass)
                  .map((id) => {
                    const tpl = ITEM_TEMPLATES[id];
                    if (!tpl) return '';
                    return `
                      <div style="display:flex;align-items:center;gap:6px;padding:5px;border-radius:7px;border:1px solid #ff174488;background:rgba(20,6,14,0.82)">
                        <img src="${getItemIconUrl(tpl)}" alt="" style="width:32px;height:32px;object-fit:contain;image-rendering:pixelated" />
                        <div style="min-width:0">
                          <div class="rarity-legendary" style="font-size:11px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${tpl.nameZh}</div>
                          <div style="font-size:9.5px;color:#ffcdd2">⚔️+${tpl.stats.attack ?? 0} 🩸+${Math.round((tpl.stats.lifesteal ?? 0) * 100)}%</div>
                        </div>
                      </div>`;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-choose-saintess')?.addEventListener('click', () => {
      e.setFactionAllegiance('saintess');
      this.renderBloodCultModal();
    });
    this.modalRoot.querySelector('#btn-choose-blood')?.addEventListener('click', () => {
      e.setFactionAllegiance('blood_cult');
      this.renderBloodCultModal();
    });
  }

  /** Map 3 (荒沙遺跡) Desert Tent Mystery Woman Riddle — 100% GUARANTEES a random cross-class A-Rank item! */
  private renderDesertTentModal(pickedWrong = false, rewardedItem?: GearItem): void {
    const e = this.engine;
    const zh = this.isZh();
    const claimed = Boolean(e.save.storyProgress?.flags?.desertTentQuizClaimed);
    const riddles = [
      {
        q: '「呢片大陸入面，目前仲存留幾多條巨龍（連同古龍皇）？」',
        opts: ['A. 3 條', 'B. 6 條（5 條巨龍＋1 條古龍皇）', 'C. 12 條'],
        ans: 1,
      },
      {
        q: '「喺第二地圖【落櫻幽林】營地隔離，邊座建築可以同全服玩家自由拍賣裝備？」',
        opts: ['A. 🏛️ 落櫻拍賣行', 'B. ⚒️ 鐵匠火爐', 'C. 🗿 古戰場劍碑'],
        ans: 0,
      },
      {
        q: '「鮮血君王・莫格爾喺【鮮血封印監牢】嘅祭壇上面想獻祭邊個？」',
        opts: ['A. 巨雞王', 'B. 鐵甲巨熊', 'C. 👸 公主・雪莉'],
        ans: 2,
      },
    ];
    const rIdx = Math.abs(e.save.level + e.save.gold) % riddles.length;
    const riddle = riddles[rIdx];

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:500px;border-color:#e040fb">
          <div class="modal-header">
            <div class="modal-title">⛺ ${zh ? '荒沙帳篷 · 神秘占星女薩拉' : 'Desert Tent · Mystic Sara'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="font-size:13.5px;line-height:1.6">
            ${
              rewardedItem
                ? `
                  <div class="gear-card card-rarity-epic" style="text-align:center;align-items:center;gap:8px;padding:14px">
                    <div style="font-size:13px;font-weight:900;color:#69f0ae">✨ 答中了！獲得隨機職業【A級】裝備！</div>
                    <div style="width:68px;height:68px;border-radius:12px;border:2px solid #e040fb;background:radial-gradient(circle,rgba(224,64,251,0.28),rgba(12,10,24,0.95));display:flex;align-items:center;justify-content:center">
                      <img src="${getItemIconUrl(rewardedItem)}" alt="" style="width:56px;height:56px;object-fit:contain;image-rendering:pixelated" />
                    </div>
                    <div class="rarity-epic" style="font-size:16px;font-weight:900">${rewardedItem.nameZh}</div>
                    <div style="font-size:11.5px;color:#80d8ff">${rewardedItem.classReq ? CLASS_LABELS_ZH[rewardedItem.classReq] : '🌐 全職業通用'} · 已放入背包！</div>
                    <button class="btn-continue" id="btn-tent-open-inv" style="width:100%;margin-top:4px">🎒 打開背包查看</button>
                  </div>
                `
                : claimed
                  ? `
                    <div class="gear-card" style="border-color:#69f0ae;text-align:center;padding:14px">
                      <div style="font-size:32px">🧕✨</div>
                      <div style="font-weight:900;color:#69f0ae">「你已經通過我嘅考驗並收下 A 級秘寶啦！」</div>
                      <div style="font-size:12px;color:#cfd8dc;margin-top:4px">提示：擊碎沙漠入面發光嘅【🟣 秘石】，一樣會必掉隨機職業 A 級裝備！</div>
                    </div>
                  `
                  : `
                    <div class="gear-card" style="border-color:#e040fb;background:rgba(36,16,52,0.82);gap:10px">
                      <div style="display:flex;align-items:center;gap:10px">
                        <div style="font-size:34px">🧕</div>
                        <div>
                          <div style="font-weight:900;color:#ea80fc">沙海占星女・薩拉</div>
                          <div style="font-size:11.5px;color:#ffd54f">🎁 答中必送【隨機職業 A級裝備】×1</div>
                        </div>
                      </div>
                      <div style="font-size:14.5px;font-weight:800;color:#fff">${riddle.q}</div>
                      ${pickedWrong ? `<div style="font-size:12px;color:#ff8a80;font-weight:800">❌ 唔啱喎，再諗下再揀！</div>` : ''}
                      <div style="display:flex;flex-direction:column;gap:7px">
                        ${riddle.opts
                          .map(
                            (opt, idx) =>
                              `<button class="btn-soul" data-tent-ans="${idx}" style="text-align:left;padding:9px 12px;font-size:13px">${opt}</button>`
                          )
                          .join('')}
                      </div>
                    </div>
                  `
            }
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-tent-open-inv')?.addEventListener('click', () => this.openModal('inventory'));
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-tent-ans]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pick = Number(btn.dataset.tentAns);
        if (pick === riddle.ans) {
          const res = this.engine.claimDesertTentARankReward();
          this.syncHud();
          this.renderDesertTentModal(false, res.item);
        } else {
          this.renderDesertTentModal(true);
        }
      });
    });
  }

  private renderCoopModal(): void {
    const zh = this.isZh();
    const room = this.online.currentRoom;
    const isHost = Boolean(room && room.hostId === this.online.playerId);
    const doneChapters = getCompletedMainChaptersCount(this.engine.save);
    const isEditor = Boolean(this.engine.save.editorFreeRoam);
    const coopUnlocked = isEditor || isCoopRaidUnlocked(this.engine.save);
    const endgameUnlocked = isEditor || doneChapters >= 4;
    const coopLockMsg = getCoopLockReason(this.engine.save, zh ? 'zh' : 'en');
    const emotes = zh
      ? ['你好！', '組隊打副本！', '小心大招！', '幫手拉人！', 'GG 太強了！']
      : ['Hello!', 'Party up!', 'Watch AoE!', 'Revive me!', 'GG!'];

    const rosterHtml = `
      <div class="coop-section">
        <div class="coop-sec-title">🌐 ${zh ? `全服在線冒險者即時動向（所有人喺同一個大地圖各自做主線／支線任務，彼此即時可見！）` : 'Live Online World Roster (Everyone Sees Each Other Doing Main & Side Quests!)'}</div>
        <div class="online-roster-grid">
          ${
            this.online.roster.length === 0
              ? `<div class="coop-empty">${zh ? '正在同步線上伺服器… 當其他玩家上線時，會喺呢度同地圖上即時顯示佢哋位置同任務狀態！' : 'Syncing online server... Other players will appear live here and on your map!'}</div>`
              : this.online.roster
                  .map((p) => {
                    const zDef = ZONES[p.zone];
                    const clsZh = HERO_CLASSES[p.heroClass]?.nameZh ?? p.heroClass;
                    const isSelf = p.id === this.online.playerId;
                    return `
                      <div class="online-roster-card ${isSelf ? 'self' : ''}">
                        <div style="font-weight:900;color:${isSelf ? '#ffd54f' : '#e1f5fe'};font-size:12.5px">
                          ${isSelf ? '★ ' : '🟢 '}${p.name} <span style="color:#80d8ff;font-weight:700">Lv.${p.level} ${clsZh}</span>
                        </div>
                        <div style="font-size:11px;color:#b0bec5;margin-top:2px">
                          📍 ${zh ? zDef?.nameZh ?? p.zone : zDef?.name ?? p.zone} · <span style="color:#ffe082">${p.activityZh}</span>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    const lobbyBody = !coopUnlocked
      ? `
        ${rosterHtml}
        <div class="gear-card" style="border-color:#ff5252;background:rgba(56,14,22,0.72);padding:14px">
          <div style="font-size:15px;font-weight:900;color:#ff8a80">🔒 ${zh ? '組隊副本尚未解鎖！' : 'Co-op Raids Locked!'}</div>
          <div style="font-size:13px;color:#f5e9c8;margin-top:6px;line-height:1.55">${coopLockMsg}</div>
          <div style="font-size:12px;color:#80d8ff;margin-top:6px">${zh ? '提示：你而家已經同全服玩家在線同步！大家喺同一個大地圖各自推進主線／非主線任務都可以互相見到。打通第 2 章解鎖中階副本，打通全部 4 章主線即可組隊挑戰最高階【終局團本 III–V】！' : 'Tip: You already share the live world with all online players! Clear Chapter 2 for Mid Raids and all 4 Chapters for Endgame Raids III–V!'}</div>
          <button class="btn-continue" id="btn-open-story-from-coop" style="margin-top:10px;padding:8px;font-size:13px">${zh ? '📖 查看主線故事進度' : '📖 Open Story Journal'}</button>
        </div>
      `
      : !room
      ? `
        ${rosterHtml}
        <div class="coop-section">
          <div class="coop-sec-title">${zh ? `1. 組隊副本關卡（主線通關進度 ${doneChapters}/4 章 · 2–4 人同步團本）` : `1. Co-op Raid Dungeons (Story ${doneChapters}/4 · 2–4P Synced)`}</div>
          <div class="coop-dungeon-grid">
            ${COOP_DUNGEON_LIST.map((d) => {
              const lockedEndgame = d.tier === 'endgame' && !endgameUnlocked;
              const isS = d.grade === 'S';
              return `
              <div class="coop-dungeon-card ${this.selectedCoopDungeon === d.id ? 'selected' : ''} ${lockedEndgame ? 'locked' : ''}" data-sel-dungeon="${d.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                  <div class="coop-d-title">${zh ? d.nameZh : d.name}</div>
                  <span class="rarity-pill ${isS ? 'pill-legendary' : 'pill-epic'}">${isS ? (zh ? 'S級難度' : 'S-Rank') : (zh ? 'A級難度' : 'A-Rank')}</span>
                </div>
                <div class="coop-d-meta">${zh ? `建議 ${d.recLevel} 級 · 基礎血量 ${d.baseBossHp.toLocaleString()}` : `Rec Lv.${d.recLevel} · Base HP ${d.baseBossHp.toLocaleString()}`}</div>
                <div class="coop-d-reward">${zh ? d.rewardNoteZh : d.rewardNote}</div>
                <button class="btn-continue" style="padding:7px;font-size:12px;margin-top:6px${lockedEndgame ? ';opacity:0.45' : ''}" data-create-dungeon="${d.id}" ${lockedEndgame ? 'disabled' : ''}>
                  ${lockedEndgame ? (zh ? '🔒 需通關全部 4 章主線解鎖' : '🔒 Clear All 4 Story Chapters') : (zh ? '建立組隊房間' : 'Create Room')}
                </button>
              </div>
            `;
            }).join('')}
          </div>
        </div>

        <div class="coop-section">
          <div class="coop-sec-title">${zh ? '2. 加入朋友的組隊房間' : '2. Join Friend Party'}</div>
          <div class="coop-join-bar">
            <input class="coop-input" id="coop-code-input" maxlength="6" placeholder="${zh ? '輸入 4 位房號 (例: 4829)' : 'Enter 4-digit code'}" />
            <button class="btn-soul" id="btn-coop-join">${zh ? '加入房間' : 'Join'}</button>
          </div>
          ${this.coopErrorMsg ? `<div class="coop-err">${this.coopErrorMsg}</div>` : ''}
          <div class="coop-rooms-list">
            ${
              this.online.rooms.length === 0
                ? `<div class="coop-empty">${zh ? '目前未有公開組隊房間。你亦可以直接喺同一個地圖見到其他上線玩家！' : 'No open rooms yet. You already see other online players on the same map!'}</div>`
                : this.online.rooms
                    .map((r) => {
                      const d = COOP_DUNGEONS[r.dungeonId];
                      return `
                        <div class="coop-room-row">
                          <div>
                            <div style="font-weight:900;color:#ffd54f">#${r.code} · ${zh ? d.nameZh : d.name}</div>
                            <div style="font-size:11px;color:#b0bec5">${zh ? `隊長：${r.hostName} · ${r.memberCount}/${r.maxMembers} 人 · ${r.state === 'running' ? '激戰中' : '待機組隊'}` : `Host: ${r.hostName} · ${r.memberCount}/${r.maxMembers}`}</div>
                          </div>
                          <button class="btn-continue" style="padding:6px 12px;font-size:12px" data-join-code="${r.code}">
                            ${zh ? '一鍵加入' : 'Join'}
                          </button>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        </div>
      `
      : `
        <div class="coop-room-box">
          <div class="coop-room-top">
            <div>
              <div style="font-size:12px;color:#80d8ff">${zh ? '組隊副本房間（把房號交俾朋友即可組隊）' : 'Co-op Party Room (Share code with friends)'}</div>
              <div style="font-size:26px;font-weight:900;color:#ffd54f;letter-spacing:3px">#${room.code}</div>
            </div>
            <button class="btn-soul" id="btn-coop-leave">${zh ? '離開隊伍' : 'Leave'}</button>
          </div>
          <div class="coop-sec-title" style="margin-top:8px">${zh ? '選擇挑戰副本：' : 'Selected Raid Dungeon:'}</div>
          <div class="coop-dungeon-pills">
            ${COOP_DUNGEON_LIST.map(
              (d) => `
              <button class="btn-soul ${room.dungeonId === d.id ? 'active-pill' : ''}" data-switch-dungeon="${d.id}" ${isHost && room.state !== 'running' ? '' : 'disabled'}>
                ${zh ? d.nameZh : d.name}
              </button>
            `
            ).join('')}
          </div>
          <div class="coop-sec-title" style="margin-top:10px">${zh ? `隊伍成員（${room.members.length} / ${room.maxMembers}）：` : `Party (${room.members.length}/${room.maxMembers}):`}</div>
          <div class="coop-member-grid">
            ${room.members
              .map((m) => {
                const spr = getHeroSpriteUrl(m.heroClass, m.appearanceTier);
                return `
                  <div class="coop-member-card">
                    <img src="${spr}" class="coop-member-img" alt="" />
                    <div>
                      <div style="font-weight:900;color:#fff8e1">${m.name} ${m.id === room.hostId ? '👑' : ''}</div>
                      <div style="font-size:11px;color:#b3e5fc">Lv.${m.level} · HP ${m.hp}/${m.maxHp}</div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:12px">
            ${
              isHost
                ? `<button class="btn-continue" id="btn-coop-start" style="flex:1;padding:11px;font-size:15px">
                    ${zh ? '⚔ 全員出發進入組隊副本！' : '⚔ Launch Co-op Raid!'}
                  </button>`
                : `<div style="flex:1;text-align:center;color:#ffd54f;font-weight:800;padding:10px">${zh ? '等待隊長開啟副本傳送門…' : 'Waiting for Host to launch...'}</div>`
            }
          </div>
        </div>
      `;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:780px">
          <div class="modal-header">
            <div class="modal-title">
              ${zh ? '線上世界與組隊副本大廳' : 'Online World & Co-op Raid Lobby'}
              <span class="online-status-pill ${this.online.connected ? 'ok' : ''}">
                ${
                  this.online.connected
                    ? zh
                      ? `🟢 全服線上 ${this.online.onlineCount} 人 · 本圖 ${this.online.zoneCount} 人`
                      : `🟢 Online: ${this.online.onlineCount} · Zone: ${this.online.zoneCount}`
                    : zh
                      ? '⚪ 離線單人模式（自動重連中）'
                      : '⚪ Offline Solo'
                }
              </span>
            </div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="padding:12px">
            <div class="coop-profile-bar">
              <label style="font-size:12px;color:#d7ccc8">${zh ? '你的線上暱稱：' : 'Nickname:'}</label>
              <input class="coop-input" id="coop-nick-input" maxlength="14" value="${this.online.nickname}" />
              <button class="btn-soul" id="btn-save-nick">${zh ? '套用' : 'Save'}</button>
            </div>
            <div class="emote-row">
              <span style="font-size:11px;color:#b0bec5">${zh ? '同圖喊話：' : 'Emote:'}</span>
              ${emotes
                .map((txt) => `<button class="emote-chip" data-emote="${txt}">${txt}</button>`)
                .join('')}
            </div>
            ${lobbyBody}
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#btn-save-nick')?.addEventListener('click', () => {
      const inp = this.modalRoot.querySelector<HTMLInputElement>('#coop-nick-input');
      if (inp?.value.trim()) this.online.setNickname(inp.value.trim());
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-emote]').forEach((b) => {
      b.addEventListener('click', () => {
        const txt = b.dataset.emote || '';
        this.online.sendEmote(txt);
        this.engine.speeches.push({
          x: this.engine.px,
          y: this.engine.py - 56,
          text: txt,
          age: 0,
          maxAge: 3.0,
        });
        this.closeModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-create-dungeon]').forEach((b) => {
      b.addEventListener('click', () => {
        this.coopErrorMsg = '';
        this.selectedCoopDungeon = b.dataset.createDungeon as CoopDungeonId;
        this.online.createRoom(this.selectedCoopDungeon);
      });
    });
    this.modalRoot.querySelector('#btn-coop-join')?.addEventListener('click', () => {
      const inp = this.modalRoot.querySelector<HTMLInputElement>('#coop-code-input');
      const code = inp?.value.trim() || '';
      if (code) {
        this.coopErrorMsg = '';
        this.online.joinRoom(code);
      }
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-join-code]').forEach((b) => {
      b.addEventListener('click', () => {
        this.coopErrorMsg = '';
        this.online.joinRoom(b.dataset.joinCode || '');
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-switch-dungeon]').forEach((b) => {
      b.addEventListener('click', () => {
        this.online.setDungeon(b.dataset.switchDungeon as CoopDungeonId);
      });
    });
    this.modalRoot.querySelector('#btn-coop-leave')?.addEventListener('click', () => {
      this.online.leaveRoom();
      this.actions.onExitCoopDungeon();
    });
    this.modalRoot.querySelector('#btn-coop-start')?.addEventListener('click', () => {
      this.online.startCoop();
      this.closeModal();
    });
  }

  private renderTalentModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const heroPts = getTotalAvailableHeroPoints(e.save.level, e.save.heroPointsSpent);
    const wepPts = getTotalAvailableWeaponPoints(e.save.level, e.save.weaponPointsSpent);
    const nodes = getNodesForTab(this.activeTalentTab);
    const selected: TalentNodeDef =
      nodes.find((n) => n.id === this.selectedTalentId) || nodes[0];
    this.selectedTalentId = selected.id;

    const map = this.activeTalentTab === 'hero' ? e.save.heroPointsSpent : e.save.weaponPointsSpent;
    const selRank = map[selected.id] || 0;
    const canLearnSel = canLearnTalent(selected, e.save.level, e.save.heroPointsSpent, e.save.weaponPointsSpent);

    const tabs: Array<{ id: TalentTabId; label: string }> = [
      { id: 'hero', label: zh ? '英雄' : 'Hero' },
      { id: 'sword', label: zh ? '劍盾' : 'Sword' },
      { id: 'fire_staff', label: zh ? '火杖' : 'Staff' },
      { id: 'bow', label: zh ? '長弓' : 'Bow' },
      { id: 'axe', label: zh ? '巨斧' : 'Axe' },
    ];

    // Build SVG connector lines between parent -> child nodes matching SOUL's exact talent tree!
    const svgLines: string[] = [];
    for (const child of nodes) {
      for (const pid of child.parents) {
        const parent = nodes.find((x) => x.id === pid);
        if (!parent) continue;
        const x1 = (parent.col + 0.5) * 20;
        const y1 = (parent.tier - 0.5) * 25;
        const x2 = (child.col + 0.5) * 20;
        const y2 = (child.tier - 0.5) * 25;
        const active = (map[parent.id] || 0) > 0 && (map[child.id] || 0) > 0;
        const unlock = (map[parent.id] || 0) > 0;
        const stroke = active ? '#ffd54f' : unlock ? '#a48341' : '#3a345c';
        svgLines.push(
          `<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%" stroke="${stroke}" stroke-width="${active ? 3 : 2}" />`
        );
      }
    }
    const connectorSvg = `<svg class="talent-lines-svg" preserveAspectRatio="none">${svgLines.join('')}</svg>`;
    const tiers = [1, 2, 3, 4] as const;
    const gridHtml = tiers
      .map((tier) => {
        const cols = [0, 1, 2, 3, 4].map((col) => {
          const n = nodes.find((x) => x.tier === tier && x.col === col);
          if (!n) return `<div></div>`;
          const rk = map[n.id] || 0;
          const learnable = canLearnTalent(n, e.save.level, e.save.heroPointsSpent, e.save.weaponPointsSpent);
          const cls = [
            'talent-node',
            rk > 0 ? 'learned' : '',
            learnable ? 'learnable' : '',
            n.id === selected.id ? 'selected' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `
            <button class="${cls}" data-node="${n.id}" title="${zh ? n.nameZh : n.name}">
              ${iconHtml(n.icon, 28)}
              <span class="talent-rank">${rk}/${n.maxRank}</span>
            </button>
          `;
        });
        return `<div class="talent-row">${cols.join('')}</div>`;
      })
      .join('');

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal">
          <div class="modal-header">
            <div class="modal-title">${zh ? '天賦樹 · Talents（打怪升級取得天賦點）' : 'Talents (Earn Points from Mob XP)'}</div>
            <div class="modal-pills">
              <span class="stat-pill">Lv.${e.save.level}</span>
              <span class="stat-pill" style="border-color:#ffd54f">${zh ? '英雄點數' : 'Hero'}: ${heroPts}</span>
              <span class="stat-pill" style="border-color:#ffab00">${zh ? '武器點數' : 'Weapon'}: ${wepPts}</span>
              <span class="stat-pill" style="border-color:#40c4ff;color:#80d8ff">${zh ? `Boss 技能 ${Math.min(4, e.save.defeatedBosses.length)}/4` : `Boss Skills ${Math.min(4, e.save.defeatedBosses.length)}/4`}</span>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
          </div>
          <div class="talent-tabs">
            ${tabs
              .map((t) => {
                const spent = getTalentPointsSpentInTab(t.id, e.save.heroPointsSpent, e.save.weaponPointsSpent);
                return `<button class="talent-tab ${t.id === this.activeTalentTab ? 'active' : ''}" data-tab="${t.id}">${t.label} (${spent})</button>`;
              })
              .join('')}
          </div>
          <div class="talent-body">
            <div class="talent-grid-wrap">${connectorSvg}${gridHtml}</div>
            <div class="talent-detail">
              <div>
                <div>${iconHtml(selected.icon, 36)}</div>
                <div style="font-size:17px;font-weight:900;color:#ffd54f;margin-top:4px">${zh ? selected.nameZh : selected.name}</div>
                <div style="font-size:12px;color:#b0bec5;margin:4px 0">${zh ? `等級 ${selRank} / ${selected.maxRank}` : `Rank ${selRank} of ${selected.maxRank}`}</div>
                <div style="font-size:13px;color:#f5e9c8;line-height:1.5;margin-top:8px">${zh ? selected.summaryZh : selected.summary}</div>
                <div style="font-size:12px;color:${canLearnSel ? '#69f0ae' : '#90a4ae'};margin-top:10px">
                  ${
                    canLearnSel
                      ? zh
                        ? '點擊下方按鈕或再次點擊節點即可學習！'
                        : 'Click to learn!'
                      : selRank >= selected.maxRank
                        ? zh
                          ? '已達最高等級。'
                          : 'Max rank reached.'
                        : zh
                          ? '需要前置天賦或升級獲得點數。'
                          : 'Requires parent talent or available point.'
                  }
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px">
                <button class="btn-continue" id="btn-learn-node" ${canLearnSel ? '' : 'disabled style="opacity:0.45"'}>
                  ${zh ? '學習天賦 (+1)' : 'Learn Talent (+1)'}
                </button>
                <button class="btn-soul" id="btn-reset-tree">${zh ? '重置此分頁天賦' : 'Reset this tree'}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeTalentTab = b.dataset.tab as TalentTabId;
        const first = getNodesForTab(this.activeTalentTab)[0];
        if (first) this.selectedTalentId = first.id;
        this.renderTalentModal();
      });
    });

    const learnNode = (nodeId: string) => {
      const node = TALENT_NODES.find((x) => x.id === nodeId);
      if (!node) return;
      if (canLearnTalent(node, e.save.level, e.save.heroPointsSpent, e.save.weaponPointsSpent)) {
        const targetMap = node.tab === 'hero' ? e.save.heroPointsSpent : e.save.weaponPointsSpent;
        targetMap[node.id] = (targetMap[node.id] || 0) + 1;
        e.recomputeStats(true);
        this.actions.onSaveChanged();
        this.renderTalentModal();
      }
    };

    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-node]').forEach((b) => {
      b.addEventListener('click', () => {
        const nid = b.dataset.node!;
        if (this.selectedTalentId === nid) {
          learnNode(nid);
        } else {
          this.selectedTalentId = nid;
          this.renderTalentModal();
        }
      });
    });

    this.modalRoot.querySelector('#btn-learn-node')?.addEventListener('click', () => learnNode(selected.id));
    this.modalRoot.querySelector('#btn-reset-tree')?.addEventListener('click', () => {
      const targetMap = this.activeTalentTab === 'hero' ? e.save.heroPointsSpent : e.save.weaponPointsSpent;
      for (const n of getNodesForTab(this.activeTalentTab)) {
        delete targetMap[n.id];
      }
      e.recomputeStats(false);
      this.actions.onSaveChanged();
      this.renderTalentModal();
    });
  }

  private renderInventoryModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const editorUnlocked = Boolean(e.save.editorUnlocked);
    const wardrobeOpen = Boolean(editorUnlocked && e.save.storyProgress?.flags?.wardrobeUnlockAll);
    const s = e.stats;
    const slots = ['weapon', 'helmet', 'armor', 'belt', 'relic'] as const;
    // Class-authentic Equipment Slot Names (Mage = 兜帽／法袍, Archer = 遊俠冠／輕甲, Berserker = 覆面戰盔, Knight = 頭盔／板甲!)
    const classSlotNames: Record<HeroClassId, Record<EquipSlot, string>> = {
      knight: { weapon: '長劍', armor: '重板甲', belt: '重護腿', helmet: '頭盔', relic: '遺物' },
      berserker: { weapon: '戰斧', armor: '狂戰重鎧', belt: '狂戰靴', helmet: '覆面戰盔', relic: '遺物' },
      mage: { weapon: '法杖', armor: '法袍', belt: '法靴', helmet: '兜帽', relic: '遺物' },
      archer: { weapon: '長弓', armor: '遊俠輕甲', belt: '疾風戰靴', helmet: '遊俠冠飾', relic: '遺物' },
      priest: { weapon: '聖光權杖', armor: '大教堂聖袍', belt: '祝福戰靴', helmet: '天使聖冠', relic: '遺物' },
      assassin: { weapon: '暗影雙刃', armor: '夜行影衣', belt: '瞬步戰靴', helmet: '影王面甲', relic: '遺物' },
    };
    const slotNamesZh: Record<EquipSlot, string> = classSlotNames[e.save.heroClass] ?? classSlotNames.knight;

    const fmtStatChips = (it: GearItem) => {
      const eff = getEffectiveItemStats(it);
      const chips: string[] = [];
      if (eff.attack) chips.push(`<span class="stat-chip">⚔️+${eff.attack}</span>`);
      if (eff.maxHp) chips.push(`<span class="stat-chip">❤️+${eff.maxHp}</span>`);
      if (eff.armor) chips.push(`<span class="stat-chip">🛡️+${eff.armor}</span>`);
      if (eff.critChance) chips.push(`<span class="stat-chip">💥+${Math.round(eff.critChance * 100)}%</span>`);
      if (eff.moveSpeed) chips.push(`<span class="stat-chip">👟+${Math.round(eff.moveSpeed * 100)}%</span>`);
      if (eff.lifesteal) chips.push(`<span class="stat-chip">🩸+${Math.round(eff.lifesteal * 100)}%</span>`);
      if (eff.fireDamage) chips.push(`<span class="stat-chip">🔥+${eff.fireDamage}</span>`);
      if (eff.bowDamage) chips.push(`<span class="stat-chip">🏹+${eff.bowDamage}</span>`);
      return chips.join('');
    };

    const statBar = (icon: string, val: number, max: number, col: string, labelVal: string) => {
      const pct = Math.max(8, Math.min(100, Math.round((val / max) * 100)));
      return `
        <div style="display:flex;align-items:center;gap:6px;font-size:11px">
          <span style="width:20px;text-align:center">${icon}</span>
          <div style="flex:1;height:8px;border-radius:999px;background:rgba(255,255,255,0.1);overflow:hidden">
            <div style="width:${pct}%;height:100%;background:${col};border-radius:999px"></div>
          </div>
          <span style="width:44px;text-align:right;font-weight:800;color:#fff">${labelVal}</span>
        </div>
      `;
    };

    const rarityPill = (it: GearItem) =>
      `<span class="rarity-pill pill-${it.rarity}">${RARITY_TO_GRADE[it.rarity]}級</span>`;
    const itemPortrait = (it: { id: string; slot: GearItem['slot']; weaponType?: GearItem['weaponType']; rarity: GearItem['rarity'] }) => {
      const borderCol =
        it.rarity === 'legendary'
          ? '#ffd54f'
          : it.rarity === 'epic'
            ? '#e040fb'
            : it.rarity === 'rare'
              ? '#40c4ff'
              : it.rarity === 'uncommon'
                ? '#69f0ae'
                : '#90a4ae';
      return `<div style="width:52px;height:52px;flex-shrink:0;border-radius:10px;border:2px solid ${borderCol};background:radial-gradient(circle,rgba(255,255,255,0.14),rgba(12,10,24,0.92));display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px ${borderCol}44"><img src="${getItemIconUrl(it)}" alt="" style="width:44px;height:44px;object-fit:contain;image-rendering:pixelated" /></div>`;
    };
    const classIconMap: Record<HeroClassId, string> = {
      knight: '⚔️騎士專屬',
      mage: '🔮法師專屬',
      archer: '🏹弓手專屬',
      berserker: '🪓狂戰專屬',
      priest: '✝️牧師專屬',
      assassin: '🗡️刺客專屬',
    };
    const classTag = (it: GearItem) =>
      it.classReq
        ? `<span class="class-req-pill ${it.classReq === e.save.heroClass ? 'match' : 'mismatch'}">${classIconMap[it.classReq]}</span>`
        : `<span class="class-req-pill all">🌐通用</span>`;

    const filteredInv = e.save.inventory.filter((it) => {
      const slotOk = this.inventorySlotFilter === 'all' || it.slot === this.inventorySlotFilter;
      const gradeOk = this.inventoryGradeFilter === 'all' || it.rarity === this.inventoryGradeFilter;
      return slotOk && gradeOk;
    });

    const slotFilterBtns: Array<{ id: 'all' | EquipSlot; label: string }> = [
      { id: 'all', label: `全部(${e.save.inventory.length})` },
      { id: 'weapon', label: `⚔️${slotNamesZh.weapon}` },
      { id: 'armor', label: `🛡️${slotNamesZh.armor}` },
      { id: 'belt', label: `👢${slotNamesZh.belt}` },
      { id: 'helmet', label: `👑${slotNamesZh.helmet}` },
      { id: 'relic', label: '💎遺物' },
    ];
    const gradeFilterBtns: Array<{ id: 'all' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common'; label: string }> = [
      { id: 'all', label: '全稀有度' },
      { id: 'legendary', label: 'S級' },
      { id: 'epic', label: 'A級' },
      { id: 'rare', label: 'B級' },
      { id: 'uncommon', label: 'C級' },
      { id: 'common', label: 'D級' },
    ];

    const slotIcons: Record<EquipSlot, string> = {
      weapon: '⚔️',
      armor: '🛡️',
      belt: '👢',
      helmet: '👑',
      relic: '💎',
    };

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal">
          <div class="modal-header">
            <div class="modal-title">🎒 ${zh ? '角色裝備' : 'Gear'} · Lv.${e.save.level}</div>
            <div class="modal-pills">
              <span class="stat-pill">💰 ${e.save.gold}</span>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
          </div>
          <div class="modal-scroll">
            ${
              editorUnlocked
                ? `<div class="gear-card" style="border-color:${wardrobeOpen ? '#69f0ae' : '#ffd54f'};background:rgba(16,38,32,0.78);flex-direction:row;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px">
                    <div style="font-size:11.5px;font-weight:900;color:${wardrobeOpen ? '#69f0ae' : '#ffd54f'}">
                      ${wardrobeOpen ? '🛠️ Editor 全職業試穿已啟用' : '🔒 Editor 正常職業鎖定中'}
                    </div>
                    <div style="display:flex;gap:6px">
                      <button class="btn-continue" id="btn-wardrobe-stock" style="padding:4px 9px;font-size:11px">🎁 補齊全部裝備</button>
                      <button class="btn-soul" id="btn-wardrobe-toggle" style="padding:4px 9px;font-size:11px">${wardrobeOpen ? '🔒 恢復職業鎖定' : '🔓 暫時解鎖試穿'}</button>
                    </div>
                  </div>`
                : ''
            }
            <div class="gear-card" style="border-color:#40c4ff;background:rgba(16,22,42,0.9);flex-direction:row;align-items:center;gap:14px;flex-wrap:wrap">
              <canvas id="inv-hero-preview" width="156" height="156" style="width:124px;height:124px;border-radius:14px;border:2px solid #ffd54f;flex-shrink:0;image-rendering:pixelated"></canvas>
              <div style="flex:1;min-width:170px;display:flex;flex-direction:column;gap:5px">
                ${statBar('⚔️', s.attack, 420, 'linear-gradient(90deg,#ff7043,#ffd54f)', String(s.attack))}
                ${statBar('❤️', s.maxHp, 2400, 'linear-gradient(90deg,#e53935,#ff8a80)', String(s.maxHp))}
                ${statBar('🛡️', s.armor, 220, 'linear-gradient(90deg,#29b6f6,#80d8ff)', String(s.armor))}
                ${statBar('💥', Math.round(s.critChance * 100), 80, 'linear-gradient(90deg,#ab47bc,#ea80fc)', `${Math.round(s.critChance * 100)}%`)}
                ${statBar('👟', Math.round((s.moveSpeed / 220) * 100), 160, 'linear-gradient(90deg,#26a69a,#69f0ae)', `${Math.round(s.moveSpeed)}`)}
                <div style="display:flex;gap:5px;margin-top:2px;flex-wrap:wrap">
                  ${slots
                    .map((sl) => {
                      const eq = e.save.equipped[sl];
                      const gd = eq ? RARITY_TO_GRADE[eq.rarity] : '—';
                      const col = eq ? GRADE_META[RARITY_TO_GRADE[eq.rarity]].color : '#607d8b';
                      return `<span style="font-size:11px;font-weight:900;padding:2px 6px;border-radius:6px;border:1px solid ${col};color:${col};background:rgba(0,0,0,0.45)" title="${sl === 'relic' ? '僅面板生效（戰鬥隱藏）' : '戰鬥實景顯示'}">${slotIcons[sl]}${gd}</span>`;
                    })
                    .join('')}
                </div>
              </div>
            </div>
            ${(() => {
              const syn = getActiveBuildSynergy(e.save);
              const hasWep = Boolean(e.save.equipped.weapon && e.save.equipped.weapon.rarity !== 'common');
              const hasArm = Boolean(e.save.equipped.armor && e.save.equipped.armor.rarity !== 'common');
              const hasBlt = Boolean(e.save.equipped.belt && e.save.equipped.belt.rarity !== 'common');
              const hasHlm = Boolean(e.save.equipped.helmet && e.save.equipped.helmet.rarity !== 'common');
              const setCount = [hasWep, hasArm, hasBlt, hasHlm].filter(Boolean).length;
              const step = (ok: boolean, ico: string, lbl: string) =>
                `<div style="flex:1;min-width:68px;text-align:center;padding:5px 4px;border-radius:8px;border:1px solid ${ok ? '#69f0ae' : '#455a64'};background:${ok ? 'rgba(20,66,42,0.55)' : 'rgba(18,18,30,0.6)'};font-size:11px;font-weight:800;color:${ok ? '#69f0ae' : '#90a4ae'}">${ok ? '✅' : ico} ${lbl}</div>`;
              return `
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  <span style="font-size:11.5px;font-weight:900;color:#ffd54f">👑 ${setCount}/4</span>
                  ${step(hasWep, '🐓', '武器')}
                  ${step(hasArm, '🌳', '戰甲')}
                  ${step(hasBlt, '🪲', '護腿')}
                  ${step(hasHlm, '🐕', '頭冠')}
                  ${syn.bonusesZh.length > 0 ? `<span style="font-size:11px;color:#69f0ae;font-weight:800">✨×${syn.bonusesZh.length}</span>` : ''}
                </div>
              `;
            })()}
            <div class="gear-grid">
              ${slots
                .map((sl) => {
                  const it = e.save.equipped[sl];
                  if (!it) {
                    return `<div class="gear-card" style="padding:8px"><div style="font-size:11px;color:#78909c">${slotIcons[sl]} ${zh ? slotNamesZh[sl] : sl.toUpperCase()} · 空</div></div>`;
                  }
                  return `
                    <div class="gear-card card-rarity-${it.rarity}" style="padding:8px" title="${zh ? it.descriptionZh : it.description}">
                      <div style="display:flex;gap:9px;align-items:center">
                        ${itemPortrait(it)}
                        <div style="flex:1;min-width:0">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap">
                            <span style="font-size:10.5px;color:#b0bec5">${slotIcons[sl]}${sl === 'relic' ? ' (隱藏)' : ''} ${it.upgradeLevel > 0 ? `+${it.upgradeLevel}` : ''}</span>
                            <div style="display:flex;gap:4px">${rarityPill(it)}${classTag(it)}</div>
                          </div>
                          <div class="rarity-${it.rarity}" style="font-weight:900;font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${zh ? it.nameZh : it.name}</div>
                          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px;font-size:10.5px;color:#ffe082">${fmtStatChips(it)}</div>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
                <div style="font-size:12.5px;font-weight:900;color:#ffd54f">🎒 ${filteredInv.length}/${e.save.inventory.length}</div>
                <div class="inv-filter-row">
                  ${slotFilterBtns
                    .map(
                      (f) =>
                        `<button class="emote-chip ${this.inventorySlotFilter === f.id ? 'active-chip' : ''}" data-inv-slot="${f.id}">${f.label}</button>`
                    )
                    .join('')}
                </div>
              </div>
              <div class="inv-filter-row" style="justify-content:flex-end">
                ${gradeFilterBtns
                  .map(
                    (f) =>
                      `<button class="emote-chip ${this.inventoryGradeFilter === f.id ? 'active-chip' : ''}" data-inv-grade="${f.id}">${f.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="gear-grid">
              ${
                filteredInv.length === 0
                  ? `<div style="color:#90a4ae;font-size:12px">📭 空</div>`
                  : filteredInv
                      .map((it) => {
                        const wrongClass = Boolean(!wardrobeOpen && it.classReq && it.classReq !== e.save.heroClass);
                        const sellGold = getItemSellValue(it);
                        return `
                    <div class="gear-card card-rarity-${it.rarity}" style="padding:8px" title="${zh ? it.descriptionZh : it.description}">
                      <div style="display:flex;gap:9px;align-items:center">
                        ${itemPortrait(it)}
                        <div style="flex:1;min-width:0">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap">
                            ${rarityPill(it)}
                            ${classTag(it)}
                          </div>
                          <div class="rarity-${it.rarity}" style="font-weight:900;font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${zh ? it.nameZh : it.name} ${it.upgradeLevel > 0 ? `+${it.upgradeLevel}` : ''}</div>
                          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px;font-size:10.5px;color:#ffe082">${fmtStatChips(it)}</div>
                        </div>
                      </div>
                      <div style="display:flex;gap:6px;margin-top:5px">
                        <button class="btn-soul" data-equip="${it.uid}" style="flex:1;padding:5px;font-size:11.5px${wrongClass ? ';opacity:0.45' : ''}" ${wrongClass ? 'disabled' : ''}>
                          ${wrongClass ? '🔒 專屬鎖定' : '✅ 裝備'}
                        </button>
                        <button class="btn-soul" data-sell="${it.uid}" style="border-color:#8d6e63;color:#ffcc80;padding:5px 8px;font-size:11px">
                          💰+${sellGold}
                        </button>
                      </div>
                    </div>
                  `;
                      })
                      .join('')
              }
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#btn-wardrobe-stock')?.addEventListener('click', () => {
      e.enableTemporaryTryOnWardrobe();
      this.renderInventoryModal();
    });
    this.modalRoot.querySelector('#btn-wardrobe-toggle')?.addEventListener('click', () => {
      e.setWardrobeUnlockAll(!wardrobeOpen);
      this.renderInventoryModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-inv-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        this.inventorySlotFilter = b.dataset.invSlot as 'all' | EquipSlot;
        this.renderInventoryModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-inv-grade]').forEach((b) => {
      b.addEventListener('click', () => {
        this.inventoryGradeFilter = b.dataset.invGrade as
          | 'all'
          | 'legendary'
          | 'epic'
          | 'rare'
          | 'uncommon'
          | 'common';
        this.renderInventoryModal();
      });
    });
    const previewEl = this.modalRoot.querySelector<HTMLCanvasElement>('#inv-hero-preview');
    if (previewEl) this.actions.onRenderHeroPreview?.(previewEl);
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) => {
      b.addEventListener('click', () => {
        e.equipItem(b.dataset.equip!);
        this.renderInventoryModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((b) => {
      b.addEventListener('click', () => {
        e.sellItem(b.dataset.sell!);
        this.renderInventoryModal();
      });
    });
  }

  private renderForgeModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const items = Object.values(e.save.equipped).filter((x): x is GearItem => Boolean(x));

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal">
          <div class="modal-header">
            <div class="modal-title">⚒️ ${zh ? '營地鍛造與補給 · Camp Forge' : 'Camp Forge & Supplies'}</div>
            <div class="modal-pills">
              <span class="stat-pill">💰 ${e.save.gold}</span>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
          </div>
          <div class="modal-scroll">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn-soul" id="buy-pot">🧪 ×3 · 60g</button>
              <button class="btn-soul" id="buy-leg">🍗 ×5 · 80g</button>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-top:8px">
              <div style="font-size:12.5px;font-weight:900;color:#80d8ff">🏪 職業道具坊（D ➜ S）</div>
              <div class="inv-filter-row">
                ${(['knight', 'mage', 'archer', 'berserker', 'priest', 'assassin'] as HeroClassId[])
                  .map((cid) => {
                    const viewing = (this.shopViewClass ?? e.save.heroClass) === cid;
                    const clsName = HERO_CLASSES[cid]?.nameZh ?? cid;
                    return `<button class="emote-chip ${viewing ? 'active-chip' : ''}" data-shop-class="${cid}">${cid === e.save.heroClass ? '★ ' : ''}${clsName}</button>`;
                  })
                  .join('')}
              </div>
            </div>
            <div class="gear-grid">
              ${(CLASS_GRADE_SHOP_CATALOG[this.shopViewClass ?? e.save.heroClass] ?? [])
                .map((offer) => {
                  const tpl = ITEM_TEMPLATES[offer.templateId];
                  if (!tpl) return '';
                  const gm = GRADE_META[offer.grade];
                  const viewCls = this.shopViewClass ?? e.save.heroClass;
                  const wrongClass = viewCls !== e.save.heroClass;
                  const owned =
                    e.save.inventory.some((x) => x.id === offer.templateId) ||
                    Object.values(e.save.equipped).some((x) => x?.id === offer.templateId);
                  const canAfford = e.save.gold >= offer.price;
                  const statBits: string[] = [];
                  if (tpl.stats.attack) statBits.push(`⚔️+${tpl.stats.attack}`);
                  if (tpl.stats.maxHp) statBits.push(`❤️+${tpl.stats.maxHp}`);
                  if (tpl.stats.armor) statBits.push(`🛡️+${tpl.stats.armor}`);
                  if (tpl.stats.fireDamage) statBits.push(`🔥+${tpl.stats.fireDamage}`);
                  if (tpl.stats.bowDamage) statBits.push(`🏹+${tpl.stats.bowDamage}`);
                  if (tpl.stats.critChance) statBits.push(`💥+${Math.round(tpl.stats.critChance * 100)}%`);
                  if (tpl.stats.lifesteal) statBits.push(`🩸+${Math.round(tpl.stats.lifesteal * 100)}%`);
                  return `
                    <div class="gear-card card-rarity-${tpl.rarity}" style="padding:8px" title="${zh ? tpl.descriptionZh : tpl.description}">
                      <div style="display:flex;gap:10px;align-items:center">
                        <div style="width:54px;height:54px;flex-shrink:0;border-radius:10px;border:2px solid ${gm.color};background:radial-gradient(circle,rgba(255,255,255,0.16),rgba(12,10,24,0.94));display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px ${gm.color}55">
                          <img src="${getItemIconUrl(tpl)}" alt="" style="width:46px;height:46px;object-fit:contain;image-rendering:pixelated" />
                        </div>
                        <div style="flex:1;min-width:0">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                            <span class="rarity-pill pill-${tpl.rarity}">${gm.labelZh}</span>
                            <span style="font-size:11px;color:#ffd54f;font-weight:800">💰${offer.price}</span>
                          </div>
                          <div class="rarity-${tpl.rarity}" style="font-weight:900;font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${zh ? tpl.nameZh : tpl.name}</div>
                          <div style="font-size:10.5px;color:#ffe082;margin-top:2px">${statBits.join(' ')}</div>
                        </div>
                      </div>
                      <button class="${owned || wrongClass ? 'btn-soul' : 'btn-continue'}" style="padding:5px;font-size:11px;margin-top:5px" data-buy-grade-item="${offer.templateId}" data-buy-price="${offer.price}" ${owned || wrongClass || !canAfford ? 'disabled style="opacity:0.48"' : ''}>
                        ${wrongClass ? '🔒 限該職業' : owned ? '✅ 已擁有' : canAfford ? `💰 ${offer.price}g 購買` : `💰 ${offer.price}g`}
                      </button>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div style="font-size:12.5px;font-weight:900;color:#ffd54f;margin-top:8px">⚒️ 鍛造強化（最高 +10 · 重複裝備可吞噬直升！）</div>
            <div class="gear-grid">
              ${items
                .map((it) => {
                  const isStarter = it.rarity === 'common';
                  const cost = 180 + it.upgradeLevel * 220;
                  const maxed = it.upgradeLevel >= 10;
                  const dupCount = e.save.inventory.filter((x) => x.id === it.id && x.uid !== it.uid).length;
                  return `
                    <div class="gear-card">
                      <div style="display:flex;gap:10px;align-items:center">
                        <div style="width:46px;height:46px;flex-shrink:0;border-radius:8px;border:2px solid #ffd54f66;background:rgba(12,10,24,0.9);display:flex;align-items:center;justify-content:center">
                          <img src="${getItemIconUrl(it)}" alt="" style="width:40px;height:40px;object-fit:contain;image-rendering:pixelated" />
                        </div>
                        <div style="min-width:0">
                          <div class="rarity-${it.rarity}" style="font-weight:900;font-size:13px">${zh ? it.nameZh : it.name} ${it.upgradeLevel > 0 ? `+${it.upgradeLevel}` : ''}</div>
                          <div style="font-size:10.5px;color:#80d8ff">${it.upgradeLevel}/10 · 重複件：${dupCount}</div>
                        </div>
                      </div>
                      <div style="display:flex;gap:5px;margin-top:5px">
                        <button class="btn-continue" style="flex:1;padding:6px;font-size:11px" data-forge="${it.uid}" ${isStarter || maxed || e.save.gold < cost ? 'disabled style="opacity:0.45"' : ''}>
                          ${isStarter ? '🔒 初裝' : maxed ? 'MAX (+10)' : `💰 ${cost}g +1`}
                        </button>
                        ${
                          dupCount > 0 && !maxed
                            ? `<button class="btn-continue" style="flex:1;padding:6px;font-size:11px;background:linear-gradient(180deg,#ff7043,#bf360c)" data-fuse-dup="${it.uid}" ${e.save.gold < 60 ? 'disabled style="opacity:0.45"' : ''}>🔥 吞噬重複 +1 (60g)</button>`
                            : ''
                        }
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#buy-pot')?.addEventListener('click', () => {
      if (e.save.gold >= 60) {
        e.save.gold -= 60;
        e.save.potions += 3;
        this.actions.onSaveChanged();
        this.renderForgeModal();
      }
    });
    this.modalRoot.querySelector('#buy-leg')?.addEventListener('click', () => {
      if (e.save.gold >= 80) {
        e.save.gold -= 80;
        e.save.chickenLegs += 5;
        this.actions.onSaveChanged();
        this.renderForgeModal();
      }
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-shop-class]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.shopViewClass = btn.dataset.shopClass as HeroClassId;
        this.renderForgeModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-buy-grade-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.buyGradeItem!;
        const price = Number(btn.dataset.buyPrice || 0);
        if (e.buyClassGradeItem(tid, price)) {
          this.actions.onSaveChanged();
          this.syncHud();
          this.renderForgeModal();
        }
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-forge]').forEach((b) => {
      b.addEventListener('click', () => {
        e.forgeUpgradeItem(b.dataset.forge!);
        this.renderForgeModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-fuse-dup]').forEach((b) => {
      b.addEventListener('click', () => {
        e.fuseDuplicateItem(b.dataset.fuseDup!);
        this.renderForgeModal();
      });
    });
  }

  private renderBrambleModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const curStage = getCurrentStoryStage(e.save);
    const sp = e.save.storyProgress;
    const trackedId = sp?.trackedSideQuestId ?? null;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:650px;border-color:#e0b65c">
          <div class="modal-header">
            <div class="modal-title">🧙 Bramble · ${zh ? '灰木營地任務引路人' : 'Ashwood Quest Guide'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="font-size:13.5px;line-height:1.58">
            <div class="gear-card" style="border-color:#ffd54f;background:rgba(46,34,18,0.75)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <div style="font-size:11.5px;color:#ffd54f;font-weight:900">✦ ${zh ? '當前主線進度（金色箭嘴自動指引）' : 'ACTIVE MAIN STORY (Auto Golden Arrow)'}</div>
                <div style="display:flex;gap:6px">
                  <button class="btn-soul" id="btn-open-story-b" style="padding:4px 9px;font-size:11.5px">${zh ? '📖 完整日誌與聖紋' : '📖 Story Journal'}</button>
                  <button class="btn-soul" id="btn-open-forge" style="padding:4px 9px;font-size:11.5px">${zh ? '⚒️ 鍛造' : '⚒️ Forge'}</button>
                </div>
              </div>
              <div style="font-weight:900;color:#fff8e1;font-size:14.5px;margin-top:4px">
                ${curStage ? (zh ? curStage.titleZh : curStage.title) : zh ? '👑 四章主線全數通關！' : '👑 All 4 Chapters Complete!'}
              </div>
              ${
                curStage
                  ? `<div style="font-size:12px;color:#f5e9c8;margin-top:3px">${zh ? curStage.storyTextZh : curStage.storyText}</div>`
                  : ''
              }
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:8px;flex-wrap:wrap">
              <div style="font-weight:900;color:#80d8ff;font-size:14px">📜 ${zh ? '營地非主線委託（需手動接取・接取後開啟青紫色箭嘴指引！）' : 'Optional Multi-Stage Quests (Accept to Enable Guidance Arrow)'}</div>
            </div>

            ${CAMP_SIDE_QUEST_LIST.map((cq) => {
              const unlocked = isCampQuestUnlocked(e.save, cq);
              const active = Boolean(sp?.activeCampQuests?.includes(cq.id));
              const done = Boolean(sp?.completedCampQuests?.includes(cq.id));
              const stInfo = getActiveCampStage(e.save, cq.id);
              const prog = getCampStageProgress(e.save, cq.id);
              const isTracked = trackedId === cq.id && active && !done;

              if (!unlocked && !active && !done) {
                const reqText =
                  cq.unlockReq.kind === 'met_npc' || cq.unlockReq.kind === 'chapters'
                    ? zh
                      ? cq.unlockReq.reqLabelZh
                      : cq.unlockReq.reqLabelEn
                    : '';
                return `
                  <div class="gear-card" style="border-color:#3b3350;opacity:0.62">
                    <div style="font-weight:900;color:#90a4ae;font-size:13.5px">🔒 ${zh ? cq.titleZh : cq.title}（${zh ? `共 ${cq.stages.length} 階段` : `${cq.stages.length} Stages`}）</div>
                    <div style="font-size:12px;color:#b0bec5;margin-top:3px">${zh ? `解鎖條件：${reqText}` : `Unlock: ${reqText}`}</div>
                  </div>
                `;
              }

              return `
                <div class="gear-card" style="border-color:${done ? '#69f0ae' : isTracked ? '#80d8ff' : active ? '#b388ff' : '#7b6b96'};background:${done ? 'rgba(20,44,30,0.68)' : 'rgba(26,20,44,0.78)'}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                    <div style="font-weight:900;color:${done ? '#69f0ae' : '#e1bee7'};font-size:14px">
                      ${done ? '✅ ' : active ? '◈ ' : '📜 '}${zh ? cq.titleZh : cq.title}
                      <span style="font-size:11.5px;color:#80d8ff;font-weight:700">（${
                        done
                          ? zh
                            ? '已完成'
                            : 'Completed'
                          : active && stInfo
                            ? zh
                              ? `階段 ${stInfo.index + 1}/${stInfo.total}`
                              : `Stage ${stInfo.index + 1}/${stInfo.total}`
                            : zh
                              ? `共 ${cq.stages.length} 階段`
                              : `${cq.stages.length} Stages`
                      }）</span>
                    </div>
                    <div style="font-size:11px;color:#ffe082">💰 ${cq.rewardGold}g · ⭐ ${cq.rewardXp} XP</div>
                  </div>
                  <div style="font-size:12.5px;color:#f3e5f5;margin-top:4px">
                    ${
                      done
                        ? zh
                          ? '你已經完成此系列委託，布蘭布爾對你萬分感激！'
                          : 'You have completed all stages of this quest!'
                        : active && stInfo
                          ? `<b style="color:#80d8ff">${zh ? stInfo.stage.titleZh : stInfo.stage.title}</b><br/><span style="color:#cfd8dc">${stInfo.stage.summaryZh}（${prog.current}/${prog.required}）</span>`
                          : cq.pitchZh
                    }
                  </div>
                  <div style="display:flex;gap:8px;margin-top:7px;flex-wrap:wrap">
                    ${
                      done
                        ? ''
                        : active
                          ? `<button class="${isTracked ? 'btn-continue' : 'btn-soul'}" data-track-camp="${isTracked ? '' : cq.id}" style="padding:6px 12px;font-size:12px">${isTracked ? (zh ? '🎯 青紫箭嘴指引中（點擊關閉）' : '🎯 Arrow Active (Tap to Hide)') : (zh ? '🎯 開啟青紫箭嘴指引' : '🎯 Follow Arrow')}</button>`
                          : `<button class="btn-continue" data-accept-camp="${cq.id}" style="padding:7px 14px;font-size:12.5px">${zh ? '📜 接取任務（開啟箭嘴指引）' : '📜 Accept Quest'}</button>`
                    }
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-b')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#btn-open-forge')?.addEventListener('click', () => this.openModal('forge'));
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-accept-camp]').forEach((b) => {
      b.addEventListener('click', () => {
        const cid = b.dataset.acceptCamp as CampSideQuestId;
        if (this.engine.acceptCampSideQuest(cid)) {
          this.renderBrambleModal();
        }
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-track-camp]').forEach((b) => {
      b.addEventListener('click', () => {
        const val = b.dataset.trackCamp;
        this.engine.setTrackedSideQuest(val ? (val as AnySideQuestId) : null);
        this.renderBrambleModal();
      });
    });
  }

  private renderBountyModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    const list = [
      {
        id: 'chicken_king',
        name: zh ? '第 1 關 Boss：巨雞王（建議 10 級）' : 'Boss #1: The Big Cock (Rec Lv.10)',
        mech: zh ? '機制：2 條滿血形態・護衛小雞擋招＋母雞防禦+50%・二階雙重金光波＋狂暴俯衝' : '2 Full Bars · Guard chicks +50% DEF · Phase 2 Twin Shockwave & Dive',
        reward: zh ? '唯一掉落【專屬進階武器】＋解鎖長按大招' : 'Drops 1x Class Weapon + Hold Skill',
      },
      {
        id: 'frost_knight',
        name: zh ? '隱藏監牢 ①：霜刃騎士・瓦爾格（建議 14 級）' : 'Evergaol I: Frost Knight Varg (Rec Lv.14)',
        mech: zh ? '位置：第一地圖東面枯寒荒原 · 1v1 寒霜瞬步決鬥・二階暴風雪冰環' : 'Map 1 East Withered Steppe · 1v1 Frost Duel',
        reward: zh ? '掉落【永霜護符】＋解鎖骨灰【永霜騎士】＋【珍珠泡狀露滴】' : 'Frost Talisman + Frostguard Knight Ash + Bubbletear',
      },
      {
        id: 'tree_king',
        name: zh ? '第 2 關 Boss：古樹王（建議 15 級）' : 'Boss #2: Grandfather Gnarl (Rec Lv.15)',
        mech: zh ? '機制：綠樹守衛破盾＋回血・巨拳安全道・二階陰陽雙向血櫻螺旋彈幕' : 'Guardian Shield · Safe-Lane Fists · Phase 2 Twin Spiral',
        reward: zh ? '唯一掉落【專屬戰甲上衣】＋解鎖三段終結技' : 'Drops 1x Chest Armor + Combo Finisher',
      },
      {
        id: 'sea_serpent',
        name: zh ? '隱藏神殿：水之神殿・海龍王（建議 18 級）' : 'Hidden Temple: Thalassyr (Rec Lv.18)',
        mech: zh ? '位置：第一地圖西南翡翠湖畔 · 點亮 3 座水盤升橋・二階連環海嘯' : 'Map 1 SW Emerald Lake · 3-Dial Bridge Puzzle',
        reward: zh ? '掉落遺物【深淵海神寶珠】＋解鎖骨灰【永霜騎士】＋戰灰【居合・隙月斬】' : 'Abyssal Pearl Relic + Knight Ash + Moonveil',
      },
      {
        id: 'beetle_king',
        name: zh ? '第 3 關 Boss：巨角甲蟲王（建議 20 級）' : 'Boss #3: Goliathorn (Rec Lv.20)',
        mech: zh ? '機制：正面硬甲彈刀・引誘撞石柱破甲暈眩 3.5 秒・二階連環二段狂牛衝鋒' : 'Frontal Armor · Bait Charge into Pillars -> 2x Stun',
        reward: zh ? '主線套裝 3/4【神殿護腿戰靴】＋解鎖戰灰【獅子斬】' : 'Main Set 3/4 Greaves + Lion\'s Claw',
      },
      {
        id: 'crypt_warden',
        name: zh ? '隱藏地下城：英靈地下墓地・黑刃守墓王（建議 22 級）' : "Hero's Catacomb: Crypt Warden (Rec Lv.22)",
        mech: zh ? '位置：第三地圖南面白骨墓場 · 穿越火牆陷阱・二階八方冥骨地刺＋連環魂波' : 'Map 3 South Bone Graveyard · Flame Traps & Tomb Boss',
        reward: zh ? '掉落遺物【冥鐵聖紋遺物】＋解鎖傳說骨灰【仿身淚滴】＋【帶火破露滴】' : 'Crypt Relic + Mimic Tear Ash + Flame Tear',
      },
      {
        id: 'cerberus',
        name: zh ? '第 4 關最終 Boss：三頭地獄犬（建議 25 級）' : 'Final Boss #4: Cerberus (Rec Lv.25)',
        mech: zh ? '機制：三首輪換【🔥 烈焰 ➜ ⚡ 天雷 ➜ 💀 冥魂吸扯】・二階三首齊鳴終極技' : '3-Head Rotation + Phase 2 Tri-Head Cataclysm!',
        reward: zh ? '主線套裝 4/4【傳說頭冠】➔ 集齊滿套解鎖選角右圖完整終極外觀！' : 'Main Set 4/4 Legend Crown -> Full Evolved Appearance!',
      },
      {
        id: 'blood_lord',
        name: zh ? '終局隱藏監牢 ②：鮮血君王・莫格爾（建議 28 級）' : 'Endgame Evergaol II: Blood Lord Moghr (Rec Lv.28)',
        mech: zh ? '位置：第四地圖北面蒼白劍塚 · 超高難度二階【NIHIL 鮮血三連跳躍血波】！' : 'Map 4 North Pale Ash · Phase 2 Triple NIHIL Waves!',
        reward: zh ? '掉落終極魔印【鮮血君王的歡愉】＋解鎖【仿身淚滴】！' : 'Blood Lord Sigil + Mimic Tear Ash!',
      },
    ];
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:580px">
          <div class="modal-header">
            <div class="modal-title">📜 ${zh ? '營地懸賞佈告欄 · Boss 順序攻略' : 'Camp Bounty Board (Ordered Bosses)'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div style="font-size:12px;color:#80d8ff;margin-bottom:4px">
              ${zh ? '⚔ Boss 必須依【1 ➜ 2 ➜ 3 ➜ 4】順序攻略！等級高過建議等級 5 級較易正常通關，越級挑戰可憑「完美閃避反擊」破防！' : '⚔ Defeat Bosses in strict 1 -> 2 -> 3 -> 4 order! Level +5 above Recommended for normal victory, or master Perfect Dodge Counters!'}
            </div>
            ${list
              .map((b) => {
                const done = e.save.defeatedBosses.includes(b.id as never);
                return `
                  <div class="gear-card" style="flex-direction:row;justify-content:space-between;align-items:center;gap:10px">
                    <div>
                      <div style="font-weight:900;color:${done ? '#69f0ae' : '#ffd54f'}">${done ? '✅ ' : '🎯 '}${b.name}</div>
                      <div style="font-size:11.5px;color:#ffe082;margin-top:2px">${b.mech}</div>
                      <div style="font-size:11.5px;color:#cfd8dc;margin-top:2px">${zh ? '懸賞戰利品' : 'Reward'}: ${b.reward}</div>
                    </div>
                    <span class="stat-pill">${done ? (zh ? '已討伐' : 'SLAIN') : (zh ? '懸賞中' : 'WANTED')}</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
  }

  public showMonumentModal(mon: LoreMonumentDef): void {
    const zh = this.isZh();
    this.activeModal = 'monument';
    this.largeMapCanvas = null;
    this.modalRoot.innerHTML = `
      <div class="rpg-dlg-backdrop" data-ui="true">
        <div class="rpg-dlg-card" style="border-color:#ffd54f;max-width:580px">
          <div class="rpg-dlg-head">
            <div class="rpg-dlg-ava" style="border-color:#ffd54f">🗿</div>
            <div class="rpg-dlg-speaker">
              <div class="rpg-dlg-name" style="color:#ffd54f">${zh ? mon.titleZh : mon.titleEn}</div>
              <div class="rpg-dlg-role">${zh ? '古戰場劍碑銘文 · 已收錄至【📖 故事日誌】' : 'Ancient Sword Monument · Recorded in Lore Codex'}</div>
            </div>
            <button class="btn-close" id="mon-close">✕</button>
          </div>
          <div class="rpg-dlg-body" style="white-space:pre-line;font-style:italic;color:#fff3c4">${zh ? mon.epitaphZh : mon.epitaphEn}</div>
          <div class="rpg-dlg-foot">
            <button class="btn-continue" id="mon-ok" style="padding:8px 20px;font-size:14px">${zh ? '銘記於心 ▸' : 'Remember ▸'}</button>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#mon-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#mon-ok')?.addEventListener('click', () => this.closeModal());
  }

  private renderGraceModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    ensureEldenExpansion(e.save);
    ensureSteamUpgrades(e.save);
    const maxFlasks = getMaxGraceFlasks(e.save);
    const seedCount = e.save.goldenSeeds?.length ?? 0;
    const freeRoam = Boolean(e.save.editorFreeRoam);
    const mix = e.save.physickMix!;
    const activeAow = e.save.equippedAshOfWar ?? 'aow_default';

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:660px">
          <div class="modal-header">
            <div class="modal-title">🔥 ${zh ? '賜福祭壇 · 骨灰召喚・靈藥調配・黃金種子' : 'Site of Grace · Spirit Ashes, Physick & Golden Seeds'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div class="gear-card" style="border-color:#ffd54f;background:rgba(44,30,14,0.75);flex-direction:row;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <div style="font-weight:900;color:#ffd54f;font-size:14px">🌱 ${zh ? `黃金種子強化聖杯瓶（已收集 ${seedCount}/${GOLDEN_SEED_NODES.length} 粒）` : `Golden Seeds (${seedCount}/${GOLDEN_SEED_NODES.length})`}</div>
                <div style="font-size:11.5px;color:#ffe082;margin-top:2px">${zh ? `現時賜福補滿紅水上限：${maxFlasks} 支（每粒種子 +2 支上限・+8% 回血量，散落 4 大地圖秘境！）` : `Current Grace Flask cap: ${maxFlasks} (+2 max & +8% heal per seed)`}</div>
              </div>
              <button class="btn-continue" id="btn-grace-rest" style="padding:7px 14px;font-size:12.5px">🔥 ${zh ? '立即賜福休息' : 'Rest at Grace'}</button>
            </div>

            <div class="gear-card" style="border-color:#ffab40;background:rgba(40,22,14,0.78)">
              <div style="font-weight:900;color:#ffd54f;font-size:14px">⚔️ ${zh ? '戰灰系統（自由替換武器長按大招，打造專屬流派！）' : 'Ashes of War (Swap Your Hold-Attack Weapon Skill!)'}</div>
              <div class="gear-grid" style="margin-top:6px">
                ${ASH_OF_WAR_LIST.map((aow) => {
                  const unlocked = freeRoam || Boolean(e.save.unlockedAshesOfWar?.includes(aow.id));
                  const equipped = activeAow === aow.id;
                  return `
                    <div class="gear-card" style="border-color:${equipped ? aow.color : unlocked ? '#6d5842' : '#2e263d'};opacity:${unlocked ? '1' : '0.58'}">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                        <span style="font-weight:900;color:${aow.color};font-size:13px">${aow.icon} ${aow.nameZh}</span>
                        <span style="font-size:10px;color:#ffe082;background:rgba(0,0,0,0.45);padding:1px 5px;border-radius:4px">${aow.tagZh}</span>
                      </div>
                      <div style="font-size:11px;color:#cfd8dc;margin-top:2px">${aow.descZh}</div>
                      <div style="font-size:10.5px;color:#ffab91;margin-top:2px">${unlocked ? `耗體 ${aow.staminaCost} · 架勢衝擊 +${aow.poiseDamage}` : `🔒 ${aow.unlockHintZh}`}</div>
                      <button class="${equipped ? 'btn-continue' : 'btn-soul'}" style="margin-top:6px;padding:5px 8px;font-size:11.5px" data-equip-aow="${aow.id}" ${unlocked ? '' : 'disabled style="opacity:0.45"'}>
                        ${!unlocked ? '🔒 尚未解鎖' : equipped ? '✅ 已裝配戰灰' : '⚔️ 裝配此戰灰'}
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="gear-card" style="border-color:#40c4ff;background:rgba(14,24,42,0.76)">
              <div style="font-weight:900;color:#80d8ff;font-size:13.5px">🔔 18 隻透明骨灰 · 能力圖表</div>
              <div class="gear-grid" style="margin-top:6px">
                ${[
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'S'),
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'A'),
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'B'),
                ].map((a) => {
                  const equipped = e.save.equippedAsh === a.id;
                  const tierBg = a.tier === 'S' ? '#ff6f00' : a.tier === 'A' ? '#7b1fa2' : '#37474f';
                  const hpPct = Math.min(100, Math.round((a.hpRatio / 2.2) * 100));
                  const atkPct = Math.min(100, Math.round((a.atkRatio / 0.85) * 100));
                  const spdPct = Math.min(100, Math.round((a.speed / 260) * 100));
                  const miniBar = (ico: string, pct: number, col: string) =>
                    `<div style="display:flex;align-items:center;gap:4px;font-size:10px"><span>${ico}</span><div style="flex:1;height:6px;border-radius:99px;background:rgba(255,255,255,0.12);overflow:hidden"><div style="width:${Math.max(10, pct)}%;height:100%;background:${col}"></div></div></div>`;
                  return `
                    <div class="gear-card" style="border-color:${equipped ? a.color : '#546e7a'};padding:8px" title="${zh ? a.summaryZh : a.summary}">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                        <span style="font-weight:900;color:${a.color};font-size:13px">${a.icon} ${zh ? a.nameZh : a.name}</span>
                        <span style="font-size:10px;font-weight:900;color:#fff;background:${tierBg};padding:1px 6px;border-radius:999px">${a.tier}級</span>
                      </div>
                      <div style="font-size:10.5px;color:#ffd54f;font-weight:800;margin-top:2px">${a.roleLabelZh} · ⏱${a.durationSec}s</div>
                      <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">
                        ${miniBar('❤️', hpPct, '#ef5350')}
                        ${miniBar('⚔️', atkPct, '#ffca28')}
                        ${miniBar('⚡', spdPct, '#29b6f6')}
                      </div>
                      <div style="display:flex;gap:5px;margin-top:6px">
                        <button class="${equipped ? 'btn-continue' : 'btn-soul'}" style="flex:1;padding:4px 6px;font-size:11px" data-equip-ash="${a.id}">
                          ${equipped ? '✅' : '🔔 裝備'}
                        </button>
                        <button class="btn-continue" style="flex:1;padding:4px 6px;font-size:11px;background:linear-gradient(180deg,#0288d1,#01579b)" data-summon-ash-now="${a.id}">
                          ✨ 試召
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="gear-card" style="border-color:#ce93d8;background:rgba(30,16,44,0.76)">
              <div style="font-weight:900;color:#e1bee7;font-size:14px">💧 ${zh ? '靈藥聖杯瓶調配（自選 2 滴露滴，點擊底部【5 靈藥】即時飲用！）' : 'Flask of Wondrous Physick (Pick 2 Tears, Tap Slot 5!)'}</div>
              <div style="font-size:12px;color:#ffd54f;margin-top:3px">
                ${zh ? `目前配方：${PHYSICK_TEARS[mix[0]].icon} ${PHYSICK_TEARS[mix[0]].nameZh} ＋ ${PHYSICK_TEARS[mix[1]].icon} ${PHYSICK_TEARS[mix[1]].nameZh}` : `Current Mix: ${PHYSICK_TEARS[mix[0]].name} + ${PHYSICK_TEARS[mix[1]].name}`}
              </div>
              <div class="gear-grid" style="margin-top:6px">
                ${PHYSICK_TEAR_LIST.map((t) => {
                  const unlocked = freeRoam || Boolean(e.save.unlockedTears?.includes(t.id));
                  const inSlot0 = mix[0] === t.id;
                  const inSlot1 = mix[1] === t.id;
                  return `
                    <div class="gear-card" style="border-color:${inSlot0 || inSlot1 ? t.color : '#423656'};opacity:${unlocked ? '1' : '0.58'}">
                      <div style="font-weight:900;color:${t.color};font-size:13px">${t.icon} ${zh ? t.nameZh : t.name}</div>
                      <div style="font-size:11px;color:#cfd8dc;margin-top:2px">${zh ? t.descZh : t.desc}</div>
                      ${
                        unlocked
                          ? `<div style="display:flex;gap:5px;margin-top:6px">
                              <button class="${inSlot0 ? 'btn-continue' : 'btn-soul'}" style="flex:1;padding:4px 6px;font-size:11px" data-mix-slot="0" data-mix-tear="${t.id}">${inSlot0 ? '✅ 槽位 1' : '放入槽位 1'}</button>
                              <button class="${inSlot1 ? 'btn-continue' : 'btn-soul'}" style="flex:1;padding:4px 6px;font-size:11px" data-mix-slot="1" data-mix-tear="${t.id}">${inSlot1 ? '✅ 槽位 2' : '放入槽位 2'}</button>
                            </div>`
                          : `<div style="font-size:10.5px;color:#ff8a80;margin-top:4px">🔒 ${t.unlockHintZh}</div>`
                      }
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-grace-rest')?.addEventListener('click', () => {
      e.restAtSiteOfGrace();
      this.syncHud();
      this.renderGraceModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip-aow]').forEach((b) => {
      b.addEventListener('click', () => {
        e.equipAshOfWar(b.dataset.equipAow as AshOfWarId);
        this.syncHud();
        this.renderGraceModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip-ash]').forEach((b) => {
      b.addEventListener('click', () => {
        e.equipSpiritAsh(b.dataset.equipAsh as SpiritAshId);
        this.syncHud();
        this.renderGraceModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-summon-ash-now]').forEach((b) => {
      b.addEventListener('click', () => {
        e.summonSpecificSpiritAshNow(b.dataset.summonAshNow as SpiritAshId);
        this.syncHud();
        this.closeModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-mix-tear]').forEach((b) => {
      b.addEventListener('click', () => {
        const slot = Number(b.dataset.mixSlot) as 0 | 1;
        e.setPhysickMix(slot, b.dataset.mixTear as PhysickTearId);
        this.renderGraceModal();
      });
    });
  }

  private renderTeleportModal(): void {
    const zh = this.isZh();
    const editorUnlocked = Boolean(this.engine.save.editorUnlocked);
    const freeRoam = Boolean(editorUnlocked && this.engine.save.editorFreeRoam);
    const godTour = Boolean(editorUnlocked && this.engine.save.editorGodTour);
    const recMap: Record<string, number> = {
      great_nest: 10,
      ruins_griffin: 12,
      evergaol_frost: 14,
      elder_forest: 15,
      shrine_fox: 17,
      temple_water: 18,
      temple_earth: 20,
      catacomb_crypt: 22,
      pyramid_pharaoh: 23,
      temple_fire: 25,
      evergaol_blood: 28,
      dragon_sanctum: 30,
    };
    const regionMaps: Array<{ zone: 'ashwood' | 'map_blossom' | 'map_sunscar' | 'map_mist_dunes' | 'map_caldera'; titleZh: string; titleEn: string; subZh: string; subEn: string }> = [
      { zone: 'ashwood', titleZh: '獨立地圖 ①：灰木新手原野', titleEn: 'Map 1: Ashwood Frontier', subZh: '西：翠溪木橋翡翠湖 · 東：枯寒荒原 · 北：殘破王座 · 南：符文花海', subEn: 'West Bridge · East Withered · North Throne · South Runestones' },
      { zone: 'map_blossom', titleZh: '獨立地圖 ②：落櫻古林原野', titleEn: 'Map 2: Blossom Highlands', subZh: '西：竹林哨所 · 北：鳥居神道 · 南：螢光霧沼 · 東：月河天橋落日台', subEn: 'West Bamboo · North Torii · South Marsh · East Dusk' },
      { zone: 'map_sunscar', titleZh: '獨立地圖 ③：荒沙遺跡原野', titleEn: 'Map 3: Sunscar Ruins', subZh: '北：黃金神殿 · 東北：沙海綠洲 · 南：白骨墓場 · 東南：雷擊琉璃丘', subEn: 'North Temple · NE Oasis · South Bones · SE Crystals' },
      { zone: 'map_mist_dunes', titleZh: '🌫️ 延伸禁區：無盡沙霧迷域', titleEn: 'Extension: Shrouded Mist Dunes', subZh: '全圖濃霧・探索深處通往迷霧死靈騎士王', subEn: 'Dense Fog · Leads to Mist Necromancer Knight' },
      { zone: 'map_caldera', titleZh: '獨立地圖 ④：焦土煉獄原野', titleEn: 'Map 4: Ashen Caldera', subZh: '北：蒼白劍塚崖 · 中：熔岩裂谷 · 南：硫磺晶谷 · 東：紫炎魂道', subEn: 'North Ash Cliffs · Center Magma · South Sulfur · East Soulflame' },
    ];
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:620px">
          <div class="modal-header">
            <div class="modal-title">🧭 ${zh ? (editorUnlocked ? '地圖傳送 / Editor 自由巡圖' : '世界地圖傳送') : (editorUnlocked ? 'Region Maps & Editor Tour' : 'World Fast Travel')}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            ${
              editorUnlocked
                ? `
                  <div class="gear-card" style="border-color:#ffd54f;background:rgba(48,34,14,0.82)">
                    <div style="font-weight:900;color:#ffd54f;font-size:13px">🛠️ ${zh ? 'Editor 巡圖控制' : 'Editor Controls'}</div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
                      <button class="${freeRoam ? 'btn-continue' : 'btn-soul'}" id="btn-toggle-freeroam" style="padding:6px 12px;font-size:12px;flex:1">
                        ${freeRoam ? (zh ? '✅ 全圖／傳送門已解鎖' : '✅ All Maps Unlocked') : (zh ? '🔓 解鎖全部地圖權限' : '🔓 Unlock All Maps')}
                      </button>
                      <button class="${godTour ? 'btn-continue' : 'btn-soul'}" id="btn-toggle-godtour" style="padding:6px 12px;font-size:12px;flex:1">
                        ${godTour ? (zh ? '⚡ 無敵＋2.2倍疾走：開' : '⚡ God + 2.2x Speed: ON') : (zh ? '⚡ 開啟無敵＋2.2倍疾走巡圖' : '⚡ Enable God + 2.2x Tour')}
                      </button>
                    </div>
                  </div>
                `
                : ''
            }
            ${regionMaps
              .map((rm) => {
                const lockReason = freeRoam
                  ? null
                  : getBossZoneLockReason(
                      rm.zone,
                      this.engine.save.defeatedBosses,
                      zh ? 'zh' : 'en',
                      this.engine.save.storyProgress
                    );
                return `
                  <div class="gear-card" style="flex-direction:row;justify-content:space-between;align-items:center;gap:8px">
                    <div>
                      <div style="font-weight:900;color:${lockReason ? '#ff8a80' : '#69f0ae'}">${lockReason ? '🔒 ' : '🗺️ '}${zh ? rm.titleZh : rm.titleEn}</div>
                      <div style="font-size:11px;color:#cfd8dc">${zh ? rm.subZh : rm.subEn}</div>
                    </div>
                    <button class="btn-continue" style="padding:6px 12px;font-size:12px" data-warp="${rm.zone}" ${lockReason ? 'disabled style="opacity:0.45"' : ''}>${lockReason ? (zh ? '🔒 未解鎖' : '🔒 Locked') : (zh ? '立即傳送' : 'Warp')}</button>
                  </div>
                `;
              })
              .join('')}
            ${
              editorUnlocked
                ? `
                  <div style="font-size:12px;color:#ffd54f;font-weight:800;margin-top:6px">${zh ? '⚔ Editor 關卡直傳／試打' : '⚔ Editor Boss Stages'}</div>
                  ${TRY_FIGHT_PRESETS.filter((p) => p.id !== 'ashwood').map((p) => {
                    const recLv = recMap[p.zone];
                    const subText = recLv ? (zh ? `建議 ${recLv} 級` : `Rec Lv.${recLv}`) : '';
                    return `
                    <div class="gear-card" style="flex-direction:row;justify-content:space-between;align-items:center;gap:8px">
                      <div>
                        <div style="font-weight:900;color:#ffd54f">${zh ? p.labelZh : p.label}</div>
                        <div style="font-size:11px;color:#cfd8dc">${subText}</div>
                      </div>
                      <div style="display:flex;gap:6px">
                        <button class="btn-soul" data-warp="${p.zone}">${zh ? '直接傳送' : 'Warp'}</button>
                        <button class="btn-continue" style="padding:6px 10px;font-size:12px" data-preset-go="${p.id}">${zh ? '滿配試打' : 'Try Fight'}</button>
                      </div>
                    </div>
                  `;
                  }).join('')}
                `
                : ''
            }
            <button class="btn-soul" id="btn-to-title" style="margin-top:6px">${zh ? '返回主標題畫面' : 'Return to Title Screen'}</button>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#btn-to-title')?.addEventListener('click', () => {
      this.closeModal();
      this.actions.onBackToTitle();
    });
    this.modalRoot.querySelector('#btn-toggle-freeroam')?.addEventListener('click', () => {
      this.engine.save.editorFreeRoam = !this.engine.save.editorFreeRoam;
      this.actions.onSaveChanged();
      this.renderTeleportModal();
    });
    this.modalRoot.querySelector('#btn-toggle-godtour')?.addEventListener('click', () => {
      this.engine.save.editorGodTour = !this.engine.save.editorGodTour;
      this.actions.onSaveChanged();
      this.renderTeleportModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-warp]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = b.dataset.warp as never;
        const lockReason = this.engine.save.editorFreeRoam
          ? null
          : getBossZoneLockReason(
              target,
              this.engine.save.defeatedBosses,
              zh ? 'zh' : 'en',
              this.engine.save.storyProgress
            );
        if (lockReason) return;
        this.closeModal();
        this.engine.loadZone(target);
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-preset-go]').forEach((b) => {
      b.addEventListener('click', () => {
        const preset = TRY_FIGHT_PRESETS.find((x) => x.id === b.dataset.presetGo);
        if (preset) {
          this.closeModal();
          this.actions.onSelectPreset(preset, this.engine.save.heroClass);
        }
      });
    });
  }

  /** Temporary 1-Tap Full-Game Map & Stage Inspector for easy checking of all 4 Maps + all 12 Boss Stages! */
  private renderInspectorModal(): void {
    const curZone = this.engine.zoneDef.id;
    this.inspectedZones.add(curZone);
    const godTour = Boolean(this.engine.save.editorGodTour);

    const maps: Array<{ zone: ZoneId; x?: number; y?: number; labelZh: string; subZh: string }> = [
      { zone: 'ashwood', labelZh: '① 灰木新手原野', subZh: '營地・王座・教堂・組隊門' },
      { zone: 'map_blossom', labelZh: '② 落櫻幽林原野', subZh: '竹林・鳥居・拍賣行・2 龍' },
      { zone: 'map_blossom', x: 785, y: 2045, labelZh: '🏛️ 直飛：落櫻拍賣行', subZh: '第二圖營地旁・自由拍賣' },
      { zone: 'map_sunscar', labelZh: '③ 荒沙遺跡原野', subZh: '黃金神殿・綠洲・A級秘石' },
      { zone: 'map_sunscar', x: 520, y: 2060, labelZh: '⛺ 直飛：荒沙神秘帳篷', subZh: '問答必送隨機 A級裝備' },
      { zone: 'map_mist_dunes', labelZh: '🌫️ 無盡沙霧迷域', subZh: '濃霧盲圖・A級秘石・死騎門' },
      { zone: 'map_caldera', labelZh: '④ 焦土煉獄原野', subZh: '蒼白劍塚・熔岩谷・2 龍' },
    ];

    // 11-Stage Main Story (Dragon King -> Multiplayer Raid ONLY; Necromancer Knight -> Saintess Finale ONLY; Nine-Tail Fox -> #8!)
    const mainStages: Array<{ zone: ZoneId; labelZh: string; tagZh: string; featured?: boolean }> = [
      { zone: 'great_nest', labelZh: '#1 🐓 巨雞大巢穴', tagZh: '巨雞王 · Lv.10 · C級' },
      { zone: 'elder_forest', labelZh: '#2 🌳 古樹王聖殿', tagZh: '古樹王 · Lv.15 · C級' },
      { zone: 'evergaol_frost', labelZh: '#3 ❄️ 霜刃封印監牢', tagZh: '霜刃騎士 · Lv.14 · C級' },
      { zone: 'ruins_griffin', labelZh: '#4 ⛈️ 風暴古堡', tagZh: '雷羽獅鷲王 · Lv.12 · B級' },
      { zone: 'temple_water', labelZh: '#5 🌊 水之神殿', tagZh: '海龍王 · Lv.18 · B級' },
      { zone: 'temple_earth', labelZh: '#6 🪲 大地神殿', tagZh: '巨角甲蟲王 · Lv.20 · B級' },
      { zone: 'catacomb_crypt', labelZh: '#7 ⚔️ 英靈地下墓地', tagZh: '黑刃守墓王 · Lv.22 · A級', featured: true },
      { zone: 'shrine_fox', labelZh: '#8 🦊 紅月狐妖神社', tagZh: '九尾幻月狐 · Lv.24 · S級（第6強）', featured: true },
      { zone: 'pyramid_pharaoh', labelZh: '#9 ☀️ 黃金金字塔', tagZh: '烈日法老王 · Lv.25 · S級（第7強）', featured: true },
      { zone: 'temple_fire', labelZh: '#10 🐕 火焰神殿', tagZh: '煉獄三頭犬 · Lv.26 · S級（第5強）', featured: true },
      { zone: 'evergaol_blood', labelZh: '#11 🩸 鮮血封印監牢', tagZh: '鮮血君王 · Lv.28 · S級（第2強）· 雪莉公主祭壇', featured: true },
    ];

    // Saintess 8-Stage Crusade (3 Main Story intersections + 5 EXCLUSIVE Saintess stages; Finale = Necromancer Knight!)
    const saintessStages: Array<{ zone: ZoneId; x?: number; y?: number; labelZh: string; tagZh: string; featured?: boolean }> = [
      { zone: 'ashwood', x: 3180, y: 2145, labelZh: '⛪ 直飛：灰木聖女教堂', tagZh: '塞蕾絲聖女・接任＆8 次回報', featured: true },
      { zone: 'ashwood', x: 2800, y: 2240, labelZh: '①【專屬】灰木聖水淨化', tagZh: '第 1/8 關 · 淨化邊境污穢' },
      { zone: 'ashwood', x: 2480, y: 1340, labelZh: '②【交匯】拜見衰王（王座）', tagZh: '第 2/8 關 · 聖光王室舊誓' },
      { zone: 'map_blossom', x: 2920, y: 920, labelZh: '③【專屬】落櫻聖燈驅霧', tagZh: '第 3/8 關 · 淨化落櫻血霧' },
      { zone: 'catacomb_crypt', labelZh: '④【交匯】黑刃守墓王', tagZh: '第 4/8 關 · 奪回失落聖刃' },
      { zone: 'map_sunscar', x: 2100, y: 1960, labelZh: '⑤【專屬】荒沙血咒秘石', tagZh: '第 5/8 關 · 打破詛咒秘石' },
      { zone: 'map_mist_dunes', labelZh: '⑥【專屬】沙霧迷域超渡', tagZh: '第 6/8 關 · 開闢死靈陵殿路' },
      { zone: 'evergaol_blood', labelZh: '⑦【交匯・分支】解封雪莉公主', tagZh: '第 7/8 關 · 斬血王救雪莉公主' },
      { zone: 'sanctum_necro', labelZh: '⑧【專屬最終關】💀 死靈騎士王', tagZh: '聖女線壓軸 ➜ S級骨灰＋S級聖女套裝', featured: true },
    ];

    // Blood Cult 5-Stage Betrayal Path (Full 5 Stages!)
    const bloodCultStages: Array<{ zone: ZoneId; x?: number; y?: number; labelZh: string; tagZh: string; featured?: boolean }> = [
      { zone: 'map_caldera', x: 4320, y: 3260, labelZh: '① 🔥 焦土紅蓮火龍前哨', tagZh: '第 1/5 關 · 突破守衛巨龍' },
      { zone: 'map_caldera', x: 4540, y: 3520, labelZh: '② 🩸 血教赤月聖殿（叛變）', tagZh: '第 2/5 關 · 背棄聖女入血教', featured: true },
      { zone: 'ashwood', x: 3180, y: 2145, labelZh: '③ ⛪ 挑釁灰木聖女教廷', tagZh: '第 3/5 關 · 斬斷聖光舊誓' },
      { zone: 'sanctum_necro', labelZh: '④ 💀 收編迷霧死靈騎士王', tagZh: '第 4/5 關 · 奪取亡靈軍團' },
      { zone: 'evergaol_blood', labelZh: '⑤ 👑 弒王篡位・獻祭雪莉公主', tagZh: '第 5/5 關 ➜ 登基最強鮮血君王＋S級血教裝', featured: true },
    ];

    const renderZoneBtn = (
      item: { zone: ZoneId; x?: number; y?: number; labelZh: string; tagZh?: string; subZh?: string; featured?: boolean },
      accent?: string
    ) => {
      const isCur = curZone === item.zone && item.x === undefined;
      const seen = this.inspectedZones.has(item.zone);
      return `
        <button class="insp-btn${item.featured ? ' insp-featured' : ''}${isCur ? ' insp-current' : ''}"
          style="${accent ? `border-color:${accent}` : ''}"
          data-inspect-zone="${item.zone}"
          ${item.x !== undefined ? `data-inspect-x="${item.x}" data-inspect-y="${item.y}"` : ''}>
          <div class="insp-btn-title">${isCur ? '📍 ' : seen && item.x === undefined ? '✅ ' : ''}${item.labelZh}</div>
          <div class="insp-btn-sub">${item.tagZh ?? item.subZh ?? ''}</div>
        </button>
      `;
    };

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:720px;border-color:#40c4ff">
          <div class="modal-header">
            <div class="modal-title">🔍 全圖巡檢分類面板（主線・多人副本・聖女・血教）</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="gap:10px">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="${godTour ? 'btn-continue' : 'btn-soul'}" id="insp-toggle-god" style="flex:1;padding:7px 10px;font-size:12px">
                ${godTour ? '⚡ 無敵＋2.2倍疾走：開' : '⚡ 開啟無敵＋2.2倍疾走'}
              </button>
              <button class="btn-soul" id="insp-back-camp" style="padding:7px 12px;font-size:12px">🏕️ 灰木營地</button>
            </div>

            <div class="gear-card" style="border-color:#69f0ae;background:rgba(12,34,26,0.72);gap:6px;padding:9px">
              <div style="font-size:12.5px;font-weight:900;color:#69f0ae">🗺️ 一、開放大地圖與據點</div>
              <div class="inspector-grid">${maps.map((m) => renderZoneBtn(m)).join('')}</div>
            </div>

            <div class="gear-card" style="border-color:#ffd54f;background:rgba(38,28,14,0.74);gap:6px;padding:9px">
              <div style="font-size:12.5px;font-weight:900;color:#ffd54f">👑 二、主線關卡（11 關 · 第 8–11 關全 S 級 · 壓軸救雪莉公主）</div>
              <div class="inspector-grid">${mainStages.map((s) => renderZoneBtn(s)).join('')}</div>
            </div>

            <div class="gear-card" style="border-color:#40c4ff;background:rgba(14,26,46,0.78);gap:6px;padding:9px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                <div style="font-size:12.5px;font-weight:900;color:#80d8ff">👥 三、多人組隊副本（含三頭六翼古龍皇・零重疊主線！）</div>
                <button class="btn-soul" id="insp-warp-coop-rift" style="padding:4px 9px;font-size:11px;border-color:#40c4ff">🌀 直飛灰木組隊傳送門</button>
              </div>
              <div class="inspector-grid">
                ${COOP_DUNGEON_LIST.map((d) => {
                  const gradeCol = d.grade === 'S' ? '#ffd54f' : '#e040fb';
                  return `
                    <button class="insp-btn" style="border-color:${gradeCol}" data-insp-open-coop="${d.id}">
                      <div class="insp-btn-title">[${d.grade}級] ${d.nameZh}</div>
                      <div class="insp-btn-sub">👥 組隊建議 Lv.${d.recLevel}+ · ${d.rewardNoteZh}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="gear-card" style="border-color:#fff59d;background:rgba(36,28,50,0.78);gap:6px;padding:9px">
              <div style="font-size:12.5px;font-weight:900;color:#fff59d">🕊️ 四、聖女 8 關長篇副本線（終章：💀 死靈騎士王 ➜ S級聖女套裝）</div>
              <div class="inspector-grid">${saintessStages.map((s) => renderZoneBtn(s, s.featured ? '#fff59d' : undefined)).join('')}</div>
            </div>

            <div class="gear-card" style="border-color:#ff1744;background:rgba(46,10,18,0.82);gap:6px;padding:9px">
              <div style="font-size:12.5px;font-weight:900;color:#ff8a80">🩸 五、血教 5 關叛變線（篡位取代鮮血君王 ➜ S級血教套裝）</div>
              <div class="inspector-grid">${bloodCultStages.map((s) => renderZoneBtn(s, '#ff5252')).join('')}</div>
            </div>

            <div class="gear-card" style="border-color:#b388ff;background:rgba(24,16,40,0.76);gap:6px;padding:9px">
              <div style="font-size:12.5px;font-weight:900;color:#d1c4e9">👻 六、18 隻透明骨灰即時試召</div>
              <div class="inspector-grid">
                ${[
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'S'),
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'A'),
                  ...SPIRIT_ASH_LIST.filter((a) => a.tier === 'B'),
                ]
                  .map((a) => {
                    const eq = this.engine.save.equippedAsh === a.id;
                    return `
                      <button class="insp-btn${eq ? ' insp-current' : ''}" data-insp-summon-ash="${a.id}">
                        <div class="insp-btn-title">${a.icon} [${a.tier}級] ${a.nameZh}</div>
                        <div class="insp-btn-sub" style="color:#ffd54f">${a.roleLabelZh}</div>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#insp-toggle-god')?.addEventListener('click', () => {
      this.engine.save.editorGodTour = !this.engine.save.editorGodTour;
      this.actions.onSaveChanged();
      this.renderInspectorModal();
    });
    this.modalRoot.querySelector('#insp-back-camp')?.addEventListener('click', () => {
      if (this.titleRoot.innerHTML) this.actions.onContinue();
      this.inspectedZones.add('ashwood');
      this.closeModal();
      this.engine.loadZone('ashwood', undefined, undefined, true);
    });
    this.modalRoot.querySelector('#insp-warp-coop-rift')?.addEventListener('click', () => {
      if (this.titleRoot.innerHTML) this.actions.onContinue();
      this.closeModal();
      this.engine.loadZone('ashwood', ASHWOOD_COOP_RIFT.x, ASHWOOD_COOP_RIFT.y + 88, true);
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-insp-open-coop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedCoopDungeon = btn.dataset.inspOpenCoop as CoopDungeonId;
        if (this.titleRoot.innerHTML) this.actions.onContinue();
        this.openModal('coop');
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-inspect-zone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const z = btn.dataset.inspectZone as ZoneId;
        const tx = btn.dataset.inspectX ? Number(btn.dataset.inspectX) : undefined;
        const ty = btn.dataset.inspectY ? Number(btn.dataset.inspectY) : undefined;
        if (this.titleRoot.innerHTML) this.actions.onContinue();
        this.inspectedZones.add(z);
        this.closeModal();
        this.engine.loadZone(z, tx, ty, true);
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-insp-summon-ash]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const aid = btn.dataset.inspSummonAsh as SpiritAshId;
        if (this.titleRoot.innerHTML) this.actions.onContinue();
        this.closeModal();
        this.engine.summonSpecificSpiritAshNow(aid);
        this.syncHud();
      });
    });
  }

  /** Persistent Server-Wide Online Player Auction House (🏛️ 全服玩家拍賣行 — List / Bid / Buyout Cross-Class Drops!) */
  private renderAuctionModal(): void {
    const e = this.engine;
    const zh = this.isZh();
    this.auction.syncSellerId(this.account.profile?.friendId);
    const mySellerId = this.auction.sellerId;
    const mySellerName = this.account.profile?.username || this.online.nickname || '冒險者';
    const listings = this.auction.listings;
    const myListings = listings.filter((l) => l.sellerId === mySellerId);
    const filtered = listings.filter((l) => {
      if (this.auctionClassFilter === 'all') return true;
      return l.item.classReq === this.auctionClassFilter;
    });

    const fmtStats = (it: GearItem) => {
      const eff = getEffectiveItemStats(it);
      const parts: string[] = [];
      if (eff.attack) parts.push(`ATK+${eff.attack}`);
      if (eff.maxHp) parts.push(`HP+${eff.maxHp}`);
      if (eff.armor) parts.push(`ARM+${eff.armor}`);
      if (eff.fireDamage) parts.push(`火傷+${eff.fireDamage}`);
      if (eff.bowDamage) parts.push(`弓傷+${eff.bowDamage}`);
      if (eff.critChance) parts.push(`暴擊+${Math.round(eff.critChance * 100)}%`);
      if (eff.lifesteal) parts.push(`吸血+${Math.round(eff.lifesteal * 100)}%`);
      return parts.join(' · ');
    };

    const bodyHtml =
      this.auctionTab === 'browse'
        ? `
          <div class="inv-filter-row">
            ${(['all', 'knight', 'mage', 'archer', 'berserker', 'priest', 'assassin'] as const)
              .map((cf) => {
                const lbl =
                  cf === 'all'
                    ? zh
                      ? `全部 (${listings.length})`
                      : `All (${listings.length})`
                    : HERO_CLASSES[cf]?.nameZh ?? cf;
                return `<button class="emote-chip ${this.auctionClassFilter === cf ? 'active-chip' : ''}" data-auc-cls="${cf}">${lbl}</button>`;
              })
              .join('')}
            <button class="emote-chip" id="btn-auc-refresh">🔄 ${zh ? '刷新' : 'Refresh'}</button>
          </div>
          <div class="gear-grid" style="margin-top:6px">
            ${
              filtered.length === 0
                ? `<div style="color:#b0bec5;font-size:12.5px;grid-column:1/-1;padding:14px 4px">${zh ? '目前拍賣行未有此職業上架裝備！去擊敗 Boss 攞到其他職業嘅隨機掉落裝備，即可去「📤 上架我的裝備」擺上嚟拍賣賺金幣！' : 'No listings yet! Defeat Bosses for random-class drops and list them here!'}</div>`
                : filtered
                    .map((l) => {
                      const it = l.item;
                      const isMine = l.sellerId === mySellerId;
                      const minBid = l.currentBid > 0 ? l.currentBid + Math.max(20, Math.round(l.startPrice * 0.1)) : l.startPrice;
                      const canBid = !isMine && e.save.gold >= minBid;
                      const canBuy = !isMine && e.save.gold >= l.buyoutPrice;
                      const bCol =
                        it.rarity === 'legendary'
                          ? '#ffd54f'
                          : it.rarity === 'epic'
                            ? '#e040fb'
                            : it.rarity === 'rare'
                              ? '#40c4ff'
                              : it.rarity === 'uncommon'
                                ? '#69f0ae'
                                : '#90a4ae';
                      return `
                        <div class="gear-card card-rarity-${it.rarity}">
                          <div style="display:flex;gap:10px;align-items:center">
                            <div style="width:54px;height:54px;flex-shrink:0;border-radius:10px;border:2px solid ${bCol};background:rgba(12,10,24,0.92);display:flex;align-items:center;justify-content:center">
                              <img src="${getItemIconUrl(it)}" alt="" style="width:46px;height:46px;object-fit:contain;image-rendering:pixelated" />
                            </div>
                            <div style="flex:1;min-width:0">
                              <div style="display:flex;gap:4px;flex-wrap:wrap">
                                <span class="rarity-pill pill-${it.rarity}">${zh ? RARITY_LABELS_ZH[it.rarity] : RARITY_LABELS_EN[it.rarity]}</span>
                                <span class="class-req-pill ${it.classReq && it.classReq !== e.save.heroClass ? 'mismatch' : 'match'}">${it.classReq ? CLASS_LABELS_ZH[it.classReq] : '全職業'}</span>
                              </div>
                              <div class="rarity-${it.rarity}" style="font-weight:900;font-size:13.5px;margin-top:2px">${zh ? it.nameZh : it.name}</div>
                              <div style="font-size:11px;color:#ffe082">${fmtStats(it)}</div>
                            </div>
                          </div>
                          <div style="font-size:11px;color:#b0bec5;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px">
                            <span>賣家：<b>${l.sellerName}</b></span>
                            <span>${l.currentBid > 0 ? `目前最高價：💰${l.currentBid}g (${l.highestBidderName})` : `起標價：💰${l.startPrice}g`}</span>
                          </div>
                          <div style="display:flex;gap:6px;margin-top:4px">
                            ${
                              isMine
                                ? `<button class="btn-soul" data-auc-cancel="${l.id}" style="flex:1;padding:6px;font-size:11.5px">❌ 取消下架取回</button>`
                                : `
                                  <button class="btn-soul" data-auc-bid="${l.id}" data-auc-bid-amt="${minBid}" style="flex:1;padding:6px;font-size:11.5px" ${canBid ? '' : 'disabled style="opacity:0.45"'}>💰 競標 (${minBid}g)</button>
                                  <button class="btn-continue" data-auc-buy="${l.id}" data-auc-buy-amt="${l.buyoutPrice}" style="flex:1;padding:6px;font-size:11.5px" ${canBuy ? '' : 'disabled style="opacity:0.45"'}>⚡ 直購 (${l.buyoutPrice}g)</button>
                                `
                            }
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        `
        : this.auctionTab === 'sell'
          ? `
            <div style="font-size:12px;color:#80d8ff">${zh ? 'Boss 依家除咗跌你本職業裝，仲會隨機跌其他職業嘅武器同道具！將用唔著嘅跨職業裝備擺上拍賣行賣俾其他玩家賺金幣啦：' : 'List any unequipped backpack gear for other online players to bid on or buy!'}</div>
            <div class="gear-grid" style="margin-top:6px">
              ${
                e.save.inventory.length === 0
                  ? `<div style="color:#90a4ae;font-size:12.5px;grid-column:1/-1">${zh ? '背包未有可上架嘅裝備，快去打 Boss 刷跨職業掉落啦！' : 'No unequipped items in backpack.'}</div>`
                  : e.save.inventory
                      .map((it) => {
                        const suggested = Math.max(120, getItemSellValue(it) * 3);
                        const isOtherClass = Boolean(it.classReq && it.classReq !== e.save.heroClass);
                        return `
                          <div class="gear-card card-rarity-${it.rarity}">
                            <div style="display:flex;gap:10px;align-items:center">
                              <div style="width:48px;height:48px;flex-shrink:0;border-radius:8px;border:2px solid #ffd54f88;background:rgba(12,10,24,0.92);display:flex;align-items:center;justify-content:center">
                                <img src="${getItemIconUrl(it)}" alt="" style="width:42px;height:42px;object-fit:contain;image-rendering:pixelated" />
                              </div>
                              <div style="flex:1;min-width:0">
                                <div style="display:flex;gap:4px;flex-wrap:wrap">
                                  <span class="rarity-pill pill-${it.rarity}">${zh ? RARITY_LABELS_ZH[it.rarity] : RARITY_LABELS_EN[it.rarity]}</span>
                                  ${isOtherClass ? `<span class="class-req-pill mismatch">🔥 跨職業熱賣</span>` : ''}
                                </div>
                                <div class="rarity-${it.rarity}" style="font-weight:900;font-size:13px;margin-top:2px">${zh ? it.nameZh : it.name}</div>
                                <div style="font-size:10.5px;color:#ffe082">${fmtStats(it)}</div>
                              </div>
                            </div>
                            <div style="display:flex;gap:6px;align-items:center;margin-top:4px">
                              <input class="coop-input" id="auc-price-${it.uid}" type="number" min="50" max="999999" value="${suggested}" style="width:92px;padding:5px 7px;font-size:12px" />
                              <button class="btn-continue" data-auc-list="${it.uid}" style="flex:1;padding:6px;font-size:11.5px">🏛️ 上架拍賣 (金幣)</button>
                            </div>
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>
          `
          : `
            <div class="gear-card" style="border-color:#69f0ae;background:rgba(16,46,30,0.78);flex-direction:row;justify-content:space-between;align-items:center;gap:10px">
              <div>
                <div style="font-weight:900;color:#69f0ae;font-size:14px">💵 ${zh ? `待領取拍賣收益：💰 ${this.auction.claimableGold} 金幣` : `Claimable Gold: ${this.auction.claimableGold}g`}</div>
                <div style="font-size:11px;color:#cfd8dc">${zh ? '當其他玩家買走你嘅裝備或者你出價被超越退款，金幣會暫存喺呢度。' : 'Sales earnings and outbid refunds appear here.'}</div>
              </div>
              <button class="btn-continue" id="btn-auc-claim" style="padding:7px 14px;font-size:12px" ${this.auction.claimableGold > 0 ? '' : 'disabled style="opacity:0.45"'}>💰 立即領取</button>
            </div>
            <div style="font-size:13px;font-weight:800;color:#ffd54f;margin-top:6px">${zh ? `我目前上架中嘅裝備 (${myListings.length})` : `My Active Listings (${myListings.length})`}</div>
            <div class="gear-grid">
              ${
                myListings.length === 0
                  ? `<div style="color:#90a4ae;font-size:12.5px">${zh ? '你目前未有上架中嘅拍賣物品。' : 'No active listings.'}</div>`
                  : myListings
                      .map((l) => `
                        <div class="gear-card card-rarity-${l.item.rarity}">
                          <div style="display:flex;gap:8px;align-items:center">
                            <img src="${getItemIconUrl(l.item)}" alt="" style="width:40px;height:40px;object-fit:contain;image-rendering:pixelated" />
                            <div>
                              <div class="rarity-${l.item.rarity}" style="font-weight:900;font-size:13px">${zh ? l.item.nameZh : l.item.name}</div>
                              <div style="font-size:11px;color:#ffe082">起標 ${l.startPrice}g · 直購 ${l.buyoutPrice}g ${l.currentBid > 0 ? `· 最高出價 ${l.currentBid}g` : ''}</div>
                            </div>
                          </div>
                          <button class="btn-soul" data-auc-cancel="${l.id}" style="padding:6px;font-size:11.5px;margin-top:4px">❌ 取消下架並取回背包</button>
                        </div>
                      `)
                      .join('')
              }
            </div>
          `;

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:680px;border-color:#ffd54f">
          <div class="modal-header">
            <div class="modal-title">🏛️ ${zh ? '全服玩家拍賣行（跨職業裝備自由交易）' : 'Global Player Auction House'}</div>
            <div class="modal-pills">
              <span class="stat-pill">💰 ${e.save.gold}g</span>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
          </div>
          <div class="modal-scroll">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="${this.auctionTab === 'browse' ? 'btn-continue' : 'btn-soul'}" id="tab-auc-browse" style="flex:1;padding:7px;font-size:12.5px">🛒 瀏覽／競標 (${listings.length})</button>
              <button class="${this.auctionTab === 'sell' ? 'btn-continue' : 'btn-soul'}" id="tab-auc-sell" style="flex:1;padding:7px;font-size:12.5px">📤 上架裝備 (${e.save.inventory.length})</button>
              <button class="${this.auctionTab === 'mine' ? 'btn-continue' : 'btn-soul'}" id="tab-auc-mine" style="flex:1;padding:7px;font-size:12.5px">💵 我的拍賣${this.auction.claimableGold > 0 ? ` (+${this.auction.claimableGold}g!)` : ''}</button>
            </div>
            ${this.auctionFeedback ? `<div style="font-size:12px;color:#ffd54f;font-weight:800;padding:4px 6px;background:rgba(48,34,12,0.75);border-radius:6px">${this.auctionFeedback}</div>` : ''}
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#tab-auc-browse')?.addEventListener('click', () => {
      this.auctionTab = 'browse';
      this.renderAuctionModal();
    });
    this.modalRoot.querySelector('#tab-auc-sell')?.addEventListener('click', () => {
      this.auctionTab = 'sell';
      this.renderAuctionModal();
    });
    this.modalRoot.querySelector('#tab-auc-mine')?.addEventListener('click', () => {
      this.auctionTab = 'mine';
      this.renderAuctionModal();
    });
    this.modalRoot.querySelector('#btn-auc-refresh')?.addEventListener('click', async () => {
      await this.auction.refresh();
      if (this.activeModal === 'auction') this.renderAuctionModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-auc-cls]').forEach((b) => {
      b.addEventListener('click', () => {
        this.auctionClassFilter = b.dataset.aucCls as 'all' | HeroClassId;
        this.renderAuctionModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-auc-list]').forEach((b) => {
      b.addEventListener('click', async () => {
        const uid = b.dataset.aucList!;
        const inp = this.modalRoot.querySelector<HTMLInputElement>(`#auc-price-${uid}`);
        const buyout = Math.max(50, Math.round(Number(inp?.value || 300)));
        const start = Math.max(30, Math.round(buyout * 0.7));
        const item = e.removeItemFromInventory(uid);
        if (!item) return;
        const res = await this.auction.listItem(mySellerName, item, start, buyout);
        if (!res.ok) {
          e.receiveAuctionItem(item); // rollback cleanly if network failed
          this.auctionFeedback = `❌ ${res.error}`;
        } else {
          this.auctionFeedback = `✅ 已成功上架【${item.nameZh}】（起標 ${start}g / 直購 ${buyout}g）！`;
          this.actions.onSaveChanged();
        }
        if (this.activeModal === 'auction') this.renderAuctionModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-auc-bid]').forEach((b) => {
      b.addEventListener('click', async () => {
        const lid = b.dataset.aucBid!;
        const amt = Number(b.dataset.aucBidAmt || 0);
        if (e.save.gold < amt) return;
        const res = await this.auction.placeBid(lid, mySellerName, amt);
        if (res.ok) {
          e.save.gold -= amt;
          if (res.instantBuyout && res.item) {
            e.receiveAuctionItem(res.item);
            this.auctionFeedback = `🎉 出價達一口價！立即獲得【${res.item.nameZh}】並放入背包！`;
          } else {
            this.auctionFeedback = `✅ 成功出價 ${amt}g！如被超越將自動退回收益欄。`;
          }
          this.actions.onSaveChanged();
        } else {
          this.auctionFeedback = `❌ ${res.error}`;
        }
        if (this.activeModal === 'auction') this.renderAuctionModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-auc-buy]').forEach((b) => {
      b.addEventListener('click', async () => {
        const lid = b.dataset.aucBuy!;
        const price = Number(b.dataset.aucBuyAmt || 0);
        if (e.save.gold < price) return;
        const res = await this.auction.buyout(lid);
        if (res.ok && res.item) {
          e.save.gold -= price;
          e.receiveAuctionItem(res.item);
          this.auctionFeedback = `🎉 一口價購入【${res.item.nameZh}】！已放入你嘅裝備背包！`;
          this.actions.onSaveChanged();
        } else {
          this.auctionFeedback = `❌ ${res.error}`;
        }
        if (this.activeModal === 'auction') this.renderAuctionModal();
      });
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-auc-cancel]').forEach((b) => {
      b.addEventListener('click', async () => {
        const lid = b.dataset.aucCancel!;
        const res = await this.auction.cancelListing(lid);
        if (res.ok && res.item) {
          e.receiveAuctionItem(res.item);
          this.auctionFeedback = `✅ 已取消上架並取回【${res.item.nameZh}】到背包！`;
          this.actions.onSaveChanged();
        } else {
          this.auctionFeedback = `❌ ${res.error}`;
        }
        if (this.activeModal === 'auction') this.renderAuctionModal();
      });
    });
    this.modalRoot.querySelector('#btn-auc-claim')?.addEventListener('click', async () => {
      const res = await this.auction.claimEarnings();
      if (res.ok && res.gold > 0) {
        e.save.gold += res.gold;
        this.auctionFeedback = `💰 成功領取拍賣收益 +${res.gold} 金幣！`;
        this.actions.onSaveChanged();
      }
      if (this.activeModal === 'auction') this.renderAuctionModal();
    });
  }

  /** Persistent Player Account + Permanent Unique Friend ID (SOUL-XXXX) + Cloud Save + Add Friend by ID! */
  private renderAccountModal(): void {
    const zh = this.isZh();
    const prof = this.account.profile;

    if (!prof) {
      const isReg = this.accountTab === 'register';
      this.modalRoot.innerHTML = `
        <div class="modal-backdrop" data-ui="true">
          <div class="soul-modal" style="max-width:480px;border-color:#ffd54f">
            <div class="modal-header">
              <div class="modal-title">👤 ${zh ? '玩家專屬帳號 · 雲端存檔與好友 ID' : 'Player Account · Cloud Save & Friend ID'}</div>
              <button class="btn-close" id="modal-close">✕</button>
            </div>
            <div class="modal-scroll">
              <div class="gear-card" style="background:rgba(36,28,60,0.85);border-color:#7c4dff">
                <div style="font-size:12.5px;color:#e1bee7;line-height:1.55">
                  ${
                    zh
                      ? '✨ 註冊帳號後即可獲得永久專屬 <b style="color:#ffd54f">好友 ID（例：SOUL-1001）</b>！每次番嚟自動登入同一個帳號並同步雲端存檔，唔使重開，仲可以俾朋友輸入 ID 即時加好友！'
                      : '✨ Register once to get a permanent <b style="color:#ffd54f">Friend ID (e.g. SOUL-1001)</b>, automatic cloud save sync, and Add Friend by ID!'
                  }
                </div>
              </div>
              <div style="display:flex;gap:8px">
                <button class="btn-soul" id="acc-tab-reg" style="flex:1;${isReg ? 'border-color:#ffd54f;background:#4a3578;color:#fff' : 'opacity:0.65'}">
                  ✨ ${zh ? '建立新帳號（自動綁定現有進度）' : 'Create Account'}
                </button>
                <button class="btn-soul" id="acc-tab-log" style="flex:1;${!isReg ? 'border-color:#69f0ae;background:#1b5e20;color:#fff' : 'opacity:0.65'}">
                  🔑 ${zh ? '登入舊帳號' : 'Sign In'}
                </button>
              </div>
              ${
                this.accountFeedback
                  ? `<div style="padding:8px 10px;border-radius:8px;font-size:12.5px;font-weight:800;border:1px solid ${this.accountFeedbackOk ? '#69f0ae' : '#ff5252'};background:${this.accountFeedbackOk ? 'rgba(20,66,40,0.85)' : 'rgba(84,18,22,0.85)'};color:${this.accountFeedbackOk ? '#b9f6ca' : '#ff8a80'}">${this.accountFeedback}</div>`
                  : ''
              }
              <div class="gear-card" style="gap:8px">
                <label style="font-size:12px;font-weight:800;color:#ffd54f">
                  ${isReg ? (zh ? '玩家名稱（2–16字，中英文皆可）' : 'Username (2-16 chars)') : (zh ? '玩家名稱 或 好友 ID（如 SOUL-1001）' : 'Username or Friend ID (SOUL-1001)')}
                </label>
                <input class="coop-input" id="acc-user" type="text" maxlength="24" placeholder="${isReg ? (zh ? '例：龍騎士阿明' : 'e.g. DragonKnight') : 'SOUL-1001 / Username'}" value="${isReg ? this.online.nickname.replace(/勇者#\d+/, '') : ''}" />
                <label style="font-size:12px;font-weight:800;color:#ffd54f">${zh ? '登入密碼（至少 4 位）' : 'Password (min 4 chars)'}</label>
                <input class="coop-input" id="acc-pass" type="password" maxlength="32" placeholder="••••" />
                <button class="btn-continue" id="acc-submit" style="margin-top:4px">
                  ${isReg ? (zh ? '✨ 註冊並領取專屬好友 ID' : '✨ Register & Get Friend ID') : (zh ? '🔑 登入並同步雲端存檔' : '🔑 Sign In & Load Cloud Save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
      this.modalRoot.querySelector('#acc-tab-reg')?.addEventListener('click', () => {
        this.accountTab = 'register';
        this.accountFeedback = '';
        this.renderAccountModal();
      });
      this.modalRoot.querySelector('#acc-tab-log')?.addEventListener('click', () => {
        this.accountTab = 'login';
        this.accountFeedback = '';
        this.renderAccountModal();
      });
      this.modalRoot.querySelector('#acc-submit')?.addEventListener('click', async () => {
        const u = (this.modalRoot.querySelector<HTMLInputElement>('#acc-user')?.value ?? '').trim();
        const p = this.modalRoot.querySelector<HTMLInputElement>('#acc-pass')?.value ?? '';
        const btn = this.modalRoot.querySelector<HTMLButtonElement>('#acc-submit');
        if (btn) btn.disabled = true;
        const res = isReg
          ? await this.account.register(u, p, this.engine.save)
          : await this.account.login(u, p);
        if (res.ok) {
          this.accountFeedbackOk = true;
          this.accountFeedback = zh
            ? `✅ 成功！歡迎返嚟 ${res.profile.username}（專屬 ID：${res.profile.friendId}）`
            : `✅ Signed in as ${res.profile.username} (${res.profile.friendId})`;
          this.actions.onAccountSaveLoaded(isReg ? null : res.save, res.profile.username);
          this.renderAccountModal();
        } else {
          this.accountFeedbackOk = false;
          this.accountFeedback = `❌ ${res.error}`;
          this.renderAccountModal();
        }
      });
      return;
    }

    // Logged-in Profile + Permanent Unique Friend ID + Add Friend by ID + Live Friend List!
    const friendRows =
      prof.friends.length === 0
        ? `<div style="font-size:12px;color:#b0bec5;padding:6px 0">${zh ? '暫時未有好友。複製上面嘅專屬 ID 俾朋友，或者輸入佢哋嘅 SOUL-XXXX ID 即時加好友！' : 'No friends yet. Share your SOUL-XXXX ID or add a friend below!'}</div>`
        : prof.friends
            .map((f) => {
              const clsName = CLASS_LABELS_ZH[f.heroClass as HeroClassId] ?? f.heroClass;
              return `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:8px;background:rgba(16,22,38,0.82);border:1px solid rgba(255,255,255,0.12)">
                  <div>
                    <div style="font-weight:900;font-size:13px;color:#fff">
                      <span style="color:${f.online ? '#69f0ae' : '#78909c'}">${f.online ? '🟢' : '⚫'}</span>
                      ${f.username}
                      <span style="font-size:11px;color:#ffd54f;font-weight:800;margin-left:4px">${f.friendId}</span>
                    </div>
                    <div style="font-size:11px;color:#b0bec5">${clsName} · Lv.${f.level} · ${f.online ? (zh ? '目前在線' : 'Online') : (zh ? '離線' : 'Offline')}</div>
                  </div>
                  <button class="btn-soul" data-remove-friend="${f.friendId}" style="padding:4px 8px;font-size:11px;border-color:#ff8a80;color:#ff8a80">${zh ? '移除' : 'Remove'}</button>
                </div>
              `;
            })
            .join('');

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:520px;border-color:#69f0ae">
          <div class="modal-header">
            <div class="modal-title">👤 ${zh ? `玩家帳號：${prof.username}` : `Account: ${prof.username}`}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            <div class="gear-card" style="border-color:#ffd54f;background:linear-gradient(135deg,rgba(56,36,88,0.92),rgba(20,30,54,0.94));gap:8px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <div>
                  <div style="font-size:11px;color:#ce93d8;font-weight:800">${zh ? '你的永久專屬好友 ID（每次返嚟自動登入此帳號）' : 'Your Permanent Unique Friend ID'}</div>
                  <div style="font-size:22px;font-weight:900;letter-spacing:1.5px;color:#ffd54f">${prof.friendId}</div>
                </div>
                <button class="btn-continue" id="acc-copy-id" style="padding:7px 12px;font-size:12px">📋 ${zh ? '複製 ID' : 'Copy ID'}</button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn-soul" id="acc-sync-now" style="flex:1;border-color:#40c4ff;color:#80d8ff">☁️ ${zh ? '立即雲端存檔' : 'Save to Cloud Now'}</button>
                <button class="btn-soul" id="acc-refresh" style="border-color:#69f0ae;color:#b9f6ca">🔄 ${zh ? '刷新好友狀態' : 'Refresh'}</button>
                <button class="btn-soul" id="acc-logout" style="border-color:#ff8a80;color:#ff8a80">${zh ? '登出' : 'Logout'}</button>
              </div>
            </div>

            ${
              this.accountFeedback
                ? `<div style="padding:8px 10px;border-radius:8px;font-size:12.5px;font-weight:800;border:1px solid ${this.accountFeedbackOk ? '#69f0ae' : '#ff5252'};background:${this.accountFeedbackOk ? 'rgba(20,66,40,0.85)' : 'rgba(84,18,22,0.85)'};color:${this.accountFeedbackOk ? '#b9f6ca' : '#ff8a80'}">${this.accountFeedback}</div>`
                : ''
            }

            <div class="gear-card" style="gap:8px">
              <div style="font-weight:900;color:#69f0ae;font-size:13px">➕ ${zh ? '輸入好友 ID 加朋友（雙向互加）' : 'Add Friend by ID'}</div>
              <div style="display:flex;gap:8px">
                <input class="coop-input" id="acc-friend-id" type="text" placeholder="SOUL-1002" style="flex:1;text-transform:uppercase" />
                <button class="btn-continue" id="acc-add-friend" style="padding:7px 14px;font-size:12.5px">${zh ? '加好友' : 'Add'}</button>
              </div>
            </div>

            <div class="gear-card" style="gap:8px">
              <div style="font-weight:900;color:#ffd54f;font-size:13px">👥 ${zh ? `好友名單（${prof.friends.length} 人）` : `Friends (${prof.friends.length})`}</div>
              <div style="display:flex;flex-direction:column;gap:6px">${friendRows}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#acc-copy-id')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(prof.friendId);
        this.accountFeedbackOk = true;
        this.accountFeedback = zh ? `📋 已複製專屬 ID：${prof.friendId}！發俾朋友即可加好友！` : `📋 Copied ${prof.friendId}!`;
      } catch {
        this.accountFeedbackOk = true;
        this.accountFeedback = zh ? `你的 ID 係：${prof.friendId}` : `Your ID: ${prof.friendId}`;
      }
      this.renderAccountModal();
    });
    this.modalRoot.querySelector('#acc-sync-now')?.addEventListener('click', async () => {
      const ok = await this.account.saveNow(this.engine.save);
      this.accountFeedbackOk = ok;
      this.accountFeedback = ok
        ? zh
          ? '☁️ 角色進度、裝備與等級已安全同步至帳號雲端！'
          : '☁️ Progress synced to your cloud account!'
        : zh
          ? '❌ 雲端存檔失敗，請稍後再試！'
          : '❌ Cloud sync failed.';
      this.renderAccountModal();
    });
    this.modalRoot.querySelector('#acc-refresh')?.addEventListener('click', async () => {
      await this.account.restoreSession();
      this.accountFeedbackOk = true;
      this.accountFeedback = zh ? '🔄 已更新好友線上狀態！' : '🔄 Friend status refreshed!';
      this.renderAccountModal();
    });
    this.modalRoot.querySelector('#acc-logout')?.addEventListener('click', () => {
      this.account.logout();
      this.accountFeedbackOk = true;
      this.accountFeedback = zh ? '已登出帳號，隨時可再登入！' : 'Signed out.';
      if (this.titleRoot.innerHTML) this.showTitleScreen(true);
      this.renderAccountModal();
    });
    this.modalRoot.querySelector('#acc-add-friend')?.addEventListener('click', async () => {
      const fid = (this.modalRoot.querySelector<HTMLInputElement>('#acc-friend-id')?.value ?? '').trim();
      const res = await this.account.addFriend(fid);
      if (res.ok) {
        this.accountFeedbackOk = true;
        this.accountFeedback = zh
          ? `✅ 已成功加【${res.added.username} (${res.added.friendId})】為好友！`
          : `✅ Added ${res.added.username} (${res.added.friendId})!`;
      } else {
        this.accountFeedbackOk = false;
        this.accountFeedback = `❌ ${res.error}`;
      }
      this.renderAccountModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-remove-friend]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = btn.dataset.removeFriend ?? '';
        if (await this.account.removeFriend(fid)) {
          this.accountFeedbackOk = true;
          this.accountFeedback = zh ? `已移除好友 ${fid}` : `Removed ${fid}`;
          this.renderAccountModal();
        }
      });
    });
  }

  private renderSettingsModal(): void {
    const s = this.engine.save.settings;
    const zh = this.isZh();
    const editorUnlocked = Boolean(this.engine.save.editorUnlocked);
    const godTour = Boolean(this.engine.save.editorGodTour);
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:500px">
          <div class="modal-header">
            <div class="modal-title">⚙️ ${zh ? '遊戲設定 · Settings' : 'Settings'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll">
            ${
              editorUnlocked
                ? `<div class="gear-card" style="border-color:#ffd54f;background:rgba(54,36,14,0.84)">
                    <div style="font-weight:900;color:#ffd54f">🛠️ ${zh ? 'Editor 模式已啟用' : 'Editor Mode Active'}</div>
                    <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
                      <button class="btn-soul" id="set-open-inspector" style="flex:1;border-color:#40c4ff;color:#b3e5fc">🔍 ${zh ? '巡檢面板' : 'Inspector'}</button>
                      <button class="btn-soul" id="set-toggle-god" style="flex:1;${godTour ? 'border-color:#ffd54f;background:#6d4c13;color:#ffea00' : ''}">⚡ ${godTour ? (zh ? '無敵疾走：開' : 'God: ON') : (zh ? '無敵疾走：關' : 'God: OFF')}</button>
                      <button class="btn-soul" id="set-mode-playtest" style="flex:1;border-color:#ff8a80;color:#ffcdd2">🔒 ${zh ? '退出 Editor' : 'Exit Editor'}</button>
                    </div>
                  </div>`
                : ''
            }
            <div class="gear-card">
              <div style="font-weight:800;color:#ffd54f">${zh ? '語言 Language' : 'Language'}</div>
              <div style="display:flex;gap:8px;margin-top:4px">
                <button class="btn-soul" id="lang-zh" style="flex:1;${s.language === 'zh' ? 'border-color:#ffd54f;background:#4a3518;color:#ffea00' : ''}">繁體中文</button>
                <button class="btn-soul" id="lang-en" style="flex:1;${s.language === 'en' ? 'border-color:#ffd54f;background:#4a3518;color:#ffea00' : ''}">English</button>
              </div>
            </div>
            <div class="gear-card">
              <div style="font-weight:800;color:#ffd54f">${zh ? '手機操控模式' : 'Mobile Control Mode'}</div>
              <div style="display:flex;gap:8px;margin-top:4px">
                <button class="btn-soul" id="mode-dual" style="flex:1;${s.controlMode === 'hybrid_dual' ? 'border-color:#ffd54f;background:#3e3268' : ''}">${zh ? '雙手搖桿＋普攻/上拉技（推薦）' : 'Dual-Thumb Hybrid (Rec)'}</button>
                <button class="btn-soul" id="mode-puni" style="flex:1;${s.controlMode === 'punicon_single' ? 'border-color:#ffd54f;background:#3e3268' : ''}">${zh ? '單指彈性 PuniCon' : 'Single-Finger PuniCon'}</button>
              </div>
            </div>
            <div class="gear-card">
              <div style="font-weight:800;color:#ffd54f">🤲 ${zh ? '左右手操控佈局（搖桿／攻擊鍵位置）' : 'Left / Right Hand Control Layout'}</div>
              <div style="display:flex;gap:8px;margin-top:4px">
                <button class="btn-soul" id="hand-right" style="flex:1;${(s.handedness ?? 'right_attack') === 'right_attack' ? 'border-color:#ffd54f;background:#3e3268;color:#fff' : ''}">${zh ? '👉 左搖桿・右攻擊（預設）' : '👉 Left Stick · Right Atk'}</button>
                <button class="btn-soul" id="hand-left" style="flex:1;${s.handedness === 'left_attack' ? 'border-color:#ffd54f;background:#3e3268;color:#fff' : ''}">${zh ? '👈 左攻擊・右搖桿' : '👈 Left Atk · Right Stick'}</button>
              </div>
            </div>
            <div class="gear-card" style="border-color:rgba(128,216,255,0.65);background:rgba(18,32,52,0.82)">
              <div style="font-weight:900;color:#80d8ff">📱 ${zh ? '畫面方向（打直玩／鎖定橫屏全螢幕）' : 'Screen Orientation (Portrait / Landscape)'}</div>
              <div style="font-size:11.5px;color:#cfd8dc;margin-top:3px">${zh ? '自由揀打直玩（同之前一樣）或者打橫全螢幕鎖定（防止放大縮細走位），並可自定義按鍵擺位！' : 'Choose classic Portrait or locked Full-Screen Landscape (anti-zoom), plus custom button layout!'}</div>
              <div style="display:flex;gap:8px;margin-top:8px">
                <button class="btn-soul" id="btn-orient-portrait" style="flex:1;padding:8px 6px;font-size:12px;${(s.screenOrientation ?? 'portrait') === 'portrait' ? 'border-color:#ffd54f;background:#3e3268;color:#fff' : ''}">📱 ${zh ? '打直玩（預設）' : 'Portrait'}</button>
                <button class="btn-soul" id="btn-orient-landscape" style="flex:1;padding:8px 6px;font-size:12px;${s.screenOrientation === 'landscape' ? 'border-color:#69f0ae;background:#164a38;color:#b9f6ca' : ''}">🔄 ${zh ? '打橫玩（鎖定全螢幕）' : 'Landscape Full'}</button>
              </div>
              <div style="display:flex;gap:6px;margin-top:7px">
                <button class="btn-continue" id="btn-open-layout-editor" style="flex:1;padding:8px 10px;font-size:12.5px">🎛️ ${zh ? '自定義按鍵擺位（拖曳普攻／戰技／跳躍／道具）' : 'Customize Touch Buttons'}</button>
              </div>
            </div>
            <div class="gear-card">
              <div style="font-weight:800;color:#ffd54f">${zh ? '難度設定' : 'Difficulty'}</div>
              <div style="display:flex;gap:8px;margin-top:4px">
                <button class="btn-soul" id="diff-classic" style="flex:1;${s.difficulty === 'classic' ? 'border-color:#ffd54f;background:#6d1923' : ''}">${zh ? '經典硬核模式' : 'Classic Hard'}</button>
                <button class="btn-soul" id="diff-bal" style="flex:1;${s.difficulty === 'balanced' ? 'border-color:#ffd54f;background:#1b5e20' : ''}">${zh ? '手機平衡模式' : 'Balanced Mobile'}</button>
              </div>
            </div>
            <div class="gear-card">
              <label style="font-weight:800;color:#ffd54f">${zh ? '鏡頭震動強度 (Camera Shake)' : 'Camera Shake'}: <span id="rng-shake-val">${Math.round(s.cameraShake * 100)}%</span></label>
              <input type="range" id="rng-shake" min="0" max="100" step="1" value="${Math.round(s.cameraShake * 100)}" />
              <div style="display:flex;gap:6px;margin-top:6px">
                ${[0, 50, 75, 100]
                  .map(
                    (v) =>
                      `<button class="btn-soul" data-shake-preset="${v}" style="flex:1;padding:5px 4px;font-size:11.5px;${Math.round(s.cameraShake * 100) === v ? 'border-color:#ffd54f;background:#4a3518;color:#ffea00' : ''}">${v === 0 ? (zh ? '0% 關' : '0%') : `${v}%`}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="gear-card" style="border-color:rgba(255,213,79,0.55);background:rgba(26,22,42,0.82)">
              <div style="font-weight:900;color:#ffd54f">🔑 ${zh ? '專屬代碼 · Secret Code' : 'Secret Code'}</div>
              <div style="display:flex;gap:6px;margin-top:6px">
                <input class="coop-input" id="admin-code-input" type="password" autocomplete="off" placeholder="${zh ? '輸入專屬代碼…' : 'Enter secret code...'}" style="flex:1;min-width:120px" />
                <button class="btn-continue" id="btn-admin-unlock" style="padding:6px 12px;font-size:12px">${zh ? '確認' : 'Redeem'}</button>
              </div>
              <div id="admin-code-feedback" style="font-size:11.5px;margin-top:4px;min-height:14px"></div>
              ${
                this.engine.save.unlockedEggBazooka
                  ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap">
                      <span style="font-size:12px;color:#69f0ae;font-weight:800">${zh ? '✅ 已解鎖【🥚 雞蛋火箭炮】' : '✅ Egg Bazooka Unlocked'}</span>
                      <div style="display:flex;gap:6px">
                        <button class="btn-continue" id="btn-admin-equip" style="padding:5px 10px;font-size:11.5px">${zh ? '立即裝備' : 'Equip'}</button>
                        <button class="btn-soul" id="btn-admin-revoke" style="padding:5px 10px;font-size:11.5px">${zh ? '暫時收起' : 'Disable'}</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#set-open-inspector')?.addEventListener('click', () => this.openModal('inspector'));
    this.modalRoot.querySelector('#set-toggle-god')?.addEventListener('click', () => {
      this.engine.save.editorGodTour = !this.engine.save.editorGodTour;
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#mode-dual')?.addEventListener('click', () => {
      s.controlMode = 'hybrid_dual';
      this.actions.onControlModeChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#mode-puni')?.addEventListener('click', () => {
      s.controlMode = 'punicon_single';
      this.actions.onControlModeChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#hand-right')?.addEventListener('click', () => {
      s.handedness = 'right_attack';
      this.actions.onControlModeChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#hand-left')?.addEventListener('click', () => {
      s.handedness = 'left_attack';
      this.actions.onControlModeChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#btn-open-layout-editor')?.addEventListener('click', () => {
      this.openModal('layout_editor');
    });
    this.modalRoot.querySelector('#btn-orient-portrait')?.addEventListener('click', () => {
      s.screenOrientation = 'portrait';
      s.preferLandscape = false;
      this.portraitDismissed = false;
      void this.releaseFullscreenPortrait();
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#btn-orient-landscape')?.addEventListener('click', () => {
      s.screenOrientation = 'landscape';
      s.preferLandscape = true;
      this.portraitDismissed = false;
      void this.requestFullscreenLandscape();
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#diff-classic')?.addEventListener('click', () => {
      s.difficulty = 'classic';
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#diff-bal')?.addEventListener('click', () => {
      s.difficulty = 'balanced';
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#lang-zh')?.addEventListener('click', () => {
      s.language = 'zh';
      this.actions.onSaveChanged();
      if (!this.titleRoot.innerHTML) this.mountHud();
      else this.showTitleScreen(true);
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#lang-en')?.addEventListener('click', () => {
      s.language = 'en';
      this.actions.onSaveChanged();
      if (!this.titleRoot.innerHTML) this.mountHud();
      else this.showTitleScreen(true);
      this.renderSettingsModal();
    });
    const shakeRange = this.modalRoot.querySelector<HTMLInputElement>('#rng-shake');
    const shakeValEl = this.modalRoot.querySelector<HTMLElement>('#rng-shake-val');
    const applyShake = (pct: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      s.cameraShake = clamped / 100;
      if (shakeRange) shakeRange.value = String(clamped);
      if (shakeValEl) shakeValEl.textContent = `${clamped}%`;
      this.actions.onSaveChanged();
    };
    shakeRange?.addEventListener('input', (ev) => {
      applyShake(Number((ev.target as HTMLInputElement).value));
    });
    shakeRange?.addEventListener('change', (ev) => {
      applyShake(Number((ev.target as HTMLInputElement).value));
      this.renderSettingsModal();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-shake-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyShake(Number(btn.dataset.shakePreset || 0));
        this.renderSettingsModal();
      });
    });
    this.modalRoot.querySelector('#btn-admin-unlock')?.addEventListener('click', () => {
      const inp = this.modalRoot.querySelector<HTMLInputElement>('#admin-code-input');
      const fb = this.modalRoot.querySelector<HTMLElement>('#admin-code-feedback');
      const res = this.engine.redeemEditorCode(inp?.value || '');
      if (res.ok) {
        this.actions.onSaveChanged();
        if (res.kind === 'editor') {
          if (!this.titleRoot.innerHTML) this.mountHud();
          else this.showTitleScreen(true);
        } else {
          this.syncHud();
        }
        this.renderSettingsModal();
      } else if (fb) {
        fb.style.color = '#ff8a80';
        fb.textContent = zh ? res.msgZh : res.msgEn;
      }
    });
    this.modalRoot.querySelector('#btn-admin-equip')?.addEventListener('click', () => {
      this.engine.selectWeapon('egg_bazooka');
      this.syncHud();
      this.closeModal();
    });
    this.modalRoot.querySelector('#btn-admin-revoke')?.addEventListener('click', () => {
      this.engine.save.unlockedEggBazooka = false;
      const cls = HERO_CLASSES[this.engine.save.heroClass] ?? HERO_CLASSES.knight;
      this.engine.save.activeWeapon = cls.primaryWeapon;
      this.actions.onSaveChanged();
      this.renderSettingsModal();
    });
  }

  /** Interactive full-screen drag-and-drop Custom Touch Button Layout Editor (橫屏／自定義按鍵擺位編輯器)! */
  private renderLayoutEditorModal(): void {
    const zh = this.isZh();
    const s = this.engine.save.settings;
    const def = this.getDefaultTouchLayout();
    const existing = s.customTouchLayout;
    type KeyId = 'attack' | 'skill' | 'jump' | 'interact' | 'hotbar';
    const draft: {
      attack: { xPct: number; yPct: number; scale: number };
      skill: { xPct: number; yPct: number; scale: number };
      jump: { xPct: number; yPct: number; scale: number };
      interact: { xPct: number; yPct: number; scale: number };
      hotbar: { xPct: number; yPct: number; scale: number };
      opacity: number;
    } = {
      attack: { ...(existing?.attack ?? def.attack) },
      skill: { ...(existing?.skill ?? def.skill) },
      jump: { ...(existing?.jump ?? def.jump) },
      interact: { ...(existing?.interact ?? def.interact) },
      hotbar: { ...(existing?.hotbar ?? def.hotbar) },
      opacity: existing?.opacity ?? def.opacity,
    };

    let selected: KeyId = 'attack';
    const meta: Record<KeyId, { ico: string; lbl: string; w: number; h: number; pill?: boolean }> = {
      attack: { ico: '⚔️', lbl: zh ? '普攻鍵' : 'Attack', w: 80, h: 80 },
      skill: { ico: '⚡', lbl: zh ? '獨立戰技鍵' : 'Skill', w: 58, h: 58 },
      jump: { ico: '🏃', lbl: zh ? '跳躍 / 閃避' : 'Jump / Dodge', w: 60, h: 60 },
      interact: { ico: '💬', lbl: zh ? '互動鍵' : 'Interact', w: 108, h: 36, pill: true },
      hotbar: { ico: '🧪', lbl: zh ? '武器與道具列' : 'Hotbar (1-5)', w: 230, h: 48, pill: true },
    };

    this.modalRoot.innerHTML = `
      <div class="layout-editor-overlay" id="layout-editor-overlay" data-ui="true">
        <div class="layout-editor-bar" data-ui="true">
          <div class="layout-editor-row">
            <div style="font-weight:900;color:#80d8ff;font-size:13.5px">🎛️ ${zh ? '拖曳調整按鍵位置' : 'Drag Buttons to Position'} · <span id="le-sel-name" style="color:#ffd54f">${meta[selected].lbl}</span></div>
            <div style="display:flex;gap:6px">
              <button class="btn-soul" id="le-reset" style="padding:5px 9px;font-size:11.5px">↺ ${zh ? '恢復預設' : 'Reset'}</button>
              <button class="btn-soul" id="le-cancel" style="padding:5px 9px;font-size:11.5px">✕ ${zh ? '取消' : 'Cancel'}</button>
              <button class="btn-continue" id="le-save" style="padding:5px 12px;font-size:12px">💾 ${zh ? '儲存套用' : 'Save'}</button>
            </div>
          </div>
          <div class="layout-editor-row" style="font-size:11.5px;color:#e0e0e0">
            <label style="display:flex;align-items:center;gap:6px;flex:1;min-width:140px">
              <span>🔍 ${zh ? '大小' : 'Size'}: <b id="le-scale-val">${Math.round(draft[selected].scale * 100)}%</b></span>
              <input type="range" id="le-scale" min="70" max="145" step="5" value="${Math.round(draft[selected].scale * 100)}" style="flex:1" />
            </label>
            <label style="display:flex;align-items:center;gap:6px;flex:1;min-width:140px">
              <span>👁️ ${zh ? '透明度' : 'Alpha'}: <b id="le-alpha-val">${Math.round(draft.opacity * 100)}%</b></span>
              <input type="range" id="le-alpha" min="45" max="100" step="5" value="${Math.round(draft.opacity * 100)}" style="flex:1" />
            </label>
          </div>
        </div>
        ${(['attack', 'skill', 'jump', 'interact', 'hotbar'] as KeyId[])
          .map((k) => {
            const m = meta[k];
            const p = draft[k];
            return `
              <div
                class="layout-drag-handle ${m.pill ? 'rect-pill' : ''} ${k === selected ? 'selected' : ''}"
                data-key="${k}"
                style="left:${p.xPct}%;top:${p.yPct}%;width:${m.w}px;height:${m.h}px;transform:translate(-50%,-50%) scale(${p.scale});opacity:${draft.opacity}"
              >
                <span class="layout-handle-ico">${m.ico}</span>
                <span class="layout-handle-lbl">${m.lbl}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    const overlay = this.modalRoot.querySelector<HTMLElement>('#layout-editor-overlay');
    const selNameEl = this.modalRoot.querySelector<HTMLElement>('#le-sel-name');
    const scaleInput = this.modalRoot.querySelector<HTMLInputElement>('#le-scale');
    const scaleVal = this.modalRoot.querySelector<HTMLElement>('#le-scale-val');
    const alphaInput = this.modalRoot.querySelector<HTMLInputElement>('#le-alpha');
    const alphaVal = this.modalRoot.querySelector<HTMLElement>('#le-alpha-val');
    const handles = Array.from(this.modalRoot.querySelectorAll<HTMLElement>('.layout-drag-handle'));

    const syncHandleVisuals = () => {
      for (const h of handles) {
        const k = h.dataset.key as KeyId;
        const p = draft[k];
        h.style.left = `${p.xPct}%`;
        h.style.top = `${p.yPct}%`;
        h.style.transform = `translate(-50%, -50%) scale(${p.scale})`;
        h.style.opacity = String(draft.opacity);
        h.classList.toggle('selected', k === selected);
      }
      if (selNameEl) selNameEl.textContent = meta[selected].lbl;
      if (scaleInput) scaleInput.value = String(Math.round(draft[selected].scale * 100));
      if (scaleVal) scaleVal.textContent = `${Math.round(draft[selected].scale * 100)}%`;
      if (alphaInput) alphaInput.value = String(Math.round(draft.opacity * 100));
      if (alphaVal) alphaVal.textContent = `${Math.round(draft.opacity * 100)}%`;
    };

    let dragKey: KeyId | null = null;
    let dragPointerId: number | null = null;

    for (const h of handles) {
      h.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        selected = h.dataset.key as KeyId;
        dragKey = selected;
        dragPointerId = ev.pointerId;
        try {
          h.setPointerCapture(ev.pointerId);
        } catch {
          // ignore
        }
        syncHandleVisuals();
      });
    }

    overlay?.addEventListener('pointermove', (ev) => {
      if (!dragKey || dragPointerId !== ev.pointerId) return;
      ev.preventDefault();
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      draft[dragKey].xPct = Math.round(Math.max(6, Math.min(94, (ev.clientX / vw) * 100)) * 10) / 10;
      draft[dragKey].yPct = Math.round(Math.max(14, Math.min(93, (ev.clientY / vh) * 100)) * 10) / 10;
      syncHandleVisuals();
    });

    const endDrag = (ev: PointerEvent) => {
      if (dragPointerId === ev.pointerId) {
        dragKey = null;
        dragPointerId = null;
      }
    };
    overlay?.addEventListener('pointerup', endDrag);
    overlay?.addEventListener('pointercancel', endDrag);

    scaleInput?.addEventListener('input', () => {
      draft[selected].scale = Math.max(0.7, Math.min(1.45, Number(scaleInput.value) / 100));
      syncHandleVisuals();
    });
    alphaInput?.addEventListener('input', () => {
      draft.opacity = Math.max(0.45, Math.min(1, Number(alphaInput.value) / 100));
      syncHandleVisuals();
    });

    this.modalRoot.querySelector('#le-reset')?.addEventListener('click', () => {
      s.customTouchLayout = { enabled: false };
      this.actions.onControlModeChanged();
      this.closeModal();
      this.showBanner(
        zh ? '↺ 已恢復預設按鍵佈局' : '↺ Default Button Layout Restored',
        zh ? '隨時可喺設定再次拖曳自定義位置！' : 'Open Settings anytime to customize again!',
        1800
      );
    });
    this.modalRoot.querySelector('#le-cancel')?.addEventListener('click', () => {
      this.openModal('settings');
    });
    this.modalRoot.querySelector('#le-save')?.addEventListener('click', () => {
      s.customTouchLayout = {
        enabled: true,
        attack: { ...draft.attack },
        skill: { ...draft.skill },
        jump: { ...draft.jump },
        interact: { ...draft.interact },
        hotbar: { ...draft.hotbar },
        opacity: draft.opacity,
      };
      this.actions.onControlModeChanged();
      this.closeModal();
      this.showBanner(
        zh ? '💾 自定義按鍵擺位已儲存！' : '💾 Custom Button Layout Saved!',
        zh ? '新位置與大細已即時套用並同步雲端存檔！' : 'Applied immediately and synced to cloud save!',
        2000
      );
    });
  }

  private renderControlsModal(): void {
    const zh = this.isZh();
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-ui="true">
        <div class="soul-modal" style="max-width:540px">
          <div class="modal-header">
            <div class="modal-title">🎮 ${zh ? '操控指南 · Controls' : 'Controls'}</div>
            <button class="btn-close" id="modal-close">✕</button>
          </div>
          <div class="modal-scroll" style="font-size:13.5px;line-height:1.65">
            <div class="gear-card">
              <div style="font-weight:900;color:#ffd54f">${zh ? '📱 手機雙手混合模式（預設・最推薦）' : '📱 Mobile Dual-Thumb Hybrid (Default)'}</div>
              <div>${
                zh
                  ? '• 左半螢幕拖曳：浮動彈性搖桿 360° 移動（輕點亦可普攻）<br>• 右下紅色主鍵：<b>按實＝連續普攻</b>，<b>按實向上／右上拉動＝即出戰技</b>！<br>• 藍色跳躍鍵：跳過金光波、神殿裂縫／水面／岩漿並附帶閃避無敵幀！<br>• 底部 1–5 格：切主武、紅水、烤雞腿、召魂鈴骨灰與靈藥聖杯瓶'
                  : '• Left half drag: Floating elastic joystick (quick tap also attacks)<br>• Red Orb: <b>Hold for Continuous Basic Attack</b>, <b>Drag Up / Up-Right to Cast Weapon Skill</b>!<br>• Blue Jump Orb: Jump shockwaves, chasms, water & lava with i-frames<br>• Bottom Hotbar 1-5: Switch weapons, potions, chicken legs, Spirit Ashes & Physick'
              }</div>
            </div>
            <div class="gear-card">
              <div style="font-weight:900;color:#40c4ff">${zh ? '☝️ 單指 PuniCon 模式（可於設定切換）' : '☝️ Single-Finger PuniCon Mode (In Settings)'}</div>
              <div>${
                zh
                  ? '與《浮空忍譚》一致：全螢幕拖曳移動、輕點普攻、快滑跳躍閃避、長按蓄力施放武器大招！'
                  : 'Drag anywhere to move, Tap to attack, Fast Flick to jump/dodge, Hold to charge & cast Skill!'
              }</div>
            </div>
            <div class="gear-card">
              <div style="font-weight:900;color:#69f0ae">${zh ? '💻 電腦鍵鼠操控' : '💻 Desktop Keyboard & Mouse'}</div>
              <div>WASD / 方向鍵移動 · 左鍵 / J 輕點普攻與長按放技 · Space 跳躍閃避 · E 互動 · 1-4 切武器 · 5-6 補品 · T 天賦樹 · I 裝備欄</div>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalRoot.querySelector('#btn-open-story-from-coop')?.addEventListener('click', () => this.openModal('story'));
    this.modalRoot.querySelector('#set-mode-playtest')?.addEventListener('click', () => {
      this.setPlayMode('playtest');
      this.renderSettingsModal();
    });
    this.modalRoot.querySelector('#set-mode-editor')?.addEventListener('click', () => {
      this.setPlayMode('editor');
      this.renderSettingsModal();
    });
  }
}
