// TARKAM SENJA: Kampung Cup — true 2.5D ball physics (x, y, z): rising-shot
// loft, gravity, bounce, turf friction, goal-line and net collision, plus
// fast automatic restarts (throw-in, corner, goal kick). The ball reads at
// speed through its 12-point trail and its ground shadow separating as z grows.

import {
  BALL_TRAIL_MAX, CROSSBAR_Z_MAX, CROSSBAR_Z_MIN, GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT, GOAL_MOUTH_BOTTOM, GOAL_MOUTH_TOP, GOAL_SCORE_Z_MAX,
  GRAVITY, PASS_AIM_ASSIST_DEG, PASS_CHARGE_MAX, PASS_SPEED_MAX,
  PASS_SPEED_MIN, PITCH, SHOT_CHARGE_MAX, SHOT_SPEED_MAX, SHOT_SPEED_MIN,
  SHOT_VZ_MAX, SHOT_VZ_MIN, angleTo, clamp, dist, lerp,
} from './config.js';

/** A fresh ball at the centre spot, owned by nobody until kickoff assigns it. */
export function createBall() {
  return {
    x: 640, y: 392, z: 0,
    vx: 0, vy: 0, vz: 0,
    spin: 0,
    owner: null,
    lastTouchTeam: 'home',
    lastTouchPlayer: null,
    trail: [],
  };
}

/** Charged ground / through-pass: hold 0-0.55s scales speed 340-640 px/s. */
export function kickPass(state, player, aimAngle, charge) {
  const ball = state.ball;
  const frac = clamp(charge / PASS_CHARGE_MAX, 0, 1);
  const speed = lerp(PASS_SPEED_MIN, PASS_SPEED_MAX, frac);
  let angle = aimAngle;
  const mate = bestPassTarget(state, player, aimAngle);
  if (mate) {
    const want = angleTo(player.x, player.y, mate.x, mate.y);
    let diff = want - aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const assist = (PASS_AIM_ASSIST_DEG * Math.PI) / 180;
    if (Math.abs(diff) <= assist) angle = want;
  }
  ball.owner = null;
  ball.x = player.x;
  ball.y = player.y;
  ball.z = 0;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = 0;
  ball.spin = 0;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.noPickup = player;
  state.stats.passes[player.team]++;
  if (state.audio) state.audio.playPass();
}

/** Charged rising shot: hold 0-0.65s scales speed 420-790 and loft 155-310. */
export function kickRisingShot(state, player, aimAngle, charge, power) {
  const ball = state.ball;
  const frac = clamp(charge / SHOT_CHARGE_MAX, 0, 1);
  const speed = lerp(SHOT_SPEED_MIN, SHOT_SPEED_MAX, frac);
  const vz = lerp(SHOT_VZ_MIN, SHOT_VZ_MAX, frac);
  ball.owner = null;
  ball.x = player.x;
  ball.y = player.y;
  ball.z = 0;
  ball.vx = Math.cos(aimAngle) * speed;
  ball.vy = Math.sin(aimAngle) * speed;
  ball.vz = vz;
  ball.spin = (power - 0.5) * 260;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.noPickup = player;
  state.stats.shots[player.team]++;
  if (state.audio) state.audio.playRisingShot(frac);
}

/** Best teammate inside the aimed cone, for the pass aim assist. */
export function bestPassTarget(state, passer, aimAngle) {
  let best = null;
  let bestScore = Infinity;
  for (const mate of state.teams[passer.team]) {
    if (mate === passer) continue;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d < 40 || d > 620) continue;
    const want = angleTo(passer.x, passer.y, mate.x, mate.y);
    let diff = Math.abs(want - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const assist = (PASS_AIM_ASSIST_DEG * Math.PI) / 180;
    if (diff > assist * 2.2) continue;
    const score = d + diff * 320;
    if (score < bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** One fixed step of ball motion, trail, goal-line checks and restarts. */
export function stepBallPhysics(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + (o.faceX || 0) * 12;
    ball.y = o.y + (o.faceY || 0) * 12;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    pushTrail(ball);
    return;
  }
  if (state.restart) return;
  if (ball.noPickup && dist(ball.x, ball.y, ball.noPickup.x, ball.noPickup.y) > 40) {
    ball.noPickup = null;
  }
  if (ball.z > 0 || ball.vz > 0) ball.vz -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z <= 0 && ball.vz < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * 0.56;
    if (Math.abs(ball.vz) < 25) ball.vz = 0;
    ball.vx *= 0.92;
    ball.vy *= 0.92;
  }
  if (ball.z === 0) {
    ball.vx *= 0.978;
    ball.vy *= 0.978;
  } else {
    ball.vx *= 0.994;
    ball.vy *= 0.994;
    ball.vx += ball.spin * dt * 0.12;
    ball.spin *= 0.995;
  }
  if (Math.hypot(ball.vx, ball.vy) < 4 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }
  pushTrail(ball);
  checkGoalLine(state);
  if (state.phase === 'PLAYING' && !state.restart) checkOutOfBounds(state);
}

/** Keep the last 12 ball positions for the travel trail. */
export function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > BALL_TRAIL_MAX) ball.trail.shift();
}

/**
 * Goal-line verdicts. A rising shot crossing the line inside the mouth with
 * z < 46 scores; 46-56 clanks the crossbar; above 56 it sails over the bar.
 * Returns 'goal' when a goal was scored (match.js then celebrates it).
 */
export function checkGoalLine(state) {
  const ball = state.ball;
  const inMouth = ball.y >= GOAL_MOUTH_TOP && ball.y <= GOAL_MOUTH_BOTTOM;
  if (ball.x >= GOAL_LINE_RIGHT && inMouth) {
    if (ball.z < GOAL_SCORE_Z_MAX) return scoreGoal(state, 'home');
    if (ball.z <= CROSSBAR_Z_MAX) return clankCrossbar(state);
    return overTheBar(state, 'away');
  }
  if (ball.x <= GOAL_LINE_LEFT && inMouth) {
    if (ball.z < GOAL_SCORE_Z_MAX) return scoreGoal(state, 'away');
    if (ball.z <= CROSSBAR_Z_MAX) return clankCrossbar(state);
    return overTheBar(state, 'home');
  }
  return null;
}

function scoreGoal(state, team) {
  const ball = state.ball;
  ball.x = team === 'home' ? GOAL_LINE_RIGHT + 26 : GOAL_LINE_LEFT - 26;
  if (state.phase === 'PLAYING') {
    // match.js triggerGoal lives in main's goal handler; flag it here.
    state.pendingGoal = team;
  }
  return 'goal';
}

function clankCrossbar(state) {
  const ball = state.ball;
  ball.vz = 120;
  ball.vx = -ball.vx * 0.55;
  ball.x = ball.vx > 0 ? GOAL_LINE_LEFT + 4 : GOAL_LINE_RIGHT - 4;
  if (state.audio) state.audio.playPostClank();
  return 'crossbar';
}

function overTheBar(state, defendingTeam) {
  const ball = state.ball;
  ball.vx = -ball.vx * 0.3;
  ball.x = defendingTeam === 'away' ? GOAL_LINE_RIGHT - 6 : GOAL_LINE_LEFT + 6;
  startRestart(state, 'goal-kick', defendingTeam);
  return 'over';
}

/** Sideline throw-ins and endline corners / goal kicks, placed in 0.4s. */
export function checkOutOfBounds(state) {
  const ball = state.ball;
  if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.h) {
    const side = ball.y < PITCH.y ? PITCH.y : PITCH.y + PITCH.h;
    startRestart(state, 'throw-in', ball.lastTouchTeam === 'home' ? 'away' : 'home',
      clamp(ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20), side);
    return;
  }
  if ((ball.x > GOAL_LINE_RIGHT || ball.x < GOAL_LINE_LEFT) &&
    (ball.y < GOAL_MOUTH_TOP || ball.y > GOAL_MOUTH_BOTTOM)) {
    // The team defending the goal the ball crossed: off them it is a corner,
    // off the attackers it is a goal kick.
    const defending = ball.x > GOAL_LINE_RIGHT ? 'away' : 'home';
    if (ball.lastTouchTeam === defending) {
      startRestart(state, 'corner', defending === 'home' ? 'away' : 'home');
    } else {
      startRestart(state, 'goal-kick', defending);
    }
  }
}

/** Freeze the ball 0.4s at its restart spot, then hand it to the nearest player. */
export function startRestart(state, kind, team, x, y) {
  const ball = state.ball;
  let px = x;
  let py = y;
  if (kind === 'corner') {
    px = ball.x > 640 ? PITCH.x + PITCH.w - 14 : PITCH.x + 14;
    py = ball.y > 392 ? PITCH.y + PITCH.h - 14 : PITCH.y + 14;
  } else if (kind === 'goal-kick') {
    px = team === 'home' ? 204 : 1076;
    py = 392;
  } else {
    px = clamp(px ?? ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    py = clamp(py ?? ball.y, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  }
  ball.x = px;
  ball.y = py;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  state.restart = { t: 0.4, kind, team, x: px, y: py };
}

/** Count a restart down; when it ends, the nearest player of that team takes the ball. */
export function stepRestart(state, dt) {
  if (!state.restart) return;
  state.restart.t -= dt;
  if (state.restart.t > 0) return;
  const team = state.restart.team;
  let best = null;
  let bestD = Infinity;
  for (const p of state.teams[team]) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, state.restart.x, state.restart.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    best.x = clamp(state.restart.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    best.y = clamp(state.restart.y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    state.ball.owner = best;
    state.ball.lastTouchTeam = team;
    if (team === 'home') {
      state.activeKey = 'home';
      state.activeIndex = state.teams.home.indexOf(best);
    }
  }
  state.restart = null;
}
