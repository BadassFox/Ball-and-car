import { lessonPool, pickPair } from './words.js';
import { settings } from './store.js';
import { wait, Stopped } from './clock.js';
import { say, play, activeLangs } from './sound.js';
import { actor, scenery } from './art.js';
import { burst } from './fx.js';

export const TURN = 3000, CHOOSE = 5000;
const MOVES = [
  ['boing', [{ transform: 'none' }, { transform: 'translateY(-22%)' }, { transform: 'none' }, { transform: 'translateY(-8%)' }, { transform: 'none' }], 520],
  ['squish', [{ transform: 'none' }, { transform: 'scale(1.18,.76) translateY(14%)' }, { transform: 'scale(.92,1.1)' }, { transform: 'none' }], 420],
];
const HONK = ['honk', [{ transform: 'none' }, { transform: 'rotate(-5deg) translateY(-6%)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], 380];

export function start(root) {
  const ac = new AbortController(), { signal } = ac;
  root.innerHTML = `${scenery()}<div class="stage"></div>`;
  const stage = root.querySelector('.stage');
  let phase = '', choose = null, taps = 0, lesson;
  const set = (p) => { phase = p; root.dataset.phase = p; };

  function react(x, y) {
    burst(x, y);
    const el = stage.querySelector('.actor > .ball, .actor > .car');
    if (!el || phase === 'choose') return play('spark');
    taps++;
    const [sfx, frames, duration] = lesson.star === 'car' && taps % 2 ? HONK : MOVES[taps % MOVES.length];
    play(sfx); el.animate(frames, { duration, easing: 'ease-out' });
  }
  function onTap(x, y, target) {
    react(x, y);
    const card = target.closest?.('.pick');
    if (card && choose) choose(+card.dataset.i);
  }

  async function scene(l) {
    lesson = l;
    root.dataset.word = l.word;
    stage.innerHTML = actor(l);
    set('enter'); play('roll');
    stage.firstElementChild.classList.add('enter');
    await wait(1100, signal);
    for (const lang of activeLangs()) {
      set('word'); await say(l.word, lang, signal);
      set('turn'); await wait(TURN, signal);
    }
    set('cheer'); play('cheer');
    const r = stage.getBoundingClientRect();
    for (const p of [0.25, 0.5, 0.75]) burst(r.left + r.width * p, r.top + r.height * 0.3, null, 9);
    await wait(500, signal);
    for (const lang of activeLangs()) await say('yay', lang, signal);
    await wait(500, signal);
  }
  async function choice() {
    const pair = pickPair(lessonPool(settings().on), lesson);
    stage.innerHTML = pair.map((l, i) => `<div class="pick" data-i="${i}">${actor(l)}</div>`).join('');
    set('choose');
    await wait(600, signal); // a tap already on its way down shouldn't choose for him
    const picked = await new Promise((ok, no) => { choose = ok; wait(CHOOSE, signal).then(() => ok(null), no); });
    choose = null;
    const i = picked ?? Math.floor(Math.random() * 2);
    stage.children[i].classList.add('chosen'); stage.children[1 - i].classList.add('gone');
    set('chosen'); play('boing');
    await wait(550, signal);
    return pair[i];
  }
  (async () => {
    let next = pickPair(lessonPool(settings().on), null)[0];
    for (;;) { await scene(next); next = await choice(); }
  })().catch((e) => { if (!(e instanceof Stopped)) throw e; });

  return { onTap, stop: () => ac.abort() };
}
