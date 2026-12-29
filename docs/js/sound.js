import { word, langsFor, LANGS } from './words.js';
import { trimRange, gainFor, balance, softCurve, levelOf, verdict } from './audio-math.js';
import { recKey } from './backup.js';
import { recordings, settings } from './store.js';
import { Stopped, held, onHold } from './clock.js';
import { playStep, SIXTEENTH } from './music.js';
import { fire, FUNNY } from './effects.js';

let ctx, fx, band, talkGain;
export let talking = false;
export const FX_LEVEL = 0.8, BAND_LEVEL = 0.95;
export const MUSIC = { off: 0, soft: 0.45, full: 1 };

// Effects and music share a limiter, so ten fingers at once is loud and jolly but never harsh.
export function mixer(c) {
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.knee.value = 8; lim.attack.value = 0.003; lim.release.value = 0.15; lim.connect(voiceOut(c));
  const f = c.createGain(), b = c.createGain(); f.gain.value = FX_LEVEL; b.gain.value = BAND_LEVEL; f.connect(lim); b.connect(lim);
  return { fx: f, band: b };
}
// Recorded voices go through a soft ceiling, so lifting a quiet one can't make it crackle.
export function voiceOut(c) {
  const g = c.createGain(), quarter = c.createGain(), curve = c.createWaveShaper();
  quarter.gain.value = 0.25; curve.curve = softCurve(); g.connect(quarter).connect(curve).connect(c.destination); return g;
}
export function unlock() { // must run inside a tap
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    ({ fx, band } = mixer(ctx));
    talkGain = voiceOut(ctx);
    try { speechSynthesis.getVoices(); } catch { /* no built-in voice */ }
  }
  if (ctx.state !== 'running') ctx.resume();
}
export const suspend = () => ctx?.suspend();
export const resume = () => ctx?.resume();

// Music and effects drop right down while a word is being said, so nothing ever hides it.
// In the toys the action leads and music is a soft bed; after a word nearly everything hushes, so he can say it.
export const BED = 0.22, HUSH_MUSIC = 0.04, HUSH_FX = 0.35;
let mood = 1, bed = false, hushed = false;
function levels() {
  if (!ctx) return;
  const music = talking ? (bed ? 0.06 : 0.12) : hushed ? HUSH_MUSIC : mood * (bed ? BED : 1);
  fx.gain.setTargetAtTime(FX_LEVEL * (talking ? 0.1 : hushed ? HUSH_FX : 1), ctx.currentTime, 0.03);
  band.gain.setTargetAtTime(BAND_LEVEL * MUSIC[settings().music] * music, ctx.currentTime, 0.06);
}
export function setBed(on) { bed = on; levels(); }
export function hush(on) { hushed = on; levels(); }
function setTalking(on) { talking = on; levels(); }

const last = {};
export function play(name, n) {
  if (!ctx || ctx.state !== 'running' || !fx) return;
  const now = performance.now();
  if (now - (last[name] || 0) < 60) return;
  last[name] = now; fire(name, ctx, fx, ctx.currentTime + 0.005, n);
}
// A machine warming up: a held tone that climbs as amount goes from 0 to 1.
let hummer = null;
export function hum(on, amount = 0) {
  if (!on || !ctx || ctx.state !== 'running') { if (hummer) { const h = hummer; hummer = null; h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => h.all.forEach((o) => o.stop()), 400); } return; }
  if (!hummer) {
    const g = ctx.createGain(), all = [['triangle', 1, 0.5], ['sine', 2, 0.3], ['sawtooth', 1.005, 0.06]].map(([type, k, v]) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.k = k; a.gain.value = v; o.connect(a).connect(g); o.start(); return o; });
    g.gain.value = 0; g.connect(fx); hummer = { g, all };
  }
  hummer.g.gain.setTargetAtTime(0.1 + amount * 0.18, ctx.currentTime, 0.1);
  for (const o of hummer.all) o.frequency.setTargetAtTime((180 + amount * 200) * o.k, ctx.currentTime, 0.15);
}
onHold((h) => { if (h) hum(false); }); // it starts again by itself when the machine carries on
let joke = 0;
export const playFunny = () => play(FUNNY[joke++ % FUNNY.length]);

// The band plays on until told to stop; it rests while the app is hidden or paused.
let song = null, layers = 4, timer = null, step = 0, next = 0;
export function startMusic(name) {
  stopMusic(); if (!ctx) return;
  song = name; step = 0; layers = 4; mood = 1; levels(); next = ctx.currentTime + 0.12;
  timer = setInterval(() => {
    if (held() || ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.03;
    while (next < ctx.currentTime + 0.3) { if (MUSIC[settings().music]) playStep(ctx, band, song, step, next, layers); step++; next += SIXTEENTH; }
  }, 80);
}
export function stopMusic() { clearInterval(timer); timer = null; song = null; bed = hushed = false; if (ctx) hum(false); levels(); }
export function setMusic(howMany, loud = 1) { layers = howMany; mood = loud; levels(); }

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
    clip = { buf, range: trimRange(s, buf.sampleRate) || { start: 0, end: buf.duration }, gain: gainFor(s, buf.sampleRate) };
    decoded.set(blob, clip);
  }
  if (signal?.aborted) return;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = clip.buf; g.gain.value = clip.gain * balance(settings().balance).rec;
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
    u.lang = LANGS[lang].tts; u.rate = 0.8; u.pitch = 1.15; u.volume = balance(settings().balance).tts;
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.onend = u.onerror = done;
    signal?.addEventListener('abort', () => { speechSynthesis.cancel(); done(); }, { once: true });
    window.__keep = u; // Chrome can lose the end event if the utterance is garbage collected
    speechSynthesis.speak(u);
  });
}
// Says one word in one language. Never two at once; callers check `talking` or wait their turn.
// `only` forces one of the two voices, for comparing them in settings.
export async function say(id, lang, signal, only) {
  setTalking(true);
  document.dispatchEvent(new CustomEvent('say', { detail: { id, lang, on: true } }));
  try {
    const blob = only !== 'builtin' && recordings.get(recKey(id, lang));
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


// Listens through the microphone while both voices say the same words, and works out how far apart they are.
export async function compareVoices(words) {
  unlock();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), buf = new Float32Array(1024);
  an.fftSize = 1024; src.connect(an);
  let frames = [];
  const t = setInterval(() => { an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x; frames.push(Math.sqrt(e / 1024)); }, 20);
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await nap(700); frames = []; await nap(600);
    const room = levelOf(frames), heard = { builtin: [], recorded: [] };
    for (const { id, lang } of words) for (const which of ['builtin', 'recorded']) { frames = []; await say(id, lang, undefined, which); await nap(250); heard[which].push(levelOf(frames)); await nap(250); }
    return verdict(room, heard);
  } finally { clearInterval(t); stream.getTracks().forEach((k) => k.stop()); src.disconnect(); }
}
