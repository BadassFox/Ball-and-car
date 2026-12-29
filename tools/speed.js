// The speed check: pours balls on the real stage and reports how many the device draws smoothly.
import { openStage } from '../docs/js/stage.js';
import { Balls3, ballMesh } from '../docs/js/balls3.js';

const app = document.getElementById('app'), say = document.getElementById('msg'), go = document.getElementById('go'), IDS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'];
go.onclick = async () => {
  go.hidden = true;
  const stage = openStage(app, 'auto'), results = [];
  for (const n of [200, 400, 600, 800]) {
    stage.reset(); stage.cut({ from: [0, 5, 10], at: [0, 1.4, 0], fit: [6.5, 6] });
    const b = new Balls3(n); b.walls = { minX: -3, maxX: 3, minZ: -2, maxZ: 2, floor: 0 }; ballMesh(stage, b);
    const times = []; let last = 0, from = performance.now();
    await new Promise((done) => {
      const off = stage.onFrame(() => {
        const now = performance.now(), t = (now - from) / 1000; if (last && t > 2) times.push(now - last); last = now;
        for (let i = 0; i < 6 && b.count < n * Math.min(1, t / 6); i++) b.add((Math.random() - 0.5) * 2, 6 + Math.random(), (Math.random() - 0.5) * 2, 0.2, IDS[b.count % 7]);
        if (Math.floor(t * 60) % 90 === 0) b.kick((Math.random() - 0.5) * 4, 0, 0, 2, 7);
        say.textContent = `Checking ${n} balls... ${Math.max(0, Math.ceil(12 - t))}`;
        if (t > 12) { off(); done(); }
      });
    });
    results.push({ n, ok: times.filter((x) => x < 28).length / times.length });
  }
  const best = results.filter((r) => r.ok >= 0.9).at(-1)?.n ?? 0;
  stage.reset();
  say.innerHTML = `<b>${best ? `Smooth up to ${best} balls` : 'Not smooth at 200 balls'}</b><br>Screen ${screen.width}x${screen.height} x${devicePixelRatio.toFixed(1)}, picture level ${stage.level}, ${results.map((r) => Math.round(r.ok * 100)).join('/')}`;
};
