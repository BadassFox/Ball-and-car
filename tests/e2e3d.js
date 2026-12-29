// Drives the 3D scenes in Chromium with Android-like touch. Usage: node tests/e2e3d.js [part of a check's name]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const PORT = 9000 + Math.floor(Math.random() * 900);
const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const URL_ = `http://localhost:${PORT}/`;
mkdirSync('/tmp/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const only = process.argv[2];
let failed = 0;

const stub = (ms) => `(() => { window.log = []; window.errs = [];
  addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason?.stack || e.reason)));
  document.addEventListener('say', e => log.push({ ...e.detail, t: performance.now() })); let t; window.ph = [];
  addEventListener('DOMContentLoaded', () => { const a = document.getElementById('app'); new MutationObserver(() => { const n = a.dataset.phase; if (n && ph.at(-1)?.n !== n || n === 'word') if (!(ph.at(-1)?.n === n && performance.now() - ph.at(-1).t < 200)) ph.push({ n, t: performance.now() }); }).observe(a, { attributes: true, attributeFilter: ['data-phase'] }); });
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'en-US', localService: true }, { lang: 'ko_KR', localService: true }], speak(u) { t = setTimeout(() => u.onend?.(), ${ms}); }, cancel() { clearTimeout(t); } } });
  window.SpeechSynthesisUtterance = class { constructor(x) { this.text = x; } }; })();`;
async function open({ w = 412, h = 915, voice = 700, settings = {}, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(stub(voice)); if (init) await ctx.addInitScript(init);
  await ctx.addInitScript(`localStorage.getItem('settings') || localStorage.setItem('settings', '${JSON.stringify({ picture: 'light', colors10: true, ...settings })}')`);
  const p = await ctx.newPage(); await p.goto(URL_); await p.waitForSelector('body[data-ready]');
  return { ctx, p };
}
// A bare stage on the page, without a game.
const bare = (p, picture = 'light') => p.evaluate(async (pic) => { const app = document.getElementById('app'); app.innerHTML = ''; window.S = await import('./js/stage.js'); window.T = await import('./vendor/three.js'); window.st = S.openStage(app, pic); }, picture);
const phase = (p, name, timeout = 40000) => p.waitForFunction((n) => document.getElementById('app').dataset.phase === n, name, { timeout, polling: 30 });
const pairs = (log) => { const out = []; for (const e of log) e.on ? out.push({ ...e, len: null }) : (out.at(-1).len = e.t - out.at(-1).t); return out; };
// Counts pixels of a screenshot that pass a test, given as source text over r, g, b.
async function count(p, test, clip) {
  const png = (await p.screenshot(clip ? { clip } : {})).toString('base64');
  return p.evaluate(async ([b64, src]) => { const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, f = new Function('r', 'g', 'b', `return ${src}`); let n = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) n++; return n; }, [png, test]);
}
const jobs = [];
const check = (name, fn) => { if (!only || name.includes(only)) jobs.push([name, fn]); };
async function runAll(width) { // software drawing is slow, so only a few at once
  const left = [...jobs];
  await Promise.all(Array.from({ length: width }, async () => { for (let j; (j = left.shift());) { const t = Date.now(); try { await j[1](); console.log('ok   ', j[0], `${((Date.now() - t) / 1000).toFixed(0)}s`); } catch (e) { failed++; console.log('FAIL ', j[0], '\n      ', e.message.split('\n').slice(0, 8).join('\n       ')); } } }));
}

const redBox = (p) => p.evaluate(() => { st.reset(); const m = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.MeshLambertMaterial({ color: '#ff0000' })); m.position.y = 1; st.scene.add(m); st.cut({ from: [0, 1, 10], at: [0, 1, 0], fit: [4, 4] }); });
const RED = 'r > 120 && g < 80 && b < 80';
check('stage: draws, fits upright and sideways', async () => {
  const { ctx, p } = await open(); await bare(p); await redBox(p); await p.waitForTimeout(400);
  const a = await count(p, RED); assert.ok(a > 8000, `red ${a}`);
  await p.setViewportSize({ width: 915, height: 412 }); await p.waitForTimeout(500);
  const px = await p.evaluate(() => [-1, 1].map((x) => st.project([x, 1, 1]))); assert.ok(px[0].x > 0 && px[1].x < 915); assert.ok(await count(p, RED) > 8000);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('stage: hidden stops drawing', async () => {
  const { ctx, p } = await open(); await bare(p); await redBox(p);
  const n = await p.evaluate(async () => { const c = await import('./js/clock.js'); let n = 0; st.onFrame(() => n++); await new Promise((r) => setTimeout(r, 400)); const a = n; c.hold('hidden', true); await new Promise((r) => setTimeout(r, 100)); const b = n; await new Promise((r) => setTimeout(r, 1000)); const d = n; c.hold('hidden', false); await new Promise((r) => setTimeout(r, 400)); return [a, d - b, n - d]; });
  assert.ok(n[0] > 2); assert.equal(n[1], 0); assert.ok(n[2] > 2); await ctx.close();
});
check('stage: context lost and back', async () => {
  const { ctx, p } = await open(); await bare(p); await redBox(p); await p.waitForTimeout(300);
  await p.evaluate(() => { const x = document.querySelector('canvas.stage').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 500); });
  await p.waitForTimeout(3000); assert.ok(await count(p, RED) > 8000); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('stage: reset gives everything back', async () => {
  const { ctx, p } = await open(); await bare(p);
  const r = await p.evaluate(async () => { const nap = (n) => new Promise((r) => setTimeout(r, n)); const out = []; for (let i = 0; i < 4; i++) { st.reset(); for (let k = 0; k < 5; k++) st.scene.add(new T.Mesh(new T.SphereGeometry(1, 8, 8), new T.MeshLambertMaterial())); st.cut({ from: [0, 1, 10], at: [0, 1, 0], fit: [4, 4] }); await nap(300); out.push(st.stats().geometries); } return out; });
  assert.equal(r[1], r[3], r.join()); await ctx.close();
});

const word = async (id, lang, o = {}) => { const { ctx, p } = await open(o); await bare(p, o.pic); await p.evaluate(async ([id, lang]) => { const N = await import('./js/naming.js'); window.N = N; st.cut({ from: [0, 3, 10], at: [0, 1.5, 0], fit: [5, 5] }); await new Promise((r) => setTimeout(r, 300)); window.done = N.nameIt(st, id, lang, new AbortController().signal, { at: [0, 2.5, 0], height: 1.2 }); }, [id, lang]); return { ctx, p }; };
for (const [ms, lo, hi] of [[700, 2900, 3250], [4000, 5900, 6350]]) check(`word: a ${ms} ms voice starts at once and the word stays long enough`, async () => {
  const { ctx, p } = await word('red', 'en', { voice: ms }); await phase(p, 'gone');
  const { ph, log } = await p.evaluate(() => ({ ph, log })), at = (n) => ph.find((x) => x.n === n).t;
  assert.ok(log[0].t - at('word') < 100, `late ${log[0].t - at('word')}`); const d = at('gone') - at('word'); assert.ok(d >= lo && d <= hi, `stays ${d}`);
  assert.equal(log.length, 2); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
for (const [id, lang] of [['red', 'ko'], ['yellow', 'en']]) check(`word: turning the device keeps ${id}.${lang} on screen`, async () => {
  const { ctx, p } = await word(id, lang); await phase(p, 'turn');
  for (const [w, h] of [[412, 915], [915, 412]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600);
    const b = await p.evaluate(() => { const g = st.scene.getObjectByName('word'), xs = [], ys = []; g.updateWorldMatrix(true, true); const s = g.userData; for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = st.project(g.localToWorld(new T.Vector3((x * s.width) / 2, (y * s.height) / 2, 0)).toArray()); xs.push(q.x); ys.push(q.y); } return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; });
    assert.ok(b[0] >= w * 0.04 && b[1] <= w * 0.96 && b[2] >= h * 0.04 && b[3] <= h * 0.96, `${w}x${h} ${b.map(Math.round)}`); assert.ok(b[3] - b[2] > 30);
    await p.screenshot({ path: `/tmp/shots/word-${id}-${w}.png` });
  }
  await phase(p, 'gone'); assert.equal((await p.evaluate('log')).length, 2); await ctx.close();
});
check('word: white can be read on white', async () => {
  const { ctx, p } = await word('white', 'en'); await phase(p, 'turn'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/shots/word-white.png' });
  const n = await count(p, 'r < 153 && g < 153 && b < 153', { x: 20, y: 200, width: 372, height: 500 }); assert.ok(n > 200, `${n}`); await ctx.close();
});

check('models: all render', async () => {
  const { ctx, p } = await open({ w: 1400, h: 900 }); await bare(p);
  const r = await p.evaluate(async () => {
    const M = await import('./js/models.js'), ids = Object.keys(M.PALETTE), all = [];
    const put = (n, g, x, z) => { const b = new T.Box3().setFromObject(g); all.push([n, +b.min.y.toFixed(3), +(b.max.y - b.min.y).toFixed(2)]); g.position.x += x; g.position.z += z; st.scene.add(g); };
    for (let i = 0; i < 5; i++) { put(`gray${i}`, M.vehicle(st, i), i * 3 - 7.5, -3.4); const v = M.vehicle(st, i); v.paint(M.PALETTE[ids[i]], 0); v.rotation.y = -0.5; put(`vehicle${i}`, v, i * 3 - 7.5, -0.6); }
    ids.forEach((id, i) => { const g = M.pin(st, id); g.rotation.y = -Math.PI / 2 + 0.2; put(`pin ${id}`, g, i * 1.5 - 8, 2.4); });
    const c = M.cart(st); c.rotation.y = Math.PI; put('cart', c, 7.5, -3.4); put('engine0', M.engine(st, 0), -6, 5.2); put('wagon0', M.wagon(st, 0), -3, 5.2); put('engine1', M.engine(st, 1), 1, 5.2); put('wagon1', M.wagon(st, 1), 4, 5.2); put('tree', M.tree(), 7.4, 0); put('house', M.house('blue'), 8.4, 3.6);
    st.cut({ from: [0, 9, 14], at: [0, 0.8, 0.6], fit: [20, 10] }); return all;
  });
  await p.waitForTimeout(1200); await p.screenshot({ path: '/tmp/shots/models.png' });
  for (const [n, base, tall] of r) { assert.ok(Math.abs(base) < 0.03, `${n} base ${base}`); assert.ok(tall > 0.5 && tall < 5, `${n} tall ${tall}`); }
  const tri = await p.evaluate(() => { let n = 0; st.scene.traverse((o) => { if (o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; }); console.log('      triangles', Math.round(tri)); assert.ok(tri < 160000, `${tri}`);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});

// Starts one scene by itself on a bare stage; errors land in window.errs, the end in window.ended.
async function scene(name, o = {}) {
  const { ctx, p } = await open(o); await bare(p, o.pic);
  await p.evaluate(async (n) => { const m = await import(`./js/scenes/${n}.js`), { Stopped } = await import('./js/clock.js'), root = document.getElementById('app'); root.dataset.scene = n; window.stop = new AbortController(); window.io = { root, onTap() {}, kind: '3d' }; root.addEventListener('pointerdown', (e) => io.onTap(e.clientX, e.clientY)); m.run(st, stop.signal, io).then(() => { window.ended = true; }, (e) => { if (!(e instanceof Stopped)) errs.push(String(e.stack)); }); }, name);
  return { ctx, p };
}
const tap = (p, x, y) => p.evaluate(([x, y]) => document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y })), [x, y]);
const mash = (p) => p.evaluate(() => { let i = 0; window.masher = setInterval(() => { i++; document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: innerWidth * (0.08 + ((i * 37) % 85) / 100), clientY: innerHeight * (0.08 + ((i * 53) % 85) / 100) })); }, 100); });
// Waits for the i-th phase of a list, counting repeats of the same name.
const reach = (p, phases, i, timeout) => p.waitForFunction(([n, k]) => ph.filter((x) => x.n === n).length >= k, [phases[i], phases.slice(0, i + 1).filter((n) => n === phases[i]).length], { timeout, polling: 30 });
// The shared promises: phases in order, the word on time, one saying per naming, nothing cut short by wild tapping.
function contract(name, { phases, late, says, before = 0, colors = ['red', 'blue'], timeout = 60000 }) {
  check(`${name}: phases, timing and words`, async () => {
    const { ctx, p } = await scene(name, { settings: { on: colors } });
    for (const [i, n] of phases.entries()) { await reach(p, phases, i, timeout); await p.waitForTimeout(n === 'word' ? 700 : n === 'gone' ? 0 : 900); await p.screenshot({ path: `/tmp/shots/${name}-${i}-${n}.png` }); }
    await p.waitForFunction(() => window.ended, null, { timeout }); const r = await p.evaluate(() => ({ ph, log, errs })); assert.deepEqual(r.errs, []);
    const names = r.ph.map((x) => x.n), one = names.slice(0, names.lastIndexOf('gone') + 1); assert.deepEqual(names.filter((n) => phases.includes(n)).slice(0, phases.length), phases, one.join());
    const t = r.ph.find((x) => x.n === 'word').t - r.ph[0].t; assert.ok(t > late * 850 && t < late * 1150, `word after ${t}`);
    assert.equal(r.log.filter((e) => e.on && colors.includes(e.id)).length, says * colors.length); await ctx.close();
  });
  check(`${name}: wild tapping cuts no word`, async () => {
    const { ctx, p } = await scene(name, { w: 915, h: 412, settings: { on: colors } }); await mash(p);
    for (const [i, n] of phases.entries()) { await reach(p, phases, i, timeout); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/shots/${name}-${i}-${n}-wide.png` }); }
    await p.waitForFunction(() => window.ended, null, { timeout }); const r = await p.evaluate(() => ({ log, errs })); assert.deepEqual(r.errs, []);
    const w = pairs(r.log); assert.equal(w.filter((e) => colors.includes(e.id)).length, says * colors.length); for (const [i, e] of w.entries()) { assert.ok(e.len >= 690, `${e.id} ${e.len}`); if (i) assert.ok(e.t >= w[i - 1].t + w[i - 1].len - 1, 'overlap'); }
    await ctx.close();
  });
}

//--- scenes
contract('machine', { phases: ['enter', 'load', 'hush', 'flood', 'word', 'turn', 'gone'], late: 20, says: 1 });
check('machine: the tube is full at once and taps hurry it', async () => {
  const { ctx, p } = await scene('machine', { settings: { on: ['red', 'blue'] } }); await p.waitForTimeout(700); await p.screenshot({ path: '/tmp/shots/machine-start.png' });
  assert.ok(await p.evaluate(() => st.scene.getObjectByName('tube').userData.balls >= 80)); const id = await p.evaluate(() => document.getElementById('app').dataset.word); assert.ok(await count(p, id === 'red' ? 'r > 150 && g < 100 && b < 110' : 'b > 150 && r < 110') > 1500);
  await phase(p, 'load'); for (let i = 0; i < 20; i++) { await tap(p, 200, 500); await p.waitForTimeout(50); } await phase(p, 'flood');
  const d = await p.evaluate(() => ph.find((x) => x.n === 'flood').t - ph.find((x) => x.n === 'load').t); assert.ok(d < 7000, `${d}`); await ctx.close();
});
contract('tower', { phases: ['enter', 'hit', 'roll', 'line', 'word', 'turn', 'gone'], late: 26, says: 1, timeout: 90000 });
check('tower: a tap swings the mallet at once and six balls line up', async () => {
  const { ctx, p } = await scene('tower', { settings: { on: ['red', 'blue'] } }); await phase(p, 'hit'); await p.waitForTimeout(700);
  const d = await p.evaluate(async () => { const a = +document.getElementById('app').dataset.swings || 0, t = performance.now(); while ((+document.getElementById('app').dataset.swings || 0) === a) { document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 300 })); await new Promise((r) => setTimeout(r, 10)); if (performance.now() - t > 3000) break; } return performance.now() - t; });
  assert.ok(d < 100, `${d}`); await mash(p); await phase(p, 'word');
  const row = await p.evaluate(() => { const b = []; st.scene.traverse((o) => { if (o.name === 'rolled') b.push([o.position.x, o.position.z]); }); return b; });
  assert.equal(row.length, 6); assert.ok(row.every((b) => Math.abs(b[1] - row[0][1]) < 0.02)); assert.equal(new Set(row.map((b) => b[0].toFixed(1))).size, 6); await ctx.close();
});
contract('garage', { phases: ['parade', 'enter', 'load', 'word', 'burst', 'word', 'leave'], late: 16, says: 2, timeout: 90000 });
check('garage: gray goes in, color comes out, both languages are said', async () => {
  const { ctx, p } = await scene('garage', { settings: { on: ['red', 'blue'] } }); const hex = () => p.evaluate(() => st.scene.getObjectByName('now').body.color.getHexString());
  await phase(p, 'enter', 60000); assert.equal(await hex(), 'a9b0ba'); await phase(p, 'burst', 60000); await p.waitForTimeout(600); const id = await p.evaluate(() => document.getElementById('app').dataset.word); assert.equal(await hex(), id === 'red' ? 'ef2d3c' : '1f7cf2');
  await phase(p, 'leave', 60000); const said = await p.evaluate((id) => log.filter((e) => e.on && e.id === id).map((e) => e.lang), id); assert.deepEqual([...said].sort(), ['en', 'ko']); await ctx.close();
});
check('garage: five colors use five different vehicles', async () => {
  const { ctx, p } = await scene('garage'); await phase(p, 'enter', 60000); assert.deepEqual(await p.evaluate(() => { const k = []; st.scene.traverse((o) => { if (o.body && 'kind' in o) k.push(o.kind); }); return k.sort(); }), [0, 1, 2, 3, 4]); await ctx.close();
});
contract('bowling', { phases: ['parade', 'word', 'bowl', 'crash', 'animal', 'reset'], late: 6, says: 1, timeout: 90000 });
check('bowling: the animal matches the color and an early tap waits for the word', async () => {
  const { ctx, p } = await scene('bowling', { settings: { on: ['green', 'pink'] } }); await phase(p, 'word'); await p.waitForTimeout(300); await tap(p, 200, 500); await phase(p, 'animal');
  const r = await p.evaluate(() => ({ big: st.scene.getObjectByName('big').colorId, word: document.getElementById('app').dataset.word, ph })), at = (n) => r.ph.find((x) => x.n === n).t;
  assert.equal(r.big, r.word); assert.ok(at('bowl') >= at('gone')); assert.ok(at('bowl') - at('gone') < 250, `${at('bowl') - at('gone')}`); await ctx.close();
});
contract('houses', { phases: ['row', 'word', 'enter', 'load', 'word', 'lights', 'leave'], late: 7, says: 2, timeout: 90000 });
check('houses: earlier balls stay on the floor within the limit', async () => {
  const { ctx, p } = await scene('houses', { settings: { on: ['red', 'blue', 'green'] } }); await p.waitForFunction(() => ph.filter((x) => x.n === 'load').length === 3, null, { timeout: 100000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const b = st.scene.getObjectByName('balls').userData.sim; return { n: b.count, max: b.max, kinds: new Set(b.color).size, low: [...b.color].filter((c, i) => b.pos[i * 3 + 1] < 1).length }; }); assert.equal(r.kinds, 3); assert.ok(r.n <= r.max); assert.ok(r.low > r.max * 0.4, JSON.stringify(r)); await ctx.close();
});
const rideOk = (r, voice) => {
  assert.deepEqual(r.errs, []); const w = pairs(r.log), n = w.filter((e) => /^n\d+$/.test(e.id)); assert.equal(n.length, 30, `${n.length}`);
  for (const [i, e] of n.entries()) { assert.equal(e.id, n[i % 10].id); assert.equal(e.lang, n[i - (i % 10)].lang); assert.ok(e.len >= voice - 10, `cut ${e.len}`); if (i % 10) { const g = e.t - n[i - 1].t; assert.ok(g > 1900 && g < 2300, `beat ${g}`); } }
  assert.notEqual(n[0].lang, n[10].lang); for (const [i, e] of w.entries()) if (i) assert.ok(e.t >= w[i - 1].t + w[i - 1].len - 1, 'overlap'); return w.filter((e) => !n.includes(e)).map((e) => e.id).sort();
};
check('train: thirty numbers on the beat, then the shapes', async () => {
  const phases = ['enter', 'count', 'tunnel', 'again', 'winding', 'shapes']; const { ctx, p } = await scene('train');
  for (const [i, n] of phases.entries()) { await reach(p, phases, i, 60000); await p.waitForTimeout(n === 'enter' ? 3000 : 2600); await p.screenshot({ path: `/tmp/shots/train-${i}-${n}.png` }); }
  await p.waitForFunction(() => window.ended, null, { timeout: 60000 }); assert.deepEqual(rideOk(await p.evaluate(() => ({ log, errs })), 700), ['circle', 'square', 'triangle']); await ctx.close();
});
check('train: a long voice is never cut, even with wild tapping', async () => {
  const { ctx, p } = await scene('train', { w: 915, h: 412, voice: 1500, settings: { on: ['red', 'blue', 'circle'] } }); await mash(p); const phases = ['enter', 'count', 'tunnel', 'again', 'winding', 'shapes'];
  for (const [i, n] of phases.entries()) { await reach(p, phases, i, 60000); await p.waitForTimeout(2600); await p.screenshot({ path: `/tmp/shots/train-${i}-${n}-wide.png` }); }
  await p.waitForFunction(() => window.ended, null, { timeout: 60000 }); assert.deepEqual(rideOk(await p.evaluate(() => ({ log, errs })), 1500), ['circle']); await ctx.close();
});
check('train: a tap opens the next block early without saying it', async () => {
  const { ctx, p } = await scene('train', { w: 915, h: 412 }); await phase(p, 'count'); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => { const said = log.length, b = st.scene.getObjectByName('load 2'), q = st.project(b.getWorldPosition(new T.Vector3()).toArray()), t = performance.now(); document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x, clientY: q.y })); while (!b.userData.open && performance.now() - t < 1000) await new Promise((r) => setTimeout(r, 5)); const ms = performance.now() - t; await new Promise((r) => setTimeout(r, 300)); return { ms, more: log.slice(said).filter((e) => e.on && e.id !== 'n1' && e.id !== 'n2').length, x: q.x }; });
  assert.ok(r.ms < 100, JSON.stringify(r)); assert.equal(r.more, 0); await ctx.close();
});
// Where something in the scene is on the screen, found by its name.
const spot = (p, name, up = 0) => p.evaluate(([n, up]) => { const o = st.scene.getObjectByName(n), v = o.getWorldPosition(new T.Vector3()); v.y += up; return st.project(v.toArray()); }, [name, up]);
const named = (p, name) => p.evaluate((n) => { let k = 0; st.scene.traverse((o) => { if (o.name === n) k++; }); return k; }, name);
for (const [name, at, x, y] of [['machine', 'enter', 60, 860], ['tower', 'line', 30, 120], ['garage', 'parade', 60, 100], ['bowling', 'bowl', 40, 100], ['houses', 'row', 200, 60], ['train', 'count', 30, 60], ['train', 'winding', 30, 80]]) check(`taps: an empty spot in ${name} (${at}) drops a bouncing ball under the finger`, async () => {
  const { ctx, p } = await scene(name, { settings: { on: ['red', 'blue'] } }); await phase(p, at, 90000); await p.waitForTimeout(300); assert.equal(await named(p, 'toss'), 0);
  await tap(p, x, y); assert.equal(await named(p, 'toss'), 1); const s = await spot(p, 'toss'); assert.ok(Math.hypot(s.x - x, s.y - y) < 60, JSON.stringify(s)); await p.waitForTimeout(350); await p.screenshot({ path: `/tmp/shots/toss-${name}-${at}.png` });
  for (let i = 0; i < 40; i++) await tap(p, x, y); assert.ok(await named(p, 'toss') <= 12); await p.waitForFunction(() => !st.scene.getObjectByName('toss'), null, { timeout: 9000 }); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('tower: taps make rolling balls jump, send extra balls and never change the six', async () => {
  const { ctx, p } = await scene('tower', { settings: { on: ['red', 'blue'] } }); await phase(p, 'roll'); await p.waitForTimeout(2600);
  const up = await p.evaluate(async () => { const b = []; st.scene.traverse((o) => { if (o.name === 'rolled' && !o.userData.home) b.push(o); }); const o = b.sort((a, c) => c.position.z - a.position.z)[0], q = st.project(o.position.toArray()); document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x, clientY: q.y })); let best = 0; for (let i = 0; i < 30; i++) { best = Math.max(best, o.userData.lift || 0); await new Promise((r) => setTimeout(r, 30)); } return best; }); assert.ok(up > 0.5, `${up}`);
  const t = await p.evaluate(() => st.project([0, 1.4, 0.7])); await tap(p, t.x, t.y); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/shots/tower-extra.png' });
  let most = 0; for (let i = 0; i < 40; i++) { await tap(p, t.x + (i % 5) * 12 - 24, t.y - (i % 7) * 14); most = Math.max(most, await named(p, 'extra')); } assert.ok(most >= 3 && most <= 10, `${most}`);
  await phase(p, 'word', 60000); assert.equal(await named(p, 'rolled'), 6); await phase(p, 'enter', 30000); assert.equal(await named(p, 'extra'), 0); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('garage: a car does a hop, a wheelie and a spin, and ends as it began', async () => {
  const { ctx, p } = await scene('garage', { settings: { on: ['red', 'blue'] } }); await phase(p, 'parade'); await p.waitForTimeout(5200); const seen = [];
  for (let i = 0; i < 3; i++) { seen.push(await p.evaluate(async () => { let v; st.scene.traverse((o) => { if (o.body && 'kind' in o && (!v || o.position.x < v.position.x)) v = o; }); const q = st.project([v.position.x, 0.9, 0.4]); document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x, clientY: q.y })); window.car = v; return v.userData.trick; })); await p.waitForTimeout(i ? 380 : 200); await p.screenshot({ path: `/tmp/shots/trick-${seen.at(-1)}.png` }); await p.waitForFunction(() => { const o = car.children[0]; return o.position.y === 0 && o.rotation.y === 0 && o.rotation.z === 0; }, null, { polling: 30, timeout: 8000 }); }
  assert.deepEqual(seen, ['hop', 'wheelie', 'spin']); const g = await p.evaluate(() => { const o = car.children[0]; return [o.position.y, o.rotation.y % (Math.PI * 2), o.rotation.z].map((x) => Math.abs(x)); }); assert.ok(g.every((x) => x < 0.03), g.join()); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('garage: tapping the garage makes the balls inside jump, and none get out', async () => {
  const { ctx, p } = await scene('garage', { settings: { on: ['red', 'blue'] } }); await phase(p, 'load', 60000); await p.waitForTimeout(2600);
  const r = await p.evaluate(async () => { const s = st.scene.getObjectByName('balls').userData.sim, fast = () => { let m = 0; for (let i = 0; i < s.count; i++) if (s.pos[i * 3 + 1] < 2) m = Math.max(m, (s.pos[i * 3 + 1] - s.old[i * 3 + 1]) * 120); return m; }; const a = fast(), q = st.project([-2.1, 3.6, 1.4]); document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x, clientY: q.y })); const b = fast(); for (let i = 0; i < 12; i++) { document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x, clientY: q.y })); await new Promise((r) => setTimeout(r, 90)); } let out = 0; for (let i = 0; i < s.count; i++) if (Math.abs(s.pos[i * 3]) > 2.4 || Math.abs(s.pos[i * 3 + 2]) > 1.7) out++; return { a, b, out }; });
  assert.ok(r.b > r.a + 1.5, JSON.stringify(r)); assert.equal(r.out, 0); await ctx.close();
});
//--- end of scenes
const ORDER = ['machine', 'tower', 'garage', 'bowling', 'houses', 'train'];
check('show: home has six pictures, all on screen both ways', async () => {
  const { ctx, p } = await open();
  for (const [w, h] of [[412, 915], [915, 412], [1280, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/shots/home-${w}.png` });
    const r = await p.evaluate(() => [...document.querySelectorAll('.pick')].map((e) => { const b = e.firstElementChild.getBoundingClientRect(); return [e.dataset.go, b.left, b.top, b.right, b.bottom]; }));
    assert.deepEqual(r.map((x) => x[0]), ORDER); for (const [n, l, t, rr, b] of r) assert.ok(l >= 0 && t >= 0 && rr <= w && b <= h && b - t > 60, `${n} at ${w}: ${[l, t, rr, b].map(Math.round)}`);
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(r[i][1] >= r[j][3] || r[i][3] <= r[j][1] || r[i][2] >= r[j][4] || r[i][4] <= r[j][2], 'overlap');
  }
  await ctx.close();
});
check('show: scenes follow on, wrap round, and cheer once between', async () => {
  const { ctx, p } = await open({ voice: 100, settings: { pace: 'quick', on: ['red', 'blue', 'circle'] } }); await p.evaluate(() => { window.seen = []; const a = document.getElementById('app'); new MutationObserver(() => { if (a.dataset.scene && seen.at(-1) !== a.dataset.scene) seen.push(a.dataset.scene); }).observe(a, { attributes: true }); });
  await p.tap('[data-go=houses]'); await p.waitForFunction(() => window.seen.length >= 3, null, { timeout: 170000 });
  const r = await p.evaluate(() => ({ seen, yay: log.filter((e) => e.on && e.id === 'yay').length, errs })); assert.deepEqual(r.seen.slice(0, 3), ['houses', 'train', 'machine']); assert.equal(r.yay, 2); assert.deepEqual(r.errs, []); await ctx.close();
});
check('show: no 3D on the device falls back to three flat games', async () => {
  await Promise.all(['machine', 'garage', 'train'].map(async (g) => {
    const { ctx, p } = await open({ init: "const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl2' ? null : g.call(this, k, ...a); };" });
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.pick')].map((e) => e.dataset.go)), ['machine', 'garage', 'train']); if (g === 'machine') await p.screenshot({ path: '/tmp/shots/home-flat.png' });
    await p.tap(`[data-go=${g}]`); await phase(p, g === 'train' ? 'count' : 'turn', 40000); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/shots/flat-${g}.png` }); assert.equal(await p.locator('canvas.stage').count(), 0); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
  }));
});
check('show: Light picture starts at the lightest level', async () => {
  const { ctx, p } = await open(); await p.tap('[data-go=tower]'); await phase(p, 'enter'); assert.equal(await p.evaluate(async () => (await import('./js/stage.js')).current().level), 3); await ctx.close();
});
check('show: a lost picture starts the scene again', async () => {
  const { ctx, p } = await open(); await p.tap('[data-go=tower]'); await phase(p, 'hit'); await p.evaluate(() => { document.querySelector('canvas.stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }); await phase(p, 'enter', 8000); await phase(p, 'hit', 8000);
  assert.equal(await p.locator('canvas.stage').count(), 1); assert.equal(await p.getAttribute('#app', 'data-scene'), 'tower'); assert.ok(await count(p, 'r > 200 && g > 120 && b < 180') > 3000); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
for (const [picture, times] of [['light', 20], ['auto', 6]]) check(`show: coming and going ${times} times leaks nothing (${picture})`, async () => {
  const { ctx, p } = await open({ w: 300, h: 400, settings: { picture } }); const r = await p.evaluate(async (times) => {
    const S = await import('./js/stage.js'), show = await import('./js/show.js'), app = document.getElementById('app'), nap = (n) => new Promise((r) => setTimeout(r, n)), out = [];
    for (let i = 0; i < times; i++) { app.innerHTML = ''; const g = show.start(app, 'tower'); while (app.dataset.phase !== 'enter') await nap(20); await nap(500); out.push(S.current().stats()); g.stop(); delete app.dataset.phase; await nap(30); }
    return { out, canvases: document.querySelectorAll('canvas').length }; }, times);
  assert.ok(Math.abs(r.out.at(-1).geometries - r.out[1].geometries) <= 1, JSON.stringify([r.out[1], r.out.at(-1)])); assert.equal(r.out.at(-1).textures, r.out[1].textures); assert.equal(r.canvases, 0); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});

check('show: a picture lost while hidden, and never given back, starts again on return', async () => {
  const { ctx, p } = await open(); await p.tap('[data-go=tower]'); await phase(p, 'hit');
  await p.evaluate(async () => { const c = await import('./js/clock.js'); window.vis = (h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); c.hold('hidden', h); }; vis(true); document.querySelector('canvas.stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
  await p.waitForTimeout(2500); await p.evaluate(() => { ph.length = 0; vis(false); }); await phase(p, 'enter', 3000); await phase(p, 'hit', 8000); assert.ok(await count(p, 'r > 200 && g > 120 && b < 180') > 3000); await ctx.close();
});
check('machine: the hum stops while the settings are open', async () => {
  const { ctx, p } = await open(); await p.evaluate(() => { window.hums = []; const s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { if (this.k) hums.push(this); return s.apply(this, a); }; const e = OscillatorNode.prototype.stop; OscillatorNode.prototype.stop = function (...a) { window.hums = hums.filter((o) => o !== this); return e.apply(this, a); }; });
  await p.tap('[data-go=machine]'); await phase(p, 'load'); await p.waitForFunction(() => hums.length > 0, null, { timeout: 5000 });
  await p.evaluate(async () => (await import('./js/clock.js')).hold('panel', true)); await p.waitForTimeout(700); assert.equal(await p.evaluate('hums.length'), 0);
  await p.evaluate(async () => (await import('./js/clock.js')).hold('panel', false)); await p.waitForFunction(() => hums.length > 0, null, { timeout: 2000 }); await ctx.close();
});
check('bowling: animals already shown are given back', async () => {
  const { ctx, p } = await scene('bowling', { settings: { on: ['red', 'blue', 'green'] } }); const n = [];
  for (let i = 1; i <= 3; i++) { await p.waitForFunction((i) => ph.filter((x) => x.n === 'reset').length >= i, i, { timeout: 60000 }); await p.waitForTimeout(700); n.push(await p.evaluate(() => st.stats().geometries)); } assert.equal(n[2], n[1], n.join()); await ctx.close();
});

await runAll(3);
await browser.close(); server.kill(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
