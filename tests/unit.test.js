import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, COLORS, SHAPES, lessonPool, pickPair, langsFor } from '../docs/js/words.js';
import { trimRange, gainFor } from '../docs/js/audio-math.js';
import { encodeBackup, decodeBackup } from '../docs/js/backup.js';
import { makeSum } from '../docs/js/gate.js';
import { readdirSync, readFileSync } from 'node:fs';

const all = [...COLORS, ...SHAPES].map((w) => w.id);

test('ten words, each in both languages', () => {
  assert.equal(WORDS.length, 10);
  for (const w of WORDS) assert.ok(w.en && w.ko, w.id);
});
test('language choice', () => {
  assert.deepEqual(langsFor('both'), ['en', 'ko']);
  assert.deepEqual(langsFor('ko'), ['ko']);
  assert.deepEqual(langsFor('nonsense'), ['en']);
});
for (const on of [all, ['red', 'blue'], ['red', 'blue', 'circle']]) {
  test(`choices are one ball, one car, never the same word: ${on}`, () => {
    let last;
    for (let i = 0; i < 3000; i++) {
      const pair = pickPair(lessonPool(on), last);
      assert.deepEqual(pair.map((l) => l.star).sort(), ['ball', 'car']);
      assert.notEqual(pair[0].word, pair[1].word);
      for (const l of pair) { assert.notEqual(l.word, last?.word); assert.ok(on.includes(l.color)); }
      last = pair[i % 2];
    }
  });
}
test('turned-off words are never taught', () => {
  const words = new Set(lessonPool(['red', 'blue', 'circle']).map((l) => l.word));
  assert.deepEqual([...words].sort(), ['ball', 'blue', 'car', 'circle', 'red']);
});
test('trim keeps the speech, drops the silence', () => {
  const s = new Float32Array(1000); s.fill(0.5, 400, 600);
  const r = trimRange(s, 1000);
  assert.ok(Math.abs(r.start - 0.32) < 1e-6 && Math.abs(r.end - 0.68) < 1e-6);
  assert.equal(trimRange(new Float32Array(100), 1000), null);
});
test('quiet recordings are lifted, within a limit', () => {
  assert.ok(Math.abs(gainFor([0.4, -0.2]) - 2.125) < 1e-6);
  assert.equal(gainFor([0.001]), 6);
  assert.equal(gainFor([0, 0]), 1);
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
