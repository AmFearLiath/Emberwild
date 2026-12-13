// Vorschaubilder für Teile, Böden, Wände und Settings, gezeichnet mit dem Renderer des Spiels. Immer nur eins je Bild.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { Sinks, hash } from '../mesh.js';
import { Pen, wall, floor as drawFloor } from '../forge.js';
import { material } from '../materials.js';
import { FLOORS, WALLS } from '../styles.js';
import { theme, floorStyle, wallStyle } from '../themes/index.js';
import { needPieces, getPiece, drawPiece, lampPiece } from '../pieces.js';

const SIZE = 112, cache = new Map(), queue = []; let kit = null, busy = false;
function setup() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200), sun = new THREE.DirectionalLight('#fff0dc', 5.4), rim = new THREE.DirectionalLight('#8fb8ff', 2.6), hemi = new THREE.HemisphereLight('#c8d4e8', '#5a5048', 2.8);
  sun.position.set(-2, 4, 3); rim.position.set(3, 1.5, -3); scene.add(sun, rim, hemi); const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  return { scene, cam, rt, px: new Uint8Array(SIZE * SIZE * 4) };
}
const toByte = new Uint8Array(256).map((_, k) => Math.round(255 * Math.min(1, (k / 255) ** (1 / 2.2))));

async function make(kind, id, themeId) {
  kit = kit || setup(); const T = theme(themeId || 'gruft'), S = new Sinks(), g = new THREE.Group(), done = []; let dir = [0.55, 0.5, 1], fit = 1;
  const glbIds = (st) => (st.spec.t === 'glb' ? st.spec.ids.map(([q]) => q) : []);
  if (kind === 'piece' || kind === 'lamp') { const p = kind === 'lamp' ? lampPiece(id || T.light.look, T.light.color) : id; if (!p) return null; await needPieces([p]); if (!getPiece(p)) return null; drawPiece(S, p, 0, 0, 0, 0, 1, { theme: T, room: 3 }); }
  else if (kind === 'floor') { const st = floorStyle(T, id); await needPieces(glbIds(st)); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (st.spec.t === 'glb') drawPiece(S, st.spec.ids[Math.floor(hash(i, j) * st.spec.ids.length)][0], i * 2 + 1, 0, j * 2 + 1, 0, 1, { layer: 'floor' }); else drawFloor(new Pen(S.get('floor', material(st.m)), i * 2 + 1, 0, j * 2 + 1), st.spec, () => true); dir = [0.35, 1, 0.6]; fit = 0.72; }
  else if (kind === 'wall') { const st = wallStyle(T, id); await needPieces(glbIds(st)); for (let i = 0; i < 2; i++) if (st.spec.t === 'glb') drawPiece(S, st.spec.ids[0][0], i * 2 + 1, 0, 0, 0, 1, {}); else wall(new Pen(S.get('wall', material(st.m)), i * 2 + 1, 0, 0), st.spec, 0, 3); dir = [0.35, 0.22, 1]; fit = 0.78; }
  for (const m of S.meshes()) { m.matrixAutoUpdate = true; g.add(m); done.push(m); } if (!done.length) return null;
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 || 1, d = (r / Math.sin((15 * Math.PI) / 180)) * 0.92 * fit, v = new THREE.Vector3(...dir).normalize();
  kit.cam.position.copy(c).addScaledVector(v, d); kit.cam.lookAt(c); kit.cam.near = Math.max(0.02, d - r * 2); kit.cam.far = d + r * 3; kit.cam.updateProjectionMatrix(); kit.scene.add(g);
  const R = G.renderer, old = R.getRenderTarget(), col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(), sh = R.shadowMap.autoUpdate, tm = R.toneMapping; let url = null;
  try {
    R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(kit.rt); R.setClearColor(0x000000, 0); R.clear(); R.render(kit.scene, kit.cam); R.readRenderTargetPixels(kit.rt, 0, 0, SIZE, SIZE, kit.px);
    const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const x = cv.getContext('2d'), im = x.createImageData(SIZE, SIZE); for (let y = 0; y < SIZE; y++) for (let q = 0; q < SIZE; q++) { const a = ((SIZE - 1 - y) * SIZE + q) * 4, e = (y * SIZE + q) * 4; for (let n = 0; n < 3; n++) im.data[e + n] = toByte[kit.px[a + n]]; im.data[e + 3] = kit.px[a + 3]; } x.putImageData(im, 0, 0); url = cv.toDataURL('image/png');
  } finally { R.setRenderTarget(old); R.setClearColor(col, al); R.shadowMap.autoUpdate = sh; R.toneMapping = tm; kit.scene.remove(g); for (const m of done) m.geometry.dispose(); }
  return url;
}
async function next() { if (busy) return; busy = true; while (queue.length) { const q = queue.shift(); let u = null; try { u = await make(...q.a); } catch (e) { console.warn('[editor] Vorschau', q.a, e); } cache.set(q.k, u); for (const f of q.w) f(u); await new Promise((r) => setTimeout(r, 12)); } busy = false; }
export const peek = (kind, id, themeId) => cache.get(keyOf(kind, id, themeId));
const keyOf = (kind, id, themeId) => `${kind}|${id}|${kind !== 'piece' || /^f:(saeule|obelisk|sockel|altar|stufen|mauer|ringtor)/.test(id) ? themeId : ''}`;
/** Bild anfordern: thumb('piece'|'lamp'|'floor'|'wall', id, setting, (url) => …) */
export function thumb(kind, id, themeId, fn) {
  const k = keyOf(kind, id, themeId); if (cache.has(k)) return void fn(cache.get(k));
  const q = queue.find((e) => e.k === k); if (q) return void q.w.push(fn); queue.unshift({ k, a: [kind, id, themeId], w: [fn] }); if (queue.length > 90) queue.length = 90; next();
}
export const STYLE_NAMES = { floor: FLOORS, wall: WALLS };
