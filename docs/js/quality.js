export function can3D() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
// Watches how long pictures take to draw and steps the quality down, never up, when the device keeps struggling.
export const LEVELS = [
  { ratio: 2, shadows: true, balls: 1 }, { ratio: 1.25, shadows: true, balls: 1 },
  { ratio: 1.25, shadows: false, balls: 1 }, { ratio: 1, shadows: false, balls: 0.5 },
];
export function governor(start, onStep) {
  let level = start, n = 0, slow = 0, time = 0, rest = 60, long = 0;
  return {
    get level() { return level; },
    frame(ms) {
      if (ms > 150) { if (ms > 2000 || ++long < 4) return; } else long = 0; // one long frame is a pause; several in a row are a struggle
      if (rest > 0) { rest -= ms > 100 ? 4 : 1; return; }
      n++; time += ms; if (ms > 28) slow++;
      if (n < 120 && (time < 4000 || n < 10)) return;
      if (slow > n * 0.3 && level < LEVELS.length - 1) { level++; rest = 60; onStep(level); }
      n = slow = time = 0;
    },
  };
}
