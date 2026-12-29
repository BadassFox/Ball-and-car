import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, NUMBERS, COLORS, langsFor } from '../docs/js/words.js';
import { migrate } from '../docs/js/store.js';
import { emptyTurns, planVisit, planRide, oneTurn } from '../docs/js/turns.js';
import { trimRange, gainFor, levelOf, framesOf, balance, verdict, softCurve, SPEECH } from '../docs/js/audio-math.js';
import { encodeBackup, decodeBackup } from '../docs/js/backup.js';
import { Pit } from '../docs/js/flat/balls.js';
import { SONGS, SIXTEENTH, freq } from '../docs/js/music.js';
import { governor, LEVELS } from '../docs/js/quality.js';
import { Balls3 } from '../docs/js/balls3.js';
import { makeSum } from '../docs/js/gate.js';
import { readdirSync, readFileSync, statSync } from 'node:fs';


test('every word has both languages and its own id; numbers count to ten', () => {
  assert.equal(new Set(WORDS.map((w) => w.id)).size, 26);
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

test('ten colors, in both languages', () => {
  assert.deepEqual(COLORS.map((c) => `${c.id} ${c.ko}`), ['red 빨간색', 'blue 파란색', 'yellow 노란색', 'green 초록색', 'orange 주황색', 'purple 보라색', 'pink 분홍색', 'brown 갈색', 'black 검은색', 'white 하얀색']);
});
test('old settings gain the new colors but keep what was switched off', () => {
  const m = migrate({ lang: 'ko', on: ['red', 'blue', 'circle'] });
  for (const id of ['red', 'blue', 'circle', 'orange', 'white']) assert.ok(m.on.includes(id));
  for (const id of ['yellow', 'green', 'square']) assert.ok(!m.on.includes(id));
  assert.deepEqual(migrate({ ...m, on: ['red', 'blue'] }).on, ['red', 'blue']); // runs once only
});
test('a visit has 5 colors, the next has the other 5', () => {
  const on = COLORS.map((c) => c.id), a = planVisit(emptyTurns(), 'machine', on, ['en', 'ko'], 1), b = planVisit(a.state, 'machine', on, ['en', 'ko'], 1);
  assert.equal(a.list.length, 5);
  assert.deepEqual([...a.list, ...b.list].map((x) => x.id).sort(), [...on].sort());
});
test('said once: languages strictly take turns, also across visits and toys', () => {
  let s = emptyTurns(); const seq = [], on = COLORS.map((c) => c.id);
  for (const toy of ['machine', 'tower', 'machine', 'bowling']) { const v = planVisit(s, toy, on, ['en', 'ko'], 1); s = v.state; seq.push(...v.list.map((x) => x.langs[0])); }
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
});
test('said twice: English then Korean, swapped next visit', () => {
  const on = COLORS.map((c) => c.id), a = planVisit(emptyTurns(), 'garage', on, ['en', 'ko'], 2), b = planVisit(a.state, 'garage', on, ['en', 'ko'], 2);
  assert.ok(a.list.every((x) => x.langs.join() === 'en,ko')); assert.ok(b.list.every((x) => x.langs.join() === 'ko,en'));
});
test('one language, or few colors, still works', () => {
  assert.ok(planVisit(emptyTurns(), 'garage', ['red', 'blue'], ['ko'], 2).list.every((x) => x.langs.join() === 'ko,ko'));
  let s = emptyTurns(), prev; for (let i = 0; i < 6; i++) { const v = planVisit(s, 'tower', ['red', 'blue'], ['en', 'ko'], 1); s = v.state; assert.equal(v.list.length, 2); assert.notEqual(v.list[0].id, prev); prev = v.list[1].id; }
});
test('train ride swaps languages next time', () => {
  const a = planRide(emptyTurns(), ['en', 'ko'], ['circle', 'square']), b = planRide(a.state, ['en', 'ko'], ['circle']);
  assert.deepEqual([a.first, a.second, a.winding], ['en', 'ko', 'en']); assert.deepEqual([b.first, b.second, b.winding], ['ko', 'en', 'ko']);
});
test('a single word takes turns with everything else', () => {
  const a = oneTurn(emptyTurns(), ['en', 'ko'], 'yay'), b = oneTurn(a.state, ['en', 'ko'], 'ball');
  assert.deepEqual([a.lang, b.lang], ['en', 'ko']); assert.equal(oneTurn(b.state, ['ko'], 'car').lang, 'ko');
});
test('picture steps down only when it keeps struggling, and never back up', () => {
  const steps = [], g = governor(0, (l) => steps.push(l));
  for (let i = 0; i < 300; i++) g.frame(16); g.frame(200); for (let i = 0; i < 300; i++) g.frame(16);
  assert.deepEqual(steps, []);
  for (let i = 0; i < 2000; i++) g.frame(40);
  assert.deepEqual(steps, [1, 2, 3]); assert.equal(LEVELS.length, 4);
});
const pile = (n) => { const b = new Balls3(800); b.walls = { minX: -2, maxX: 2, minZ: -2, maxZ: 2, floor: 0 }; for (let i = 0; i < n; i++) b.add(((i * 7) % 13) / 4 - 1.5, 1 + i * 0.04, ((i * 5) % 11) / 4 - 1.3, 0.16, 'red'); return b; };
test('3D balls settle inside the walls without sinking into each other, quickly', () => {
  const b = pile(400); for (let i = 0; i < 16 * 60; i++) b.step(1 / 60);
  const p = b.pos; let deep = 0, fast = 0;
  const before = Float32Array.from(p); b.step(1 / 60); for (let i = 0; i < 1200; i++) fast = Math.max(fast, Math.abs(p[i] - before[i]) * 60);
  for (let i = 0; i < 400; i++) {
    const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    assert.ok(Math.abs(x) <= 1.85 && Math.abs(z) <= 1.85 && y >= 0.15, `${x} ${y} ${z}`);
    for (let j = 0; j < i; j++) if (Math.hypot(x - p[j * 3], y - p[j * 3 + 1], z - p[j * 3 + 2]) < 0.32 - 0.16 * 0.18) deep++;
  }
  assert.equal(deep, 0); assert.ok(fast < 0.05, `still moving ${fast}`);
  const t0 = performance.now(); for (let i = 0; i < 60; i++) { if (i % 10 === 0) b.kick(0, 0, 0, 3, 2); b.step(1 / 60); } assert.ok((performance.now() - t0) / 60 < 4, `${(performance.now() - t0) / 60} ms`);
});
test('3D balls: a kick pushes them away, blocks keep them out, one can be taken away', () => {
  const b = new Balls3(10); b.add(1, 0.2, 0, 0.2, 'red'); b.add(5, 0.2, 0, 0.2, 'blue'); assert.equal(b.kick(0, 0.2, 0, 2, 4), 1); b.step(1 / 60); assert.ok(b.pos[0] > 1.02);
  const c = new Balls3(10); c.blocks = [{ x: 0, y: 0.5, z: 0, w: 2, h: 1, d: 2 }]; c.add(0.1, 3, 0, 0.2, 'red'); for (let i = 0; i < 200; i++) c.step(1 / 60); assert.ok(c.pos[1] > 1.15);
  b.remove(0); assert.equal(b.count, 1); assert.ok(b.pos[0] > 4.9); assert.equal(b.color[0], 'blue');
});
test('the whole app is under 3 MB', () => {
  const size = readdirSync('docs', { recursive: true }).reduce((s, f) => s + (statSync(`docs/${f}`).isFile() ? statSync(`docs/${f}`).size : 0), 0); assert.ok(size < 3e6, `${size}`);
});
test('picture steps down on a device so slow that every frame looks like a pause', () => {
  const steps = [], g = governor(0, (l) => steps.push(l)); for (let i = 0; i < 400; i++) g.frame(250); assert.equal(steps.at(-1), 3);
});
