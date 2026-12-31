import type { PlayerSaveData } from '../shared/types';

export interface AccountFriend {
  friendId: string;
  username: string;
  heroClass: string;
  level: number;
  online: boolean;
}

export interface SoulAccountProfile {
  friendId: string;
  username: string;
  heroClass: string;
  level: number;
  friends: AccountFriend[];
}

const TOKEN_KEY = 'soul_rpg_account_token_v1';

export class SoulAccountClient {
  public token: string | null = null;
  public profile: SoulAccountProfile | null = null;
  private saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    try {
      this.token = localStorage.getItem(TOKEN_KEY);
    } catch {
      this.token = null;
    }
  }

  private apiUrl(path: string): string {
    return `${window.location.origin}${path}`;
  }

  private setToken(t: string | null): void {
    this.token = t;
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage quota
    }
  }

  public async restoreSession(): Promise<{ profile: SoulAccountProfile; save: PlayerSaveData | null } | null> {
    if (!this.token) return null;
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/me'), {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) {
        if (res.status === 401) this.setToken(null);
        return null;
      }
      const data = (await res.json()) as { account?: SoulAccountProfile; save?: PlayerSaveData | null };
      if (!data.account) return null;
      this.profile = data.account;
      return { profile: data.account, save: data.save ?? null };
    } catch {
      return null;
    }
  }

  public async register(
    username: string,
    password: string,
    currentSave: PlayerSaveData
  ): Promise<{ ok: true; profile: SoulAccountProfile; save: PlayerSaveData | null } | { ok: false; error: string }> {
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, save: currentSave }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        account?: SoulAccountProfile;
        save?: PlayerSaveData | null;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.account) {
        return { ok: false, error: data.error || '註冊失敗，請稍後再試！' };
      }
      this.setToken(data.token);
      this.profile = data.account;
      return { ok: true, profile: data.account, save: data.save ?? null };
    } catch {
      return { ok: false, error: '無法連線到帳號伺服器！' };
    }
  }

  public async login(
    usernameOrId: string,
    password: string
  ): Promise<{ ok: true; profile: SoulAccountProfile; save: PlayerSaveData | null } | { ok: false; error: string }> {
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernameOrId, password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        account?: SoulAccountProfile;
        save?: PlayerSaveData | null;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.account) {
        return { ok: false, error: data.error || '登入失敗，請檢查帳號或密碼！' };
      }
      this.setToken(data.token);
      this.profile = data.account;
      return { ok: true, profile: data.account, save: data.save ?? null };
    } catch {
      return { ok: false, error: '無法連線到帳號伺服器！' };
    }
  }

  public logout(): void {
    this.setToken(null);
    this.profile = null;
  }

  public queueCloudSave(save: PlayerSaveData): void {
    if (!this.token) return;
    if (this.saveDebounceTimer) clearTimeout(this.saveDebounceTimer);
    this.saveDebounceTimer = setTimeout(() => {
      void this.saveNow(save);
    }, 600);
  }

  public async saveNow(save: PlayerSaveData): Promise<boolean> {
    if (!this.token) return false;
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/save'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ save }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async addFriend(
    friendId: string
  ): Promise<{ ok: true; profile: SoulAccountProfile; added: AccountFriend } | { ok: false; error: string }> {
    if (!this.token) return { ok: false, error: '請先註冊或登入帳號！' };
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/friends/add'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ friendId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        account?: SoulAccountProfile;
        added?: AccountFriend;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.account || !data.added) {
        return { ok: false, error: data.error || '加好友失敗！' };
      }
      this.profile = data.account;
      return { ok: true, profile: data.account, added: data.added };
    } catch {
      return { ok: false, error: '無法連線到伺服器！' };
    }
  }

  public async removeFriend(friendId: string): Promise<boolean> {
    if (!this.token) return false;
    try {
      const res = await fetch(this.apiUrl('/api/soul-account/friends/remove'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ friendId }),
      });
      const data = (await res.json()) as { ok?: boolean; account?: SoulAccountProfile };
      if (res.ok && data.ok && data.account) {
        this.profile = data.account;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}
