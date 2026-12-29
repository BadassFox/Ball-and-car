// A pit of rolling balls: simple physics on a canvas. No screen code in Pit, so it can be tested alone.
import { word } from '../words.js';
import { held } from '../clock.js';

export class Pit {
  constructor() { this.items = []; this.box = { l: 0, r: 100, t: -1e4, b: 100 }; this.g = 2400; this.floor = true; this.hits = 0; }
  add(x, y, r, color, vx = 0, vy = 0) { const h = 1 / 120; const o = { x, y, px: x - vx * h, py: y - vy * h, r, color }; this.items.push(o); return o; }
  kick(x, y, reach, power) { // balls near a tap jump away from it
    let n = 0;
    for (const o of this.items) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d < reach) { const f = (1 - d / reach) * power / 120; o.px = o.x - (dx / (d || 1)) * f; o.py = o.y + f * 1.1; n++; }
    }
    return n;
  }
  step() { // 1/120 s
    const h = 1 / 120, { l, r, t, b } = this.box, it = this.items;
    let cell = 1;
    for (const o of it) {
      let vx = (o.x - o.px) * 0.998, vy = (o.y - o.py) * 0.998;
      const v = Math.hypot(vx, vy), top = o.r * 0.9;
      if (v > top) { vx *= top / v; vy *= top / v; }
      o.px = o.x; o.py = o.y; o.x += vx; o.y += vy + this.g * h * h;
      cell = Math.max(cell, o.r * 2);
    }
    const grid = new Map();
    for (const o of it) {
      const cx = Math.floor(o.x / cell), cy = Math.floor(o.y / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const near = grid.get((cx + i) * 73856093 + (cy + j));
        if (near) for (const p of near) {
          const dx = o.x - p.x, dy = o.y - p.y, min = o.r + p.r, q = dx * dx + dy * dy;
          if (q >= min * min) continue;
          const d = Math.sqrt(q) || 0.01, push = (min - d) * 0.42;
          const ux = q ? dx / d : 0, uy = q ? dy / d : 1;
          o.x += ux * push; o.y += uy * push; p.x -= ux * push; p.y -= uy * push;
        }
      }
      const k = cx * 73856093 + cy;
      if (grid.has(k)) grid.get(k).push(o); else grid.set(k, [o]);
    }
    for (const o of it) {
      if (o.x < l + o.r) { o.x = l + o.r; o.px = o.x + (o.x - o.px) * 0.3; } else if (o.x > r - o.r) { o.x = r - o.r; o.px = o.x + (o.x - o.px) * 0.3; }
      if (o.y < t + o.r) o.y = t + o.r;
      if (this.floor && o.y > b - o.r) {
        const vy = o.y - o.py; if (vy > 3) this.hits++;
        o.y = b - o.r; o.py = o.y + (vy > 1.2 ? vy * 0.4 : 0); o.px += (o.x - o.px) * 0.03;
      }
    }
    if (!this.floor) this.items = it.filter((o) => o.y < b + 900);
  }
}

const sprites = new Map();
function sprite(id, r) {
  const k = `${id}${r}`; if (sprites.has(k)) return sprites.get(k);
  const c = document.createElement('canvas'), s = (c.width = c.height = Math.ceil(r * 2 + 2)), g = c.getContext('2d'), m = s / 2;
  g.beginPath(); g.arc(m, m, r, 0, 7); g.fillStyle = word(id).hex; g.fill();
  const shade = g.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.05, m, m, r);
  shade.addColorStop(0, 'rgba(255,255,255,.9)'); shade.addColorStop(0.22, 'rgba(255,255,255,.15)'); shade.addColorStop(0.6, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.32)');
  g.fillStyle = shade; g.fill();
  if (sprites.size > 40) sprites.clear();
  sprites.set(k, c); return c;
}
export function drawBall(g, o) { const r = Math.max(2, Math.round(o.r * g.scale_)); g.drawImage(sprite(o.color, r), (o.x * g.scale_ - r - 1) | 0, (o.y * g.scale_ - r - 1) | 0); }

// Runs a pit on a canvas until the signal stops it. `layout(w, h)` runs at start and whenever the screen turns.
export function runPit(canvas, signal, layout, extra = () => {}) {
  const pit = new Pit(), g = canvas.getContext('2d');
  let w = 0, h = 0, then = performance.now(), bank = 0, raf;
  const size = () => {
    const nw = canvas.clientWidth, nh = canvas.clientHeight; if (nw === w && nh === h || !nw) return;
    w = nw; h = nh; g.scale_ = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * g.scale_; canvas.height = h * g.scale_; layout(w, h, pit);
  };
  size();
  const frame = (now) => {
    if (signal.aborted) return;
    raf = requestAnimationFrame(frame); size();
    bank = held() ? 0 : Math.min(bank + (now - then) / 1000, 0.034); then = now;
    if (held()) return;
    while (bank >= 1 / 120) { pit.step(); bank -= 1 / 120; }
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const o of pit.items) drawBall(g, o);
    extra(g, now);
  };
  raf = requestAnimationFrame(frame);
  signal.addEventListener('abort', () => cancelAnimationFrame(raf), { once: true });
  return pit;
}
