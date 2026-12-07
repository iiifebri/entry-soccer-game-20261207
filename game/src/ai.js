// TARKAM SENJA: Kampung Cup — tactical opponent AI, goalkeeper diving and
// teammate off-ball support runs. The away side (LAUT BIRU) decides every
// difficulty tick: shoot a rising shot inside 290 px with an open lane, pass
// to an open teammate further upfield, or dribble around the nearest defender.
// Home teammates make visible forward runs into open space when we have the ball.

import {
  AI_SHOOT_RANGE, DIFFICULTIES, GK_DIVE_REACH, GK_DIVE_Z_MAX, GK_Y_MAX,
  GK_Y_MIN, GOAL_LINE_LEFT, GOAL_LINE_RIGHT, GOAL_MOUTH_BOTTOM,
  GOAL_MOUTH_TOP, OFF_BALL_SPEED, PITCH, angleTo, clamp, dist,
} from './config.js';
import { kickPass, kickRisingShot } from './physics.js';
import { activePlayer } from './players.js';

/** Difficulty tuning for the current match. */
export function difficultyOf(state) {
  return DIFFICULTIES[state.difficulty] || DIFFICULTIES.Kabupaten;
}

/** One fixed step: decisions on the difficulty timer, motion targets every step. */
export function stepTeamAI(state, dt) {
  const diff = difficultyOf(state);
  state.aiTimer -= dt;
  if (state.aiTimer <= 0) {
    state.aiTimer = diff.decision;
    decide(state, diff);
  }
  shapeAwayTeam(state, diff, dt);
  shapeHomeSupport(state, diff);
  stepGoalkeeper(state, dt, state.teams.home[0], diff);
  stepGoalkeeper(state, dt, state.teams.away[0], diff);
}

/** The away decision tick: shoot, pass upfield, or dribble around a defender. */
export function decide(state, diff) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team !== 'away' || state.phase !== 'PLAYING') return;
  const goalX = GOAL_LINE_LEFT;
  const goalY = 392;
  const dGoal = dist(carrier.x, carrier.y, goalX, goalY);
  if (dGoal <= AI_SHOOT_RANGE && laneOpen(state, carrier, goalX, goalY)) {
    const jitter = ((diff.passErrorDeg * Math.PI) / 180) * (state.rng() - 0.5) * 2;
    const aim = angleTo(carrier.x, carrier.y, goalX, goalY + (state.rng() - 0.5) * 90) + jitter;
    kickRisingShot(state, carrier, aim, 0.4 + state.rng() * 0.25, state.rng());
    return;
  }
  const mate = openTeammateUpfield(state, carrier);
  if (mate) {
    const aim = angleTo(carrier.x, carrier.y, mate.x, mate.y);
    const jitter = ((diff.passErrorDeg * Math.PI) / 180) * (state.rng() - 0.5) * 2;
    kickPass(state, carrier, aim + jitter, 0.3 + state.rng() * 0.25);
    return;
  }
  // Dribble diagonally around the nearest defender.
  const defender = nearestOpponent(state, carrier);
  if (defender) {
    const away = angleTo(defender.x, defender.y, carrier.x, carrier.y);
    const dir = away + (carrier.y < 392 ? 0.5 : -0.5);
    carrier.moveX = Math.cos(dir);
    carrier.moveY = Math.sin(dir);
    carrier.moveSpeed = OFF_BALL_SPEED * diff.speed;
    carrier.sprinting = false;
  }
}

/** Is the lane from `from` to the goal clear of home players? */
export function laneOpen(state, from, goalX, goalY) {
  for (const p of state.teams.home) {
    if (p.role === 'GK') continue;
    const d = distToSegment(p.x, p.y, from.x, from.y, goalX, goalY);
    if (d < 42) return false;
  }
  return true;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + dx * t, y1 + dy * t);
}

/** The most open away teammate further upfield (toward the home goal). */
export function openTeammateUpfield(state, carrier) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.teams.away) {
    if (mate === carrier || mate.role === 'GK') continue;
    if (mate.x > carrier.x + 30) continue; // upfield means smaller x for away
    const nearest = nearestOpponent(state, mate);
    const space = nearest ? dist(mate.x, mate.y, nearest.x, nearest.y) : 400;
    const progress = carrier.x - mate.x;
    const score = space + progress * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Closest opponent to a player. */
export function nearestOpponent(state, player) {
  const foes = player.team === 'home' ? state.teams.away : state.teams.home;
  let best = null;
  let bestD = Infinity;
  for (const f of foes) {
    const d = dist(player.x, player.y, f.x, f.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** Away shape: press the carrier, cover lanes, hold the defensive line. */
export function shapeAwayTeam(state, diff, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  const homeHasBall = carrier && carrier.team === 'home';
  const away = state.teams.away;
  let pressers = 0;
  for (const p of away) {
    if (p.role === 'GK') continue;
    p.pressing = false;
    if (homeHasBall && pressers < diff.pressers) {
      // Nearest outfielder closes the carrier down; the rest cover lanes.
      const nearest = nearestToBall(state, away);
      if (p === nearest) {
        pressers++;
        p.pressing = true;
        moveToward(p, carrier.x, carrier.y, OFF_BALL_SPEED * diff.speed * 1.06, true);
        continue;
      }
    }
    if (carrier && carrier.team === 'away' && p === carrier) {
      // The carrier's own motion comes from decide(); keep its last target.
      continue;
    }
    // Hold shape: drift toward the anchor pulled toward the ball.
    const pull = 0.32;
    const tx = p.anchorX + (ball.x - p.anchorX) * pull;
    const ty = p.anchorY + (ball.y - p.anchorY) * pull;
    const d = dist(p.x, p.y, tx, ty);
    if (d > 14) {
      moveToward(p, tx, ty, OFF_BALL_SPEED * diff.speed * 0.85, false);
    } else {
      p.moveX = 0;
      p.moveY = 0;
      p.moveSpeed = 0;
      p.sprinting = false;
    }
  }
}

/** Nearest away outfielder to the ball. */
function nearestToBall(state, side) {
  let best = null;
  let bestD = Infinity;
  for (const p of side) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Home off-ball support: runs into space on attack, press on defence. */
export function shapeHomeSupport(state, diff) {
  const ball = state.ball;
  const carrier = ball.owner;
  const me = activePlayer(state);
  const input = state.input;
  const pressingKey = input ? input.keys.KeyE : false;
  for (const p of state.teams.home) {
    if (p === me || p.role === 'GK') continue;
    p.pressing = false;
    if (carrier && carrier.team === 'home') {
      // Attacking: make a forward run into open space.
      if (p.runX === null) {
        const run = computeSupportRun(state, p);
        p.runX = run.x;
        p.runY = run.y;
      }
      const d = dist(p.x, p.y, p.runX, p.runY);
      if (d > 16) {
        moveToward(p, p.runX, p.runY, OFF_BALL_SPEED * 0.9, false);
      } else {
        p.moveX = 0;
        p.moveY = 0;
        p.moveSpeed = 0;
      }
      if (pressingKey && p.role === 'FWD') {
        // E calls the nearest forward into a sprint run upfield.
        p.sprinting = true;
        p.moveSpeed = OFF_BALL_SPEED * 1.25;
      }
    } else if (carrier && carrier.team === 'away') {
      // Defending: E sends the nearest teammate to press the carrier.
      if (pressingKey) {
        const nearest = nearestToBall(state, state.teams.home);
        if (p === nearest && p !== me) {
          p.pressing = true;
          moveToward(p, carrier.x, carrier.y, OFF_BALL_SPEED * 1.08, true);
          continue;
        }
      }
      const pull = 0.3;
      const tx = p.anchorX + (ball.x - p.anchorX) * pull;
      const ty = p.anchorY + (ball.y - p.anchorY) * pull;
      const d = dist(p.x, p.y, tx, ty);
      if (d > 14) moveToward(p, tx, ty, OFF_BALL_SPEED * 0.85, false);
      else {
        p.moveX = 0;
        p.moveY = 0;
        p.moveSpeed = 0;
      }
    } else {
      // Loose ball: drift back toward the anchor.
      const d = dist(p.x, p.y, p.anchorX, p.anchorY);
      if (d > 14) moveToward(p, p.anchorX, p.anchorY, OFF_BALL_SPEED * 0.85, false);
      else {
        p.moveX = 0;
        p.moveY = 0;
        p.moveSpeed = 0;
      }
    }
  }
  // A new pass resets every support run so teammates re-read the space.
  if (carrier && carrier.team === 'home' && state.ball.owner !== state.prevOwner) {
    for (const p of state.teams.home) {
      p.runX = null;
      p.runY = null;
    }
  }
  state.prevOwner = carrier;
}

/**
 * Open space ahead of a teammate's anchor: maximise distance from the nearest
 * opponent while staying onside and in bounds.
 */
export function computeSupportRun(state, teammate) {
  const dir = teammate.team === 'home' ? 1 : -1;
  let best = { x: teammate.anchorX, y: teammate.anchorY };
  let bestScore = -Infinity;
  for (let step = 0; step < 6; step++) {
    const x = clamp(teammate.anchorX + dir * (90 + step * 32), PITCH.x + 30, PITCH.x + PITCH.w - 30);
    for (const yOff of [-110, -55, 0, 55, 110]) {
      const y = clamp(teammate.anchorY + yOff, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      const foe = nearestOpponent(state, { team: teammate.team, x, y });
      const space = foe ? dist(x, y, foe.x, foe.y) : 400;
      const score = space + step * 12 - Math.abs(yOff) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

/** Goalkeeper: patrol the goal area, track the ball, dive on rising shots. */
export function stepGoalkeeper(state, dt, gk, diff) {
  const ball = state.ball;
  const ownGoalX = gk.team === 'home' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
  const incoming =
    ball.owner === null &&
    ((gk.team === 'home' && ball.vx < -300) || (gk.team === 'away' && ball.vx > 300)) &&
    Math.abs(ball.x - ownGoalX) < 300 &&
    ball.z <= GK_DIVE_Z_MAX &&
    ball.y > GOAL_MOUTH_TOP - 20 &&
    ball.y < GOAL_MOUTH_BOTTOM + 20;
  if (incoming) {
    // Dive toward the ball's line: reach the intercept at reaction speed.
    const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
    const predY = clamp(ball.y + ball.vy * t, GK_Y_MIN, GK_Y_MAX);
    moveToward(gk, ownGoalX + (gk.team === 'home' ? 14 : -14), predY, diff.gkReaction, false);
    if (dist(gk.x, gk.y, ball.x, ball.y) <= GK_DIVE_REACH && ball.z <= GK_DIVE_Z_MAX) {
      // Save! Deflect the ball away from goal with a seeded bounce.
      ball.vx = -ball.vx * 0.35;
      ball.vy = (state.rng() - 0.5) * 320;
      ball.vz = 90;
      ball.spin = 0;
      ball.noPickup = gk;
      if (state.audio) state.audio.playPass();
    }
    return;
  }
  const ty = clamp(ball.y, GK_Y_MIN, GK_Y_MAX);
  const tx = ownGoalX + (gk.team === 'home' ? 22 : -22);
  const d = dist(gk.x, gk.y, tx, ty);
  if (d > 8) moveToward(gk, tx, ty, diff.gkReaction * 0.7, false);
  else {
    gk.moveX = 0;
    gk.moveY = 0;
    gk.moveSpeed = 0;
  }
}

/** Point a player at a target at a given speed (sprint flag optional). */
export function moveToward(p, tx, ty, speed, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    p.moveX = 0;
    p.moveY = 0;
    p.moveSpeed = 0;
    p.sprinting = false;
    return;
  }
  p.moveX = dx / len;
  p.moveY = dy / len;
  p.moveSpeed = speed;
  p.sprinting = !!sprint;
}
