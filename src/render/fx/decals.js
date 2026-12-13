// Ground decals: ONE InstancedMesh over a procedural atlas (blood splats A/B/C/pool, scorch, frost stain, slam cracks,
// poison puddle) with a matching glow atlas (embers, frost lines, molten cracks). Budgeted ring buffer (oldest is
// overwritten), polygonOffset at y≈0.01, lit (Lambert) so torchlight shows them, per-instance tint / alpha / glow,
// splash scale-in, fade-out. Buffers are allocated once at the High size (quality only changes the soft cap).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { fxBudget } from './common.js';
import { makeDecalAtlas, DECAL_CELLS as C, DECAL_COLS, DECAL_ROWS } from './textures.js';
import { groundY } from '../../world/ground.js';

const CAP = 224;

// kind: [cells, tint, size, life, glow, glowDecay, splash]
const KINDS = {
  // blood is a dark maroon-brown: the saturated red belongs to enemy danger markers (red overload hid the telegraphs)
  blood: [[C.bloodA, C.bloodA, C.bloodC, C.bloodPool], 0x62160f, 1.8, 20, 0, 1, true],
  blood_spray: [[C.bloodB], 0x62160f, 2.6, 20, 0, 1, true],
  blood_drop: [[C.bloodC], 0x681710, 0.5, 14, 0, 1, false],
  blood_pool: [[C.bloodPool], 0x4e110c, 1.8, 25, 0, 1, true],
  ichor: [[C.bloodA, C.bloodC, C.bloodPool], 0x3c4c16, 1.5, 20, 0, 1, true],
  poison: [[C.poison], 0x8e9a7c, 2.2, 10, 0.07, 4, true],   // murky bile (a glowing lime puddle read off-palette)
  frost: [[C.frost], 0x5f7d92, 2.2, 6, 0.12, 2.5, true],   // rime, not a white light blob (shatter deaths)
  water: [[C.bloodPool, C.bloodA], 0x2a3a44, 2.0, 12, 0, 1, true],
  scorch: [[C.scorch], 0xffffff, 2.5, 25, 1.0, 1.5, false],
  burn: [[C.scorch], 0xffffff, 3.0, 14, 1.8, 3.5, false],
  crack: [[C.crack], 0xffffff, 3.0, 18, 0, 1, false],
  slam: [[C.crack], 0xffffff, 4.2, 18, 0, 1.2, true],
};

export class DecalSystem {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'decals';
    this.next = 0;
    this.used = 0;
    this.t = new Float32Array(CAP); this.life = new Float32Array(CAP); this.a0 = new Float32Array(CAP);
    this.g0 = new Float32Array(CAP); this.gDecay = new Float32Array(CAP); this.live = new Uint8Array(CAP);
    this.x = new Float32Array(CAP); this.z = new Float32Array(CAP); this.size = new Float32Array(CAP);
    this.rot = new Float32Array(CAP); this.splash = new Uint8Array(CAP);
    this.liveCount = 0;
  }

  init() {
    const { map, glow } = makeDecalAtlas();
    map.anisotropy = Math.min(8, G.renderer.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshLambertMaterial({
      map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 2.6,
      transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    const cw = 1 / DECAL_COLS, ch = 1 / DECAL_ROWS;
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 iCell;\nattribute float iAlpha;\nattribute float iGlow;\nvarying float vIAlpha;\nvarying float vIGlow;\n'
        + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
          vMapUv = uv * vec2(${cw.toFixed(4)}, ${ch.toFixed(4)}) + iCell;
          vEmissiveMapUv = vMapUv;
          vIAlpha = iAlpha; vIGlow = iGlow;`);
      sh.fragmentShader = 'varying float vIAlpha;\nvarying float vIGlow;\n'
        + sh.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vIAlpha;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vIGlow * vIAlpha;');
    };
    mat.customProgramCacheKey = () => 'ew-decal-atlas';
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.aCell = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2);
    this.aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1).setUsage(THREE.DynamicDrawUsage);
    this.aGlow = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iCell', this.aCell);
    geo.setAttribute('iAlpha', this.aAlpha);
    geo.setAttribute('iGlow', this.aGlow);
    const mesh = new THREE.InstancedMesh(geo, mat, CAP);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.name = 'decals';
    this.mesh = mesh;
    this.group.add(mesh);
    G.scene.add(this.group);
  }

  _write(i, s) {
    const m = this.mesh.instanceMatrix.array, o = i * 16;
    const c = Math.cos(this.rot[i]) * s, sn = Math.sin(this.rot[i]) * s;
    m[o] = c; m[o + 1] = 0; m[o + 2] = -sn; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = sn; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0;
    m[o + 12] = this.x[i]; m[o + 13] = 0.012 + groundY(this.x[i], this.z[i]); m[o + 14] = this.z[i]; m[o + 15] = 1;
  }

  /**
   * Ground decal. kind: blood|blood_spray|blood_drop|blood_pool|ichor|poison|frost|water|scorch|burn|crack|slam.
   * opts: {size, rot (yaw of the decal), dir (yaw of a hit direction: orients sprays), color, life (s), alpha, glow}
   */
  decal(kind, x, z, opts = {}) {
    if (!this.mesh) return -1;
    const d = KINDS[kind] || KINDS.blood;
    const cap = Math.min(CAP, fxBudget().decals);
    if (this.next >= cap) this.next = 0;
    const i = this.next;
    this.next = (this.next + 1) % cap;
    this.used = Math.max(this.used, i + 1);
    const cells = d[0];
    const cell = cells[Math.floor(Math.random() * cells.length)];
    this.aCell.array[i * 2] = (cell % DECAL_COLS) / DECAL_COLS;
    this.aCell.array[i * 2 + 1] = 1 - (Math.floor(cell / DECAL_COLS) + 1) / DECAL_ROWS;
    this.aCell.needsUpdate = true;
    this.x[i] = x; this.z[i] = z;
    this.size[i] = opts.size ?? d[2] * (0.8 + Math.random() * 0.45);
    this.rot[i] = opts.rot ?? (opts.dir !== undefined ? opts.dir - Math.PI / 2 : Math.random() * Math.PI * 2);
    this.t[i] = 0; this.life[i] = opts.life ?? d[3]; this.a0[i] = opts.alpha ?? 0.92;
    this.g0[i] = opts.glow ?? d[4]; this.gDecay[i] = d[5];
    this.splash[i] = d[6] ? 1 : 0;
    if (!this.live[i]) { this.live[i] = 1; this.liveCount++; }
    this._write(i, this.splash[i] ? this.size[i] * 0.55 : this.size[i]);
    this.mesh.setColorAt(i, _col.set(opts.color ?? d[1]));
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.count = this.used;
    return i;
  }

  update(dt) {
    if (!this.mesh || this.liveCount === 0) return;
    const A = this.aAlpha.array, Gl = this.aGlow.array;
    let mat = false;
    for (let i = 0; i < this.used; i++) {
      if (!this.live[i]) { A[i] = 0; continue; }
      const t = (this.t[i] += dt);
      if (t >= this.life[i]) { this.live[i] = 0; this.liveCount--; A[i] = 0; Gl[i] = 0; continue; }
      A[i] = this.a0[i] * Math.min(1, t / 0.12) * Math.min(1, (this.life[i] - t) / 3);
      Gl[i] = this.g0[i] > 0 ? this.g0[i] * Math.exp(-t / this.gDecay[i]) : 0;
      if (this.splash[i] && t < 0.2) { const k = t / 0.2; this._write(i, this.size[i] * (0.55 + 0.45 * (1 - (1 - k) * (1 - k)))); mat = true; }
    }
    this.aAlpha.needsUpdate = true;
    this.aGlow.needsUpdate = true;
    if (mat) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.live.fill(0); this.liveCount = 0; this.next = 0; this.used = 0;
    if (this.mesh) { this.mesh.count = 0; this.aAlpha.array.fill(0); this.aAlpha.needsUpdate = true; }
  }

  get count() { return this.liveCount; }
}

const _col = new THREE.Color();
