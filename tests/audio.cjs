// Renders every song and effect to sound and measures it: loud enough, not clipping, quiet under words.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { spawn } = require('child_process'); const fs = require('fs');
(async () => { const s = spawn('python3', ['-m', 'http.server', '8755', '-d', 'docs'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://localhost:8755/');
const res = await p.evaluate(async () => {
  const M = await import('./js/music.js'), E = await import('./js/effects.js'), S = await import('./js/sound.js'); const out = {}, wav = {};
  const measure = (d, sr) => { let e = 0, pk = 0, e2 = 0, lp = 0; for (const x of d) { e += x * x; pk = Math.max(pk, Math.abs(x)); lp += (x - lp) * 0.045; e2 += (x - lp) ** 2; } return { rms: +Math.sqrt(e / d.length).toFixed(3), peak: +pk.toFixed(2), phone: +Math.sqrt(e2 / d.length).toFixed(3) }; };
  const render = async (sec, fn) => { const c = new OfflineAudioContext(1, 44100 * sec, 44100), m = S.mixer(c); fn(c, m); return (await c.startRendering()).getChannelData(0); };
  for (const n of Object.keys(M.SONGS)) { const d = await render(32, (c, m) => { for (let i = 0; i < 256; i++) M.playStep(c, m.band, n, i, i * M.SIXTEENTH); }); out['song ' + n] = measure(d); wav[n] = Array.from(d.subarray(0, 44100 * 16), (x) => Math.round(x * 32767)); }
  out.hushed = measure(await render(8, (c, m) => { m.band.gain.value *= 0.12; for (let i = 0; i < 64; i++) M.playStep(c, m.band, 'machine', i, i * M.SIXTEENTH, 1); }));
  out.busiest = measure(await render(4, (c, m) => { for (let i = 0; i < 32; i++) { M.playStep(c, m.band, 'garage', i, i * M.SIXTEENTH); for (const f of ['boing', 'honk', 'tick', 'pop']) E.fire(f, c, m.fx, i * 0.12); } }));
  for (const n of Object.keys(E.EFFECTS)) { const d = await render(2.5, (c, m) => E.fire(n, c, m.fx, 0.01, 3)); let best = 0; for (let i = 0; i + 4410 < d.length; i += 2205) best = Math.max(best, measure(d.subarray(i, i + 4410)).phone); out[n] = { loudest: best, peak: measure(d).peak }; }
  return { out, wav }; });
for (const [k, v] of Object.entries(res.out)) console.log(k.padEnd(14), JSON.stringify(v));
for (const [k, d] of Object.entries(res.wav)) fs.writeFileSync(`/tmp/${k}.raw`, Buffer.from(Int16Array.from(d).buffer));
await b.close(); s.kill(); })();
