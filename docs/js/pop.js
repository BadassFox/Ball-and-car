import { COLORS } from './words.js';
import { settings } from './store.js';
import { held, wait, Stopped } from './clock.js';
import { say, play, startMusic, talking, activeLangs } from './sound.js';
import { ball, scenery } from './art.js';
import { burst } from './fx.js';

export function start(root) {
  const ac = new AbortController(), { signal } = ac;
  root.innerHTML = `${scenery()}<div class="pond"></div>`;
  root.dataset.phase = 'pop'; delete root.dataset.word;
  startMusic('pop');
  const pond = root.querySelector('.pond');
  const colors = COLORS.filter((c) => settings().on.includes(c.id));
  const balls = [];
  let w = 0, h = 0, size = 0, saying = false, turn = 0, spoken = 0;
  const measure = () => { w = root.clientWidth; h = root.clientHeight; size = Math.max(96, Math.min(w, h) * 0.27); for (const b of balls) b.el.style.width = b.el.style.height = `${size}px`; };
  measure();
  const ro = new ResizeObserver(measure); ro.observe(root);

  function add(inside) {
    const c = colors[turn++ % colors.length], el = document.createElement('div');
    el.className = 'floater'; el.dataset.color = c.id; el.innerHTML = ball(c.id);
    el.style.width = el.style.height = `${size}px`;
    pond.append(el);
    const a = Math.random() * 6.28, v = size * (0.25 + Math.random() * 0.2);
    balls.push({ el, c, x: size / 2 + Math.random() * (w - size), y: inside ? size / 2 + Math.random() * (h - size) : h + size * 0.3, vx: Math.cos(a) * v, vy: inside ? Math.sin(a) * v : -v * 1.4, rush: !inside, spin: (Math.random() - 0.5) * 40, r: 0 });
  }
  const want = () => Math.max(6, Math.min(10, Math.round((w * h) / (size * size * 3.2))));
  for (let i = want(); i--;) add(true);

  let raf, then = performance.now();
  (function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now;
    if (held()) return;
    for (const b of balls) {
      b.x += b.vx * dt; b.y += b.vy * dt * (b.rush ? 5 : 1); if (b.y < h * 0.65) b.rush = false; b.r += b.spin * dt;
      const m = size / 2;
      if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx); } else if (b.x > w - m) { b.x = w - m; b.vx = -Math.abs(b.vx); }
      if (b.y < m) { b.y = m; b.vy = Math.abs(b.vy); } else if (b.y > h - m && b.vy > 0) { b.y = h - m; b.vy = -Math.abs(b.vy); }
      if (Math.abs(b.r) > 14) b.spin = -Math.sign(b.r) * Math.abs(b.spin);
      b.el.style.transform = `translate(${b.x - m}px,${b.y - m}px) rotate(${b.r}deg)`;
    }
  })(then);

  async function name(id) { // a word that has started always finishes; pops meanwhile are just pops
    if (saying || talking) return;
    saying = true;
    const langs = activeLangs(); // with both languages on, spoken pops take turns: English, Korean, English...
    try { await say(id, langs[spoken++ % langs.length], signal); await wait(250, signal); }
    catch (e) { if (!(e instanceof Stopped)) throw e; } finally { saying = false; }
  }
  function onTap(x, y) {
    const r = root.getBoundingClientRect();
    let best = null, d = size * 0.72; // forgiving: near a ball counts
    for (const b of balls) { const q = Math.hypot(b.x - (x - r.left), b.y - (y - r.top)); if (q < d) { d = q; best = b; } }
    if (!best) { burst(x, y); return play('spark'); }
    balls.splice(balls.indexOf(best), 1);
    burst(r.left + best.x, r.top + best.y, best.c.hex, 12);
    play('pop');
    best.el.firstElementChild.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 0 }], { duration: 130, fill: 'forwards' }).onfinish = () => best.el.remove();
    name(best.c.id);
    wait(150, signal).then(() => add(false), () => {});
  }
  return { onTap, stop: () => { ac.abort(); cancelAnimationFrame(raf); ro.disconnect(); } };
}
