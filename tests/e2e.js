// Drives the real screens in Chromium with Android-like touch. Usage: node tests/e2e.js
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const PORT = 8100 + Math.floor(Math.random() * 800);
const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const URL_ = `http://localhost:${PORT}/`;
mkdirSync('/tmp/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=user-gesture-required'] });
const only = process.argv[2];
let failed = 0;

// Stand-in voice: each word takes 700ms, and every say event is logged with its time.
const stub = (mode) => `(() => { window.log = []; window.errs = [];
  addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
  document.addEventListener('say', e => log.push({ ...e.detail, t: performance.now() }));
  const mode = '${mode}'; let t;
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => mode === 'nokorean' ? [{ lang: 'en-US', localService: true }] : [{ lang: 'en-US', localService: true }, { lang: 'ko_KR', localService: true }],
    speak(u) { window.spoken = (window.spoken || []).concat(u.text); if (mode !== 'silent') t = setTimeout(() => u.onend?.(), 700); }, cancel() { clearTimeout(t); } } });
  window.SpeechSynthesisUtterance = class { constructor(x) { this.text = x; } }; })();`;
async function open({ w = 412, h = 915, mode = 'ok', lang } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, permissions: ['microphone'] });
  await ctx.addInitScript(stub(mode));
  if (lang) await ctx.addInitScript(`localStorage.getItem('settings') || localStorage.setItem('settings', '{"lang":"${lang}"}')`);
  const p = await ctx.newPage(); await p.goto(URL_); await p.waitForSelector('body[data-ready]');
  return { ctx, p };
}
const phase = (p, name, timeout = 15000) => p.waitForFunction((n) => document.getElementById('app').dataset.phase === n, name, { timeout, polling: 30 });
const pairs = (log) => { const out = []; for (const e of log) e.on ? out.push({ ...e, len: null }) : (out.at(-1).len = e.t - out.at(-1).t); return out; };
async function enter(p) {
  const b = await p.locator('#corner').boundingBox();
  await p.mouse.move(b.x + 20, b.y + 20); await p.mouse.down(); await p.waitForSelector('.gate', { timeout: 5000 }); await p.mouse.up();
  const [x, y] = (await p.textContent('.gate h2')).match(/\d+/g).map(Number);
  for (const d of String(x + y)) await p.click(`.keys [data-k="${d}"]`);
  await p.waitForSelector('.panel');
}
const jobs = [];
const check = (name, fn) => jobs.push(run(name, fn));
async function run(name, fn) {
  if (only && !name.includes(only)) return;
  try { await fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n      ', e.message.split('\n').slice(0, 6).join('\n       ')); }
}

const all = ['red', 'blue', 'yellow', 'green'];
check('machine: loads by itself, bursts, then names the color with a gap, then a new color', async () => {
  const { ctx, p } = await open();
  await p.screenshot({ path: '/tmp/shots/home-p.png' }); const t0 = Date.now();
  await p.tap('[data-go=machine]'); await phase(p, 'load'); await p.waitForTimeout(6000); await p.screenshot({ path: '/tmp/shots/m-load-p.png' });
  await phase(p, 'flood'); await p.waitForTimeout(900); await p.screenshot({ path: '/tmp/shots/m-flood-p.png' });
  await phase(p, 'turn'); console.log('      first color named after', (Date.now() - t0) / 1000, 's'); await p.screenshot({ path: '/tmp/shots/m-word-p.png' });
  const first = await p.getAttribute('#app', 'data-word'); assert.ok(all.includes(first));
  await phase(p, 'enter', 20000); assert.notEqual(await p.getAttribute('#app', 'data-word'), first);
  const said = pairs(await p.evaluate('log')); assert.deepEqual(said.slice(0, 4).map((s) => `${s.id}.${s.lang}`), ['ball.en', 'ball.ko', `${first}.en`, `${first}.ko`]);
  const gap = said[3].t - (said[2].t + said[2].len); assert.ok(gap > 2900 && gap < 3900, `gap ${gap}`);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('machine: frantic many-finger tapping loads faster but never cuts a word', async () => {
  const { ctx, p } = await open({ w: 1280, h: 800, lang: 'en' }); const t0 = Date.now();
  await p.tap('[data-go=machine]');
  const cdp = await ctx.newCDPSession(p); let on = true;
  const mash = (async () => { while (on) { const pts = [0, 1, 2, 3].map((id) => ({ x: 60 + Math.random() * 1100, y: 100 + Math.random() * 680, id })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(40); } })();
  await phase(p, 'turn'); const took = (Date.now() - t0) / 1000; console.log('      with mashing', took, 's'); await p.screenshot({ path: '/tmp/shots/m-mash-l.png' });
  await phase(p, 'load'); await phase(p, 'turn'); on = false; await mash;
  const said = pairs(await p.evaluate('log')).filter((s) => s.len !== null); assert.ok(said.length >= 3); for (const s of said) assert.ok(s.len >= 690);
  assert.equal(await p.evaluate('visualViewport.scale'), 1); assert.equal(await p.locator('.gate').count(), 0); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
for (const [w, h, k] of [[412, 915, 'p'], [1280, 800, 'l']]) check(`garage: gray car comes out in the color that is named (${k})`, async () => {
  const { ctx, p } = await open({ w, h, lang: 'ko' }); await p.tap('[data-go=garage]');
  await phase(p, 'enter'); await p.waitForTimeout(1500); assert.ok((await p.innerHTML('.ride')).includes('#a9b1be')); await p.screenshot({ path: `/tmp/shots/g-in-${k}.png` });
  await phase(p, 'load'); await p.waitForTimeout(3500); await p.screenshot({ path: `/tmp/shots/g-load-${k}.png` });
  await phase(p, 'turn', 25000); await p.screenshot({ path: `/tmp/shots/g-word-${k}.png` });
  const hex = await p.evaluate(async () => (await import('./js/words.js')).word(document.getElementById('app').dataset.word).hex);
  const html = await p.innerHTML('.ride'); assert.ok(html.includes(hex) && !html.includes('#a9b1be')); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
for (const [w, h, k] of [[412, 915, 'p'], [1280, 800, 'l']]) check(`train: counts one to ten on the beat, then shapes, taps open blocks early (${k})`, async () => {
  const { ctx, p } = await open({ w, h, lang: 'en' }); await p.tap('[data-go=train]');
  await p.waitForFunction(() => document.getElementById('app').dataset.word === 'n2'); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/shots/t-${k}.png` });
  const open3 = () => p.evaluate(() => document.querySelectorAll('.load')[2].classList.contains('open')); assert.equal(await open3(), false);
  const b = await p.evaluate(() => { const r = document.querySelectorAll('.load')[2].getBoundingClientRect(); return [r.left + 14, r.top + r.height * 0.6]; }); if (b[0] < w) { await p.touchscreen.tap(Math.min(b[0], w - 4), b[1]); assert.equal(await open3(), true); }
  await p.waitForFunction(() => document.getElementById('app').dataset.word === 'n10', null, { timeout: 30000 });
  const at = await p.evaluate(() => { const r = document.querySelectorAll('.load')[9].getBoundingClientRect(); return (r.left + r.width / 2) / innerWidth; }); assert.ok(at > 0.1 && at < 0.95, `ten at ${at}`);
  const said = pairs(await p.evaluate('log')).slice(0, 10); assert.deepEqual(said.map((s) => s.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `n${n}`));
  for (let i = 1; i < 10; i++) { const d = said[i].t - said[i - 1].t; assert.ok(d > 1900 && d < 2300, `beat ${d}`); }
  if (k === 'l') { await p.waitForFunction(() => ['circle', 'square', 'triangle'].includes(document.getElementById('app').dataset.word), null, { timeout: 40000 }); await p.waitForTimeout(700); await p.screenshot({ path: '/tmp/shots/t-shape-l.png' }); }
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('voice trouble: one that never finishes, or no Korean voice, still moves on', async () => {
  await Promise.all(['silent', 'nokorean'].map(async (mode) => { const { ctx, p } = await open({ mode, lang: 'ko' }); await p.tap('[data-go=garage]'); await phase(p, 'clear', 40000); await ctx.close(); }));
});
check('hidden: pauses while out of sight, then carries on; turning the screen is fine', async () => {
  const { ctx, p } = await open({ lang: 'en' }); await p.tap('[data-go=machine]'); await phase(p, 'load');
  const vis = (h) => p.evaluate((x) => { Object.defineProperty(document, 'hidden', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await p.evaluate(() => document.exitFullscreen?.().catch(() => {})); await p.setViewportSize({ width: 915, height: 412 }); await phase(p, 'turn', 25000); await p.screenshot({ path: '/tmp/shots/m-turned-l.png' });
  await vis(true); await p.waitForTimeout(4000); assert.equal(await p.getAttribute('#app', 'data-phase'), 'turn'); await vis(false); await phase(p, 'clear', 4500);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('pop: every quick tap pops, words never overlap or get cut', async () => {
  const { ctx, p } = await open({ w: 1280, h: 800 });
  await p.tap('[data-go=pop]'); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/shots/pop-l.png' });
  let popped = 0;
  for (let i = 0; i < 40; i++) {
    const hit = await p.evaluate(() => { const f = [...document.querySelectorAll('.floater')].filter((e) => !e.dataset.done).map((e) => [e, e.getBoundingClientRect()]).find(([, r]) => r.top > 80 && r.bottom < innerHeight + 10); if (!f) return 0; const [e, r] = f; e.dataset.done = 1; const o = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 9 }; const n = document.querySelectorAll('.floater').length; document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', o)); return n; });
    if (hit) popped++; await p.waitForTimeout(80);
  }
  assert.ok(popped > 15, `popped ${popped}`); await p.waitForTimeout(2500);
  const said = pairs(await p.evaluate('log')); assert.ok(said.length >= 3);
  said.forEach((s, i) => assert.equal(s.lang, i % 2 ? 'ko' : 'en')); // one word a pop, taking turns
  said.forEach((s, i) => { assert.ok(s.len >= 690); if (i) assert.ok(s.t >= said[i - 1].t + said[i - 1].len); });
  assert.ok(await p.locator('.floater').count() >= 6); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('settings: a short hold does nothing, wrong sums close it, right one opens it', async () => {
  const { ctx, p } = await open();
  const b = await p.locator('#corner').boundingBox(); await p.mouse.move(b.x + 20, b.y + 20);
  await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForTimeout(2000); assert.equal(await p.locator('.gate').count(), 0);
  await p.mouse.down(); await p.waitForSelector('.gate'); await p.mouse.up();
  for (let i = 0; i < 6; i++) await p.click('.keys [data-k="0"]'); assert.equal(await p.locator('.gate').count(), 0);
  await enter(p); await p.screenshot({ path: '/tmp/shots/panel-p.png' });
  await p.locator('#ready').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/shots/panel2-p.png' });
  for (const w of ['red', 'blue', 'green', 'yellow']) await p.click(`[data-w=${w}]`);
  assert.equal(await p.locator('#words [aria-pressed=true]').count(), 5); // two colors refuse to go
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await ctx.close();
});
check('voices: record, survive a reload, get used, save and load', async () => {
  const { ctx, p } = await open({ lang: 'ko' });
  await enter(p); await p.click('#r-rec'); await p.waitForTimeout(1500); await p.click('#r-rec'); await p.waitForSelector('text=1 of 20 recorded');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#r-save')]); const file = '/tmp/voices.json'; await dl.saveAs(file);
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=1 of 20 recorded');
  await p.evaluate('window.spoken = []; window.log = []'); await p.click('#r-play'); await p.waitForFunction('log.length === 2'); assert.deepEqual(await p.evaluate('spoken'), []);
  await p.click('#r-del'); await p.waitForSelector('text=0 of 20 recorded');
  await p.setInputFiles('#r-load', file); await p.waitForSelector('text=1 of 20 recorded');
  await p.setInputFiles('#r-load', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await p.waitForSelector('text=not a voice file');
  await ctx.close();
});
await Promise.all(jobs); // the last one switches the server off
for (const game of ['machine', 'garage', 'train', 'pop']) check(`music: ${game} is heard from the first second and hushed under words`, async () => {
  const { ctx, p } = await open({ lang: 'en' });
  await p.evaluate(() => { // listen in on whatever reaches the speaker
    const con = AudioNode.prototype.connect; let an; window.lv = [];
    AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode) { if (!an) { an = this.context.createAnalyser(); an.fftSize = 2048; const b = new Float32Array(2048); setInterval(() => { an.getFloatTimeDomainData(b); lv.push([!!window.talkingNow, Math.sqrt(b.reduce((s, x) => s + x * x, 0) / 2048), performance.now()]); }, 40); } con.call(this, an); } return con.call(this, to, ...a); };
    let since = 0; document.addEventListener('say', (e) => { since = performance.now(); window.talkingNow = false; clearTimeout(window.tk); if (e.detail.on) window.tk = setTimeout(() => { window.talkingNow = true; }, 350); });
  });
  await p.tap(`[data-go=${game}]`); await p.waitForTimeout(2500);
  if (game === 'pop') for (let i = 0; i < 12; i++) { await p.touchscreen.tap(60 + (i % 4) * 90, 200 + i * 45); await p.waitForTimeout(150); }
  await p.waitForFunction(() => lv.filter((x) => x[0]).length > 5, null, { timeout: 30000 });
  const r = await p.evaluate(() => { const m = (l) => Math.sqrt(l.reduce((s, x) => s + x[1] ** 2, 0) / l.length); return { open: m(lv.filter((x) => !x[0])), under: m(lv.filter((x) => x[0])) }; });
  console.log('     ', game, JSON.stringify(r)); assert.ok(r.open > 0.06, 'too quiet'); assert.ok(r.under < r.open * 0.4, 'not hushed'); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('sound: both voices can be compared and set', async () => {
  const { ctx, p } = await open({ lang: 'ko' });
  await p.evaluate(async () => { window.__m = await import('./js/sound.js'); });
  await enter(p); await p.click('#match'); await p.waitForSelector('text=Record at least one word first');
  await p.click('#r-rec'); await p.waitForTimeout(1300); await p.click('#r-rec'); await p.waitForSelector('text=1 of 20 recorded');
  await p.evaluate('window.spoken = []'); await p.click('#ab'); await p.waitForSelector('text=Your recording'); assert.deepEqual(await p.evaluate('spoken'), ['빨간색']); await p.waitForFunction(() => !document.querySelector('#ab').disabled);
  await p.click('#match'); await p.waitForFunction(() => /Matched|could not hear/.test(document.querySelector('#match-msg').textContent), null, { timeout: 15000 });
  await p.fill('#bal', '10'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('settings')).balance === 10);
  await p.locator('#match').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/shots/match-p.png' });
  await p.click('#music [data-v=soft]'); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('offline: works after a reload with the network off', async () => {
  const { ctx, p } = await open({ lang: 'en' });
  await p.waitForFunction(() => navigator.serviceWorker.controller); await p.waitForTimeout(500);
  await ctx.setOffline(true); server.kill(); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=works with no internet'); await p.click('#home');
  await p.tap('[data-go=garage]'); await phase(p, 'turn', 25000); await ctx.close();
});
await Promise.all(jobs);
await browser.close(); server.kill(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
