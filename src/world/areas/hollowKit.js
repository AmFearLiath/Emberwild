// Shared kit for the Burning Hollow, the Ash Throne and the bell tower (Brief #15, #16, #64, #66):
//   lava surface material (flowing crust + glowing cracks), heat-haze sheets (shimmer above the lava), a proximity
//   ember-emitter pool, character flags, the seeded cellular-automata cave generator with lava rivers and bridges,
//   minimap rendering. Everything is deterministic from the Rng passed in (Brief #10).
import * as THREE from 'three';
import { G } from '../../core/G.js';

export const HOLLOW_GLB = 'assets/models/env_hollow.glb';
export const CATACOMBS_GLB = 'assets/models/env_catacombs.glb';
export const BELLTOWER_GLB = 'assets/models/env_belltower.glb';

// ------------------------------------------------------------------------------------------ flags
/** character.flags (saved with the character): boss kills, gates. */
export function hasFlag(k) { return !!(G.character && G.character.flags && G.character.flags[k]); }
export function setFlag(k, v = true) {
  const c = G.character;
  if (!c) return;
  if (!c.flags) c.flags = {};
  c.flags[k] = v;
}

// ------------------------------------------------------------------------------------------ lava
/**
 * Lava surface: MeshBasicMaterial (fogged, tone-mapped) whose colour is a flowing three-octave crust pattern —
 * dark cooling plates drifting over hot orange-yellow channels that pulse. Values above 1 feed the bloom.
 * Returns {material, uniforms: {uTime, uHeat}} (uHeat scales the brightness, e.g. while the lava rises).
 */
export function makeLavaMaterial(opts = {}) {
  const uniforms = { uTime: { value: 0 }, uHeat: { value: opts.heat ?? 1 }, uNoise: { value: G.assets.tex('noise') }, uScale: { value: opts.scale ?? 1 }, uCrust: { value: opts.crust ?? 0 } };
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLavaW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLavaW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLavaW;\nuniform float uTime, uHeat, uScale, uCrust;\nuniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `
        vec2 lp = vLavaW.xz * uScale;
        float t = uTime;
        float n1 = texture2D(uNoise, lp * 0.031 + vec2(t * 0.011, t * 0.006)).r;
        float n2 = texture2D(uNoise, lp * 0.083 + vec2(-t * 0.018, t * 0.013) + n1 * 0.55).r;
        float n3 = texture2D(uNoise, lp * 0.19 + vec2(t * 0.027, -t * 0.012) + n2 * 0.45).r;
        float hv = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
        float crust = smoothstep(0.44 + uCrust, 0.54 + uCrust, hv);
        vec3 hot = vec3(1.0, 0.46, 0.1) * 1.45;
        vec3 mid = vec3(0.85, 0.17, 0.025) * 0.85;
        vec3 crustCol = vec3(0.075, 0.016, 0.006) + vec3(0.25, 0.04, 0.0) * smoothstep(0.66, 0.5, hv);
        vec3 lc = mix(hot, mid, smoothstep(0.3, 0.43, hv));
        lc = mix(lc, crustCol, crust);
        float pulse = 0.86 + 0.14 * sin(t * 1.7 + n1 * 14.0);
        diffuseColor.rgb = lc * pulse * uHeat;
      `);
  };
  mat.name = 'lava';
  return { material: mat, uniforms };
}

/**
 * Heat haze: additive sheets over the lava cells whose noise scrolls up and wobbles — a shimmering orange
 * glow layer above the rivers. cells: [{x, z, s}] square cells (s = side). Returns a Mesh with userData.update(t).
 */
export function makeHeatHaze(cells, y = 0.25, opts = {}) {
  const pos = [], fa = [];
  const layers = opts.layers ?? 2;
  const fade = opts.fade || (() => 1);
  for (let L = 0; L < layers; L++) {
    const yy = y + L * 0.45;
    for (const c of cells) {
      const h = c.s / 2;
      const q = [[c.x - h, c.z - h], [c.x - h, c.z + h], [c.x + h, c.z + h], [c.x - h, c.z - h], [c.x + h, c.z + h], [c.x + h, c.z - h]];
      for (const [x, z] of q) { pos.push(x, yy, z); fa.push(fade(x, z)); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('fade', new THREE.Float32BufferAttribute(fa, 1));
  geo.computeBoundingSphere();
  const uniforms = { uTime: { value: 0 }, uNoise: { value: G.assets.tex('noise') }, uStrength: { value: opts.strength ?? 0.2 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      attribute float fade; varying vec3 vW; varying float vFade;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vFade = fade; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uStrength; uniform sampler2D uNoise; varying vec3 vW; varying float vFade;
      void main() {
        vec2 p = vW.xz;
        float a = texture2D(uNoise, p * 0.11 + vec2(0.0, -uTime * 0.09) + vW.y * 0.3).r;
        float b = texture2D(uNoise, p * 0.27 + vec2(uTime * 0.05, uTime * 0.11) + a * 0.8).r;
        float s = smoothstep(0.45, 0.85, a * 0.6 + b * 0.55);
        float wob = 0.6 + 0.4 * sin(uTime * 3.1 + p.x * 0.9 + p.y * 0.7 + b * 6.0);
        gl_FragColor = vec4(vec3(1.0, 0.36, 0.07) * s * wob * uStrength * vFade, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'heatHaze';
  mesh.renderOrder = 2;
  mesh.userData.update = (t) => { uniforms.uTime.value = t; };
  return mesh;
}

/**
 * Embers rising from the lava near the hero: a small pool of G.fx emitters re-placed on the nearest lava points
 * every 0.4 s (cheap however long the rivers are). points: [{x, z}]. Returns {update(dt), dispose()}.
 */
export function emberPool(points, opts = {}) {
  const n = Math.min(opts.count ?? 10, points.length);
  const handles = [];
  let t = 0;
  const pick = () => {
    const p = G.player ? G.player.pos : { x: 0, z: 0 };
    const sorted = points.map((q) => ({ q, d: (q.x - p.x) ** 2 + (q.z - p.z) ** 2 })).sort((a, b) => a.d - b.d);
    return sorted.slice(0, n).map((e) => e.q);
  };
  return {
    update(dt) {
      t -= dt;
      if (t > 0 || !G.fx || !G.fx.emitter) return;
      t = 0.4;
      const pts = pick();
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i];
        let h = handles[i];
        if (!h || !h.alive) { h = handles[i] = G.fx.emitter('ember', q.x, opts.y ?? 0, q.z, { rate: opts.rate ?? 5, radius: opts.radius ?? 1.2 }); }
        if (h) h.set(q.x, opts.y ?? 0, q.z);
      }
    },
    dispose() { for (const h of handles) if (h) h.remove(); handles.length = 0; },
  };
}

// ------------------------------------------------------------------------------------------ cave generator
/**
 * Seeded cave: cellular automata over a W×H grid of `cell`-metre cells (1 = rock, 0 = open), a meandering spine
 * carved first so the cave runs from west to east, smoothed (4-5 rule), only the largest open region kept. Lava
 * rivers cross it north–south; Dijkstra (lava costs 6) finds the start → exit route and every other open region,
 * and stone bridges span the lava where those routes cross. Returns
 * {W, H, cell, minX, minZ, rock, lava, bridgeMask, bridges: [{x, z, rot, len}], start, exit, dist, reach, path}.
 */
export function generateCave(rng, o) {
  const W = o.W, H = o.H, cell = o.cell ?? 2;
  const minX = -W * cell / 2, minZ = -H * cell / 2;
  const N = W * H;
  const idx = (i, j) => j * W + i;
  const inside = (i, j) => i >= 0 && j >= 0 && i < W && j < H;
  let rock = new Uint8Array(N);
  const r0 = rng.fork('ca');
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const edge = i < 2 || j < 2 || i >= W - 2 || j >= H - 2;
    rock[idx(i, j)] = edge || r0.next() < (o.fill ?? 0.46) ? 1 : 0;
  }
  // spine: a meandering corridor west → east (keeps the cave long and connected)
  const spine = [];
  const rs = rng.fork('spine');
  let sj = H / 2 + rs.range(-H * 0.15, H * 0.15);
  let dir = rs.range(-0.6, 0.6);
  for (let i = 4; i < W - 4; i++) {
    dir += rs.range(-0.35, 0.35); dir = Math.max(-0.9, Math.min(0.9, dir));
    sj += dir;
    if (sj < 6) { sj = 6; dir = Math.abs(dir); }
    if (sj > H - 7) { sj = H - 7; dir = -Math.abs(dir); }
    spine.push({ i, j: Math.round(sj) });
  }
  const carve = (ci, cj, r) => {
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (di * di + dj * dj > r * r + 0.5) continue;
      const i = ci + di, j = cj + dj;
      if (i >= 2 && j >= 2 && i < W - 2 && j < H - 2) rock[idx(i, j)] = 0;
    }
  };
  for (const p of spine) carve(p.i, p.j, rs.chance(0.25) ? 2 : 1);
  // a few chambers along the spine
  for (let k = 0; k < (o.chambers ?? 5); k++) {
    const p = spine[Math.floor(rs.range(0.1, 0.95) * spine.length)];
    carve(p.i + rs.int(-2, 2), Math.max(4, Math.min(H - 5, p.j + rs.int(-5, 5))), rs.int(3, 4));
  }
  // cellular automata smoothing
  const tmp = new Uint8Array(N);
  for (let it = 0; it < 5; it++) {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj;
        n += !inside(ii, jj) ? 1 : rock[idx(ii, jj)];
      }
      const edge = i < 2 || j < 2 || i >= W - 2 || j >= H - 2;
      tmp[idx(i, j)] = edge ? 1 : (n >= 5 || (it < 2 && n <= 1 && rock[idx(i, j)])) ? 1 : (n <= 3 ? 0 : rock[idx(i, j)]);
    }
    const t = rock; rock = tmp.slice(); tmp.set(t);
  }
  // keep the largest open region
  const lab = new Int32Array(N).fill(-1);
  const comps = [];
  const q = new Int32Array(N);
  for (let k = 0; k < N; k++) {
    if (rock[k] || lab[k] >= 0) continue;
    const id = comps.length; let h = 0, t = 0; q[t++] = k; lab[k] = id; let size = 0;
    while (h < t) {
      const c = q[h++]; size++;
      const ci = c % W, cj = (c / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = ci + di, jj = cj + dj;
        if (!inside(ii, jj)) continue;
        const kk = idx(ii, jj);
        if (!rock[kk] && lab[kk] < 0) { lab[kk] = id; q[t++] = kk; }
      }
    }
    comps.push(size);
  }
  let best = 0;
  for (let c = 1; c < comps.length; c++) if (comps[c] > comps[best]) best = c;
  for (let k = 0; k < N; k++) if (!rock[k] && lab[k] !== best) rock[k] = 1;

  // start: open cell nearest the spine's west end; exit chosen after the BFS (farthest)
  const nearestOpen = (ti, tj) => {
    let bk = -1, bd = 1e9;
    for (let k = 0; k < N; k++) {
      if (rock[k]) continue;
      const d = (k % W - ti) ** 2 + (((k / W) | 0) - tj) ** 2;
      if (d < bd) { bd = d; bk = k; }
    }
    return bk;
  };
  // open neighbourhood score: prefer a start with room around it
  const roomy = (k, r = 2) => { const ci = k % W, cj = (k / W) | 0; let n = 0; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ii = ci + di, jj = cj + dj; if (inside(ii, jj) && !rock[idx(ii, jj)]) n++; } return n; };
  let startK = nearestOpen(spine[0].i + 2, spine[0].j);
  carve(startK % W, (startK / W) | 0, 3);
  const bfs = (from, pass) => {
    const d = new Int32Array(N).fill(-1); let h = 0, t = 0; q[t++] = from; d[from] = 0;
    while (h < t) {
      const c = q[h++]; const ci = c % W, cj = (c / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = ci + di, jj = cj + dj; if (!inside(ii, jj)) continue;
        const kk = idx(ii, jj); if (d[kk] >= 0 || !pass(kk)) continue;
        d[kk] = d[c] + 1; q[t++] = kk;
      }
    }
    return d;
  };
  const d0 = bfs(startK, (k) => !rock[k]);
  let exitK = startK, far = 0;
  // the exit chamber keeps 8 cells from the map border (room for the stairs / gate chamber)
  const em = o.exitMargin ?? 8;
  for (let k = 0; k < N; k++) {
    const ci = k % W, cj = (k / W) | 0;
    if (ci < em || cj < em || ci >= W - em || cj >= H - em) continue;
    if (d0[k] > far && roomy(k) >= 12) { far = d0[k]; exitK = k; }
  }
  carve(exitK % W, (exitK / W) | 0, o.exitRoom ?? 4);
  // the carves may have opened pockets into the rock: keep everything connected to the start
  {
    const d1 = bfs(startK, (k) => !rock[k]);
    for (let k = 0; k < N; k++) if (!rock[k] && d1[k] < 0) rock[k] = 1;
  }
  const si = startK % W, sjj = (startK / W) | 0, ei = exitK % W, ej = (exitK / W) | 0;

  // lava rivers (north–south bands across the cave) + a few lava pools
  const lava = new Uint8Array(N);
  const rl = rng.fork('lava');
  const rivers = o.rivers ?? 2;
  const farFromEnds = (i, j, m) => (i - si) ** 2 + (j - sjj) ** 2 > m * m && (i - ei) ** 2 + (j - ej) ** 2 > m * m;
  for (let r = 0; r < rivers; r++) {
    const x0 = W * (r + 1) / (rivers + 1) + rl.range(-W * 0.06, W * 0.06);
    const ph = rl.range(0, 6.28), amp = rl.range(2, 5), freq = rl.range(0.08, 0.16), wid = rl.range(1.0, 1.5);
    for (let j = 0; j < H; j++) {
      const cx = x0 + Math.sin(j * freq + ph) * amp + Math.sin(j * 0.37 + ph * 2) * 0.8;
      for (let i = Math.floor(cx - wid - 1); i <= Math.ceil(cx + wid + 1); i++) {
        if (!inside(i, j)) continue;
        if (Math.abs(i - cx) <= wid && farFromEnds(i, j, 6)) lava[idx(i, j)] = 1;
      }
    }
  }
  for (let p = 0; p < (o.pools ?? 2); p++) {
    for (let tries = 0; tries < 40; tries++) {
      const k = rl.int(0, N - 1);
      if (rock[k] || roomy(k, 3) < 40) continue;
      const ci = k % W, cj = (k / W) | 0;
      if (!farFromEnds(ci, cj, 9)) continue;
      const rr = rl.range(1.4, 2.4);
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) if (di * di + dj * dj <= rr * rr && inside(ci + di, cj + dj)) lava[idx(ci + di, cj + dj)] = 1;
      break;
    }
  }
  for (let k = 0; k < N; k++) if (rock[k]) lava[k] = 0;

  // bridges: Dijkstra from the start (lava costs 6) → backtrack the route to the exit and to every other region
  const bridgeMask = new Uint8Array(N);
  const bridges = [];
  const walk = (k) => !rock[k] && (!lava[k] || bridgeMask[k]);
  const dij = () => {
    const dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1);
    const open = [startK]; dist[startK] = 0;
    // small N (≤ 4k): a simple bucketed scan is plenty
    const done = new Uint8Array(N);
    while (open.length) {
      let bi = 0; for (let a = 1; a < open.length; a++) if (dist[open[a]] < dist[open[bi]]) bi = a;
      const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (done[c]) continue; done[c] = 1;
      const ci = c % W, cj = (c / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = ci + di, jj = cj + dj; if (!inside(ii, jj)) continue;
        const kk = idx(ii, jj); if (rock[kk] || done[kk]) continue;
        const nd = dist[c] + (lava[kk] && !bridgeMask[kk] ? 6 : 1);
        if (nd < dist[kk]) { dist[kk] = nd; prev[kk] = c; open.push(kk); }
      }
    }
    return { dist, prev };
  };
  const { dist, prev } = dij();
  const cxw = (k) => minX + ((k % W) + 0.5) * cell, czw = (k) => minZ + (((k / W) | 0) + 0.5) * cell;
  const bridgeRoute = (route) => {
    // route: cell indices from A to B; every lava run (bounded by walkable cells) gets one straight bridge
    for (let a = 0; a < route.length; a++) {
      if (!lava[route[a]] || bridgeMask[route[a]]) continue;
      let b = a; while (b < route.length && lava[route[b]]) b++;
      if (a === 0 || b >= route.length) { a = b; continue; }
      const A = route[a - 1], B = route[b];
      const ax = cxw(A), az = czw(A), bx = cxw(B), bz = czw(B);
      const len = Math.hypot(bx - ax, bz - az);
      const rot = Math.atan2(bx - ax, bz - az);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (!bridges.some((o) => Math.hypot(o.x - mx, o.z - mz) < 7.5)) bridges.push({ x: mx, z: mz, rot, len: len + 1.0 });
      // mark the cells along the straight deck
      const steps = Math.ceil(len / (cell * 0.25));
      for (let s = 0; s <= steps; s++) {
        const x = ax + (bx - ax) * s / steps, z = az + (bz - az) * s / steps;
        const i = Math.floor((x - minX) / cell), j = Math.floor((z - minZ) / cell);
        if (inside(i, j)) bridgeMask[idx(i, j)] = 1;
      }
      a = b;
    }
  };
  const routeTo = (k) => { const r = []; let c = k; let guard = 0; while (c >= 0 && guard++ < N) { r.push(c); c = prev[c]; } return r.reverse(); };
  const path = routeTo(exitK);
  bridgeRoute(path);
  // other regions cut off by lava: bridge the cheapest route to each (largest first, at most o.maxBridges)
  for (let pass = 0; pass < 6 && bridges.length < (o.maxBridges ?? 7); pass++) {
    const reach = bfs(startK, walk);
    let bestK = -1, bestSize = 0;
    const seen = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
      if (!walk(k) || reach[k] >= 0 || seen[k]) continue;
      // component of k
      const comp = []; let h = 0; const qq = [k]; seen[k] = 1;
      while (h < qq.length) { const c = qq[h++]; comp.push(c); const ci = c % W, cj = (c / W) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = ci + di, jj = cj + dj; if (!inside(ii, jj)) continue; const kk = idx(ii, jj); if (!seen[kk] && walk(kk)) { seen[kk] = 1; qq.push(kk); } } }
      if (comp.length > bestSize && comp.length >= 20) { bestSize = comp.length; let m = comp[0]; for (const c of comp) if (dist[c] < dist[m]) m = c; bestK = m; }
    }
    if (bestK < 0) break;
    bridgeRoute(routeTo(bestK));
  }
  const reach = bfs(startK, walk);
  return { W, H, cell, minX, minZ, rock, lava, bridgeMask, bridges, start: startK, exit: exitK, startXZ: { x: cxw(startK), z: czw(startK) }, exitXZ: { x: cxw(exitK), z: czw(exitK) }, reach, path, idx, inside, cxw, czw };
}

// ------------------------------------------------------------------------------------------ minimap
/** Minimap canvas from a nav grid + colour function f(x, z, walkable) → [r, g, b]. */
export function makeMinimap(nav, color, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const minX = nav.minX, minZ = nav.minZ, span = Math.max(nav.maxX - nav.minX, nav.maxZ - nav.minZ);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = minX + (i + 0.5) / size * span, z = minZ + (j + 0.5) / size * span;
    const rgb = color(x, z, nav.isWalkable(x, z));
    const k = (j * size + i) * 4;
    img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, minX, minZ, size: span };
}

/** Fragment / chunk animation helper: simple ballistic bodies with spin that sink into lava (y < floorY). */
export class FallingChunks {
  constructor(group) { this.group = group; this.list = []; }
  /** Add a mesh (already positioned) with velocity {vx, vy, vz} and spin {sx, sy, sz}. */
  add(mesh, v, spin, opts = {}) {
    this.group.add(mesh);
    this.list.push({ mesh, vx: v.vx, vy: v.vy, vz: v.vz, sx: spin.sx, sy: spin.sy, sz: spin.sz, t: 0, splashed: false, sinkY: opts.sinkY ?? -1, onSplash: opts.onSplash || null, delay: opts.delay || 0 });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (c.delay > 0) { c.delay -= dt; continue; }
      c.t += dt;
      const m = c.mesh;
      const inLava = m.position.y < c.sinkY;
      const drag = inLava ? 0.25 : 1;
      c.vy -= (inLava ? 2 : 18) * dt;
      if (inLava) { c.vx *= 0.9; c.vz *= 0.9; c.vy = Math.max(c.vy, -1.2); }
      m.position.x += c.vx * dt * drag; m.position.y += c.vy * dt; m.position.z += c.vz * dt * drag;
      m.rotation.x += c.sx * dt * drag; m.rotation.y += c.sy * dt * drag; m.rotation.z += c.sz * dt * drag;
      if (inLava && !c.splashed) { c.splashed = true; if (c.onSplash) c.onSplash(m.position.x, m.position.z); }
      if (m.position.y < c.sinkY - 2.5 || c.t > 8) { this.group.remove(m); this.list.splice(i, 1); }
    }
  }
  clear() { for (const c of this.list) this.group.remove(c.mesh); this.list.length = 0; }
}

// ------------------------------------------------------------------------------------------ debug
/** EMBERWILD.debug.hollow — test hooks for the Hollow / Ash Throne / bell tower (acceptance tests, dev). */
export function installHollowDebug() {
  if (!G.debug || G.debug.hollow) return;
  const B = () => (G.world && G.world.current ? G.world.current.built : null);
  const H = () => { const b = B(); return b && b.arena ? b.arena.hooks : null; };
  G.debug.hollow = {
    info() { const b = B(); return b ? { area: G.world.id, floor: b.floor ?? null, cave: b.cave ?? null, stats: b.stats, gate: b.gate ? { opened: b.gate.opened } : null, arena: b.arena ? { r: b.arena.r, boss: !!b.arena.boss, gone: (b.arena.tiles || []).filter((t) => t.state === 'gone').length } : null, entrances: (b.entrances || []).map((e) => ({ id: e.id, to: e.to, level: e.level, locked: !!e.locked })) } : null; },
    /** Kill Slagjaw (hollow L2): spawns him if needed, kills him as the hero → flag + miniboss:defeated + gate. */
    killSlagjaw() {
      const b = B(); if (!b || G.world.id !== 'hollow') return false;
      const z = (b.zones || []).find((q) => q.id === 'slagjaw'); if (!z) return false;
      let m = G.monsters.list.find((q) => q.alive && (q.type === 'slagjaw' || (q.type && q.type.id === 'slagjaw')));
      if (!m) m = G.monsters.spawn('slagjaw', z.x, z.z, { level: 21 });
      if (m) G.monsters.kill(m, { killer: G.player });
      return !!m;
    },
    openGate() { const b = B(); if (!b || !b.gate) return false; setFlag('slagjaw'); b.gate.open(false); return true; },
    toGate() { const b = B(); const e = b && (b.entrances || []).find((q) => q.id === 'ashthrone'); if (!e) return false; return G.debug.teleport({ x: e.spawn.x, z: e.spawn.z }); },
    breakFloor() { const h = H(); return h && h.breakFloor ? h.breakFloor(1) : false; },
    raiseLava() { const h = H(); return h && h.raiseLava ? h.raiseLava(2) : false; },
    cool() { const h = H(); return h && h.cool ? (h.cool(), true) : false; },
  };
}
