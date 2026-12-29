// Number train: blocks pop into numbers to the beat, the train comes out of a tunnel and counts again, then giant numbers and shapes float over a winding track.
import { Group, Mesh, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, TorusGeometry, TubeGeometry, PlaneGeometry, CatmullRomCurve3, Vector3, MeshBasicMaterial, RoundedBoxGeometry } from '../../vendor/three.js';
import { put, mat, bake, engine, wagon, tree, PALETTE } from '../models.js';
import { letters, shapeSolid } from '../letters.js';
import { nameIt, showSign, NEXT } from '../naming.js';
import { play, playFunny, say, startMusic, setBed } from '../sound.js';
import { wait } from '../clock.js';
import { tosser, nearest, finger } from '../toss.js';
import { ride, phaser, until } from './common.js';

export const BEAT = 2000;
const STEP = 2.8, FIRST = 3.05, DECK = 0.78, SPEED = 1.1, TUNNEL = 60;
const INKS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'].map((id) => PALETTE[id]);
const side = (x) => ({ from: [x + 3, 4.6, 14], at: [x, 1.9, 0], fit: [8.4, 4.6], tall: { from: [x + 2.5, 5, 14], at: [x, 2.2, 0], fit: [4.9, 6] } });
const quarter = (x) => ({ from: [x + 8, 4, 12], at: [x, 2, 0], fit: [8, 4.8], tall: { from: [x + 7, 4.6, 12], at: [x, 2.2, 0], fit: [4.7, 6] } });
const mouth = { from: [TUNNEL + 17, 5, 7], at: [TUNNEL + 3.5, 2.1, 0], fit: [11, 5.6], tall: { from: [TUNNEL + 17, 6.5, 6], at: [TUNNEL + 3, 2.3, 0], fit: [6.2, 7] } };
const over = { from: [2, 14, 15], at: [0, 1.4, 0.3], fit: [13.5, 8.4], tall: { from: [2, 15, 15], at: [0, 1.6, 0.3], fit: [11, 11] } };

const CLOUD = new MeshBasicMaterial({ color: '#ffffff' });
function world() {
  const g = new Group(), ground = new Mesh(new PlaneGeometry(500, 300), mat('#93d66f', { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; g.add(ground); return { g, ground };
}
const hill = (g, x, z, w, h, c) => { const m = put(g, new SphereGeometry(1, 28, 14), mat(c, { roughness: 1 }), x, 0, z); m.scale.set(w, h, w * 0.7); m.castShadow = false; };
function straight() {
  const { g } = world(), rail = new Group(), hills = new Group();
  for (const z of [0.5, -0.5]) put(rail, new BoxGeometry(150, 0.08, 0.1), mat('#7f8896'), 25, 0.04, z); for (let x = -48; x < 98; x += 1.1) put(rail, new BoxGeometry(0.34, 0.06, 1.6), mat('#a8743f'), x, 0.01, 0); g.add(bake(rail));
  for (let i = 0; i < 15; i++) hill(hills, -46 + i * 9, -19 - (i % 3) * 4, 8 + (i % 4), 3.4 + (i % 3) * 1.2, ['#7cc65b', '#6fbb52', '#88cf67'][i % 3]); g.add(bake(hills));
  for (let i = 0; i < 20; i++) { const t = tree(); t.position.set(-44 + i * 5.1, 0, -4.2 - (i % 3) * 1.6); t.scale.setScalar(0.85 + (i % 4) * 0.13); g.add(t); }
  const w = new Group(); for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) put(w, new CylinderGeometry(0.09, 0.12, 3, 8), mat('#a8743f'), x, 1.5, z); put(w, new CylinderGeometry(1.15, 1.15, 1.5, 24), mat('#ef2d3c'), 0, 3.6, 0); for (const y of [3.1, 4.1]) put(w, new TorusGeometry(1.17, 0.06, 8, 28), mat('#ffffff'), 0, y, 0, Math.PI / 2); put(w, new ConeGeometry(1.4, 0.9, 24), mat('#1f7cf2'), 0, 4.8, 0); w.position.set(-19, 0, -3.3); g.add(bake(w));
  for (let i = 0; i < 9; i++) { const c = new Group(); for (const [x, y, r] of [[0, 0, 1], [1, -0.1, 0.75], [-1, -0.15, 0.7], [0.4, 0.5, 0.7]]) put(c, new SphereGeometry(r, 12, 8), CLOUD, x, y, 0); c.position.set(-40 + i * 14, 9 + (i % 3) * 1.6, -22); c.children.forEach((m) => { m.castShadow = false; }); g.add(bake(c)); }
  const t = new Group(); // the tunnel: a hill with a dark mouth and a stone arch
  for (const [x, z, a, h] of [[-9, -7, 9, 8], [-9, 7.5, 8, 6.5]]) hill(t, TUNNEL + x, z, a, h, '#6fbb52'); put(t, new CylinderGeometry(2.45, 3.6, 9, 28), mat('#6fbb52', { roughness: 1 }), TUNNEL - 4.95, 1.7, 0, 0, 0, -Math.PI / 2); hill(t, TUNNEL - 8.5, 0, 8, 8.6, '#7cc65b');
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; put(t, new RoundedBoxGeometry(0.9, 0.75, 0.72, 1, 0.1), mat(i % 2 ? '#c9b8a4' : '#b5a28c'), TUNNEL, 1.9 + Math.sin(a) * 1.95, Math.cos(a) * 1.95, a); } for (const z of [1.95, -1.95]) for (const y of [0.4, 1.15]) put(t, new RoundedBoxGeometry(0.9, 0.74, 0.7, 1, 0.1), mat(y < 1 ? '#c9b8a4' : '#b5a28c'), TUNNEL, y, z);
  bake(t); const dark = new Mesh(new CylinderGeometry(1.75, 1.75, 0.05, 28), new MeshBasicMaterial({ color: '#1b2230' })); dark.rotation.z = Math.PI / 2; dark.position.set(TUNNEL - 0.25, 1.9, 0); t.add(dark); const low = new Mesh(new BoxGeometry(0.05, 1.9, 3.5), dark.material); low.position.set(TUNNEL - 0.25, 0.95, 0); t.add(low); g.add(t); g.userData.tunnel = t;
  return g;
}
function winding(curve) {
  const { g } = world(), rail = new Group(), n = 60;
  for (const s of [0.5, -0.5]) { const edge = Array.from({ length: n }, (_, i) => { const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n); return new Vector3(p.x - t.z * s, 0.05, p.z + t.x * s); }); put(rail, new TubeGeometry(new CatmullRomCurve3(edge, true), 150, 0.05, 6, true), mat('#7f8896')); }
  for (let i = 0; i < 48; i++) { const p = curve.getPointAt(i / 48), t = curve.getTangentAt(i / 48); put(rail, new BoxGeometry(0.3, 0.05, 1.5), mat('#a8743f'), p.x, 0.01, p.z, 0, -Math.atan2(t.z, t.x), 0); } g.add(bake(rail));
  for (const [x, z, s] of [[0, 0, 1.2], [1.4, -0.9, 0.8], [-1.3, 0.7, 0.9], [-8.4, -4, 1.3], [8.6, -3, 1.2], [-8, 4, 1], [8, 5, 1.1], [0, -8.5, 1.3], [-4, -9, 1], [4.5, -8.8, 1.1]]) { const t = tree(); t.position.set(x, 0, z); t.scale.setScalar(s); g.add(t); } return g;
}

export async function run(stage, signal, io) {
  stage.reset();
  const plan = ride(), set = phaser(stage); let phase; const go = (n) => { phase = n; set(n); };
  const line = straight(); stage.scene.add(line);
  const loop = new CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = 5 + 1.15 * Math.sin(a * 3); return new Vector3(Math.cos(a) * r, 0, -Math.sin(a) * r); }), true), round = loop.getLength(), bend = winding(loop); bend.visible = false; stage.scene.add(bend);

  // The counting train: ten blocks that become ten numbers.
  const train = new Group(), loco = engine(stage, 0), cars = [loco]; train.add(loco); line.add(train);
  const loads = Array.from({ length: 10 }, (_, i) => {
    const w = wagon(stage, 0), l = new Group(), ink = INKS[i % INKS.length], box = new Group(); w.position.x = -FIRST - i * STEP; cars.push(w); train.add(w); l.position.y = DECK; l.name = `load ${i + 1}`; w.add(l);
    put(box, new RoundedBoxGeometry(1.5, 1.5, 1.15, 3, 0.16), mat(ink), 0, 0.75, 0); for (const z of [0.58, -0.58]) put(box, new RoundedBoxGeometry(1.05, 1.05, 0.04, 1, 0.02), mat('#ffffff'), 0, 0.75, z); l.add(box);
    const sign = letters(String(i + 1), ink), s = Math.min(2.7, 2.5 / sign.userData.width); sign.userData.mats.forEach((m) => { m.depthTest = m.depthWrite = true; m.transparent = false; m.alphaTest = 0.45; }); sign.children.forEach((m) => { m.castShadow = true; m.renderOrder = 0; }); sign.visible = false; sign.scale.setScalar(s); const base = 0.36 * s; sign.position.y = base; l.add(sign);
    return Object.assign(l, { box, sign, base, size: s });
  });
  // The second train, on the winding track.
  const two = [engine(stage, 1), ...Array.from({ length: 4 }, (_, i) => { const w = wagon(stage, 1); for (const [x, z] of [[-0.5, 0], [0.5, 0]]) put(w, new SphereGeometry(0.46, 18, 12), mat(INKS[(i * 2 + (x > 0)) % INKS.length], { roughness: 0.28 }), x, DECK + 0.46, z); return w; })]; two.forEach((c) => { c.scale.setScalar(0.8); bend.add(c); });
  const puffs = Array.from({ length: 7 }, () => { const p = new Mesh(new SphereGeometry(0.3, 10, 8), CLOUD); p.visible = false; stage.scene.add(p); return p; }); let puffAt = 0, puffNo = 0;

  let speed = 0, far = 0, focus = 0, aim = null, look = side; const v = new Vector3();
  stage.onFrame((dt, t) => {
    if (line.visible) {
      train.position.x += speed * dt; cars.forEach((c, i) => { c.roll(speed * dt); c.position.y = Math.abs(Math.sin(t * 7 + i)) * 0.03; });
      if (aim !== null) { focus += (aim - focus) * Math.min(1, dt * 2.6); stage.cut(look(train.position.x + focus)); }
      for (const l of loads) if (l.sign.visible) { l.sign.getWorldPosition(v); l.sign.rotation.y = Math.atan2(stage.camera.position.x - v.x, stage.camera.position.z - v.z); }
    } else {
      far += dt * 2.5; two.forEach((c, i) => { const u = (((far - (i ? 2.44 + (i - 1) * 2.2 : 0)) / round) % 1 + 1) % 1, p = loop.getPointAt(u), d = loop.getTangentAt(u); c.position.set(p.x, 0, p.z); c.rotation.y = -Math.atan2(d.z, d.x); c.roll(dt * 3); if (c.hopAt < 1) { c.hopAt = Math.min(1, c.hopAt + dt * 2.2); c.position.y = Math.sin(c.hopAt * Math.PI) * 0.9; } });
    }
    if ((puffAt += dt) > 0.45) { puffAt = 0; const p = puffs[puffNo++ % puffs.length], e = line.visible ? loco : two[0]; e.localToWorld(p.position.copy(e.userData.top)); p.visible = true; const y = p.position.y; stage.tween(1700, (k) => { p.position.y = y + k * 2; p.scale.setScalar((0.5 + k * 1.3) * (1 - k * k * 0.95)); }, () => { p.visible = false; }); }
  });
  const jump = (l) => { if (l.busy) return; l.busy = true; stage.tween(480, (k) => { const s = Math.sin(k * Math.PI); l.sign.position.y = l.base + s * 1.1; l.sign.scale.set(l.size * (1 - s * 0.08), l.size * (1 + s * 0.12), l.size); }, () => { l.busy = false; }); };
  function open(l, i) {
    if (l.userData.open) { jump(l); return; }
    l.userData.open = true; play('ding', i); l.sign.visible = true; l.sign.scale.setScalar(0.01);
    stage.tween(150, (k) => l.box.scale.set(1 + k * 0.25, 1 - k * 0.98, 1 + k * 0.25), () => { l.box.visible = false; });
    stage.tween(420, (k) => { l.sign.scale.setScalar(Math.max(0.01, l.size * (1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2))); l.sign.position.y = l.base + Math.sin(k * Math.PI) * 0.7; });
  }
  let toots = 0; const toss = tosser(stage), toot = () => play(toots++ % 3 === 2 ? 'bell' : 'toot');
  io.onTap = (x, y) => {
    if (line.visible) {
      const reach = Math.min(stage.size.w, stage.size.h) * 0.22; let best = -1, near = reach; loads.forEach((l, i) => { l.getWorldPosition(v); v.y += 0.8; const s = stage.project(v.toArray()), d = Math.hypot(s.x - x, s.y - y); if (d < near) { near = d; best = i; } });
      if (best >= 0) { const was = loads[best].userData.open; open(loads[best], best); if (was) playFunny(); return; }
      if (stage.pick(x, y, [loco])) { loco.hop(); toot(); return; }
    } else { const c = nearest(stage, two, x, y, finger(stage), 0.8); if (c === two[0]) { c.hop(); toot(); return; } if (c) { c.hopAt = 0; playFunny(); return; } }
    toss(x, y);
  };
  // Each number starts on the beat; if a voice runs longer, the next one waits for it.
  async function numbers(lang, on) { for (let i = 0; i < 10; i++) { const id = `n${i + 1}`; stage.root.dataset.word = id; const after = on(i); await Promise.all([say(id, lang, signal), wait(until.scale(BEAT), signal)]); after?.(); } }

  startMusic('train'); setBed(false); go('enter'); play('toot'); play('bell');
  train.position.x = -25; focus = 0; aim = null; stage.cut(side(-17)); speed = 0;
  const run = until.scale(4800), goal = -16; stage.tween(run, (k) => { const x = -25 + (goal + 25) * k, d = x - train.position.x; train.position.x = x; cars.forEach((c) => c.roll(d)); }, () => { speed = SPEED; focus = -17 - train.position.x; aim = -1.2; });
  await until(5900, signal);
  go('count'); await numbers(plan.first, (i) => { aim = -FIRST - i * STEP + 0.35; open(loads[i], i); });
  go('tunnel'); play('whoosh'); aim = null; train.position.x = TUNNEL - 2.4; speed = 3.4; stage.cut(mouth); play('toot'); await until(4000, signal);
  go('again'); train.position.x = -14; speed = SPEED; focus = -FIRST; look = quarter; aim = -FIRST; stage.cut(quarter(train.position.x + focus)); await numbers(plan.second, (i) => { aim = -FIRST - i * STEP + 0.2; jump(loads[i]); play('ding', i); });
  go('winding'); play('whoosh'); aim = null; line.visible = false; bend.visible = true; stage.cut(over); play('toot');
  const high = [0, 4.6, 1];
  await numbers(plan.winding, (i) => { const s = showSign(stage, letters(String(i + 1), INKS[i % INKS.length]), high, 5.4); play('ding', i); stage.tween(until.scale(BEAT) - 420, () => {}, () => s.leave()); return () => s.gone(); });
  if (plan.shapes.length) { go('shapes'); for (const s of plan.shapes) { stage.root.dataset.word = s.id; await wait(NEXT, signal); play('ding', 8); await nameIt(stage, s.id, s.lang, signal, { at: high, height: 4.8, sign: shapeSolid(s.id) }); } }
}
