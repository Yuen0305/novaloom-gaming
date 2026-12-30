import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
export function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}
export function verifyPassword(password, stored) {
    const [salt, expected] = stored.split(':');
    if (!salt || !expected)
        return false;
    const actual = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expected, 'hex');
    if (actual.length !== expectedBuf.length)
        return false;
    return crypto.timingSafeEqual(actual, expectedBuf);
}
export class PortalDB {
    db;
    constructor(dbPath) {
        if (dbPath !== ':memory:') {
            fs.mkdirSync(path.dirname(dbPath), { recursive: true });
        }
        this.db = new DatabaseSync(dbPath);
        this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
        this.initSchema();
        this.seedDefaults();
    }
    close() {
        this.db.close();
    }
    initSchema() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS games (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        title_zh TEXT NOT NULL,
        title_en TEXT NOT NULL,
        tagline_zh TEXT NOT NULL,
        tagline_en TEXT NOT NULL,
        description_zh TEXT NOT NULL,
        description_en TEXT NOT NULL,
        controls_zh TEXT NOT NULL,
        controls_en TEXT NOT NULL,
        category TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        device_support TEXT NOT NULL DEFAULT 'both',
        uses_account_save INTEGER NOT NULL DEFAULT 0,
        hosting_type TEXT NOT NULL DEFAULT 'external',
        play_url TEXT NOT NULL,
        cover_url TEXT NOT NULL DEFAULT '',
        preview_video_url TEXT,
        author_id INTEGER NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'published',
        play_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS ratings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        gameplay INTEGER NOT NULL,
        visuals INTEGER NOT NULL,
        controls INTEGER NOT NULL,
        replayability INTEGER NOT NULL,
        overall REAL NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS favorites (
        game_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_saves (
        game_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        save_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS leaderboards (
        game_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        score REAL NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (game_id, user_id),
        FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS shinobi_newbie_rolls (
        account_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        won INTEGER NOT NULL DEFAULT 0,
        roll_number INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    }
    seedDefaults() {
        // Default site setting: open publishing immediately (admin can toggle approval mode anytime)
        this.db
            .prepare(`INSERT OR IGNORE INTO site_settings (key, value) VALUES ('require_approval', '0')`)
            .run();
        // Seed default creator/admin account 'yuen' if no users exist yet
        const userCount = this.db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get();
        let adminId = 1;
        if (userCount.cnt === 0) {
            const res = this.db
                .prepare(`INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, 'admin')`)
                .run('yuen', 'Yuen', hashPassword('yuen1234'));
            adminId = Number(res.lastInsertRowid);
        }
        else {
            const firstAdmin = this.db
                .prepare(`SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1`)
                .get();
            adminId = firstAdmin?.id ?? 1;
        }
        // Seed ONLY The Cheese Bandit as the authentic launch game!
        const existingGame = this.db
            .prepare(`SELECT id FROM games WHERE slug = 'the-cheese-bandit'`)
            .get();
        if (!existingGame) {
            this.db
                .prepare(`INSERT INTO games (
            slug, title_zh, title_en, tagline_zh, tagline_en,
            description_zh, description_en, controls_zh, controls_en,
            category, tags_json, device_support, uses_account_save,
            hosting_type, play_url, cover_url, preview_video_url,
            author_id, featured, status, play_count
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', 1)`)
                .run('the-cheese-bandit', '起司大盜', 'The Cheese Bandit', '兩層寫實木屋裡的雙人 3D 線上貓鼠心理戰', '2-Player 3D online cat-and-mouse heist inside a two-floor house', '棕灰鼠在兩層六房的寫實木屋內穿梭家具底部與地道網絡，必須在 10 分鐘內把 10 塊真起司搬回儲藏室主鼠洞；灰白貓則依靠 4 種物理陷阱（假起司、無形膠水、地板警報鈕、天花板吊籠）、飛撲壓制與雙掌捧鼠阻止起司失竊！支援手機雙人即時連線開房，也內建單人 AI 練習模式。', 'A real-time 3D cat-and-mouse battle across a two-floor, six-room rustic house. The mouse ducks under furniture and crawls through tunnel networks to deposit 10 real cheeses within 10 minutes, while the cat hunts with pounces, two-hand cupping, and 4 physical traps (fake cheese, invisible glue, floor alarm button, and ceiling cage). Includes online 2-player rooms and solo AI practice.', '手機：左側虛擬搖桿移動、右滑轉視角、右下角角色專屬技能按鈕（建議橫握）。\n電腦：WASD 移動、拖曳畫面轉視角、F/J 揮爪或投擲、Space 飛撲／掙脫、E 鑽地道／放陷阱、R 回收陷阱、C 按住捧鼠、1-4 切換陷阱。', 'Mobile: Left virtual joystick to move, right drag for camera, bottom-right role skill buttons (Landscape).\nDesktop: WASD move, drag camera, F/J paw or throw, Space pounce/struggle, E tunnel/set trap, R retrieve, C hold cup, 1-4 switch traps.', 'multiplayer', JSON.stringify(['3D', '雙人連線', '貓鼠追逐', '心理戰', '支援 AI 練習']), 'both', 0, 'builtin', '/play-app/the-cheese-bandit', '/portal-media/cheese-bandit-cover.jpg', '/media/opening.mp4?v=2', adminId);
        }
        // Seed Game #2: Hamster Rollers (Obstacle Race Prototype)
        const existingHamster = this.db
            .prepare(`SELECT id FROM games WHERE slug = 'hamster-rollers'`)
            .get();
        if (!existingHamster) {
            this.db
                .prepare(`INSERT INTO games (
            slug, title_zh, title_en, tagline_zh, tagline_en,
            description_zh, description_en, controls_zh, controls_en,
            category, tags_json, device_support, uses_account_save,
            hosting_type, play_url, cover_url, preview_video_url,
            author_id, featured, status, play_count
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', 1)`)
                .run('hamster-rollers', '倉鼠大暴走', 'Hamster Rollers', '2–4 人擠進同一顆透明倉鼠球，合體滾過陽光公園障礙賽！', '2–4 players inside one giant transparent hamster ball racing through a sunlit park obstacle course!', '2 到 4 位好友在手機或電腦上線上開房，擠進同一顆冰藍透明開孔倉鼠球內！每位玩家控制自己的頭帶倉鼠往前後左右奔跑——大家同心一致就能觸發金色同心加速，意見不合就會原地打滑亂抖；同步按下「合體跳」一起飛越缺口與旋轉掃帚，闖過雙重木架擺錘與左右分岔吵架區，衝破充氣終點拱門並揭曉「最愛唱反調戰犯」！', 'Jump online with 2–4 friends inside a single giant translucent slotted hamster ball. Every player steers by running inside: align together for a golden Sync Boost, disagree and spin out hilariously, and time synchronized Sync Hops over park gaps, twin pendulum wrecking balls, split narrow bridges, and foam sweepers.', '手機（建議橫握）：左半邊浮動虛擬搖桿控制方向，右下角「合體跳」大鍵與快捷呼喊鍵。\n電腦：WASD 或方向鍵控制方向、Space 合體跳、數字鍵 1–4 快捷呼喊。', 'Mobile (Landscape): Left floating virtual joystick, bottom-right Sync Hop button & Quick Callout wheel.\nDesktop: WASD or Arrow keys to run, Space to Sync Hop, 1–4 for Quick Callouts.', 'party', JSON.stringify(['3D', '2-4人合作', '障礙賽', '物理搞笑', '倉鼠球']), 'both', 1, 'builtin', '/play-app/hamster-rollers/', '/portal-media/hamster-rollers-cover.jpg', null, adminId);
        }
        // Seed Game #3: Sky Shinobi (Flagship Shironeko-Style Single-Finger 3D Ninja ARPG)
        const existingShinobi = this.db
            .prepare(`SELECT id FROM games WHERE slug = 'sky-shinobi'`)
            .get();
        if (!existingShinobi) {
            this.db
                .prepare(`INSERT INTO games (
            slug, title_zh, title_en, tagline_zh, tagline_en,
            description_zh, description_en, controls_zh, controls_en,
            category, tags_json, device_support, uses_account_save,
            hosting_type, play_url, cover_url, preview_video_url,
            author_id, featured, status, play_count
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', 1)`)
                .run('sky-shinobi', '浮空忍譚', 'SKY SHINOBI', '單指直屏 3D 賽璐璐忍者動作 RPG × 8 大忍豆兵器 × 4 人即時協力討伐', 'One-finger vertical 3D cel-shaded Ninja ARPG with 8 iconic weapon classes, Soul Board, Village & 4P Co-op', '完整重現經典單指直屏彈性操控（PuniCon）：一隻手指即可拖曳走位、輕點普攻回 SP、快滑瞬身翻滾躲避 Boss 紅光破防大招、長按左/右劃施放可操作移動奧義！收錄 8 大忍豆風雲風格經典兵器職業（太刀、雙苦無、體術拳、鬼金棒、忍槍完美格擋、風魔手裏劍、鎖鏈鐮刀、大鐵扇補師復活陣），搭配忍魂星盤、浮空忍村、免費忍鑽 10+1 召喚、終生限一次 0.001% 新手天選傳說秘匣，以及 1–4 人即時線上協力共鬥！', 'Authentic single-finger vertical elastic PuniCon 3D anime action RPG set on floating ninja islands. Master 8 iconic ninja weapon classes across Slash/Strike/Pierce/Magic matchups, movable S2 ultimates, red-flash Boss Dangerous Attacks, Soul Board growth, Floating Ninja Village building, free 10+1 Gacha, a once-per-account 0.001% Newbie Mythic Relic roll, and live 1–4 player online co-op boss raids.', '手機（直屏單手）：全螢幕拖曳移動、輕點普攻回 SP、快滑瞬身閃避（無敵幀躲紅光）、長按往左/右劃放 S1/S2、底部一鍵切換 4 位忍者。\n電腦：滑鼠單手拖曳點按，或鍵盤 WASD 移動、J/Space 普攻、Shift 瞬身、1/2 放忍術、E 格擋/復活、Q 或 3-6 切角。', 'Mobile (Portrait One-Hand): Drag anywhere to move, tap to combo & regen SP, quick flick to invincible roll, hold & slide left/right for S1/S2, tap bottom portraits to switch.\nDesktop: Mouse PuniCon or WASD + J/Space attack + Shift dodge + 1/2 skills + E guard/revive + Q switch.', 'rpg', JSON.stringify(['3D賽璐璐', '單指動作RPG', '忍者兵器', '星盤抽卡', '4人線上協力']), 'both', 1, 'builtin', '/play-app/sky-shinobi/', '/portal-media/sky-shinobi-cover.jpg', null, adminId);
        }
        // Seed or sync Game #4: SOUL (Pure Player Edition — 4-Class Pixel Action RPG)
        const soulMeta = {
            titleZh: 'SOUL',
            titleEn: 'SOUL',
            taglineZh: '四大職業像素動作 RPG × 11 大主線頭目 × 聖女／血教陣營抉擇 × 拍賣行 × 多人巨龍團本',
            taglineEn: '4-Class Pixel Action RPG × 11 Main Bosses × Saintess & Blood Cult Factions × Auction House × Co-op Dragon Raids',
            descriptionZh: '專為手機與電腦 60+ FPS 打造的 2.5D 像素動作 RPG《SOUL》正式版！開局任選四大職業（騎士、法師、弓箭手、狂戰士），探索灰木原野、落櫻古林、荒沙遺跡、無盡沙霧迷域與焦土煉獄。體驗 11 大主線頭目與雪莉公主營救史詩，自由選擇效忠灰木聖女教團或叛變投靠血教篡位；收集 D 至 S 級職業專屬裝備（支援重複鍛造 +10 與落櫻拍賣行玩家交易）、召喚 18 種透明靈體骨灰、綁定永久好友 ID 雲端存檔，並與好友組隊挑戰 3–4 人高難度古龍王多人副本！',
            descriptionEn: 'Full 60+ FPS 2.5D pixel Action RPG for mobile and desktop! Choose from 4 hero classes (Knight, Mage, Archer, Berserker) and explore Ashwood, Blossom Highlands, Sunscar Ruins, Shrouded Mist Dunes, and Ashen Caldera. Conquer 11 main story bosses to rescue Princess Sherry, choose between the Saintess Crusade or Blood Cult betrayal, forge D-to-S class gear up to +10, trade at the player Auction House, summon 18 Spirit Ashes, add friends via unique Friend IDs, and raid the Three-Headed Ancient Dragon King in 3–4 player co-op!',
            controlsZh: '手機（預設雙手混合，可切換單指 PuniCon）：左半螢幕浮動搖桿移動、右下紅鍵「按實＝連續普攻／按實向上或右上拉＝施放戰技」、藍鍵跳躍閃避無敵幀、底部 1–5 快捷欄切武、喝水、召魂鈴骨灰與靈藥瓶。\n電腦：WASD 移動、滑鼠左鍵或 J 普攻／長按放技、Space 跳躍閃避、E 互動、T 天賦樹、I 裝備背包。',
            controlsEn: 'Mobile (Dual-Thumb Hybrid or Single-Finger PuniCon): Left floating joystick, right Red Orb hold to auto-attack & swipe up/up-right for Weapon Skill, Blue Orb jump/dodge i-frames, bottom 1–5 hotbar.\nDesktop: WASD move, Left-Click/J attack & hold-skill, Space jump/dodge, E interact, T Talents, I Inventory.',
            tagsJson: JSON.stringify(['像素RPG', '四大職業', '多人團本', '拍賣行', '陣營抉擇']),
        };
        const existingSoul = this.db
            .prepare(`SELECT id FROM games WHERE slug = 'soul'`)
            .get();
        if (!existingSoul) {
            this.db
                .prepare(`INSERT INTO games (
            slug, title_zh, title_en, tagline_zh, tagline_en,
            description_zh, description_en, controls_zh, controls_en,
            category, tags_json, device_support, uses_account_save,
            hosting_type, play_url, cover_url, preview_video_url,
            author_id, featured, status, play_count
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', 1)`)
                .run('soul', soulMeta.titleZh, soulMeta.titleEn, soulMeta.taglineZh, soulMeta.taglineEn, soulMeta.descriptionZh, soulMeta.descriptionEn, soulMeta.controlsZh, soulMeta.controlsEn, 'rpg', soulMeta.tagsJson, 'both', 1, 'builtin', '/play-app/soul/', '/portal-media/soul-cover.jpg', null, adminId);
        }
        else {
            this.db
                .prepare(`UPDATE games
           SET title_zh = ?, title_en = ?, tagline_zh = ?, tagline_en = ?,
               description_zh = ?, description_en = ?, controls_zh = ?, controls_en = ?,
               tags_json = ?, featured = 1, status = 'published', play_url = '/play-app/soul/'
           WHERE slug = 'soul'`)
                .run(soulMeta.titleZh, soulMeta.titleEn, soulMeta.taglineZh, soulMeta.taglineEn, soulMeta.descriptionZh, soulMeta.descriptionEn, soulMeta.controlsZh, soulMeta.controlsEn, soulMeta.tagsJson);
        }
    }
    // ==================== AUTH & USERS ====================
    registerUser(usernameRaw, displayName, password) {
        const username = usernameRaw.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(username)) {
            throw new Error('USERNAME_INVALID');
        }
        if (password.length < 4) {
            throw new Error('PASSWORD_TOO_SHORT');
        }
        const existing = this.db.prepare(`SELECT id FROM users WHERE username = ?`).get(username);
        if (existing) {
            throw new Error('USERNAME_TAKEN');
        }
        const cleanDisplay = (displayName || username).trim().slice(0, 24);
        const res = this.db
            .prepare(`INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, 'user')`)
            .run(username, cleanDisplay, hashPassword(password));
        return this.getUserById(Number(res.lastInsertRowid));
    }
    authenticateUser(usernameRaw, password) {
        const username = usernameRaw.trim().toLowerCase();
        const row = this.db
            .prepare(`SELECT id, username, display_name, password_hash, role, created_at FROM users WHERE username = ?`)
            .get(username);
        if (!row || !verifyPassword(password, row.password_hash))
            return null;
        return {
            id: row.id,
            username: row.username,
            displayName: row.display_name,
            role: row.role,
            createdAt: row.created_at,
        };
    }
    createSession(userId) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
        this.db
            .prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`)
            .run(token, userId, expiresAt);
        return token;
    }
    getUserByToken(token) {
        if (!token)
            return null;
        const row = this.db
            .prepare(`SELECT u.id, u.username, u.display_name, u.role, u.created_at, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`)
            .get(token);
        if (!row)
            return null;
        if (row.expires_at < Date.now()) {
            this.db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
            return null;
        }
        return {
            id: row.id,
            username: row.username,
            displayName: row.display_name,
            role: row.role,
            createdAt: row.created_at,
        };
    }
    deleteSession(token) {
        this.db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    }
    getUserById(id) {
        const row = this.db
            .prepare(`SELECT id, username, display_name, role, created_at FROM users WHERE id = ?`)
            .get(id);
        if (!row)
            return null;
        return {
            id: row.id,
            username: row.username,
            displayName: row.display_name,
            role: row.role,
            createdAt: row.created_at,
        };
    }
    // ==================== SETTINGS ====================
    getSettings() {
        const row = this.db
            .prepare(`SELECT value FROM site_settings WHERE key = 'require_approval'`)
            .get();
        return { requireApproval: row?.value === '1' };
    }
    updateSettings(settings) {
        this.db
            .prepare(`INSERT OR REPLACE INTO site_settings (key, value) VALUES ('require_approval', ?)`)
            .run(settings.requireApproval ? '1' : '0');
        return this.getSettings();
    }
    // ==================== GAMES CATALOG ====================
    hydrateGameRow(row, viewerId, liveCountLookup) {
        const id = Number(row.id);
        const slug = String(row.slug);
        let tags = [];
        try {
            tags = JSON.parse(String(row.tags_json || '[]'));
        }
        catch {
            tags = [];
        }
        const rAgg = this.db
            .prepare(`SELECT COUNT(*) AS cnt,
                COALESCE(AVG(overall), 0) AS overall,
                COALESCE(AVG(gameplay), 0) AS gameplay,
                COALESCE(AVG(visuals), 0) AS visuals,
                COALESCE(AVG(controls), 0) AS controls,
                COALESCE(AVG(replayability), 0) AS replayability
         FROM ratings WHERE game_id = ?`)
            .get(id);
        let isFavorited = false;
        let userRating = null;
        if (viewerId) {
            const fav = this.db
                .prepare(`SELECT 1 FROM favorites WHERE game_id = ? AND user_id = ?`)
                .get(id, viewerId);
            isFavorited = Boolean(fav);
            const ur = this.db
                .prepare(`SELECT gameplay, visuals, controls, replayability FROM ratings WHERE game_id = ? AND user_id = ?`)
                .get(id, viewerId);
            if (ur)
                userRating = ur;
        }
        return {
            id,
            slug,
            titleZh: String(row.title_zh),
            titleEn: String(row.title_en),
            taglineZh: String(row.tagline_zh),
            taglineEn: String(row.tagline_en),
            descriptionZh: String(row.description_zh),
            descriptionEn: String(row.description_en),
            controlsZh: String(row.controls_zh),
            controlsEn: String(row.controls_en),
            category: String(row.category),
            tags,
            deviceSupport: String(row.device_support),
            usesAccountSave: Boolean(row.uses_account_save),
            hostingType: String(row.hosting_type),
            playUrl: String(row.play_url),
            coverUrl: String(row.cover_url),
            previewVideoUrl: row.preview_video_url ? String(row.preview_video_url) : null,
            authorId: Number(row.author_id),
            authorUsername: String(row.author_username || 'yuen'),
            authorDisplayName: String(row.author_display_name || 'Yuen'),
            featured: Boolean(row.featured),
            status: String(row.status),
            playCount: Number(row.play_count),
            livePlayers: liveCountLookup ? liveCountLookup(slug) : 0,
            ratings: {
                count: Number(rAgg.cnt),
                overall: Number(Number(rAgg.overall).toFixed(1)),
                gameplay: Number(Number(rAgg.gameplay).toFixed(1)),
                visuals: Number(Number(rAgg.visuals).toFixed(1)),
                controls: Number(Number(rAgg.controls).toFixed(1)),
                replayability: Number(Number(rAgg.replayability).toFixed(1)),
            },
            isFavorited,
            userRating,
            createdAt: String(row.created_at),
        };
    }
    listGames(opts) {
        const where = [];
        const params = [];
        if (!opts.includeAllStatuses) {
            where.push(`g.status = 'published'`);
        }
        if (opts.category && opts.category !== 'all') {
            where.push(`g.category = ?`);
            params.push(opts.category);
        }
        if (opts.device === 'mobile') {
            where.push(`g.device_support IN ('mobile', 'both')`);
        }
        else if (opts.device === 'desktop') {
            where.push(`g.device_support = 'desktop'`);
        }
        else if (opts.device === 'both') {
            where.push(`g.device_support = 'both'`);
        }
        if (opts.accountSaveOnly) {
            where.push(`g.uses_account_save = 1`);
        }
        if (opts.authorId) {
            where.push(`g.author_id = ?`);
            params.push(opts.authorId);
        }
        if (opts.favoritedByUserId) {
            where.push(`EXISTS (SELECT 1 FROM favorites f WHERE f.game_id = g.id AND f.user_id = ?)`);
            params.push(opts.favoritedByUserId);
        }
        if (opts.search && opts.search.trim()) {
            const q = `%${opts.search.trim().toLowerCase()}%`;
            where.push(`(LOWER(g.title_zh) LIKE ? OR LOWER(g.title_en) LIKE ? OR LOWER(g.tagline_zh) LIKE ? OR LOWER(g.tags_json) LIKE ? OR LOWER(u.username) LIKE ?)`);
            params.push(q, q, q, q, q);
        }
        const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
        const rows = this.db
            .prepare(`SELECT g.*, u.username AS author_username, u.display_name AS author_display_name
         FROM games g JOIN users u ON u.id = g.author_id
         ${whereSql}
         ORDER BY g.featured DESC, g.created_at DESC`)
            .all(...params);
        const list = rows.map((r) => this.hydrateGameRow(r, opts.viewerId ?? null, opts.liveCountLookup));
        const sort = opts.sort || 'popular';
        list.sort((a, b) => {
            switch (sort) {
                case 'top_rated':
                    return b.ratings.overall - a.ratings.overall || b.ratings.count - a.ratings.count || b.playCount - a.playCount;
                case 'best_visuals':
                    return b.ratings.visuals - a.ratings.visuals || b.ratings.overall - a.ratings.overall;
                case 'best_controls':
                    return b.ratings.controls - a.ratings.controls || b.ratings.overall - a.ratings.overall;
                case 'most_replayable':
                    return b.ratings.replayability - a.ratings.replayability || b.ratings.overall - a.ratings.overall;
                case 'newest':
                    return b.id - a.id;
                case 'featured':
                    return Number(b.featured) - Number(a.featured) || b.playCount - a.playCount;
                case 'popular':
                default:
                    return b.playCount + b.livePlayers * 10 - (a.playCount + a.livePlayers * 10) || b.ratings.overall - a.ratings.overall;
            }
        });
        return list;
    }
    getGameBySlug(slug, viewerId, liveCountLookup) {
        const row = this.db
            .prepare(`SELECT g.*, u.username AS author_username, u.display_name AS author_display_name
         FROM games g JOIN users u ON u.id = g.author_id WHERE g.slug = ?`)
            .get(slug);
        if (!row)
            return null;
        return this.hydrateGameRow(row, viewerId, liveCountLookup);
    }
    getCategoryCounts() {
        const rows = this.db
            .prepare(`SELECT category, COUNT(*) AS cnt FROM games WHERE status = 'published' GROUP BY category`)
            .all();
        const out = {};
        for (const r of rows)
            out[r.category] = Number(r.cnt);
        return out;
    }
    createGame(input) {
        this.db
            .prepare(`INSERT INTO games (
          slug, title_zh, title_en, tagline_zh, tagline_en,
          description_zh, description_en, controls_zh, controls_en,
          category, tags_json, device_support, uses_account_save,
          hosting_type, play_url, cover_url, preview_video_url,
          author_id, featured, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`)
            .run(input.slug, input.titleZh, input.titleEn, input.taglineZh, input.taglineEn, input.descriptionZh, input.descriptionEn, input.controlsZh, input.controlsEn, input.category, JSON.stringify(input.tags), input.deviceSupport, input.usesAccountSave ? 1 : 0, input.hostingType, input.playUrl, input.coverUrl, input.previewVideoUrl, input.authorId, input.status);
        return this.getGameBySlug(input.slug, input.authorId);
    }
    incrementPlayCount(slug) {
        this.db.prepare(`UPDATE games SET play_count = play_count + 1 WHERE slug = ?`).run(slug);
    }
    updateGameAdmin(gameId, patch) {
        if (patch.status !== undefined) {
            this.db.prepare(`UPDATE games SET status = ? WHERE id = ?`).run(patch.status, gameId);
        }
        if (patch.featured !== undefined) {
            this.db
                .prepare(`UPDATE games SET featured = ? WHERE id = ?`)
                .run(patch.featured ? 1 : 0, gameId);
        }
    }
    deleteGame(gameId) {
        this.db.prepare(`DELETE FROM games WHERE id = ?`).run(gameId);
    }
    // ==================== RATINGS (4-AXIS ANTI-SPAM) ====================
    upsertRating(gameId, userId, scores) {
        const clamp = (n) => Math.max(1, Math.min(5, Math.round(n)));
        const gp = clamp(scores.gameplay);
        const vis = clamp(scores.visuals);
        const ctl = clamp(scores.controls);
        const rep = clamp(scores.replayability);
        const overall = (gp + vis + ctl + rep) / 4;
        this.db
            .prepare(`INSERT INTO ratings (game_id, user_id, gameplay, visuals, controls, replayability, overall, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(game_id, user_id) DO UPDATE SET
           gameplay = excluded.gameplay,
           visuals = excluded.visuals,
           controls = excluded.controls,
           replayability = excluded.replayability,
           overall = excluded.overall,
           updated_at = datetime('now')`)
            .run(gameId, userId, gp, vis, ctl, rep, overall);
    }
    // ==================== COMMENTS & FAVORITES ====================
    listComments(gameId) {
        const rows = this.db
            .prepare(`SELECT c.id, c.game_id, c.user_id, u.username, u.display_name, c.body, c.created_at
         FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.game_id = ? ORDER BY c.id DESC LIMIT 60`)
            .all(gameId);
        return rows.map((r) => ({
            id: r.id,
            gameId: r.game_id,
            userId: r.user_id,
            username: r.username,
            displayName: r.display_name,
            body: r.body,
            createdAt: r.created_at,
        }));
    }
    addComment(gameId, userId, body) {
        const clean = body.trim().slice(0, 600);
        const res = this.db
            .prepare(`INSERT INTO comments (game_id, user_id, body) VALUES (?, ?, ?)`)
            .run(gameId, userId, clean);
        const user = this.getUserById(userId);
        return {
            id: Number(res.lastInsertRowid),
            gameId,
            userId,
            username: user.username,
            displayName: user.displayName,
            body: clean,
            createdAt: new Date().toISOString(),
        };
    }
    toggleFavorite(gameId, userId) {
        const existing = this.db
            .prepare(`SELECT 1 FROM favorites WHERE game_id = ? AND user_id = ?`)
            .get(gameId, userId);
        if (existing) {
            this.db
                .prepare(`DELETE FROM favorites WHERE game_id = ? AND user_id = ?`)
                .run(gameId, userId);
            return false;
        }
        this.db
            .prepare(`INSERT INTO favorites (game_id, user_id) VALUES (?, ?)`)
            .run(gameId, userId);
        return true;
    }
    // ==================== PLATFORM SDK: CLOUD SAVES & LEADERBOARDS ====================
    getGameSave(gameId, userId) {
        const row = this.db
            .prepare(`SELECT save_json FROM game_saves WHERE game_id = ? AND user_id = ?`)
            .get(gameId, userId);
        if (!row)
            return {};
        try {
            return JSON.parse(row.save_json);
        }
        catch {
            return {};
        }
    }
    setGameSave(gameId, userId, data) {
        const serialized = JSON.stringify(data);
        if (serialized.length > 256_000) {
            throw new Error('SAVE_TOO_LARGE');
        }
        this.db
            .prepare(`INSERT INTO game_saves (game_id, user_id, save_json, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(game_id, user_id) DO UPDATE SET
           save_json = excluded.save_json,
           updated_at = datetime('now')`)
            .run(gameId, userId, serialized);
    }
    listUserSaves(userId) {
        const rows = this.db
            .prepare(`SELECT s.game_id, g.slug, g.title_zh, g.title_en, s.save_json, s.updated_at
         FROM game_saves s JOIN games g ON g.id = s.game_id
         WHERE s.user_id = ? ORDER BY s.updated_at DESC`)
            .all(userId);
        return rows.map((r) => {
            let data = {};
            try {
                data = JSON.parse(r.save_json);
            }
            catch {
                data = {};
            }
            return {
                gameId: r.game_id,
                slug: r.slug,
                titleZh: r.title_zh,
                titleEn: r.title_en,
                data,
                updatedAt: r.updated_at,
            };
        });
    }
    submitScore(gameId, userId, score) {
        const existing = this.db
            .prepare(`SELECT score FROM leaderboards WHERE game_id = ? AND user_id = ?`)
            .get(gameId, userId);
        if (existing && existing.score >= score)
            return;
        this.db
            .prepare(`INSERT INTO leaderboards (game_id, user_id, score, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(game_id, user_id) DO UPDATE SET
           score = excluded.score,
           updated_at = datetime('now')`)
            .run(gameId, userId, score);
    }
    getLeaderboard(gameId, limit = 20) {
        const rows = this.db
            .prepare(`SELECT l.user_id, u.username, u.display_name, l.score, l.updated_at
         FROM leaderboards l JOIN users u ON u.id = l.user_id
         WHERE l.game_id = ? ORDER BY l.score DESC LIMIT ?`)
            .all(gameId, limit);
        return rows.map((r, i) => ({
            rank: i + 1,
            userId: r.user_id,
            username: r.username,
            displayName: r.display_name,
            score: Number(r.score),
            updatedAt: r.updated_at,
        }));
    }
    // ==================== SKY SHINOBI: NEWBIE 0.001% ONCE-PER-ACCOUNT MYTHIC ROLL ====================
    getShinobiMythicStatus(accountKey) {
        const row = this.db
            .prepare(`SELECT won, roll_number, created_at FROM shinobi_newbie_rolls WHERE account_key = ?`)
            .get(accountKey);
        if (!row)
            return { claimed: false, won: false };
        return {
            claimed: true,
            won: row.won === 1,
            rollNumber: row.roll_number,
            obtainedAt: row.created_at,
        };
    }
    claimShinobiNewbieMythicRoll(accountKey, displayName, forcedRoll) {
        const existing = this.getShinobiMythicStatus(accountKey);
        if (existing.claimed) {
            return {
                alreadyClaimed: true,
                won: existing.won,
                rollNumber: existing.rollNumber ?? -1,
                obtainedAt: existing.obtainedAt ?? '',
            };
        }
        // Exact 0.001% (1 in 100,000) cryptographically secure server-side roll!
        const rollNumber = typeof forcedRoll === 'number' ? forcedRoll : crypto.randomInt(0, 100_000);
        const won = rollNumber === 0;
        this.db
            .prepare(`INSERT INTO shinobi_newbie_rolls (account_key, display_name, won, roll_number)
         VALUES (?, ?, ?, ?)`)
            .run(accountKey, displayName.trim().slice(0, 28) || '浮空忍者', won ? 1 : 0, rollNumber);
        const fresh = this.getShinobiMythicStatus(accountKey);
        return {
            alreadyClaimed: false,
            won,
            rollNumber,
            obtainedAt: fresh.obtainedAt || new Date().toISOString(),
        };
    }
    listShinobiMythicWinners(limit = 20) {
        const rows = this.db
            .prepare(`SELECT display_name, created_at FROM shinobi_newbie_rolls
         WHERE won = 1 ORDER BY created_at ASC LIMIT ?`)
            .all(limit);
        return rows.map((r) => ({ displayName: r.display_name, obtainedAt: r.created_at }));
    }
}
