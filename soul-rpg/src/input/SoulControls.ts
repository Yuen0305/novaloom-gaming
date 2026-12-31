import type { ControlMode, Handedness, WeaponId } from '../shared/types';

export interface ControlCallbacks {
  onMove: (x: number, y: number) => void;
  onAim: (angle: number | null) => void;
  onAttackTap: () => void;
  onAutoAttackChange: (held: boolean) => void;
  onChargeStart: () => void;
  onChargeEnd: (wasCharged: boolean) => void;
  onJumpDodge: (dirX?: number, dirY?: number) => void;
  onInteract: () => void;
  onSelectWeapon: (w: WeaponId) => void;
  onUsePotion: () => void;
  onUseChickenLeg: () => void;
  onToggleTalents: () => void;
  onToggleInventory: () => void;
}

/**
 * Dual-Mode Mobile + Desktop Controls for SOUL:
 * 1. Hybrid Dual-Thumb (Default on Mobile Landscape):
 *    - Left half of screen: Floating elastic PuniCon-style virtual joystick (360° smooth move)
 *    - Right Action Cluster: Big Attack/Hold-Skill orb (Tap = combo attack, Hold >= 260ms = charge & unleash Weapon Skill!) + Jump/Roll orb + Context Interact button
 * 2. Single-Finger PuniCon Mode (Optional toggle from Sky Shinobi):
 *    - Drag anywhere to move, Quick Tap to attack, Fast Flick to jump/dodge, Hold >= 260ms to charge & release Skill!
 * 3. Desktop Keyboard + Mouse:
 *    - WASD/Arrows move, Left Click or J tap/hold attack & skill, Space jump/dodge, E interact, 1-4 weapons, 5-6 consumables, T Talents, I Inventory.
 */
export class SoulControls {
  private host: HTMLElement;
  private cb: ControlCallbacks;
  private mode: ControlMode = 'hybrid_dual';
  private handedness: Handedness = 'right_attack';
  private customLayoutActive = false;
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Floating joystick / PuniCon pointer
  private joyPointerId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyCur = { x: 0, y: 0 };
  private joyDownTime = 0;
  private joyLastEventTs = 0;
  private joyMaxDist = 0;
  private joyInCharge = false;
  private joyHoldTimer: ReturnType<typeof setTimeout> | null = null;

  // Keyboard & mouse state
  private keys = new Set<string>();
  private mouseDown = false;
  private mouseDownTime = 0;
  private mouseHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private mouseCharging = false;

  // Action button hold / swipe-up-for-skill / twin-stick aim state (Right thumb Attack/Skill orb!)
  private atkBtnHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private atkBtnCharging = false;
  private atkPointerId: number | null = null;
  private atkOrigin = { x: 0, y: 0 };
  private atkCur = { x: 0, y: 0 };
  private atkSkillPullRatio = 0;
  private atkSkillFired = false;
  private atkTwinAiming = false;

  constructor(host: HTMLElement, cb: ControlCallbacks) {
    this.host = host;
    this.cb = cb;

    this.overlay = document.createElement('canvas');
    this.overlay.className = 'touch-overlay';
    this.host.appendChild(this.overlay);
    this.ctx = this.overlay.getContext('2d')!;

    this.resize();
    this.bind();
  }

  public setMode(mode: ControlMode): void {
    this.mode = mode;
    this.renderOverlay();
  }

  public setHandedness(handedness: Handedness): void {
    this.handedness = handedness;
    this.renderOverlay();
  }

  public setCustomLayoutActive(active: boolean): void {
    this.customLayoutActive = active;
  }

  public resize(): void {
    const rect = this.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.max(1, Math.floor(rect.width * dpr));
    this.overlay.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderOverlay();
  }

  public triggerAttackBtnDown(pointerId?: number, clientX?: number, clientY?: number): void {
    this.atkBtnCharging = false;
    this.atkTwinAiming = false;
    this.atkSkillPullRatio = 0;
    this.atkSkillFired = false;
    if (this.atkBtnHoldTimer) {
      clearTimeout(this.atkBtnHoldTimer);
      this.atkBtnHoldTimer = null;
    }
    if (pointerId !== undefined && clientX !== undefined && clientY !== undefined) {
      this.atkPointerId = pointerId;
      this.atkOrigin = { x: clientX, y: clientY };
      this.atkCur = { x: clientX, y: clientY };
    }
    // Immediate snappy attack + continuous auto-attack while held (撳實連續普攻!)
    this.cb.onAttackTap();
    this.cb.onAutoAttackChange(true);
    this.renderOverlay();
  }

  public triggerAttackBtnMove(pointerId: number, clientX: number, clientY: number): void {
    if (this.atkPointerId !== pointerId) return;
    this.atkCur = { x: clientX, y: clientY };
    const dx = clientX - this.atkOrigin.x;
    const dy = clientY - this.atkOrigin.y;

    // Dedicated standalone Skill button handles Weapon Skills now; dragging on Attack orb purely twin-stick aims cleanly!
    if (Math.hypot(dx, dy) >= 16) {
      this.atkTwinAiming = true;
      this.cb.onAutoAttackChange(true);
      this.cb.onAim(Math.atan2(dy, dx));
    }
    this.renderOverlay();
  }

  public triggerAttackBtnUp(pointerId?: number): void {
    if (pointerId !== undefined && this.atkPointerId !== null && this.atkPointerId !== pointerId) return;
    this.atkPointerId = null;
    this.atkSkillPullRatio = 0;
    this.atkSkillFired = false;
    if (this.atkBtnHoldTimer) {
      clearTimeout(this.atkBtnHoldTimer);
      this.atkBtnHoldTimer = null;
    }
    this.cb.onAutoAttackChange(false);
    if (this.atkTwinAiming) {
      this.atkTwinAiming = false;
      this.cb.onAim(null);
    }
    this.atkBtnCharging = false;
    this.renderOverlay();
  }

  private onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-ui="true"]')) return;

    // Mouse desktop aiming & clicking: Left Click = Strafe-Attack (hold for continuous combo!), Right Click = Charge/Unleash Skill!
    if (e.pointerType === 'mouse') {
      this.updateMouseAim(e);
      if (e.button === 2) {
        this.cb.onChargeStart();
        this.mouseCharging = true;
        return;
      }
      if (e.button !== 0) return;
      this.mouseDown = true;
      this.mouseDownTime = performance.now();
      this.mouseCharging = false;
      this.cb.onAttackTap();
      this.cb.onAutoAttackChange(true);
      return;
    }

    // Touch input
    const rect = this.host.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // In hybrid_dual mode: right_attack = left 62% joystick; left_attack = right 62% joystick!
    // When custom touch button layout is active, any empty touch outside [data-ui="true"] buttons drives the joystick cleanly!
    if (this.mode === 'hybrid_dual' && !this.customLayoutActive) {
      if (this.handedness === 'left_attack' && x < rect.width * 0.38) {
        return;
      }
      if (this.handedness !== 'left_attack' && x > rect.width * 0.62) {
        return;
      }
    }
    if (this.joyPointerId !== null) {
      // Auto-recover if iOS Safari dropped a pointerup/cancel during a frame spike so movement NEVER locks up!
      if (performance.now() - this.joyLastEventTs > 4000) {
        this.forceReleaseJoystick();
      } else {
        return;
      }
    }

    e.preventDefault();
    this.joyPointerId = e.pointerId;
    this.joyOrigin = { x, y };
    this.joyCur = { x, y };
    this.joyDownTime = performance.now();
    this.joyLastEventTs = this.joyDownTime;
    this.joyMaxDist = 0;
    this.joyInCharge = false;

    if (this.mode === 'punicon_single') {
      if (this.joyHoldTimer) clearTimeout(this.joyHoldTimer);
      this.joyHoldTimer = setTimeout(() => {
        if (this.joyPointerId === e.pointerId && this.joyMaxDist < 22) {
          this.joyInCharge = true;
          this.cb.onChargeStart();
          this.renderOverlay();
        }
      }, 250);
    }
    this.renderOverlay();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      this.updateMouseAim(e);
      return;
    }
    if (e.pointerId !== this.joyPointerId) return;
    e.preventDefault();
    this.joyLastEventTs = performance.now();

    const rect = this.host.getBoundingClientRect();
    this.joyCur = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const dx = this.joyCur.x - this.joyOrigin.x;
    const dy = this.joyCur.y - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.joyMaxDist) this.joyMaxDist = dist;

    if (this.joyInCharge) {
      this.cb.onMove(0, 0);
    } else if (dist > 10) {
      if (this.joyHoldTimer) {
        clearTimeout(this.joyHoldTimer);
        this.joyHoldTimer = null;
      }
      const norm = Math.min(1, dist / 52);
      this.cb.onMove((dx / dist) * norm, (dy / dist) * norm);
      if (!this.atkTwinAiming) this.cb.onAim(null);
    } else {
      this.cb.onMove(0, 0);
    }
    this.renderOverlay();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 2 && this.mouseCharging) {
        this.mouseCharging = false;
        this.cb.onChargeEnd(true);
        return;
      }
      if (!this.mouseDown) return;
      this.mouseDown = false;
      this.cb.onAutoAttackChange(false);
      if (this.mouseHoldTimer) {
        clearTimeout(this.mouseHoldTimer);
        this.mouseHoldTimer = null;
      }
      return;
    }

    if (e.pointerId !== this.joyPointerId) return;
    e.preventDefault();
    this.joyLastEventTs = performance.now();
    if (this.joyHoldTimer) {
      clearTimeout(this.joyHoldTimer);
      this.joyHoldTimer = null;
    }

    const elapsed = performance.now() - this.joyDownTime;
    const dx = this.joyCur.x - this.joyOrigin.x;
    const dy = this.joyCur.y - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);

    if (this.joyInCharge) {
      this.joyInCharge = false;
      this.cb.onChargeEnd(true);
    } else if (elapsed < 220 && this.joyMaxDist < 18) {
      // Quick tap on left/screen triggers attack even in hybrid mode (matches user's exact request!)
      this.cb.onAttackTap();
    } else if (this.mode === 'punicon_single' && elapsed < 260 && dist >= 36) {
      this.cb.onJumpDodge(dx / dist, dy / dist);
    }

    this.joyPointerId = null;
    this.cb.onMove(0, 0);
    this.renderOverlay();
  };

  private updateMouseAim(e: PointerEvent): void {
    const rect = this.host.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;
    if (Math.hypot(dx, dy) > 12) {
      this.cb.onAim(Math.atan2(dy, dx));
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const c = e.code;
    if (e.repeat && (c === 'KeyJ' || c === 'Space')) return;
    this.keys.add(c);
    this.syncKeyboardMove();

    if (c === 'Space') {
      e.preventDefault();
      const v = this.getKeyVec();
      this.cb.onJumpDodge(v.x || undefined, v.y || undefined);
    } else if (c === 'KeyJ') {
      e.preventDefault();
      this.triggerAttackBtnDown();
    } else if (c === 'KeyK') {
      e.preventDefault();
      this.cb.onChargeEnd(true);
    } else if (c === 'KeyE') {
      this.cb.onInteract();
    } else if (c === 'KeyT') {
      this.cb.onToggleTalents();
    } else if (c === 'KeyI' || c === 'Tab') {
      e.preventDefault();
      this.cb.onToggleInventory();
    } else if (c === 'Digit1') {
      this.cb.onSelectWeapon('sword');
    } else if (c === 'Digit2') {
      this.cb.onSelectWeapon('fire_staff');
    } else if (c === 'Digit3') {
      this.cb.onSelectWeapon('bow');
    } else if (c === 'Digit4') {
      this.cb.onSelectWeapon('egg_bazooka');
    } else if (c === 'Digit5' || c === 'KeyQ') {
      this.cb.onUsePotion();
    } else if (c === 'Digit6' || c === 'KeyR') {
      this.cb.onUseChickenLeg();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyJ') {
      this.triggerAttackBtnUp();
    }
    this.syncKeyboardMove();
  };

  private getKeyVec(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  private syncKeyboardMove(): void {
    if (this.joyPointerId !== null) return;
    const v = this.getKeyVec();
    this.cb.onMove(v.x, v.y);
  }

  private renderOverlay(): void {
    const rect = this.host.getBoundingClientRect();
    this.ctx.clearRect(0, 0, rect.width, rect.height);
    const ctx = this.ctx;

    // 1. Left-Thumb Floating Elastic Virtual Joystick
    if (this.joyPointerId !== null) {
      const ox = this.joyOrigin.x;
      const oy = this.joyOrigin.y;
      const dx = this.joyCur.x - ox;
      const dy = this.joyCur.y - oy;
      const dist = Math.hypot(dx, dy);
      const maxR = 54;
      const knobX = dist > maxR ? ox + (dx / dist) * maxR : this.joyCur.x;
      const knobY = dist > maxR ? oy + (dy / dist) * maxR : this.joyCur.y;

      ctx.save();
      ctx.beginPath();
      ctx.arc(ox, oy, maxR, 0, Math.PI * 2);
      ctx.fillStyle = this.joyInCharge ? 'rgba(255, 213, 79, 0.25)' : 'rgba(20, 16, 26, 0.32)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = this.joyInCharge ? '#ffd54f' : 'rgba(245, 208, 118, 0.72)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(knobX, knobY, 22, 0, Math.PI * 2);
      ctx.fillStyle = this.joyInCharge ? 'rgba(255, 213, 79, 0.85)' : 'rgba(245, 208, 118, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff8e1';
      ctx.stroke();
      ctx.restore();
    }

    // 2. Right-Thumb Swipe-Up-for-Skill Visual Tether & Pulsing Lightning Orb Guide!
    if (this.atkPointerId !== null && (this.atkSkillPullRatio > 0.05 || this.atkSkillFired)) {
      const ox = this.atkOrigin.x - rect.left;
      const oy = this.atkOrigin.y - rect.top;
      const cx = this.atkCur.x - rect.left;
      const cy = this.atkCur.y - rect.top;
      const ready = this.atkSkillFired || this.atkSkillPullRatio >= 0.8;

      ctx.save();
      // Glowing tether line from attack button up toward thumb
      ctx.strokeStyle = ready ? '#ffea00' : '#ce93d8';
      ctx.lineWidth = ready ? 5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Target skill ring floating above attack orb
      const targetY = oy - 54;
      ctx.beginPath();
      ctx.arc(ox, targetY, 24, 0, Math.PI * 2);
      ctx.fillStyle = ready ? 'rgba(255, 213, 79, 0.35)' : 'rgba(186, 104, 200, 0.25)';
      ctx.fill();
      ctx.strokeStyle = ready ? '#ffea00' : '#e1bee7';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ready ? '#fff8e1' : '#f3e5f5';
      ctx.fillText(ready ? '⚡ 戰技!' : '▲ ⚡', ox, targetY);
      ctx.restore();
    }
  }

  public forceReleaseJoystick(): void {
    if (this.joyHoldTimer) {
      clearTimeout(this.joyHoldTimer);
      this.joyHoldTimer = null;
    }
    if (this.joyInCharge) {
      this.joyInCharge = false;
      this.cb.onChargeEnd(false);
    }
    this.joyPointerId = null;
    this.atkPointerId = null;
    this.atkTwinAiming = false;
    this.atkSkillPullRatio = 0;
    this.atkSkillFired = false;
    this.cb.onAutoAttackChange(false);
    this.cb.onMove(0, 0);
    this.renderOverlay();
  }

  private onTouchSafetyEnd = (e: TouchEvent) => {
    // Ironclad iOS Safari safeguard: if zero fingers remain on screen, NEVER leave joystick or attack button stuck!
    if (e.touches.length === 0 && (this.joyPointerId !== null || this.atkPointerId !== null)) {
      this.forceReleaseJoystick();
    }
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.forceReleaseJoystick();
  };

  private onResize = () => this.resize();

  private bind(): void {
    this.host.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    this.host.addEventListener('contextmenu', (ev) => ev.preventDefault());
    window.addEventListener('pointermove', this.onPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onPointerUp, { passive: false });
    window.addEventListener('pointercancel', this.onPointerUp, { passive: false });
    window.addEventListener('touchend', this.onTouchSafetyEnd, { passive: true });
    window.addEventListener('touchcancel', this.onTouchSafetyEnd, { passive: true });
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }
}
