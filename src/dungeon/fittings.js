// Gestalt der Ausgänge, Hebel, Teleporter, Feuer und Fallen. Spiel und Editor benutzen dieselben Gruppen.
//   const f = fitting(ding, setting);  f.group · f.set(zustand 0..1, sofort) · f.update(dt) · f.dispose()
import * as THREE from 'three';
import { Pen, lin, mul, frame, post } from './forge.js';
import { Sinks } from './mesh.js';
import { material, LIQUID_TIME } from './materials.js';
import { plain, wallStyle } from './themes/index.js';
import { getPiece, drawPiece } from './pieces.js';
import { tube } from './decor.js';

const TAU = Math.PI * 2, BLACK = [0.004, 0.004, 0.005];
const COLORS = { feuer: '#ff7a2a', gift: '#9be84a', blitz: '#a8c4ff', frost: '#bfe8ff', stacheln: '#b8b4ac' };

function parts(S, g) { for (const m of S.meshes()) { m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = true; g.add(m); } return g; }
function glowDisc(r, color, o = {}) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.ShaderMaterial({
    uniforms: { t: LIQUID_TIME, c: { value: new THREE.Color(color) }, k: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t, k; uniform vec3 c; varying vec2 v;
      void main(){ float r = length(v), a = atan(v.y, v.x); float s = 0.5 + 0.5 * sin(a * 3.0 + t * 1.4 + 5.0 / (r + 0.25)); float rim = (1.0 - smoothstep(0.9, 1.0, r)) * smoothstep(0.74, 0.92, r);
        gl_FragColor = vec4(c * (${o.flat ? '0.25 * (1.0 - r) + rim * 1.5 + s * (1.0 - smoothstep(0.2, 0.9, r)) * 0.35' : 's * (1.0 - r) * 1.4 + rim * 1.8 + (1.0 - smoothstep(0.0, 0.5, r)) * 0.7'}) * k * 0.45, 1.0); }`,
  }));
  m.renderOrder = 5; m.userData.own = true; return m;
}

export function fitting(t, T) {
  const group = new THREE.Group(), S = new Sinks(), st = plain(wallStyle(T)), fr = T.frame ? { spec: T.frame, m: T.frame.m || 'stone' } : st, A = lin(fr.spec.c[0]), glow = T.leaf?.glow || T.light.color;
  const pen = (k = fr.m, x = 0, y = 0, z = 0, rot = 0) => new Pen(S.get('decor', material(k)), x, y, z, rot);
  let move = null, cur = 0, want = 0, tick = null;
  const out = { group, set(v, now) { want = v; if (now) { cur = v; move?.(cur); } }, update(dt) { if (cur !== want) { const s = Math.sign(want - cur) * dt * (out.speed || 3); cur = Math.abs(want - cur) <= Math.abs(s) ? want : cur + s; move?.(cur); } tick?.(dt); }, speed: 3, dispose() { group.removeFromParent(); group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (m.userData.own) m.material.dispose(); } }); }, light: null };
  const sub = (fn, kind, y = 0) => { const s2 = new Sinks(), g = new THREE.Group(); fn(new Pen(s2.get('decor', material(kind)), 0, 0, 0)); parts(s2, g); g.position.y = y; group.add(g); return g; };

  if (t.t === 'exit') {
    const L = t.look || 'treppe_ab';
    if (L === 'treppe_ab') {                                            // Schacht mit Stufen, führt nach hinten hinab
      const p = pen(), s = pen(), n = 7;
      for (const x of [-1.15, 1.15]) p.box(x - 0.16, x + 0.16, 0, 0.5, -2.3, 0.7, mul(A, 0.95), 'fblrt', 0.04);
      p.box(-1.31, 1.31, 0, 0.5, -2.62, -2.3, mul(A, 0.95), 'fblrt', 0.04);
      s.quad([-1, 0.025, 0.55], [1, 0.025, 0.55], [1, 0.025, -2.3], [-1, 0.025, -2.3], BLACK);
      for (let k = 0; k < n; k++) { const f = 1 - k / n, z = 0.6 - k * 0.4; s.quad([-1, 0.03 + 0.002 * (n - k), z], [1, 0.03 + 0.002 * (n - k), z], [1, 0.03 + 0.002 * (n - k), z - 0.34], [-1, 0.03 + 0.002 * (n - k), z - 0.34], mul(A, 0.55 * f ** 1.8)); }
      for (const x of [-1.15, 1.15]) post(pen(fr.m, x, 0, 0.75), fr.spec, 1.1, 0.24);
    } else if (L === 'treppe_auf') {
      const p = pen(); for (let k = 0; k < 8; k++) p.box(-1, 1, 0, (k + 1) * 0.3, -k * 0.34 - 0.34, 0.5 - k * 0.34, mul(A, 1 - k * 0.07), 'flrt', 0.03);
      for (const x of [-1.16, 1.16]) { p.box(x - 0.16, x + 0.16, 0, 1.2, -2.4, 0.5, mul(A, 0.9), 'fblrt', 0.04); p.box(x - 0.16, x + 0.16, 1.2, 2.6, -2.4, -0.9, mul(A, 0.82), 'fblrt', 0.04); }
    } else if (L === 'schacht') {
      const p = pen(); p.quad([-1, 0.03, 1], [1, 0.03, 1], [1, 0.03, -1], [-1, 0.03, -1], BLACK); const q = pen('wood');
      for (let k = 0; k < 4; k++) { const r = p.turn((k * Math.PI) / 2); r.box(-1.25, 1.25, 0, 0.35, 0.95, 1.25, A, 'fblrt', 0.05); }
      for (const x of [-0.28, 0.28]) tube(q, [x, 0, -0.9], [x, 1.5, -0.95], 0.045, 0.045, lin('#6d4a2c')); for (let k = 0; k < 4; k++) tube(q, [-0.28, 0.25 + k * 0.35, -0.92], [0.28, 0.25 + k * 0.35, -0.92], 0.03, 0.03, lin('#7a5532'));
    } else if (L === 'tor') {
      frame(pen(), fr.spec, 3, { arch: true });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.7), new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.DoubleSide })); m.position.set(0, 1.35, -0.1); m.userData.own = true; group.add(m);
    } else if (L === 'portal') {
      const d = glowDisc(1.15, t.color || glow); d.scale.y = 1.3; d.position.y = 1.7; group.add(d); const p = pen();
      for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, b = ((k + 0.9) / 16) * TAU; tube(p, [Math.sin(a) * 1.25, 1.7 + Math.cos(a) * 1.6, 0], [Math.sin(b) * 1.25, 1.7 + Math.cos(b) * 1.6, 0], 0.15, 0.15, mul(A, 0.8 + 0.3 * ((k * 7) % 5) / 5), 5); }
      p.box(-1.1, 1.1, 0, 0.16, -0.5, 0.5, mul(A, 0.85), 'fblrt', 0.03); out.light = { y: 1.7, color: t.color || glow, k: 1 };
      move = (v) => { d.material.uniforms.k.value = 0.12 + 0.88 * v; }; out.set(1, true);
    }
    parts(S, group);
  } else if (t.t === 'tele') {
    const p = pen(); p.prism(0, 0, 8, 1.15, 1.05, 0, 0.1, mul(A, 0.85), { turn: TAU / 16 }); p.prism(0, 0, 8, 0.95, 0.9, 0.1, 0.16, A, { turn: TAU / 16 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; p.prism(Math.sin(a) * 1.1, Math.cos(a) * 1.1, 4, 0.11, 0.05, 0, 0.75, mul(A, 1.05), { tip: 0.12 }); }
    parts(S, group); const d = glowDisc(0.9, glow, { flat: true }); d.rotation.x = -Math.PI / 2; d.position.y = 0.18; group.add(d);
    move = (v) => { d.material.uniforms.k.value = 0.08 + 0.92 * v; }; out.set(1, true); out.light = { y: 0.8, color: glow, k: 0.5 };
  } else if (t.t === 'lever') {
    const L = t.look || 'hebel';
    if (L === 'platte') {
      pen().box(-0.75, 0.75, 0, 0.06, -0.75, 0.75, mul(A, 0.7), 'fblrt', 0.03); parts(S, group);
      const g = sub((p) => { p.box(-0.58, 0.58, 0, 0.1, -0.58, 0.58, mul(A, 1.15), 'fblrt', 0.04); for (const q of [0, 1, 2, 3]) p.turn((q * Math.PI) / 2).quad([-0.3, 0.102, 0.42], [0.3, 0.102, 0.42], [0.26, 0.102, 0.36], [-0.26, 0.102, 0.36], lin(glow), 0.6); }, fr.m, 0.05);
      move = (v) => { g.position.y = 0.05 - 0.075 * v; }; out.speed = 6;
    } else if (L === 'rune') {
      const p = pen(); p.prism(0, 0, 5, 0.42, 0.3, 0, 1.3, A, { tip: 0.2, turn: 0.3 }); parts(S, group); const d = glowDisc(0.26, glow, { flat: true }); d.position.set(0, 0.85, 0.36); d.rotation.x = -0.08; group.add(d);
      move = (v) => { d.material.uniforms.k.value = 0.25 + 1.5 * v; }; move(0);
    } else {
      const p = pen(); p.box(-0.3, 0.3, 0, 0.5, -0.22, 0.22, A, 'fblrt', 0.05); p.box(-0.38, 0.38, 0, 0.12, -0.3, 0.3, mul(A, 0.8), 'fblrt', 0.03); parts(S, group);
      const g = sub((q) => { tube(q, [0, 0, 0], [0, 0.78, 0], 0.045, 0.035, lin('#5b5e66'), 7); tube(q, [0, 0.7, 0], [0, 0.95, 0], 0.07, 0.07, lin('#8a5a34'), 7); }, 'metal', 0.46);
      move = (v) => { g.rotation.x = -0.75 + 1.5 * v; }; move(0); out.speed = 2.6;
    }
  } else if (t.t === 'rest') {
    const p = pen('stone'), w = pen('wood'); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; p.prism(Math.sin(a) * 0.62, Math.cos(a) * 0.62, 5, 0.17, 0.12, 0, 0.2 + 0.05 * (k % 3), mul(lin('#6b655c'), 0.8 + 0.1 * (k % 4)), { turn: k }); }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; tube(w, [Math.sin(a) * 0.45, 0.05, Math.cos(a) * 0.45], [Math.sin(a) * 0.04, 0.5, Math.cos(a) * 0.04], 0.07, 0.05, lin('#4a3220')); }
    parts(S, group); out.light = { y: 1, color: '#ff9a4a', k: 1.3 }; out.flame = { y: 0.12, s: 0.95 };
  } else if (t.t === 'trap') {
    const r = t.reach || 1.4, k = t.kind || 'stacheln', C = lin(COLORS[k]);
    if (k === 'stacheln') {
      const p = pen(); const n = Math.max(2, Math.round(r * 1.5)), s = (r * 1.4) / n, at = []; p.box(-r * 0.75, r * 0.75, 0, 0.035, -r * 0.75, r * 0.75, mul(A, 0.55), 'fblrt', 0.02);
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) at.push([(a - (n - 1) / 2) * s, (b - (n - 1) / 2) * s]);
      for (const [x, z] of at) p.prism(x, z, 6, 0.1, 0.1, 0.034, 0.042, BLACK); parts(S, group);
      const g = sub((q) => { for (const [x, z] of at) q.prism(x, z, 5, 0.055, 0.02, 0, 0.75, mul(C, 0.6), { tip: 0.22 }); }, 'metal', -1);
      move = (v) => { g.position.y = -1 + v; g.visible = v > 0.02; }; move(0); out.speed = 12;
    } else {
      const p = pen('metal'); p.prism(0, 0, 10, 0.42, 0.36, 0, 0.07, mul(lin('#4a4640'), 1), { dark: 0.8 }); p.prism(0, 0, 10, 0.24, 0.22, 0.07, 0.078, mul(C, 0.5), { glow: 0.6 }); parts(S, group);
    }
  } else if (t.t === 'boss' || t.t === 'spawn') { /* nur Kennzeichen im Editor */ } else if (t.piece && getPiece(t.piece)) {
    const s = t.s || 1; drawPiece(S, t.piece, 0, t.t === 'item' ? -getPiece(t.piece).y0 * s : 0, 0, 0, s, { theme: T }); parts(S, group);
    if (t.t === 'item') { const h = 0.42; group.children.forEach((c) => { c.position.y = h; }); let q = 0; tick = (dt) => { q += dt; for (const c of group.children) { c.position.y = h + Math.sin(q * 1.8) * 0.07; c.rotation.y = q * 0.7; } }; }
  }
  return out;
}
export const TRAP_COLORS = COLORS;
