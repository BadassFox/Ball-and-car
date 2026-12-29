// Number train: wagons roll by to a beat; each block pops into a number (or a shape) as it is named.
import { NUMBERS, SHAPES, COLORS, shuffle } from './words.js';
import { settings } from './store.js';
import { wait, held } from './clock.js';
import { play, say, activeLangs, music } from './sound.js';
import { engine, wagon, shape, scenery } from './art.js';
import { pace } from './bigword.js';
import { burst } from './fx.js';

export const BEAT = 2000;
const PAINT = [...COLORS.map((c) => c.hex), '#8b4fe0', '#ff7a1a', '#e83e9c'];
export async function run(root, signal, io) {
  root.innerHTML = `${scenery()}<div class="rails"></div><div class="train"></div>`;
  const train = root.querySelector('.train'), langs = activeLangs();
  const twice = langs.length > 1 ? langs : [langs[0], langs[0]];
  const shapes = SHAPES.filter((s) => settings().on.includes(s.id));
  const trips = twice.map((lang) => [lang, NUMBERS]);
  if (shapes.length) for (const lang of langs) trips.push([lang, shuffle(shapes)]);
  const open = (el) => {
    if (el.classList.contains('open')) { el.lastElementChild.animate([{ translate: '0 0' }, { translate: '0 -22%' }, { translate: '0 0' }], { duration: 360, easing: 'ease-out' }); return play('boing'); }
    el.classList.add('open'); play('ding');
    const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, el.dataset.c, 9);
  };
  io.onTap = (x, y) => { // near a block opens it; anywhere else toots
    burst(x, y);
    const near = [...train.querySelectorAll('.load')].find((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x < r.right && y > r.top - 40 && y < r.bottom + 60; });
    if (near) return open(near);
    train.querySelector('.engine')?.animate([{ transform: 'none' }, { transform: 'translateY(-6%)' }, { transform: 'none' }], { duration: 260 });
    play('toot');
  };
  const stopMusic = music(held); signal.addEventListener('abort', stopMusic, { once: true });
  try {
    for (const [lang, list] of trips) {
      root.dataset.phase = 'enter'; delete root.dataset.word;
      train.innerHTML = engine() + list.map((w, i) => `<div class="wagon"><div class="load" data-c="${PAINT[i % PAINT.length]}" style="--c:${PAINT[i % PAINT.length]}"><i class="block"></i><span>${w.n || shape(w.id)}</span></div>${wagon()}</div>`).join('');
      const cars = [...train.querySelectorAll('.wagon')], loads = [...train.querySelectorAll('.load')];
      const at = (el) => root.clientWidth / 2 - el.offsetLeft - el.offsetWidth / 2;
      const move = (x, ms) => { train.style.transition = `transform ${ms}ms linear`; train.style.transform = `translateX(${x}px)`; };
      move(root.clientWidth, 0); train.getBoundingClientRect(); play('toot');
      const t = pace(BEAT);
      move(at(cars[0]) + cars[0].offsetWidth * 0.3, t * 1.6); await wait(t * 1.6, signal);
      for (let i = 0; i < list.length; i++) {
        root.dataset.word = list[i].id; root.dataset.phase = 'count';
        if (!loads[i].classList.contains('open')) open(loads[i]);
        loads.forEach((l, k) => l.classList.toggle('now', k === i));
        move(at(cars[i]) - cars[i].offsetWidth * 0.7, t); // keeps rolling: the next wagon arrives on the next beat
        await Promise.all([say(list[i].id, lang, signal), wait(list[i].n ? t : t * 1.7, signal)]);
      }
      root.dataset.phase = 'leave'; loads.forEach((l) => l.classList.remove('now'));
      move(-train.scrollWidth - 80, t * 1.2); play('toot'); await wait(t * 1.2, signal);
    }
  } finally { stopMusic(); }
}
