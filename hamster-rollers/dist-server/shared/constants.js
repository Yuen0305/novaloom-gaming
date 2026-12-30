export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
export const SNAPSHOT_EVERY_TICKS = 3; // 20 Hz network snapshots
export const MIN_PLAYERS_TO_START = 2;
export const MAX_PLAYERS_PER_ROOM = 4;
export const LOBBY_DISCONNECT_GRACE_MS = 5 * 60 * 1000;
// Ball & Hard-Mode Physics tuning (heavier inertia, real braking needed!)
export const BALL_RADIUS = 1.15;
export const GRAVITY = 24.0;
export const BASE_ACCEL = 23.0;
export const MAX_SPEED = 11.6;
export const SYNC_BOOST_MULT = 1.25;
export const SYNC_HOLD_SEC = 0.8;
export const SYNC_ANGLE_COS_THRESHOLD = Math.cos((45 * Math.PI) / 180);
export const CONFLICT_THRESHOLD = 0.45;
/** Lower drag than prototype v1 so momentum carries into turns & tiny pads — must brake together! */
export const GROUND_DRAG = 1.12;
export const SYNC_GROUND_DRAG = 1.65;
export const AIR_CONTROL_MULT = 0.25;
export const AIR_DRAG = 0.28;
// Charge-and-Release Sync Hop tuning
export const JUMP_WINDOW_SEC = 0.38;
export const JUMP_CHARGE_FULL_SEC = 0.75;
export const TAP_JUMP_VEL = 9.5;
export const CHARGED_JUMP_VEL = 13.8;
export const CHARGED_FORWARD_BOOST = 4.2;
export const SOLO_WOBBLE_VEL = 4.1;
/** Doubled lateral kick when 1 player jumps/releases early — lethal & hilarious on narrow beams! */
export const SOLO_WOBBLE_SIDE_IMPULSE = 4.4;
export const JUMP_COOLDOWN_SEC = 0.5;
// Crumbling tile timings
export const CRUMBLE_SHAKE_SEC = 1.35;
export const CRUMBLE_RESPAWN_SEC = 4.5;
// Respawn & Fall boundary
export const FALL_KILL_Y = -5.5;
export const RESPAWN_DURATION_SEC = 1.5;
export const COUNTDOWN_SECONDS = 3;
export const COURSE_CATALOG = [
    {
        id: 'park_gauntlet',
        titleZh: '關卡 1 · 陽光公園急彎',
        titleEn: 'Park Gauntlet',
        difficultyStars: 2,
        badgeZh: '7 大段 · 1 檢查點',
        descZh: '無護欄 90° Z 彎、蓄力大峽谷飛躍、巴掌大三連跳島與雙重擺錘，專治無腦往前衝。',
        skyTopHex: 0x6ec3f8,
        fogHex: 0x8fd3fe,
        isHighAltitude: false,
    },
    {
        id: 'canopy_tower',
        titleZh: '關卡 2 · 樹冠機關塔',
        titleEn: 'Canopy Tower',
        difficultyStars: 4,
        badgeZh: '雙層立體 · 摔回 1F',
        descZh: '移動浮空渡輪（全隊靜止搭船）＋物理傾斜翹翹板＋雙層立體爬升，2 樓失手真的砸回 1 樓！',
        skyTopHex: 0x38bdf8,
        fogHex: 0xbae6fd,
        isHighAltitude: false,
    },
    {
        id: 'sky_hell',
        titleZh: '關卡 3 · 雲端受苦地獄',
        titleEn: 'Sky Summit Hell',
        difficultyStars: 5,
        badgeZh: '3 層雲海 · 全套地獄機關',
        descZh: '強風側吹大風扇＋6 連限時塌陷紅磚＋翹翹板＋風中渡輪＋3 層高空落差，極限默契考驗！',
        skyTopHex: 0x1d4ed8,
        fogHex: 0x93c5fd,
        isHighAltitude: true,
    },
];
export const HAMSTER_PROFILES = [
    {
        slot: 0,
        id: 'red',
        nameZh: '橘毛紅帶',
        nameEn: 'Red Band',
        furHex: 0xe89238,
        bellyHex: 0xfff3de,
        bandHex: 0xef4444,
        bandCss: '#ef4444',
    },
    {
        slot: 1,
        id: 'blue',
        nameZh: '白毛藍帶',
        nameEn: 'Blue Band',
        furHex: 0xf0ebe3,
        bellyHex: 0xffffff,
        bandHex: 0x3b82f6,
        bandCss: '#3b82f6',
    },
    {
        slot: 2,
        id: 'yellow',
        nameZh: '灰毛黃帶',
        nameEn: 'Yellow Band',
        furHex: 0x9ca3af,
        bellyHex: 0xf3f4f6,
        bandHex: 0xfacc15,
        bandCss: '#facc15',
    },
    {
        slot: 3,
        id: 'green',
        nameZh: '棕毛綠帶',
        nameEn: 'Green Band',
        furHex: 0xa66332,
        bellyHex: 0xf6e6d5,
        bandHex: 0x10b981,
        bandCss: '#10b981',
    },
];
export const QUICK_PING_LABELS = {
    left: { zh: '往左！', en: 'LEFT!' },
    right: { zh: '往右！', en: 'RIGHT!' },
    jump: { zh: '蓄力跳！', en: 'JUMP!' },
    stop: { zh: '快煞車！', en: 'BRAKE!' },
};
