import { openStore } from './store.js';
import { hold } from './clock.js';
import { unlock, suspend, resume, play, stopMusic } from './sound.js';
import { car, machine, tower, bowling, houses, engine, scenery, lock } from './art.js';
import { burst } from './fx.js';
import { askSum } from './gate.js';
import { openPanel } from './grownup.js';
import * as show from './show.js';

const app = document.getElementById('app'), over = document.getElementById('over'), corner = document.getElementById('corner');
corner.insertAdjacentHTML('beforeend', lock);
let game = null, stopRec = null;

const PICTURES = { machine, tower, garage: () => car('red'), bowling, houses, train: engine };
function home() {
  game?.stop(); game = null; stopMusic();
  document.body.dataset.screen = 'home';
  delete app.dataset.phase; delete app.dataset.word;
  app.innerHTML = `${scenery()}<div class="menu">${show.games().map((k) => `<div class="pick" data-go="${k}">${PICTURES[k]()}</div>`).join('')}</div><p class="hint">Grown-ups: hold the lock for 3 seconds</p>`;
}
function go(which) {
  document.body.dataset.screen = which;
  game = show.start(app, which);
  keepAwake();
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}

// Every finger that lands anywhere gets a reaction.
app.addEventListener('pointerdown', (e) => {
  unlock();
  if (game) return game.onTap(e.clientX, e.clientY, e.target);
  burst(e.clientX, e.clientY);
  if (!e.target.closest('.pick')) play('spark');
});
app.addEventListener('pointerup', (e) => { // fullscreen and sound need a finished tap on Android
  unlock();
  const pick = !game && e.target.closest?.('[data-go]');
  if (pick) go(pick.dataset.go);
});
for (const t of ['contextmenu', 'dragstart', 'selectstart', 'gesturestart']) document.addEventListener(t, (e) => { if (!over.contains(e.target)) e.preventDefault(); });
app.addEventListener('touchstart', (e) => { if (game) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', (e) => { if (!over.contains(e.target)) e.preventDefault(); }, { passive: false });

// Hold the corner for 3 seconds, then a sum.
let holding, holder = null;
const release = (e) => { if (e && e.pointerId !== holder) return; clearTimeout(holding); holder = null; corner.classList.remove('holding'); };
corner.addEventListener('pointerdown', (e) => {
  unlock(); burst(e.clientX, e.clientY); play('spark');
  if (holder !== null) return;
  holder = e.pointerId; try { corner.setPointerCapture(holder); } catch { /* finger already gone */ } corner.classList.add('holding');
  holding = setTimeout(async () => {
    release(); hold('panel', true); document.body.classList.add('gated');
    const ok = await askSum(over);
    const close = (toHome) => { stopRec = null; over.innerHTML = ''; document.body.classList.remove('gated'); hold('panel', false); if (toHome) home(); else if (game) { game.stop(); go(document.body.dataset.screen); } };
    if (ok) stopRec = openPanel(over, close); else { document.body.classList.remove('gated'); hold('panel', false); }
  }, 3000);
});
for (const t of ['pointerup', 'pointercancel']) corner.addEventListener(t, release);

// Screen stays on while playing; everything pauses while the app is out of sight.
let awake = null;
async function keepAwake() { try { if (!awake || awake.released) awake = await navigator.wakeLock?.request('screen'); } catch { /* low battery can refuse */ } }
document.addEventListener('visibilitychange', () => {
  hold('hidden', document.hidden);
  if (document.hidden) { stopRec?.(); suspend(); try { speechSynthesis.cancel(); } catch { /* none */ } } else { resume(); if (game) keepAwake(); }
});
// The Back button stays inside the app.
try { history.pushState(1, ''); addEventListener('popstate', () => history.pushState(1, '')); } catch { /* not in a preview */ }

await openStore();
home();
document.body.dataset.ready = '1';
show.preload(); // so the first tap doesn't wait for the 3D files
try {
  const had = navigator.serviceWorker?.controller; // a new version arrived: show it, but never in the middle of a game
  navigator.serviceWorker?.addEventListener('controllerchange', () => { if (had && !game && !over.innerHTML) location.reload(); });
  await navigator.serviceWorker?.register('sw.js');
} catch { /* previews can't save offline */ }
