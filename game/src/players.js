// TARKAM SENJA: Kampung Cup — 5v5 squad creation, movement, dribbling,
// tackling, switching and stamina. One side is five distinct roles (GK, DEF,
// LW, RW, FWD); the home side is player-controlled, the away side is driven
// by ai.js, and this module integrates all of their motion and stamina.

import {
  DRIBBLE_SPEED, FATIGUE_BELOW, FATIGUE_SPEED_FACTOR, GK_Y_MAX, GK_Y_MIN,
  OFF_BALL_SPEED, PITCH, PLAYER_RADIUS, ROLES, SPRINT_SPEED_OFF_BALL,
  SPRINT_SPEED_ON_BALL, STAMINA_COST_TACKLE, STAMINA_DRAIN_PRESS,
  STAMINA_DRAIN_SPRINT, STAMINA_RECOVER_SHAPE, STAMINA_RECOVER_WALK,
  TACKLE_COOLDOWN, TACKLE_LUNGE_TIME, TACKLE_STEAL_RADIUS, clamp, dist,
  mirrorX,
} from './config.js';

/** Build both 5-player squads from the locked formation anchors. */
export function createTeams() {
  const build = (team) =>
    ROLES.map((r, i) => {
      const ax = team === 'home' ? r.anchor[0] : mirrorX(r.anchor[0]);
      return {
        team, role: r.role, num: r.num,
        x: ax, y: r.anchor[1],
        vx: 0, vy: 0,
        stamina: 100,
        anchorX: ax, anchorY: r.anchor[1],
        faceX: team === 'home' ? 1 : -1, faceY: 0,
        moveX: 0, moveY: 0,
        sprinting: false, pressing: false,
        lungeT: 0, lungeX: 0, lungeY: 0,
        tackleCd: 0,
        runX: null, runY: null,
        fatigued: false,
        index: i,
      };
    });
  return { home: build('home'), away: build('away') };
}

/** Send every player back to its formation anchor (kickoff / halftime). */
export function placeTeamsAtAnchors(teams) {
  for (const side of [teams.home, teams.away]) {
    for (const p of side) {
      p.x = p.anchorX;
      p.y = p.anchorY;
      p.vx = 0;
      p.vy = 0;
      p.moveX = 0;
      p.moveY = 0;
      p.sprinting = false;
      p.pressing = false;
      p.lungeT = 0;
      p.tackleCd = 0;
      p.runX = null;
      p.runY = null;
      p.faceX = p.team === 'home' ? 1 : -1;
      p.faceY = 0;
    }
  }
}

/** The home player currently under the user's control. */
export function activePlayer(state) {
  return state.teams[state.activeKey][state.activeIndex];
}

/** Switch control to the home teammate closest to the ball. */
export function switchActivePlayer(state) {
  const ball = state.ball;
  if (ball.owner === activePlayer(state)) return;
  let best = null;
  let bestD = Infinity;
  for (const p of state.teams.home) {
    if (p === activePlayer(state)) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    state.activeIndex = best.index;
    state.activeKey = 'home';
  }
}

/** Give the ball to a player (and auto-switch control when it is a home player). */
export function gainPossession(state, player) {
  const ball = state.ball;
  ball.owner = player;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.noPickup = null;
  if (player.team === 'home') {
    state.activeKey = 'home';
    state.activeIndex = player.index;
  }
}

/** Drain stamina, never below zero; returns the new value. */
export function drainStamina(player, amount) {
  player.stamina = clamp(player.stamina - amount, 0, 100);
  player.fatigued = player.stamina < FATIGUE_BELOW;
  return player.stamina;
}

/** Standing tackle / interception lunge: a short burst that steals within 28 px. */
export function attemptTackle(state) {
  const me = activePlayer(state);
  if (me.tackleCd > 0 || me.lungeT > 0) return;
  const ball = state.ball;
  const aim = state.demoAim || { x: ball.x, y: ball.y };
  const dx = aim.x - me.x;
  const dy = aim.y - me.y;
  const len = Math.hypot(dx, dy) || 1;
  me.lungeX = dx / len;
  me.lungeY = dy / len;
  me.lungeT = TACKLE_LUNGE_TIME;
  me.tackleCd = TACKLE_COOLDOWN;
  drainStamina(me, STAMINA_COST_TACKLE);
  const owner = ball.owner;
  if (owner && owner.team !== me.team && dist(me.x, me.y, owner.x, owner.y) <= TACKLE_STEAL_RADIUS + 6) {
    gainPossession(state, me);
    state.stats.pressSteals[me.team]++;
  } else if (!owner && dist(me.x, me.y, ball.x, ball.y) <= TACKLE_STEAL_RADIUS + 6) {
    gainPossession(state, me);
  }
  if (state.audio) state.audio.playPass();
}

/** Move every player one fixed step: integrate, clamp, drain and recover stamina. */
export function stepPlayers(state, dt, input) {
  const ball = state.ball;
  const active = activePlayer(state);
  for (const side of [state.teams.home, state.teams.away]) {
    for (const p of side) {
      if (p.tackleCd > 0) p.tackleCd -= dt;
      const isActive = p === active;
      let speed = 0;
      if (isActive && input) {
        p.moveX = input.moveX;
        p.moveY = input.moveY;
        const hasBall = ball.owner === p;
        const base = hasBall ? DRIBBLE_SPEED : OFF_BALL_SPEED;
        const sprintCap = hasBall ? SPRINT_SPEED_ON_BALL : SPRINT_SPEED_OFF_BALL;
        p.sprinting = input.sprint && !p.fatigued && (input.moveX !== 0 || input.moveY !== 0);
        speed = p.sprinting ? sprintCap : base;
        if (p.sprinting) drainStamina(p, STAMINA_DRAIN_SPRINT * dt);
      } else if (p.role === 'GK') {
        // Goalkeeper speed is set by ai.js stepGoalkeeper (reaction speed).
        speed = p.moveSpeed || 0;
      } else {
        // Outfield AI targets (move dir + speed) are set by ai.js stepTeamAI.
        speed = p.moveSpeed || OFF_BALL_SPEED;
        if (p.sprinting) speed *= 0.92;
      }
      if (p.fatigued) speed *= FATIGUE_SPEED_FACTOR;
      if (p.pressing) drainStamina(p, STAMINA_DRAIN_PRESS * dt);
      // Recovery: holding formation recovers fastest, walking recovers slower.
      if (!p.sprinting && !p.pressing) {
        const home = dist(p.x, p.y, p.anchorX, p.anchorY) < 70;
        p.stamina = clamp(p.stamina + (home ? STAMINA_RECOVER_SHAPE : STAMINA_RECOVER_WALK) * dt, 0, 100);
        p.fatigued = p.stamina < FATIGUE_BELOW;
      }
      let vx = p.moveX * speed;
      let vy = p.moveY * speed;
      if (p.lungeT > 0) {
        p.lungeT -= dt;
        vx = p.lungeX * 520;
        vy = p.lungeY * 520;
      }
      p.vx = vx;
      p.vy = vy;
      p.x += vx * dt;
      p.y += vy * dt;
      if (p.role === 'GK') {
        const gx0 = p.team === 'home' ? 96 : 1090;
        const gx1 = p.team === 'home' ? 190 : 1184;
        p.x = clamp(p.x, gx0, gx1);
        p.y = clamp(p.y, GK_Y_MIN, GK_Y_MAX);
      } else {
        p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
        p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
      }
      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        p.faceX = vx / len;
        p.faceY = vy / len;
      }
      // Loose-ball pickup: slow ball, close player, not the player who just kicked it.
      if (!ball.owner && ball.noPickup !== p && ball.z < 30) {
        const bs = Math.hypot(ball.vx, ball.vy);
        if (bs < 380 && dist(p.x, p.y, ball.x, ball.y) <= PLAYER_RADIUS + 6) {
          gainPossession(state, p);
        }
      }
    }
  }
}
