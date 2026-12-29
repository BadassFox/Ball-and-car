// The payoff in every scene: a huge word zooms in, the voice says it, then a quiet gap for him to say it.
import { word } from './words.js';
import { wait } from './clock.js';
import { say, play, setMusic, activeLangs } from './sound.js';
import { settings, PACE } from './store.js';

export const TURN = 3000;
export const pace = (ms) => ms * PACE[settings().pace];

export async function bigWord(root, id, signal, set) {
  const host = root.querySelector('.bigword'), w = word(id);
  play('tada'); setMusic(1, 0.4); // the band hushes for the word and for his turn
  for (const lang of activeLangs()) {
    host.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = w[lang]; b.style.setProperty('--c', w.hex); b.style.setProperty('--n', Math.max(3, w[lang].length * (lang === 'ko' ? 1.45 : 1)));
    host.append(b);
    set('word'); await wait(host.dataset.said ? 250 : 650, signal);
    await say(id, lang, signal);
    host.dataset.said = 1; set('turn'); await wait(TURN, signal);
  }
  host.innerHTML = ''; delete host.dataset.said; setMusic(4);
}
