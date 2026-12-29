// Ball machine: the cart fires balls at a tube that is already full, everything goes quiet, the tube lets go, and the color is named over the pile.
import { InstancedMesh, SphereGeometry, CylinderGeometry, TorusGeometry, Mesh, Group, MeshStandardMaterial, Matrix4, Vector3 } from '../../vendor/three.js';
import { Balls3, ballBudget, ballMesh, ballMaterial, ballHex } from '../balls3.js';
import { cart as makeCart, put, mat } from '../models.js';
import { nameIt } from '../naming.js';
import { play, playFunny, startMusic, setBed, hum } from '../sound.js';
import { tosser } from '../toss.js';
import { visit, single, phaser, beat, until, patter, rand, out, kickAt, swap } from './common.js';

const R = 0.24, LAYER = R * 1.7, TUBE = { x: -2.1, z: -0.6, r: 1.28, low: 3.1, high: 7.6 }, HOME = 2.3, AWAY = 13;
const VIEW = { from: [0.4, 6.2, 16], at: [0, 3.2, 0], fit: [12, 8], tall: { from: [0.4, 9, 16], at: [0, 3.4, 0.5], fit: [7.2, 8.4] } };

function makeTube(stage) {
  const g = new Group(), rows = Math.ceil((TUBE.high - TUBE.low) / LAYER), balls = new InstancedMesh(new SphereGeometry(R, 14, 10), ballMaterial(), rows * 19), m = new Matrix4(); g.name = 'tube';
  let n = 0;
  for (let y = 0; y < rows; y++) for (const [many, r] of [[1, 0], [6, R * 2.05], [12, R * 4.15]]) for (let i = 0; i < many; i++) { const a = ((i + (y % 2) * 0.5) / many) * Math.PI * 2; balls.setMatrixAt(n++, m.makeTranslation(Math.cos(a) * r, y * LAYER + R + rand(-0.03, 0.03), Math.sin(a) * r)); }
  balls.castShadow = true; balls.frustumCulled = false; g.add(balls); g.userData.balls = n;
  const glass = new Mesh(new CylinderGeometry(TUBE.r, TUBE.r, 4.8, 32, 1, true), new MeshStandardMaterial({ color: '#d5ecff', transparent: true, opacity: 0.28, roughness: 0.05, side: 2, depthWrite: false })); glass.position.y = 2.4; g.add(glass);
  for (const y of [0, 2.4, 4.8]) put(g, new TorusGeometry(TUBE.r + 0.03, y ? 0.07 : 0.13, 8, 32), mat(y ? '#ffffff' : '#ff8a1a'), 0, y, 0, Math.PI / 2);
  const lid = put(g, new CylinderGeometry(TUBE.r, TUBE.r, 0.1, 32), mat('#ef6a00'), 0, -0.02, 0);
  for (const s of [1, -1]) put(g, new CylinderGeometry(0.1, 0.13, TUBE.low, 12), mat('#1f7cf2'), s * TUBE.r * 0.78, -TUBE.low / 2, -TUBE.r * 0.78);
  g.position.set(TUBE.x, TUBE.low, TUBE.z); stage.scene.add(g);
  return { g, lid, level(k) { balls.count = Math.round(n * k); }, paint(id) { balls.material.color.set(ballHex(id)); } };
}

export async function run(stage, signal, io) {
  stage.reset(); stage.cut(VIEW);
  const set = phaser(stage), max = ballBudget(stage), balls = new Balls3(max);
  Object.assign(balls.walls, { minX: -6, maxX: 6, minZ: -3.2, maxZ: 5 });
  const mesh = ballMesh(stage, balls), tube = makeTube(stage), toss = tosser(stage), cart = makeCart(stage); cart.rotation.y = Math.PI; stage.scene.add(cart); patter(stage, balls);
  let color, left = 0, shots = 0, phase; const go = (n) => { phase = n; set(n); };
  const roll = (from, to, ms) => stage.tween(ms, (k) => { const x = from + (to - from) * out(k); cart.roll(Math.abs(x - cart.position.x)); cart.position.x = x; });
  function shoot() {
    const b = new Mesh(mesh.geometry, mesh.material.clone()), a = cart.muzzle(), top = new Vector3(TUBE.x + rand(-0.5, 0.5), TUBE.high + 0.2, TUBE.z), miss = shots % 4 === 3; b.material.color.set(ballHex(color.id)); b.scale.setScalar(R * 1.25); b.castShadow = true; stage.scene.add(b); shots++;
    const end = miss ? new Vector3(TUBE.x + TUBE.r + R, rand(5, 6.6), TUBE.z) : top;
    cart.kickback(); play('shoot', Math.min(15, shots));
    stage.tween(520, (k) => { b.position.lerpVectors(a, end, k); b.position.y += Math.sin(k * Math.PI) * 1.5; }, () => {
      stage.scene.remove(b); b.material.dispose(); play(miss ? 'clack' : 'plop');
      if (miss) balls.add(end.x, end.y, end.z, R, color.id, [rand(2, 4), 1, rand(-0.5, 2)]);
    });
  }
  io.onTap = (x, y) => {
    if (phase === 'load') { shoot(); left -= 350; return; }
    if (stage.pick(x, y, [cart])) { cart.kickback(); toss.from(cart.muzzle(), color.id, R * 1.25); play('shoot', shots++ % 16); return; }
    if (phase !== 'hush' && stage.pick(x, y, [tube.g])) { play('boing'); stage.tween(600, (k) => { tube.g.rotation.z = Math.sin(k * Math.PI * 5) * 0.06 * (1 - k); }); return; }
    if (kickAt(stage, balls, x, y)) playFunny(); else toss(x, y);
  };

  startMusic('machine'); setBed(true);
  let first = true;
  for (color of visit('machine', 1)) {
    stage.root.dataset.word = color.id;
    balls.clear(); balls.blocks.length = 0; tube.paint(color.id); tube.level(1); tube.lid.visible = true; shots = 0;
    go('enter'); play('motor'); cart.position.x = AWAY; roll(AWAY, HOME, 1500);
    const intro = first ? single('ball', signal) : null; first = false;
    await until(2000, signal); await intro;
    go('load'); left = until.scale(9000); const all = left; let since = 1e9, spent = 0;
    while (left > 0 || spent < 1000) { // it fires by itself, faster and faster; every tap fires one more and hurries it
      hum(true, 1 - left / all);
      if (since >= (left > all * 0.44 ? 800 : 300)) { shoot(); since = 0; }
      const ms = await beat(signal); since += ms; spent += ms; left -= ms;
    }
    go('hush'); hum(false); setBed(true);
    stage.tween(1000, (k) => { tube.g.rotation.z = Math.sin(k * 70) * 0.025 * k; tube.g.position.x = TUBE.x + Math.sin(k * 90) * 0.05 * k; });
    await until(1000, signal);
    go('flood'); tube.lid.visible = false; tube.g.rotation.z = 0; play('pour'); roll(HOME, HOME + 1, 700); balls.blocks.push({ x: HOME + 1, y: 0.7, z: 0, w: 2.4, h: 1.4, d: 1.7 });
    const time = until.scale(3600), start = balls.count, goal = max - start; let gone = 0;
    const pour = stage.onFrame((dt) => {
      gone += dt * 1000; const want = Math.min(goal, Math.floor((gone / time) * goal));
      while (balls.count - start < want) { const a = rand(0, 7), r = Math.sqrt(Math.random()) * (TUBE.r - R); balls.add(TUBE.x + Math.cos(a) * r, TUBE.low - R + rand(-0.5, 0.3), TUBE.z + Math.sin(a) * r, R, color.id, [rand(0, 3.4), -7, rand(-1, 2.4)]); }
      tube.level(1 - Math.min(1, gone / time)); if (balls.count - start >= goal) pour();
    });
    await until(6200, signal); play('settle'); await until(1800, signal); pour();
    await nameIt(stage, color.id, color.langs[0], signal, { at: [0, stage.size.tall ? 5 : 4.3, 1], height: 2.3 });
    phase = 'gone'; await swap(stage, signal, () => balls.clear());
  }
}
