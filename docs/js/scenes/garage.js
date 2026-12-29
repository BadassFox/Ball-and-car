// Color garage: gray vehicles queue up, one drives in, balls fill the glass garage, and it bursts out the other side in its new color.
import { Group, BoxGeometry, CylinderGeometry, MeshStandardMaterial, RoundedBoxGeometry } from '../../vendor/three.js';
import { Balls3, ballBudget, ballMesh } from '../balls3.js';
import { put, mat, bake, vehicle, KINDS, PALETTE } from '../models.js';
import { shuffle } from '../words.js';
import { nameIt } from '../naming.js';
import { play, playFunny, startMusic, setBed } from '../sound.js';
import { tosser } from '../toss.js';
import { visit, single, phaser, until, patter, rand, ease, out, kickAt, swap } from './common.js';

const W = 4.3, D = 2.7, H = 3.7, QUEUE = 4.6, GAP = 3.3, OUT = -5.2;
const LOOK = {
  parade: { from: [7, 4.5, 15], at: [10.8, 1.2, 0], fit: [16.5, 5.4], tall: { from: [4.5, 5, 14], at: [6.8, 1.6, 0], fit: [8.4, 6] } },
  house: { from: [-1.6, 5, 15], at: [0.7, 1.9, 0], fit: [10.5, 5.6], tall: { from: [-1.6, 6, 15], at: [0.1, 2.1, 0], fit: [6.6, 6.2] } },
  out: { from: [-9, 4.6, 13], at: [-4.7, 1.7, 0.4], fit: [7, 4.3], tall: { from: [-9, 5.6, 13], at: [-4.9, 2, 0.4], fit: [5.6, 6] } },
};
function makeGarage() {
  const g = new Group(), pane = new MeshStandardMaterial({ color: '#d5ecff', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
  put(g, new BoxGeometry(W + 0.5, 0.08, D + 0.7), mat('#ffd21f'), 0, 0.04, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(g, new RoundedBoxGeometry(0.28, H, 0.28, 2, 0.08), mat('#1f7cf2'), x * W / 2, H / 2, z * (D / 2 + 0.14));
  for (const z of [-1, 1]) { put(g, new RoundedBoxGeometry(W + 0.3, 0.34, 0.3, 2, 0.1), mat('#ef2d3c'), 0, H, z * (D / 2 + 0.14)); put(g, new RoundedBoxGeometry(W + 0.2, 0.22, 0.24, 2, 0.08), mat('#1f7cf2'), 0, 0.12, z * (D / 2 + 0.14)); }
  for (const x of [-1, 1]) put(g, new RoundedBoxGeometry(0.3, 0.34, D + 0.5, 2, 0.1), mat('#ef2d3c'), x * W / 2, H, 0);
  put(g, new BoxGeometry(W, H, 0.08), mat('#fbf4e6'), 0, H / 2, -D / 2 - 0.2); put(g, new BoxGeometry(W, H, 0.06), pane, 0, H / 2, D / 2 + 0.14);
  put(g, new CylinderGeometry(0.85, 0.5, 0.7, 28, 1, true), new MeshStandardMaterial({ color: '#ff8a1a', side: 2, roughness: 0.4 }), 0, H + 0.95, 0); put(g, new CylinderGeometry(0.5, 0.5, 0.7, 28, 1, true), new MeshStandardMaterial({ color: '#ff8a1a', side: 2, roughness: 0.4 }), 0, H + 0.3, 0);
  bake(g);
  const doors = [1, -1].map((s) => { const d = new Group(); put(d, new RoundedBoxGeometry(0.14, H - 0.35, D, 2, 0.06), mat('#1fae4b'), 0, (H - 0.35) / 2, D / 2); for (const y of [0.8, 1.7, 2.6]) put(d, new BoxGeometry(0.18, 0.1, D - 0.3), mat('#ffffff'), 0, y, D / 2); bake(d); d.position.set(s * W / 2, 0.02, -D / 2); g.add(d); return d; });
  return { g, right: doors[0], left: doors[1] };
}

export async function run(stage, signal, io) {
  stage.reset(); stage.cut(LOOK.parade);
  const set = phaser(stage), max = ballBudget(stage), R = 0.205 * Math.cbrt(600 / max), balls = new Balls3(max), house = makeGarage(), toss = tosser(stage); let phase, shaking = false; const go = (n) => { phase = n; set(n); };
  Object.assign(balls.walls, { minX: -9.5, maxX: 9, minZ: -2.6, maxZ: 3.6 }); stage.scene.add(house.g); ballMesh(stage, balls); patter(stage, balls);
  const back = { x: 0, y: 12, z: -D / 2 - 0.35, w: W + 0.4, h: 24, d: 0.7 }, front = { x: 0, y: 12, z: D / 2 + 0.35, w: W + 0.4, h: 24, d: 0.7 }, shut = { x: W / 2 + 0.35, y: 12, z: 0, w: 0.7, h: 24, d: D }, gate = { x: -W / 2 - 0.35, y: 12, z: 0, w: 0.7, h: 24, d: D };
  const cars = shuffle([...Array(KINDS).keys()]).map((k) => { const v = vehicle(stage, k); v.rotation.y = Math.PI; stage.scene.add(v); return v; }); let now = null, color, extra = 0;
  const drive = (v, to, ms, curve = ease, solid) => { const from = v.position.x; return stage.tween(ms, (k) => { const x = from + (to - from) * curve(k); v.roll(from > to ? v.position.x - x : x - v.position.x); v.position.x = x; if (solid) { solid.x = x; balls.wake(); } }); };
  const line = (skip, ms) => cars.slice(skip).forEach((v, i) => drive(v, QUEUE + i * GAP, ms));
  const swing = (d, to, ms) => { const from = d.rotation.y; play('door'); stage.tween(ms, (k) => { d.rotation.y = from + (to - from) * out(k); }); };
  function shake() { // the garage wobbles like jelly and every ball in it jumps
    if (balls.count) balls.kick(0, 0, 0, 4.5, 7); playFunny(); if (shaking) return; shaking = true;
    stage.tween(520, (k) => { const s = Math.sin(k * Math.PI * 4) * (1 - k); house.g.scale.set(1 + s * 0.05, 1 - s * 0.07, 1 + s * 0.05); }, () => { house.g.scale.setScalar(1); shaking = false; });
  }
  io.onTap = (x, y) => {
    const v = cars.find((c) => c.visible && stage.pick(x, y, [c]));
    if (phase === 'load') { extra += 8; play('plop'); }
    if (v) { play(`beep_${v.kind}`); if (v === now && phase !== 'burst' && phase !== 'leave') v.hop(); else v.trick(); return; } // inside the garage there is only room to hop
    if (stage.pick(x, y, [house.g])) { shake(); return; }
    if (kickAt(stage, balls, x, y)) playFunny(); else toss(x, y);
  };

  startMusic('garage'); setBed(true); go('parade'); play('motor');
  cars.forEach((v, i) => { v.position.x = QUEUE + 10 + i * GAP * 1.5; drive(v, QUEUE + i * GAP, until.scale(3600 + i * 700), out); });
  const hello = cars[0].kind === 0 ? single('car', signal) : null; hello?.catch(() => {});
  await until(6300, signal); stage.glide(LOOK.house, until.scale(1600), signal).catch(() => {}); await until(1700, signal); await hello;
  const list = visit('garage', 2);
  for (const [n, c] of list.entries()) {
    color = c; now = cars[n]; now.name = 'now'; stage.root.dataset.word = color.id; extra = 0; const block = { x: 0, y: 0.85, z: 0, w: 2.5, h: 1.7, d: 1.25 };
    go('enter'); swing(house.right, -2, 500); play('motor'); await until(500, signal);
    drive(now, 0, until.scale(2100)); await until(1100, signal); line(n + 1, until.scale(1600)); await until(1200, signal); swing(house.right, 0, 450); await until(1200, signal);
    go('load'); play('pour'); balls.blocks = [back, front, shut, gate, block]; const time = until.scale(3700), goal = Math.round(max * 0.68); let gone = 0, made = 0;
    const pour = stage.onFrame((dt) => { gone += dt * 1000; const want = Math.min(goal + 60, max, Math.floor(Math.min(1, gone / time) * goal) + extra); while (made < want) { balls.add(rand(-0.35, 0.35), H + rand(0.4, 1.4), rand(-0.35, 0.35), R, color.id, [rand(-1.8, 1.8), -6, rand(-1.4, 1.4)]); made++; }
      for (let i = 0; i < balls.count; i++) { const k = i * 3; if (balls.pos[k + 1] < H + 0.1) continue; for (const a of [k, k + 2]) { const far = Math.abs(balls.pos[a]) - 0.5; if (far > 0) { const d = -Math.sign(balls.pos[a]) * Math.min(far, 0.2); balls.pos[a] += d; balls.old[a] = balls.pos[a]; } } } // above the roof they stay in the funnel
    });
    await until(3700, signal); play('settle'); now.paint(PALETTE[color.id], 300); await until(300, signal);
    const jiggle = stage.onFrame((dt, t) => { if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) balls.kick(rand(-1.4, 1.4), 0.4, rand(-1, 1), 2, 2.6); });
    phase = 'word'; await nameIt(stage, color.id, color.langs[0], signal, { show: false }); jiggle(); pour();
    go('burst'); play('crash'); swing(house.left, 2.3, 220); balls.blocks = [back, front, shut, block];
    balls.kick(1.6, 1, 0, 5, 9); drive(now, OUT, until.scale(1500), out, block); stage.glide(LOOK.out, until.scale(1300), signal).catch(() => {});
    await until(400, signal); play('land'); await until(2600, signal);
    phase = 'word'; await nameIt(stage, color.id, color.langs[1] ?? color.langs[0], signal, { at: () => [now.position.x, 3.1, 0], height: 1.7 });
    play('honk'); now.hop(); await until(900, signal);
    go('leave'); play('motor'); drive(now, OUT - 11, until.scale(1500), (k) => k * k, block); await until(1500, signal);
    await swap(stage, signal, () => { now.visible = false; now.name = ''; balls.clear(); balls.blocks = []; house.left.rotation.y = 0; stage.cut(LOOK.house); });
  }
}
