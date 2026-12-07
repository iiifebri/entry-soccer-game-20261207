// TARKAM SENJA: Kampung Cup — match state machine, clock, halves, score,
// stats and restart logic. The match lasts 2 real minutes (two 60-second
// halves) shown as authentic soccer time 00:00 to 90:00 at 0.75 match-minutes
// per real second. The player always attacks right, in both halves.

import {
  CLOCK_RATE_MIN_PER_SEC, GOAL_CELEBRATION_SECONDS, HALFTIME_SECONDS,
  HALF_SECONDS, MATCH_SECONDS, PITCH_CX, PITCH_CY, STAMINA_HALFTIME_BOOST,
  clamp, createSeededRng,
} from './config.js';
import { createTeams, placeTeamsAtAnchors } from './players.js';
import { createBall } from './physics.js';
import { createCrowd } from './crowd.js';

/** A fresh match state, seeded so screenshots and replays are deterministic. */
export function createMatchState(seed) {
  const rng = (seed >>> 0) || 1;
  const state = {
    seed: rng,
    rng: createSeededRng(rng),
    phase: 'KICKOFF',
    phaseT: 0,
    clockSeconds: 0,
    half: 1,
    score: { home: 0, away: 0 },
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      possessionFrames: { home: 0, away: 0 },
      pressSteals: { home: 0, away: 0 },
    },
    teams: null,
    ball: null,
    activeKey: 'home',
    activeIndex: 4,
    difficulty: 'Kabupaten',
    aiTimer: 0,
    crowd: null,
    audio: null,
    excitement: 0,
    goalScorer: null,
    confetti: [],
    netRipple: { left: 0, right: 0 },
    restart: null,
    frame: 0,
    shot: null,
    paused: false,
    muted: false,
    winner: null,
    goldenGoal: false,
    demoCharge: null,
    demoAim: null,
  };
  return state;
}

/** Attach teams, ball and crowd to a state built by createMatchState. */
export function initMatchWorld(state) {
  state.teams = createTeams();
  state.ball = createBall();
  state.crowd = createCrowd(state.rng);
  placeTeamsAtAnchors(state.teams);
  state.ball.owner = state.teams.home[4];
  state.ball.x = PITCH_CX;
  state.ball.y = PITCH_CY;
}

/** Match minutes shown on the broadcast clock (0.75 per real second). */
export function matchMinutes(state) {
  return state.clockSeconds * CLOCK_RATE_MIN_PER_SEC;
}

/** Broadcast clock text, e.g. "34:12" for 34 minutes 12 seconds. */
export function formatClock(state) {
  const m = matchMinutes(state);
  const mm = Math.floor(m);
  const ss = Math.floor((m - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Half pill text: 1ST, 2ND or FT. */
export function halfLabel(state) {
  if (state.phase === 'FULLTIME') return 'FT';
  return state.half === 1 ? '1ST' : '2ND';
}

/** Possession share of one side in percent, from counted frames. */
export function possessionPercent(state, key) {
  const total = state.stats.possessionFrames.home + state.stats.possessionFrames.away;
  if (total === 0) return 50;
  return Math.round((state.stats.possessionFrames[key] / total) * 100);
}

/** Advance the clock and phase timers by one fixed step. */
export function stepMatch(state, dt) {
  if (state.phase === 'PLAYING') {
    state.clockSeconds += dt;
    if (state.ball.owner) {
      state.stats.possessionFrames[state.ball.owner.team]++;
    }
    if (state.half === 1 && state.clockSeconds >= HALF_SECONDS) {
      enterHalftime(state);
      return;
    }
    if (state.clockSeconds >= MATCH_SECONDS) {
      enterFulltime(state);
    }
  } else if (state.phase === 'GOAL_CELEBRATION') {
    state.phaseT += dt;
    if (state.phaseT >= GOAL_CELEBRATION_SECONDS) {
      // Golden goal: the next goal ends the match when the celebration ends.
      if (state.goldenGoal) enterFulltime(state);
      else resetKickoff(state, state.goalScorer === 'home' ? 'away' : 'home');
    }
  } else if (state.phase === 'HALFTIME') {
    state.phaseT += dt;
    if (state.phaseT >= HALFTIME_SECONDS) {
      startSecondHalf(state);
    }
  }
}

/** A goal for `team` ('home' or 'away'): score, banner, crowd, then celebration. */
export function triggerGoal(state, team) {
  state.score[team]++;
  state.goalScorer = team;
  state.phase = 'GOAL_CELEBRATION';
  state.phaseT = 0;
  state.excitement = 1;
  state.netRipple[team === 'home' ? 'right' : 'left'] = 1;
  state.ball.vx *= 0.22;
  state.ball.vy *= 0.22;
  state.ball.vz = 0;
  if (state.audio) state.audio.playGoalRoar();
}

/** Back to the centre spot for a kickoff; the team that conceded restarts. */
export function resetKickoff(state, kickingTeam) {
  placeTeamsAtAnchors(state.teams);
  const kicker = state.teams[kickingTeam][4];
  state.ball.owner = kicker;
  state.ball.x = PITCH_CX;
  state.ball.y = PITCH_CY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.activeKey = 'home';
  state.activeIndex = kickingTeam === 'home' ? 4 : 2;
  state.restart = null;
  state.demoCharge = null;
  state.phase = 'PLAYING';
  state.phaseT = 0;
  if (state.audio) state.audio.playWhistle('single');
}

/** Halftime: double whistle, +35 stamina for every player, brief banner. */
export function enterHalftime(state) {
  state.phase = 'HALFTIME';
  state.phaseT = 0;
  for (const side of [state.teams.home, state.teams.away]) {
    for (const p of side) p.stamina = clamp(p.stamina + STAMINA_HALFTIME_BOOST, 0, 100);
  }
  if (state.audio) state.audio.playWhistle('double');
}

/** Second half starts; the player still attacks right. */
export function startSecondHalf(state) {
  state.half = 2;
  resetKickoff(state, 'away');
}

/** Full time: triple whistle, winner decided, overlay takes over. */
export function enterFulltime(state) {
  state.clockSeconds = MATCH_SECONDS;
  state.phase = 'FULLTIME';
  state.phaseT = 0;
  state.winner =
    state.score.home > state.score.away ? 'home' : state.score.away > state.score.home ? 'away' : 'draw';
  if (state.audio) state.audio.playWhistle('triple');
}

/** Start a fresh match from the kickoff banner, keeping the difficulty. */
export function restartMatch(state) {
  state.score = { home: 0, away: 0 };
  state.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    possessionFrames: { home: 0, away: 0 },
    pressSteals: { home: 0, away: 0 },
  };
  state.clockSeconds = 0;
  state.half = 1;
  state.goalScorer = null;
  state.winner = null;
  state.goldenGoal = false;
  state.excitement = 0;
  state.confetti = [];
  state.netRipple = { left: 0, right: 0 };
  state.frame = 0;
  placeTeamsAtAnchors(state.teams);
  state.ball.owner = state.teams.home[4];
  state.ball.x = PITCH_CX;
  state.ball.y = PITCH_CY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.activeKey = 'home';
  state.activeIndex = 4;
  state.restart = null;
  state.demoCharge = null;
  state.phase = 'KICKOFF';
  state.phaseT = 0;
}
