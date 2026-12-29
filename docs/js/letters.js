// Thick 3D words, numerals and shapes. Text is drawn with the device's own fonts, so Korean needs no font file.
import { Group, Mesh, BufferGeometry, BufferAttribute, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, CanvasTexture, Color, Shape, ExtrudeGeometry } from '../vendor/three.js';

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
  const src = plane.attributes, pos = [], uv = [], nor = [], idx = []; // the sides are one mesh, furthest layer first
  for (let back = LAYERS - 1; back > 0; back--) { const at = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(src.position.getX(k), src.position.getY(k) - back * 0.008, -back * 0.03); uv.push(src.uv.getX(k), src.uv.getY(k)); nor.push(0, 0, 1); } for (let k = 0; k < 6; k++) idx.push(at + plane.index.getX(k)); }
  const sides = new BufferGeometry(); sides.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); sides.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); sides.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); sides.setIndex(idx);
  for (const [i, m] of [new Mesh(sides, b), new Mesh(plane, a)].entries()) { m.renderOrder = 100 + i; g.add(m); }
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
