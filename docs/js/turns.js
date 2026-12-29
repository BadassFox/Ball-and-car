// Which colors a visit to a toy uses, and which language says each word. Pure: every function returns a new state.
import { shuffle } from './words.js';

export const VISIT = 5;
export const emptyTurns = () => ({ last: null, lastId: null, said: {}, used: {}, flip: {} });
const other = (langs, l) => (langs.length < 2 ? langs[0] : langs.find((x) => x !== l) ?? langs[0]);

export function planVisit(state, toy, on, langs, times, rand = Math.random) {
  const s = structuredClone(state), n = Math.min(VISIT, on.length);
  const seen = (s.used[toy] || []).filter((id) => on.includes(id));
  const fresh = shuffle(on.filter((id) => !seen.includes(id)), rand).slice(0, n);
  const again = shuffle(seen, rand).slice(0, n - fresh.length);
  s.used[toy] = again.length ? again : [...seen, ...fresh];
  let left = [...fresh, ...again];
  const list = [], flipped = s.flip[toy];
  for (let i = 0; i < n; i++) {
    const lang = other(langs, s.last);
    const choices = i === 0 && left.length > 1 ? left.filter((id) => id !== s.lastId) : left;
    const id = (times === 1 && choices.find((c) => s.said[c] !== lang)) || choices[0];
    left = left.filter((x) => x !== id);
    if (times === 1) list.push({ id, langs: [lang] });
    else { const a = langs[0], b = langs[1] ?? a; list.push({ id, langs: flipped ? [b, a] : [a, b] }); }
    s.last = s.said[id] = list[i].langs.at(-1);
  }
  if (times === 2) s.flip[toy] = !flipped;
  if (list.length) s.lastId = list.at(-1).id;
  return { list, state: s };
}
export function oneTurn(state, langs, id) {
  const lang = other(langs, state.last);
  return { lang, state: { ...state, last: lang, said: { ...state.said, [id]: lang } } };
}
export function planRide(state, langs, shapeIds, rand = Math.random) {
  const flipped = state.flip.train, a = langs[0], b = langs[1] ?? a, [first, second] = flipped ? [b, a] : [a, b];
  let s = { ...state, last: first, flip: { ...state.flip, train: !flipped } };
  const shapes = shuffle(shapeIds, rand).map((id) => { const t = oneTurn(s, langs, id); s = t.state; return { id, lang: t.lang }; });
  return { first, second, winding: first, shapes, state: s };
}

export function loadTurns() {
  try {
    const t = JSON.parse(localStorage.getItem('turns'));
    if (t && ['said', 'used', 'flip'].every((k) => t[k] && typeof t[k] === 'object') && Object.values(t.used).every(Array.isArray)) return { ...emptyTurns(), ...t };
  } catch { /* start over */ }
  return emptyTurns();
}
export function saveTurns(state) { try { localStorage.setItem('turns', JSON.stringify(state)); } catch { /* this visit only */ } }
