// Original backing tunes, played live by a tiny toy band. Every song runs at 120 beats a minute.
// Written so it can also be rendered to a file for checking: everything takes (ctx, out).
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const freq = (n) => {
  const [, l, a, o] = n.match(/^([A-G])([#b]?)(\d)$/);
  return 440 * 2 ** ((STEP[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + (o - 4) * 12 - 9) / 12);
};
const CHORD = { C: ['C4', 'E4', 'G4'], F: ['F4', 'A4', 'C5'], G: ['G4', 'B4', 'D5'], Am: ['A4', 'C5', 'E5'], Em: ['E4', 'G4', 'B4'], D: ['D4', 'F#4', 'A4'], Bb: ['Bb4', 'D5', 'F5'], Dm: ['D4', 'F4', 'A4'], A: ['A4', 'C#5', 'E5'], Bm: ['B4', 'D5', 'F#5'] };
const s = (chords, ...bars) => ({ chords: chords.split(' '), tune: bars.join(' ').split(/\s+/) }); // four bars of eighth notes

export const SONGS = {
  machine: { lead: 'marimba', beat: 'bounce', order: 'ABAC', parts: {
    A: s('C F C G', 'E5 . G5 . E5 C5 . .', 'F5 . A5 . F5 D5 . .', 'E5 G5 . E5 C5 . E5 .', 'D5 . B4 . G4 . . .'),
    B: s('C F G C', 'E5 . G5 . E5 C5 . .', 'F5 . A5 . C6 A5 . .', 'G5 . F5 . D5 . B4 .', 'C5 . E5 . C5 . . .'),
    C: s('Am F C G', 'A4 . C5 . E5 . C5 .', 'A4 . C5 . F5 . . .', 'G4 . C5 . E5 . G5 .', 'G5 F5 E5 D5 . . . .') } },
  garage: { lead: 'toy', beat: 'strut', order: 'ABAB', parts: {
    A: s('F Bb F C', 'F5 . . F5 . C5 D5 .', 'F5 . D5 . Bb4 . . .', 'A4 . C5 . F5 . A5 .', 'G5 . E5 . C5 . . .'),
    B: s('Dm Bb F C', 'D5 . F5 . A5 . F5 .', 'Bb4 . D5 . F5 . . .', 'C5 . F5 . A5 G5 F5 .', 'E5 . G5 . C6 . . .') } },
  train: { lead: 'whistle', beat: 'train', order: 'AABA', parts: {
    A: s('G G C D', 'G5 . D5 . B4 . D5 .', 'G5 A5 G5 . D5 . . .', 'E5 . G5 . E5 C5 . .', 'D5 . E5 . F#5 . . .'),
    B: s('Em C G D', 'B4 . E5 . G5 . E5 .', 'C5 . E5 . G5 . . .', 'B4 D5 G5 . D5 . B4 .', 'A4 . D5 . F#5 . A5 .') } },
  tower: { lead: 'marimba', beat: 'light', order: 'AABA', parts: {
    A: s('C Am F G', 'C5 . E5 . G5 . E5 .', 'A4 . C5 . E5 . . .', 'F5 . E5 . D5 . C5 .', 'D5 . G4 . B4 . . .'),
    B: s('F C Dm G', 'A4 . C5 . F5 . C5 .', 'G5 . E5 . C5 . . .', 'F5 . D5 . A4 . D5 .', 'B4 . D5 . G5 . . .') } },
  bowling: { lead: 'toy', beat: 'bounce', order: 'ABAB', parts: {
    A: s('D G A D', 'D5 . F#5 . A5 . . F#5', 'G5 . D5 . B4 . . .', 'C#5 . E5 . A5 . . E5', 'F#5 . D5 . D5 . . .'),
    B: s('Bm G Em A', 'B4 . D5 . F#5 . D5 .', 'B4 . G4 . D5 . . .', 'E5 . G5 . B5 . G5 .', 'A5 . E5 . C#5 . . .') } },
  houses: { lead: 'marimba', beat: 'strut', order: 'ABAC', parts: {
    A: s('G C D G', 'G4 . B4 . D5 . . B4', 'E5 . C5 . G4 . . .', 'F#5 . D5 . A4 . . D5', 'G5 . . . D5 . . .'),
    B: s('Em C G D', 'E5 . B4 . G5 . . .', 'E5 . C5 . E5 . . .', 'D5 . B4 . G4 . B4 .', 'A4 . D5 . F#5 . . .'),
    C: s('C G Am D', 'C5 . E5 . G5 . E5 .', 'D5 . B4 . D5 . . .', 'C5 . A4 . E5 . C5 .', 'D5 . F#5 . A5 . . .') } },
  pop: { lead: 'marimba', beat: 'light', order: 'AB', parts: {
    A: s('D G D A', 'F#5 . . A5 . . F#5 .', 'E5 . D5 . B4 . . .', 'A4 . D5 . F#5 . E5 .', 'E5 . . C#5 A4 . . .'),
    B: s('Bm G D A', 'D5 . F#5 . B5 . . .', 'B4 . D5 . G5 . . .', 'F#5 E5 D5 . A4 . D5 .', 'C#5 . E5 . A5 . . .') } },
};
export const SIXTEENTH = 0.125;

const noises = new WeakMap();
export function noiseFor(ctx) {
  if (!noises.has(ctx)) { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(ctx, b); }
  return noises.get(ctx);
}
export function note(ctx, out, type, f, t, len, vol, to = f, attack = 0.004) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); return o;
}
export function hiss(ctx, out, kind, f, t, len, vol, to = f, q = 0.8) {
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseFor(ctx); n.loop = true; b.type = kind; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  n.connect(b).connect(g).connect(out); n.start(t, Math.random() * 0.8); n.stop(t + len + 0.02);
}
export const LEAD = {
  marimba: (c, o, f, t, v = 1) => { note(c, o, 'sine', f, t, 0.42, 0.5 * v); note(c, o, 'sine', f * 4, t, 0.09, 0.22 * v); note(c, o, 'triangle', f * 2, t, 0.16, 0.12 * v); },
  toy: (c, o, f, t, v = 1) => { note(c, o, 'triangle', f, t, 0.38, 0.42 * v); note(c, o, 'sine', f * 3, t, 0.2, 0.16 * v); note(c, o, 'square', f * 2, t, 0.06, 0.05 * v); },
  whistle: (c, o, f, t, v = 1) => { const a = note(c, o, 'sine', f * 2, t, 0.3, 0.26 * v, f * 2, 0.02); const l = c.createOscillator(), g = c.createGain(); l.frequency.value = 7; g.gain.value = f * 0.02; l.connect(g).connect(a.frequency); l.start(t); l.stop(t + 0.3); LEAD.marimba(c, o, f, t, 0.75 * v); },
};
const kick = (c, o, t, v = 1) => { note(c, o, 'sine', 190, t, 0.16, 0.8 * v, 60); note(c, o, 'triangle', 900, t, 0.025, 0.25 * v, 300); };
const clap = (c, o, t, v = 1) => { for (const d of [0, 0.011, 0.023]) hiss(c, o, 'bandpass', 1700, t + d, d ? 0.11 : 0.02, 0.55 * v); };
const shaker = (c, o, t, v = 1) => hiss(c, o, 'highpass', 6500, t, 0.045, 0.2 * v);
const chuff = (c, o, t, v = 1) => hiss(c, o, 'bandpass', 1100, t, 0.1, 0.5 * v, 500);
const block = (c, o, t, f) => note(c, o, 'sine', f, t, 0.05, 0.35);

// One sixteenth note of a song. layers: 1 drums, 2 + bass, 3 + strums, 4 + tune.
export function playStep(ctx, out, name, i, t, layers = 4) {
  const song = SONGS[name], bar = Math.floor(i / 16), part = song.parts[song.order[Math.floor(bar / 4) % song.order.length]];
  const q = i % 16, chord = CHORD[part.chords[bar % 4]], root = freq(chord[0]) / 2, sw = song.beat === 'strut' && q % 4 === 2 ? 0.03 : 0;
  t += sw;
  if (song.beat === 'train') {
    if (q % 4 === 0) kick(ctx, out, t, 0.7); if (q % 2 === 0) chuff(ctx, out, t, q % 8 === 4 ? 1 : 0.45); else shaker(ctx, out, t, 0.5);
  } else if (song.beat === 'light') {
    if (q % 8 === 0) kick(ctx, out, t, 0.6); if (q % 4 === 2) shaker(ctx, out, t); if (q === 12) block(ctx, out, t, 1100); if (q === 14) block(ctx, out, t, 830);
  } else {
    if (q % 8 === 0 || (song.beat === 'strut' && q === 6)) kick(ctx, out, t); if (q % 8 === 4) clap(ctx, out, t, 0.8); if (q % 2 === 0) shaker(ctx, out, t, q % 4 ? 1 : 0.6);
    if (q === 14 && bar % 2) block(ctx, out, t, 1250);
  }
  if (layers > 1 && q % 4 === 0) { const f = q % 8 ? root * 1.5 : root; note(ctx, out, 'triangle', f, t, 0.24, 0.5); note(ctx, out, 'sine', f * 2, t, 0.16, 0.22); }
  if (layers > 2 && q % 4 === 2) chord.forEach((n, k) => note(ctx, out, 'triangle', freq(n), t + k * 0.012, 0.17, 0.17));
  if (layers > 3 && q % 2 === 0) { const n = part.tune[(bar % 4) * 8 + q / 2]; if (n !== '.') LEAD[song.lead](ctx, out, freq(n), t); }
}
