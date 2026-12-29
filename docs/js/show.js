// Plays the three scenes one after another, like a video that never ends, starting with the one he picked.
import { Stopped, wait } from './clock.js';
import { say, play, activeLangs } from './sound.js';
import { burst } from './fx.js';
import * as machine from './machine.js';
import * as garage from './garage.js';
import * as train from './train.js';

const ORDER = [['machine', machine], ['garage', garage], ['train', train]];
export function start(root, which) {
  const all = new AbortController();
  const io = { onTap: () => {}, last: null };
  (async () => {
    for (let i = ORDER.findIndex(([k]) => k === which); ; i++) {
      const [name, scene] = ORDER[i % ORDER.length], one = new AbortController();
      const end = () => one.abort(); all.signal.addEventListener('abort', end);
      root.dataset.scene = name;
      try { await scene.run(root, one.signal, io); root.dataset.phase = 'cheer'; play('cheer'); await wait(900, one.signal); for (const l of activeLangs()) await say('yay', l, one.signal); await wait(900, one.signal); }
      finally { all.signal.removeEventListener('abort', end); one.abort(); }
    }
  })().catch((e) => { if (!(e instanceof Stopped)) throw e; });
  return { onTap: (x, y) => { burst(x, y, null, 3); io.onTap(x, y); }, stop: () => { all.abort(); delete root.dataset.scene; } };
}
