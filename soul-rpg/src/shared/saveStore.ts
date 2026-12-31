import type { PlayerSaveData } from './types';
import { createDefaultSave } from './items';

const LOCAL_KEY = 'soul_rpg_save_v2';

interface PlayVaultSDKGlobal {
  getUser: () => Promise<{ id: number; displayName: string } | null>;
  loadSave: (slug?: string) => Promise<Record<string, unknown>>;
  saveData: (data: Record<string, unknown>, slug?: string) => Promise<unknown>;
  submitScore: (score: number, slug?: string) => Promise<unknown>;
}

declare global {
  interface Window {
    PlayVaultSDK?: PlayVaultSDKGlobal;
  }
}

export class SaveStore {
  public hasSavedGame(): boolean {
    try {
      return Boolean(localStorage.getItem(LOCAL_KEY));
    } catch {
      return false;
    }
  }

  public loadLocal(): PlayerSaveData {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return createDefaultSave(1, 'knight');
      const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
      const base = createDefaultSave(parsed.level ?? 1, parsed.heroClass ?? 'knight');
      return {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
        },
        heroPointsSpent: { ...(parsed.heroPointsSpent || {}) },
        weaponPointsSpent: { ...(parsed.weaponPointsSpent || {}) },
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : base.inventory,
        defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
      };
    } catch {
      return createDefaultSave(9);
    }
  }

  public saveLocal(data: PlayerSaveData): void {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota
    }
  }

  public async checkIsAdmin(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) return false;
      const data = (await res.json()) as { user?: { role?: string } | null };
      return data.user?.role === 'admin';
    } catch {
      return false;
    }
  }

  public async syncFromCloud(): Promise<PlayerSaveData | null> {
    if (typeof window === 'undefined' || !window.PlayVaultSDK) return null;
    try {
      const user = await window.PlayVaultSDK.getUser();
      if (!user) return null;
      const cloud = await window.PlayVaultSDK.loadSave('soul');
      if (cloud && typeof cloud === 'object' && 'level' in cloud) {
        const merged = {
          ...createDefaultSave(1, 'knight'),
          ...(cloud as unknown as PlayerSaveData),
        };
        this.saveLocal(merged);
        return merged;
      }
    } catch {
      // offline or guest
    }
    return null;
  }

  public async saveToCloud(data: PlayerSaveData): Promise<void> {
    this.saveLocal(data);
    if (typeof window === 'undefined' || !window.PlayVaultSDK) return;
    try {
      const user = await window.PlayVaultSDK.getUser();
      if (!user) return;
      await window.PlayVaultSDK.saveData(data as unknown as Record<string, unknown>, 'soul');
      // Submit progression score: defeated bosses * 1000 + level * 50 - deaths * 15
      const score = Math.max(
        100,
        data.defeatedBosses.length * 1000 + data.level * 50 - data.deaths * 15
      );
      await window.PlayVaultSDK.submitScore(score, 'soul');
    } catch {
      // ignore network failure
    }
  }
}
