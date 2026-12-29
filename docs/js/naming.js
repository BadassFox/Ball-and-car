// The word moment, timed like the ball video: it grows as the voice starts, stays about 3 seconds, and leaves a quiet gap for him.
import { Vector3 } from '../vendor/three.js';
import { word } from './words.js';
import { wait } from './clock.js';
import { say, hush } from './sound.js';
import { letters } from './letters.js';

export const GROW = 300, STAY = 3000, AFTER_VOICE = 2000, FADE = 300, NEXT = 600;

// Keeps a sign facing him and wholly on screen, however the device is held.
export function showSign(stage, sign, at, height) {
  const p = new Vector3(), { width, height: tall } = sign.userData; let grow = 0, fade = 1, leaving = false;
  const off = stage.onFrame((dt, t) => {
    grow = Math.min(1, grow + (dt * 1000) / GROW); if (leaving) fade = Math.max(0, fade - (dt * 1000) / FADE);
    const cam = stage.camera; p.set(...(typeof at === 'function' ? at() : at)).applyMatrix4(cam.matrixWorldInverse);
    const halfH = Math.tan((cam.fov * Math.PI) / 360) * -p.z * 0.9, halfW = halfH * cam.aspect;
    const s = Math.min(height, (halfW * 2) / width, (halfH * 1.1) / tall), hw = (width * s) / 2, hh = (tall * s) / 2;
    p.x = Math.max(hw - halfW, Math.min(halfW - hw, p.x)); p.y = Math.max(hh - halfH, Math.min(halfH - hh, p.y));
    sign.position.copy(p.applyMatrix4(cam.matrixWorld)); sign.quaternion.copy(cam.quaternion);
    const e = 1 - (1 - grow) ** 3, sway = Math.sin(t * 4.5) * 0.05; sign.rotateY(sway * 3); sign.rotateZ(sway * 0.5);
    sign.scale.setScalar(Math.max(0.02, s * e * (0.94 + 0.02 * Math.sin(t * 9))));
    for (const m of sign.userData.mats) { m.transparent = true; m.opacity = fade; }
  });
  stage.scene.add(sign);
  const gone = () => { off(); stage.scene.remove(sign); sign.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); };
  return { leave: () => { leaving = true; }, gone };
}

export async function nameIt(stage, id, lang, signal, { at, height, show = true, sign: own } = {}) {
  const set = (n) => { stage.root.dataset.phase = n; }, w = word(id);
  set('word');
  let sign = null;
  if (show) { const s = own || letters(w[lang], w.hex); s.name = 'word'; sign = showSign(stage, s, at, height); }
  try {
    await Promise.all([say(id, lang, signal).then(() => { if (show) hush(true); set('turn'); }), wait(STAY - AFTER_VOICE, signal)]);
    await wait(AFTER_VOICE - FADE, signal);
    sign?.leave(); await wait(FADE, signal);
  } finally { sign?.gone(); hush(false); }
  set('gone');
}
