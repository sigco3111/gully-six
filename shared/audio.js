// Desi Arcade - every sound is synthesised live with Web Audio. No samples.
// The same instruments also run in an OfflineAudioContext, which is how the trailer soundtrack is made.
// Made by Parikshit Khanna.
import { CAP } from './engine.js';
import { clamp, rng } from './kit.js';

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export class Synth {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx; const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(out);
    this.master = G(0.9, lim); this.music = G(0.62, this.master); this.fx = G(0.95, this.master);
    this.rev = ctx.createConvolver(); this.rev.buffer = this.impulse(1.9, 2.6); const rg = G(0.55, this.master); this.rev.connect(rg); this.musRev = G(0.22, this.rev); this.music.connect(this.musRev); this.fxRev = G(0.2, this.rev); this.fx.connect(this.fxRev);
    this.nz = this.buffer(2, (R) => () => R() * 2 - 1); this.cache = new Map(); this.R = rng(3);
  }
  buffer(secs, mk) { const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, Math.ceil(sr * secs), sr), d = b.getChannelData(0), f = mk(rng(5), sr); for (let i = 0; i < d.length; i++) d[i] = f(i); return b; }
  impulse(secs, decay) { const sr = this.ctx.sampleRate, n = Math.ceil(sr * secs), b = this.ctx.createBuffer(2, n, sr), R = rng(9); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((R() * 2 - 1) - lp) * (0.75 - 0.55 * t); d[i] = lp * (1 - t) ** decay; } } return b; }
  gain(t, peak, a, d, to = this.fx, hold = 0) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); if (hold) g.gain.setValueAtTime(Math.max(peak, 0.0002), t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); g.connect(to); return g; }
  osc(type, f, t, dur, to, f1, glide = dur) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(f, 1), t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + glide); o.connect(to); o.start(t); o.stop(t + dur + 0.05); return o; }
  filt(type, f, q, to, t, f1, dur) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (f1) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); } b.connect(to); return b; }
  noise(t, dur, to, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = this.nz; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(t, this.R() * 1.5); s.stop(t + dur + 0.05); return s; }

  /* ------------------------------------------------ instruments (t, note, vel) */
  /** Karplus-Strong string. buzz adds the sitar's jawari shimmer, bright shortens it into a tumbi. */
  pluck(t, m, v = 0.5, { buzz = 0.5, bright = 0.5, dur = 1.6, bus = this.music, pan = 0 } = {}) {
    const key = `${m}_${buzz}_${bright}_${dur}`;
    if (!this.cache.has(key)) {
      const sr = this.ctx.sampleRate, f = mtof(m), N = sr / f, L = Math.floor(N), frac = N - L, R = rng(m * 13 + 1), line = new Float32Array(L + 2); let lp = 0; for (let i = 0; i < line.length; i++) { lp += ((R() * 2 - 1) - lp) * (0.3 + bright * 0.6); line[i] = lp; }
      const n = Math.ceil(sr * dur), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0), loss = Math.pow(0.001, 1 / (f * (0.7 + dur * 0.8))), damp = 0.5 - bright * 0.32; let p = 0, prev = 0, hp = 0, px = 0;
      for (let i = 0; i < n; i++) { const a = line[p], c = line[(p + 1) % line.length], s = a + (c - a) * frac; const y = (s * (1 - damp) + prev * damp) * loss; prev = s; line[p] = y; p = (p + 1) % line.length; let o = y; if (buzz) { const z = Math.tanh(y * 6) - y * 3; hp = 0.9 * (hp + z - px); px = z; o += hp * buzz * 0.55 * Math.min(1, i / 900); } d[i] = o * Math.min(1, (n - i) / 1200); }
      let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= mx || 1; this.cache.set(key, b);
    }
    const s = this.ctx.createBufferSource(); s.buffer = this.cache.get(key); const g = this.ctx.createGain(); g.gain.value = v * 0.55; s.connect(g); if (pan && this.ctx.createStereoPanner) { const q = this.ctx.createStereoPanner(); q.pan.value = pan; g.connect(q); q.connect(bus); } else g.connect(bus); s.start(t);
  }
  dhol(t, v = 0.8, hit = 'dha', bus = this.music) {
    if (hit === 'dha' || hit === 'ge') { const g = this.gain(t, v * 0.95, 0.002, 0.34, bus); this.osc('sine', 150, t, 0.36, g, 58, 0.12); const c = this.gain(t, v * 0.25, 0.001, 0.03, bus); this.noise(t, 0.03, this.filt('lowpass', 900, 0.7, c)); }
    if (hit === 'dha' || hit === 'na') { const g = this.gain(t, v * 0.42, 0.001, 0.075, bus); this.noise(t, 0.08, this.filt('bandpass', 2400, 1.1, g)); const h = this.gain(t, v * 0.22, 0.001, 0.09, bus); this.osc('triangle', 455, t, 0.1, h, 380); }
    if (hit === 'ti') { const g = this.gain(t, v * 0.2, 0.001, 0.045, bus); this.noise(t, 0.05, this.filt('bandpass', 3600, 1.4, g)); }
    if (hit === 'ghe') { const g = this.gain(t, v * 0.8, 0.004, 0.4, bus); this.osc('sine', 72, t, 0.42, g, 124, 0.22); }
  }
  kick(t, v = 0.9) { const g = this.gain(t, v, 0.002, 0.26, this.music); this.osc('sine', 165, t, 0.28, g, 44, 0.09); const c = this.gain(t, v * 0.3, 0.001, 0.015, this.music); this.noise(t, 0.02, this.filt('highpass', 1800, 0.5, c)); }
  clap(t, v = 0.5) { for (const o of [0, 0.011, 0.023]) { const g = this.gain(t + o, v * (o > 0.02 ? 0.8 : 0.45), 0.001, o > 0.02 ? 0.16 : 0.012, this.music); this.noise(t + o, 0.18, this.filt('bandpass', 1500, 0.9, g)); } }
  hat(t, v = 0.2, d = 0.04) { const g = this.gain(t, v, 0.001, d, this.music); this.noise(t, d, this.filt('highpass', 8200, 0.6, g)); }
  bass(t, m, dur = 0.2, v = 0.5, cut = 900) { const g = this.gain(t, v * 0.6, 0.006, dur * 0.6, this.music, dur * 0.5), f = this.filt('lowpass', cut, 5, g, t, 160, dur); this.osc('sawtooth', mtof(m), t, dur * 1.2, f); this.osc('square', mtof(m - 12) * 1.003, t, dur * 1.2, f); }
  reed(t, m, dur = 0.4, v = 0.3, bus = this.music) { const g = this.gain(t, v * 0.36, 0.035, 0.12, bus, Math.max(dur - 0.05, 0.02)), a = this.filt('bandpass', 1150, 0.8, g), b = this.filt('bandpass', 2600, 1.4, g), f = mtof(m); const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(0.3, dur)); l.connect(lg); l.start(t); l.stop(t + dur + 0.2); for (const d of [0.996, 1.004]) { const o = this.osc('sawtooth', f * d * 0.985, t, dur + 0.14, a, f * d, 0.045); o.connect(b); lg.connect(o.frequency); } }
  whistle(t, m, dur = 0.3, v = 0.25) { const g = this.gain(t, v * 0.4, 0.03, 0.09, this.music, Math.max(dur - 0.06, 0.02)), f = mtof(m); this.osc('sine', f * 0.97, t, dur + 0.1, g, f, 0.05); const n = this.gain(t, v * 0.05, 0.03, 0.08, this.music, dur * 0.6); this.noise(t, dur, this.filt('bandpass', f, 9, n)); }
  pad(t, notes, dur, v = 0.2) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.16, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.15); g.connect(this.music); const f = this.filt('lowpass', 1100, 0.6, g); for (const m of notes) for (const d of [0.996, 1.005]) this.osc('sawtooth', mtof(m) * d, t, dur * 1.15, f); }
  stab(t, notes, v = 0.25) { const g = this.gain(t, v * 0.3, 0.004, 0.17, this.music), f = this.filt('lowpass', 3800, 2, g, t, 700, 0.16); for (const m of notes) this.osc('sawtooth', mtof(m), t, 0.2, f); }
  voices(t, { n = 9, f = 320, up = 1.25, dur = 0.7, v = 0.4, vowel = [820, 1500] } = {}) { for (let i = 0; i < n; i++) { const o = this.R() * 0.12, p = f * (0.7 + this.R() * 0.95), g = this.gain(t + o, (v / Math.sqrt(n)) * 0.55, 0.06, 0.3, this.fx, dur * (0.5 + this.R() * 0.5)), a = this.filt('bandpass', vowel[0] * (0.92 + this.R() * 0.16), 3, g), b = this.filt('bandpass', vowel[1] * (0.92 + this.R() * 0.16), 4, g); const s = this.osc('sawtooth', p, t + o, dur + 0.5, a, p * up, dur * 0.5); s.connect(b); } }
}

/* ------------------------------------------------------------ sound effects */
export const SFX = {
  click: (s, t) => { s.osc('triangle', 660, t, 0.07, s.gain(t, 0.25, 0.002, 0.06), 990, 0.05); },
  start: (s, t) => { [62, 66, 69, 74].forEach((m, i) => s.pluck(t + i * 0.07, m, 0.9, { bus: s.fx, dur: 1.1 })); s.dhol(t, 0.9, 'dha', s.fx); s.dhol(t + 0.28, 1, 'dha', s.fx); },
  tick: (s, t, o = {}) => { s.osc('square', o.f || 880, t, 0.06, s.gain(t, 0.12, 0.002, 0.05)); },
  whoosh: (s, t, o = {}) => { const v = o.v ?? 0.5, d = o.d ?? 0.4, g = s.gain(t, v * 0.7, d * 0.3, d * 0.7); s.noise(t, d, s.filt('bandpass', 420, 1.1, g, t, 2400, d * 0.6)); },
  cut: (s, t, o = {}) => { const g = s.gain(t, 0.6, 0.001, 0.07); s.noise(t, 0.08, s.filt('highpass', 4200, 0.8, g)); s.osc('triangle', 1900, t, 0.3, s.gain(t, 0.22, 0.001, 0.28), 2600, 0.03); s.osc('sawtooth', 240, t + 0.02, 0.4, s.filt('lowpass', 1500, 6, s.gain(t + 0.02, 0.32, 0.002, 0.36)), 70, 0.36); const k = clamp((o.combo || 1) - 1, 0, 9), sc = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95]; s.pluck(t + 0.04, sc[k], 0.9, { bus: s.fx, dur: 1.2, buzz: 0.3 }); s.pluck(t + 0.1, sc[Math.min(k + 2, 9)], 0.7, { bus: s.fx, dur: 1.2, buzz: 0.3 }); },
  cheer: (s, t, o = {}) => { const v = o.v ?? 0.6, d = o.d ?? 1.1; s.voices(t, { n: 10, f: 330, up: 1.3, dur: d * 0.6, v: v * 0.9 }); const g = s.gain(t, v * 0.24, 0.12, d * 0.8, s.fx, d * 0.3); s.noise(t, d * 1.3, s.filt('bandpass', 1500, 0.7, g)); },
  aww: (s, t) => { s.voices(t, { n: 8, f: 300, up: 0.62, dur: 0.8, v: 0.55, vowel: [560, 900] }); },
  dholroll: (s, t, o = {}) => { const n = o.n || 8; for (let i = 0; i < n; i++) s.dhol(t + i * 0.058, 0.35 + (i / n) * 0.5, i % 2 ? 'na' : 'dha', s.fx); s.dhol(t + n * 0.058, 1, 'dha', s.fx); },
  hurt: (s, t) => { s.osc('sawtooth', 170, t, 0.4, s.filt('lowpass', 900, 3, s.gain(t, 0.55, 0.003, 0.36)), 48, 0.34); s.noise(t, 0.2, s.filt('bandpass', 700, 0.8, s.gain(t, 0.5, 0.002, 0.18))); s.osc('square', 311, t, 0.22, s.gain(t, 0.1, 0.002, 0.2), 294); },
  warn: (s, t) => { for (const o of [0, 0.12]) s.osc('square', 940, t + o, 0.07, s.filt('lowpass', 2600, 1, s.gain(t + o, 0.13, 0.002, 0.07))); },
  loot: (s, t) => { [81, 86, 90].forEach((m, i) => s.pluck(t + i * 0.06, m, 0.7, { bus: s.fx, dur: 0.9, buzz: 0.1 })); },
  boom: (s, t, o = {}) => { const v = o.v ?? 0.5; s.osc('sine', 110, t, 0.6, s.gain(t, v, 0.003, 0.55), 34, 0.4); s.noise(t, 0.5, s.filt('lowpass', 1400, 0.6, s.gain(t, v * 0.7, 0.003, 0.45), t, 180, 0.4)); for (let i = 0; i < 9; i++) { const q = t + 0.18 + s.R() * 0.6; s.noise(q, 0.02, s.filt('highpass', 3500, 0.7, s.gain(q, v * 0.16 * s.R(), 0.001, 0.025))); } },
  snap: (s, t) => { s.noise(t, 0.05, s.filt('highpass', 2500, 0.7, s.gain(t, 0.8, 0.001, 0.05))); s.osc('sawtooth', 520, t, 0.7, s.filt('lowpass', 1800, 4, s.gain(t, 0.4, 0.002, 0.65)), 40, 0.6); },
  // Tuk Tuk Turbo
  horn: (s, t) => { for (const [o, d] of [[0, 0.11], [0.16, 0.26]]) for (const f of [392, 494]) { const g = s.gain(t + o, 0.17, 0.006, 0.05, s.fx, d); s.osc('square', f * 0.97, t + o, d + 0.06, s.filt('bandpass', 1250, 0.9, g), f, 0.03); } },
  horn2: (s, t) => { for (const f of [294, 370]) { const g = s.gain(t, 0.12, 0.01, 0.08, s.fx, 0.4); s.osc('sawtooth', f, t, 0.5, s.filt('bandpass', 900, 0.8, g)); } },
  pickup: (s, t, o = {}) => { const m = 72 + Math.min(o.n || 0, 14); s.osc('sine', 260, t, 0.18, s.gain(t, 0.4, 0.004, 0.16), 720, 0.12); s.pluck(t + 0.05, m, 0.9, { bus: s.fx, dur: 0.8, bright: 0.8, buzz: 0.2 }); s.pluck(t + 0.12, m + 7, 0.7, { bus: s.fx, dur: 0.8, bright: 0.8, buzz: 0.2 }); s.voices(t + 0.03, { n: 2, f: 340 + s.R() * 200, up: 1.4, dur: 0.14, v: 0.3 }); },
  gate: (s, t) => { for (const [o, m] of [[0, 88], [0.07, 93], [0.14, 100]]) s.osc('triangle', mtof(m), t + o, 0.5, s.gain(t + o, 0.2, 0.002, 0.45)); for (let i = 0; i < 7; i++) { const q = t + 0.12 + i * 0.045; s.osc('sine', 3000 + s.R() * 2600, q, 0.07, s.gain(q, 0.08, 0.001, 0.07)); } SFX.dholroll(s, t, { n: 5 }); },
  near: (s, t, o = {}) => { SFX.whoosh(s, t, { v: 0.6, d: 0.28 }); s.osc('triangle', 620 + (o.n || 1) * 70, t, 0.1, s.gain(t, 0.17, 0.002, 0.09), 1100 + (o.n || 1) * 90, 0.07); },
  crash: (s, t) => { s.noise(t, 0.6, s.filt('lowpass', 3800, 0.7, s.gain(t, 1, 0.002, 0.5), t, 260, 0.4)); s.osc('sine', 130, t, 0.4, s.gain(t, 0.9, 0.002, 0.36), 38, 0.2); for (let i = 0; i < 8; i++) { const q = t + s.R() * 0.3; s.osc('square', 500 + s.R() * 2300, q, 0.16, s.gain(q, 0.07, 0.001, 0.14)); } SFX.aww(s, t + 0.1); },
  boost: (s, t) => { s.osc('sawtooth', 110, t, 0.9, s.filt('lowpass', 500, 7, s.gain(t, 0.34, 0.04, 0.5, s.fx, 0.35), t, 3600, 0.6), 420, 0.7); SFX.whoosh(s, t, { v: 1, d: 0.8 }); },
  splash: (s, t, o = {}) => { s.noise(t, 0.4, s.filt('bandpass', 1700, 0.6, s.gain(t, (o.v ?? 0.5) * 0.8, 0.012, 0.32), t, 600, 0.3)); },
  thunder: (s, t, o = {}) => { const v = o.v ?? 0.5; s.noise(t, 2.6, s.filt('lowpass', 420, 0.7, s.gain(t, v, 0.03, 2.2), t, 60, 2)); s.noise(t, 0.2, s.filt('bandpass', 1400, 0.6, s.gain(t, v * 0.5, 0.002, 0.16))); },
  // Gully Six
  bat: (s, t, o = {}) => { const v = o.v ?? 0.8; s.noise(t, 0.05, s.filt('bandpass', 1350, 1.4, s.gain(t, v * 1.1, 0.001, 0.05))); s.osc('triangle', 330, t, 0.12, s.gain(t, v * 0.75, 0.001, 0.1), 150, 0.05); s.osc('square', 1180, t, 0.03, s.gain(t, v * 0.16, 0.001, 0.03)); },
  perfect: (s, t) => { SFX.bat(s, t, { v: 1.2 }); s.osc('sine', 90, t, 0.4, s.gain(t, 0.85, 0.002, 0.34), 40, 0.2); [79, 83, 86, 91].forEach((m, i) => s.osc('triangle', mtof(m), t + 0.05 + i * 0.045, 0.6, s.gain(t + 0.05 + i * 0.045, 0.13, 0.002, 0.5))); },
  glass: (s, t) => { s.noise(t, 0.35, s.filt('highpass', 3000, 0.7, s.gain(t, 0.85, 0.001, 0.28))); for (let i = 0; i < 16; i++) { const q = t + s.R() * s.R() * 0.7; s.osc('sine', 2200 + s.R() * 5200, q, 0.22, s.gain(q, 0.1 * (1 - (q - t)), 0.001, 0.12 + s.R() * 0.14)); } },
  pot: (s, t) => { s.noise(t, 0.12, s.filt('bandpass', 900, 1.4, s.gain(t, 0.9, 0.001, 0.1))); for (let i = 0; i < 7; i++) { const q = t + s.R() * 0.22; s.osc('triangle', 500 + s.R() * 1300, q, 0.08, s.gain(q, 0.2, 0.001, 0.07)); } },
  metal: (s, t) => { for (const f of [523, 811, 1319, 1987]) s.osc('triangle', f, t, 0.8, s.gain(t, 0.17, 0.001, 0.6)); s.noise(t, 0.04, s.filt('bandpass', 2600, 1, s.gain(t, 0.5, 0.001, 0.04))); },
  bounce: (s, t, o = {}) => { s.osc('sine', 260, t, 0.09, s.gain(t, (o.v ?? 0.4) * 0.9, 0.001, 0.08), 110, 0.05); s.noise(t, 0.03, s.filt('lowpass', 1600, 0.7, s.gain(t, (o.v ?? 0.4) * 0.4, 0.001, 0.03))); },
  stumps: (s, t) => { for (let i = 0; i < 6; i++) { const q = t + i * 0.035 + s.R() * 0.03; s.osc('triangle', 520 + s.R() * 700, q, 0.09, s.gain(q, 0.4, 0.001, 0.08)); s.noise(q, 0.02, s.filt('bandpass', 2000, 1.5, s.gain(q, 0.4, 0.001, 0.02))); } },
  runup: (s, t) => { s.noise(t, 0.04, s.filt('lowpass', 700, 0.7, s.gain(t, 0.16, 0.002, 0.04))); },
};

/* -------------------------------------------------------------------- songs */
/** Each song is bar-based: bar(synth, t, barIndex, beatLength, intensity 0-3). All melodies are original. */
export const SONGS = {
  // Bhupali (D pentatonic) over a keherwa groove: open sky, golden light
  patang: { bpm: 104, beats: 4, bar(s, t, i, b, k) {
    const e = b / 2, M = [[62, 0, 66, 69, 71, 69, 66, 64], [62, 64, 66, 0, 69, 0, 66, 64], [59, 0, 62, 64, 66, 69, 71, 74], [71, 69, 66, 64, 62, 0, 0, 0], [69, 71, 74, 0, 76, 74, 71, 69], [71, 0, 69, 66, 69, 0, 0, 66], [64, 66, 69, 71, 69, 66, 64, 62], [59, 62, 64, 66, 62, 0, 0, 0]][i % 8];
    M.forEach((m, j) => { if (m) s.pluck(t + j * e, m, j % 4 === 0 ? 0.72 : 0.52, { pan: -0.2 }); });
    [45, 50, 50, 38].forEach((m, j) => s.pluck(t + j * b, m, 0.42, { dur: 2.4, bright: 0.3, buzz: 0.8, pan: 0.25 }));
    if (k >= 1) { const D = 'D.ntkDnt'; [...D].forEach((c, j) => { const h = { D: 'dha', n: 'na', t: 'ti', k: 'ge' }[c]; if (h) s.dhol(t + j * e, 0.62, h); }); if (i % 4 === 3) [6.5, 7, 7.5].forEach((j) => s.dhol(t + j * e, 0.55, 'na')); }
    if (k >= 2) { M.forEach((m, j) => { if (m && j % 2 === 0) s.reed(t + j * e, m + 12, e * 1.8, 0.42); }); for (let j = 0; j < 8; j++) s.hat(t + j * e + e / 2, 0.09); s.bass(t, 38, b * 0.8, 0.4, 500); s.bass(t + b * 2, i % 4 === 2 ? 43 : 45, b * 0.8, 0.36, 500); }
    if (k >= 3) { for (let j = 0; j < 4; j++) { s.kick(t + j * b, 0.62); if (j % 2) s.clap(t + j * b, 0.34); } M.forEach((m, j) => { if (m && j % 2) s.pluck(t + j * e, m + 12, 0.4, { bright: 0.8, dur: 0.8, pan: 0.35 }); }); }
  } },
  // Bhangra-synthwave: four on the floor, a tumbi riff, and a dhol that will not sit still
  tuktuk: { bpm: 132, beats: 4, bar(s, t, i, b, k) {
    const q = b / 4, T = [[76, 76, 77, 76, 74, 73, 74, 0, 76, 0, 73, 74, 70, 69, 0, 0], [76, 76, 77, 76, 74, 73, 74, 0, 81, 0, 77, 76, 74, 73, 74, 0], [69, 69, 73, 74, 76, 0, 74, 73, 74, 0, 70, 0, 69, 69, 0, 0], [81, 0, 81, 79, 77, 0, 77, 76, 74, 76, 74, 73, 69, 0, 69, 0]][i % 4], root = [33, 33, 38, 34][(i >> 1) % 4];
    for (let j = 0; j < 4; j++) { s.kick(t + j * b, 0.85); s.hat(t + j * b + b / 2, 0.16, 0.06); if (j % 2) s.clap(t + j * b, 0.42); }
    [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1].forEach((o, j) => { if (o) s.bass(t + j * q, root + (j === 7 || j === 15 ? 12 : 0), q * 1.1, 0.52, 900 + k * 250); });
    if (k >= 1) T.forEach((m, j) => { if (m) s.pluck(t + j * q, m, j % 4 === 0 ? 0.62 : 0.46, { bright: 0.92, buzz: 0.12, dur: 0.5, pan: 0.15 }); });
    if (k >= 1) [...'D.nnD.n.D.nnDnnn'].forEach((c, j) => { if (c !== '.') s.dhol(t + j * q, c === 'D' ? 0.5 : 0.34, c === 'D' ? 'dha' : 'na'); });
    if (k >= 2) for (const j of [2, 6, 10, 14]) s.stab(t + j * q, [root + 24, root + 28, root + 31], 0.34);
    if (k >= 2) s.pad(t, [root + 24, root + 31, root + 36], b * 4, 0.45);
    if (k >= 3) { for (let j = 0; j < 16; j++) s.hat(t + j * q, j % 2 ? 0.1 : 0.05); T.forEach((m, j) => { if (m && j % 4 === 0) s.reed(t + j * q, m - 12, b * 0.9, 0.34); }); }
  } },
  // Hand-claps, tabla and a whistled tune: school's out
  gully: { bpm: 116, beats: 4, bar(s, t, i, b, k) {
    const e = b / 2, ch = [[43, 55, 59, 62], [40, 52, 55, 59], [36, 48, 52, 55], [38, 50, 54, 57]][i % 4], M = [[71, 0, 74, 71, 69, 67, 0, 0], [71, 74, 76, 0, 74, 71, 0, 69], [67, 0, 69, 71, 74, 0, 71, 0], [69, 71, 69, 66, 62, 0, 66, 69], [79, 0, 76, 74, 71, 0, 74, 0], [76, 74, 71, 69, 71, 0, 0, 67], [64, 67, 69, 71, 74, 71, 69, 67], [69, 0, 66, 62, 67, 0, 0, 0]][i % 8];
    [0, 3, 4, 6].forEach((j) => s.bass(t + j * e, ch[0] - (j === 6 ? 0 : 0), e * 0.9, 0.5, 620));
    for (const j of [1, 3, 5, 7]) ch.slice(1).forEach((m, q) => s.pluck(t + j * e + q * 0.008, m + 12, 0.27, { bright: 0.6, buzz: 0.05, dur: 0.5, pan: 0.3 }));
    [...'GnntGntn'].forEach((c, j) => s.dhol(t + j * e, c === 'G' ? 0.62 : 0.4, { G: 'ghe', n: 'na', t: 'ti' }[c])); s.clap(t + b, 0.36); s.clap(t + 3 * b, 0.36);
    if (k >= 1) M.forEach((m, j) => { if (m) s.whistle(t + j * e, m + 12, e * (M[j + 1] ? 0.9 : 1.7), 0.5); });
    if (k >= 2) { M.forEach((m, j) => { if (m) s.pluck(t + j * e, m, 0.45, { bright: 0.85, buzz: 0.3, dur: 0.9, pan: -0.3 }); }); for (let j = 0; j < 8; j++) s.hat(t + j * e + e / 2, 0.1); s.kick(t, 0.6); s.kick(t + 2 * b, 0.6); }
    if (k >= 3) [2.5, 3.5, 6.5, 7, 7.5].forEach((j) => s.dhol(t + j * e, 0.5, 'dha'));
  } },
};

/* ------------------------------------------------------------- live playback */
export class AudioKit {
  constructor(song) { this.song = SONGS[song]; this.name = song; this.k = 0; this.bar = 0; this.next = 0; this.on = false; this.log = []; this.loops = {}; try { this.muted = localStorage.getItem('da-mute') === '1'; } catch { this.muted = false; } }
  attach(engine) { this.engine = engine; return this; }
  /** must run inside a user gesture */
  unlock() { if (CAP || this.ctx) { this.ctx?.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C({ latencyHint: 'interactive' }); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(this.ctx.destination); this.s = new Synth(this.ctx, this.out); document.addEventListener('visibilitychange', () => (document.hidden ? this.ctx.suspend() : this.ctx.resume())); }
  mute(m = !this.muted) { this.muted = m; try { localStorage.setItem('da-mute', m ? '1' : '0'); } catch { /* private mode */ } if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); return m; }
  play(name, o) { if (CAP) { this.log.push({ t: this.engine.real, name, o }); return; } if (this.s && !this.muted && this.ctx.state === 'running') SFX[name](this.s, this.ctx.currentTime + 0.004, o); }
  music(on, k = this.k) { this.on = on; this.k = k; if (CAP) this.log.push({ t: this.engine.real, music: on, k }); if (on && this.ctx) { this.next = Math.max(this.next, this.ctx.currentTime + 0.05); } }
  intensity(k) { k = clamp(Math.round(k), 0, 3); if (k !== this.k) { this.k = k; if (CAP) this.log.push({ t: this.engine.real, music: this.on, k }); } }
  /** call every frame */
  update() { if (!this.s || !this.on || this.ctx.state !== 'running') return; const b = 60 / this.song.bpm; if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05; if (this.next - this.ctx.currentTime < 0.35) { this.song.bar(this.s, this.next, this.bar++, b, this.k); this.next += b * this.song.beats; } }
  /** continuous voices: an engine that revs, rain, wind */
  loop(name, v = 0, f = 1) {
    if (CAP) { const l = this.loops[name]; if (!l || Math.abs(l.v - v) > 0.02 || Math.abs(l.f - f) > 0.02) { this.loops[name] = { v, f }; this.log.push({ t: this.engine.real, loop: name, v, f }); } return; }
    if (!this.s) return; const n = (this.loops[name] ??= makeLoop(this.s, name)); n.set(this.ctx.currentTime, v, f);
  }
}

export function makeLoop(s, name) {
  const c = s.ctx, g = c.createGain(); g.gain.value = 0; g.connect(s.fx);
  if (name === 'engine') { // two-stroke putt-putt: a pulsing square through a throaty filter
    const o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; l.type = 'square'; f.type = 'lowpass'; f.Q.value = 3; a.gain.value = 0.5; lg.gain.value = 0.5; l.connect(lg); lg.connect(a.gain); o.connect(f); o2.connect(f); f.connect(a); a.connect(g); [o, o2, l].forEach((x) => x.start());
    return { set(t, v, k) { o.frequency.setTargetAtTime(46 * k, t, 0.05); o2.frequency.setTargetAtTime(69.5 * k, t, 0.05); l.frequency.setTargetAtTime(15 * k, t, 0.05); f.frequency.setTargetAtTime(320 + 420 * k, t, 0.05); g.gain.setTargetAtTime(v * 0.2, t, 0.05); } };
  }
  const n = c.createBufferSource(); n.buffer = s.nz; n.loop = true; const f = c.createBiquadFilter(); f.type = name === 'rain' ? 'highpass' : 'bandpass'; f.frequency.value = name === 'rain' ? 2400 : 420; f.Q.value = name === 'rain' ? 0.3 : 0.8; n.connect(f); f.connect(g); n.start();
  return { set(t, v, k) { g.gain.setTargetAtTime(v * 0.25, t, 0.12); if (name !== 'rain') f.frequency.setTargetAtTime(320 * k, t, 0.12); } };
}

/** Render a list of logged events to an AudioBuffer. parts: [{ song, at, dur, log }] in seconds. */
export async function renderMix(parts, total, sampleRate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sampleRate), sampleRate), s = new Synth(ctx);
  for (const p of parts) {
    const song = SONGS[p.song], b = 60 / song.bpm, bar = b * song.beats, end = p.at + p.dur, ev = p.log.filter((e) => e.t >= 0 && e.t < p.dur);
    for (let i = 0; p.at + i * bar < end - 0.05; i++) { const t = i * bar; let k = p.k ?? 1; for (const e of p.log) if (e.k !== undefined && e.t <= t) k = e.k; song.bar(s, p.at + t, i + (p.bar0 || 0), b, Math.max(k, p.min ?? 0)); }
    const loops = {}; for (const e of ev) { if (e.name) SFX[e.name](s, p.at + e.t, e.o); else if (e.loop) (loops[e.loop] ??= makeLoop(s, e.loop)).set(p.at + e.t, e.v * (p.loop ?? 1), e.f); } for (const k in loops) loops[k].set(end, 0, 1);
  }
  return ctx.startRendering();
}
