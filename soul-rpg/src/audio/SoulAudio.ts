export type BgmTheme = 'none' | 'meadow' | 'temple' | 'boss' | 'boss_enraged';

export class SoulAudio {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.75;
  private bgmVolume = 0.45;
  private currentTheme: BgmTheme = 'none';
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private lastSfxTime = new Map<string, number>();

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolumes(sfx: number, bgm: number): void {
    this.sfxVolume = sfx;
    this.bgmVolume = bgm;
  }

  public setTheme(theme: BgmTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.step = 0;
    if (theme === 'none') return;

    const bpm =
      theme === 'meadow'
        ? 108
        : theme === 'temple'
          ? 118
          : theme === 'boss'
            ? 144
            : 176; // Enraged faster tempo just like SOUL!
    const intervalMs = Math.round((60 / bpm / 2) * 1000);
    this.bgmTimer = setInterval(() => this.playBgmStep(), intervalMs);
  }

  private playBgmStep(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.bgmVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const vol = this.bgmVolume * 0.14;

    const patterns: Record<Exclude<BgmTheme, 'none'>, { lead: number[]; bass: number[] }> = {
      meadow: {
        lead: [392, 0, 440, 494, 587, 0, 523, 494, 440, 0, 392, 330, 392, 0, 440, 0],
        bass: [196, 0, 196, 0, 220, 0, 220, 0, 165, 0, 165, 0, 147, 0, 196, 0],
      },
      temple: {
        lead: [294, 0, 349, 330, 294, 440, 415, 0, 349, 330, 294, 262, 294, 0, 220, 0],
        bass: [147, 0, 147, 147, 131, 0, 131, 0, 117, 0, 117, 131, 147, 0, 110, 0],
      },
      boss: {
        lead: [330, 330, 392, 330, 466, 440, 392, 330, 330, 392, 494, 440, 392, 349, 330, 294],
        bass: [110, 110, 131, 110, 147, 147, 131, 110, 110, 110, 165, 147, 131, 123, 110, 98],
      },
      boss_enraged: {
        lead: [440, 466, 523, 466, 587, 523, 659, 587, 440, 523, 659, 587, 698, 659, 587, 523],
        bass: [110, 110, 110, 147, 131, 131, 165, 147, 110, 110, 147, 165, 175, 165, 147, 131],
      },
    };

    const p = patterns[this.currentTheme as Exclude<BgmTheme, 'none'>];
    const i = this.step % p.lead.length;
    this.step += 1;

    const leadFreq = p.lead[i];
    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentTheme === 'meadow' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(leadFreq, now);
      gain.gain.setValueAtTime(vol * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.17);
    }

    const bassFreq = p.bass[i];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(vol * 0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public playSfx(name: string): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.sfxVolume <= 0.01) return;
    // Throttle rapid multi-hit SFX bursts (e.g. Egg Bazooka hitting 12 chicks) so iOS WebKit AudioNodes never pile up!
    const nowMs = performance.now();
    const prevMs = this.lastSfxTime.get(name) ?? 0;
    const minGap = name === 'hit' || name === 'coin' || name === 'clink' ? 55 : 35;
    if (nowMs - prevMs < minGap) return;
    this.lastSfxTime.set(name, nowMs);

    const now = this.ctx.currentTime;
    const v = this.sfxVolume * 0.24;

    const tone = (
      type: OscillatorType,
      f1: number,
      f2: number,
      dur: number,
      gainScale = 1.0,
      delay = 0
    ) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + delay + dur);
      g.gain.setValueAtTime(v * gainScale, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    switch (name) {
      case 'sword':
        tone('sawtooth', 480, 140, 0.11, 0.7);
        break;
      case 'whirlwind':
        tone('sawtooth', 260, 740, 0.22, 0.85);
        tone('triangle', 520, 180, 0.28, 0.7, 0.08);
        break;
      case 'bow':
        tone('triangle', 680, 220, 0.09, 0.7);
        break;
      case 'cast':
        tone('sine', 340, 780, 0.14, 0.7);
        break;
      case 'egg_launch':
        tone('square', 220, 90, 0.16, 0.9);
        tone('triangle', 520, 320, 0.1, 0.6, 0.03);
        break;
      case 'explosion':
        tone('sawtooth', 140, 36, 0.26, 1.1);
        tone('square', 90, 28, 0.22, 0.8);
        break;
      case 'hit':
        tone('square', 240, 95, 0.07, 0.6);
        break;
      case 'clink':
        tone('triangle', 1480, 980, 0.1, 0.95);
        tone('sine', 2100, 1700, 0.09, 0.6, 0.02);
        break;
      case 'hurt':
        tone('sawtooth', 190, 70, 0.18, 0.95);
        break;
      case 'jump':
        tone('triangle', 260, 560, 0.14, 0.75);
        break;
      case 'shockwave':
      case 'boss_slam':
        tone('sawtooth', 130, 42, 0.34, 1.0);
        break;
      case 'chicken':
        tone('square', 640, 920, 0.08, 0.7);
        tone('square', 840, 480, 0.1, 0.6, 0.09);
        break;
      case 'water_splash':
        tone('sine', 420, 140, 0.22, 0.8);
        break;
      case 'fire_roar':
        tone('sawtooth', 180, 62, 0.38, 1.0);
        tone('square', 310, 110, 0.28, 0.6, 0.05);
        break;
      case 'coin':
        tone('sine', 988, 1318, 0.09, 0.65);
        break;
      case 'heal':
        tone('sine', 523, 784, 0.16, 0.7);
        tone('sine', 659, 1046, 0.18, 0.6, 0.08);
        break;
      case 'loot':
      case 'unlock':
        tone('triangle', 523, 659, 0.12, 0.8);
        tone('triangle', 659, 784, 0.12, 0.8, 0.1);
        tone('triangle', 784, 1046, 0.22, 0.9, 0.2);
        break;
      case 'levelup':
      case 'victory':
        tone('square', 440, 440, 0.12, 0.75, 0);
        tone('square', 554, 554, 0.12, 0.75, 0.12);
        tone('square', 659, 659, 0.12, 0.75, 0.24);
        tone('square', 880, 880, 0.35, 0.9, 0.36);
        break;
      case 'poise_break':
        // Deep resonant Elden Ring Stagger / Poise Break metallic chime!
        tone('sine', 196, 110, 0.42, 1.15);
        tone('triangle', 587, 392, 0.34, 0.95, 0.02);
        tone('sine', 880, 740, 0.28, 0.7, 0.05);
        break;
      case 'bleed_proc':
        tone('sawtooth', 320, 58, 0.32, 1.1);
        tone('square', 180, 42, 0.26, 0.9, 0.04);
        break;
      case 'frost_proc':
        tone('triangle', 1420, 620, 0.22, 0.95);
        tone('sine', 2200, 1280, 0.24, 0.8, 0.04);
        break;
      case 'ash_of_war':
        tone('triangle', 440, 880, 0.16, 0.85);
        tone('sawtooth', 660, 330, 0.22, 0.8, 0.06);
        break;
      case 'click':
      default:
        tone('triangle', 620, 480, 0.05, 0.5);
        break;
    }
  }
}
