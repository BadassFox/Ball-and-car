import { word } from './words.js';
const hex = (c) => word(c).hex;
const INK = '#23304a';
let n = 0;
const svg = (box, body, cls) => `<svg class="${cls}" viewBox="${box}" aria-hidden="true">${body}</svg>`;

export function ball(color) {
  const id = `b${n++}`;
  return svg('0 0 200 200', `<defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>
  <circle cx="100" cy="100" r="94" fill="${hex(color)}"/>
  <path d="M12 72Q100 118 188 72M12 128Q100 174 188 128" fill="none" stroke="#fff" stroke-width="9" opacity=".55"/>
  <circle cx="100" cy="100" r="94" fill="url(#${id})"/>${face(100, 96)}`, 'ball');
}
const face = (x, y) => `<g class="face"><ellipse cx="${x - 26}" cy="${y}" rx="13" ry="17" fill="#fff"/><ellipse cx="${x + 26}" cy="${y}" rx="13" ry="17" fill="#fff"/><circle cx="${x - 23}" cy="${y + 3}" r="8" fill="${INK}"/><circle cx="${x + 23}" cy="${y + 3}" r="8" fill="${INK}"/><path d="M${x - 20} ${y + 30}q20 22 40 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g>`;

const wheel = (x) => `<g transform="translate(${x} 178)"><g class="wheel"><circle r="33" fill="${INK}"/><circle r="17" fill="#e8edf5"/><path d="M-17 0H17M0-17V17" stroke="${INK}" stroke-width="5"/></g></g>`;
const paint = (c) => (c ? hex(c) : '#a9b1be'); // no color yet = plain gray
export function car(color) {
  return svg('0 0 320 215', `<g fill="${paint(color)}"><path d="M70 92Q88 28 134 28H192Q230 28 252 92Z"/><rect x="14" y="84" width="292" height="92" rx="34"/></g>
  <path d="M92 90Q104 48 136 48H153V90ZM167 48H190Q214 48 228 90H167Z" fill="#dff3ff"/>
  <path d="M20 138H300" stroke="#fff" stroke-width="8" opacity=".5"/>${lamps(116)}
  <path d="M150 112h20" stroke="${INK}" stroke-width="6" stroke-linecap="round" opacity=".5"/>${wheel(84)}${wheel(238)}`, 'car');
}
const lamps = (y) => `<circle cx="288" cy="${y}" r="13" fill="#fff6c2"/><rect x="16" y="${y - 10}" width="14" height="22" rx="7" fill="#fff" opacity=".8"/>`;
export function bus(color) {
  return svg('0 0 320 215', `<rect x="14" y="14" width="292" height="162" rx="26" fill="${paint(color)}"/>
  <g fill="#dff3ff"><rect x="36" y="38" width="50" height="52" rx="8"/><rect x="98" y="38" width="50" height="52" rx="8"/><rect x="160" y="38" width="50" height="52" rx="8"/><rect x="224" y="38" width="62" height="60" rx="8"/></g>
  <path d="M14 122H306" stroke="#fff" stroke-width="10" opacity=".6"/>${lamps(146)}${wheel(84)}${wheel(238)}`, 'car');
}
export function truck(color) {
  return svg('0 0 320 215', `<g fill="${paint(color)}"><path d="M14 40H196V170H30Q14 170 14 154Z"/><path d="M206 62H262Q276 62 282 76L306 122V158Q306 170 292 170H206Z"/></g>
  <path d="M42 40V170M74 40V170M106 40V170M138 40V170M170 40V170" stroke="#000" stroke-width="5" opacity=".14"/>
  <path d="M222 78H256Q264 78 268 86L282 116H222Z" fill="#dff3ff"/>${lamps(138)}${wheel(76)}${wheel(246)}`, 'car');
}
export const VEHICLES = [car, bus, truck];

// The ball machine: a little purple cart with a hopper of mixed balls and a spout pointing up and left.
export function machine() {
  const mix = ['red', 'blue', 'yellow', 'green'];
  const dots = [[150, 62], [178, 50], [206, 60], [234, 56], [164, 38], [194, 30], [222, 36], [134, 74], [250, 74], [180, 72], [214, 76]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="16" fill="${hex(mix[i % 4])}"/><circle cx="${x - 5}" cy="${y - 5}" r="4" fill="#fff" opacity=".7"/>`).join('');
  return svg('0 0 340 250', `${dots}<path d="M112 72H272L250 132H134Z" fill="#cfe9ff" opacity=".75" stroke="#8fc3ee" stroke-width="6" stroke-linejoin="round"/>
  <g class="spout"><path d="M128 160L52 78" stroke="#ff8a1f" stroke-width="46" stroke-linecap="butt"/><path d="M66 94L42 68" stroke="#d96a00" stroke-width="58"/></g>
  <rect x="84" y="126" width="220" height="76" rx="30" fill="#8b4fe0"/><path d="M96 168H292" stroke="#fff" stroke-width="8" opacity=".45"/>
  <g transform="translate(196 -4)">${eyes}</g>
  <path d="M296 150Q330 146 326 100" fill="none" stroke="#ff8a1f" stroke-width="14" stroke-linecap="round"/>
  <g transform="translate(26 30)">${wheel(108)}${wheel(226)}</g>`, 'machine');
}
const eyes = `<ellipse cx="-14" cy="152" rx="11" ry="14" fill="#fff"/><ellipse cx="16" cy="152" rx="11" ry="14" fill="#fff"/><circle cx="-17" cy="154" r="6" fill="${INK}"/><circle cx="13" cy="154" r="6" fill="${INK}"/>`;

export const engine = () => svg('0 0 340 250', `<rect x="196" y="34" width="112" height="146" rx="14" fill="#ef2d3c"/><rect x="184" y="20" width="136" height="24" rx="12" fill="#1f7cf2"/><rect x="216" y="62" width="70" height="52" rx="8" fill="#dff3ff"/>
  <rect x="44" y="92" width="170" height="88" rx="40" fill="#1f7cf2"/><path d="M70 92L62 40H112L104 92Z" fill="#ffd21f"/><rect x="54" y="28" width="66" height="20" rx="10" fill="#ef2d3c"/><circle cx="150" cy="88" r="18" fill="#ffd21f"/>
  <rect x="30" y="168" width="290" height="24" rx="10" fill="${INK}"/><path d="M34 168L10 206H70V190Z" fill="#ffd21f"/><circle cx="54" cy="130" r="13" fill="#fff6c2"/>
  <g transform="translate(120 -8)">${eyes}</g><g transform="translate(0 32)">${wheel(98)}${wheel(176)}${wheel(262)}</g>`, 'engine');
export const wagon = () => svg('0 0 200 90', `<path d="M-14 34H214" stroke="${INK}" stroke-width="9"/><rect x="6" y="14" width="188" height="28" rx="10" fill="#ff8a1f"/><g transform="translate(0 -122)">${wheel(50)}${wheel(150)}</g>`, 'bed');
export function shape(id) { // purple, a color the app doesn't teach, so it can't be confused with the word
  const p = { circle: '<circle cx="100" cy="100" r="86"/>', square: '<rect x="20" y="20" width="160" height="160" rx="10"/>', triangle: '<path d="M100 18L188 178H12Z"/>' }[id];
  return svg('0 0 200 200', `<g fill="#8b4fe0" stroke="#fff" stroke-width="12" stroke-linejoin="round">${p}</g>`, 'shape');
}
export const scenery = () => `<div class="scenery"><i class="sun"></i><i class="cloud c1"></i><i class="cloud c2"></i><i class="hill h1"></i><i class="hill h2"></i><div class="road"><i></i></div></div>`;
export const lock = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/></svg>`;
