// TARKAM SENJA: Kampung Cup — shared constants, palette, teams and seeded RNG.
// Every gameplay number here is locked by the design document: pitch geometry,
// physics, stamina, AI difficulty and the match clock. No other module invents
// a gameplay constant, so the whole game reads from this one file.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const PITCH = { x: 92, y: 144, w: 1096, h: 496 };
export const PITCH_CX = 640;
export const PITCH_CY = 392;
export const GOAL_MOUTH_TOP = 322;
export const GOAL_MOUTH_BOTTOM = 462;
export const GOAL_DEPTH = 48;
export const GOAL_HEIGHT = 48;
export const GOAL_LINE_LEFT = 92;
export const GOAL_LINE_RIGHT = 1188;

export const PALETTE = {
  slate: '#131A22',
  sky: '#1B2632',
  turfDark: '#2E7D32',
  turfLight: '#388E3C',
  chalk: '#F8FAFC',
  crimson: '#C82333',
  cream: '#F7F1E1',
  teal: '#0D6E8A',
  gold: '#F2B705',
  amber: '#F5A623',
  violet: '#7C3AED',
  staminaGreen: '#22C55E',
  staminaAmber: '#F59E0B',
  fatigueRed: '#EF4444',
  bamboo: '#6D4C2F',
  navy: '#092836',
  darkShorts: '#2B1418',
  pageBg: '#121814',
};

export const TEAMS = {
  home: {
    key: 'home', code: 'GRD', name: 'GARUDA KAMPUNG', short: 'GARUDA',
    jersey: '#C82333', sash: '#F7F1E1', shorts: '#2B1418',
    keeper: '#F5A623', attackDir: 1,
  },
  away: {
    key: 'away', code: 'LTB', name: 'LAUT BIRU', short: 'LAUT BIRU',
    jersey: '#0D6E8A', stripe: '#F2B705', shorts: '#092836',
    keeper: '#7C3AED', attackDir: -1,
  },
};

// Home anchors (attacking right); away mirrors them across x = 640.
export const ROLES = [
  { role: 'GK', num: 1, anchor: [116, 392] },
  { role: 'DEF', num: 4, anchor: [310, 392] },
  { role: 'LW', num: 7, anchor: [520, 240] },
  { role: 'RW', num: 11, anchor: [520, 544] },
  { role: 'FWD', num: 9, anchor: [720, 392] },
];

export const PLAYER_RADIUS = 15;
export const GK_DIVE_REACH = 34;
export const GK_DIVE_Z_MAX = 42;
export const GK_Y_MIN = 334;
export const GK_Y_MAX = 450;

export const FIXED_DT = 1 / 60;
export const GRAVITY = 680;
export const BALL_TRAIL_MAX = 12;
export const GOAL_SCORE_Z_MAX = 46;
export const CROSSBAR_Z_MIN = 46;
export const CROSSBAR_Z_MAX = 56;

export const DRIBBLE_SPEED = 198;
export const OFF_BALL_SPEED = 215;
export const SPRINT_SPEED_ON_BALL = 275;
export const SPRINT_SPEED_OFF_BALL = 295;
export const STAMINA_DRAIN_SPRINT = 26;
export const STAMINA_DRAIN_PRESS = 18;
export const STAMINA_COST_TACKLE = 12;
export const STAMINA_RECOVER_WALK = 16;
export const STAMINA_RECOVER_SHAPE = 22;
export const STAMINA_HALFTIME_BOOST = 35;
export const FATIGUE_BELOW = 25;
export const FATIGUE_SPEED_FACTOR = 0.82;
export const FATIGUE_SPREAD_DEG = 8;
export const PASS_CHARGE_MAX = 0.55;
export const PASS_SPEED_MIN = 340;
export const PASS_SPEED_MAX = 640;
export const PASS_AIM_ASSIST_DEG = 14;
export const SHOT_CHARGE_MAX = 0.65;
export const SHOT_SPEED_MIN = 420;
export const SHOT_SPEED_MAX = 790;
export const SHOT_VZ_MIN = 155;
export const SHOT_VZ_MAX = 310;
export const TACKLE_LUNGE_TIME = 0.18;
export const TACKLE_COOLDOWN = 0.45;
export const TACKLE_STEAL_RADIUS = 28;

export const DIFFICULTIES = {
  Kampung: { label: 'Kampung', decision: 0.38, speed: 0.86, passErrorDeg: 10, gkReaction: 190, pressers: 1 },
  Kabupaten: { label: 'Kabupaten', decision: 0.24, speed: 0.96, passErrorDeg: 5, gkReaction: 250, pressers: 1 },
  Juara: { label: 'Juara', decision: 0.15, speed: 1.04, passErrorDeg: 2, gkReaction: 305, pressers: 2 },
};
export const DIFFICULTY_ORDER = ['Kampung', 'Kabupaten', 'Juara'];
export const DEFAULT_DIFFICULTY = 'Kabupaten';

export const CLOCK_RATE_MIN_PER_SEC = 0.75;
export const HALF_SECONDS = 60;
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.2;
export const HALFTIME_SECONDS = 2.2;

export const CROWD_NORTH = 52;
export const CROWD_SOUTH = 44;
export const CONFETTI_COUNT = 48;
export const AI_SHOOT_RANGE = 290;

/** Mulberry32 seeded RNG: the only source of randomness in the whole game. */
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
export function mirrorX(x) { return CANVAS_W - x; }
