// Every character and thing in the 3D scenes, built from simple rounded shapes. All stand on y = 0 and face +x.
import { Group, Mesh, SphereGeometry, BoxGeometry, CylinderGeometry, TorusGeometry, ConeGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, Color, MeshStandardMaterial, BufferGeometry, BufferAttribute, RoundedBoxGeometry } from '../vendor/three.js';
import { COLORS } from './words.js';

export const PALETTE = Object.fromEntries(COLORS.map((c) => [c.id, c.hex]));
export const GRAY = '#a9b0ba', INK = '#2a3347';
const mats = new Map(), shared = new Set(), geos = new Map();
export const mat = (color, extra) => { const k = color + JSON.stringify(extra || ''); if (!mats.has(k)) { const m = new MeshStandardMaterial({ color, roughness: 0.42, ...extra }); mats.set(k, m); shared.add(m); } return mats.get(k); };
const geo = (k, make) => { if (!geos.has(k)) geos.set(k, make()); return geos.get(k); };
const ball = (r) => geo(`s${r}`, () => (r < 0.12 ? new SphereGeometry(r, 8, 6) : r < 0.24 ? new SphereGeometry(r, 12, 8) : new SphereGeometry(r, 18, 12))), rod = (a, b, h) => geo(`c${a},${b},${h}`, () => new CylinderGeometry(a, b, h, 16));
const box = (w, h, d, r = 0.08) => geo(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 1.4 && r > 0.1 ? 3 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
const cone = (r, h) => geo(`k${r},${h}`, () => new ConeGeometry(r, h, 20)), ring = (r, t) => geo(`t${r},${t}`, () => new TorusGeometry(r, t, 6, 22));
export function put(g, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
// Joins every fixed part of a group into a few meshes, so a scene full of models stays quick to draw.
const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
export function bake(g, keep = []) {
  const lots = new Map(); g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert();
  const walk = (o) => { for (const c of [...o.children]) { if (keep.includes(c)) continue; if (!c.isMesh) { walk(c); continue; } const m = c.material, k = shared.has(m) ? painted : m; if (!lots.has(k)) lots.set(k, []); lots.get(k).push(c); } };
  walk(g);
  for (const [m, list] of lots) {
    if (m !== painted && list.length === 1) continue;
    const pos = [], nor = [], col = [], idx = [];
    for (const o of list) {
      const from = pos.length / 3, a = o.geometry.attributes, mx = back.clone().multiply(o.matrixWorld), v = new Vector3(), n = a.position.count, i = o.geometry.index;
      for (let k = 0; k < n; k++) { v.fromBufferAttribute(a.position, k).applyMatrix4(mx); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, k).transformDirection(mx); nor.push(v.x, v.y, v.z); if (m === painted) col.push(o.material.color.r, o.material.color.g, o.material.color.b); }
      if (i) for (let k = 0; k < i.count; k++) idx.push(from + i.getX(k)); else for (let k = 0; k < n; k++) idx.push(from + k);
      o.parent.remove(o);
    }
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); if (m === painted) b.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); b.setIndex(idx);
    const j = new Mesh(b, m); j.castShadow = !m.transparent; j.receiveShadow = true; g.add(j);
  }
  return g;
}
const tube = (points, r) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 20, r, 10);
const both = (f) => { f(1); f(-1); };

function eyes(g, x, y, z, r = 0.13, gap = 0.17) { both((s) => { put(g, ball(r), mat('#ffffff'), x, y, z + s * gap); put(g, ball(+(r * 0.55).toFixed(3)), mat(INK, { roughness: 0.15 }), x + r * 0.62, y, z + s * gap * 0.92); put(g, ball(+(r * 0.18).toFixed(3)), mat('#ffffff'), x + r * 1.08, y + r * 0.25, z + s * gap * 0.92); }); }
function wheels(g, xs, z, r, hub = '#ffd21f') {
  const all = [];
  for (const x of xs) both((s) => {
    const w = new Group(); w.position.set(x, r, s * z);
    put(w, rod(r, r, 0.34), mat(INK, { roughness: 0.8 }), 0, 0, 0, Math.PI / 2); put(w, rod(r * 0.55, r * 0.55, 0.37), mat(hub), 0, 0, 0, Math.PI / 2); put(w, box(r * 0.9, 0.09, 0.39, 0.02), mat('#ffffff')); put(w, box(0.09, r * 0.9, 0.39, 0.02), mat('#ffffff'));
    bake(w); w.userData.r = r; g.add(w); all.push(w);
  });
  return all;
}
const glass = () => mat('#bfe6ff', { roughness: 0.1 });

export const KINDS = 5; // car, bus, truck, digger, fire engine
export function vehicle(stage, kind) {
  const root = new Group(), g = new Group(), body = new MeshStandardMaterial({ color: GRAY, roughness: 0.32 }), lamp = new MeshStandardMaterial({ color: '#fff3b8', emissive: '#ffd84a', emissiveIntensity: 0 }), beacon = new MeshStandardMaterial({ color: '#ff8a1a', emissive: '#ff5a00', emissiveIntensity: 0 });
  root.add(g); let turning;
  if (kind === 0) {
    put(g, box(2.3, 0.62, 1.2, 0.26), body, 0, 0.78, 0); put(g, box(1.3, 0.62, 1.04, 0.26), body, -0.12, 1.28, 0);
    put(g, box(0.1, 0.36, 0.84, 0.05), glass(), 0.51, 1.3, 0); both((s) => put(g, box(0.9, 0.34, 0.06, 0.05), glass(), -0.12, 1.3, s * 0.51)); put(g, rod(0.14, 0.18, 0.16), beacon, -0.15, 1.65, 0); eyes(g, 0.55, 1.36, 0, 0.17, 0.21); turning = wheels(g, [0.7, -0.7], 0.62, 0.42);
  } else if (kind === 1) {
    put(g, box(2.7, 1.35, 1.2, 0.2), body, 0, 1.15, 0); both((s) => { for (let i = 0; i < 4; i++) put(g, box(0.46, 0.44, 0.06, 0.06), glass(), -0.93 + i * 0.58, 1.42, s * 0.59); put(g, box(2.4, 0.1, 0.04, 0.02), mat('#ffffff'), 0, 1.02, s * 0.6); });
    put(g, box(0.06, 0.55, 0.96, 0.05), glass(), 1.34, 1.4, 0); put(g, box(0.4, 0.14, 0.9, 0.06), beacon, 0.6, 1.88, 0); eyes(g, 1.36, 1.42, 0, 0.19, 0.24); turning = wheels(g, [0.85, -0.85], 0.62, 0.4);
  } else if (kind === 2) {
    put(g, box(0.95, 1.15, 1.16, 0.2), body, 0.78, 1.18, 0); put(g, box(1.75, 0.2, 1.16, 0.06), body, -0.5, 0.72, 0); both((s) => put(g, box(1.7, 0.62, 0.12, 0.04), body, -0.5, 1.1, s * 0.52)); put(g, box(0.12, 0.62, 1.14, 0.04), body, -1.3, 1.1, 0); put(g, box(0.12, 0.7, 1.14, 0.04), body, 0.27, 1.12, 0);
    for (let i = 0; i < 6; i++) put(g, ball(0.24), mat(['#ffd21f', '#1f7cf2', '#ef2d3c', '#1fae4b', '#8b4fe0', '#ff8a1a'][i]), -1.0 + (i % 3) * 0.42, 1.3, i < 3 ? 0.22 : -0.22);
    put(g, box(0.06, 0.42, 0.9, 0.05), glass(), 1.24, 1.42, 0); both((s) => put(g, box(0.5, 0.36, 0.05, 0.05), glass(), 0.82, 1.42, s * 0.57)); put(g, rod(0.12, 0.15, 0.16), beacon, 0.78, 1.82, 0); eyes(g, 1.26, 1.44, 0, 0.17, 0.22); turning = wheels(g, [0.8, -0.3, -1.05], 0.62, 0.38);
  } else if (kind === 3) {
    put(g, box(1.9, 0.6, 1.2, 0.2), body, -0.1, 0.85, 0); put(g, box(0.95, 0.85, 0.98, 0.16), body, -0.42, 1.5, 0); put(g, box(0.06, 0.5, 0.78, 0.05), glass(), 0.05, 1.56, 0); both((s) => put(g, box(0.6, 0.46, 0.05, 0.05), glass(), -0.42, 1.56, s * 0.49));
    both((s) => put(g, tube([[0.1, 1.0, s * 0.5], [0.7, 1.45, s * 0.5], [1.15, 1.0, s * 0.5]], 0.08), body)); const scoop = put(g, box(0.5, 0.5, 1.3, 0.08), mat('#ffd21f'), 1.32, 0.76, 0, 0, 0, -0.25); scoop.scale.x = 0.8; put(g, box(0.36, 0.34, 1.1, 0.06), mat('#b98900'), 1.45, 0.9, 0, 0, 0, -0.25);
    put(g, rod(0.12, 0.15, 0.16), beacon, -0.42, 2.0, 0); eyes(g, 0.08, 1.6, 0, 0.17, 0.21); turning = wheels(g, [0.6, -0.75], 0.62, 0.45);
  } else {
    put(g, box(2.7, 0.95, 1.2, 0.18), body, 0, 1.05, 0); put(g, box(0.95, 0.55, 1.16, 0.18), body, 0.86, 1.62, 0); put(g, box(0.06, 0.4, 0.92, 0.05), glass(), 1.33, 1.62, 0); both((s) => { put(g, box(0.5, 0.32, 0.05, 0.05), glass(), 0.9, 1.64, s * 0.57); put(g, box(2.5, 0.12, 0.04, 0.02), mat('#ffffff'), 0, 0.95, s * 0.6); });
    const l = new Group(); l.position.set(-0.45, 1.78, 0); l.rotation.z = -0.1; both((s) => put(l, box(1.75, 0.09, 0.09, 0.03), mat('#e8edf5'), 0, 0, s * 0.24)); for (let i = 0; i < 6; i++) put(l, box(0.06, 0.06, 0.46, 0.02), mat('#e8edf5'), -0.72 + i * 0.29, 0, 0); g.add(l);
    put(g, rod(0.13, 0.16, 0.18), beacon, 0.86, 1.98, 0); eyes(g, 1.35, 1.64, 0, 0.17, 0.22); turning = wheels(g, [0.88, -0.88], 0.62, 0.42);
  }
  const nose = [1.14, 1.36, 1.24, 0.84, 1.36][kind], low = kind === 3 ? 0.98 : 0.82;
  if (kind !== 3) { both((s) => put(g, ball(0.12), lamp, nose, low, s * 0.4)); put(g, box(0.16, 0.18, 1.24, 0.07), mat('#e8edf5'), nose, 0.52, 0); } else both((s) => put(g, ball(0.11), lamp, nose, low, s * 0.42));
  bake(g, turning);
  const out = new Color(); let flashing = null, busy = false, tricks = 0;
  return Object.assign(root, {
    kind, body,
    paint(hex, ms = 400) { const from = body.color.clone(); out.set(hex === '#ffffff' ? '#fbfbf7' : hex || GRAY); const to = out.clone(); if (!ms) body.color.copy(to); else stage.tween(ms, (k) => body.color.copy(from).lerp(to, k)); root.userData.hex = hex; },
    roll(d) { for (const w of turning) w.rotation.z -= d / w.userData.r; },
    flash(on) { flashing?.(); flashing = null; lamp.emissiveIntensity = beacon.emissiveIntensity = 0; if (on) flashing = stage.onFrame((dt, t) => { const a = Math.sin(t * 16) > 0; lamp.emissiveIntensity = a ? 2.2 : 0.2; beacon.emissiveIntensity = a ? 0.2 : 2.6; g.rotation.x = Math.sin(t * 22) * 0.02; }); },
    hop() { stage.tween(420, (k) => { g.position.y = Math.sin(k * Math.PI) * 0.5; g.rotation.z = Math.sin(k * Math.PI * 2) * 0.09; }); },
    // A different trick for each tap. Taps during a trick wait for the next one.
    trick() {
      if (busy) return false; busy = true; const n = tricks++ % 3; root.userData.trick = ['hop', 'wheelie', 'spin'][n];
      stage.tween([420, 900, 850][n], (k) => {
        const s = Math.sin(k * Math.PI);
        if (n === 0) { g.position.y = s * 0.7; g.rotation.z = Math.sin(k * Math.PI * 2) * 0.12; }
        else if (n === 1) { const a = Math.min(1, s * 1.5) * 0.6 + Math.sin(k * Math.PI * 6) * 0.05 * s; g.rotation.z = a; g.position.y = Math.sin(a) * 1; }
        else { const e = k * k * (3 - 2 * k); g.rotation.y = e * Math.PI * 2; g.position.y = s * 0.9; }
      }, () => { g.position.y = g.rotation.y = g.rotation.z = 0; busy = false; }); return true;
    },
  });
}

export function cart(stage) { // the ball machine: a purple cart with a glass hopper of balls and an orange spout
  const root = new Group(), g = new Group(); root.add(g);
  put(g, box(2.1, 0.75, 1.3, 0.3), mat('#8b4fe0'), 0, 0.8, 0); put(g, box(1.9, 0.12, 1.34, 0.05), mat('#ffffff'), 0, 0.72, 0);
  put(g, geo('hopper', () => new CylinderGeometry(0.8, 0.55, 0.6, 24, 1, true)), new MeshStandardMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.45, side: 2, roughness: 0.1 }), -0.15, 1.45, 0); put(g, ring(0.8, 0.05), mat('#ff8a1a'), -0.15, 1.75, 0, Math.PI / 2);
  const mix = Object.values(PALETTE).slice(0, 7);
  for (let i = 0; i < 19; i++) { const a = i * 2.4, r = i < 12 ? 0.56 : 0.24; put(g, ball(0.2), mat(mix[i % 7], { roughness: 0.28 }), -0.15 + Math.cos(a) * r, i < 12 ? 1.68 : 1.86, Math.sin(a) * r); }
  const spout = new Group(); spout.position.set(0.85, 1.05, 0); spout.rotation.z = -0.75; put(spout, rod(0.24, 0.2, 0.9), mat('#ff8a1a'), 0, 0.42, 0); put(spout, rod(0.34, 0.26, 0.24), mat('#ef6a00'), 0, 0.9, 0); g.add(spout);
  put(g, tube([[-0.9, 0.9, 0], [-1.35, 1.25, 0], [-1.45, 1.9, 0]], 0.08), mat('#1f7cf2')); put(g, box(0.12, 0.12, 0.8, 0.05), mat('#1f7cf2'), -1.45, 1.92, 0); eyes(g, 1.0, 0.95, 0, 0.17, 0.3);
  const turning = wheels(g, [0.6, -0.6], 0.72, 0.42, '#ff8a1a');
  bake(spout); bake(g, [...turning, spout]);
  return Object.assign(root, {
    muzzle() { root.updateWorldMatrix(true, true); return spout.localToWorld(new Vector3(0, 1.1, 0)); },
    roll(d) { for (const w of turning) w.rotation.z -= d / w.userData.r; },
    kickback() { stage.tween(200, (k) => { const s = Math.sin(k * Math.PI); g.position.x = -s * 0.14; g.rotation.z = s * 0.07; spout.scale.y = 1 - s * 0.25; }); },
  });
}

// Bowling pins with animal heads, one animal for each color.
const HEADS = {
  red(g, c, d) { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(g, ball(0.17), d, -0.06, Math.cos(a) * 0.42, Math.sin(a) * 0.42); } put(g, ball(0.42), mat('#ffc56b')); muzzle(g, '#ffe9c9', 0.17, 0.36, -0.13); both((s) => put(g, ball(0.11), d, 0.02, 0.36, s * 0.3)); },
  blue(g, c, d) { put(g, ball(0.42), c); both((s) => { const e = put(g, rod(0.36, 0.36, 0.07), d, -0.05, 0.06, s * 0.58, 0, s * 0.35, Math.PI / 2); e.castShadow = true; }); put(g, tube([[0.36, -0.08, 0], [0.56, -0.24, 0], [0.56, -0.5, 0], [0.74, -0.6, 0]], 0.1), c); both((s) => put(g, cone(0.05, 0.24), mat('#ffffff'), 0.42, -0.26, s * 0.17, 0, 0, -2.4)); },
  yellow(g, c, d) { put(g, rod(0.17, 0.22, 0.5), c, 0, -0.35, 0); put(g, ball(0.34), c, 0, 0.12, 0); muzzle(g, '#ffe9a8', 0.21, 0.3, 0.02); both((s) => { put(g, rod(0.035, 0.035, 0.24), d, 0, 0.52, s * 0.13); put(g, ball(0.075), mat('#8a5230'), 0, 0.65, s * 0.13); put(g, ball(0.1), c, -0.05, 0.3, s * 0.38); }); for (const [x, y, z] of [[0.02, 0.42, 0], [-0.02, 0.2, 0.34], [-0.02, 0.2, -0.34], [0.15, -0.28, 0.09], [0.14, -0.45, -0.1]]) put(g, ball(0.08), mat('#c98312'), x, y, z); g.eyeY = 0.24; g.eyeX = 0.27; },
  green(g, c, d) { put(g, ball(0.36), c); put(g, box(0.75, 0.17, 0.46, 0.08), c, 0.5, -0.02, 0); put(g, box(0.7, 0.13, 0.42, 0.06), d, 0.47, -0.2, 0, 0, 0, -0.14); both((s) => { for (let i = 0; i < 4; i++) put(g, cone(0.045, 0.1), mat('#ffffff'), 0.28 + i * 0.17, -0.13, s * 0.19, Math.PI); put(g, ball(0.045), d, 0.82, 0.08, s * 0.1); }); for (let i = 0; i < 4; i++) put(g, cone(0.09, 0.2), d, -0.1 - i * 0.09, 0.36 - i * 0.17, 0, 0, 0, 0.5 + i * 0.3); g.eyeY = 0.3; g.eyeX = 0.16; },
  orange(g, c, d) { put(g, ball(0.42), c); muzzle(g, '#fff3e2', 0.18, 0.35, -0.13); earsRound(g, c, 0.13); for (const [y, w] of [[0.38, 0.3], [0.31, 0.44]]) put(g, box(0.1, 0.045, w, 0.02), mat(INK), 0.2 + (0.38 - y) * 1.3, y, 0, 0, 0, -0.8); both((s) => { for (let i = 0; i < 3; i++) put(g, box(0.24, 0.045, 0.06, 0.02), mat(INK), 0.06, 0.1 - i * 0.12, s * 0.415); }); },
  purple(g, c, d) { put(g, ball(0.38), c, -0.04, 0.08, 0); const m = put(g, ball(0.34), mat('#a97af0'), 0.24, -0.16, 0); m.scale.set(1, 0.8, 1.35); both((s) => { put(g, ball(0.06), d, 0.52, -0.02, s * 0.16); put(g, ball(0.1), c, -0.08, 0.46, s * 0.24); put(g, box(0.07, 0.12, 0.09, 0.02), mat('#ffffff'), 0.46, -0.38, s * 0.13); }); g.eyeY = 0.28; g.eyeX = 0.24; },
  pink(g, c, d) { put(g, ball(0.42), c); put(g, rod(0.19, 0.19, 0.2), d, 0.42, -0.08, 0, 0, 0, Math.PI / 2); both((s) => { put(g, ball(0.05), mat('#a8326a'), 0.51, -0.08, s * 0.08); put(g, cone(0.14, 0.26), d, 0.06, 0.42, s * 0.27, s * 0.5, 0, -0.5); }); },
  brown(g, c, d) { put(g, ball(0.42), c); muzzle(g, '#d8ab82', 0.19, 0.35, -0.12); earsRound(g, c, 0.16); },
  black(g, c, d) { put(g, ball(0.4), c); both((s) => { put(g, cone(0.16, 0.32), c, 0, 0.42, s * 0.24, s * 0.25); put(g, cone(0.09, 0.2), mat('#ff9ec4'), 0.06, 0.41, s * 0.24, s * 0.25); for (let i = 0; i < 2; i++) put(g, rod(0.012, 0.012, 0.36), mat('#ffffff'), 0.34, -0.08 - i * 0.09, s * 0.32, Math.PI / 2 - s * 0.15 * (i ? -1 : 1)); }); muzzle(g, '#4b4b57', 0.13, 0.33, -0.12, '#ff9ec4'); },
  white(g, c, d) { put(g, ball(0.32), mat('#4a4650'), 0.12, -0.02, 0); for (let i = 0; i < 12; i++) { const a = i * 0.9; put(g, ball(0.17), mat('#f6f6f1', { roughness: 0.95 }), -0.12 + Math.cos(a * 1.7) * 0.08, 0.14 + Math.cos(a) * 0.28, Math.sin(a) * 0.3); } both((s) => put(g, box(0.1, 0.12, 0.3, 0.05), mat('#4a4650'), 0.06, 0.06, s * 0.42, s * 0.4)); put(g, ball(0.05), mat('#ff9ec4'), 0.43, -0.1, 0); g.eyeX = 0.38; },
};
function muzzle(g, hex, r, x, y, nose = INK) { put(g, ball(r), mat(hex), x - 0.02, y, 0.07); put(g, ball(r), mat(hex), x - 0.02, y, -0.07); put(g, ball(0.065), mat(nose, { roughness: 0.2 }), x + r * 0.85, y + 0.1, 0); }
function earsRound(g, c, r) { both((s) => { put(g, ball(r), c, -0.02, 0.36, s * 0.3); put(g, ball(+(r * 0.6).toFixed(3)), mat('#ffd9c2'), 0.07, 0.37, s * 0.3); }); }
export function pin(stage, id) {
  const root = new Group(), g = new Group(), head = new Group(), hex = id === 'white' ? '#f6f6f1' : PALETTE[id], c = mat(hex), d = mat(`#${new Color(hex).lerp(new Color(id === 'black' ? '#ffffff' : '#000000'), 0.28).getHexString()}`);
  put(g, geo('pin', () => new LatheGeometry([[0, 0], [0.3, 0], [0.34, 0.1], [0.4, 0.45], [0.36, 0.85], [0.22, 1.25], [0.17, 1.5], [0.15, 1.6], [0, 1.6]].map(([x, y]) => new Vector2(x, y)), 24)), c); for (const [y, r] of [[1.05, 0.31], [1.2, 0.255]]) put(g, ring(r, 0.035), mat(id === 'white' ? '#c9ced8' : '#ffffff'), 0, y, 0, Math.PI / 2);
  bake(g); head.position.y = id === 'yellow' ? 2.0 : 1.82; HEADS[id](head, c, d); eyes(head, head.eyeX ?? 0.31, head.eyeY ?? 0.13, 0, 0.095, 0.15); bake(head); g.add(head); root.add(g);
  return Object.assign(root, { colorId: id, head, wiggle() { stage.tween(1100, (k) => { const s = Math.sin(k * Math.PI); g.rotation.x = Math.sin(k * Math.PI * 8) * 0.2 * s; g.scale.set(1 - s * 0.05, 1 + Math.abs(Math.sin(k * Math.PI * 5)) * 0.14 * s, 1 - s * 0.05); head.rotation.x = Math.sin(k * Math.PI * 6) * 0.18 * s; }); } });
}

const TRAIN = [['#1f7cf2', '#ef2d3c', '#ffd21f', '#ff8a1a'], ['#ef2d3c', '#1fae4b', '#ffd21f', '#1f7cf2']];
export function engine(stage, style = 0) {
  const root = new Group(), g = new Group(), [a, b, c, d] = TRAIN[style]; root.add(g);
  put(g, box(2.7, 0.26, 1.1, 0.08), mat(INK), 0, 0.56, 0); put(g, rod(0.52, 0.52, 1.5), mat(a), 0.45, 1.15, 0, 0, 0, Math.PI / 2); put(g, rod(0.55, 0.55, 0.14), mat(c), 1.2, 1.15, 0, 0, 0, Math.PI / 2); put(g, rod(0.55, 0.55, 0.1), mat(c), 0.3, 1.15, 0, 0, 0, Math.PI / 2);
  put(g, box(0.95, 1.4, 1.15, 0.12), mat(b), -0.8, 1.35, 0); put(g, box(1.2, 0.16, 1.35, 0.08), mat(a), -0.8, 2.1, 0); both((s) => put(g, box(0.5, 0.5, 0.05, 0.06), mat('#dff3ff'), -0.8, 1.6, s * 0.57));
  put(g, geo('funnel', () => new CylinderGeometry(0.34, 0.16, 0.6, 20)), mat(c), 0.82, 1.9, 0); put(g, rod(0.36, 0.36, 0.12), mat(b), 0.82, 2.22, 0); put(g, ball(0.22), mat(c), 0.2, 1.68, 0); put(g, geo('plow', () => { const p = new CylinderGeometry(0.3, 0.55, 0.42, 4); p.rotateY(Math.PI / 4); return p; }), mat(c), 1.3, 0.25, 0);
  eyes(g, 1.26, 1.25, 0, 0.17, 0.22); const w = wheels(g, [0.95, 0.2], 0.56, 0.32, d).concat(wheels(g, [-0.8], 0.56, 0.44, d));
  bake(g, w); root.userData.top = new Vector3(0.82, 2.4, 0);
  return Object.assign(root, { roll(m) { for (const x of w) x.rotation.z -= m / x.userData.r; }, hop() { stage.tween(320, (k) => { g.position.y = Math.sin(k * Math.PI) * 0.22; }); } });
}
export function wagon(stage, style = 0) {
  const root = new Group(), [a, b, , d] = TRAIN[style];
  put(root, box(2.3, 0.24, 1.2, 0.08), mat(style ? a : '#ff8a1a'), 0, 0.66, 0); put(root, box(0.6, 0.1, 0.16, 0.03), mat(INK), 1.35, 0.6, 0); const w = wheels(root, [0.65, -0.65], 0.56, 0.32, style ? d : b);
  bake(root, w);
  return Object.assign(root, { DECK: 0.78, roll(m) { for (const x of w) x.rotation.z -= m / x.userData.r; } });
}
export function tree() { const g = new Group(); put(g, rod(0.13, 0.18, 0.7), mat('#8a5a35'), 0, 0.35, 0); for (let i = 0; i < 3; i++) put(g, cone(1 - i * 0.24, 1.15), mat(['#2f9a4d', '#38ab58', '#46bd66'][i]), 0, 1.1 + i * 0.62, 0); return bake(g); }
export function house(id) { // a colored house: doorway facing +x, balls in a glass chimney with a spout over the door
  const g = new Group(), hex = id === 'white' ? '#f6f6f1' : PALETTE[id], c = mat(hex), d = mat(`#${new Color(hex).lerp(new Color(id === 'black' ? '#ffffff' : '#000000'), 0.2).getHexString()}`), wall = mat('#fbf4e6');
  both((s) => put(g, box(2.4, 2.3, 0.5, 0.06), wall, 0, 1.15, s * 1.25)); put(g, box(0.2, 2.3, 2.6, 0.04), wall, -1.1, 1.15, 0); put(g, box(2.4, 0.4, 2.9, 0.06), wall, 0, 2.3, 0);
  put(g, geo('roof', () => { const r = new CylinderGeometry(1.1, 2.15, 0.9, 4); r.rotateY(Math.PI / 4); return r; }), c, 0, 2.94, 0); both((s) => put(g, box(0.16, 2.1, 0.18, 0.04), c, 1.18, 1.05, s * 0.98)); put(g, box(0.16, 0.2, 2.14, 0.04), c, 1.18, 2.1, 0); put(g, box(0.9, 0.05, 2.3, 0.02), c, 1.5, 0.025, 0);
  put(g, geo('chimney', () => new CylinderGeometry(0.72, 0.72, 0.8, 24, 1, true)), new MeshStandardMaterial({ color: '#dff1ff', transparent: true, opacity: 0.4, side: 2 }), 0, 3.75, 0); put(g, ring(0.72, 0.07), d, 0, 4.15, 0, Math.PI / 2); put(g, ring(0.72, 0.07), d, 0, 3.38, 0, Math.PI / 2);
  const stock = new Group(); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = (i % 13) < 9 ? 0.5 : 0.2; put(stock, ball(0.19), mat(hex, { roughness: 0.28 }), Math.cos(a) * r, 3.55 + Math.floor(i / 13) * 0.34, Math.sin(a) * r); } g.add(stock);
  put(g, tube([[0.6, 3.5, 0], [1.3, 3.45, 0], [1.7, 3.1, 0]], 0.26), d); eyes(g, 1.36, 2.5, 0, 0.17, 0.26);
  const door = put(g, box(0.1, 1.95, 1.8, 0.05), d, 1.1, 0.99, 0); bake(stock); bake(g, [door, stock]); const mouth = new Vector3(1.75, 2.95, 0);
  return Object.assign(g, { door, stock, mouth, colorId: id });
}
