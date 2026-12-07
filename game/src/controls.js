// TARKAM SENJA: Kampung Cup — unified keyboard + mouse input, aim reticle and
// pass/shot charge meters. Left click (or Space) charges a ground/through-pass,
// right click (or X/J) charges a rising shot, E calls a run or presses as a
// team, Q/Tab switches the controlled player, P pauses, M mutes, R rematches.

import {
  FATIGUE_SPREAD_DEG, GOAL_MOUTH_BOTTOM, GOAL_MOUTH_TOP, PASS_CHARGE_MAX,
  SHOT_CHARGE_MAX, angleTo, clamp,
} from './config.js';
import { kickPass, kickRisingShot } from './physics.js';
import { activePlayer, attemptTackle, switchActivePlayer } from './players.js';
import { restartMatch } from './match.js';

/** Fresh input state: keys, mouse position in canvas pixels, charge, action queue. */
export function createInputState() {
  return {
    keys: {},
    mouseX: 820,
    mouseY: 300,
    mouseSeen: false,
    passCharging: false,
    passCharge: 0,
    shotCharging: false,
    shotCharge: 0,
    queue: [],
    moveX: 0,
    moveY: 0,
    sprint: false,
    anyActivity: false,
  };
}

/** Wire keyboard and mouse listeners onto the canvas. */
export function bindControls(canvas, input) {
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
    input.mouseSeen = true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    input.keys[e.code] = true;
    input.anyActivity = true;
    if (e.code === 'Space') input.queue.push({ type: 'pass', charge: 0.3, fromKey: true });
    if (e.code === 'KeyX' || e.code === 'KeyJ') input.queue.push({ type: 'shot', charge: 0.45, fromKey: true });
    if (e.code === 'KeyQ' || e.code === 'Tab') input.queue.push({ type: 'switch' });
    if (e.code === 'KeyP') input.queue.push({ type: 'pause' });
    if (e.code === 'KeyM') input.queue.push({ type: 'mute' });
    if (e.code === 'KeyR') input.queue.push({ type: 'rematch' });
  });
  window.addEventListener('keyup', (e) => {
    input.keys[e.code] = false;
  });
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    input.anyActivity = true;
    if (e.button === 0) {
      input.passCharging = true;
      input.passCharge = 0;
    } else if (e.button === 2) {
      input.shotCharging = true;
      input.shotCharge = 0;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && input.passCharging) {
      input.passCharging = false;
      input.queue.push({ type: 'pass', charge: input.passCharge });
    } else if (e.button === 2 && input.shotCharging) {
      input.shotCharging = false;
      input.queue.push({ type: 'shot', charge: input.shotCharge });
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Per-frame input update: movement vector, sprint, charge timers. */
export function updateInput(input, dt) {
  const k = input.keys;
  let mx = 0;
  let my = 0;
  if (k.KeyW || k.ArrowUp) my -= 1;
  if (k.KeyS || k.ArrowDown) my += 1;
  if (k.KeyA || k.ArrowLeft) mx -= 1;
  if (k.KeyD || k.ArrowRight) mx += 1;
  if (mx !== 0 || my !== 0) {
    input.anyActivity = true;
    const len = Math.hypot(mx, my);
    input.moveX = mx / len;
    input.moveY = my / len;
  } else {
    input.moveX = 0;
    input.moveY = 0;
  }
  input.sprint = !!(k.ShiftLeft || k.ShiftRight);
  if (input.passCharging) input.passCharge = Math.min(input.passCharge + dt, PASS_CHARGE_MAX);
  if (input.shotCharging) input.shotCharge = Math.min(input.shotCharge + dt, SHOT_CHARGE_MAX);
}

/** Aim angle from a player toward the mouse (or facing direction when idle). */
export function getAimVector(input, player) {
  if (!input.mouseSeen) return Math.atan2(player.faceY, player.faceX);
  return angleTo(player.x, player.y, input.mouseX, input.mouseY);
}

/** Aim angle at the opponent goal, guided by the mouse's height in the mouth. */
export function getShotVector(input, player) {
  const goalX = player.team === 'home' ? 1188 : 92;
  const mouthY = input.mouseSeen
    ? clamp(input.mouseY, GOAL_MOUTH_TOP + 12, GOAL_MOUTH_BOTTOM - 12)
    : 392;
  return angleTo(player.x, player.y, goalX, mouthY);
}

/** Turn queued actions into game actions; returns true when play should start. */
export function consumeActions(state, input) {
  let started = false;
  while (input.queue.length > 0) {
    const action = input.queue.shift();
    const me = activePlayer(state);
    const ball = state.ball;
    if (action.type === 'pass') {
      started = true;
      if (ball.owner === me) {
        let angle = action.fromKey
          ? Math.atan2(me.faceY, me.faceX)
          : getAimVector(input, me);
        angle += fatigueSpread(state, me);
        kickPass(state, me, angle, action.charge);
      } else {
        attemptTackle(state);
      }
    } else if (action.type === 'shot') {
      started = true;
      if (ball.owner === me) {
        let angle = getShotVector(input, me);
        angle += fatigueSpread(state, me);
        kickRisingShot(state, me, angle, action.charge, input.mouseY / 720);
      } else {
        // Off the ball, right click is an aggressive slide/block press.
        attemptTackle(state);
      }
    } else if (action.type === 'switch') {
      switchActivePlayer(state);
    } else if (action.type === 'pause') {
      if (state.phase === 'PLAYING' || state.paused) {
        state.paused = !state.paused;
      }
    } else if (action.type === 'mute') {
      state.muted = !state.muted;
      if (state.audio) state.audio.toggleMute();
    } else if (action.type === 'rematch') {
      if (state.phase === 'FULLTIME') restartMatch(state);
    }
  }
  return started;
}

/** Fatigued players spray passes and shots by up to 8 degrees (seeded). */
export function fatigueSpread(state, player) {
  if (!player.fatigued) return 0;
  const spread = (FATIGUE_SPREAD_DEG * Math.PI) / 180;
  return (state.rng() - 0.5) * 2 * spread;
}
