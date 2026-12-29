// Drives the real screens in Chromium with Android-like touch. Usage: node tests/e2e.js
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const PORT = 8100 + Math.floor(Math.random() * 800);
const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const URL_ = `http://localhost:${PORT}/`;
mkdirSync('/tmp/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=user-gesture-required', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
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
  await ctx.addInitScript(`localStorage.getItem('settings') || localStorage.setItem('settings', '${JSON.stringify({ picture: 'light', lang: lang || 'both' })}')`);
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
const free = []; let busy = 0; // software drawing is slow, so only three at once
const check = (name, fn) => jobs.push((async () => { if (busy >= 3) await new Promise((r) => free.push(r)); busy++; await run(name, fn); busy--; free.shift()?.(); })());
async function run(name, fn) {
  if (only && !name.includes(only)) return;
  try { await fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n      ', e.message.split('\n').slice(0, 6).join('\n       ')); }
}

check('voice trouble: one that never finishes, or no Korean voice, still moves on', async () => {
  await Promise.all(['silent', 'nokorean'].map(async (mode) => { const { ctx, p } = await open({ mode, lang: 'ko' }); await p.tap('[data-go=garage]'); await phase(p, 'burst', 60000); await ctx.close(); }));
});
check('hidden: pauses while out of sight, then carries on; turning the screen is fine', async () => {
  const { ctx, p } = await open({ lang: 'en' }); await p.tap('[data-go=machine]'); await phase(p, 'load', 40000);
  const vis = (h) => p.evaluate((x) => { Object.defineProperty(document, 'hidden', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await p.evaluate(() => document.exitFullscreen?.().catch(() => {})); await p.setViewportSize({ width: 915, height: 412 }); await phase(p, 'turn', 50000);
  await vis(true); await p.waitForTimeout(4000); assert.equal(await p.getAttribute('#app', 'data-phase'), 'turn'); await vis(false); await phase(p, 'enter', 6000);
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('frantic many-finger tapping never cuts a word or zooms', async () => {
  const { ctx, p } = await open({ w: 1280, h: 800, lang: 'en' }); await p.tap('[data-go=machine]');
  const cdp = await ctx.newCDPSession(p); let on = true;
  const mash = (async () => { while (on) { const pts = [0, 1, 2, 3].map((id) => ({ x: 60 + Math.random() * 1100, y: 100 + Math.random() * 680, id })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(60); } })();
  await phase(p, 'turn', 60000); await phase(p, 'load', 20000); on = false; await mash;
  const said = pairs(await p.evaluate('log')).filter((s) => s.len !== null); assert.ok(said.length >= 2); for (const s of said) assert.ok(s.len >= 690);
  assert.equal(await p.evaluate('visualViewport.scale'), 1); assert.equal(await p.locator('.gate').count(), 0); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('settings: picture can be set, and new words are marked until recorded', async () => {
  const { ctx, p } = await open({ lang: 'ko' }); await enter(p); await p.click('#picture [data-v=light]'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('settings')).picture), 'light');
  assert.equal(await p.locator('.new').count(), 0); await p.click('#r-new'); await p.waitForSelector('.card >> text=주황색'); assert.equal(await p.locator('.new').count(), 1); await p.locator('#rec').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/shots/new-p.png' });
  await p.click('#r-rec'); await p.waitForTimeout(1200); await p.click('#r-rec'); await p.waitForSelector('text=1 of 26 recorded'); assert.equal(await p.locator('.new').count(), 0); await p.click('#r-new'); await p.waitForSelector('.card >> text=보라색'); await ctx.close();
});
check('settings: a short hold does nothing, wrong sums close it, right one opens it', async () => {
  const { ctx, p } = await open();
  const b = await p.locator('#corner').boundingBox(); await p.mouse.move(b.x + 20, b.y + 20);
  await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForTimeout(2000); assert.equal(await p.locator('.gate').count(), 0);
  await p.mouse.down(); await p.waitForSelector('.gate'); await p.mouse.up();
  for (let i = 0; i < 6; i++) await p.click('.keys [data-k="0"]'); assert.equal(await p.locator('.gate').count(), 0);
  await enter(p); await p.screenshot({ path: '/tmp/shots/panel-p.png' });
  await p.locator('#ready').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/shots/panel2-p.png' });
  for (const w of ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'brown', 'black', 'white']) await p.click(`[data-w=${w}]`);
  assert.equal(await p.locator('#words [aria-pressed=true]').count(), 5); // two colors refuse to go
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await ctx.close();
});
check('voices: record, survive a reload, get used, save and load', async () => {
  const { ctx, p } = await open({ lang: 'ko' });
  await enter(p); await p.click('#r-rec'); await p.waitForTimeout(1500); await p.click('#r-rec'); await p.waitForSelector('text=1 of 26 recorded');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#r-save')]); const file = '/tmp/voices.json'; await dl.saveAs(file);
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=1 of 26 recorded');
  await p.evaluate('window.spoken = []; window.log = []'); await p.click('#r-play'); await p.waitForFunction('log.length === 2'); assert.deepEqual(await p.evaluate('spoken'), []);
  await p.click('#r-del'); await p.waitForSelector('text=0 of 26 recorded');
  await p.setInputFiles('#r-load', file); await p.waitForSelector('text=1 of 26 recorded');
  await p.setInputFiles('#r-load', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await p.waitForSelector('text=not a voice file');
  await ctx.close();
});
await Promise.all(jobs); // the last one switches the server off
for (const game of ['machine', 'tower', 'garage', 'bowling', 'houses', 'train']) check(`music: ${game} is heard from the first second and hushed under words`, async () => {
  const { ctx, p } = await open({ lang: 'en' });
  await p.evaluate(() => { // listen in on whatever reaches the speaker
    const con = AudioNode.prototype.connect; let an; window.lv = [];
    AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode) { if (!an) { an = this.context.createAnalyser(); an.fftSize = 2048; const b = new Float32Array(2048); setInterval(() => { an.getFloatTimeDomainData(b); lv.push([!!window.talkingNow, Math.sqrt(b.reduce((s, x) => s + x * x, 0) / 2048), performance.now()]); }, 40); } con.call(this, an); } return con.call(this, to, ...a); };
    let since = 0; document.addEventListener('say', (e) => { since = performance.now(); window.talkingNow = false; clearTimeout(window.tk); if (e.detail.on) window.tk = setTimeout(() => { window.talkingNow = true; }, 350); });
  });
  await p.tap(`[data-go=${game}]`); await p.waitForTimeout(2500);
  await p.waitForFunction(() => lv.filter((x) => x[0]).length > 5, null, { timeout: 80000 });
  const r = await p.evaluate(() => { const m = (l) => Math.sqrt(l.reduce((s, x) => s + x[1] ** 2, 0) / l.length); return { open: m(lv.filter((x) => !x[0])), under: m(lv.filter((x) => x[0])) }; });
  console.log('     ', game, JSON.stringify(r)); assert.ok(r.open > 0.06, 'too quiet'); assert.ok(r.under < r.open * 0.4, 'not hushed'); assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
check('sound: both voices can be compared and set', async () => {
  const { ctx, p } = await open({ lang: 'ko' });
  await p.evaluate(async () => { window.__m = await import('./js/sound.js'); });
  await enter(p); await p.click('#match'); await p.waitForSelector('text=Record at least one word first');
  await p.click('#r-rec'); await p.waitForTimeout(1300); await p.click('#r-rec'); await p.waitForSelector('text=1 of 26 recorded');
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
  await p.reload(); await p.waitForSelector('body[data-ready]'); await enter(p); await p.waitForSelector('text=works with no internet'); for (const g of ['machine', 'tower', 'garage', 'bowling', 'houses', 'train']) { await p.click('#home'); await p.tap(`[data-go=${g}]`); await p.waitForFunction((g) => { const a = document.getElementById('app'); return a.dataset.scene === g && a.dataset.phase && a.querySelector('canvas.stage'); }, g, { timeout: 15000 }); await enter(p); }
  assert.deepEqual(await p.evaluate('errs'), []); await ctx.close();
});
await Promise.all(jobs); jobs.length = 0;
// Starts with the live version from main, records and saves with it, then updates the same address to this one.
check('update: voices, settings and backups from the live version all carry over', async () => {
  const port = PORT + 900, dir = `/tmp/live-version-${port}`, now = readFileSync('docs/sw.js', 'utf8').match(/VERSION = '(.+?)'/)[1], serve = async (d) => { const s = spawn('python3', ['-m', 'http.server', String(port), '-d', d], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800)); return s; };
  execSync(`rm -rf ${dir} && mkdir ${dir} && git archive ${process.env.LIVE || 'main'} docs | tar -x -C ${dir}`);
  let s = await serve(`${dir}/docs`); const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, permissions: ['microphone'] }); await ctx.addInitScript(stub('ok'));
  const p = await ctx.newPage(), at = `http://localhost:${port}/`; await p.goto(at); await p.waitForSelector('body[data-ready]'); await enter(p); await p.click('#lang [data-v=en]'); await p.click('#r-rec'); await p.waitForTimeout(1300); await p.click('#r-rec'); await p.waitForSelector('text=/1 of [0-9]+ recorded/'); await p.click('[data-w=yellow]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#r-save')]); await dl.saveAs('/tmp/old-voices.json'); await p.waitForFunction(() => navigator.serviceWorker.controller); s.kill(); await p.waitForTimeout(300); s = await serve('docs');
  let loads = 0; p.on('load', () => { loads++; }); await p.goto(at); await p.waitForFunction(() => document.querySelectorAll('.pick').length === 6, null, { timeout: 20000 }); await p.waitForFunction(async (v) => { const k = await caches.keys(); return k.length === 1 && k[0] === `car-app-${v}`; }, now, { timeout: 20000 }); for (let i = 0; loads < 2 && i < 100; i++) await p.waitForTimeout(100); assert.equal(loads, 2, 'the new version shows itself'); await p.waitForSelector('body[data-ready]'); await p.waitForTimeout(300); await enter(p); await p.waitForSelector('text=1 of 26 recorded');
  await p.evaluate('window.spoken = []; window.log = []'); await p.click('#r-play'); await p.waitForFunction('log.length === 2'); assert.deepEqual(await p.evaluate('[spoken, log[0].id, log[0].lang]'), [[], 'red', 'en']);
  assert.equal(await p.getAttribute('[data-w=yellow]', 'aria-pressed'), 'false'); assert.equal(await p.getAttribute('[data-w=orange]', 'aria-pressed'), 'true');
  await p.click('#r-del'); await p.waitForSelector('text=0 of 26 recorded'); await p.setInputFiles('#r-load', '/tmp/old-voices.json'); await p.waitForSelector('text=1 of 26 recorded'); s.kill(); await ctx.close();
});
await Promise.all(jobs);
await browser.close(); server.kill(); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
