import { WORDS, LANGS } from './words.js';
const KEYS = new Set(WORDS.flatMap((w) => Object.keys(LANGS).map((l) => `${w.id}.${l}`)));
export const recKey = (id, lang) => `${id}.${lang}`;

export async function encodeBackup(recordings) {
  const out = [];
  for (const { key, blob } of recordings) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    out.push({ key, type: blob.type, data: btoa(s) });
  }
  return JSON.stringify({ app: 'car-learning-app', version: 1, recordings: out });
}

export function decodeBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error('This is not a voice file from this app.'); }
  if (j?.app !== 'car-learning-app' || !Array.isArray(j.recordings)) throw new Error('This is not a voice file from this app.');
  const good = [];
  for (const r of j.recordings) {
    if (!KEYS.has(r?.key) || typeof r.data !== 'string' || !/^audio\//.test(r.type)) continue;
    try { good.push({ key: r.key, blob: new Blob([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], { type: r.type }) }); } catch { /* skip damaged entry */ }
  }
  if (!good.length) throw new Error('There are no recordings in this file.');
  return good;
}
