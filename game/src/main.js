// TARKAM SENJA: Kampung Cup — entry boot, fixed-timestep loop and render
// pipeline orchestration. In normal play the loop steps the simulation at a
// fixed 1/60 s and renders every animation frame. In deterministic shot mode
// (?shot=<name>&seed=1) it stages the exact preset, renders one frame and
// freezes, so every capture shows the same moment.

import { FIXED_DT, DIFFICULTY_ORDER } from './config.js';
import {
  createMatchState, initMatchWorld, restartMatch, stepMatch, triggerGoal,
} from './match.js';
import { stepBallPhysics, stepRestart } from './physics.js';
import { stepPlayers } from './players.js';
import { stepTeamAI } from './ai.js';
import { bindControls, consumeActions, createInputState, updateInput } from './controls.js';
import { drawBallAndTrail, drawFloodlightGlow, drawGoalWithNet, drawPitch, drawPlayers } from './pitch.js';
import { drawConfetti, drawNorthStands, drawSouthStands, stepCrowd, triggerCrowdCelebration } from './crowd.js';
import {
  drawFullTimeOverlay, drawGoalBanner, drawHalftimeBanner, drawKickoffBanner,
  drawPauseOverlay, drawPlayerHUD, drawScoreboard,
} from './scoreboard.js';
import { createAudioEngine } from './audio.js';
import { applyDeterministicShot, parseShotParams } from './shots.js';

/** Boot the game on a 1280x720 canvas; returns the live match state. */
export function bootSoccerGame(canvas) {
  const ctx = canvas.getContext('2d');
  const params = parseShotParams();
  const state = createMatchState(params ? params.seed : 1);
  initMatchWorld(state);
  state.audio = createAudioEngine();
  state.input = createInputState();
  bindControls(canvas, state.input);
  bindUiClicks(canvas, state);
  const unlock = () => state.audio.ensure();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  if (params) {
    applyDeterministicShot(state, params.name);
    renderFrame(ctx, state);
    return state;
  }
  let lastT = 0;
  let acc = 0;
  const loop = (t) => {
    if (lastT === 0) lastT = t;
    let dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    if (acc > 0.05) acc = 0.05;
    while (acc >= FIXED_DT) {
      runFixedStep(state, FIXED_DT);
      acc -= FIXED_DT;
    }
    renderFrame(ctx, state);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return state;
}

/** One fixed simulation step: input, match, AI, players, ball, crowd. */
export function runFixedStep(state, dt) {
  state.frame++;
  updateInput(state.input, dt);
  const started = consumeActions(state, state.input);
  if (state.paused) return;
  if (state.phase === 'KICKOFF' && (started || state.input.anyActivity)) {
    state.phase = 'PLAYING';
    state.input.anyActivity = false;
    if (state.audio) state.audio.playWhistle('single');
  }
  if (state.phase === 'FULLTIME') {
    stepCrowd(state, dt);
    return;
  }
  if (state.phase === 'KICKOFF') {
    // The pitch stays alive behind the kickoff banner: crowd sways, flags wave.
    stepCrowd(state, dt);
    return;
  }
  stepMatch(state, dt);
  stepTeamAI(state, dt);
  stepPlayers(state, dt, state.input);
  stepBallPhysics(state, dt);
  stepRestart(state, dt);
  stepCrowd(state, dt);
  if (state.pendingGoal) {
    const team = state.pendingGoal;
    state.pendingGoal = null;
    triggerGoal(state, team);
    triggerCrowdCelebration(state);
  }
}

/** Draw one complete frame: stands, pitch, goals, players, ball, HUD, overlays. */
export function renderFrame(ctx, state) {
  ctx.fillStyle = '#121814';
  ctx.fillRect(0, 0, 1280, 720);
  drawNorthStands(ctx, state);
  drawPitch(ctx, state);
  drawGoalWithNet(ctx, 'left', state.netRipple.left, state.frame);
  drawGoalWithNet(ctx, 'right', state.netRipple.right, state.frame);
  drawFloodlightGlow(ctx, state.excitement);
  drawPlayers(ctx, state);
  drawBallAndTrail(ctx, state.ball, state.frame);
  drawSouthStands(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawPlayerHUD(ctx, state);
  drawGoalBanner(ctx, state);
  drawKickoffBanner(ctx, state);
  drawHalftimeBanner(ctx, state);
  drawFullTimeOverlay(ctx, state);
  drawPauseOverlay(ctx, state);
}

/**
 * Clickable UI: difficulty pills on the kickoff and full-time screens, the
 * PLAY AGAIN button and the GOLDEN GOAL button on the full-time card.
 */
export function bindUiClicks(canvas, state) {
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    if (state.phase === 'KICKOFF') {
      for (let i = 0; i < DIFFICULTY_ORDER.length; i++) {
        const px = 520 + i * 130;
        if (x >= px - 55 && x <= px + 55 && y >= 596 && y <= 616) {
          state.difficulty = DIFFICULTY_ORDER[i];
          state.input.anyActivity = false;
          return;
        }
      }
      return;
    }
    if (state.phase !== 'FULLTIME') return;
    // PLAY AGAIN: 490-790 x 482-528 in canvas pixels.
    if (x >= 490 && x <= 790 && y >= 482 && y <= 528) {
      restartMatch(state);
      state.input.anyActivity = false;
      return;
    }
    // GOLDEN GOAL: 490-790 x 536-566, only when the match is tied.
    if (state.winner === 'draw' && x >= 490 && x <= 790 && y >= 536 && y <= 566) {
      restartMatch(state);
      state.goldenGoal = true;
      state.input.anyActivity = false;
      return;
    }
    // Difficulty pills on the full-time card.
    for (let i = 0; i < DIFFICULTY_ORDER.length; i++) {
      const px = 640 - 130 + i * 130;
      if (x >= px - 55 && x <= px + 55 && y >= 444 && y <= 466) {
        state.difficulty = DIFFICULTY_ORDER[i];
        return;
      }
    }
  });
}

// Boot when the page loads.
const canvas = document.getElementById('pitch-canvas');
if (canvas) bootSoccerGame(canvas);
