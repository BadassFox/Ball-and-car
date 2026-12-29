// Plays the scenes one after another, like a video that never ends, starting with the one he picked.
import { Stopped, wait } from './clock.js';
import { say, play, activeLangs, stopMusic } from './sound.js';
import { settings } from './store.js';
import { oneTurn, loadTurns, saveTurns } from './turns.js';
import { can3D } from './quality.js';
import { burst } from './fx.js';

const DEEP = ['machine', 'tower', 'garage', 'bowling', 'houses', 'train'], FLAT = ['machine', 'garage', 'train'];
let flat = !can3D();
export const games = () => (flat ? FLAT : DEEP);
const load = (name) => (flat ? import(`./flat/${name}.js`) : import(`./scenes/${name}.js`));
export const preload = () => { if (!flat) Promise.all([import('./stage.js'), ...DEEP.map(load)]).catch(() => { /* tried again when it is needed */ }); };

export function start(root, which) {
  const all = new AbortController(), io = { root, onTap: null, kind: flat ? 'flat' : '3d' };
  let stage = null, broken = 0;
  root.innerHTML = ''; if (!flat) root.classList.add('studio3d'); root.dataset.scene = which;
  const close = () => { stage?.close(); stage = null; root.classList.remove('studio3d'); };

  async function scene(name) { // true once it has played to its end, false if it must start again
    const one = new AbortController(), end = () => one.abort(), { signal } = one; let lost = false; all.signal.addEventListener('abort', end); io.onTap = null;
    try {
      const { run } = await load(name); if (all.signal.aborted) throw new Stopped();
      root.dataset.scene = name;
      if (flat) await run(root, signal, io);
      else {
        if (!stage) { const { openStage } = await import('./stage.js'); if (all.signal.aborted) throw new Stopped(); root.innerHTML = ''; stage = openStage(root, settings().picture); }
        stage.onLost = () => { lost = true; one.abort(); }; stage.fade(false);
        await run(stage, signal, io);
      }
      root.dataset.phase = 'cheer'; play('cheer'); const b = root.getBoundingClientRect(); for (let i = 0; i < 5; i++) burst(b.left + b.width * (0.15 + 0.175 * i), b.top + b.height * (i % 2 ? 0.25 : 0.4), null, 10);
      await wait(900, signal); const t = oneTurn(loadTurns(), activeLangs(), 'yay'); saveTurns(t.state); await say('yay', t.lang, signal); await wait(900, signal);
      stage?.fade(true); await wait(300, signal); broken = 0; return true;
    } catch (e) {
      if (lost && !all.signal.aborted) { close(); if (++broken > 2) { flat = true; io.kind = 'flat'; } return false; } // the device took the picture away: draw it all again
      throw e;
    } finally { all.signal.removeEventListener('abort', end); one.abort(); }
  }
  (async () => {
    for (let name = which; ;) {
      try { if (!(await scene(name)) && games().includes(name)) continue; }
      catch (e) {
        if (e instanceof Stopped) return;
        reportError(e); stopMusic(); close(); if (++broken > 2) { if (flat) return; flat = true; io.kind = 'flat'; broken = 0; } // something is wrong in this scene: move on, never leave him stuck
      }
      name = games()[(games().indexOf(name) + 1) % games().length];
    }
  })();
  return { onTap: (x, y) => { burst(x, y, null, 3); if (io.onTap) io.onTap(x, y); else play('spark'); }, stop: () => { all.abort(); close(); delete root.dataset.scene; } };
}
