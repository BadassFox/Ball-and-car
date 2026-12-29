// Renders every song and effect to sound and checks it: loud enough, not clipping, and music well under the action.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { spawn } = require('child_process'); const assert = require('assert/strict');
(async () => { const PORT = 8500 + Math.floor(Math.random() * 400), s = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'docs'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${PORT}/`);
const res = await p.evaluate(async () => {
  const M = await import('./js/music.js'), E = await import('./js/effects.js'), S = await import('./js/sound.js'); const out = { songs: {}, fx: {}, BED: S.BED, HUSH: S.HUSH_MUSIC };
  const measure = (d) => { let e = 0, pk = 0, e2 = 0, lp = 0; for (const x of d) { e += x * x; pk = Math.max(pk, Math.abs(x)); lp += (x - lp) * 0.045; e2 += (x - lp) ** 2; } return { rms: Math.sqrt(e / d.length), peak: pk, phone: Math.sqrt(e2 / d.length) }; };
  const render = async (sec, fn) => { const c = new OfflineAudioContext(1, 44100 * sec, 44100), m = S.mixer(c); fn(c, m); return (await c.startRendering()).getChannelData(0); };
  const centre = (d) => { let cross = 0; for (let i = 1; i < d.length; i++) if ((d[i] >= 0) !== (d[i - 1] >= 0)) cross++; return (cross / 2 / d.length) * 44100; }; // how bright a stretch sounds
  await Promise.all([...Object.keys(M.SONGS).map(async (n) => { out.songs[n] = measure(await render(16, (c, m) => { for (let i = 0; i < 128; i++) M.playStep(c, m.band, n, i, i * M.SIXTEENTH); })); }),
    ...Object.keys(E.EFFECTS).map(async (n) => {
      const d = await render(5, (c, m) => E.fire(n, c, m.fx, 0.01, 3)); let best = 0, end = 0;
      for (let i = 0; i + 4410 < d.length; i += 2205) { const l = measure(d.subarray(i, i + 4410)); best = Math.max(best, l.phone); if (l.rms > 0.004) end = (i + 4410) / 44100; }
      out.fx[n] = { loudest: best, peak: measure(d).peak, end, early: centre(d.subarray(8820, 35280)), late: centre(d.subarray(44100 * 2.6, 44100 * 3.2)) }; }),
    (async () => { out.busiest = measure(await render(4, (c, m) => { for (let i = 0; i < 32; i++) { M.playStep(c, m.band, 'garage', i, i * M.SIXTEENTH); for (const f of ['boing', 'honk', 'tick', 'pour']) E.fire(f, c, m.fx, i * 0.12); } })); })()]);
  return out; });
await b.close(); s.kill();
const f = (x) => (+x).toFixed(3), loud = Object.values(res.fx).map((x) => x.loudest).sort((a, b) => a - b), mid = loud[loud.length >> 1], db = (x) => 20 * Math.log10(mid / x), bad = [];
const want = (ok, msg) => { if (!ok) bad.push(msg); };
for (const [n, m] of Object.entries(res.songs)) { const bed = db(m.phone * res.BED), hush = db(m.phone * res.HUSH); console.log('song', n.padEnd(9), f(m.phone), `bed -${bed.toFixed(1)} dB, hush -${hush.toFixed(1)} dB`); want(bed >= 12 && bed <= 20, `${n} bed ${bed}`); want(hush >= 25, `${n} hush ${hush}`); want(m.peak < 0.98, `${n} peak`); }
const NEW = ['pour', 'settle', 'knock', 'clack', 'door', 'bowl', 'crash', 'rise', 'flash', ...['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'brown', 'black', 'white'].map((c) => `animal_${c}`), ...[0, 1, 2, 3, 4].map((i) => `horn_${i}`), ...[0, 1, 2, 3, 4].map((i) => `beep_${i}`)];
for (const [n, m] of Object.entries(res.fx)) if (NEW.includes(n)) console.log(n.padEnd(14), 'loud', f(m.loudest), 'peak', f(m.peak), 'lasts', m.end.toFixed(1));
for (const n of NEW) { const m = res.fx[n]; if (!m) { bad.push(`missing ${n}`); continue; } want(m.loudest >= 0.08 && m.loudest <= 0.25, `${n} loud ${f(m.loudest)}`); if (n.startsWith('horn')) want(m.end >= 2.5 && m.end <= 3.6, `${n} lasts ${m.end}`); if (n.startsWith('beep')) want(m.end <= 0.8, `${n} lasts ${m.end}`); if (n.startsWith('animal')) want(m.end >= 0.4 && m.end <= 2.2, `${n} lasts ${m.end}`); }
if (res.fx.pour) { const m = res.fx.pour; console.log('pour centre', Math.round(m.early), Math.round(m.late)); want(m.end >= 3 && m.end <= 4.2, `pour lasts ${m.end}`); want(m.early > 1800 && m.late < 800, `pour brightness ${m.early} ${m.late}`); }
for (const n of ['tower', 'bowling', 'houses']) want(res.songs[n], `missing song ${n}`);
want(Object.values(res.fx).every((m) => m.peak < 0.98) && res.busiest.peak < 0.98, 'clipping');
console.log(bad.length ? `FAILED\n${bad.join('\n')}` : 'all sounds ok'); process.exit(bad.length ? 1 : 0); })();
