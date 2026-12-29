// The answer to a tap on nothing: a ball drops from his finger, bounces and is gone. Quick taps climb a tune, and every fifth ball is a big one.
import { Mesh, SphereGeometry, Plane, Vector3 } from '../vendor/three.js';
import { ballMaterial, ballHex } from './balls3.js';
import { COLORS } from './words.js';
import { play, playFunny } from './sound.js';

const MOST = 10, G = 16, BRIGHT = COLORS.slice(0, 7).map((c) => c.id), known = new Set(COLORS.map((c) => c.id));
export function tosser(stage) {
  const shape = stage.own(new SphereGeometry(1, 18, 12)), live = [], plane = new Plane(), way = new Vector3(), at = new Vector3(); let count = 0, last = -1e9, tune = 0;
  const drop = (o) => { const i = live.indexOf(o); if (i < 0) return; live.splice(i, 1); o.off(); o.m.removeFromParent(); o.m.material.dispose(); };
  function from(p, color, r, v) { // one ball from a place in the scene
    if (live.length >= MOST) drop(live[0]);
    const m = new Mesh(shape, ballMaterial()), o = { m }; m.name = 'toss'; m.material.color.set(ballHex(color)); m.castShadow = true; m.scale.setScalar(r); m.position.copy(p); stage.scene.add(m); live.push(o);
    let bounces = 0, age = 0, fade = 0;
    o.off = stage.onFrame((dt) => {
      age += dt; v.y -= G * dt; m.position.addScaledVector(v, dt);
      if (m.position.y < r && v.y < 0) { m.position.y = r; v.y = bounces ? -v.y * 0.62 : Math.max(5.5, -v.y * 0.62); if (bounces++ < 3) play('plop'); }
      if (bounces >= 3 || age > 3) fade += dt * 3; m.scale.setScalar(r * Math.max(0.01, 1 - fade)); if (fade >= 1) drop(o);
    });
  }
  const side = () => (Math.random() - 0.5) * 2.4;
  function toss(x, y) {
    const ray = stage.ray(x, y), v = stage.view, big = ++count % 5 === 0, r = Math.min(...(stage.size.tall && v.tall ? v.tall : v).fit) * (big ? 0.085 : 0.05), now = performance.now(), word = stage.root.dataset.word;
    stage.camera.getWorldDirection(way); at.set(...v.at).addScaledVector(way, -2.5); plane.setFromNormalAndCoplanarPoint(way, at);
    if (!ray.intersectPlane(plane, at) || at.y < r) { const k = (r - ray.origin.y) / ray.direction.y; ray.at(k > 0 ? k : 6, at); } // low taps land on the ground
    from(at, known.has(word) ? word : BRIGHT[count % 7], r, new Vector3(side(), 2, side() * 0.4));
    tune = now - last < 1500 ? tune + 1 : 0; last = now; if (big) playFunny(); else play('ding', tune % 15);
  }
  toss.from = (p, color, r = 0.24) => from(p, color, r, new Vector3(side(), 4 + Math.random() * 2, 1.5 + Math.random() * 2));
  return toss;
}
// The nearest of some things to a finger, in screen distance, or null when none is close.
export function nearest(stage, list, x, y, reach, up = 0) {
  const v = new Vector3(); let best = null, near = reach;
  for (const o of list) { o.getWorldPosition(v); v.y += up; const s = stage.project(v.toArray()), d = Math.hypot(s.x - x, s.y - y); if (d < near) { near = d; best = o; } }
  return best;
}
export const finger = (stage) => Math.max(48, Math.min(stage.size.w, stage.size.h) * 0.13); // how near a small finger must be
