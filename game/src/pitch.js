// TARKAM SENJA: Kampung Cup — procedural pitch turf, chalk markings, 3D goals
// with ripple nets, floodlights, player figures and the 2.5D ball with its
// travel trail and height-separated ground shadow. All drawing is code-only:
// zero images, zero external fonts.

import {
  GOAL_DEPTH, GOAL_LINE_LEFT, GOAL_LINE_RIGHT, GOAL_MOUTH_BOTTOM,
  GOAL_MOUTH_TOP, PALETTE, PITCH, TEAMS, clamp,
} from './config.js';

/** Mown emerald stripes and every crisp white chalk marking. */
export function drawPitch(ctx, state) {
  const frame = state.frame;
  // Deep green surround, then 12 alternating mown stripes.
  ctx.fillStyle = '#245A2A';
  ctx.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.w + 28, PITCH.h + 28);
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.turfDark : PALETTE.turfLight;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  // Subtle golden-hour tint over the turf.
  const tint = ctx.createLinearGradient(0, PITCH.y, 0, PITCH.y + PITCH.h);
  tint.addColorStop(0, 'rgba(242,183,5,0.07)');
  tint.addColorStop(1, 'rgba(242,183,5,0.0)');
  ctx.fillStyle = tint;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  ctx.strokeStyle = PALETTE.chalk;
  ctx.fillStyle = PALETTE.chalk;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Centre line and circle.
  ctx.beginPath();
  ctx.moveTo(640, PITCH.y);
  ctx.lineTo(640, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 392, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 392, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and goal areas.
  ctx.strokeRect(92, 248, 156, 288);
  ctx.strokeRect(1032, 248, 156, 288);
  ctx.strokeRect(92, 304, 56, 176);
  ctx.strokeRect(1132, 304, 56, 176);
  // Penalty spots and arcs.
  ctx.beginPath();
  ctx.arc(204, 392, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1076, 392, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(204, 392, 56, -1.05, 1.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1076, 392, 56, Math.PI - 1.05, Math.PI + 1.05);
  ctx.stroke();
  // Corner arcs and waving corner flags.
  const corners = [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
    drawCornerFlag(ctx, cx, cy, frame);
  }
}

/** A small waving corner flag on a thin pole. */
export function drawCornerFlag(ctx, x, y, frame) {
  const wave = Math.sin(frame * 0.09 + x * 0.01) * 3;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 26);
  ctx.stroke();
  ctx.fillStyle = PALETTE.crimson;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 16, y - 21 + wave);
  ctx.lineTo(x, y - 16);
  ctx.closePath();
  ctx.fill();
}

/** One 3D goal: posts, crossbar, back-net box with a rippling mesh. */
export function drawGoalWithNet(ctx, side, ripple, frame) {
  const left = side === 'left';
  const mouthX = left ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
  const backX = left ? mouthX - GOAL_DEPTH : mouthX + GOAL_DEPTH;
  const top = GOAL_MOUTH_TOP;
  const bottom = GOAL_MOUTH_BOTTOM;
  // Net box: top, bottom and back edges, then the mesh.
  ctx.strokeStyle = 'rgba(248,250,252,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mouthX, top);
  ctx.lineTo(backX, top);
  ctx.lineTo(backX, bottom);
  ctx.lineTo(mouthX, bottom);
  ctx.stroke();
  // Mesh: verticals and horizontals, rippling when a goal just went in.
  const rip = ripple * 5;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const y = top + (bottom - top) * t;
    const wob = Math.sin(frame * 0.35 + i * 1.3) * rip * (1 - t * 0.4);
    ctx.beginPath();
    ctx.moveTo(mouthX, y);
    ctx.lineTo(backX + wob, y);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const x = mouthX + (backX - mouthX) * t;
    const wob = Math.sin(frame * 0.3 + i * 1.7) * rip * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, top + wob);
    ctx.lineTo(x, bottom + wob);
    ctx.stroke();
  }
  // Posts and crossbar: thick chalk-white frame on the mouth line.
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mouthX, top);
  ctx.lineTo(mouthX, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mouthX, top, 4, 0, Math.PI * 2);
  ctx.arc(mouthX, bottom, 4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.chalk;
  ctx.fill();
  ctx.lineCap = 'butt';
}

/** Warm golden floodlight bloom from the four corner towers. */
export function drawFloodlightGlow(ctx, excitement) {
  const alpha = 0.10 + excitement * 0.06;
  const spots = [[70, 150], [1210, 150], [70, 634], [1210, 634]];
  for (const [x, y] of spots) {
    const g = ctx.createRadialGradient(x, y, 10, x, y, 260);
    g.addColorStop(0, `rgba(242,183,5,${alpha})`);
    g.addColorStop(1, 'rgba(242,183,5,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 260, y - 260, 520, 520);
  }
}

/** Every player: top-down silhouette, jersey, sash/stripe, number and ring. */
export function drawPlayers(ctx, state) {
  for (const side of [state.teams.home, state.teams.away]) {
    for (const p of side) drawPlayer(ctx, state, p);
  }
}

export function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  const active = state.teams[state.activeKey][state.activeIndex] === p;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: jersey circle with sash (home) or stripe (away), shorts below.
  ctx.fillStyle = p.role === 'GK' ? team.keeper : team.jersey;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (p.role !== 'GK') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.clip();
    if (p.team === 'home') {
      ctx.strokeStyle = team.sash;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x - 12, p.y + 12);
      ctx.lineTo(p.x + 12, p.y - 12);
      ctx.stroke();
    } else {
      ctx.fillStyle = team.stripe;
      ctx.fillRect(p.x - 2.5, p.y - 13, 5, 26);
    }
    ctx.restore();
  }
  // Head and number.
  ctx.fillStyle = '#E8B98A';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 6);
  // Active-player marker: gold ring + small triangle above.
  if (active && state.phase !== 'FULLTIME') {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26);
    ctx.lineTo(p.x - 6, p.y - 18);
    ctx.lineTo(p.x + 6, p.y - 18);
    ctx.closePath();
    ctx.fill();
  }
  // Fatigued players show an amber-red ring.
  if (p.fatigued) {
    ctx.strokeStyle = p.stamina < 12 ? PALETTE.fatigueRed : PALETTE.staminaAmber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Ball trail, ground shadow and the ball itself, rising with its z height. */
export function drawBallAndTrail(ctx, ball, frame) {
  // Travel trail: fading white-gold dots.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const f = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${(f * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, 2 + f * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow shrinks and softens as the ball rises.
  const z = ball.z;
  const shadowR = Math.max(4, 9 - z * 0.03);
  ctx.fillStyle = `rgba(0,0,0,${clamp(0.38 - z * 0.0022, 0.08, 0.38).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball, lifted by z, growing slightly with height.
  const bx = ball.x;
  const by = ball.y - z;
  const r = 8.5 * (1 + z * 0.0045);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ball.z > 8 ? PALETTE.gold : '#1B2632';
  ctx.lineWidth = ball.z > 8 ? 2.5 : 1.5;
  ctx.stroke();
  // Rotating dark pentagon seams so spin reads at speed.
  const spin = frame * 0.12 + (ball.spin || 0) * 0.02;
  ctx.fillStyle = '#1B2632';
  for (let i = 0; i < 5; i++) {
    const a = spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, 2, 0, Math.PI * 2);
  ctx.fill();
}
