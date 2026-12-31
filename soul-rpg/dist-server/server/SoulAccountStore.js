import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 32).toString('hex');
}
function sanitizeUsername(raw) {
    return String(raw ?? '')
        .replace(/[<>&"'`]/g, '')
        .trim()
        .slice(0, 16);
}
export class SoulAccountStore {
    filePath;
    db = { nextSeq: 1001, accounts: [] };
    persistHook = null;
    constructor(filePath = null) {
        this.filePath = filePath;
        if (this.filePath) {
            this.loadFromDisk();
        }
    }
    setPersistHook(hook) {
        this.persistHook = hook;
    }
    exportState() {
        return {
            nextSeq: this.db.nextSeq,
            accounts: this.db.accounts,
        };
    }
    importState(parsed) {
        if (!parsed || !Array.isArray(parsed.accounts))
            return this.db.accounts.length;
        this.db = {
            nextSeq: typeof parsed.nextSeq === 'number' ? parsed.nextSeq : 1001 + parsed.accounts.length,
            accounts: parsed.accounts,
        };
        return this.db.accounts.length;
    }
    /** Safely merges backup accounts without overwriting newer/higher-level existing accounts. */
    mergeAccounts(parsed) {
        if (!parsed || !Array.isArray(parsed.accounts)) {
            return { total: this.db.accounts.length, restored: 0 };
        }
        let restored = 0;
        for (const incoming of parsed.accounts) {
            if (!incoming || typeof incoming.usernameLower !== 'string' || typeof incoming.friendId !== 'string') {
                continue;
            }
            const idx = this.db.accounts.findIndex((a) => a.friendId.toUpperCase() === incoming.friendId.toUpperCase() ||
                a.usernameLower === incoming.usernameLower);
            if (idx < 0) {
                this.db.accounts.push(incoming);
                restored++;
            }
            else if ((incoming.level ?? 0) > (this.db.accounts[idx].level ?? 0)) {
                this.db.accounts[idx] = incoming;
                restored++;
            }
        }
        const maxExistingSeq = this.db.accounts.reduce((mx, a) => {
            const m = /^SOUL-(\d+)$/i.exec(a.friendId);
            return m ? Math.max(mx, Number(m[1]) + 1) : mx;
        }, 1001);
        this.db.nextSeq = Math.max(this.db.nextSeq, typeof parsed.nextSeq === 'number' ? parsed.nextSeq : 1001, maxExistingSeq);
        this.saveToDisk();
        return { total: this.db.accounts.length, restored };
    }
    getAccountCount() {
        return this.db.accounts.length;
    }
    loadFromDisk() {
        if (!this.filePath)
            return;
        try {
            if (fs.existsSync(this.filePath)) {
                const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
                if (parsed && Array.isArray(parsed.accounts)) {
                    this.db = {
                        nextSeq: typeof parsed.nextSeq === 'number' ? parsed.nextSeq : 1001 + parsed.accounts.length,
                        accounts: parsed.accounts,
                    };
                }
            }
        }
        catch {
            // fallback to empty store if corrupted
        }
    }
    saveToDisk() {
        if (this.filePath) {
            try {
                fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
                fs.writeFileSync(this.filePath, JSON.stringify(this.db, null, 2), 'utf8');
            }
            catch {
                // ignore disk write error
            }
        }
        if (this.persistHook) {
            try {
                this.persistHook(this.exportState());
            }
            catch {
                // ignore cloud persist trigger error (logged inside hook)
            }
        }
    }
    generateFriendId() {
        for (let i = 0; i < 40; i++) {
            const code = `SOUL-${this.db.nextSeq++}`;
            if (!this.db.accounts.some((a) => a.friendId === code))
                return code;
        }
        return `SOUL-${Date.now().toString().slice(-5)}`;
    }
    toPublic(acc) {
        const now = Date.now();
        const friends = acc.friends
            .map((fid) => this.db.accounts.find((a) => a.friendId === fid))
            .filter((f) => Boolean(f))
            .map((f) => ({
            friendId: f.friendId,
            username: f.username,
            heroClass: f.heroClass || 'knight',
            level: f.level || 1,
            online: now - f.lastSeen < 120_000,
        }));
        return {
            friendId: acc.friendId,
            username: acc.username,
            heroClass: acc.heroClass || 'knight',
            level: acc.level || 1,
            friends,
        };
    }
    register(rawUsername, rawPassword, initialSave) {
        const username = sanitizeUsername(rawUsername);
        const password = String(rawPassword ?? '').trim();
        if (username.length < 2)
            return { ok: false, error: '帳號名稱至少需要 2 個字！' };
        if (password.length < 4)
            return { ok: false, error: '密碼至少需要 4 個字元！' };
        const lower = username.toLowerCase();
        if (this.db.accounts.some((a) => a.usernameLower === lower)) {
            return { ok: false, error: '此帳號名稱已被註冊，請直接登入或換一個名稱！' };
        }
        const salt = crypto.randomBytes(12).toString('hex');
        const token = crypto.randomBytes(24).toString('hex');
        const saveObj = (initialSave && typeof initialSave === 'object' ? initialSave : null);
        const now = Date.now();
        const rec = {
            friendId: this.generateFriendId(),
            username,
            usernameLower: lower,
            salt,
            passwordHash: hashPassword(password, salt),
            token,
            heroClass: typeof saveObj?.heroClass === 'string' ? saveObj.heroClass : 'knight',
            level: typeof saveObj?.level === 'number' ? saveObj.level : 1,
            friends: [],
            saveData: saveObj,
            createdAt: now,
            lastSeen: now,
        };
        this.db.accounts.push(rec);
        this.saveToDisk();
        return { ok: true, token, account: this.toPublic(rec), save: rec.saveData };
    }
    login(rawIdentifier, rawPassword) {
        const idStr = String(rawIdentifier ?? '').trim();
        const password = String(rawPassword ?? '').trim();
        const lower = idStr.toLowerCase();
        const upper = idStr.toUpperCase();
        const acc = this.db.accounts.find((a) => a.usernameLower === lower || a.friendId.toUpperCase() === upper);
        if (!acc)
            return { ok: false, error: '找不到此帳號或好友 ID！' };
        if (hashPassword(password, acc.salt) !== acc.passwordHash) {
            return { ok: false, error: '密碼錯誤，請再試一次！' };
        }
        acc.lastSeen = Date.now();
        this.saveToDisk();
        return { ok: true, token: acc.token, account: this.toPublic(acc), save: acc.saveData };
    }
    getByToken(token) {
        if (!token)
            return null;
        const acc = this.db.accounts.find((a) => a.token === token);
        if (!acc)
            return null;
        acc.lastSeen = Date.now();
        return { account: this.toPublic(acc), save: acc.saveData };
    }
    saveProgress(token, saveData) {
        if (!token || !saveData || typeof saveData !== 'object')
            return false;
        const acc = this.db.accounts.find((a) => a.token === token);
        if (!acc)
            return false;
        const obj = saveData;
        acc.saveData = saveData;
        if (typeof obj.heroClass === 'string')
            acc.heroClass = obj.heroClass;
        if (typeof obj.level === 'number')
            acc.level = obj.level;
        acc.lastSeen = Date.now();
        this.saveToDisk();
        return true;
    }
    addFriend(token, rawFriendId) {
        if (!token)
            return { ok: false, error: '請先登入帳號才可加好友！' };
        const me = this.db.accounts.find((a) => a.token === token);
        if (!me)
            return { ok: false, error: '帳號驗證失效，請重新登入！' };
        const query = String(rawFriendId ?? '').trim().toUpperCase();
        const target = this.db.accounts.find((a) => a.friendId.toUpperCase() === query || a.usernameLower === query.toLowerCase());
        if (!target)
            return { ok: false, error: `找不到好友 ID「${query}」，請確認編號（例如 SOUL-1001）！` };
        if (target.friendId === me.friendId)
            return { ok: false, error: '不能加自己為好友！' };
        if (!me.friends.includes(target.friendId))
            me.friends.push(target.friendId);
        if (!target.friends.includes(me.friendId))
            target.friends.push(me.friendId);
        me.lastSeen = Date.now();
        this.saveToDisk();
        const added = {
            friendId: target.friendId,
            username: target.username,
            heroClass: target.heroClass || 'knight',
            level: target.level || 1,
            online: Date.now() - target.lastSeen < 120_000,
        };
        return { ok: true, account: this.toPublic(me), added };
    }
    removeFriend(token, rawFriendId) {
        if (!token)
            return { ok: false, error: '請先登入帳號！' };
        const me = this.db.accounts.find((a) => a.token === token);
        if (!me)
            return { ok: false, error: '帳號驗證失效！' };
        const fid = String(rawFriendId ?? '').trim().toUpperCase();
        me.friends = me.friends.filter((f) => f.toUpperCase() !== fid);
        const target = this.db.accounts.find((a) => a.friendId.toUpperCase() === fid);
        if (target) {
            target.friends = target.friends.filter((f) => f !== me.friendId);
        }
        this.saveToDisk();
        return { ok: true, account: this.toPublic(me) };
    }
}
