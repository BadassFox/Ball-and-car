// Ball machine: it fires balls up into a tube, the tube bursts, balls flood the floor, and then the color is named.
import { round } from './words.js';
import { settings } from './store.js';
import { wait } from './clock.js';
import { play, playFunny, say, startMusic, setMusic, activeLangs } from './sound.js';
import { machine } from './art.js';
import { runPit, drawBall } from './balls.js';
import { bigWord, pace } from './bigword.js';
import { burst } from './fx.js';

export const SHOTS = 16;
export async function run(root, signal, io) {
  root.innerHTML = '<div class="studio"></div><div class="tube"></div><canvas class="pit"></canvas><div class="cart">' + machine() + '</div><div class="bigword"></div>';
  const cart = root.querySelector('.cart'), tube = root.querySelector('.tube');
  const set = (p) => { root.dataset.phase = p; };
  let W, H, R, T, slots = [], color, shots = 0, flying = [], filled = [], lastShot = 0, ready = false;

  function layout(w, h, pit) {
    W = w; H = h; R = Math.max(9, Math.min(w, h) * 0.03);
    pit.box = { l: 0, r: w, t: -h, b: h * 0.93 };
    const cols = w > h ? 7 : 5;
    T = { x: w * (w > h ? 0.1 : 0.08), w: cols * 2 * R + 6, h: h * (w > h ? 0.4 : 0.33) };
    tube.style.cssText = `left:${T.x - 5}px;width:${T.w + 10}px;height:${T.h + 6}px`;
    slots = [];
    for (let y = T.h - R, row = 0; y > -R; y -= R * 1.75, row++) for (let i = 0; i < cols - (row % 2); i++) slots.push({ x: T.x + 3 + R * (1 + 2 * i + (row % 2)), y });
    filled = filled.slice(0, slots.length).map((f, i) => ({ ...f, ...slots[i], r: R }));
  }
  const pit = runPit(root.querySelector('.pit'), signal, layout, (g, now) => {
    for (const f of filled) { const k = Math.min(1, (now - f.t0) / 380); drawBall(g, { ...f, y: f.y - (1 - k * k) * (f.y + 40) }); }
    flying = flying.filter((f) => {
      const k = (now - f.t0) / 420; if (k >= 1) return false;
      drawBall(g, { x: f.x + (T.x + T.w / 2 - f.x) * k, y: f.y - (f.y + 60) * Math.sin(k * 1.57), r: R * 1.5, color: f.color }); return true;
    });
  });

  function shoot() {
    const now = performance.now();
    if (!ready || shots >= SHOTS || now - lastShot < 230) return false;
    lastShot = now; shots++;
    const c = cart.getBoundingClientRect(), r = root.getBoundingClientRect();
    flying.push({ x: c.left - r.left + c.width * 0.13, y: c.top - r.top + c.height * 0.28, t0: now, color: color.id });
    cart.firstElementChild.animate([{ transform: 'none' }, { transform: 'translate(4%,3%) rotate(3deg) scale(1.03,.95)' }, { transform: 'none' }], { duration: 210 });
    play('shoot', shots - 1); setMusic(1 + Math.floor((shots / SHOTS) * 3.99)); // each ball climbs the scale and the band builds up
    const want = Math.round((slots.length * shots) / SHOTS), at = shots;
    setTimeout(() => { if (color && ready && shots >= at) while (filled.length < want && filled.length < slots.length) filled.push({ ...slots[filled.length], r: R, color: color.id, t0: performance.now() + Math.random() * 120 }); play('plop'); }, 420);
    return true;
  }
  io.onTap = (x, y) => {
    if (root.dataset.phase === 'load') { if (!shoot()) burst(x, y); else burst(x, y, color.hex); return; }
    burst(x, y);
    const b = root.getBoundingClientRect();
    if (pit.kick(x - b.left, y - b.top, Math.min(W, H) * 0.3, R * 75)) playFunny(); else play('spark');
  };

  startMusic('machine');
  let first = true;
  for (color of round(settings().on, io.last)) {
    root.dataset.word = color.id;
    set('enter'); cart.className = 'cart in'; play('motor'); setMusic(2, 0.8);
    if (first) { first = false; for (const l of activeLangs()) await say('ball', l, signal); }
    await wait(pace(1500), signal);
    ready = true; set('load');
    let quiet = performance.now();
    while (shots < SHOTS) { // it loads itself; every tap fires another ball
      await wait(100, signal);
      if (performance.now() - Math.max(lastShot, quiet) > pace(640)) shoot();
    }
    await wait(900, signal);
    set('shake'); play('roll');
    tube.animate([{ transform: 'none' }, { transform: 'translateX(-5px) rotate(-1.5deg)' }, { transform: 'translateX(5px) rotate(1.5deg)' }, { transform: 'none' }], { duration: 160, iterations: 4 });
    await wait(650, signal);
    set('flood'); ready = false; play('whoosh'); setMusic(4);
    pit.floor = true;
    for (const f of filled) pit.add(f.x, f.y, R, color.id, (Math.random() - 0.3) * 200, 300);
    filled = [];
    const goal = Math.min(260, Math.round((0.27 * W * H * 0.8) / (Math.PI * R * R)));
    const each = Math.max(1, Math.round(goal / 45));
    while (pit.items.length < goal) {
      for (let i = 0; i < each; i++) pit.add(T.x + R + Math.random() * (T.w - 2 * R), -R - i * R * 2, R, color.id, 250 + Math.random() * 500, 700);
      play('tick');
      await wait(60, signal);
    }
    await wait(pace(1000), signal);
    await bigWord(root, color.id, signal, set);
    set('clear'); pit.floor = false; cart.className = 'cart out'; play('slideDown'); play('motor');
    io.last = color.id; shots = 0;
    await wait(850, signal);
    pit.items.length = 0;
  }
}
