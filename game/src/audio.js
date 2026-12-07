// TARKAM SENJA: Kampung Cup — pure WebAudio synthesizer. Zero audio files:
// referee whistle, pass thud, rising-shot boom, crossbar clank, crowd roar
// and a festive kendang/bedug drum pulse on goals. The context unlocks on
// the first pointer or key gesture (Chrome autoplay rules); M toggles mute.

import { createSeededRng } from './config.js';

/** A fresh audio engine; the context is created lazily on first gesture. */
export function createAudioEngine() {
  const engine = {
    ctx: null,
    master: null,
    noiseBuf: null,
    muted: false,
    ensure,
    playWhistle,
    playPass,
    playRisingShot,
    playPostClank,
    playGoalRoar,
    toggleMute,
  };
  return engine;
}

/** Create (or resume) the AudioContext; safe to call on every gesture. */
function ensure() {
  if (this.muted) return;
  try {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      // Two seconds of seeded noise for crowd and whoosh sounds.
      const rng = createSeededRng(7);
      const len = Math.floor(this.ctx.sampleRate * 2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = rng() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

/** A short envelope helper: gain ramps up fast, then decays to silence. */
function blip(ctx, dest, t0, dur, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(dest);
  return g;
}

/** Referee whistle: dual detuned oscillators with a 32 Hz FM trill. */
export function playWhistle(kind) {
  if (!this.ctx || this.muted) return;
  try {
    const ctx = this.ctx;
    const blasts = kind === 'triple' ? [0, 0.32, 0.64] : kind === 'double' ? [0, 0.4] : [0];
    const durs = kind === 'triple' ? [0.22, 0.22, 0.7] : kind === 'double' ? [0.32, 0.32] : [0.55];
    for (let i = 0; i < blasts.length; i++) {
      const t0 = ctx.currentTime + blasts[i];
      const dur = durs[i];
      for (const freq of [2780, 2835]) {
        const osc = ctx.createOscillator();
        osc.type = freq === 2780 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 32;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 22;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const g = blip(ctx, this.master, t0, dur, 0.16);
        osc.connect(g);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
        lfo.start(t0);
        lfo.stop(t0 + dur + 0.05);
      }
    }
  } catch {
    // Ignore audio failures.
  }
}

/** Pass kick: punchy low-pass thud, 140 to 55 Hz over 0.09s. */
export function playPass() {
  if (!this.ctx || this.muted) return;
  try {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t0);
    osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.09);
    const g = blip(ctx, this.master, t0, 0.1, 0.5);
    osc.connect(g);
    osc.start(t0);
    osc.stop(t0 + 0.12);
  } catch {
    // Ignore audio failures.
  }
}

/** Rising shot: deeper boom plus a whoosh sweep scaled by charge power. */
export function playRisingShot(power) {
  if (!this.ctx || this.muted) return;
  try {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t0);
    osc.frequency.exponentialRampToValueAtTime(45, t0 + 0.15);
    const g = blip(ctx, this.master, t0, 0.16, 0.6);
    osc.connect(g);
    osc.start(t0);
    osc.stop(t0 + 0.18);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(400, t0);
    bp.frequency.exponentialRampToValueAtTime(400 + 2000 * power, t0 + 0.18);
    const ng = blip(ctx, this.master, t0, 0.2, 0.22);
    src.connect(bp);
    bp.connect(ng);
    src.start(t0);
    src.stop(t0 + 0.22);
  } catch {
    // Ignore audio failures.
  }
}

/** Crossbar clank: inharmonic metallic FM ping, 520 + 790 Hz. */
export function playPostClank() {
  if (!this.ctx || this.muted) return;
  try {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = 520;
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = 790;
    const modGain = ctx.createGain();
    modGain.gain.value = 320;
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    const g = blip(ctx, this.master, t0, 0.28, 0.32);
    carrier.connect(g);
    carrier.start(t0);
    carrier.stop(t0 + 0.3);
    mod.start(t0);
    mod.stop(t0 + 0.3);
  } catch {
    // Ignore audio failures.
  }
}

/** Goal roar: sweeping crowd noise plus kendang/bedug drum pulses. */
export function playGoalRoar() {
  if (!this.ctx || this.muted) return;
  try {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(450, t0);
    bp.frequency.exponentialRampToValueAtTime(1400, t0 + 1.2);
    bp.frequency.exponentialRampToValueAtTime(700, t0 + 2.0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.0);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + 2.05);
    // Kendang/bedug: alternating 95 Hz and 165 Hz percussive taps.
    const pattern = [0, 0.22, 0.44, 0.66, 0.9, 1.12, 1.34, 1.6];
    for (let i = 0; i < pattern.length; i++) {
      const tt = t0 + pattern[i];
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 95 : 165, tt);
      osc.frequency.exponentialRampToValueAtTime(55, tt + 0.12);
      const dg = blip(ctx, this.master, tt, 0.14, 0.5);
      osc.connect(dg);
      osc.start(tt);
      osc.stop(tt + 0.16);
    }
  } catch {
    // Ignore audio failures.
  }
}

/** Mute or unmute the master gain. */
export function toggleMute() {
  this.muted = !this.muted;
  if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
  return this.muted;
}
