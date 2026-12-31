import type {
  CoopDungeonId,
  CoopRoomListing,
  CoopRoomState,
  OnlineHeroSnapshot,
  OnlineMobHitEvent,
  OnlineMobSnapshot,
  OnlineRosterEntry,
} from '../../shared/onlineTypes';
import type { BossId, ZoneId } from '../shared/types';
import type { SoulEngine } from '../engine/SoulEngine';

export interface RemoteHeroRenderState extends OnlineHeroSnapshot {
  renderX: number;
  renderY: number;
  renderZ: number;
  reviveHoldSec: number;
}

export interface OnlineClientHooks {
  onStatusChanged: () => void;
  onRoomStateChanged: (room: CoopRoomState | null) => void;
  onRoomError: (message: string) => void;
  onCoopStart: (payload: {
    code: string;
    dungeonId: CoopDungeonId;
    zone: ZoneId;
    bossId: BossId;
    bossHp: number;
    bossMaxHp: number;
    spawnX: number;
    spawnY: number;
    isHost: boolean;
  }) => void;
  onCoopVictory: (dungeonId: CoopDungeonId, room: CoopRoomState) => void;
  onCoopRevived: (targetId: string, byName: string) => void;
}

const NAME_STORAGE_KEY = 'soul_online_nickname_v1';

export class SoulOnlineClient {
  public connected = false;
  public playerId = '';
  public nickname: string;
  public onlineCount = 1;
  public zoneCount = 1;
  public rooms: CoopRoomListing[] = [];
  public roster: OnlineRosterEntry[] = [];
  public currentRoom: CoopRoomState | null = null;
  public isCoopHost = false;
  public isZoneHost = true;
  public remoteHeroes = new Map<string, RemoteHeroRenderState>();

  private ws: WebSocket | null = null;
  private hooks: OnlineClientHooks;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private stateSendAccum = 0;
  private bossPosAccum = 0;
  private mobSyncAccum = 0;
  private pingAccum = 0;
  private disposed = false;
  // Automatic HTTPS polling fallback when tunnel does not proxy WebSocket (e.g., Tunnelmole free tier!)
  private useHttpFallback = false;
  private httpSessionId = '';
  private httpOutbox: Record<string, unknown>[] = [];
  private httpPollInFlight = false;
  private httpPollAccum = 0;
  private wsEverOpened = false;
  private reconnectAttempt = 0;
  private lastEngine: SoulEngine | null = null;

  constructor(hooks: OnlineClientHooks) {
    this.hooks = hooks;
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(NAME_STORAGE_KEY) : null;
    this.nickname = saved?.trim() || `勇者#${Math.floor(100 + Math.random() * 900)}`;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (!this.disposed && this.lastEngine) {
          this.reconnectAttempt = 0;
          this.connect(this.lastEngine);
        }
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.disposed && this.lastEngine) {
          if (!this.connected || this.useHttpFallback) {
            this.connect(this.lastEngine);
          }
        }
      });
    }
  }

  public setNickname(name: string): void {
    const clean = name.replace(/[<>&"']/g, '').trim().slice(0, 14);
    if (!clean) return;
    this.nickname = clean;
    try {
      localStorage.setItem(NAME_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    this.hooks.onStatusChanged();
  }

  public connect(engine: SoulEngine): void {
    if (this.disposed) return;
    this.lastEngine = engine;
    if (this.useHttpFallback) {
      this.connected = true;
      this.sendHello(engine);
      this.flushHttpPoll(engine);
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws-soul`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.wsEverOpened = true;
        this.reconnectAttempt = 0;
        this.connected = true;
        this.sendHello(engine);
        this.hooks.onStatusChanged();
      };

      ws.onmessage = (ev) => {
        this.handleMessage(String(ev.data || ''), engine);
      };

      ws.onclose = () => {
        this.ws = null;
        if (!this.wsEverOpened && !this.disposed) {
          // WebSocket rejected (e.g. HTTP-only tunnel) -> seamlessly activate HTTPS live multiplayer!
          this.useHttpFallback = true;
          this.connect(engine);
          return;
        }
        this.connected = false;
        this.hooks.onStatusChanged();
        if (!this.disposed) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          const delay = Math.min(8000, 1200 + this.reconnectAttempt * 1000);
          this.reconnectAttempt += 1;
          this.reconnectTimer = setTimeout(() => this.connect(engine), delay);
        }
      };

      ws.onerror = () => {
        // handled in onclose
      };
    } catch {
      this.useHttpFallback = true;
      this.connect(engine);
    }
  }

  private sendHello(engine: SoulEngine): void {
    this.send({
      type: 'hello',
      name: this.nickname,
      heroClass: engine.save.heroClass,
      level: engine.save.level,
      appearanceTier: engine.stats.appearanceTier,
      weaponTier: engine.stats.weaponTier,
      activeWeapon: engine.save.activeWeapon,
      zone: engine.zoneDef.id,
      x: engine.px,
      y: engine.py,
      hp: engine.save.hp,
      maxHp: engine.stats.maxHp,
      activityZh: engine.getLiveActivityLabelZh(),
    });
  }

  private flushHttpPoll(engine: SoulEngine): void {
    if (this.disposed || this.httpPollInFlight) return;
    this.httpPollInFlight = true;
    const batch = this.httpOutbox.splice(0, this.httpOutbox.length);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), 5500) : null;
    const prevSid = this.httpSessionId;
    fetch('/api/soul-online/poll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: prevSid || undefined, messages: batch }),
      signal: controller?.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sessionId?: string; events?: string[] } | null) => {
        if (!data) {
          this.connected = false;
          this.hooks.onStatusChanged();
          return;
        }
        if (data.sessionId && data.sessionId !== prevSid) {
          this.httpSessionId = data.sessionId;
          // Server assigned a fresh session (e.g. brief reconnect) -> auto re-hello transparently!
          if (prevSid) this.sendHello(engine);
        } else if (data.sessionId) {
          this.httpSessionId = data.sessionId;
        }
        if (!this.connected) {
          this.connected = true;
          this.hooks.onStatusChanged();
        }
        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            this.handleMessage(ev, engine);
          }
        }
      })
      .catch(() => {
        // Silent retry on next poll tick — NEVER freeze or reset local gameplay!
      })
      .finally(() => {
        if (abortTimer) clearTimeout(abortTimer);
        this.httpPollInFlight = false;
      });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }

  private send(payload: Record<string, unknown>): void {
    if (this.useHttpFallback) {
      // Keep only latest 'state' packet in outbox to prevent buildup
      if (payload.type === 'state') {
        const idx = this.httpOutbox.findIndex((m) => m.type === 'state');
        if (idx !== -1) this.httpOutbox[idx] = payload;
        else this.httpOutbox.push(payload);
      } else if (this.httpOutbox.length < 24) {
        this.httpOutbox.push(payload);
      }
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  private handleMessage(raw: string, engine: SoulEngine): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    const type = String(msg.type || '');

    if (type === 'welcome') {
      this.playerId = String(msg.playerId || '');
      engine.localOnlinePlayerId = this.playerId;
      this.onlineCount = Number(msg.onlineCount || 1);
      this.rooms = (msg.rooms as CoopRoomListing[]) || [];
      this.roster = (msg.roster as OnlineRosterEntry[]) || [];
      this.hooks.onStatusChanged();
      return;
    }

    if (type === 'lobby_info') {
      this.onlineCount = Number(msg.onlineCount || 1);
      this.rooms = (msg.rooms as CoopRoomListing[]) || [];
      if (Array.isArray(msg.roster)) this.roster = msg.roster as OnlineRosterEntry[];
      this.hooks.onStatusChanged();
      return;
    }

    if (type === 'room_state') {
      this.currentRoom = (msg.room as CoopRoomState | null) ?? null;
      this.isCoopHost = Boolean(this.currentRoom && this.currentRoom.hostId === this.playerId);
      this.hooks.onRoomStateChanged(this.currentRoom);
      return;
    }

    if (type === 'room_error') {
      this.hooks.onRoomError(String(msg.message || 'Room error'));
      return;
    }

    if (type === 'coop_start') {
      this.isCoopHost = Boolean(msg.isHost);
      this.hooks.onCoopStart({
        code: String(msg.code || ''),
        dungeonId: msg.dungeonId as CoopDungeonId,
        zone: msg.zone as ZoneId,
        bossId: msg.bossId as BossId,
        bossHp: Number(msg.bossHp || 5000),
        bossMaxHp: Number(msg.bossMaxHp || 5000),
        spawnX: Number(msg.spawnX || 700),
        spawnY: Number(msg.spawnY || 900),
        isHost: Boolean(msg.isHost),
      });
      return;
    }

    if (type === 'coop_victory') {
      const room = msg.room as CoopRoomState;
      this.currentRoom = room;
      this.hooks.onCoopVictory(msg.dungeonId as CoopDungeonId, room);
      return;
    }

    if (type === 'coop_revived') {
      const targetId = String(msg.targetId || '');
      const byName = String(msg.byName || '');
      this.hooks.onCoopRevived(targetId, byName);
      return;
    }

    if (type === 'zone_mob_hit_evt') {
      engine.applyRemoteMobHit(msg as unknown as OnlineMobHitEvent);
      return;
    }

    if (type === 'world_sync') {
      this.onlineCount = Number(msg.onlineCount || 1);
      this.zoneCount = Number(msg.zoneCount || 1);
      if (typeof msg.isZoneHost === 'boolean') {
        this.isZoneHost = msg.isZoneHost;
      }
      const peers = (msg.peers as OnlineHeroSnapshot[]) || [];
      const seen = new Set<string>();
      for (const p of peers) {
        seen.add(p.id);
        const existing = this.remoteHeroes.get(p.id);
        if (existing) {
          Object.assign(existing, p);
        } else {
          this.remoteHeroes.set(p.id, {
            ...p,
            renderX: p.x,
            renderY: p.y,
            renderZ: p.z,
            reviveHoldSec: 0,
          });
        }
      }
      for (const id of this.remoteHeroes.keys()) {
        if (!seen.has(id)) this.remoteHeroes.delete(id);
      }

      // Synchronize Co-op Raid Boss authoritative HP & Host Position!
      const bossSync = msg.boss as CoopRoomState['boss'] | undefined;
      if (engine.coopMode && bossSync && engine.boss && !engine.boss.defeated) {
        engine.boss.maxHp = bossSync.maxHp;
        engine.boss.hp = Math.min(engine.boss.hp, bossSync.hp);
        // Smoothly pull toward server truth if diverged
        if (Math.abs(engine.boss.hp - bossSync.hp) > 40) {
          engine.boss.hp = bossSync.hp;
        }
        if (bossSync.enraged && !engine.boss.enraged) {
          engine.boss.enraged = true;
          engine.boss.phase = 2;
        }
        if (!this.isCoopHost) {
          engine.boss.x += (bossSync.x - engine.boss.x) * 0.25;
          engine.boss.y += (bossSync.y - engine.boss.y) * 0.25;
          engine.boss.facing = bossSync.facing;
        }
      }

      // Synchronize shared overworld wild monsters from Zone Authority Host!
      if (!engine.coopMode && !this.isZoneHost && Array.isArray(msg.mobs)) {
        engine.applySharedOverworldMobs(msg.mobs as OnlineMobSnapshot[]);
      }
    }
  }

  public tick(dt: number, engine: SoulEngine): void {
    // Smoothly interpolate all remote online heroes at 60fps
    const lerp = Math.min(1, dt * 13);
    for (const h of this.remoteHeroes.values()) {
      h.renderX += (h.x - h.renderX) * lerp;
      h.renderY += (h.y - h.renderY) * lerp;
      h.renderZ += (h.z - h.renderZ) * lerp;

      // Co-op teammate revive proximity check!
      if (engine.coopMode && !engine.coopDowned && !engine.dead && h.downed) {
        const dist = Math.hypot(h.renderX - engine.px, h.renderY - engine.py);
        if (dist <= 78) {
          h.reviveHoldSec += dt;
          if (h.reviveHoldSec >= 2.2) {
            h.reviveHoldSec = 0;
            this.send({ type: 'coop_revive', targetId: h.id });
          }
        } else {
          h.reviveHoldSec = Math.max(0, h.reviveHoldSec - dt * 1.5);
        }
      } else {
        h.reviveHoldSec = 0;
      }
    }

    if (!this.connected && !this.useHttpFallback) return;

    // Active WebSocket keep-alive ping every 15s so mobile proxies/tunnels NEVER drop idle sockets!
    if (!this.useHttpFallback && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.pingAccum += dt;
      if (this.pingAccum >= 15) {
        this.pingAccum = 0;
        this.send({ type: 'ping' });
      }
    }

    // Stream local state at 15Hz (WS) or 5Hz (HTTPS fallback)
    const sendInterval = this.useHttpFallback ? 0.2 : 0.066;
    this.stateSendAccum += dt;
    if (this.stateSendAccum >= sendInterval) {
      this.stateSendAccum = 0;
      this.send({
        type: 'state',
        name: this.nickname,
        heroClass: engine.save.heroClass,
        level: engine.save.level,
        appearanceTier: engine.stats.appearanceTier,
        weaponTier: engine.stats.weaponTier,
        activeWeapon: engine.save.activeWeapon,
        zone: engine.zoneDef.id,
        x: engine.px,
        y: engine.py,
        z: engine.pz,
        facing: engine.pFacing,
        hp: engine.save.hp,
        maxHp: engine.stats.maxHp,
        swing: engine.attackSwingTimer > 0 || engine.weaponRecoilTimer > 0 || engine.whirlwindTimer > 0,
        downed: engine.coopDowned,
        activityZh: engine.getLiveActivityLabelZh(),
      });
    }

    if (this.useHttpFallback) {
      this.httpPollAccum += dt;
      if (this.httpPollAccum >= 0.22) {
        this.httpPollAccum = 0;
        this.flushHttpPoll(engine);
      }
    }

    // Co-op Host syncs Boss live position at 10Hz
    if (engine.coopMode && this.isCoopHost && engine.boss && !engine.boss.defeated) {
      this.bossPosAccum += dt;
      if (this.bossPosAccum >= 0.1) {
        this.bossPosAccum = 0;
        this.send({
          type: 'coop_boss_pos',
          x: engine.boss.x,
          y: engine.boss.y,
          facing: engine.boss.facing,
        });
      }
    }

    // Overworld Zone Host syncs shared wild monsters (~6Hz) whenever friends are in the same map!
    if (!engine.coopMode && !engine.boss && this.isZoneHost && this.zoneCount > 1) {
      this.mobSyncAccum += dt;
      if (this.mobSyncAccum >= 0.16) {
        this.mobSyncAccum = 0;
        this.send({
          type: 'zone_mobs_state',
          zone: engine.zoneDef.id,
          mobs: engine.exportSharedOverworldMobs(),
        });
      }
    }
  }

  public sendOverworldMobHit(payload: {
    zone: ZoneId;
    syncId: string;
    dmg: number;
    burnDps: number;
    hpAfter: number;
    maxHp: number;
    alreadyScaledAssist?: boolean;
  }): void {
    if ((!this.connected && !this.useHttpFallback) || this.zoneCount <= 1) return;
    this.send({
      type: 'zone_mob_hit',
      zone: payload.zone,
      syncId: payload.syncId,
      dmg: Math.round(payload.dmg),
      burnDps: Math.round(payload.burnDps),
      hpAfter: Math.round(payload.hpAfter),
      maxHp: Math.round(payload.maxHp),
      alreadyScaledAssist: Boolean(payload.alreadyScaledAssist),
    });
  }

  public sendCoopBossHit(dmg: number): void {
    this.send({ type: 'coop_boss_hit', dmg: Math.round(dmg) });
  }

  public sendEmote(text: string): void {
    this.send({ type: 'emote', text });
  }

  public createRoom(dungeonId: CoopDungeonId): void {
    this.send({ type: 'create_room', dungeonId });
  }

  public joinRoom(code: string): void {
    this.send({ type: 'join_room', code });
  }

  public setDungeon(dungeonId: CoopDungeonId): void {
    this.send({ type: 'set_dungeon', dungeonId });
  }

  public startCoop(): void {
    this.send({ type: 'start_coop' });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }
}
