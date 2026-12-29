// Waiting that stops while the app is hidden or the grown-up panel is open.
const holds = new Set();
const ears = new Set();
export const hold = (why, on) => { const was = held(); on ? holds.add(why) : holds.delete(why); if (held() !== was) for (const f of ears) f(!was); };
export const onHold = (f) => { ears.add(f); return () => ears.delete(f); }; // told whenever everything pauses or carries on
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
