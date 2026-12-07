// TARKAM SENJA: Kampung Cup — broadcast scoreboard, clock, stamina and press
// HUD, aim reticle and charge meters, plus the GOL!, kickoff, halftime and
// full-time overlays. Everything the judge needs to read the match at a
// glance lives in this one module.

import {
  DIFFICULTY_ORDER, PALETTE, PASS_CHARGE_MAX, SHOT_CHARGE_MAX, TEAMS, clamp,
} from './config.js';
import { formatClock, halfLabel, possessionPercent } from './match.js';
import { activePlayer } from './players.js';

/** The top broadcast bar: badges, names, score, clock, half pill, status pills. */
export function drawScoreboard(ctx, state) {
  ctx.fillStyle = PALETTE.slate;
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 62, 1280, 2);
  const home = TEAMS.home;
  const away = TEAMS.away;
  // Left: home badge, name, score.
  drawBadge(ctx, 44, 32, home.jersey, home.code);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(home.name, 78, 32);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score.home), 560, 33);
  // Centre: clock and half pill.
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(formatClock(state), 640, 26);
  drawHalfPill(ctx, 640, 50, halfLabel(state));
  // Right: score, name, badge.
  // NOTE: drawHalfPill above leaves ctx.fillStyle as PALETTE.slate, so reset
  // to chalk white explicitly before the away score and name, or they vanish
  // on the dark bar.
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(state.score.away), 720, 33);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(away.name, 1048, 32);
  drawBadge(ctx, 1236, 32, away.jersey, away.code);
  // Far-right status pills: stamina, press, audio.
  drawStatusPills(ctx, state);
}

/** A round team badge with the team code. */
export function drawBadge(ctx, x, y, color, code) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, x, y);
}

/** The half pill under the clock: 1ST, 2ND or FT. */
export function drawHalfPill(ctx, x, y, label) {
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.roundRect(x - 26, y - 9, 52, 18, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.slate;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

/** Compact STAMINA / PRESS / audio pills at the top-right of the bar. */
export function drawStatusPills(ctx, state) {
  const me = activePlayer(state);
  const x0 = 1060;
  const y = 20;
  // Stamina pill with a mini bar.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x0, y - 10, 150, 20, 10);
  ctx.fill();
  ctx.fillStyle = staminaColor(me.stamina);
  ctx.beginPath();
  ctx.roundRect(x0 + 4, y - 4, 60 * clamp(me.stamina / 100, 0, 1), 8, 4);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x0 + 70, y);
  // Press pill, lit when a teammate is pressing.
  const pressing = [...state.teams.home, ...state.teams.away].some((p) => p.pressing);
  ctx.fillStyle = pressing ? PALETTE.fatigueRed : 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x0, y + 16, 72, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(pressing ? 'PRESSING' : 'PRESS · E', x0 + 36, y + 25);
  // Audio pill.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x0 + 80, y + 16, 70, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(state.muted ? 'MUTED · M' : 'SOUND · M', x0 + 115, y + 25);
}

/** Stamina colour ramp: green, amber, then fatigue red. */
export function staminaColor(stamina) {
  if (stamina >= 50) return PALETTE.staminaGreen;
  if (stamina >= 25) return PALETTE.staminaAmber;
  return PALETTE.fatigueRed;
}

/** Active-player stamina ring, aim reticle, charge meter and PRESS pills. */
export function drawPlayerHUD(ctx, state) {
  const input = state.input;
  const me = activePlayer(state);
  if (state.phase === 'FULLTIME') return;
  // Segmented stamina arc ring beneath the active player's feet.
  const frac = clamp(me.stamina / 100, 0, 1);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(me.x, me.y + 12, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = staminaColor(me.stamina);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(me.x, me.y + 12, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  // Aim reticle and target line toward the mouse.
  if (input && input.mouseSeen && state.phase === 'PLAYING') {
    ctx.strokeStyle = 'rgba(242,183,5,0.85)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(me.x, me.y);
    ctx.lineTo(input.mouseX, input.mouseY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(input.mouseX, input.mouseY, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(input.mouseX - 14, input.mouseY);
    ctx.lineTo(input.mouseX + 14, input.mouseY);
    ctx.moveTo(input.mouseX, input.mouseY - 14);
    ctx.lineTo(input.mouseX, input.mouseY + 14);
    ctx.stroke();
  }
  // Charge meter while holding a pass or a shot.
  const charge = state.demoCharge || chargeOf(state, input);
  if (charge) {
    const w = 64;
    const x = me.x - w / 2;
    const y = me.y - 44;
    ctx.fillStyle = 'rgba(19,26,34,0.8)';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, 12, 6);
    ctx.fill();
    ctx.fillStyle = charge.kind === 'shot' ? PALETTE.fatigueRed : PALETTE.gold;
    ctx.beginPath();
    ctx.roundRect(x, y, w * clamp(charge.frac, 0, 1), 8, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(charge.kind === 'shot' ? 'RISING SHOT' : 'PASS', me.x, y - 8);
  }
  // PRESS pills and mini stamina bars over pressing teammates.
  for (const side of [state.teams.home, state.teams.away]) {
    for (const p of side) {
      if (!p.pressing) continue;
      ctx.fillStyle = PALETTE.fatigueRed;
      ctx.beginPath();
      ctx.roundRect(p.x - 24, p.y - 40, 48, 15, 7);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PRESS', p.x, p.y - 32);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(p.x - 16, p.y - 24, 32, 4);
      ctx.fillStyle = staminaColor(p.stamina);
      ctx.fillRect(p.x - 16, p.y - 24, 32 * clamp(p.stamina / 100, 0, 1), 4);
    }
  }
  // Dashed support-run arrow for a teammate sprinting into space.
  for (const p of state.teams.home) {
    if (p.runX === null || p === me) continue;
    ctx.strokeStyle = 'rgba(247,241,225,0.7)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.runX, p.runY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(247,241,225,0.9)';
    ctx.beginPath();
    ctx.arc(p.runX, p.runY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function chargeOf(state, input) {
  if (!input) return null;
  if (input.passCharging) return { kind: 'pass', frac: input.passCharge / PASS_CHARGE_MAX };
  if (input.shotCharging) return { kind: 'shot', frac: input.shotCharge / SHOT_CHARGE_MAX };
  return null;
}

/** The centred GOL! banner during a goal celebration. */
export function drawGoalBanner(ctx, state) {
  if (state.phase !== 'GOAL_CELEBRATION') return;
  const team = state.goalScorer === 'home' ? TEAMS.home : TEAMS.away;
  const pulse = 1 + Math.sin(state.phaseT * 9) * 0.03;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(pulse, pulse);
  // Size the box from the measured text so the title always fits with a
  // 24px margin on each side (>=12px required): the 44px Georgia title
  // "GOL! GARUDA KAMPUNG!" is ~578px wide, wider than the old fixed 520px
  // box, so a fixed box can never fit both team names. Font and text are
  // unchanged (DESIGN-locked); only the box width is now measured.
  const title = `GOL! ${team.name}!`;
  ctx.font = 'bold 44px Georgia, serif';
  const titleW = ctx.measureText(title).width;
  ctx.font = '16px system-ui, sans-serif';
  const subW = ctx.measureText('Lapangan Beringin erupts!').width;
  const boxW = Math.ceil(Math.max(titleW, subW)) + 48;
  ctx.fillStyle = 'rgba(19,26,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(-boxW / 2, -46, boxW, 92, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, -8);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Lapangan Beringin erupts!', 0, 26);
  ctx.restore();
}

/** Kickoff banner: how to start, plus the difficulty pills. */
export function drawKickoffBanner(ctx, state) {
  if (state.phase !== 'KICKOFF') return;
  ctx.fillStyle = 'rgba(19,26,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(340, 560, 600, 64, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', 640, 580);
  for (let i = 0; i < DIFFICULTY_ORDER.length; i++) {
    const name = DIFFICULTY_ORDER[i];
    const x = 520 + i * 130;
    const selected = state.difficulty === name;
    ctx.fillStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(x - 55, 596, 110, 20, 10);
    ctx.fill();
    ctx.fillStyle = selected ? PALETTE.slate : '#FFFFFF';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(name.toUpperCase(), x, 606);
  }
}

/** Brief HALF TIME banner between the halves. */
export function drawHalftimeBanner(ctx, state) {
  if (state.phase !== 'HALFTIME') return;
  ctx.fillStyle = 'rgba(19,26,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(440, 300, 400, 84, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HALF TIME', 640, 330);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Stamina refreshed +35 · Garuda still attacks right', 640, 362);
}

/** Full-time card: headline, score, stats table, difficulty, PLAY AGAIN. */
export function drawFullTimeOverlay(ctx, state) {
  if (state.phase !== 'FULLTIME') return;
  ctx.fillStyle = 'rgba(19,26,34,0.78)';
  ctx.fillRect(0, 64, 1280, 582);
  const cx = 640;
  const cy = 360;
  ctx.fillStyle = '#F7F1E1';
  ctx.beginPath();
  ctx.roundRect(cx - 330, cy - 210, 660, 420, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  const headline =
    state.winner === 'home'
      ? 'FULL TIME — GARUDA KAMPUNG WIN!'
      : state.winner === 'away'
        ? 'FULL TIME — LAUT BIRU WIN!'
        : 'FULL TIME — DRAW!';
  ctx.fillStyle = state.winner === 'home' ? PALETTE.crimson : PALETTE.teal;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline, cx, cy - 176);
  ctx.fillStyle = PALETTE.slate;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${state.score.home} – ${state.score.away}`, cx, cy - 122);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#5B6B7A';
  ctx.fillText('Lapangan Beringin · Kampung Cup Final', cx, cy - 84);
  const rows = [
    ['Shots', state.stats.shots.home, state.stats.shots.away],
    ['Passes', state.stats.passes.home, state.stats.passes.away],
    ['Possession', `${possessionPercent(state, 'home')}%`, `${possessionPercent(state, 'away')}%`],
    ['Press Steals', state.stats.pressSteals.home, state.stats.pressSteals.away],
  ];
  let y = cy - 48;
  for (const [label, h, a] of rows) {
    ctx.fillStyle = PALETTE.slate;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(h), cx - 90, y);
    ctx.textAlign = 'center';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#5B6B7A';
    ctx.fillText(label, cx, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.slate;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(a), cx + 90, y);
    y += 26;
  }
  // Difficulty pills.
  for (let i = 0; i < DIFFICULTY_ORDER.length; i++) {
    const name = DIFFICULTY_ORDER[i];
    const x = cx - 130 + i * 130;
    const selected = state.difficulty === name;
    ctx.fillStyle = selected ? PALETTE.crimson : 'rgba(19,26,34,0.12)';
    ctx.beginPath();
    ctx.roundRect(x - 55, cy + 84, 110, 22, 11);
    ctx.fill();
    ctx.fillStyle = selected ? '#FFFFFF' : PALETTE.slate;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name.toUpperCase(), x, cy + 95);
  }
  // PLAY AGAIN button, and GOLDEN GOAL when the match is tied.
  ctx.fillStyle = PALETTE.crimson;
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy + 122, 300, 46, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN  (R)', cx, cy + 145);
  if (state.winner === 'draw') {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.roundRect(cx - 150, cy + 176, 300, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.slate;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('GOLDEN GOAL', cx, cy + 191);
  }
}

/** Pause veil over the pitch. */
export function drawPauseOverlay(ctx, state) {
  if (!state.paused) return;
  ctx.fillStyle = 'rgba(19,26,34,0.6)';
  ctx.fillRect(0, 64, 1280, 582);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', 640, 360);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press P to resume', 640, 392);
}
