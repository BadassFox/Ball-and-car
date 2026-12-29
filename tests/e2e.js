// Drives the real screens in Chromium with Android-like touch. Usage: node tests/e2e.js
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const server = spawn('python3', ['-m', 'http.server', '8123', '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const URL_ = 'http://localhost:8123/';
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

check('watch: hands-free, says both languages with a gap, moves on by itself', async () => {
  const { ctx, p } = await open();
  await p.screenshot({ path: '/tmp/shots/home-p.png' });
  await p.tap('[data-go=watch]');
  await phase(p, 'word'); await p.screenshot({ path: '/tmp/shots/word-p.png' });
  const first = await p.getAttribute('#app', 'data-word');
  await phase(p, 'choose'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/shots/choose-p.png' });
  await phase(p, 'enter'); assert.notEqual(await p.getAttribute('#app', 'data-word'), first);
  const said = pairs(await p.evaluate('log'));
  assert.deepEqual(said.slice(0, 4).map((s) => `${s.id}.${s.lang}`), [`${first}.en`, `${first}.ko`, 'yay.en', 'yay.ko']);
  const gap = said[1].t - (said[0].t + said[0].len); assert.ok(gap > 2900 && gap < 3500, `gap ${gap}`);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('watch: frantic many-finger tapping never shortens a word or skips the scene', async () => {
  const { ctx, p } = await open({ w: 1280, h: 800, lang: 'en' });
  await p.tap('[data-go=watch]');
  const cdp = await ctx.newCDPSession(p); let on = true;
  const mash = (async () => { while (on) { const pts = [0, 1, 2, 3].map((id) => ({ x: 60 + Math.random() * 1100, y: 100 + Math.random() * 680, id })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(40); } })();
  await phase(p, 'turn'); await p.screenshot({ path: '/tmp/shots/mash-l.png' });
  await phase(p, 'chosen'); await phase(p, 'turn'); on = false; await mash;
  const said = pairs(await p.evaluate('log')).filter((s) => s.len !== null);
  assert.ok(said.length >= 3); for (const s of said) assert.ok(s.len >= 690, `word cut to ${s.len}`);
  assert.equal(await p.evaluate('visualViewport.scale'), 1); assert.equal(await p.locator('.gate').count(), 0);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('watch: the picture he taps comes next', async () => {
  const { ctx, p } = await open({ lang: 'ko' });
  await p.tap('[data-go=watch]'); await phase(p, 'choose'); await p.waitForTimeout(800);
  const want = await p.evaluate(() => document.querySelector('.pick[data-i="1"] .actor').className);
  await p.tap('.pick[data-i="1"]'); await phase(p, 'enter', 3000);
  assert.equal((await p.evaluate(() => document.querySelector('.stage > .actor').className)).replace(' enter', ''), want);
  await ctx.close();
});
check('watch: a voice that never finishes, or no Korean voice, still moves on', async () => {
  for (const mode of ['silent', 'nokorean']) { const { ctx, p } = await open({ mode, lang: 'ko' }); await p.tap('[data-go=watch]'); await phase(p, 'choose', 20000); await ctx.close(); }
});
check('watch: pauses while hidden, then carries on', async () => {
  const { ctx, p } = await open({ lang: 'en' });
  await p.tap('[data-go=watch]'); await phase(p, 'turn');
  const vis = (h) => p.evaluate((x) => { Object.defineProperty(document, 'hidden', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await vis(true); await p.waitForTimeout(4000); assert.equal(await p.getAttribute('#app', 'data-phase'), 'turn');
  await vis(false); await phase(p, 'cheer', 4000); await ctx.close();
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
  const said = pairs(await p.evaluate('log')); assert.ok(said.length >= 2);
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
  await enter(p); await p.click('#r-rec'); await p.waitForTimeout(1500); await p.click('#r-rec'); await p.waitForSelector('text=1 of 10 recorded');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#r-save')]); const file = '/tmp/voices.json'; await dl.saveAs(file);
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=1 of 10 recorded');
  await p.evaluate('window.spoken = []; window.log = []'); await p.click('#r-play'); await p.waitForFunction('log.length === 2'); assert.deepEqual(await p.evaluate('spoken'), []);
  await p.click('#r-del'); await p.waitForSelector('text=0 of 10 recorded');
  await p.setInputFiles('#r-load', file); await p.waitForSelector('text=1 of 10 recorded');
  await p.setInputFiles('#r-load', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await p.waitForSelector('text=not a voice file');
  await ctx.close();
});
await Promise.all(jobs); // the last one switches the server off
check('offline: works after a reload with the network off', async () => {
  const { ctx, p } = await open({ lang: 'en' });
  await p.waitForFunction(() => navigator.serviceWorker.controller); await p.waitForTimeout(500);
  await ctx.setOffline(true); server.kill(); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=works with no internet'); await p.click('#home');
  await p.tap('[data-go=watch]'); await phase(p, 'choose'); await ctx.close();
});
await Promise.all(jobs);
await browser.close(); server.kill(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
