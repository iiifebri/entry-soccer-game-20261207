// TARKAM SENJA: Kampung Cup — deterministic ?shot=&seed= staging for the
// four judge screenshots. Each preset sets the exact score, clock, phase,
// positions, ball and crowd state, then the game renders one frozen frame
// (frame = 90) so repeated captures are byte-identical in content.

import { clamp, lerp } from './config.js';
import { triggerCrowdCelebration } from './crowd.js';

/** The four shot names, in dossier order. */
export const SHOT_PRESETS = ['cover', 'action', 'goal', 'fulltime'];

/** Read ?shot=<name>&seed=<n> from the page URL; null when absent. */
export function parseShotParams() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name || !SHOT_PRESETS.includes(name)) return null;
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return { name, seed: Number.isFinite(seed) ? seed : 1 };
}

/** Place one player at an exact spot (and optionally set stamina). */
export function placePlayer(state, team, index, x, y, stamina) {
  const p = state.teams[team][index];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.moveX = 0;
  p.moveY = 0;
  p.sprinting = false;
  p.pressing = false;
  p.lungeT = 0;
  p.runX = null;
  p.runY = null;
  if (stamina !== undefined) {
    p.stamina = stamina;
    p.fatigued = stamina < 25;
  }
  return p;
}

/** Both teams in their formation anchors, with small lively offsets. */
export function placeFormation(state) {
  const home = [[116, 392], [310, 392], [520, 240], [520, 544], [720, 392]];
  const away = [[1164, 392], [970, 392], [760, 240], [760, 544], [560, 392]];
  for (let i = 0; i < 5; i++) {
    placePlayer(state, 'home', i, home[i][0], home[i][1]);
    placePlayer(state, 'away', i, away[i][0], away[i][1]);
  }
}

/** A 12-point trail lerped between two points, rising with z along the way. */
export function setTrailArc(ball, x0, y0, x1, y1, zEnd) {
  ball.trail = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    ball.trail.push({
      x: lerp(x0, x1, t),
      y: lerp(y0, y1, t),
      z: zEnd * t * t,
    });
  }
}

/** Apply one deterministic preset to a fresh match state, then freeze it. */
export function applyDeterministicShot(state, name) {
  state.shot = name;
  state.frame = 90;
  state.input.mouseSeen = true;
  placeFormation(state);
  const ball = state.ball;
  if (name === 'cover') {
    // 1ST, 34:12, GRD 1-0: a crisp midfield pass travels across the pitch.
    state.score = { home: 1, away: 0 };
    state.clockSeconds = 45.6;
    state.half = 1;
    state.phase = 'PLAYING';
    placePlayer(state, 'home', 2, 560, 250, 82);
    placePlayer(state, 'home', 4, 700, 330, 90);
    placePlayer(state, 'home', 3, 540, 560, 76);
    placePlayer(state, 'away', 1, 640, 380, 88);
    placePlayer(state, 'away', 4, 620, 392, 84);
    state.activeKey = 'home';
    state.activeIndex = 2;
    ball.owner = null;
    ball.x = 700;
    ball.y = 330;
    ball.z = 0;
    ball.vx = 420;
    ball.vy = -60;
    ball.vz = 0;
    ball.lastTouchTeam = 'home';
    setTrailArc(ball, 560, 250, 700, 330, 0);
    state.input.mouseX = 820;
    state.input.mouseY = 300;
    state.demoAim = { x: 820, y: 300 };
    state.crowd.excitement = 0.25;
  } else if (name === 'action') {
    // 2ND, 62:40, 1-1: a through-pass for the striker, an LTB press closes in.
    state.score = { home: 1, away: 1 };
    state.clockSeconds = 83.56;
    state.half = 2;
    state.phase = 'PLAYING';
    placePlayer(state, 'home', 2, 760, 300, 58);
    placePlayer(state, 'home', 4, 980, 340, 71);
    placePlayer(state, 'home', 3, 700, 560, 64);
    placePlayer(state, 'away', 1, 820, 330, 46);
    placePlayer(state, 'away', 2, 880, 260, 69);
    state.teams.away[1].pressing = true;
    const fwd = state.teams.home[4];
    fwd.runX = 1080;
    fwd.runY = 320;
    state.activeKey = 'home';
    state.activeIndex = 2;
    ball.owner = state.teams.home[2];
    ball.x = 760;
    ball.y = 300;
    ball.z = 0;
    ball.lastTouchTeam = 'home';
    setTrailArc(ball, 700, 290, 760, 300, 0);
    state.input.mouseX = 1000;
    state.input.mouseY = 330;
    state.demoAim = { x: 1000, y: 330 };
    state.demoCharge = { kind: 'pass', frac: 0.6 };
    state.crowd.excitement = 0.4;
  } else if (name === 'goal') {
    // 2ND, 78:45, GRD 2-1: a rising shot (z = 26) crosses the line, the
    // keeper dives just short, the stands erupt, confetti falls.
    state.score = { home: 2, away: 1 };
    state.clockSeconds = 105;
    state.half = 2;
    state.phase = 'GOAL_CELEBRATION';
    state.phaseT = 0.9;
    state.goalScorer = 'home';
    placePlayer(state, 'home', 4, 980, 420, 63);
    placePlayer(state, 'home', 2, 900, 360, 55);
    placePlayer(state, 'away', 0, 1160, 400, 70);
    placePlayer(state, 'away', 1, 1080, 300, 52);
    state.activeKey = 'home';
    state.activeIndex = 4;
    ball.owner = null;
    ball.x = 1150;
    ball.y = 372;
    ball.z = 26;
    ball.vx = 260;
    ball.vy = -40;
    ball.vz = 60;
    ball.spin = 90;
    ball.lastTouchTeam = 'home';
    setTrailArc(ball, 980, 420, 1150, 372, 26);
    state.netRipple.right = 1;
    state.excitement = 1;
    state.crowd.excitement = 1;
    triggerCrowdCelebration(state);
    state.input.mouseX = 1188;
    state.input.mouseY = 372;
    state.demoAim = { x: 1188, y: 372 };
  } else if (name === 'fulltime') {
    // FT, 90:00, GRD 2-1: the full-time card over the dimmed pitch.
    state.score = { home: 2, away: 1 };
    state.clockSeconds = 120;
    state.half = 2;
    state.phase = 'FULLTIME';
    state.winner = 'home';
    state.stats = {
      shots: { home: 9, away: 6 },
      passes: { home: 34, away: 27 },
      possessionFrames: { home: 560, away: 440 },
      pressSteals: { home: 8, away: 5 },
    };
    placePlayer(state, 'home', 4, 700, 420, 48);
    placePlayer(state, 'home', 2, 620, 300, 52);
    placePlayer(state, 'away', 4, 600, 392, 44);
    ball.owner = null;
    ball.x = 640;
    ball.y = 392;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.trail = [];
    state.crowd.excitement = 0.7;
    state.input.mouseX = 640;
    state.input.mouseY = 505;
  }
  // Keep every preset inside the pitch and the ball trail consistent.
  ball.x = clamp(ball.x, 40, 1240);
  ball.y = clamp(ball.y, 140, 644);
}
