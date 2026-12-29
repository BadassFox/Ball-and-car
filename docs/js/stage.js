// The one 3D stage every scene plays on: drawing, camera, lights, touch and clean-up.
import * as T from '../vendor/three.js';
import { LEVELS, governor } from './quality.js';
import { held, onHold, Stopped } from './clock.js';


const FOV = 34, V = (a) => new T.Vector3(...a);
let gl = null, live = null, reached = 0; // the quality this device has settled at, kept while the app is open
function renderer() {
  if (gl && !gl.getContext().isContextLost()) return gl;
  const canvas = document.createElement('canvas'); canvas.className = 'stage';
  gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.shadowMap.type = T.PCFSoftShadowMap;
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); // the frame loop notices if it stays away
  return gl;
}

export function openStage(root, picture) {
  live?.close();
  const r = renderer(), scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.1, 400);
  const size = { w: 0, h: 0, tall: false };
  const owned = new Set(); let gone = 0;
  let fns = new Set(), view = null, moving = null, raf = 0, then = 0, t = 0, sun, floor;
  root.append(r.domElement); root.classList.add('studio3d'); r.domElement.style.opacity = 1;

  const gov = governor(picture === 'light' ? LEVELS.length - 1 : reached, (l) => { reached = l; apply(); });
  function apply() {
    const l = LEVELS[gov.level];
    r.setPixelRatio(Math.min(l.ratio, devicePixelRatio || 1)); r.shadowMap.enabled = l.shadows;
    if (sun) { sun.castShadow = l.shadows; floor.visible = l.shadows; }
    scene.traverse((o) => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; });
    size.w = 0;
  }
  function measure() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || (w === size.w && h === size.h)) return;
    Object.assign(size, { w, h, tall: h > w }); r.setSize(w, h, false); camera.aspect = w / h; if (view) place(view);
  }
  const sized = (v) => (size.tall && v.tall ? { ...v, ...v.tall } : v); // a view can differ when the device is upright
  function place(v) { // back away until the whole area fits, whichever way the device is held
    view = v; v = sized(v);
    const at = V(v.at), dir = V(v.from).sub(at).normalize(), half = Math.tan((FOV * Math.PI) / 360);
    const d = Math.max(v.fit[1] / 2 / half, v.fit[0] / 2 / half / camera.aspect) * 1.1;
    camera.position.copy(at).addScaledVector(dir, d); camera.lookAt(at); camera.far = d * 4 + 60; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const s = Math.max(...v.fit) * 0.75;
    sun.position.copy(at).add(V([s * 0.5, s * 1.6 + 4, s * 0.8])); sun.target.position.copy(at); sun.target.updateMatrixWorld();
    const c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 0.5; c.far = s * 5 + 20; c.updateProjectionMatrix();
    floor.position.set(at.x, 0, at.z);
  }
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ms = now - then; then = now; measure();
    const dt = Math.min(0.1, ms / 1000); t += dt;
    if (moving) { const m = moving; m.k = Math.min(1, m.k + (dt * 1000) / m.ms); const e = m.k * m.k * (3 - 2 * m.k), a = sized(m.a), b = sized(m.b); if (m.k === 1) { moving = null; place(m.b); m.done(); } else place({ from: mix(a.from, b.from, e), at: mix(a.at, b.at, e), fit: mix(a.fit, b.fit, e) }); }
    for (const f of [...fns]) f(dt, t);
    if (r.getContext().isContextLost()) { gone += ms; if (gone > 1000) { gone = 0; stage.onLost?.(); } return; } gone = 0;
    r.render(scene, camera); gov.frame(ms);
  }
  const start = () => { cancelAnimationFrame(raf); then = performance.now(); raf = requestAnimationFrame(loop); };
  const offHold = onHold((h) => (h ? cancelAnimationFrame(raf) : start()));

  function clean() {
    scene.traverse((o) => { if (o.isInstancedMesh || o.isLight) o.dispose(); // a light holds its shadow picture
      o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } });
    for (const x of owned) x.dispose(); owned.clear(); scene.clear(); r.renderLists.dispose();
  }
  const caster = new T.Raycaster(), ndc = new T.Vector2();
  const aim = (x, y) => { const b = r.domElement.getBoundingClientRect(); ndc.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2); caster.setFromCamera(ndc, camera); return caster; };
  const stage = {
    root, scene, camera, size, onLost: null,
    get level() { return gov.level; }, get view() { return view; },
    own(x) { owned.add(x); return x; }, // for shapes shared by things that come and go
    onFrame(f) { fns.add(f); return () => fns.delete(f); },
    // Runs fn from 0 to 1 over some time, pausing with the game. Nothing waits on it, so a scene can end at any point.
    tween(ms, fn, done) { let k = 0; const off = stage.onFrame((dt) => { k = Math.min(1, k + (dt * 1000) / Math.max(1, ms)); fn(k); if (k === 1) { off(); done?.(); } }); return off; },
    cut(v) { moving = null; place(v); },
    glide(v, ms, signal) {
      return new Promise((done, no) => { moving = { a: view, b: v, ms, k: 0, done }; signal?.addEventListener('abort', () => no(new Stopped()), { once: true }); });
    },
    pick(x, y, list = scene.children) { const hit = aim(x, y).intersectObjects(list.filter((o) => o !== floor), true)[0]; return hit ? { object: hit.object, point: hit.point, id: hit.instanceId } : null; },
    ray: (x, y) => aim(x, y).ray, // for finding where a tap meets a plane
    project(p) { const v = V(p).project(camera), b = r.domElement.getBoundingClientRect(); return { x: b.left + ((v.x + 1) / 2) * b.width, y: b.top + ((1 - v.y) / 2) * b.height }; },
    reset() {
      clean(); fns = new Set(); moving = null;
      scene.add(new T.HemisphereLight('#ffffff', '#b9c4d6', 2.1));
      sun = new T.DirectionalLight('#fff6e8', 2.2); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
      floor = new T.Mesh(new T.PlaneGeometry(300, 300), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
      scene.add(sun, sun.target, floor); view = null; apply(); stage.cut({ from: [0, 3, 10], at: [0, 1, 0], fit: [6, 6] });
    },
    close() { cancelAnimationFrame(raf); offHold(); clean(); fns = new Set(); r.domElement.remove(); root.classList.remove('studio3d'); if (live === stage) live = null; },
    fade(out) { r.domElement.style.opacity = out ? 0 : 1; }, // a blink of white between colors
    stats: () => ({ geometries: r.info.memory.geometries, textures: r.info.memory.textures }),
  };
  measure(); stage.reset(); live = stage; if (!held()) start();
  return stage;
}
export const current = () => live;
