// Recordings start and end with a bit of silence (finger to button). Find the part with speech in it.
export function trimRange(samples, rate, threshold = 0.02, pad = 0.08) {
  let a = 0, b = samples.length - 1;
  while (a < samples.length && Math.abs(samples[a]) < threshold) a++;
  if (a === samples.length) return null;
  while (b > a && Math.abs(samples[b]) < threshold) b--;
  const p = Math.round(pad * rate);
  return { start: Math.max(0, a - p) / rate, end: Math.min(samples.length, b + 1 + p) / rate };
}
// How loud speech sounds: the average level of the parts with voice in them, ignoring pauses and room hiss.
export function levelOf(frames) {
  const top = Math.max(0, ...frames), on = frames.filter((f) => f > top * 0.12);
  return on.length ? Math.sqrt(on.reduce((s, f) => s + f * f, 0) / on.length) : 0;
}
export function framesOf(samples, rate) {
  const n = Math.max(1, Math.round(rate * 0.02)), out = [];
  for (let i = 0; i + n <= samples.length; i += n) { let e = 0; for (let k = i; k < i + n; k++) e += samples[k] ** 2; out.push(Math.sqrt(e / n)); }
  return out;
}
// Every recording is brought to this same loudness, however close the phone was held.
export const SPEECH = 0.17;
export function gainFor(samples, rate, max = 14) { const l = levelOf(framesOf(samples, rate)); return l > 0.0005 ? Math.min(max, SPEECH / l) : 1; }

// Balance in decibels: above 0 the recordings are louder than the built-in voice.
// Recordings can only go up so far before they distort, so past that the built-in voice comes down instead.
export const LOUDEST = 6;
export function balance(db) {
  const d = Math.max(-15, Math.min(18, db || 0));
  return { rec: 10 ** (Math.min(d, LOUDEST) / 20), tts: Math.max(0.1, 10 ** (Math.min(0, LOUDEST - d) / 20)) };
}
// Gentle ceiling: untouched up to 0.6, then rounds off below 1.
export function softCurve(n = 2049) { return Float32Array.from({ length: n }, (_, i) => { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x) * 4; return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }); }

// How many decibels to add to the recordings to match, or null if the room was too loud to tell.
export function verdict(room, { builtin, recorded }) {
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, clean = (v) => Math.sqrt(Math.max(0, v * v - room * room));
  const a = mean(builtin), b = mean(recorded);
  return a < room * 2 || b < room * 2 || a < 0.0008 || b < 0.0008 ? null : 20 * Math.log10(clean(a) / clean(b));
}
