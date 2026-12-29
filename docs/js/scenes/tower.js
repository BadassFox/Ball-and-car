// Hammer tower: the mallet knocks balls through the top, they trundle down a spiral of wooden steps and line up at the bottom.
import { Group, Mesh, SphereGeometry, BoxGeometry, CylinderGeometry, TorusGeometry, CatmullRomCurve3, Vector3 } from '../../vendor/three.js';
import { ballMaterial, ballHex } from '../balls3.js';
import { put, mat, bake, PALETTE } from '../models.js';
import { shuffle } from '../words.js';
import { nameIt } from '../naming.js';
import { play, playFunny, startMusic, setBed } from '../sound.js';
import { tosser, nearest, finger } from '../toss.js';
import { visit, phaser, beat, until, ease, swap } from './common.js';

const R = 0.42, TOP = 6.4, HIGH = 5, LOW = 0.5, TURNS = 2.5, STEPS = 32, MANY = 6, REACH = 1.7, HOLE = 1.08;
const WOOD = ['#e9bf88', '#dba768', '#f4d6aa'];
const LOOK = {
  top: { from: [0, 15, 9.5], at: [0, 6.2, 0.2], fit: [6, 5.2], tall: { from: [0, 14, 11], at: [0, 5.6, 0.2], fit: [5.4, 5] } },
  steps: { from: [-2, 6.6, 14], at: [0, 4.1, 0.4], fit: [5.2, 3.5], tall: { from: [-2, 7.4, 14], at: [0, 3.9, 0.4], fit: [4.5, 5] } }, // in among the balls
  lower: { from: [-1.5, 5, 14], at: [0, 2, 0.9], fit: [6, 3.9], tall: { from: [-1.5, 6.4, 14], at: [0, 2.5, 0.8], fit: [5.4, 5.4] } },
  row: { from: [0, 4.2, 14], at: [0, 1.6, 2.8], fit: [6.8, 4], tall: { from: [0, 6, 14], at: [0, 2.2, 2.6], fit: [6.9, 5] } },
};
const spin = (u) => Math.PI * (1 + 2 * TURNS * (1 - u)), slot = (i) => (MANY - 1) / 2 * R * 2.06 - i * R * 2.06;

function makeTower() {
  const g = new Group();
  put(g, new CylinderGeometry(2.7, 2.9, 0.3, 40), mat(WOOD[1]), 0, 0.15, 0); put(g, new CylinderGeometry(0.62, 0.7, HIGH, 24), mat(WOOD[0]), 0, HIGH / 2, 0);
  for (let j = 0; j < STEPS; j++) { const u = (j + 0.5) / STEPS, a = spin(u); put(g, new BoxGeometry(1.75, 0.2, 1.0), mat(WOOD[j % 3]), Math.cos(a) * 1.4, HIGH + (LOW - HIGH) * u - 0.12, Math.sin(a) * 1.4, 0, -a, 0); }
  put(g, new CylinderGeometry(2.05, 2.05, 1.05, 40), mat(WOOD[2]), 0, TOP - 0.62, 0); for (const y of [TOP - 1.08, TOP - 0.18]) put(g, new TorusGeometry(2.06, 0.08, 8, 40), mat('#ef2d3c'), 0, y, 0, Math.PI / 2);
  put(g, new BoxGeometry(MANY * R * 2.06 + 0.5, 0.16, 1.05), mat(WOOD[0]), 0, 0.08, 3.4); for (const z of [2.92, 3.88]) put(g, new BoxGeometry(MANY * R * 2.06 + 0.5, 0.34, 0.1), mat(WOOD[1]), 0, 0.17, z); put(g, new BoxGeometry(0.14, 0.6, 1.05), mat('#ef2d3c'), slot(0) + R + 0.1, 0.3, 3.4);
  return bake(g);
}
function makeTop() { // the turning lid, with one hole a quarter turn apart
  const g = new Group(); put(g, new CylinderGeometry(2.15, 2.15, 0.14, 40), mat(WOOD[0]), 0, -0.07, 0); put(g, new CylinderGeometry(0.3, 0.3, 0.3, 20), mat('#ef2d3c'), 0, 0.1, 0);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 2 - (i * Math.PI) / 2, x = Math.cos(a) * HOLE, z = Math.sin(a) * HOLE; put(g, new CylinderGeometry(R + 0.06, R + 0.06, 0.02, 24), mat('#7a5230'), x, 0.005, z); put(g, new TorusGeometry(R + 0.08, 0.07, 8, 26), mat('#ffffff'), x, 0.02, z, Math.PI / 2); }
  bake(g); g.position.y = TOP; return g;
}
function makeMallet() { // swings from its grip, which sits at the origin
  const g = new Group(); put(g, new CylinderGeometry(0.1, 0.1, 2.5, 12), mat(WOOD[1]), 1.25, 0, 0, 0, 0, Math.PI / 2); put(g, new CylinderGeometry(0.42, 0.42, 1.15, 24), mat('#ef2d3c'), 2.5, 0, 0); for (const y of [0.5, -0.5]) put(g, new CylinderGeometry(0.45, 0.45, 0.16, 24), mat('#ffd21f'), 2.5, y, 0);
  bake(g); g.rotation.order = 'YXZ'; g.rotation.y = Math.PI - 0.35; g.position.set(2.35, TOP + 1.05, HOLE + 0.85); return g;
}

export async function run(stage, signal, io) {
  stage.reset(); stage.cut(LOOK.top);
  const lid = makeTop(), mallet = makeMallet(), tower = makeTower(), shape = stage.own(new SphereGeometry(R, 24, 16)), small = stage.own(new SphereGeometry(0.24, 16, 12)), toss = tosser(stage), extras = new Set(); stage.scene.add(tower, lid, mallet);
  const make = (id, name = '') => { const m = new Mesh(shape, ballMaterial()); m.material.color.set(ballHex(id)); m.castShadow = m.receiveShadow = true; m.name = name; return m; };
  const REST = 0.5, DOWN = -0.1; mallet.rotation.z = REST;
  let phase, color, inHoles = [], rolled = [], knocked = 0, swinging = false, queued = 0, swings = 0; const set = phaser(stage), go = (n) => { phase = n; set(n); };

  function swing() {
    if (swinging) { queued = Math.min(1, queued + 1); return; }
    if (knocked >= MANY) return;
    swinging = true; stage.root.dataset.swings = ++swings; const mine = inHoles[0]; let hit = false; knocked++;
    stage.tween(420, (k) => {
      const a = k < 0.35 ? REST + (k / 0.35) * 0.35 : k < 0.55 ? REST + 0.35 - ((k - 0.35) / 0.2) * (REST + 0.35 - DOWN) : DOWN + ((k - 0.55) / 0.45) * (REST - DOWN); mallet.rotation.z = a;
      if (k >= 0.55 && !hit) { hit = true; play('knock'); bounce(inHoles.slice(1), 0.35); stage.tween(160, (q) => { mine.position.y = 0.14 - q * 1.1; }, () => { play('plop'); if (knocked < MANY) stage.tween(260, (q) => { mine.position.y = -0.6 + ease(q) * 0.74; }); else mine.visible = false; }); }
    }, () => { swinging = false; if (queued) { queued = 0; swing(); } });
  }
  const exit = [[-REACH, LOW + R, 0], [-2.35, 0.42 + R, 1.3], [-2.75, 0.2 + R, 2.6], [-2.45, 0.16 + R, 3.3]];
  function release(i, down, along) { // a planned path, so no ball can ever get stuck
    const b = make(color.id, 'rolled'), path = new CatmullRomCurve3([...exit, [slot(i) * 0.5 - 1.2, 0.16 + R, 3.4], [slot(i), 0.16 + R, 3.4]].map((q) => new Vector3(...q)), false, 'centripetal'); let u = 0, k = 0, was = -1; stage.scene.add(b); rolled.push(b); b.userData.lift = 0; b.userData.slot = i;
    const off = stage.onFrame((dt) => {
      if (u < 1) {
        u = Math.min(1, u + (dt * 1000) / down); const a = spin(u), f = u * STEPS, n = Math.floor(f); if (n !== was) { was = n; play('clack', n); }
        b.position.set(Math.cos(a) * REACH, HIGH + (LOW - HIGH) * u + R + Math.abs(Math.sin((f - n) * Math.PI)) * 0.16 + b.userData.lift, Math.sin(a) * REACH);
      } else if (k < 1) { k = Math.min(1, k + (dt * 1000) / along); path.getPointAt(1 - (1 - k) ** 1.6, b.position); b.position.y += b.userData.lift; if (k === 1) { play('clack', 4); b.position.y -= b.userData.lift; b.userData.home = true; off(); } }
    });
  }
  // A tapped ball jumps. In the row each one has its own note, low to high from left to right, like a xylophone.
  function hop(b) {
    const d = b.userData; play('ding', [0, 1, 2, 4, 5, 7][MANY - 1 - d.slot]); if (!d.home) play('squeak'); if (d.busy) return; d.busy = true; const home = 0.16 + R;
    stage.tween(480, (k) => { d.lift = Math.sin(k * Math.PI) * 1.1; if (d.home) b.position.y = home + d.lift; }, () => { d.busy = false; d.lift = 0; if (d.home) b.position.y = home; play('clack', 6); });
  }
  // A tap on the tower lets a small extra ball out right there. It runs down the inside of the steps and off the front.
  const drop = (b) => { extras.delete(b); b.removeFromParent(); b.material.dispose(); };
  function extra(y) {
    if (extras.size >= 8) return false;
    const near = Math.min(0.85, Math.max(0, (HIGH - y) / (HIGH - LOW))); let u = near, best = -9; for (let q = -0.2; q <= 0.2; q += 0.01) { const f = Math.sin(spin(near + q)) - Math.abs(q); if (near + q >= 0 && near + q < 0.95 && f > best) { best = f; u = near + q; } }
    const r = 0.24, b = new Mesh(small, ballMaterial()), v = new Vector3(); let was = -1, fall = 0; b.material.color.set(ballHex(color.id)); b.castShadow = true; b.name = 'extra'; stage.scene.add(b); extras.add(b);
    const off = stage.onFrame((dt) => {
      if (!extras.has(b)) { off(); return; }
      if (u < 1) { u = Math.min(1, u + dt / 3.4); const a = spin(u), f = u * STEPS, n = Math.floor(f); if (n !== was) { was = n; play('tick'); } b.position.set(Math.cos(a) * 0.98, HIGH + (LOW - HIGH) * u + r + Math.abs(Math.sin((f - n) * Math.PI)) * 0.3, Math.sin(a) * 0.98); if (u === 1) v.set(-3.4, 3, 1.6); return; }
      fall += dt; v.y -= 16 * dt; b.position.addScaledVector(v, dt); if (b.position.y < r) { b.position.y = r; v.y = Math.abs(v.y) * 0.6; } b.scale.setScalar(Math.max(0.01, Math.min(1, 2.4 - fall * 2))); if (fall > 1.2) { off(); drop(b); }
    }); return true;
  }
  const bounce = (list, high) => { for (const b of list) { if (!b.visible || b.userData.busy) continue; b.userData.busy = true; const y = b.position.y; const free = () => !(swinging && b === inHoles[0]); stage.tween(420, (k) => { if (free()) b.position.y = y + Math.sin(k * Math.PI) * high; }, () => { if (free()) b.position.y = y; b.userData.busy = false; }); } }; // the mallet wins
  io.onTap = (x, y) => {
    if (phase === 'enter') { bounce(inHoles, 0.9); playFunny(); return; }
    if (phase === 'hit') { if (knocked < MANY) swing(); else { bounce(inHoles.slice(1), 0.7); playFunny(); } return; }
    const b = nearest(stage, rolled, x, y, finger(stage)); if (b) { hop(b); return; }
    const hit = stage.pick(x, y, [tower]); if (hit && hit.point.y > 0.5 && extra(hit.point.y)) { play('pop'); return; }
    toss(x, y);
  };

  startMusic('tower'); setBed(true);
  for (color of visit('tower', 1)) {
    stage.root.dataset.word = color.id;
    inHoles = [color.id, ...shuffle(Object.keys(PALETTE).filter((c) => c !== color.id)).slice(0, 3)].map((id, i) => { const b = make(id), a = Math.PI / 2 - (i * Math.PI) / 2; b.position.set(Math.cos(a) * HOLE, 0.14, Math.sin(a) * HOLE); lid.add(b); return b; });
    knocked = queued = 0; stage.cut(LOOK.top);
    go('enter'); play('roll'); stage.tween(until.scale(1500), (k) => { lid.rotation.y = -Math.PI * 1.5 * (1 - ease(k)); });
    await until(2000, signal);
    go('hit'); swing(); let since = 0; const each = until.scale(1100);
    while (knocked < MANY || swinging) { since += await beat(signal); if (since >= each) { since = 0; if (!swinging) swing(); } }
    await until(700, signal);
    go('roll'); stage.glide(LOOK.steps, until.scale(1600), signal).then(() => stage.glide(LOOK.lower, until.scale(4600), signal)).catch(() => {});
    for (let i = 0; i < 6; i++) { release(i, until.scale(6200), until.scale(1500)); if (i < 5) await until(1250, signal); if (i === 4) { go('line'); stage.glide(LOOK.row, until.scale(3500), signal).catch(() => {}); } }
    const last = rolled.at(-1); while (!last.userData.home) await beat(signal);
    await until(2300, signal);
    await nameIt(stage, color.id, color.langs[0], signal, { at: [0, stage.size.tall ? 3.2 : 2.6, 3.4], height: 1.9 });
    phase = 'gone'; await swap(stage, signal, () => { for (const b of [...inHoles, ...rolled]) { b.removeFromParent(); b.material.dispose(); } rolled = []; for (const b of [...extras]) drop(b); });
  }
}
