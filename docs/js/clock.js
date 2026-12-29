// Waiting that stops while the app is hidden or the grown-up panel is open.
const holds = new Set();
export const hold = (why, on) => { on ? holds.add(why) : holds.delete(why); };
export const held = () => holds.size > 0;
export class Stopped extends Error {}
export function wait(ms, signal) {
  return new Promise((ok, no) => {
    let left = ms, then = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      if (signal?.aborted) { clearInterval(t); no(new Stopped()); return; }
      if (!held()) left -= Math.min(now - then, 250);
      then = now;
      if (left <= 0 && !held()) { clearInterval(t); ok(); }
    }, 50);
  });
}
