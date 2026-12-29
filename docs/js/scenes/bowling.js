// Animal bowling: the color comes up on a ball, the ball knocks the animals flying, and the animal of that color jumps out big.
import { Mesh, SphereGeometry, CylinderGeometry, TorusGeometry, RoundedBoxGeometry, Group } from '../../vendor/three.js';
import { ballMaterial, ballHex } from '../balls3.js';
import { put, mat, bake, pin, PALETTE } from '../models.js';
import { nameIt, NEXT } from '../naming.js';
import { play, playFunny, startMusic, setBed } from '../sound.js';
import { tosser } from '../toss.js';
import { visit, phaser, beat, until, rand, ease, out } from './common.js';

const R = 0.95, NEAR = 6.2, PINS = -4.6;
const LOOK = { from: [0, 8, 17], at: [0, 1.3, 1.2], fit: [10, 9.6], tall: { from: [0, 8, 15], at: [0, 2.2, 0], fit: [6.4, 9] } };
const CLOSE = { from: [0, 4.4, 15], at: [0, 2.6, -1], fit: [9, 7], tall: { from: [0, 5, 15], at: [0, 2.7, -1], fit: [5.6, 7.6] } };
const springy = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

function makeLane() {
  const g = new Group();
  for (let i = 0; i < 7; i++) put(g, new RoundedBoxGeometry(0.88, 0.1, 21, 1, 0.03), mat(['#f0cb95', '#e6b878'][i % 2]), (i - 3) * 0.88, -0.02, -0.4);
  for (const s of [1, -1]) { put(g, new CylinderGeometry(0.24, 0.24, 21, 16), mat(s > 0 ? '#1f7cf2' : '#ef2d3c'), s * 3.4, 0.22, -0.4, Math.PI / 2); }
  put(g, new RoundedBoxGeometry(8.4, 1.1, 0.7, 2, 0.2), mat('#8b4fe0'), 0, 5.6, -10.4); for (const s of [1, -1]) put(g, new RoundedBoxGeometry(0.7, 6, 0.7, 2, 0.2), mat('#ffd21f'), s * 3.9, 3, -10.4); for (let i = 0; i < 10; i++) put(g, new RoundedBoxGeometry(0.76, 5.2, 0.2, 1, 0.08), mat(i % 2 ? '#ffffff' : '#7cc7ff'), (i - 4.5) * 0.74, 2.7, -10.6);
  put(g, new CylinderGeometry(R * 1.12, R * 1.12, 0.04, 32), mat('#2a3347'), 0, 0.03, NEAR); put(g, new TorusGeometry(R * 1.16, 0.12, 10, 36), mat('#ffffff'), 0, 0.06, NEAR, Math.PI / 2);
  return bake(g);
}

export async function run(stage, signal, io) {
  stage.reset(); stage.cut(LOOK);
  const set = phaser(stage), toss = tosser(stage); let phase, spoke = 0, early = false, big = null; const go = (n) => { phase = n; set(n); };
  const pins = Object.keys(PALETTE).map((id) => pin(stage, id)), spots = []; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) spots.push([(i - row / 2) * 1.5, PINS - row * 1.15]);
  const ball = new Mesh(new SphereGeometry(R, 36, 24), ballMaterial({ roughness: 0.18 })); ball.castShadow = ball.receiveShadow = true; for (const [x, y] of [[0.2, 0.1], [-0.2, 0.1], [0, -0.22]]) put(ball, new CylinderGeometry(0.1, 0.1, 0.08, 14), mat('#2a3347'), x, y + 0.45, 0.78, 1.05);
  stage.scene.add(makeLane(), ball, ...pins); ball.visible = false;
  const stand = (p, i) => { p.position.set(spots[i][0], 0, spots[i][1]); p.rotation.set(0, -Math.PI / 2, 0); p.visible = true; };
  const call = () => { play(`animal_${big.colorId}`); big.wiggle(); };
  io.onTap = (x, y) => {
    if (big && phase === 'animal') { call(); return; }
    if (phase === 'word') { early = true; play('boing'); stage.tween(300, (k) => { ball.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12); }); return; }
    const p = pins.find((q) => q.visible && stage.pick(x, y, [q])); if (!p) { toss(x, y); return; }
    p.wiggle(); const t = performance.now(); if (t - spoke > 900) { spoke = t; play(`animal_${p.colorId}`); } else playFunny(); // each animal answers in its own voice
  };

  startMusic('bowling'); setBed(true); go('parade');
  pins.forEach((p) => { p.visible = false; });
  for (const [i, p] of pins.entries()) { stand(p, i); stage.tween(330, (k) => { p.position.y = 6 * (1 - k * k); p.scale.y = k > 0.9 ? 0.85 + (k - 0.9) * 1.5 : 1; }, () => { play('knock'); p.scale.y = 1; }); await until(520, signal); }
  await until(800, signal);
  for (const color of visit('bowling', 1)) {
    stage.root.dataset.word = color.id; early = false; ball.material.color.set(ballHex(color.id)); ball.rotation.set(0, 0, 0); ball.visible = true; phase = 'word';
    stage.tween(420, (k) => { ball.position.set(0, -R + springy(k) * R * 2, NEAR); }); play('rise');
    await nameIt(stage, color.id, color.langs[0], signal, { at: [0, 4, 2], height: 2 });
    let rest = NEXT; while (rest > 0 && !early) rest -= await beat(signal);
    go('bowl'); play('bowl'); const roll = until.scale(1900), end = PINS + 0.9;
    stage.tween(roll, (k) => { ball.position.z = NEAR + (end - NEAR) * k ** 1.25; ball.rotation.x = -((NEAR - ball.position.z) / R); ball.position.y = R + 0.03; }); stage.glide(CLOSE, roll, signal).catch(() => {});
    await until(1900, signal);
    go('crash'); play('crash'); stage.tween(500, (k) => { ball.position.z = end - k * 6.5; ball.rotation.x -= 0.2; }, () => { ball.visible = false; });
    pins.forEach((p, i) => {
      const [x, z] = spots[i], side = x || rand(-0.6, 0.6), vx = side * rand(1.6, 2.6), vz = rand(-2, 4.5), up = rand(5, 9), sx = rand(-9, 9), sz = -side * rand(3, 6), late = (PINS - z) * 0.045;
      stage.tween(1000 + late * 1000, (k) => { const t = Math.max(0, k * (1 + late) - late); p.position.set(x + vx * t, Math.max(0.3 * Math.min(1, t * 5), up * t - 9.5 * t * t), z + vz * t); p.rotation.x = sx * t; p.rotation.z = sz * t; }, () => play('clack', i));
    });
    await until(1050, signal);
    go('animal'); big = pin(stage, color.id); big.name = 'big'; big.position.set(0, 0, 0.5); big.rotation.y = -Math.PI / 2; stage.scene.add(big);
    const b = big; pins.forEach((p) => stage.tween(300, (k) => { p.scale.setScalar(Math.max(0.01, 1 - k)); }, () => { p.visible = false; }));
    stage.tween(520, (k) => { b.scale.setScalar(Math.max(0.05, 2.1 * springy(k))); b.position.y = Math.sin(k * Math.PI) * 1.6; }); call();
    await until(1900, signal); call(); await until(1500, signal);
    go('reset'); play('slideUp'); stage.glide(LOOK, 700, signal).catch(() => {});
    stage.tween(260, (k) => b.scale.setScalar(Math.max(0.01, 2.1 * (1 - ease(k)))), () => { b.removeFromParent(); b.traverse((o) => o.geometry?.dispose()); }); big = null;
    pins.forEach((p, i) => { stand(p, i); p.scale.setScalar(0.01); stage.tween(300 + i * 45, (k) => { const q = Math.max(0, (k * (300 + i * 45) - i * 45) / 300); p.scale.setScalar(Math.max(0.01, springy(out(q) || 0.001))); }, () => p.scale.setScalar(1)); });
    await until(1100, signal);
  }
}
