import express from 'express';
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import multer from 'multer';
import { WebSocketServer } from 'ws';
import { CATEGORIES } from '../shared/portalTypes.js';
import { PortalDB } from './db.js';
import { SoulCloudStore } from './cloudStore.js';
import { extractGameZipSafely } from './zipExtractor.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3001);
const PROJECT_ROOT = path.resolve(__dirname, fs.existsSync(path.resolve(__dirname, '../package.json')) ? '..' : '../..');
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const HOSTED_GAMES_DIR = path.join(DATA_DIR, 'hosted-games');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(HOSTED_GAMES_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const db = new PortalDB(path.join(DATA_DIR, 'playvault.sqlite'));
const cloudStore = new SoulCloudStore();
let soulAccountsRef = null;
// Live active player heartbeats per game slug (expires after 25s of silence)
const liveHeartbeats = new Map();
function recordHeartbeat(slug, clientId) {
    let map = liveHeartbeats.get(slug);
    if (!map) {
        map = new Map();
        liveHeartbeats.set(slug, map);
    }
    map.set(clientId, Date.now());
    return getLivePlayerCount(slug);
}
function getLivePlayerCount(slug) {
    const map = liveHeartbeats.get(slug);
    if (!map)
        return 0;
    const cutoff = Date.now() - 25_000;
    for (const [cid, ts] of map.entries()) {
        if (ts < cutoff)
            map.delete(cid);
    }
    return map.size;
}
function parseToken(req) {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
        return auth.slice(7).trim();
    }
    const cookieHeader = req.headers.cookie;
    if (cookieHeader) {
        for (const part of cookieHeader.split(';')) {
            const [k, v] = part.trim().split('=');
            if (k === 'pv_token' && v)
                return decodeURIComponent(v);
        }
    }
    return null;
}
function setSessionCookie(res, token) {
    res.setHeader('Set-Cookie', `pv_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`);
}
function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `pv_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
function makeSlug(raw) {
    const base = raw
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36);
    const suffix = Math.random().toString(36).slice(2, 6);
    return base && /^[a-z0-9-]+$/.test(base) ? `${base}-${suffix}` : `game-${Date.now().toString(36)}-${suffix}`;
}
const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.id));
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 55 * 1024 * 1024 },
});
const app = express();
app.use(express.json({ limit: '1mb' }));
// ==================== HEALTH ====================
app.get('/api/health', (_req, res) => {
    res.json({
        ok: true,
        platform: 'NovaLoom Gaming',
        time: Date.now(),
        cloudDb: cloudStore.isEnabled() ? 'postgres' : 'local-file',
        soulAccounts: soulAccountsRef?.getAccountCount?.() ?? 0,
    });
});
// ==================== GOOGLE SEO: ROBOTS.TXT & DYNAMIC SITEMAP.XML ====================
function getPublicBaseUrl(req) {
    const envOrigin = process.env.PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
    if (envOrigin)
        return envOrigin;
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
    return `${proto}://${host}`;
}
app.get('/robots.txt', (req, res) => {
    const origin = getPublicBaseUrl(req);
    res.type('text/plain; charset=utf-8').send([
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
    ].join('\n'));
});
app.get('/sitemap.xml', (req, res) => {
    const origin = getPublicBaseUrl(req);
    const today = new Date().toISOString().slice(0, 10);
    const publishedGames = db.listGames({
        sort: 'popular',
        viewerId: null,
        liveCountLookup: getLivePlayerCount,
    });
    const urls = [
        { loc: `${origin}/`, changefreq: 'daily', priority: '1.0' },
        { loc: `${origin}/charts`, changefreq: 'daily', priority: '0.8' },
        { loc: `${origin}/publish`, changefreq: 'weekly', priority: '0.6' },
        { loc: `${origin}/sdk`, changefreq: 'monthly', priority: '0.5' },
    ];
    for (const g of publishedGames) {
        urls.push({
            loc: `${origin}/game/${encodeURIComponent(g.slug)}`,
            changefreq: 'weekly',
            priority: g.slug === 'soul' ? '0.95' : '0.8',
        });
        if (g.playUrl.startsWith('/play-app/')) {
            urls.push({
                loc: `${origin}${g.playUrl}`,
                changefreq: 'weekly',
                priority: g.slug === 'soul' ? '0.9' : '0.7',
            });
        }
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`)
        .join('\n')}\n</urlset>\n`;
    res.type('application/xml; charset=utf-8').send(xml);
});
// Optional Google Search Console HTML file verification via env GOOGLE_SITE_VERIFICATION_FILE (e.g. google1234567890abcdef.html)
const gscFile = process.env.GOOGLE_SITE_VERIFICATION_FILE?.trim();
if (gscFile && /^google[a-zA-Z0-9_-]+\.html$/.test(gscFile)) {
    app.get(`/${gscFile}`, (_req, res) => {
        res.type('text/html; charset=utf-8').send(`google-site-verification: ${gscFile}`);
    });
}
// ==================== AUTH API ====================
app.get('/api/auth/me', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    res.json({ user });
});
app.post('/api/auth/register', (req, res) => {
    try {
        const { username, displayName, password } = req.body;
        const user = db.registerUser(username || '', displayName || '', password || '');
        const token = db.createSession(user.id);
        setSessionCookie(res, token);
        res.json({ user, token });
    }
    catch (err) {
        const code = err instanceof Error ? err.message : 'REGISTER_FAILED';
        res.status(400).json({ error: code });
    }
});
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    const user = db.authenticateUser(username || '', password || '');
    if (!user) {
        res.status(401).json({ error: 'INVALID_CREDENTIALS' });
        return;
    }
    const token = db.createSession(user.id);
    setSessionCookie(res, token);
    res.json({ user, token });
});
app.post('/api/auth/logout', (req, res) => {
    const token = parseToken(req);
    if (token)
        db.deleteSession(token);
    clearSessionCookie(res);
    res.json({ ok: true });
});
// ==================== GAMES CATALOG & PUBLISHING ====================
app.get('/api/games', (req, res) => {
    const viewer = db.getUserByToken(parseToken(req));
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const device = typeof req.query.device === 'string' ? req.query.device : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const sort = (typeof req.query.sort === 'string' ? req.query.sort : 'popular');
    const accountSaveOnly = req.query.accountSave === '1';
    const games = db.listGames({
        category,
        device,
        accountSaveOnly,
        search,
        sort,
        viewerId: viewer?.id ?? null,
        liveCountLookup: getLivePlayerCount,
    });
    const categoryCounts = db.getCategoryCounts();
    res.json({ games, categoryCounts });
});
app.get('/api/games/:slug', (req, res) => {
    const viewer = db.getUserByToken(parseToken(req));
    const game = db.getGameBySlug(req.params.slug, viewer?.id ?? null, getLivePlayerCount);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    if (game.status !== 'published' && viewer?.role !== 'admin' && viewer?.id !== game.authorId) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    const comments = db.listComments(game.id);
    const leaderboard = db.getLeaderboard(game.id);
    res.json({ game, comments, leaderboard });
});
app.post('/api/games/:slug/play', (req, res) => {
    db.incrementPlayCount(req.params.slug);
    res.json({ ok: true });
});
app.post('/api/games/:slug/heartbeat', (req, res) => {
    const clientId = String(req.body?.clientId || req.ip || 'anon');
    const livePlayers = recordHeartbeat(req.params.slug, clientId);
    res.json({ livePlayers });
});
app.post('/api/games/publish', upload.fields([
    { name: 'gameZip', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
    { name: 'previewVideo', maxCount: 1 },
]), (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const body = req.body;
    const titleZh = (body.titleZh || '').trim().slice(0, 60);
    const titleEn = (body.titleEn || titleZh).trim().slice(0, 60);
    if (!titleZh) {
        res.status(400).json({ error: 'TITLE_REQUIRED' });
        return;
    }
    const category = (VALID_CATEGORIES.has(body.category) ? body.category : 'arcade');
    const deviceSupport = (['both', 'mobile', 'desktop'].includes(body.deviceSupport)
        ? body.deviceSupport
        : 'both');
    const usesAccountSave = body.usesAccountSave === 'true' || body.usesAccountSave === '1';
    const hostingType = body.hostingType === 'zip' ? 'zip' : 'external';
    const slug = makeSlug(titleEn || titleZh);
    const files = (req.files || {});
    let playUrl = '';
    try {
        if (hostingType === 'zip') {
            const zipFile = files.gameZip?.[0];
            if (!zipFile) {
                res.status(400).json({ error: 'ZIP_FILE_REQUIRED' });
                return;
            }
            const targetDir = path.join(HOSTED_GAMES_DIR, slug);
            extractGameZipSafely(zipFile.buffer, targetDir);
            playUrl = `/hosted-games/${slug}/index.html?pv_game=${encodeURIComponent(slug)}`;
        }
        else {
            const rawUrl = (body.externalUrl || '').trim();
            if (!/^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith('/')) {
                res.status(400).json({ error: 'INVALID_EXTERNAL_URL' });
                return;
            }
            playUrl = rawUrl;
        }
        let coverUrl = '';
        const coverFile = files.coverImage?.[0];
        if (coverFile) {
            const ext = path.extname(coverFile.originalname).toLowerCase() || '.jpg';
            if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
                const fname = `${slug}-cover${ext}`;
                fs.writeFileSync(path.join(UPLOADS_DIR, fname), coverFile.buffer);
                coverUrl = `/uploads/${fname}`;
            }
        }
        let previewVideoUrl = null;
        const vidFile = files.previewVideo?.[0];
        if (vidFile) {
            const ext = path.extname(vidFile.originalname).toLowerCase() || '.mp4';
            if (['.mp4', '.webm'].includes(ext)) {
                const fname = `${slug}-preview${ext}`;
                fs.writeFileSync(path.join(UPLOADS_DIR, fname), vidFile.buffer);
                previewVideoUrl = `/uploads/${fname}`;
            }
        }
        const tags = (body.tags || '')
            .split(/[,，\s]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 6);
        const settings = db.getSettings();
        const status = settings.requireApproval && user.role !== 'admin' ? 'pending' : 'published';
        const game = db.createGame({
            slug,
            titleZh,
            titleEn,
            taglineZh: (body.taglineZh || titleZh).trim().slice(0, 120),
            taglineEn: (body.taglineEn || body.taglineZh || titleEn).trim().slice(0, 120),
            descriptionZh: (body.descriptionZh || '').trim().slice(0, 2000),
            descriptionEn: (body.descriptionEn || body.descriptionZh || '').trim().slice(0, 2000),
            controlsZh: (body.controlsZh || '').trim().slice(0, 600),
            controlsEn: (body.controlsEn || body.controlsZh || '').trim().slice(0, 600),
            category,
            tags,
            deviceSupport,
            usesAccountSave,
            hostingType,
            playUrl,
            coverUrl,
            previewVideoUrl,
            authorId: user.id,
            status,
        });
        res.json({ game });
    }
    catch (err) {
        const code = err instanceof Error ? err.message : 'PUBLISH_FAILED';
        res.status(400).json({ error: code });
    }
});
// ==================== RATINGS, COMMENTS, FAVORITES ====================
app.post('/api/games/:slug/rate', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    const { gameplay, visuals, controls, replayability } = req.body;
    db.upsertRating(game.id, user.id, {
        gameplay: Number(gameplay) || 5,
        visuals: Number(visuals) || 5,
        controls: Number(controls) || 5,
        replayability: Number(replayability) || 5,
    });
    const updated = db.getGameBySlug(req.params.slug, user.id, getLivePlayerCount);
    res.json({ game: updated });
});
app.post('/api/games/:slug/comments', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    const body = String(req.body?.body || '').trim();
    if (!body) {
        res.status(400).json({ error: 'COMMENT_EMPTY' });
        return;
    }
    const comment = db.addComment(game.id, user.id, body);
    res.json({ comment });
});
app.post('/api/games/:slug/favorite', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    const isFavorited = db.toggleFavorite(game.id, user.id);
    res.json({ isFavorited });
});
// ==================== ACCOUNT PROFILE & CLOUD SAVES ====================
app.get('/api/account/profile', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const published = db.listGames({
        authorId: user.id,
        includeAllStatuses: true,
        viewerId: user.id,
        liveCountLookup: getLivePlayerCount,
    });
    const favorites = db.listGames({
        favoritedByUserId: user.id,
        viewerId: user.id,
        liveCountLookup: getLivePlayerCount,
    });
    const saves = db.listUserSaves(user.id);
    res.json({ user, published, favorites, saves });
});
// ==================== PLATFORM SDK API (For Nindou 2 / Item Collecting Games!) ====================
app.get('/api/sdk/me', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    res.json({ user });
});
app.get('/api/sdk/save/:slug', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    res.json({ data: db.getGameSave(game.id, user.id) });
});
app.put('/api/sdk/save/:slug', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    try {
        const data = req.body?.data || {};
        db.setGameSave(game.id, user.id, data);
        res.json({ ok: true });
    }
    catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'SAVE_FAILED' });
    }
});
app.post('/api/sdk/leaderboard/:slug', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.status(401).json({ error: 'LOGIN_REQUIRED' });
        return;
    }
    const game = db.getGameBySlug(req.params.slug, user.id);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    const score = Number(req.body?.score);
    if (!Number.isFinite(score)) {
        res.status(400).json({ error: 'INVALID_SCORE' });
        return;
    }
    db.submitScore(game.id, user.id, score);
    res.json({ ok: true });
});
app.get('/api/sdk/leaderboard/:slug', (req, res) => {
    const game = db.getGameBySlug(req.params.slug, null);
    if (!game) {
        res.status(404).json({ error: 'GAME_NOT_FOUND' });
        return;
    }
    res.json({ entries: db.getLeaderboard(game.id) });
});
// ==================== ADMIN MODERATION API ====================
app.get('/api/admin/overview', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'ADMIN_ONLY' });
        return;
    }
    const games = db.listGames({
        includeAllStatuses: true,
        viewerId: user.id,
        liveCountLookup: getLivePlayerCount,
    });
    const settings = db.getSettings();
    res.json({ games, settings });
});
app.patch('/api/admin/settings', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'ADMIN_ONLY' });
        return;
    }
    const settings = db.updateSettings({
        requireApproval: Boolean(req.body?.requireApproval),
    });
    res.json({ settings });
});
app.patch('/api/admin/games/:id', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'ADMIN_ONLY' });
        return;
    }
    const gameId = Number(req.params.id);
    const { status, featured } = req.body;
    db.updateGameAdmin(gameId, { status, featured });
    res.json({ ok: true });
});
app.delete('/api/admin/games/:id', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'ADMIN_ONLY' });
        return;
    }
    db.deleteGame(Number(req.params.id));
    res.json({ ok: true });
});
// ==================== STATIC HOSTED GAMES, UPLOADS & SDK ====================
app.use('/hosted-games', express.static(HOSTED_GAMES_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/sdk', express.static(path.join(PROJECT_ROOT, 'public/sdk')));
// ==================== BUILT-IN FLAGSHIP GAME: THE CHEESE BANDIT ====================
const cheeseBanditDist = path.resolve(PROJECT_ROOT, '../the-cheese-bandit/dist');
if (fs.existsSync(cheeseBanditDist)) {
    app.use('/assets', express.static(path.join(cheeseBanditDist, 'assets')));
    app.use('/media', express.static(path.join(cheeseBanditDist, 'media')));
    app.use('/models', express.static(path.join(cheeseBanditDist, 'models')));
    app.get(['/play-app/the-cheese-bandit', '/play-app/the-cheese-bandit/*'], (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(cheeseBanditDist, 'index.html'));
    });
}
// ==================== BUILT-IN CO-OP GAME: HAMSTER ROLLERS ====================
const hamsterRollersDist = path.resolve(PROJECT_ROOT, '../hamster-rollers/dist');
if (fs.existsSync(hamsterRollersDist)) {
    app.use('/play-app/hamster-rollers', express.static(hamsterRollersDist, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
        },
    }));
    app.get(['/play-app/hamster-rollers', '/play-app/hamster-rollers/*'], (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(hamsterRollersDist, 'index.html'));
    });
}
// ==================== BUILT-IN GAME #3: SKY SHINOBI (浮空忍譚) ====================
app.get('/api/shinobi/mythic-status', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    if (!user) {
        res.json({ claimed: false, won: false });
        return;
    }
    const status = db.getShinobiMythicStatus(`user:${user.id}`);
    res.json(status);
});
app.post('/api/shinobi/newbie-mythic-roll', (req, res) => {
    const user = db.getUserByToken(parseToken(req));
    const body = (req.body || {});
    const accountKey = user
        ? `user:${user.id}`
        : `guest:${String(body.guestKey || req.ip || 'anon').slice(0, 64)}`;
    const displayName = user ? user.displayName : String(body.displayName || '浮空見習忍');
    const result = db.claimShinobiNewbieMythicRoll(accountKey, displayName);
    if (result.alreadyClaimed) {
        res.status(409).json({ error: 'ALREADY_CLAIMED', ...result });
        return;
    }
    res.json(result);
});
app.get('/api/shinobi/mythic-hall', (_req, res) => {
    res.json({ winners: db.listShinobiMythicWinners(20) });
});
const skyShinobiDist = path.resolve(PROJECT_ROOT, '../sky-shinobi/dist');
if (fs.existsSync(path.join(skyShinobiDist, 'index.html'))) {
    app.use('/play-app/sky-shinobi', express.static(skyShinobiDist, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
        },
    }));
    app.get(['/play-app/sky-shinobi', '/play-app/sky-shinobi/*'], (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(skyShinobiDist, 'index.html'));
    });
}
// ==================== BUILT-IN GAME #4: SOUL (像素動作 RPG 手機版) ====================
const soulRpgDist = path.resolve(PROJECT_ROOT, '../soul-rpg/dist');
if (fs.existsSync(path.join(soulRpgDist, 'index.html'))) {
    app.use('/play-app/soul', express.static(soulRpgDist, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
        },
    }));
    app.get(['/play-app/soul', '/play-app/soul/*'], (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(soulRpgDist, 'index.html'));
    });
}
// ==================== PORTAL FRONTEND STATIC DIST ====================
const portalDist = path.join(PROJECT_ROOT, 'dist');
if (fs.existsSync(path.join(portalDist, 'index.html'))) {
    app.use(express.static(portalDist, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
        },
    }));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') ||
            req.path.startsWith('/ws') ||
            req.path.startsWith('/hosted-games') ||
            req.path.startsWith('/play-app')) {
            return next();
        }
        // If someone opens an old ?room=XXXXXX invite link directly on root, forward cleanly to The Cheese Bandit!
        if (req.path === '/' && typeof req.query.room === 'string' && req.query.room.trim()) {
            res.redirect(`/game/the-cheese-bandit?room=${encodeURIComponent(req.query.room.trim())}`);
            return;
        }
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(portalDist, 'index.html'));
    });
}
// ==================== HTTP + MULTI-GAME WEBSOCKET SERVER ====================
const server = http.createServer(app);
const wssCheese = new WebSocketServer({ noServer: true });
const wssHamster = new WebSocketServer({ noServer: true });
const wssShinobi = new WebSocketServer({ noServer: true });
const wssSoul = new WebSocketServer({ noServer: true });
server.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws') {
        wssCheese.handleUpgrade(request, socket, head, (ws) => {
            wssCheese.emit('connection', ws, request);
        });
    }
    else if (pathname === '/ws-hamster') {
        wssHamster.handleUpgrade(request, socket, head, (ws) => {
            wssHamster.emit('connection', ws, request);
        });
    }
    else if (pathname === '/ws-shinobi') {
        wssShinobi.handleUpgrade(request, socket, head, (ws) => {
            wssShinobi.emit('connection', ws, request);
        });
    }
    else if (pathname === '/ws-soul') {
        wssSoul.handleUpgrade(request, socket, head, (ws) => {
            wssSoul.emit('connection', ws, request);
        });
    }
    else {
        socket.destroy();
    }
});
async function attachCheeseBanditWS() {
    const roomMgrPath = path.resolve(PROJECT_ROOT, '../the-cheese-bandit/dist-server/server/RoomManager.js');
    if (!fs.existsSync(roomMgrPath)) {
        console.warn('[PLAYVAULT] The Cheese Bandit server build not found at:', roomMgrPath);
        return;
    }
    const mod = (await import(pathToFileURL(roomMgrPath).href));
    const roomManager = new mod.RoomManager();
    wssCheese.on('connection', (ws) => {
        ws.on('message', (data) => roomManager.handleMessage(ws, data.toString()));
        ws.on('close', () => roomManager.handleDisconnect(ws, false));
        ws.on('error', () => roomManager.handleDisconnect(ws, false));
    });
    console.log('[PLAYVAULT] Mounted The Cheese Bandit WebSocket RoomManager on /ws');
}
async function attachHamsterRollersWS() {
    const roomMgrPath = path.resolve(PROJECT_ROOT, '../hamster-rollers/dist-server/server/HamsterRoomManager.js');
    if (!fs.existsSync(roomMgrPath)) {
        console.warn('[PLAYVAULT] Hamster Rollers server build not found at:', roomMgrPath);
        return;
    }
    const mod = (await import(pathToFileURL(roomMgrPath).href));
    const roomManager = new mod.HamsterRoomManager();
    wssHamster.on('connection', (ws) => {
        ws.on('message', (data) => roomManager.handleMessage(ws, data.toString()));
        ws.on('close', () => roomManager.handleDisconnect(ws, false));
        ws.on('error', () => roomManager.handleDisconnect(ws, false));
    });
    console.log('[PLAYVAULT] Mounted Hamster Rollers WebSocket RoomManager on /ws-hamster');
}
async function attachSkyShinobiWS() {
    const roomMgrPath = path.resolve(PROJECT_ROOT, '../sky-shinobi/dist-server/server/ShinobiCoopManager.js');
    if (!fs.existsSync(roomMgrPath)) {
        console.warn('[PLAYVAULT] Sky Shinobi server build not found at:', roomMgrPath);
        return;
    }
    const mod = (await import(pathToFileURL(roomMgrPath).href));
    const manager = new mod.ShinobiCoopManager();
    wssShinobi.on('connection', (ws) => {
        ws.on('message', (data) => manager.handleMessage(ws, data.toString()));
        ws.on('close', () => manager.handleDisconnect(ws));
        ws.on('error', () => manager.handleDisconnect(ws));
    });
    console.log('[PLAYVAULT] Mounted Sky Shinobi 4P Co-op Manager on /ws-shinobi');
}
async function attachSoulOnlineWS() {
    const mgrPath = path.resolve(PROJECT_ROOT, '../soul-rpg/dist-server/server/SoulOnlineManager.js');
    if (!fs.existsSync(mgrPath)) {
        console.warn('[PLAYVAULT] SOUL Online Manager build not found at:', mgrPath);
        return;
    }
    const mod = (await import(pathToFileURL(mgrPath).href));
    const manager = new mod.SoulOnlineManager();
    wssSoul.on('connection', (ws) => {
        ws.on('message', (data) => manager.handleMessage(ws, data.toString()));
        ws.on('close', () => manager.handleDisconnect(ws));
        ws.on('error', () => manager.handleDisconnect(ws));
    });
    // Active 20s server-side WebSocket heartbeat ping so mobile proxies & tunnels NEVER drop idle connections!
    setInterval(() => {
        for (const client of wssSoul.clients) {
            if (client.readyState === 1) {
                try {
                    client.ping();
                }
                catch {
                    // ignore
                }
            }
        }
    }, 20_000);
    app.post('/api/soul-online/poll', (req, res) => {
        if (!manager.handleHttpPoll) {
            res.status(503).json({ error: 'POLL_UNAVAILABLE' });
            return;
        }
        const body = (req.body || {});
        const result = manager.handleHttpPoll(body.sessionId, Array.isArray(body.messages) ? body.messages : []);
        res.json(result);
    });
    // Initialize optional permanent PostgreSQL cloud storage when DATABASE_URL is configured
    const cloudDbReady = await cloudStore.init(process.env.DATABASE_URL);
    // Mount Persistent SOUL Player Account + Unique Friend ID + Cloud Save API!
    const acctPath = path.resolve(PROJECT_ROOT, '../soul-rpg/dist-server/server/SoulAccountStore.js');
    if (fs.existsSync(acctPath)) {
        const acctMod = (await import(pathToFileURL(acctPath).href));
        const soulAccounts = new acctMod.SoulAccountStore(path.join(PROJECT_ROOT, 'data', 'soul-accounts.json'));
        soulAccountsRef = soulAccounts;
        if (cloudDbReady) {
            const cloudAccounts = await cloudStore.getJson('soul_accounts');
            if (cloudAccounts && soulAccounts.importState) {
                const loaded = soulAccounts.importState(cloudAccounts);
                console.log(`[SOUL-CLOUD-DB] Hydrated ${loaded} SOUL accounts from PostgreSQL`);
            }
            else if ((soulAccounts.getAccountCount?.() ?? 0) > 0 && soulAccounts.exportState) {
                cloudStore.enqueueSave('soul_accounts', soulAccounts.exportState());
            }
            soulAccounts.setPersistHook?.((state) => cloudStore.enqueueSave('soul_accounts', state));
        }
        const readBearer = (req) => {
            const h = String(req.headers.authorization || '');
            return h.startsWith('Bearer ') ? h.slice(7).trim() : undefined;
        };
        app.post('/api/soul-account/register', (req, res) => {
            const b = (req.body || {});
            const out = soulAccounts.register(b.username, b.password, b.save);
            res.status(out.ok ? 200 : 400).json(out);
        });
        app.post('/api/soul-account/login', (req, res) => {
            const b = (req.body || {});
            const out = soulAccounts.login(b.usernameOrId, b.password);
            res.status(out.ok ? 200 : 401).json(out);
        });
        app.get('/api/soul-account/me', (req, res) => {
            const out = soulAccounts.getByToken(readBearer(req));
            if (!out) {
                res.status(401).json({ error: 'UNAUTHORIZED' });
                return;
            }
            res.json(out);
        });
        app.post('/api/soul-account/save', (req, res) => {
            const b = (req.body || {});
            const ok = soulAccounts.saveProgress(readBearer(req), b.save);
            res.status(ok ? 200 : 401).json({ ok });
        });
        app.post('/api/soul-account/friends/add', (req, res) => {
            const b = (req.body || {});
            const out = soulAccounts.addFriend(readBearer(req), b.friendId);
            res.status(out.ok ? 200 : 400).json(out);
        });
        let restoreConsumed = false;
        app.post('/api/soul-account/cloud-restore', async (req, res) => {
            const expectedKey = process.env.SOUL_RESTORE_KEY?.trim();
            if (!expectedKey) {
                res.status(404).json({ ok: false, error: 'DISABLED' });
                return;
            }
            if (restoreConsumed) {
                res.status(410).json({ ok: false, error: 'ALREADY_RESTORED' });
                return;
            }
            const provided = String(req.headers['x-restore-key'] || '').trim();
            const a = Buffer.from(expectedKey);
            const b = Buffer.from(provided);
            if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
                res.status(403).json({ ok: false, error: 'FORBIDDEN' });
                return;
            }
            const result = soulAccounts.mergeAccounts
                ? soulAccounts.mergeAccounts(req.body)
                : { total: soulAccounts.importState?.(req.body) ?? 0, restored: 0 };
            if (cloudStore.isEnabled() && soulAccounts.exportState) {
                await cloudStore.saveNow('soul_accounts', soulAccounts.exportState());
            }
            restoreConsumed = true;
            console.log(`[SOUL-CLOUD-DB] One-shot cloud restore completed: restored=${result.restored}, total=${result.total}`);
            res.json({ ok: true, cloudDb: cloudStore.isEnabled() ? 'postgres' : 'local-file', ...result });
        });
        app.post('/api/soul-account/friends/remove', (req, res) => {
            const b = (req.body || {});
            const out = soulAccounts.removeFriend(readBearer(req), b.friendId);
            res.status(out.ok ? 200 : 400).json(out);
        });
        console.log('[PLAYVAULT] Mounted SOUL Persistent Account & Friend ID API on /api/soul-account/*');
    }
    // Mount Persistent Server-Wide SOUL Player Auction House API (`/api/soul-auction/*`)!
    const aucPath = path.resolve(PROJECT_ROOT, '../soul-rpg/dist-server/server/SoulAuctionStore.js');
    if (fs.existsSync(aucPath)) {
        const aucMod = (await import(pathToFileURL(aucPath).href));
        const soulAuctions = new aucMod.SoulAuctionStore(path.join(PROJECT_ROOT, 'data', 'soul-auctions.json'));
        if (cloudDbReady) {
            const cloudAuctions = await cloudStore.getJson('soul_auctions');
            if (cloudAuctions && soulAuctions.importState) {
                soulAuctions.importState(cloudAuctions);
                console.log('[SOUL-CLOUD-DB] Hydrated SOUL auction listings from PostgreSQL');
            }
            soulAuctions.setPersistHook?.((state) => cloudStore.enqueueSave('soul_auctions', state));
        }
        app.get('/api/soul-auction/listings', (req, res) => {
            const sid = typeof req.query.sellerId === 'string' ? req.query.sellerId : undefined;
            res.json(soulAuctions.getListings(sid));
        });
        app.post('/api/soul-auction/list', (req, res) => {
            const out = soulAuctions.listItem((req.body || {}));
            res.status(out.ok ? 200 : 400).json(out);
        });
        app.post('/api/soul-auction/bid', (req, res) => {
            const out = soulAuctions.placeBid((req.body || {}));
            res.status(out.ok ? 200 : 400).json(out);
        });
        app.post('/api/soul-auction/buyout', (req, res) => {
            const out = soulAuctions.buyout((req.body || {}));
            res.status(out.ok ? 200 : 400).json(out);
        });
        app.post('/api/soul-auction/cancel', (req, res) => {
            const out = soulAuctions.cancelListing((req.body || {}));
            res.status(out.ok ? 200 : 400).json(out);
        });
        app.post('/api/soul-auction/claim', (req, res) => {
            const sid = String((req.body || {}).sellerId || '');
            res.json(soulAuctions.claimEarnings(sid));
        });
        console.log('[PLAYVAULT] Mounted SOUL Persistent Player Auction House API on /api/soul-auction/*');
    }
    console.log('[PLAYVAULT] Mounted SOUL Shared World & Co-op Raid Manager on /ws-soul + /api/soul-online/poll');
}
Promise.all([
    attachCheeseBanditWS(),
    attachHamsterRollersWS(),
    attachSkyShinobiWS(),
    attachSoulOnlineWS(),
]).then(() => {
    server.listen(PORT, '0.0.0.0', () => {
        console.log(`[NovaLoom Gaming Server] Listening on http://0.0.0.0:${PORT}`);
    });
});
process.on('SIGINT', () => {
    db.close();
    server.close(() => process.exit(0));
});
