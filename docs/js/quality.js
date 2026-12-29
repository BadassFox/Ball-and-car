export function can3D() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
// Watches how long pictures take to draw and steps the quality down, never up, when the device keeps struggling.
export const LEVELS = [
  { ratio: 2, shadows: true, balls: 1 }, { ratio: 1.25, shadows: true, balls: 1 },
  { ratio: 1.25, shadows: false, balls: 1 }, { ratio: 1, shadows: false, balls: 0.5 },
];
export function governor(start, onStep) {
  let level = start, n = 0, slow = 0, rest = 60;
  return {
    get level() { return level; },
    frame(ms) {
      if (ms > 150) return; // a pause, not a struggle
      if (rest > 0) { rest--; return; }
      n++; if (ms > 28) slow++;
      if (n < 120) return;
      if (slow > 36 && level < LEVELS.length - 1) { level++; rest = 60; onStep(level); }
      n = slow = 0;
    },
  };
}
