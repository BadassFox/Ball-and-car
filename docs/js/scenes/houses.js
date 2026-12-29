// Colored houses: one house for each color, a gray vehicle comes out, the chimney pours balls over it and it takes the color of the house.
import { Balls3, ballBudget, ballMesh } from '../balls3.js';
import { house as makeHouse, vehicle, KINDS, PALETTE } from '../models.js';
import { shuffle } from '../words.js';
import { nameIt } from '../naming.js';
import { play, playFunny, startMusic, setBed } from '../sound.js';
import { tosser } from '../toss.js';
import { visit, phaser, until, patter, rand, ease, out, kickAt } from './common.js';

const GAP = 5.2, IN = -0.6, STOP = 3.3, SIZE = 0.88;
const wide = (x) => ({ from: [x + 3, 5.4, 16], at: [x, 2.1, 1.6], fit: [9.6, 5.4], tall: { from: [x + 2, 6, 16], at: [x, 2.3, 1.6], fit: [5.2, 6.4] } });
const close = (x) => ({ from: [x + 3.4, 4.4, 14], at: [x, 1.6, 3.2], fit: [6.4, 3.7], tall: { from: [x + 3, 5, 14], at: [x, 1.9, 3], fit: [4.6, 5] } });

export async function run(stage, signal, io) {
  stage.reset();
  const set = phaser(stage), list = visit('houses', 2), max = ballBudget(stage), share = Math.floor(max / list.length), R = 0.19 * Math.cbrt(600 / max), balls = new Balls3(max); let phase; const go = (n) => { phase = n; set(n); };
  const kinds = shuffle([...Array(KINDS).keys()]), at = (i) => i * GAP, last = at(list.length - 1);
  const row = list.map((c, i) => { const h = makeHouse(c.id); h.rotation.y = -Math.PI / 2; h.position.x = at(i); stage.scene.add(h); return h; });
  const cars = list.map((c, i) => { const v = vehicle(stage, kinds[i % KINDS]); v.scale.setScalar(SIZE); v.rotation.y = -Math.PI / 2; v.position.set(at(i), 0, IN); v.visible = false; stage.scene.add(v); return v; });
  const walls = row.map((h, i) => ({ x: at(i), y: 1.3, z: 0, w: 2.9, h: 2.6, d: 2.5 })), car = { x: 0, y: -9, z: 0, w: 1.15, h: 1.35, d: 2.2 }; balls.blocks = [...walls, car];
  Object.assign(balls.walls, { minX: -3.4, maxX: last + 3.4, minZ: 0.6, maxZ: 6 }); ballMesh(stage, balls); patter(stage, balls);
  let now = null, extra = 0; const toss = tosser(stage);
  const drive = (v, to, ms) => { const from = v.position.z; return stage.tween(ms, (k) => { const z = from + (to - from) * ease(k); v.roll(z - v.position.z); v.position.z = z; if (z > 1.6) { Object.assign(car, { x: v.position.x, y: 0.7, z }); balls.wake(); } else car.y = -9; }); };
  const door = (h, open) => { play('door'); const from = h.door.rotation.y, to = open ? 1.9 : 0; stage.tween(420, (k) => { const a = from + (to - from) * out(k); h.door.rotation.y = a; h.door.position.set(1.15 + Math.sin(a) * 0.9, 0.99, 0.9 - Math.cos(a) * 0.9); }); };
  const show = (v) => { v.flash(true); v.hop(); play(`horn_${v.kind}`); };
  io.onTap = (x, y) => {
    if (now && phase !== 'load' && stage.pick(x, y, [now])) { if (phase === 'lights') now.hop(); else { now.hop(); play(`beep_${now.kind}`); now.flash(true); const v = now; stage.tween(700, () => {}, () => { if (phase !== 'lights') v.flash(false); }); } return; }
    if (phase === 'load') { extra += 8; play('plop'); return; }
    const h = row.find((q) => stage.pick(x, y, [q]));
    if (h) { play('pop'); for (let i = 0; i < 2; i++) toss.from(h.localToWorld(h.mouth.clone()), h.colorId); if (!h.busy) { h.busy = true; stage.tween(450, (k) => { const s = Math.sin(k * Math.PI * 3) * (1 - k); h.scale.set(1 + s * 0.06, 1 - s * 0.08, 1 + s * 0.06); }, () => { h.scale.setScalar(1); h.busy = false; }); } return; } // a tapped house pops balls out of its chimney
    if (kickAt(stage, balls, x, y)) playFunny(); else toss(x, y);
  };

  startMusic('houses'); setBed(true); go('row'); stage.cut(wide(last)); play('bell');
  await until(700, signal); stage.glide(wide(0), until.scale(5800), signal).catch(() => {});
  let n = 0; await until(6300, signal, (k) => { if (n < row.length && k * 0.92 > ease((n + 0.4) / row.length)) { const h = row[row.length - 1 - n]; play('ding', n * 2); stage.tween(420, (q) => { h.position.y = Math.sin(q * Math.PI) * 0.35; }); n++; } }); // each house says hello as it goes by
  for (const [i, color] of list.entries()) {
    const x = at(i), h = row[i], v = cars[i]; stage.root.dataset.word = color.id; extra = 0;
    if (i) { stage.glide(wide(x), until.scale(1300), signal).catch(() => {}); await until(1500, signal); }
    phase = 'word'; stage.tween(500, (k) => h.scale.set(1 + Math.sin(k * Math.PI) * 0.06, 1 - Math.sin(k * Math.PI) * 0.05, 1)); await nameIt(stage, color.id, color.langs[0], signal, { show: false });
    go('enter'); now = v; v.visible = true; door(h, true); await until(450, signal); play('motor'); drive(v, STOP, until.scale(1300)); await until(1500, signal);
    go('load'); stage.glide(close(x), until.scale(2500), signal).catch(() => {}); play('pour'); const time = until.scale(3300), base = Math.floor(share * 0.85), p = h.localToWorld(h.mouth.clone()); let gone = 0, made = 0, colored = false;
    const pour = stage.onFrame((dt) => {
      gone += dt * 1000; const k = Math.min(1, gone / time), want = Math.min(share, Math.floor(k * base) + extra);
      while (made < want) { balls.add(p.x + rand(-0.2, 0.2), p.y + rand(-0.1, 0.2), p.z + rand(0, 0.25), R, color.id, [rand(-1.6, 1.6), -1, rand(1.2, 4.2)]); made++; }
      h.stock.scale.y = Math.max(0.02, 1 - k * 0.98); h.stock.position.y = 3.4 * (1 - h.stock.scale.y); if (k > 0.55 && !colored) { colored = true; v.paint(PALETTE[color.id], 700); play('rise'); }
    });
    await until(3400, signal); play('settle'); await until(1500, signal); pour();
    phase = 'word'; await nameIt(stage, color.id, color.langs[1] ?? color.langs[0], signal, { at: [x, 3, 3.6], height: 1.5 });
    go('lights'); show(v); await until(3000, signal); phase = 'after'; v.flash(false); await until(700, signal);
    go('leave'); play('motor'); drive(v, IN, until.scale(1400)); await until(1500, signal); door(h, false); now = null; await until(450, signal); v.visible = false;
  }
}
