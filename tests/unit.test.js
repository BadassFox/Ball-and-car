import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, NUMBERS, round, langsFor } from '../docs/js/words.js';
import { trimRange, gainFor, levelOf, framesOf, balance, verdict, softCurve, SPEECH } from '../docs/js/audio-math.js';
import { encodeBackup, decodeBackup } from '../docs/js/backup.js';
import { Pit } from '../docs/js/balls.js';
import { SONGS, SIXTEENTH, freq } from '../docs/js/music.js';
import { makeSum } from '../docs/js/gate.js';
import { readdirSync, readFileSync } from 'node:fs';


test('every word has both languages and its own id; numbers count to ten', () => {
  assert.equal(new Set(WORDS.map((w) => w.id)).size, 20);
  assert.deepEqual(NUMBERS.map((w) => w.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // recordings already on devices are stored under these ids
  for (const id of ['red', 'blue', 'yellow', 'green', 'circle', 'square', 'triangle', 'ball', 'car', 'yay']) assert.ok(WORDS.some((w) => w.id === id), id);
  for (const w of WORDS) assert.ok(w.en && w.ko, w.id);
});
test('language choice', () => {
  assert.deepEqual(langsFor('both'), ['en', 'ko']);
  assert.deepEqual(langsFor('ko'), ['ko']);
  assert.deepEqual(langsFor('nonsense'), ['en']);
});
test('a round has each color that is on, once, and does not repeat the last one first', () => {
  for (let i = 0; i < 500; i++) {
    const r = round(['red', 'green', 'blue', 'circle'], 'green').map((c) => c.id);
    assert.notEqual(r[0], 'green'); assert.deepEqual([...r].sort(), ['blue', 'green', 'red']);
  }
});
test('balls stay on screen, settle, do not sink into each other, and are quick to work out', () => {
  const p = new Pit(); p.box = { l: 0, r: 412, t: -900, b: 850 };
  for (let i = 0; i < 180; i++) p.add(40 + (i % 5) * 26, 300 - i * 6, 12, 'red', 300, 500);
  const t0 = performance.now(); for (let i = 0; i < 1200; i++) { if (i % 60 === 0 && i < 600) p.kick(200, 800, 120, 900); p.step(); } const ms = (performance.now() - t0) / 1200;
  let deep = 0;
  for (const a of p.items) { assert.ok(a.x >= 11.9 && a.x <= 400.1 && a.y <= 838.1 && Number.isFinite(a.y)); for (const b of p.items) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 24 * 0.75) deep++; }
  assert.ok(deep < 12, `overlaps ${deep}`); assert.ok(ms < 2, `${ms} ms a step`);
  p.floor = false; for (let i = 0; i < 240; i++) p.step(); assert.equal(p.items.length, 0);
});
test('trim keeps the speech, drops the silence', () => {
  const s = new Float32Array(1000); s.fill(0.5, 400, 600);
  const r = trimRange(s, 1000);
  assert.ok(Math.abs(r.start - 0.32) < 1e-6 && Math.abs(r.end - 0.68) < 1e-6);
  assert.equal(trimRange(new Float32Array(100), 1000), null);
});
const talk = (vol, spike = 0) => Float32Array.from({ length: 16000 }, (_, i) => (i > 4000 && i < 11000 ? vol * Math.sin(i * 0.2) : 0.0004 * Math.sin(i)) + (i === 2000 ? spike : 0));
test('recordings made near, far, or with a click in them all end up equally loud', () => {
  for (const s of [talk(0.8), talk(0.05), talk(0.2), talk(0.2, 0.95)]) { const out = levelOf(framesOf(s, 16000)) * gainFor(s, 16000); assert.ok(Math.abs(out / SPEECH - 1) < 0.1, `${out}`); }
  assert.equal(gainFor(new Float32Array(16000), 16000), 1);
});
test('balance moves the recordings first, then the built-in voice, by the right amount', () => {
  for (const db of [-15, -6, 0, 5, 12, 18]) { const b = balance(db); assert.ok(Math.abs(20 * Math.log10(b.rec / b.tts) - db) < 1e-6); assert.ok(b.tts <= 1 && b.rec <= 2); }
  const c = softCurve(); assert.ok(Math.max(...c) < 1 && Math.abs(c[1024 + 128] - 0.5) < 0.01);
});
test('listening finds the difference between the voices, or says it cannot tell', () => {
  assert.ok(Math.abs(verdict(0.001, { builtin: [0.1, 0.1], recorded: [0.05, 0.05] }) - 6.02) < 0.05);
  assert.equal(verdict(0.05, { builtin: [0.06], recorded: [0.06] }), null);
});
test('backup round trip', async () => {
  const bytes = Uint8Array.from({ length: 20000 }, (_, i) => i % 256);
  const [r] = decodeBackup(await encodeBackup([{ key: 'red.ko', blob: new Blob([bytes], { type: 'audio/webm' }) }]));
  assert.equal(r.key, 'red.ko');
  assert.deepEqual(new Uint8Array(await r.blob.arrayBuffer()), bytes);
});
test('bad backup files are refused', () => {
  for (const t of ['', 'hello', '{}', '{"app":"car-learning-app","recordings":[]}', '{"app":"car-learning-app","recordings":[{"key":"evil","data":"","type":"audio/webm"}]}'])
    assert.throws(() => decodeBackup(t));
});
test('sum answers always need two digits', () => {
  for (let i = 0; i < 500; i++) { const s = makeSum(); assert.ok(s.a + s.b === s.answer && s.answer >= 11 && s.answer <= 18); }
});
test('offline list names every app file', () => {
  const sw = readFileSync('docs/sw.js', 'utf8');
  for (const f of readdirSync('docs', { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && !['sw.js', '.nojekyll'].includes(d.name)))
    assert.ok(sw.includes(`'${(f.parentPath + '/' + f.name).replace('docs/', '')}'`), f.name);
});
test('every song is whole: four bars a part, all notes and chords playable, 120 beats a minute', () => {
  assert.equal(SIXTEENTH * 4, 0.5);
  for (const [name, song] of Object.entries(SONGS)) for (const k of song.order) {
    const p = song.parts[k]; assert.equal(p.chords.length, 4, name); assert.equal(p.tune.length, 32, `${name} ${k}`);
    for (const n of p.tune) if (n !== '.') assert.ok(freq(n) > 200 && freq(n) < 1800, n);
  }
  assert.ok(Math.abs(freq('A4') - 440) < 1e-9 && Math.abs(freq('Bb4') - 466.16) < 0.01);
});
