// Silly sounds, all made from scratch. Each is (ctx, out, t, n) where n is an optional step up a scale.
import { note as tone, hiss, LEAD, freq } from './music.js';
const SCALE = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6', 'D6', 'E6', 'F6', 'G6', 'A6', 'B6', 'C7', 'D7'].map(freq);
const PENTA = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'].map(freq);
const any = (l) => l[Math.floor(Math.random() * l.length)];
const N = (c, o, ...a) => tone(c, o, ...a), H = (c, o, ...a) => hiss(c, o, ...a);
function wobble(c, o, f, t, len, vol, rate, depth, type = 'triangle') { const a = tone(c, o, type, f, t, len, vol); const l = c.createOscillator(), g = c.createGain(); l.frequency.setValueAtTime(rate, t); l.frequency.linearRampToValueAtTime(rate * 0.55, t + len); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(depth * 0.1, t + len); l.connect(g).connect(a.frequency); l.start(t); l.stop(t + len); }

export const EFFECTS = {
  boing: (c, o, t) => { const f = 230 + Math.random() * 160; wobble(c, o, f, t, 0.55, 0.6, 24, f * 0.45); wobble(c, o, f * 2, t, 0.4, 0.2, 24, f * 0.9, 'sine'); },
  squeak: (c, o, t) => { N(c, o, 'sine', 1300, t, 0.09, 0.5, 2100); N(c, o, 'sine', 2000, t + 0.1, 0.12, 0.45, 1150); },
  slideUp: (c, o, t) => { N(c, o, 'sine', 420, t, 0.45, 0.5, 1900, 0.03); N(c, o, 'triangle', 420, t, 0.45, 0.15, 1900, 0.03); },
  slideDown: (c, o, t) => { N(c, o, 'sine', 1800, t, 0.5, 0.5, 330, 0.03); N(c, o, 'sine', 130, t + 0.5, 0.12, 0.8, 70); },
  quack: (c, o, t) => { for (const d of [0, 0.17]) { N(c, o, 'sawtooth', 520, t + d, 0.13, 0.22, 330); N(c, o, 'square', 1040, t + d, 0.1, 0.1, 700); } },
  bubble: (c, o, t) => { for (let i = 0; i < 3; i++) N(c, o, 'sine', 380 + i * 170, t + i * 0.07, 0.08, 0.5, 900 + i * 260); },
  honk: (c, o, t) => { for (const d of [0, 0.19]) for (const f of [440, 554]) { N(c, o, 'square', f, t + d, d ? 0.26 : 0.13, 0.13, f, 0.01); N(c, o, 'triangle', f, t + d, d ? 0.26 : 0.13, 0.3, f, 0.01); } },
  awooga: (c, o, t) => { N(c, o, 'sawtooth', 300, t, 0.24, 0.24, 720, 0.03); N(c, o, 'sawtooth', 720, t + 0.24, 0.38, 0.24, 240, 0.01); },
  pop: (c, o, t) => { N(c, o, 'sine', 420, t, 0.09, 0.8, 1500); H(c, o, 'bandpass', 2200, t, 0.04, 0.6); LEAD.toy(c, o, any(PENTA), t + 0.04, 0.55); },
  spark: (c, o, t) => { const k = Math.floor(Math.random() * 5); for (let i = 0; i < 3; i++) N(c, o, 'sine', PENTA[k + i], t + i * 0.05, 0.22, 0.28); },
  shoot: (c, o, t, n = 0) => { H(c, o, 'lowpass', 900, t, 0.09, 1); N(c, o, 'sine', 260, t, 0.12, 0.7, 760); LEAD.marimba(c, o, SCALE[n % SCALE.length], t + 0.03, 1); },
  tick: (c, o, t) => { N(c, o, 'sine', any(PENTA), t, 0.09, 0.28); N(c, o, 'triangle', 1800, t, 0.015, 0.2); },
  plop: (c, o, t) => N(c, o, 'sine', 500 + Math.random() * 500, t, 0.09, 0.45, 300),
  land: (c, o, t) => { N(c, o, 'sine', 170, t, 0.2, 0.9, 60); H(c, o, 'lowpass', 1400, t, 0.1, 0.8); EFFECTS.boing(c, o, t + 0.05); },
  motor: (c, o, t) => { for (let i = 0; i < 14; i++) N(c, o, 'sawtooth', 120 + i * 6, t + i * 0.1, 0.075, 0.26, 85 + i * 5); for (let i = 0; i < 7; i++) H(c, o, 'bandpass', 700, t + i * 0.2, 0.06, 0.3); },
  roll: (c, o, t) => { for (let i = 0; i < 12; i++) { H(c, o, 'bandpass', 1300 + i * 90, t + i * 0.055, 0.05, 0.3 + i * 0.05); N(c, o, 'triangle', 200, t + i * 0.055, 0.05, 0.25, 150); } N(c, o, 'sine', 300, t, 0.7, 0.3, 1200, 0.1); },
  whoosh: (c, o, t) => { H(c, o, 'bandpass', 500, t, 0.55, 1, 3200); N(c, o, 'sine', 180, t, 0.3, 0.9, 50); H(c, o, 'highpass', 5000, t, 0.7, 0.35); },
  tada: (c, o, t) => { for (const f of ['G4', 'C5', 'E5']) LEAD.toy(c, o, freq(f), t, 0.7); for (const f of ['C5', 'E5', 'G5', 'C6']) { LEAD.toy(c, o, freq(f), t + 0.14, 0.8); N(c, o, 'triangle', freq(f), t + 0.14, 0.6, 0.14); } H(c, o, 'highpass', 6000, t + 0.14, 0.5, 0.3); },
  toot: (c, o, t) => { for (const [d, l] of [[0, 0.22], [0.3, 0.55]]) { for (const f of [622, 740, 932]) { N(c, o, 'triangle', f, t + d, l, 0.24, f * 0.985, 0.03); N(c, o, 'square', f, t + d, l, 0.035, f * 0.985, 0.03); } H(c, o, 'bandpass', 2600, t + d, l, 0.18); } },
  bell: (c, o, t) => { for (let i = 0; i < 4; i++) { N(c, o, 'sine', 1568, t + i * 0.2, 0.3, 0.3); N(c, o, 'sine', 3950, t + i * 0.2, 0.12, 0.14); } },
  ding: (c, o, t, n = 0) => { N(c, o, 'sine', 350, t, 0.1, 0.6, 1100); const f = SCALE[n % SCALE.length]; LEAD.marimba(c, o, f, t + 0.06, 1); N(c, o, 'sine', f * 2, t + 0.06, 0.5, 0.2); },
  cheer: (c, o, t) => { ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((f, i) => LEAD.toy(c, o, freq(f), t + [0, 0.12, 0.24, 0.36, 0.54, 0.66][i], 0.9)); for (let i = 0; i < 60; i++) H(c, o, 'bandpass', 1100 + Math.random() * 1500, t + 0.3 + Math.random() * 1.7, 0.035, 0.3); },
};
const LOUDER = { boing: 1.5, squeak: 1.3, quack: 3, bubble: 1.3, awooga: 2, pop: 1.6, tick: 2.6, plop: 2.4, motor: 3.2, whoosh: 1.4 }; // evens them out
export function fire(name, c, out, t, n) {
  const g = c.createGain(); g.gain.value = LOUDER[name] || 1; g.connect(out); EFFECTS[name](c, g, t, n);
}
export const FUNNY = ['boing', 'squeak', 'bubble', 'quack', 'slideUp', 'slideDown'];
