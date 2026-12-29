// Settings and recordings. Both live only on this device; both fall back to memory if storage is refused.
import { COLORS, SHAPES } from './words.js';
export const PACE = { calm: 1.35, normal: 1, quick: 0.7 };
const defaults = { lang: 'both', pace: 'normal', music: 'full', balance: 0, on: [...COLORS, ...SHAPES].map((w) => w.id) };
let mem = null;
export function settings() {
  if (mem) return mem;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('settings')) || {}; } catch { /* use defaults */ }
  mem = { ...defaults, ...saved };
  if (!['en', 'ko', 'both'].includes(mem.lang)) mem.lang = 'both';
  if (!PACE[mem.pace]) mem.pace = 'normal';
  if (!['off', 'soft', 'full'].includes(mem.music)) mem.music = 'full';
  if (!Number.isFinite(mem.balance)) mem.balance = 0;
  if (!Array.isArray(mem.on) || COLORS.filter((c) => mem.on.includes(c.id)).length < 2) mem.on = defaults.on;
  return mem;
}
export function save(change) {
  mem = { ...settings(), ...change };
  try { localStorage.setItem('settings', JSON.stringify(mem)); } catch { /* memory only */ }
}

export const recordings = new Map(); // key -> Blob
export let recordingsPersist = true;
let db = null;
export async function openStore() {
  try {
    db = await new Promise((ok, no) => {
      const r = indexedDB.open('car-app', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('rec');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const os = db.transaction('rec').objectStore('rec');
    const get = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const [keys, vals] = await Promise.all([get(os.getAllKeys()), get(os.getAll())]);
    keys.forEach((k, i) => recordings.set(k, vals[i]));
  } catch { db = null; recordingsPersist = false; }
}
const write = (fn) => new Promise((ok, no) => {
  if (!db) return ok();
  const tx = db.transaction('rec', 'readwrite');
  fn(tx.objectStore('rec'));
  tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error);
});
export async function putRecording(key, blob) { await write((s) => s.put(blob, key)); recordings.set(key, blob); }
export async function deleteRecording(key) { await write((s) => s.delete(key)); recordings.delete(key); }
