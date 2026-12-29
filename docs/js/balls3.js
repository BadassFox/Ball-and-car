// Pouring, piling balls in 3D. The physics has no screen code, so it can be tested alone.
import { InstancedMesh, SphereGeometry, MeshStandardMaterial, DynamicDrawUsage, Matrix4, Color } from '../vendor/three.js';
import { word } from './words.js';
import { LEVELS } from './quality.js';

export const BASE_BALLS = 600;
export const ballBudget = (stage) => Math.round(BASE_BALLS * LEVELS[stage.level].balls);
const G = 19.6, H = 1 / 120, FAR = 1e6;

export class Balls3 {
  constructor(max) {
    this.max = max; this.count = 0; this.pos = new Float32Array(max * 3); this.old = new Float32Array(max * 3); this.r = new Float32Array(max); this.still = new Uint16Array(max);
    this.color = []; this.walls = { minX: -FAR, maxX: FAR, minZ: -FAR, maxZ: FAR, floor: 0 }; this.blocks = []; this.bank = 0; this.hits = 0;
    this.next = new Int32Array(max); this.heads = new Map();
  }
  add(x, y, z, r, color, v = [0, 0, 0]) {
    if (this.count >= this.max) return -1;
    const i = this.count++; this.pos.set([x, y, z], i * 3); this.old.set([x - v[0] * H, y - v[1] * H, z - v[2] * H], i * 3); this.r[i] = r; this.color[i] = color; this.still[i] = 0; return i;
  }
  remove(i) { // the last ball takes its place
    const l = --this.count;
    if (i !== l) { this.pos.copyWithin(i * 3, l * 3, l * 3 + 3); this.old.copyWithin(i * 3, l * 3, l * 3 + 3); this.r[i] = this.r[l]; this.color[i] = this.color[l]; this.still[i] = this.still[l]; }
    this.color.length = l; this.wake();
  }
  clear() { this.count = 0; this.color.length = 0; }
  wake() { this.still.fill(0); }
  kick(x, y, z, reach, power) {
    const { pos, old } = this; let n = 0;
    for (let i = 0; i < this.count; i++) {
      const k = i * 3, dx = pos[k] - x, dy = pos[k + 1] - y, dz = pos[k + 2] - z, d = Math.hypot(dx, dy, dz);
      if (d > reach) continue;
      const f = ((1 - d / reach) * power * H) / (d || 1);
      old[k] = pos[k] - dx * f; old[k + 2] = pos[k + 2] - dz * f; old[k + 1] = pos[k + 1] - (Math.abs(dy) * f + (1 - d / reach) * power * H * 0.8); this.still[i] = 0; n++;
    }
    return n;
  }
  step(dt) { this.bank = Math.min(this.bank + dt, 0.05); while (this.bank >= H - 1e-9) { this.sub(); this.bank -= H; } }
  sub() {
    const { pos, old, r, still, count, next, heads, walls, blocks } = this;
    let cell = 0.01;
    for (let i = 0; i < count; i++) {
      cell = Math.max(cell, r[i] * 2);
      if (still[i] > 60) continue;
      const k = i * 3; let vx = (pos[k] - old[k]) * 0.996, vy = (pos[k + 1] - old[k + 1]) * 0.998, vz = (pos[k + 2] - old[k + 2]) * 0.996;
      const v = Math.hypot(vx, vy, vz), top = r[i] * 0.9; if (v > top) { vx *= top / v; vy *= top / v; vz *= top / v; }
      old[k] = pos[k]; old[k + 1] = pos[k + 1]; old[k + 2] = pos[k + 2];
      pos[k] += vx; pos[k + 1] += vy - G * H * H; pos[k + 2] += vz;
    }
    heads.clear();
    const key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512);
    for (let i = 0; i < count; i++) {
      const k = i * 3, cx = Math.floor(pos[k] / cell), cy = Math.floor(pos[k + 1] / cell), cz = Math.floor(pos[k + 2] / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        for (let j = heads.get(key(cx + a, cy + b, cz + c)) ?? -1; j >= 0; j = next[j]) {
          if (still[i] > 60 && still[j] > 60) continue;
          const m = j * 3, dx = pos[k] - pos[m], dy = pos[k + 1] - pos[m + 1], dz = pos[k + 2] - pos[m + 2], min = r[i] + r[j], q = dx * dx + dy * dy + dz * dz;
          if (q >= min * min) continue;
          const d = Math.sqrt(q) || 1e-4, gap = min - d;
          if (gap > min * 0.055) { if (still[i] > 60) still[i] = 30; if (still[j] > 60) still[j] = 30; }
          const si = still[i] > 60 ? 0 : still[j] > 60 ? 1 : 0.5, f = (gap / d) * 0.9, ux = q ? dx : 0, uy = q ? dy : d, uz = q ? dz : 0;
          pos[k] += ux * f * si; pos[k + 1] += uy * f * si; pos[k + 2] += uz * f * si;
          pos[m] -= ux * f * (1 - si); pos[m + 1] -= uy * f * (1 - si); pos[m + 2] -= uz * f * (1 - si);
        }
      }
      const h = key(cx, cy, cz); next[i] = heads.get(h) ?? -1; heads.set(h, i);
    }
    for (let i = 0; i < count; i++) {
      if (still[i] > 60) continue;
      const k = i * 3, R = r[i];
      for (const b of blocks) { // pushed out through the nearest face
        const dx = pos[k] - b.x, dy = pos[k + 1] - b.y, dz = pos[k + 2] - b.z, ox = b.w / 2 + R - Math.abs(dx), oy = b.h / 2 + R - Math.abs(dy), oz = b.d / 2 + R - Math.abs(dz);
        if (ox <= 0 || oy <= 0 || oz <= 0) continue;
        if (oy <= ox && oy <= oz) { pos[k + 1] += Math.sign(dy || 1) * oy; old[k + 1] = pos[k + 1]; } else if (ox <= oz) { pos[k] += Math.sign(dx || 1) * ox; old[k] = pos[k]; } else { pos[k + 2] += Math.sign(dz || 1) * oz; old[k + 2] = pos[k + 2]; }
      }
      if (pos[k] < walls.minX + R) { const v = pos[k] - old[k]; pos[k] = walls.minX + R; old[k] = pos[k] + v * 0.3; } else if (pos[k] > walls.maxX - R) { const v = pos[k] - old[k]; pos[k] = walls.maxX - R; old[k] = pos[k] + v * 0.3; }
      if (pos[k + 2] < walls.minZ + R) { const v = pos[k + 2] - old[k + 2]; pos[k + 2] = walls.minZ + R; old[k + 2] = pos[k + 2] + v * 0.3; } else if (pos[k + 2] > walls.maxZ - R) { const v = pos[k + 2] - old[k + 2]; pos[k + 2] = walls.maxZ - R; old[k + 2] = pos[k + 2] + v * 0.3; }
      if (pos[k + 1] < walls.floor + R) {
        const vy = pos[k + 1] - old[k + 1]; if (vy < -0.02) this.hits++;
        pos[k + 1] = walls.floor + R; old[k + 1] = pos[k + 1] + (vy < -0.02 ? vy * 0.45 : 0);
        old[k] += (pos[k] - old[k]) * 0.03; old[k + 2] += (pos[k + 2] - old[k + 2]) * 0.03; // a little grip
      }
      const m = Math.abs(pos[k] - old[k]) + Math.abs(pos[k + 1] - old[k + 1]) + Math.abs(pos[k + 2] - old[k + 2]);
      if (m < R * 0.018) { if (++still[i] > 60) { old[k] = pos[k]; old[k + 1] = pos[k + 1]; old[k + 2] = pos[k + 2]; } else if (still[i] > 15) { old[k] += (pos[k] - old[k]) * 0.3; old[k + 1] += (pos[k + 1] - old[k + 1]) * 0.3; old[k + 2] += (pos[k + 2] - old[k + 2]) * 0.3; } } else if (still[i]) still[i]--;
    }
  }
}

export const ballMaterial = (extra) => new MeshStandardMaterial({ roughness: 0.28, metalness: 0, ...extra });
// Draws every ball in one go and moves the physics along each picture.
export function ballMesh(stage, balls, { fixedColor } = {}) {
  const mesh = new InstancedMesh(new SphereGeometry(1, stage.level > 2 ? 12 : 18, stage.level > 2 ? 8 : 12), ballMaterial(), balls.max), m = new Matrix4(), c = new Color();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
  for (let i = 0; i < balls.max; i++) mesh.setColorAt(i, c.set('#ffffff'));
  const seen = [];
  stage.onFrame((dt) => {
    balls.step(dt); mesh.count = balls.count; let painted = false;
    for (let i = 0; i < balls.count; i++) {
      const r = balls.r[i], k = i * 3; m.makeScale(r, r, r); m.setPosition(balls.pos[k], balls.pos[k + 1], balls.pos[k + 2]); mesh.setMatrixAt(i, m);
      const id = fixedColor || balls.color[i]; if (seen[i] !== id) { seen[i] = id; mesh.setColorAt(i, c.set(ballHex(id))); painted = true; }
    }
    mesh.instanceMatrix.needsUpdate = true; if (painted) mesh.instanceColor.needsUpdate = true; mesh.boundingSphere = null;
  });
  mesh.name = 'balls'; mesh.userData.sim = balls; stage.scene.add(mesh); return mesh;
}
export const ballHex = (id) => (id === 'white' ? '#f4f4f0' : id.startsWith('#') ? id : word(id).hex);
