// Thick 3D words, numerals and shapes. Text is drawn with the device's own fonts, so Korean needs no font file.
import { Group, Mesh, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, CanvasTexture, Color, Shape, ExtrudeGeometry } from '../vendor/three.js';

const FONT = '900 200px "Arial Rounded MT Bold", system-ui, "Noto Sans KR", sans-serif', LAYERS = 10, PAD = 30;
function drawn(text, fill, edge) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = FONT;
  c.width = Math.ceil(g.measureText(text).width) + PAD * 2; c.height = 260;
  g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (edge) { g.strokeStyle = edge; g.lineWidth = 22; g.strokeText(text, c.width / 2, 138); }
  g.fillStyle = fill; g.fillText(text, c.width / 2, 138);
  const t = new CanvasTexture(c); t.colorSpace = 'srgb'; t.anisotropy = 4; return { t, w: c.width / 200, h: c.height / 200 };
}
// About 1 unit high, centred. Always drawn on top, so balls never hide it.
export function letters(text, hex) {
  const white = hex.toLowerCase() === '#ffffff', dark = white ? '#5b6b86' : `#${new Color(hex).lerp(new Color('#000000'), 0.35).getHexString()}`;
  const front = drawn(text, hex, white ? '#3c4a63' : null), side = drawn(text, dark, white ? '#3c4a63' : null), g = new Group();
  const plane = new PlaneGeometry(front.w, front.h), mat = (map) => new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const a = mat(front.t), b = mat(side.t);
  for (let i = 0; i < LAYERS; i++) { const m = new Mesh(plane, i === LAYERS - 1 ? a : b), back = LAYERS - 1 - i; m.position.set(0, -back * 0.008, -back * 0.03); m.renderOrder = 100 + i; g.add(m); }
  g.userData = { width: front.w, height: front.h, mats: [a, b] };
  return g;
}
export const SHAPE_HEX = '#12b5b0'; // a color the app doesn't teach, so it can't be confused with the word
export function shapeSolid(id, hex = SHAPE_HEX) {
  const s = new Shape();
  if (id === 'circle') s.absarc(0, 0, 0.5, 0, Math.PI * 2);
  else if (id === 'square') { s.moveTo(-0.48, -0.48); s.lineTo(0.48, -0.48); s.lineTo(0.48, 0.48); s.lineTo(-0.48, 0.48); s.closePath(); }
  else { s.moveTo(-0.56, -0.48); s.lineTo(0.56, -0.48); s.lineTo(0, 0.5); s.closePath(); }
  const geo = new ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 40 }); geo.translate(0, 0, -0.09);
  const g = new Group(), m = new Mesh(geo, new MeshStandardMaterial({ color: hex, roughness: 0.35 })); m.castShadow = true; g.add(m); g.userData = { width: 1.2, height: 1.1, mats: [m.material] };
  return g;
}
