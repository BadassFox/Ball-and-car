// Little stars and balloon bits wherever he taps. Capped so frantic tapping can't slow the phone down.
const layer = () => document.getElementById('sparks');
const COLORS = ['#fff', '#ffd21f', '#ff8a5c', '#8b4fe0', '#59c8ff'];
export function burst(x, y, color, count = 7) {
  const l = layer();
  if (l.childElementCount > 70) return;
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i'), a = (i / count) * Math.PI * 2 + Math.random(), d = 50 + Math.random() * 60;
    s.style.cssText = `left:${x}px;top:${y}px;background:${color || COLORS[i % COLORS.length]}`;
    l.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)`, opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => s.remove();
  }
}
