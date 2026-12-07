// TARKAM SENJA: Kampung Cup — kampung bamboo stands, animated spectators,
// umbul-umbul flags, touchline sponsor boards and goal confetti. Around 96
// procedural fans sit in the north (3 tiers) and south (2 tiers) stands in
// team colours; on a goal they jump in a cascading stadium wave.

import {
  CONFETTI_COUNT, CROWD_NORTH, CROWD_SOUTH, PALETTE,
} from './config.js';

const SPONSORS_NORTH = ['WARUNG KOPI SENJA', 'BENGKEL JAYA', 'PIALA BERINGIN', 'ES KELAPA MUDA'];
const SPONSORS_SOUTH = ['LAPANGAN BERINGIN', 'TARKAM SENJA', 'KAMPUNG CUP', 'GARUDA vs LAUT'];

/** Build the crowd from the seeded RNG: fixed seats, colours and phases. */
export function createCrowd(rng) {
  const fans = [];
  const shirt = (x) => {
    const r = rng();
    if (x < 640) return r < 0.55 ? PALETTE.crimson : r < 0.8 ? PALETTE.cream : '#8D6E63';
    return r < 0.55 ? PALETTE.teal : r < 0.8 ? PALETTE.gold : '#E8D8B0';
  };
  for (let i = 0; i < CROWD_NORTH; i++) {
    const row = i % 3;
    const col = Math.floor(i / 3);
    const x = 70 + col * 36 + rng() * 10;
    const y = 76 + row * 20;
    fans.push({ x, y, row, col, color: shirt(x), phase: rng() * Math.PI * 2, stand: 'north' });
  }
  for (let i = 0; i < CROWD_SOUTH; i++) {
    const row = i % 2;
    const col = Math.floor(i / 2);
    const x = 80 + col * 52 + rng() * 12;
    const y = 668 + row * 22;
    fans.push({ x, y, row, col, color: shirt(x), phase: rng() * Math.PI * 2, stand: 'south' });
  }
  return { fans, phase: 0, excitement: 0 };
}

/** Crowd phase advances; excitement decays back toward a gentle base. */
export function stepCrowd(state, dt) {
  const crowd = state.crowd;
  crowd.phase += dt * 2.2;
  const target = state.phase === 'GOAL_CELEBRATION' ? 1 : 0.18;
  crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.6);
  state.excitement = crowd.excitement;
  // Confetti falls and fades.
  for (const c of state.confetti) {
    c.y += c.vy * dt;
    c.x += c.vx * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);
  // Net ripple decays.
  state.netRipple.left = Math.max(0, state.netRipple.left - dt * 1.4);
  state.netRipple.right = Math.max(0, state.netRipple.right - dt * 1.4);
}

/** A goal erupts the stands: full excitement plus 48 seeded confetti pieces. */
export function triggerCrowdCelebration(state) {
  const rng = state.rng;
  const fromRight = state.goalScorer === 'home';
  const gx = fromRight ? 1188 : 92;
  const colors = [PALETTE.gold, PALETTE.crimson, PALETTE.teal, PALETTE.cream];
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    state.confetti.push({
      x: gx + (rng() - 0.5) * 120,
      y: 300 + rng() * 160,
      vx: (rng() - 0.5) * 160,
      vy: 40 + rng() * 120,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 9,
      w: 5 + rng() * 5,
      h: 3 + rng() * 4,
      color: colors[i % colors.length],
      life: 2 + rng() * 0.8,
    });
  }
  state.crowd.excitement = 1;
}

/** North stands: roof, tiers, fans, flags, boards and floodlight towers. */
export function drawNorthStands(ctx, state) {
  const crowd = state.crowd;
  // Evening sky band and bamboo/tarpaulin roof overhang.
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 64, 1280, 74);
  ctx.fillStyle = PALETTE.slate;
  ctx.fillRect(0, 64, 1280, 12);
  ctx.fillStyle = PALETTE.bamboo;
  for (let x = 40; x < 1280; x += 160) ctx.fillRect(x, 64, 8, 12);
  // Tier benches.
  ctx.fillStyle = '#3A2E22';
  ctx.fillRect(30, 88, 1220, 8);
  ctx.fillRect(30, 108, 1220, 8);
  // Fans, jumping in a wave when excitement is high.
  for (const f of crowd.fans) {
    if (f.stand !== 'north') continue;
    drawFan(ctx, f, crowd);
  }
  drawUmbulFlags(ctx, state, 76);
  drawFloodlightTower(ctx, 58, 74);
  drawFloodlightTower(ctx, 1222, 74);
  // Touchline sponsor boards.
  drawBoards(ctx, SPONSORS_NORTH, 122);
}

/** South stands: two tiers, fans, boards and the control hint strip. */
export function drawSouthStands(ctx, state) {
  const crowd = state.crowd;
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 646, 1280, 74);
  ctx.fillStyle = '#3A2E22';
  ctx.fillRect(40, 660, 1200, 8);
  ctx.fillRect(40, 682, 1200, 8);
  for (const f of crowd.fans) {
    if (f.stand !== 'south') continue;
    drawFan(ctx, f, crowd);
  }
  drawUmbulFlags(ctx, state, 652);
  drawBoards(ctx, SPONSORS_SOUTH, 646);
  // Control hints, bottom centre, translucent.
  ctx.fillStyle = 'rgba(19,26,34,0.72)';
  const w = 640;
  ctx.fillRect(640 - w / 2, 700, w, 18);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD Move · Shift Sprint · LMB Pass · RMB Rising Shot · E Press · Q Switch', 640, 709);
}

/** One spectator: body, head, raised arms and scarf when the crowd erupts. */
export function drawFan(ctx, f, crowd) {
  const jump = Math.abs(Math.sin(crowd.phase + f.col * 0.4)) * 12 * crowd.excitement;
  const y = f.y - jump;
  const sway = Math.sin(crowd.phase * 0.7 + f.phase) * 1.5;
  ctx.fillStyle = f.color;
  ctx.fillRect(f.x - 5 + sway, y - 6, 10, 12);
  ctx.fillStyle = '#E8B98A';
  ctx.beginPath();
  ctx.arc(f.x + sway, y - 9, 4, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap.
  ctx.fillStyle = '#2B1418';
  ctx.beginPath();
  ctx.arc(f.x + sway, y - 10, 4, Math.PI, 0);
  ctx.fill();
  if (crowd.excitement > 0.45) {
    // Raised arms and a waving scarf.
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x - 5 + sway, y - 4);
    ctx.lineTo(f.x - 9 + sway, y - 14);
    ctx.moveTo(f.x + 5 + sway, y - 4);
    ctx.lineTo(f.x + 9 + sway, y - 14);
    ctx.stroke();
    ctx.fillStyle = f.color === PALETTE.crimson ? PALETTE.cream : PALETTE.gold;
    ctx.fillRect(f.x + 7 + sway, y - 18, 8, 3);
  }
}

/** Waving umbul-umbul pennants along a stand line. */
export function drawUmbulFlags(ctx, state, y) {
  const frame = state.frame;
  const colors = [PALETTE.crimson, PALETTE.cream, PALETTE.teal, PALETTE.gold];
  for (let i = 0; i < 10; i++) {
    const x = 90 + i * 122;
    const wave = Math.sin(frame * 0.08 + i * 1.4) * (3 + state.excitement * 5);
    ctx.strokeStyle = PALETTE.bamboo;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 22);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x + 14, y - 17 + wave);
    ctx.lineTo(x, y - 12);
    ctx.closePath();
    ctx.fill();
  }
}

/** A corner floodlight tower with a warm glowing head. */
export function drawFloodlightTower(ctx, x, y) {
  ctx.fillStyle = PALETTE.bamboo;
  ctx.fillRect(x - 3, y, 6, 26);
  ctx.fillStyle = PALETTE.slate;
  ctx.fillRect(x - 12, y - 8, 24, 10);
  const g = ctx.createRadialGradient(x, y - 3, 2, x, y - 3, 34);
  g.addColorStop(0, 'rgba(242,183,5,0.85)');
  g.addColorStop(1, 'rgba(242,183,5,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - 3, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 7, y - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Touchline sponsor boards with original kampung sponsors. */
export function drawBoards(ctx, sponsors, y) {
  const bw = 300;
  const gap = 20;
  for (let i = 0; i < sponsors.length; i++) {
    const x = 20 + i * (bw + gap);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.cream : '#FFFFFF';
    ctx.fillRect(x, y, bw, 16);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.crimson : PALETTE.teal;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sponsors[i], x + bw / 2, y + 8);
  }
}

/** Falling confetti rectangles from a goal celebration. */
export function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
