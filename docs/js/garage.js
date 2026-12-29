// Color garage: a gray car drives in, a glass box fills with balls, the box lifts and the car has turned that color.
import { round } from './words.js';
import { settings } from './store.js';
import { wait } from './clock.js';
import { play, playFunny, say, startMusic, setMusic, activeLangs } from './sound.js';
import { VEHICLES } from './art.js';
import { runPit } from './balls.js';
import { bigWord, pace } from './bigword.js';
import { burst } from './fx.js';

let model = 0;
export async function run(root, signal, io) {
  root.innerHTML = '<div class="studio"></div><div class="ride"></div><canvas class="pit"></canvas><div class="glass"><i></i></div><div class="bigword"></div>';
  const ride = root.querySelector('.ride'), glass = root.querySelector('.glass');
  const set = (p) => { root.dataset.phase = p; };
  let W, H, R, B, boxed = false, color, taps = 0;
  const fit = (pit) => { pit.box = boxed ? { l: B.x, r: B.x + B.w, t: -H, b: H * 0.93 } : { l: 0, r: W, t: -H, b: H * 0.93 }; };
  const pit = runPit(root.querySelector('.pit'), signal, (w, h, p) => {
    W = w; H = h; R = Math.max(10, Math.min(w, h) * 0.036);
    const bw = Math.min(w * 0.86, h * 0.9), bh = bw * 0.74;
    B = { x: (w - bw) / 2, w: bw, h: bh };
    glass.style.cssText = `left:${B.x - 8}px;width:${bw + 16}px;height:${bh}px;top:${h * 0.93 - bh}px`;
    ride.style.cssText = `left:${B.x + bw * 0.09}px;width:${bw * 0.82}px;bottom:${h * 0.07 - bw * 0.02}px`;
    fit(p);
  });
  const full = () => Math.min(240, Math.round((B.w * B.h * 0.72) / (Math.PI * R * R)));
  const drop = (n) => { for (let i = 0; i < n && pit.items.length < full(); i++) pit.add(B.x + R + Math.random() * (B.w - 2 * R), H * 0.93 - B.h - R - Math.random() * R * 6, R, color.id, 0, 400); };
  const hop = () => ride.firstElementChild?.animate([{ transform: 'none' }, { transform: 'translateY(-14%) rotate(-3deg)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });

  io.onTap = (x, y) => {
    taps++;
    if (root.dataset.phase === 'load') { burst(x, y, color.hex); drop(7); return play('pop'); }
    burst(x, y);
    const b = root.getBoundingClientRect(), n = pit.kick(x - b.left, y - b.top, Math.min(W, H) * 0.3, R * 65);
    hop(); if (taps % 3 === 1 || !n) play(taps % 2 ? 'honk' : 'awooga'); else playFunny();
  };

  startMusic('garage');
  let first = true;
  for (color of round(settings().on, io.last)) {
    const make = VEHICLES[model++ % VEHICLES.length];
    root.dataset.word = color.id;
    ride.innerHTML = make(null); ride.className = 'ride in'; set('enter'); play('motor'); setMusic(2, 0.8);
    if (first) { first = false; if (make === VEHICLES[0]) for (const l of activeLangs()) await say('car', l, signal); }
    await wait(pace(1900), signal);
    ride.className = 'ride'; glass.className = 'glass down'; play('slideDown'); hop();
    await wait(700, signal);
    boxed = true; fit(pit); set('load');
    const step = Math.max(1, full() / (pace(6500) / 100)); let owed = 0;
    while (pit.items.length < full()) { owed += step; drop(Math.floor(owed)); owed %= 1; setMusic(1 + Math.floor((pit.items.length / full()) * 3.99)); play(Math.random() < 0.6 ? 'tick' : 'plop'); await wait(100, signal); }
    await wait(pace(1100), signal);
    ride.innerHTML = make(color.id);
    set('shake'); play('roll');
    glass.animate([{ translate: '0 0' }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 150, iterations: 5 });
    await wait(750, signal);
    set('flood'); boxed = false; fit(pit); glass.className = 'glass'; ride.className = 'ride front'; play('whoosh'); setMusic(4);
    for (const o of pit.items) o.px = o.x - (o.x - W / 2) * 0.03;
    await wait(500, signal); hop(); play('honk');
    await wait(pace(900), signal);
    await bigWord(root, color.id, signal, set);
    set('clear'); ride.className = 'ride front away'; pit.floor = false; play('honk'); play('motor');
    io.last = color.id;
    await wait(1000, signal);
    pit.items.length = 0;
  }
}
