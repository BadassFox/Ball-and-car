// What every 3D scene shares: whose turn it is, single words, and small helpers.
import { COLORS, SHAPES } from '../words.js';
import { settings, pace } from '../store.js';
import { planVisit, planRide, oneTurn, loadTurns, saveTurns } from '../turns.js';
import { say, activeLangs, play } from '../sound.js';
import { wait } from '../clock.js';

const picked = (list) => list.filter((w) => settings().on.includes(w.id)).map((w) => w.id);
export function visit(toy, times) { const v = planVisit(loadTurns(), toy, picked(COLORS), activeLangs(), times); saveTurns(v.state); return v.list; }
export function ride() { const v = planRide(loadTurns(), activeLangs(), picked(SHAPES)); saveTurns(v.state); return v; }
export async function single(id, signal) { const v = oneTurn(loadTurns(), activeLangs(), id); saveTurns(v.state); await say(id, v.lang, signal); }

export const phaser = (stage) => (n) => { stage.root.dataset.phase = n; };
export const rand = (a, b) => a + Math.random() * (b - a);
export const ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3;
// Waits a scene time at the chosen pace; `left()` lets taps shorten it, down to nothing.
export async function until(ms, signal, step) {
  let gone = 0; const all = pace(ms);
  while (gone < all) { await wait(50, signal); gone += 50 + (step?.(gone / all) || 0); }
}
// Balls landing: a light patter, however many arrive at once.
export function patter(stage, balls) { let had = 0; stage.onFrame(() => { if (balls.hits - had > 0) { play(balls.hits - had > 6 ? 'plop' : 'tick'); had = balls.hits; } }); }
// Where a tap meets the ground (or a level above it).
export function ground(stage, x, y, level = 0) { const r = stage.ray(x, y), k = (level - r.origin.y) / r.direction.y; return k > 0 ? r.origin.clone().addScaledVector(r.direction, k) : null; }
