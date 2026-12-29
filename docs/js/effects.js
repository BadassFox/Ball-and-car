// Silly sounds, all made from scratch. Each is (ctx, out, t, n) where n is an optional step up a scale.
import { note as tone, hiss, LEAD, freq, noiseFor } from './music.js';
const SCALE = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6', 'D6', 'E6', 'F6', 'G6', 'A6', 'B6', 'C7', 'D7'].map(freq);
const PENTA = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'].map(freq);
const any = (l) => l[Math.floor(Math.random() * l.length)];
const N = (c, o, ...a) => tone(c, o, ...a), H = (c, o, ...a) => hiss(c, o, ...a);
function wobble(c, o, f, t, len, vol, rate, depth, type = 'triangle') { const a = tone(c, o, type, f, t, len, vol); const l = c.createOscillator(), g = c.createGain(); l.frequency.setValueAtTime(rate, t); l.frequency.linearRampToValueAtTime(rate * 0.55, t + len); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(depth * 0.1, t + len); l.connect(g).connect(a.frequency); l.start(t); l.stop(t + len); }

// An animal's throat: a buzzing tone with a mouth shape (two bands), an optional flutter, and breath.
function throat(c, o, t, len, pitch, mouth, vol, { flutter = 0, deep = 0.6, breath = 0, type = 'sawtooth' } = {}) {
  const a = c.createOscillator(), g = c.createGain(), am = c.createGain(); a.type = type;
  pitch.forEach((f, i) => { const at = t + (len * i) / (pitch.length - 1); i ? a.frequency.exponentialRampToValueAtTime(f, at) : a.frequency.setValueAtTime(f, at); });
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  am.gain.value = 1; if (flutter) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = flutter; d.gain.value = deep; l.connect(d).connect(am.gain); l.start(t); l.stop(t + len); }
  a.connect(am);
  if (breath) { const n = c.createBufferSource(), b = c.createGain(); n.buffer = noiseFor(c); n.loop = true; b.gain.value = breath; n.connect(b).connect(am); n.start(t); n.stop(t + len); }
  for (const [f, q] of mouth) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.Q.value = q; am.connect(b).connect(g); }
  g.connect(o); a.start(t); a.stop(t + len + 0.02);
}
// Horns and sirens: two notes swapping over about three seconds.
const siren = (type, lo, hi, each, vol) => (c, o, t) => { const n = Math.round(2.9 / each); for (let i = 0; i < n; i++) { const f = i % 2 ? hi : lo; N(c, o, type, f, t + i * each, each * 0.97, vol, f, 0.02); N(c, o, 'triangle', f, t + i * each, each * 0.97, vol * 1.6, f, 0.02); } };
const ANIMALS = {
  red: (c, o, t) => throat(c, o, t, 1.5, [95, 150, 120, 70], [[480, 1.5], [1150, 2]], 1, { flutter: 27, breath: 0.9 }), // lion: a rolling roar
  blue: (c, o, t) => { throat(c, o, t, 1.1, [340, 620, 760, 700, 480], [[1300, 2], [2600, 2]], 0.9, { flutter: 38, deep: 0.35 }); }, // elephant: a trumpet
  yellow: (c, o, t) => { throat(c, o, t, 0.5, [260, 330, 300], [[500, 3], [1500, 4]], 0.9); throat(c, o, t + 0.6, 0.6, [330, 300, 220], [[500, 3], [1500, 4]], 0.9); }, // giraffe: a friendly mm-hmm
  green: (c, o, t) => { throat(c, o, t, 0.5, [70, 60], [[400, 1.5], [900, 2]], 0.8, { flutter: 19, breath: 0.6 }); for (const d of [0.6, 0.85]) { H(c, o, 'bandpass', 1900, t + d, 0.07, 1.3); N(c, o, 'square', 300, t + d, 0.05, 0.3, 120); } }, // crocodile: growl, snap, snap
  orange: (c, o, t) => throat(c, o, t, 1.1, [160, 250, 210, 120], [[700, 1.6], [1700, 2]], 1, { flutter: 31, breath: 0.8 }), // tiger
  purple: (c, o, t) => { for (let i = 0; i < 4; i++) throat(c, o, t + i * 0.27, 0.22, [150 - i * 12, 95], [[380, 2], [850, 2]], 1.1, { breath: 0.4 }); }, // hippo: a deep laugh
  pink: (c, o, t) => { for (const d of [0, 0.36, 0.62]) throat(c, o, t + d, d ? 0.2 : 0.28, [230, 420, 260], [[900, 2], [2100, 2.5]], 0.9, { flutter: 46, breath: 0.9 }); }, // pig: oink oink
  brown: (c, o, t) => throat(c, o, t, 1.4, [80, 115, 65], [[420, 1.6], [900, 2]], 1.1, { flutter: 22, breath: 1.1 }), // bear
  black: (c, o, t) => throat(c, o, t, 0.95, [480, 760, 690, 430], [[950, 3], [2300, 3]], 0.9), // cat: meow
  white: (c, o, t) => throat(c, o, t, 1.05, [420, 470, 440, 390], [[800, 2.5], [1900, 3]], 0.9, { flutter: 8.5, deep: 0.55 }), // sheep: baa
};
export const EFFECTS = {
  pour: (c, o, t) => { for (let i = 0; i < 170; i++) { const k = i / 170, at = t + k * 3.2 + Math.random() * 0.05, f = 3600 * (0.075 ** k) * (0.75 + Math.random() * 0.5); H(c, o, 'bandpass', f, at, 0.04 + k * 0.06, 0.75, f, 2.4); if (i % 3 === 0) N(c, o, 'sine', f * 0.45, at, 0.05, 0.16 + k * 0.25, f * 0.3); } H(c, o, 'lowpass', 420, t + 2.2, 1.3, 0.55, 140); },
  settle: (c, o, t) => { for (let i = 0; i < 14; i++) N(c, o, 'sine', 700 - i * 25 + Math.random() * 160, t + i * 0.06 + Math.random() * 0.04, 0.06, 0.5 * (1 - i / 18), 380); },
  knock: (c, o, t) => { N(c, o, 'sine', 420, t, 0.12, 1, 240); N(c, o, 'triangle', 980, t, 0.05, 0.5, 700); H(c, o, 'bandpass', 1500, t, 0.03, 1); },
  clack: (c, o, t, n = 0) => { const f = 1150 * (0.965 ** n); N(c, o, 'sine', f, t, 0.07, 0.8, f * 0.8); N(c, o, 'triangle', f * 2.4, t, 0.025, 0.4); },
  door: (c, o, t) => { N(c, o, 'sawtooth', 210, t, 0.4, 0.12, 420, 0.05); H(c, o, 'bandpass', 700, t, 0.4, 0.5, 1500); N(c, o, 'sine', 160, t + 0.4, 0.14, 0.9, 80); N(c, o, 'triangle', 620, t + 0.4, 0.05, 0.4, 300); },
  bowl: (c, o, t) => { for (let i = 0; i < 20; i++) { N(c, o, 'triangle', 150 + (i % 2) * 24, t + i * 0.1, 0.13, 0.5 - i * 0.01, 120); H(c, o, 'bandpass', 520, t + i * 0.1, 0.1, 0.55); } },
  crash: (c, o, t) => { for (let i = 0; i < 16; i++) { const at = t + (i < 5 ? i * 0.012 : 0.05 + Math.random() * 0.6), f = 500 + Math.random() * 1000; N(c, o, 'sine', f, at, 0.09, 0.55, f * 0.75); N(c, o, 'triangle', f * 2.1, at, 0.04, 0.3); H(c, o, 'bandpass', 2400, at, 0.03, 0.55); } N(c, o, 'sine', 150, t, 0.2, 0.9, 60); },
  rise: (c, o, t) => { N(c, o, 'sine', 260, t, 0.42, 0.55, 880, 0.03); N(c, o, 'triangle', 520, t, 0.42, 0.2, 1760, 0.03); EFFECTS.plop(c, o, t + 0.4); },
  flash: (c, o, t) => { for (let i = 0; i < 4; i++) N(c, o, 'sine', i % 2 ? 1568 : 1175, t + i * 0.12, 0.12, 0.5); },
  horn_0: siren('square', 440, 554, 0.36, 0.07), horn_1: siren('square', 294, 370, 0.72, 0.09), horn_2: siren('sawtooth', 196, 233, 0.97, 0.2), horn_3: siren('square', 740, 740, 0.41, 0.06),
  horn_4: (c, o, t) => { for (let i = 0; i < 3; i++) { N(c, o, 'triangle', 620, t + i * 0.98, 0.5, 0.42, 1180, 0.03); N(c, o, 'triangle', 1180, t + i * 0.98 + 0.48, 0.5, 0.42, 620, 0.01); } }, // fire engine
  // The same horns as one short beep, for taps.
  ...Object.fromEntries([[440, 554, 'square'], [294, 370, 'square'], [196, 233, 'sawtooth'], [740, 740, 'square'], [620, 1180, 'triangle']].map(([lo, hi, type], i) => [`beep_${i}`, (c, o, t) => { for (const [d, l, f] of [[0, 0.12, lo], [0.16, 0.24, hi]]) { N(c, o, type, f, t + d, l, 0.12, f, 0.01); N(c, o, 'triangle', f, t + d, l, 0.32, f, 0.01); } }])),
  ...Object.fromEntries(Object.entries(ANIMALS).map(([k, f]) => [`animal_${k}`, f])),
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
const LOUDER = { knock: 1.6, clack: 2, bowl: 2.2, animal_black: 0.75, horn_0: 1.5, horn_1: 1.3, horn_3: 1.6, beep_2: 1.3, door: 1.2, pour: 1.3, boing: 1.5, squeak: 1.3, quack: 3, bubble: 1.3, awooga: 2, pop: 1.6, tick: 2.6, plop: 2.4, motor: 3.2, whoosh: 1.4 }; // evens them out
export function fire(name, c, out, t, n) {
  const g = c.createGain(); g.gain.value = LOUDER[name] || 1; g.connect(out); EFFECTS[name](c, g, t, n);
}
export const FUNNY = ['boing', 'squeak', 'bubble', 'quack', 'slideUp', 'slideDown'];
