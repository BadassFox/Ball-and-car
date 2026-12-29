import { word, langsFor, LANGS } from './words.js';
import { trimRange, gainFor } from './audio-math.js';
import { recKey } from './backup.js';
import { recordings, settings } from './store.js';
import { Stopped } from './clock.js';

let ctx, fx, talkGain, noise, band;
export let talking = false;

export function unlock() { // must run inside a tap
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    fx = ctx.createGain(); fx.gain.value = 0.35; fx.connect(ctx.destination);
    band = ctx.createGain(); band.gain.value = 0.16; band.connect(ctx.destination);
    talkGain = ctx.createGain(); talkGain.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate / 5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    try { speechSynthesis.getVoices(); } catch { /* no built-in voice */ }
  }
  if (ctx.state !== 'running') ctx.resume();
}
export const suspend = () => ctx?.suspend();
export const resume = () => ctx?.resume();

// Effects get much quieter while a word is being said, so tapping never hides it.
function setTalking(on) {
  talking = on;
  if (band) band.gain.setTargetAtTime(on ? 0.05 : 0.16, ctx.currentTime, 0.08);
  if (fx) fx.gain.setTargetAtTime(on ? 0.05 : 0.35, ctx.currentTime, 0.03);
}

function tone(type, from, to, len, vol = 0.5, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(fx); o.start(t); o.stop(t + len + 0.02);
}
function hiss(freq, len, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(fx); s.start(t, Math.random() * 0.1); s.stop(t + len);
}
const FX = {
  boing: () => tone('sine', 220, 620, 0.22),
  squish: () => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 900; s.connect(f).connect(fx); s.start(); tone('sine', 500, 180, 0.15, 0.3); },
  honk: () => { for (const at of [0, 0.16]) { tone('triangle', 392, 388, 0.12, 0.5, at); tone('triangle', 494, 490, 0.12, 0.35, at); } },
  pop: () => { tone('sine', 420, 1100, 0.09, 0.6); },
  spark: () => tone('sine', 900 + Math.random() * 500, 1500, 0.1, 0.25),
  roll: () => tone('sine', 150, 330, 0.6, 0.25),
  shoot: () => { tone('sine', 300, 820, 0.12, 0.5); hiss(700, 0.08, 0.4); },
  plop: () => tone('sine', 640 + Math.random() * 260, 380, 0.07, 0.35),
  whoosh: () => hiss(1200, 0.2, 0.9),
  toot: () => { for (const at of [0, 0.2]) for (const f of [466, 587, 698]) tone('triangle', f, f, at ? 0.38 : 0.13, 0.22, at); },
  ding: () => { tone('sine', 1175, 1175, 0.3, 0.35); tone('sine', 1760, 1760, 0.22, 0.2, 0.04); },
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.4, i * 0.09)),
};
let lastFx = 0;
export function play(name) {
  if (!ctx || ctx.state !== 'running') return;
  const now = performance.now();
  if (now - lastFx < 45) return; // ten fingers at once is still one sound
  lastFx = now; FX[name]();
}

export function voiceFor(lang) {
  let list = [];
  try { list = speechSynthesis.getVoices(); } catch { return null; }
  const mine = list.filter((v) => v.lang.toLowerCase().startsWith(lang));
  return mine.find((v) => v.localService) || mine[0] || null;
}

const decoded = new WeakMap();
async function sayRecording(blob, signal) {
  let clip = decoded.get(blob);
  if (!clip) {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const s = buf.getChannelData(0);
    clip = { buf, range: trimRange(s, buf.sampleRate) || { start: 0, end: buf.duration }, gain: gainFor(s) };
    decoded.set(blob, clip);
  }
  if (signal?.aborted) return;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = clip.buf; g.gain.value = clip.gain;
  src.connect(g).connect(talkGain);
  await new Promise((ok) => {
    src.onended = ok;
    signal?.addEventListener('abort', () => { try { src.stop(); } catch { /* already over */ } ok(); }, { once: true });
    src.start(0, clip.range.start, clip.range.end - clip.range.start);
  });
}
async function sayBuiltIn(text, lang, signal) {
  if (!('speechSynthesis' in window)) return;
  await new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(text.replace('!', ''));
    const t = setTimeout(done, 4500); // some phones never report the end
    function done() { clearTimeout(t); ok(); }
    u.lang = LANGS[lang].tts; u.rate = 0.8; u.pitch = 1.15;
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.onend = u.onerror = done;
    signal?.addEventListener('abort', () => { speechSynthesis.cancel(); done(); }, { once: true });
    window.__keep = u; // Chrome can lose the end event if the utterance is garbage collected
    speechSynthesis.speak(u);
  });
}
// Says one word in one language. Never two at once; callers check `talking` or wait their turn.
export async function say(id, lang, signal) {
  setTalking(true);
  document.dispatchEvent(new CustomEvent('say', { detail: { id, lang, on: true } }));
  try {
    const blob = recordings.get(recKey(id, lang));
    let ok = false;
    if (blob && ctx) try { await sayRecording(blob, signal); ok = true; } catch { /* damaged clip: use built-in */ }
    if (!ok && !signal?.aborted) await sayBuiltIn(word(id)[lang], lang, signal);
  } finally {
    setTalking(false);
    document.dispatchEvent(new CustomEvent('say', { detail: { id, lang, on: false } }));
  }
  if (signal?.aborted) throw new Stopped();
}
export const activeLangs = () => langsFor(settings().lang);

// A small train tune made up for this app: 120 beats a minute, so a new number lands every fourth beat.
const TUNE = [523, 0, 659, 0, 784, 659, 587, 0, 523, 0, 587, 659, 587, 0, 392, 0, 440, 0, 523, 0, 659, 523, 440, 0, 392, 440, 523, 587, 523, 0, 0, 0];
export function music(paused) {
  if (!ctx) return () => {};
  let i = 0, next = ctx.currentTime + 0.1;
  const note = (f, at, len, type, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
    o.connect(g).connect(band); o.start(at); o.stop(at + len);
  };
  const t = setInterval(() => {
    if (paused() || ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.35) {
      const f = TUNE[i % TUNE.length];
      if (f) note(f, next, 0.42, 'triangle', 0.7);
      if (i % 2 === 0) note(i % 4 ? 196 : 131, next, 0.22, 'sine', 0.9);
      i++; next += 0.25;
    }
  }, 100);
  return () => clearInterval(t);
}
